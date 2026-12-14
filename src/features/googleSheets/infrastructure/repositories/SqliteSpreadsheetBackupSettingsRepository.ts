
import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  SpreadsheetBackupSettings,
  SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY_PREFIX = 'google-sheets.backup-settings.v1';

/* -------------------------------------------------------------------------- */
/* Validation                                                                 */
/* -------------------------------------------------------------------------- */

function isSpreadsheetBackupSettings(
  value: unknown,
): value is SpreadsheetBackupSettings {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.googleAccountId === 'string' &&
    candidate.googleAccountId.trim().length > 0 &&
    typeof candidate.enabled === 'boolean' &&
    (
      typeof candidate.consentedAt === 'number' ||
      candidate.consentedAt === null
    ) &&
    (
      candidate.consentedAt === null ||
      Number.isFinite(candidate.consentedAt)
    ) &&
    typeof candidate.updatedAt === 'number' &&
    Number.isFinite(candidate.updatedAt)
  );
}

/* -------------------------------------------------------------------------- */
/* Implementation                                                             */
/* -------------------------------------------------------------------------- */

export class SqliteSpreadsheetBackupSettingsRepository
  implements SpreadsheetBackupSettingsRepository
{
  constructor(
    private readonly database: SQLiteDatabase,
  ) {}

  /**
   * Retrieves backup settings for a specific Google account.
   */
  async findByGoogleAccountId(
    googleAccountId: string,
  ): Promise<SpreadsheetBackupSettings | null> {
    this.assertGoogleAccountId(googleAccountId);

    const key = this.getStorageKey(googleAccountId);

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
      throw new Error('INVALID_BACKUP_SETTINGS_JSON');
    }

    if (!isSpreadsheetBackupSettings(parsed)) {
      throw new Error('INVALID_BACKUP_SETTINGS');
    }

    if (parsed.googleAccountId !== googleAccountId) {
      throw new Error('BACKUP_SETTINGS_ACCOUNT_MISMATCH');
    }

    return parsed;
  }

  /**
   * Creates or updates backup settings for a Google account.
   */
  async save(
    settings: SpreadsheetBackupSettings,
  ): Promise<void> {
    if (!isSpreadsheetBackupSettings(settings)) {
      throw new Error('INVALID_BACKUP_SETTINGS');
    }

    if (!settings.googleAccountId.trim()) {
      throw new Error('GOOGLE_ACCOUNT_ID_REQUIRED');
    }

    const key = this.getStorageKey(settings.googleAccountId);

    await this.database.runAsync(
      `
        INSERT INTO app_metadata (key, value)
        VALUES (?, ?)
        ON CONFLICT(key)
        DO UPDATE SET value = excluded.value;
      `,
      key,
      JSON.stringify(settings),
    );
  }

  /* ------------------------------------------------------------------------ */
  /* Private helpers                                                          */
  /* ------------------------------------------------------------------------ */

  private getStorageKey(googleAccountId: string): string {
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

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createSqliteSpreadsheetBackupSettingsRepository(
  database: SQLiteDatabase,
): SpreadsheetBackupSettingsRepository {
  return new SqliteSpreadsheetBackupSettingsRepository(database);
}
