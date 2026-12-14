
export type SpreadsheetConnectionStatus =
  | 'disconnected'
  | 'connected'
  | 'reauthorization_required'
  | 'spreadsheet_missing'
  | 'error';

export type SpreadsheetSyncStatus =
  | 'idle'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed';

export interface SpreadsheetSyncState {
  connectionStatus: SpreadsheetConnectionStatus;
  syncStatus: SpreadsheetSyncStatus;
  spreadsheetId: string | null;
  lastSyncedAt: number | null;
  pendingChanges: number;
  lastErrorCode: string | null;
}
