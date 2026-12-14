import type { Spreadsheet } from '../../domain/entities/Spreadsheet';

import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';

import type { SpreadsheetSyncRepository } from '../../domain/repositories/SpreadsheetSyncRepository';

export interface RecoverSpreadsheetResult {
  spreadsheet: Spreadsheet;
  created: boolean;
}

export class RecoverSpreadsheet {
  constructor(
    private readonly spreadsheetRepository: GoogleSpreadsheetRepository,
    private readonly spreadsheetSyncRepository: SpreadsheetSyncRepository,
  ) {}

  async execute(): Promise<RecoverSpreadsheetResult> {
    const existing =
      await this.spreadsheetRepository.findSpreadsheet();

    let spreadsheet: Spreadsheet;
    let created = false;

    if (
      existing &&
      await this.spreadsheetRepository.verifySpreadsheet(existing.id)
    ) {
      spreadsheet = existing;
    } else {
      spreadsheet =
        await this.spreadsheetRepository.createSpreadsheet();

      created = true;
    }

    await this.spreadsheetRepository.initializeSpreadsheet(
      spreadsheet.id,
    );

    await this.spreadsheetSyncRepository.markSyncPending();

    return {
      spreadsheet,
      created,
    };
  }
}

export function createRecoverSpreadsheet(
  spreadsheetRepository: GoogleSpreadsheetRepository,
  spreadsheetSyncRepository: SpreadsheetSyncRepository,
): RecoverSpreadsheet {
  return new RecoverSpreadsheet(
    spreadsheetRepository,
    spreadsheetSyncRepository,
  );
}