import type {
  SpreadsheetSyncRepository,
} from '../../domain/repositories/SpreadsheetSyncRepository';

export type SyncLedgerResult = Awaited<
  ReturnType<SpreadsheetSyncRepository['syncPendingEntries']>
>;

export class SyncLedgerToSpreadsheet {
  constructor(
    private readonly spreadsheetSyncRepository:
      SpreadsheetSyncRepository,
  ) {}

  async execute(): Promise<SyncLedgerResult> {
    return this.spreadsheetSyncRepository.syncPendingEntries();
  }
}

export function createSyncLedgerToSpreadsheet(
  spreadsheetSyncRepository: SpreadsheetSyncRepository,
): SyncLedgerToSpreadsheet {
  return new SyncLedgerToSpreadsheet(
    spreadsheetSyncRepository,
  );
}