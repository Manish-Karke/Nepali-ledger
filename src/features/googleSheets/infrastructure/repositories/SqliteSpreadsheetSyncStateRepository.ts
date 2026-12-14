
import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  SpreadsheetSyncState,
} from '../../domain/entities/SpreadsheetSyncState';

import type {
  SpreadsheetSyncStateRepository,
} from '../../domain/repositories/SpreadsheetSyncStateRepository';

const STORAGE_KEY_PREFIX = 'google-sheets.sync-state.v1';

function isSpreadsheetSyncState(
  value: unknown,
): value is SpreadsheetSyncState {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  const validConnectionStatuses = [
    'disconnected',
    'connected',
    'reauthorization_required',
    'spreadsheet_missing',
    'error',
  ];

  const validSyncStatuses = [
    'idle',
    'pending',
    'syncing',
    'synced',
    'failed',
  ];

  return (
    validConnectionStatuses.includes(
      candidate.connectionStatus as string,
    ) &&
    validSyncStatuses.includes(candidate.syncStatus as string) &&
    (
      typeof candidate.spreadsheetId === 'string' ||
      candidate.spreadsheetId === null
    ) &&
    (
      typeof candidate.lastSyncedAt === 'number' ||
      candidate.lastSyncedAt === null
    ) &&
    typeof candidate.pendingChanges === 'number' &&
    Number.isSafeInteger(candidate.pendingChanges) &&
    candidate.pendingChanges >= 0 &&
    (
      typeof candidate.lastErrorCode === 'string' ||
      candidate.lastErrorCode === null
    )
  );
}

export class SqliteSpreadsheetSyncStateRepository
  implements SpreadsheetSyncStateRepository
{
  constructor(
    private readonly database: SQLiteDatabase,
  ) {}

  async findByGoogleAccountId(
    googleAccountId: string,
  ): Promise<SpreadsheetSyncState | null> {
    this.assertGoogleAccountId(googleAccountId);

    const key = this.getKey(googleAccountId);

    const row = await this.database.getFirstAsync<{
      value: string;
    }>(
      `
        SELECT value
        FROM app_metadata
        WHERE key = ?;
      `,
      key,
    );

    if (!row) {
      return null;
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(row.value);
    } catch {
      throw new Error('INVALID_PERSISTED_SYNC_STATE_JSON');
    }

    if (!isSpreadsheetSyncState(parsed)) {
      throw new Error('INVALID_PERSISTED_SYNC_STATE');
    }

    return parsed;
  }

  async save(
    googleAccountId: string,
    state: SpreadsheetSyncState,
  ): Promise<void> {
    this.assertGoogleAccountId(googleAccountId);

    if (!isSpreadsheetSyncState(state)) {
      throw new Error('INVALID_SPREADSHEET_SYNC_STATE');
    }

    const key = this.getKey(googleAccountId);

    await this.database.runAsync(
      `
        INSERT INTO app_metadata (key, value)
        VALUES (?, ?)
        ON CONFLICT(key)
        DO UPDATE SET value = excluded.value;
      `,
      key,
      JSON.stringify(state),
    );
  }

  private getKey(googleAccountId: string): string {
    return `${STORAGE_KEY_PREFIX}.${encodeURIComponent(
      googleAccountId,
    )}`;
  }

  private assertGoogleAccountId(
    googleAccountId: string,
  ): void {
    if (!googleAccountId.trim()) {
      throw new Error('GOOGLE_ACCOUNT_ID_REQUIRED');
    }
  }
}

export function createSqliteSpreadsheetSyncStateRepository(
  database: SQLiteDatabase,
): SpreadsheetSyncStateRepository {
  return new SqliteSpreadsheetSyncStateRepository(database);
}
