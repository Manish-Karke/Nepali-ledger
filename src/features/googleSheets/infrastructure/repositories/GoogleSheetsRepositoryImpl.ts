
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Spreadsheet } from '../../domain/entities/Spreadsheet';
import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';


import {
  GoogleSheetsApiError,
  type GoogleSheetsDataSource,
  type GoogleSpreadsheetResource,
} from '../datasources/GoogleSheetsDataSource';
import { GoogleAuthDataSource } from '@/features/google/data/datasources/GoogleAuthDataSource';
import { GoogleAccount } from '@/features/google/domain/entities/GoogleAccount';

/* -------------------------------------------------------------------------- */
/* Dependencies                                                               */
/* -------------------------------------------------------------------------- */

interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface GoogleSpreadsheetRepositoryDependencies {
  googleSheetsDataSource: GoogleSheetsDataSource;
  googleAuthDataSource: GoogleAuthDataSource;
  storage?: KeyValueStorage;
  now?: () => number;
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY_PREFIX = 'google-sheets.backup-spreadsheet.v1';

const BACKUP_SPREADSHEET_TITLE = 'Nepali Ledger Backup';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function isSpreadsheet(value: unknown): value is Spreadsheet {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.url === 'string' &&
    typeof candidate.ownerGoogleAccountId === 'string' &&
    typeof candidate.createdAt === 'number' &&
    typeof candidate.updatedAt === 'number'
  );
}

function parseTimestamp(
  value: string | undefined,
  fallback: number,
): number {
  if (!value) {
    return fallback;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : fallback;
}

/* -------------------------------------------------------------------------- */
/* Implementation                                                             */
/* -------------------------------------------------------------------------- */

export class GoogleSpreadsheetRepositoryImpl
  implements GoogleSpreadsheetRepository
{
  private readonly storage: KeyValueStorage;

  private readonly now: () => number;

  private creationInFlight: Promise<Spreadsheet> | null = null;

  constructor(
    dependencies: GoogleSpreadsheetRepositoryDependencies,
  ) {
    this.googleSheetsDataSource =
      dependencies.googleSheetsDataSource;

    this.googleAuthDataSource =
      dependencies.googleAuthDataSource;

    this.storage = dependencies.storage ?? AsyncStorage;

    this.now = dependencies.now ?? Date.now;
  }

  private readonly googleSheetsDataSource: GoogleSheetsDataSource;

  private readonly googleAuthDataSource: GoogleAuthDataSource;

  /* ------------------------------------------------------------------------ */
  /* Find spreadsheet                                                         */
  /* ------------------------------------------------------------------------ */

  async findSpreadsheet(): Promise<Spreadsheet | null> {
    const account = await this.googleAuthDataSource.restoreSession();

    if (!account) {
      return null;
    }

    const storageKey = this.getStorageKey(account.id);

    const storedSpreadsheet =
      await this.readStoredSpreadsheet(storageKey, account.id);

    // First try the previously saved spreadsheet ID.
    if (storedSpreadsheet) {
      try {
        const remoteSpreadsheet =
          await this.googleSheetsDataSource.getSpreadsheet(
            storedSpreadsheet.id,
          );

        const spreadsheet = this.mapSpreadsheet(
          remoteSpreadsheet,
          account.id,
          {
            createdAt: storedSpreadsheet.createdAt,
            updatedAt: storedSpreadsheet.updatedAt,
          },
        );

        await this.saveSpreadsheet(storageKey, spreadsheet);

        return spreadsheet;
      } catch (cause) {
        if (
          !(
            cause instanceof GoogleSheetsApiError &&
            cause.statusCode === 404
          )
        ) {
          // Permission, authentication and network errors must propagate.
          throw cause;
        }

        // The stored spreadsheet no longer exists.
        await this.storage.removeItem(storageKey);
      }
    }

    // If there was no saved spreadsheet, search Google Drive.
    const driveFile =
      await this.googleSheetsDataSource.findBackupSpreadsheet();

    if (!driveFile) {
      return null;
    }

    const remoteSpreadsheet =
      await this.googleSheetsDataSource.getSpreadsheet(driveFile.id);

    const spreadsheet = this.mapSpreadsheet(
      remoteSpreadsheet,
      account.id,
      {
        createdAt: parseTimestamp(
          driveFile.createdTime,
          this.now(),
        ),
        updatedAt: parseTimestamp(
          driveFile.modifiedTime,
          this.now(),
        ),
      },
    );

    await this.saveSpreadsheet(storageKey, spreadsheet);

    return spreadsheet;
  }

  /* ------------------------------------------------------------------------ */
  /* Create spreadsheet                                                       */
  /* ------------------------------------------------------------------------ */

  async createSpreadsheet(): Promise<Spreadsheet> {
    // Avoid creating duplicate spreadsheets from concurrent calls
    // made through this repository instance.
    if (this.creationInFlight) {
      return this.creationInFlight;
    }

    const creation = this.createSpreadsheetOnce();

    this.creationInFlight = creation;

    try {
      return await creation;
    } finally {
      if (this.creationInFlight === creation) {
        this.creationInFlight = null;
      }
    }
  }

  private async createSpreadsheetOnce(): Promise<Spreadsheet> {
    const account = await this.requireGoogleAccount();

    // Reuse an existing spreadsheet instead of creating duplicates.
    const existingSpreadsheet = await this.findSpreadsheet();

    if (existingSpreadsheet) {
      return existingSpreadsheet;
    }

    const remoteSpreadsheet =
      await this.googleSheetsDataSource.createBackupSpreadsheet(
        BACKUP_SPREADSHEET_TITLE,
      );

    const timestamp = this.now();

    const spreadsheet = this.mapSpreadsheet(
      remoteSpreadsheet,
      account.id,
      {
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    );

    await this.saveSpreadsheet(
      this.getStorageKey(account.id),
      spreadsheet,
    );

    return spreadsheet;
  }

  /* ------------------------------------------------------------------------ */
  /* Initialize spreadsheet                                                   */
  /* ------------------------------------------------------------------------ */

  async initializeSpreadsheet(
    spreadsheetId: string,
  ): Promise<void> {
    if (!spreadsheetId.trim()) {
      throw new Error('GOOGLE_SPREADSHEET_ID_REQUIRED');
    }

    const account = await this.requireGoogleAccount();

    const existingSpreadsheet = await this.findSpreadsheet();

    if (
      !existingSpreadsheet ||
      existingSpreadsheet.id !== spreadsheetId ||
      existingSpreadsheet.ownerGoogleAccountId !== account.id
    ) {
      throw new Error(
        'GOOGLE_SPREADSHEET_NOT_OWNED_BY_CONNECTED_ACCOUNT',
      );
    }

    const remoteSpreadsheet =
      await this.googleSheetsDataSource.getSpreadsheet(spreadsheetId);

    // A newly created Google spreadsheet normally has a default tab.
    // We preserve that tab. Ledger-specific tabs and their headers
    // will be initialized by the ledger export workflow.
    if (
      !Array.isArray(remoteSpreadsheet.sheets) ||
      remoteSpreadsheet.sheets.length === 0
    ) {
      throw new Error('GOOGLE_SPREADSHEET_HAS_NO_SHEETS');
    }
  }

  /* ------------------------------------------------------------------------ */
  /* Verify spreadsheet                                                       */
  /* ------------------------------------------------------------------------ */

  async verifySpreadsheet(
    spreadsheetId: string,
  ): Promise<boolean> {
    if (!spreadsheetId.trim()) {
      throw new Error('GOOGLE_SPREADSHEET_ID_REQUIRED');
    }

    const account = await this.requireGoogleAccount();

    const existingSpreadsheet =
      await this.findSpreadsheet();

    if (
      !existingSpreadsheet ||
      existingSpreadsheet.id !== spreadsheetId ||
      existingSpreadsheet.ownerGoogleAccountId !== account.id
    ) {
      return false;
    }

    return this.googleSheetsDataSource.verifySpreadsheet(
      spreadsheetId,
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Disconnect                                                               */
  /* ------------------------------------------------------------------------ */

  async disconnect(): Promise<void> {
    /*
     * Intentionally not implemented yet.
     *
     * GoogleIdentityDataSource currently exposes:
     * - clearCachedAccessToken()
     * - signOut()
     *
     * Neither is equivalent to revoking the Google Drive authorization.
     *
     * Calling signOut() here would also disconnect the user's Google
     * identity session, which is not what Drive backup disconnection means.
     *
     * We will implement this after adding a dedicated Drive authorization
     * revocation operation to the identity layer.
     */

    throw new Error('GOOGLE_DRIVE_REVOCATION_NOT_IMPLEMENTED');
  }

  /* ------------------------------------------------------------------------ */
  /* Private helpers                                                          */
  /* ------------------------------------------------------------------------ */

  private async requireGoogleAccount(): Promise<GoogleAccount> {
    const account = await this.googleAuthDataSource.restoreSession();

    if (!account) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }

    return account;
  }

  private getStorageKey(accountId: string): string {
    return `${STORAGE_KEY_PREFIX}.${encodeURIComponent(accountId)}`;
  }

  private async readStoredSpreadsheet(
    storageKey: string,
    accountId: string,
  ): Promise<Spreadsheet | null> {
    const serialized = await this.storage.getItem(storageKey);

    if (!serialized) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(serialized);

      if (
        isSpreadsheet(parsed) &&
        parsed.ownerGoogleAccountId === accountId
      ) {
        return parsed;
      }
    } catch {
      // Invalid JSON is treated as missing local metadata.
    }

    await this.storage.removeItem(storageKey);

    return null;
  }

  private async saveSpreadsheet(
    storageKey: string,
    spreadsheet: Spreadsheet,
  ): Promise<void> {
    await this.storage.setItem(
      storageKey,
      JSON.stringify(spreadsheet),
    );
  }

  private mapSpreadsheet(
    resource: GoogleSpreadsheetResource,
    ownerGoogleAccountId: string,
    timestamps: {
      createdAt: number;
      updatedAt: number;
    },
  ): Spreadsheet {
    if (!resource.spreadsheetId) {
      throw new Error('GOOGLE_SPREADSHEET_ID_MISSING');
    }

    return {
      id: resource.spreadsheetId,
      name: resource.properties.title,
      url: resource.spreadsheetUrl,
      ownerGoogleAccountId,
      createdAt: timestamps.createdAt,
      updatedAt: timestamps.updatedAt,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createGoogleSpreadsheetRepository(
  dependencies: GoogleSpreadsheetRepositoryDependencies,
): GoogleSpreadsheetRepository {
  return new GoogleSpreadsheetRepositoryImpl(dependencies);
}
