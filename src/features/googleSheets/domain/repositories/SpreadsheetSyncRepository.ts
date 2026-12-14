import type { SpreadsheetSyncState } from '../entities/SpreadsheetSyncState';
import type { SpreadsheetSyncResult } from '../types/SpreadsheetSyncResult';

export interface SpreadsheetSyncRepository {
  /**
   * Exports all existing transactions for the initial backup.
   */
  exportHistoricalEntries(
    ledgerId: string,
  ): Promise<SpreadsheetSyncResult>;

  /**
   * Exports pending outbox events for incremental synchronization.
   */
  syncPendingEntries(): Promise<SpreadsheetSyncResult>;

  getSyncState(): Promise<SpreadsheetSyncState>;

  markSyncPending(): Promise<void>;
}