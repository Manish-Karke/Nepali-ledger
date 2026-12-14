
import type { GoogleIdentityDataSource } from '@/core/data/GoogleIdentityDataSource';

/* -------------------------------------------------------------------------- */
/* API types                                                                  */
/* -------------------------------------------------------------------------- */

export interface GoogleDriveFileResource {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  createdTime?: string;
  modifiedTime?: string;
}

export interface GoogleSpreadsheetSheet {
  properties: {
    sheetId: number;
    title: string;
    index: number;
    hidden?: boolean;
    gridProperties?: {
      rowCount?: number;
      columnCount?: number;
    };
  };
}

export interface GoogleSpreadsheetResource {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: {
    title: string;
  };
  sheets: GoogleSpreadsheetSheet[];
}

export type GoogleSheetsCellValue =
  | string
  | number
  | boolean
  | null;

export type GoogleSheetsBatchUpdateRequest =
  | {
      addSheet: {
        properties: {
          title: string;
          index?: number;
          hidden?: boolean;
          gridProperties?: {
            rowCount?: number;
            columnCount?: number;
          };
        };
      };
    }
  | {
      updateSheetProperties: {
        properties: {
          sheetId: number;
          title?: string;
          index?: number;
          hidden?: boolean;
        };
        fields: string;
      };
    }
  | {
      deleteSheet: {
        sheetId: number;
      };
    };

export interface GoogleSheetsBatchUpdateResponse {
  replies: Array<{
    addSheet?: {
      properties: {
        sheetId: number;
        title: string;
        index: number;
      };
    };
  }>;
}

interface GoogleDriveFilesListResponse {
  files?: GoogleDriveFileResource[];
  nextPageToken?: string;
}

interface GoogleSheetsValuesResponse {
  range?: string;
  values?: GoogleSheetsCellValue[][];
}

/* -------------------------------------------------------------------------- */
/* Data source contract                                                       */
/* -------------------------------------------------------------------------- */

export interface GoogleSheetsDataSource {
  findBackupSpreadsheet(): Promise<GoogleDriveFileResource | null>;

  createBackupSpreadsheet(
    title: string,
  ): Promise<GoogleSpreadsheetResource>;

  getSpreadsheet(
    spreadsheetId: string,
  ): Promise<GoogleSpreadsheetResource>;

  verifySpreadsheet(spreadsheetId: string): Promise<boolean>;

  batchUpdateSpreadsheet(
    spreadsheetId: string,
    requests: GoogleSheetsBatchUpdateRequest[],
  ): Promise<GoogleSheetsBatchUpdateResponse>;

  readValues(
    spreadsheetId: string,
    range: string,
  ): Promise<GoogleSheetsCellValue[][]>;

  updateValues(
    spreadsheetId: string,
    range: string,
    values: GoogleSheetsCellValue[][],
  ): Promise<void>;

  appendValues(
    spreadsheetId: string,
    range: string,
    values: GoogleSheetsCellValue[][],
  ): Promise<void>;
}

/* -------------------------------------------------------------------------- */
/* API error                                                                  */
/* -------------------------------------------------------------------------- */

export class GoogleSheetsApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);

    this.name = 'GoogleSheetsApiError';
  }
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const SHEETS_API_URL = 'https://sheets.googleapis.com/v4';

const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3';

const GOOGLE_SPREADSHEET_MIME_TYPE =
  'application/vnd.google-apps.spreadsheet';

/**
 * Private Drive metadata used to identify spreadsheets created by this app.
 *
 * This is not a user credential. It is an application-specific marker.
 */
const BACKUP_APP_PROPERTY_KEY = 'nepaliLedgerBackup';

const BACKUP_APP_PROPERTY_VALUE = 'true';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getGoogleApiErrorMessage(
  payload: unknown,
  fallback: string,
): string {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('error' in payload)
  ) {
    return fallback;
  }

  const error = payload.error;

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }

  return fallback;
}

/* -------------------------------------------------------------------------- */
/* Implementation                                                             */
/* -------------------------------------------------------------------------- */

export class GoogleSheetsDataSourceImpl
  implements GoogleSheetsDataSource
{
  constructor(
    private readonly googleIdentityDataSource: GoogleIdentityDataSource,
  ) {}

  /**
   * Finds the spreadsheet created and marked by this application.
   *
   * The authenticated Google account determines which Drive is searched.
   */
  async findBackupSpreadsheet(): Promise<GoogleDriveFileResource | null> {
    const query = [
      `mimeType = '${GOOGLE_SPREADSHEET_MIME_TYPE}'`,
      'trashed = false',
      `appProperties has { key='${BACKUP_APP_PROPERTY_KEY}' and value='${BACKUP_APP_PROPERTY_VALUE}' }`,
    ].join(' and ');

    const params = new URLSearchParams({
      q: query,
      pageSize: '100',
      orderBy: 'createdTime desc',
      fields:
        'files(id,name,mimeType,webViewLink,createdTime,modifiedTime),nextPageToken',
    });

    const response =
      await this.request<GoogleDriveFilesListResponse>(
        `${DRIVE_API_URL}/files?${params.toString()}`,
      );

    return response.files?.[0] ?? null;
  }

  /**
   * Creates a spreadsheet and marks it as belonging to this application.
   *
   * The caller should invoke this only after the user has explicitly
   * enabled spreadsheet backup and granted Drive access.
   */
  async createBackupSpreadsheet(
    title: string,
  ): Promise<GoogleSpreadsheetResource> {
    const normalizedTitle = title.trim();

    if (!normalizedTitle) {
      throw new Error('SPREADSHEET_TITLE_REQUIRED');
    }

    const spreadsheet =
      await this.request<GoogleSpreadsheetResource>(
        `${SHEETS_API_URL}/spreadsheets`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            properties: {
              title: normalizedTitle,
            },
          }),
        },
      );

    if (!spreadsheet.spreadsheetId) {
      throw new Error('GOOGLE_SPREADSHEET_ID_MISSING');
    }

    try {
      // Attach a private marker so we can find this file later.
      await this.request<GoogleDriveFileResource>(
        `${DRIVE_API_URL}/files/${encodeURIComponent(spreadsheet.spreadsheetId)}?fields=id,name,mimeType,webViewLink,createdTime,modifiedTime`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            appProperties: {
              [BACKUP_APP_PROPERTY_KEY]: BACKUP_APP_PROPERTY_VALUE,
            },
          }),
        },
      );
    } catch (cause) {
      // Avoid leaving an unmarked spreadsheet that the application
      // cannot reliably find if the metadata update fails.
      try {
        await this.request<unknown>(
          `${DRIVE_API_URL}/files/${encodeURIComponent(spreadsheet.spreadsheetId)}`,
          {
            method: 'DELETE',
          },
        );
      } catch {
        // Preserve the original metadata-update error.
      }

      throw cause;
    }

    return spreadsheet;
  }

  /**
   * Retrieves spreadsheet structure and metadata without cell contents.
   */
  async getSpreadsheet(
    spreadsheetId: string,
  ): Promise<GoogleSpreadsheetResource> {
    this.assertSpreadsheetId(spreadsheetId);

    const fields = [
      'spreadsheetId',
      'spreadsheetUrl',
      'properties(title)',
      'sheets(properties(sheetId,title,index,hidden,gridProperties(rowCount,columnCount)))',
    ].join(',');

    const params = new URLSearchParams({ fields });

    return this.request<GoogleSpreadsheetResource>(
      `${SHEETS_API_URL}/spreadsheets/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    );
  }

  /**
   * Returns false only when Google confirms the spreadsheet does not exist.
   *
   * Authentication, permission and network errors must not be mistaken
   * for a deleted spreadsheet.
   */
  async verifySpreadsheet(
    spreadsheetId: string,
  ): Promise<boolean> {
    try {
      await this.getSpreadsheet(spreadsheetId);
      return true;
    } catch (cause) {
      if (
        cause instanceof GoogleSheetsApiError &&
        cause.statusCode === 404
      ) {
        return false;
      }

      throw cause;
    }
  }

  /**
   * Executes structural spreadsheet operations, such as adding a ledger tab.
   */
  async batchUpdateSpreadsheet(
    spreadsheetId: string,
    requests: GoogleSheetsBatchUpdateRequest[],
  ): Promise<GoogleSheetsBatchUpdateResponse> {
    this.assertSpreadsheetId(spreadsheetId);

    if (requests.length === 0) {
      throw new Error('GOOGLE_SHEETS_REQUESTS_REQUIRED');
    }

    return this.request<GoogleSheetsBatchUpdateResponse>(
      `${SHEETS_API_URL}/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
      },
    );
  }

  /**
   * Reads cell values from an A1 range.
   *
   * Example: 'Ledger A!A1:F100'
   */
  async readValues(
    spreadsheetId: string,
    range: string,
  ): Promise<GoogleSheetsCellValue[][]> {
    this.assertSpreadsheetId(spreadsheetId);
    this.assertRange(range);

    const response =
      await this.request<GoogleSheetsValuesResponse>(
        `${SHEETS_API_URL}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
      );

    return response.values ?? [];
  }

  /**
   * Replaces values in an existing range.
   *
   * RAW prevents transaction notes beginning with '=' from being
   * interpreted as spreadsheet formulas.
   */
  async updateValues(
    spreadsheetId: string,
    range: string,
    values: GoogleSheetsCellValue[][],
  ): Promise<void> {
    this.assertSpreadsheetId(spreadsheetId);
    this.assertRange(range);

    await this.request<unknown>(
      `${SHEETS_API_URL}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range,
          majorDimension: 'ROWS',
          values,
        }),
      },
    );
  }

  /**
   * Appends rows after the last populated row in the specified range.
   *
   * Use this only where duplicate protection is handled by the
   * synchronization repository.
   */
  async appendValues(
    spreadsheetId: string,
    range: string,
    values: GoogleSheetsCellValue[][],
  ): Promise<void> {
    this.assertSpreadsheetId(spreadsheetId);
    this.assertRange(range);

    if (values.length === 0) {
      return;
    }

    const params = new URLSearchParams({
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
    });

    await this.request<unknown>(
      `${SHEETS_API_URL}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?${params.toString()}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          majorDimension: 'ROWS',
          values,
        }),
      },
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Private helpers                                                          */
  /* ------------------------------------------------------------------------ */

  private assertSpreadsheetId(spreadsheetId: string): void {
    if (!spreadsheetId.trim()) {
      throw new Error('GOOGLE_SPREADSHEET_ID_REQUIRED');
    }
  }

  private assertRange(range: string): void {
    if (!range.trim()) {
      throw new Error('GOOGLE_SHEETS_RANGE_REQUIRED');
    }
  }

  /**
   * Makes an authenticated request.
   *
   * On HTTP 401, clear the cached access token and retry exactly once.
   * The identity layer remains responsible for obtaining the token.
   */
  private async request<T>(
    url: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      headers?: Record<string, string>;
      body?: string;
    } = {},
    retryUnauthorized = true,
  ): Promise<T> {
    const accessToken =
      await this.googleIdentityDataSource.getDriveAccessToken();

    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...options.headers,
        Authorization: `Bearer ${accessToken}`,
      },
      body: options.body,
    });

    if (response.status === 401 && retryUnauthorized) {
      await this.googleIdentityDataSource.clearCachedAccessToken(
        accessToken,
      );

      return this.request<T>(url, options, false);
    }

    const payload: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message = getGoogleApiErrorMessage(
        payload,
        `Google API request failed with status ${response.status}`,
      );

      throw new GoogleSheetsApiError(message, response.status);
    }

    return payload as T;
  }
}
