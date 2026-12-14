import type { Spreadsheet } from '../../domain/entities/Spreadsheet';
import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';

export type SpreadsheetIntegrityResult =
  | {
      status: 'HEALTHY';
      spreadsheet: Spreadsheet;
    }
  | {
      status: 'MISSING';
      spreadsheet: null;
    };

export class SpreadsheetIntegrityService {
  constructor(
    private readonly spreadsheetRepository: GoogleSpreadsheetRepository,
  ) {}

  async check(): Promise<SpreadsheetIntegrityResult> {
    const spreadsheet =
      await this.spreadsheetRepository.findSpreadsheet();

    if (!spreadsheet) {
      return {
        status: 'MISSING',
        spreadsheet: null,
      };
    }

    const isValid =
      await this.spreadsheetRepository.verifySpreadsheet(
        spreadsheet.id,
      );

    if (!isValid) {
      return {
        status: 'MISSING',
        spreadsheet: null,
      };
    }

    return {
      status: 'HEALTHY',
      spreadsheet,
    };
  }
}