import type { Spreadsheet } from '../../domain/entities/Spreadsheet';
import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';

export interface GoogleDriveAuthorizationRepository {
  requestDriveAccess(): Promise<string | null>;
}

export type CreateUserSpreadsheetResult =
  | {
      status: 'CANCELLED';
      spreadsheet: null;
    }
  | {
      status: 'CREATED' | 'EXISTING';
      spreadsheet: Spreadsheet;
    };

export interface CreateUserSpreadsheetInput {
  backupConsent: boolean;
}

export class CreateUserSpreadsheet {
  constructor(
    private readonly spreadsheetRepository:
      GoogleSpreadsheetRepository,
    private readonly driveAuthorizationRepository:
      GoogleDriveAuthorizationRepository,
  ) {}

  async execute(
    input: CreateUserSpreadsheetInput,
  ): Promise<CreateUserSpreadsheetResult> {
    if (!input.backupConsent) {
      throw new Error('SPREADSHEET_BACKUP_CONSENT_REQUIRED');
    }

    const accessToken =
      await this.driveAuthorizationRepository.requestDriveAccess();

    if (!accessToken) {
      return {
        status: 'CANCELLED',
        spreadsheet: null,
      };
    }

    const existing =
      await this.spreadsheetRepository.findSpreadsheet();

    if (existing) {
      await this.spreadsheetRepository.initializeSpreadsheet(
        existing.id,
      );

      return {
        status: 'EXISTING',
        spreadsheet: existing,
      };
    }

    const spreadsheet =
      await this.spreadsheetRepository.createSpreadsheet();

    await this.spreadsheetRepository.initializeSpreadsheet(
      spreadsheet.id,
    );

    return {
      status: 'CREATED',
      spreadsheet,
    };
  }
}

export function createCreateUserSpreadsheet(
  spreadsheetRepository: GoogleSpreadsheetRepository,
  driveAuthorizationRepository: GoogleDriveAuthorizationRepository,
): CreateUserSpreadsheet {
  return new CreateUserSpreadsheet(
    spreadsheetRepository,
    driveAuthorizationRepository,
  );
}