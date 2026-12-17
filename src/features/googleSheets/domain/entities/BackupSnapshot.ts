export const BACKUP_FORMAT_VERSION = 2 as const;

export const BACKUP_TABLES = [
  'accounts',
  'ledger_entries',
  'money_accounts',
  'income_entries',
  'expense_categories',
  'expenses',
  'money_transfers',
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

/** SQLite scalar values used by the current application tables. */
export type BackupScalar = string | number | null;

export type BackupRow = Record<string, BackupScalar>;

export interface BackupTableSnapshot {
  /** Exact column order reported by PRAGMA table_info. */
  columns: string[];
  rows: BackupRow[];
}

export type BackupSnapshotTables = Record<
  BackupTableName,
  BackupTableSnapshot
>;

export interface BackupSnapshot {
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  databaseVersion: number;
  snapshotId: string;
  ledgerId: string;
  ownerGoogleAccountId: string;
  createdAt: number;
  tables: BackupSnapshotTables;
}

export interface CreateBackupSnapshotInput {
  snapshotId: string;
  ledgerId: string;
  ownerGoogleAccountId: string;
  createdAt: number;
}

export interface BackupRestoreResult {
  snapshotId: string;
  ledgerId: string;
  restoredCounts: Record<BackupTableName, number>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBackupScalar(value: unknown): value is BackupScalar {
  return (
    value === null ||
    typeof value === 'string' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

/** Validate untrusted JSON read from Google Sheets before it reaches SQLite. */
export function assertBackupSnapshot(value: unknown): asserts value is BackupSnapshot {
  if (!isRecord(value)) {
    throw new Error('BACKUP_SNAPSHOT_INVALID_OBJECT');
  }

  if (value.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error('BACKUP_FORMAT_VERSION_UNSUPPORTED');
  }

  if (
    typeof value.databaseVersion !== 'number' ||
    !Number.isSafeInteger(value.databaseVersion) ||
    value.databaseVersion < 1
  ) {
    throw new Error('BACKUP_DATABASE_VERSION_INVALID');
  }

  if (typeof value.snapshotId !== 'string' || !value.snapshotId.trim()) {
    throw new Error('BACKUP_SNAPSHOT_ID_INVALID');
  }

  if (typeof value.ledgerId !== 'string' || !value.ledgerId.trim()) {
    throw new Error('BACKUP_LEDGER_ID_INVALID');
  }

  if (
    typeof value.ownerGoogleAccountId !== 'string' ||
    !value.ownerGoogleAccountId.trim()
  ) {
    throw new Error('BACKUP_OWNER_ID_INVALID');
  }

  if (
    typeof value.createdAt !== 'number' ||
    !Number.isSafeInteger(value.createdAt) ||
    value.createdAt <= 0
  ) {
    throw new Error('BACKUP_CREATED_AT_INVALID');
  }

  if (!isRecord(value.tables)) {
    throw new Error('BACKUP_TABLES_INVALID');
  }

  const actualTableNames = Object.keys(value.tables).sort();
  const expectedTableNames = [...BACKUP_TABLES].sort();

  if (
    actualTableNames.length !== expectedTableNames.length ||
    actualTableNames.some((tableName, index) => tableName !== expectedTableNames[index])
  ) {
    throw new Error('BACKUP_TABLE_SET_MISMATCH');
  }

  for (const tableName of BACKUP_TABLES) {
    const table = value.tables[tableName];
    if (!isRecord(table)) {
      throw new Error(`BACKUP_TABLE_INVALID:${tableName}`);
    }

    if (!Array.isArray(table.columns) || table.columns.length === 0) {
      throw new Error(`BACKUP_TABLE_COLUMNS_INVALID:${tableName}`);
    }

    const columns = table.columns;
    if (
      columns.some((column) => typeof column !== 'string' || !column.trim()) ||
      new Set(columns).size !== columns.length ||
      !columns.includes('ledger_id')
    ) {
      throw new Error(`BACKUP_TABLE_COLUMNS_INVALID:${tableName}`);
    }

    if (!Array.isArray(table.rows)) {
      throw new Error(`BACKUP_TABLE_ROWS_INVALID:${tableName}`);
    }

    for (const row of table.rows) {
      if (!isRecord(row)) {
        throw new Error(`BACKUP_ROW_INVALID:${tableName}`);
      }

      const rowKeys = Object.keys(row).sort();
      const expectedKeys = [...columns].sort();
      if (
        rowKeys.length !== expectedKeys.length ||
        rowKeys.some((key, index) => key !== expectedKeys[index])
      ) {
        throw new Error(`BACKUP_ROW_COLUMNS_MISMATCH:${tableName}`);
      }

      for (const column of columns) {
        if (!isBackupScalar(row[column])) {
          throw new Error(`BACKUP_ROW_VALUE_UNSUPPORTED:${tableName}.${column}`);
        }
      }

      if (row.ledger_id !== value.ledgerId) {
        throw new Error(`BACKUP_ROW_LEDGER_MISMATCH:${tableName}`);
      }
    }
  }
}
