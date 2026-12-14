import type { SpreadsheetSyncState } from '../entities/SpreadsheetSyncState';

export interface SpreadsheetSyncStateRepository {
  findByGoogleAccountId(
    googleAccountId: string,
  ): Promise<SpreadsheetSyncState | null>;

  save(
    googleAccountId: string,
    state: SpreadsheetSyncState,
  ): Promise<void>;
}