export interface SpreadsheetSyncResult {
  /** Number of outbox events attempted during this sync. */
  processedCount: number;

  /** Number of events successfully exported. */
  syncedCount: number;

  /** Number of events that failed to export. */
  failedCount: number;
}