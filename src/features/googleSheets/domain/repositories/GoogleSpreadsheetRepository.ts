
import type { Spreadsheet } from '../entities/Spreadsheet';

export interface GoogleSpreadsheetRepository {
  findSpreadsheet(): Promise<Spreadsheet | null>;

  createSpreadsheet(): Promise<Spreadsheet>;

  initializeSpreadsheet(
    spreadsheetId: string,
  ): Promise<void>;

  verifySpreadsheet(
    spreadsheetId: string,
  ): Promise<boolean>;

  disconnect(): Promise<void>;
}
