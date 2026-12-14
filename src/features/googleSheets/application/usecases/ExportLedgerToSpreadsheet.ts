import type {
  SpreadsheetSyncRepository,
} from '../../domain/repositories/SpreadsheetSyncRepository';

export class ExportLedgerToSpreadsheet {
  constructor(
    private readonly spreadsheetSyncRepository: SpreadsheetSyncRepository,
  ) {}

  async execute(ledgerId: string) {
    if (!ledgerId.trim()) {
      throw new Error('LEDGER_ID_REQUIRED');
    }

    return this.spreadsheetSyncRepository.exportHistoricalEntries(
      ledgerId,
    );
  }
}

export function createExportLedgerToSpreadsheet(
  repository: SpreadsheetSyncRepository,
): ExportLedgerToSpreadsheet {
  return new ExportLedgerToSpreadsheet(repository);
}