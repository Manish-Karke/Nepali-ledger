import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BACKUP_FORMAT_VERSION,
  BACKUP_TABLES,
  assertBackupSnapshot,
  type BackupRestoreResult,
  type BackupRow,
  type BackupSnapshot,
  type BackupTableName,
  type BackupTableSnapshot,
  type CreateBackupSnapshotInput,
} from '../../domain/entities/BackupSnapshot';
import type {
  BackupSnapshotDataSource,
} from '../../domain/repositories/BackupSnapshotDataSource';

const DELETE_ORDER: readonly BackupTableName[] = [
  'money_transfers',
  'expenses',
  'income_entries',
  'ledger_entries',
  'expense_categories',
  'money_accounts',
  'accounts',
];

const INSERT_ORDER: readonly BackupTableName[] = [
  'accounts',
  'expense_categories',
  'money_accounts',
  'ledger_entries',
  'income_entries',
  'expenses',
  'money_transfers',
];

type TableInfoRow = { name: string };
type DatabaseVersionRow = { user_version: number };
type CountRow = { row_count: number };
type MetadataRow = { value: string };

function getRestoreMarkerKey(ledgerId: string): string {
  return `backup.restore.completed.${ledgerId}`;
}

type DefaultCashSeedRow = {
  id: string;
  ledger_id: string;
  opening_balance_paisa: number;
  opening_balance_confirmed: number;
  is_default: number;
  is_archived: number;
};

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function toBackupRow(
  tableName: BackupTableName,
  columns: string[],
  rawRow: Record<string, unknown>,
): BackupRow {
  const row: BackupRow = {};

  for (const column of columns) {
    const value = rawRow[column];

    if (
      value !== null &&
      typeof value !== 'string' &&
      typeof value !== 'number'
    ) {
      throw new Error(`BACKUP_SQLITE_VALUE_UNSUPPORTED:${tableName}.${column}`);
    }

    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`BACKUP_SQLITE_NUMBER_INVALID:${tableName}.${column}`);
    }

    row[column] = value as string | number | null;
  }

  return row;
}

async function getTableColumns(
  database: SQLiteDatabase,
  tableName: BackupTableName,
): Promise<string[]> {
  const rows = await database.getAllAsync<TableInfoRow>(
    `PRAGMA table_info(${quoteIdentifier(tableName)});`,
  );
  return rows.map((row) => row.name);
}

function sameOrderedStrings(left: string[], right: string[]): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function sameRows(
  left: BackupRow[],
  right: BackupRow[],
  columns: string[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((leftRow, index) => {
    const rightRow = right[index];
    return rightRow !== undefined && columns.every(
      (column) => leftRow[column] === rightRow[column],
    );
  });
}

export class SqliteBackupSnapshotDataSource implements BackupSnapshotDataSource {
  constructor(private readonly database: SQLiteDatabase) {}

  async create(input: CreateBackupSnapshotInput): Promise<BackupSnapshot> {
    if (!input.ledgerId.trim()) {
      throw new Error('BACKUP_LEDGER_ID_REQUIRED');
    }
    if (!input.ownerGoogleAccountId.trim()) {
      throw new Error('BACKUP_OWNER_ID_REQUIRED');
    }
    if (!input.snapshotId.trim()) {
      throw new Error('BACKUP_SNAPSHOT_ID_REQUIRED');
    }
    if (!Number.isSafeInteger(input.createdAt) || input.createdAt <= 0) {
      throw new Error('BACKUP_CREATED_AT_INVALID');
    }

    let snapshot: BackupSnapshot | null = null;

    // The read transaction ensures all seven tables come from one SQLite snapshot.
    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const versionRow = await transaction.getFirstAsync<DatabaseVersionRow>(
        'PRAGMA user_version;',
      );
      const databaseVersion = versionRow?.user_version ?? 0;
      if (!Number.isSafeInteger(databaseVersion) || databaseVersion < 1) {
        throw new Error('BACKUP_DATABASE_VERSION_INVALID');
      }

      const tables = {} as Record<BackupTableName, BackupTableSnapshot>;

      for (const tableName of BACKUP_TABLES) {
        const columns = await getTableColumns(transaction, tableName);
        if (columns.length === 0 || !columns.includes('ledger_id')) {
          throw new Error(`BACKUP_TABLE_SCHEMA_INVALID:${tableName}`);
        }

        const rawRows = await transaction.getAllAsync<Record<string, unknown>>(
          `SELECT * FROM ${quoteIdentifier(tableName)}
           WHERE ledger_id = ?
           ORDER BY rowid ASC`,
          input.ledgerId,
        );

        tables[tableName] = {
          columns,
          rows: rawRows.map((row) => toBackupRow(tableName, columns, row)),
        };
      }

      snapshot = {
        formatVersion: BACKUP_FORMAT_VERSION,
        databaseVersion,
        snapshotId: input.snapshotId,
        ledgerId: input.ledgerId,
        ownerGoogleAccountId: input.ownerGoogleAccountId,
        createdAt: input.createdAt,
        tables,
      };

      assertBackupSnapshot(snapshot);
    });

    if (!snapshot) {
      throw new Error('BACKUP_SNAPSHOT_CREATION_FAILED');
    }

    return snapshot;
  }

  async restore(snapshot: BackupSnapshot): Promise<BackupRestoreResult> {
    assertBackupSnapshot(snapshot);

    const restoredCounts = {
      accounts: 0,
      ledger_entries: 0,
      money_accounts: 0,
      income_entries: 0,
      expense_categories: 0,
      expenses: 0,
      money_transfers: 0,
    } satisfies Record<BackupTableName, number>;

    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      const versionRow = await transaction.getFirstAsync<DatabaseVersionRow>(
        'PRAGMA user_version;',
      );
      const localDatabaseVersion = versionRow?.user_version ?? 0;

      if (snapshot.databaseVersion !== localDatabaseVersion) {
        throw new Error('BACKUP_DATABASE_VERSION_MISMATCH');
      }

      // If SQLite committed the import but the following ownership claim was
      // interrupted, permit an exact retry of the same snapshot. Writes remain
      // readiness-gated until the caller completes ownership claiming.
      const restoreMarkerKey = getRestoreMarkerKey(snapshot.ledgerId);
      const restoreMarker = await transaction.getFirstAsync<MetadataRow>(
        'SELECT value FROM app_metadata WHERE key = ?',
        restoreMarkerKey,
      );

      if (restoreMarker?.value === snapshot.snapshotId) {
        await this.assertSnapshotAlreadyRestored(transaction, snapshot);
        for (const tableName of BACKUP_TABLES) {
          restoredCounts[tableName] = snapshot.tables[tableName].rows.length;
        }
        return;
      }

      if (restoreMarker) {
        throw new Error('A_DIFFERENT_BACKUP_WAS_ALREADY_RESTORED');
      }

      // Refuse to overwrite user data. A newly migrated install may contain
      // exactly one generated, unconfirmed default Cash account from migration V7.
      await this.assertLedgerIsEmpty(transaction, snapshot.ledgerId);

      const localColumns = new Map<BackupTableName, string[]>();
      for (const tableName of BACKUP_TABLES) {
        const columns = await getTableColumns(transaction, tableName);
        localColumns.set(tableName, columns);
        if (!sameOrderedStrings(columns, snapshot.tables[tableName].columns)) {
          throw new Error(`BACKUP_TABLE_SCHEMA_MISMATCH:${tableName}`);
        }
      }

      for (const tableName of DELETE_ORDER) {
        await transaction.runAsync(
          `DELETE FROM ${quoteIdentifier(tableName)} WHERE ledger_id = ?`,
          snapshot.ledgerId,
        );
      }

      for (const tableName of INSERT_ORDER) {
        const tableSnapshot = snapshot.tables[tableName];
        const columns = localColumns.get(tableName);
        if (!columns) {
          throw new Error(`BACKUP_TABLE_SCHEMA_MISSING:${tableName}`);
        }

        if (tableSnapshot.rows.length === 0) {
          continue;
        }

        const columnSql = columns.map(quoteIdentifier).join(', ');
        const placeholders = columns.map(() => '?').join(', ');
        const insertSql = `INSERT INTO ${quoteIdentifier(tableName)} (${columnSql})
          VALUES (${placeholders})`;

        for (const row of tableSnapshot.rows) {
          const values = columns.map((column) => row[column]);
          await transaction.runAsync(insertSql, ...values);
          restoredCounts[tableName] += 1;
        }
      }

      const foreignKeyViolations = await transaction.getAllAsync<{
        table: string;
        rowid: number | null;
        parent: string;
        fkid: number;
      }>('PRAGMA foreign_key_check;');

      if (foreignKeyViolations.length > 0) {
        throw new Error('BACKUP_RESTORE_FOREIGN_KEY_CHECK_FAILED');
      }

      // This marker commits atomically with the restored business rows. It is
      // intentionally stored in app_metadata, not included in cloud snapshots.
      await transaction.runAsync(
        'INSERT INTO app_metadata (key, value) VALUES (?, ?)',
        restoreMarkerKey,
        snapshot.snapshotId,
      );
    });

    return {
      snapshotId: snapshot.snapshotId,
      ledgerId: snapshot.ledgerId,
      restoredCounts,
    };
  }

  private async assertSnapshotAlreadyRestored(
    transaction: SQLiteDatabase,
    snapshot: BackupSnapshot,
  ): Promise<void> {
    for (const tableName of BACKUP_TABLES) {
      const columns = await getTableColumns(transaction, tableName);
      const expected = snapshot.tables[tableName];
      if (!sameOrderedStrings(columns, expected.columns)) {
        throw new Error(`RESTORE_RETRY_SCHEMA_MISMATCH:${tableName}`);
      }

      const rawRows = await transaction.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM ${quoteIdentifier(tableName)}
         WHERE ledger_id = ?
         ORDER BY rowid ASC`,
        snapshot.ledgerId,
      );
      const localRows = rawRows.map((row) => toBackupRow(tableName, columns, row));
      if (!sameRows(localRows, expected.rows, columns)) {
        throw new Error(`RESTORE_RETRY_DATA_MISMATCH:${tableName}`);
      }
    }
  }

  private async assertLedgerIsEmpty(
    transaction: SQLiteDatabase,
    ledgerId: string,
  ): Promise<void> {
    for (const tableName of BACKUP_TABLES) {
      if (tableName === 'money_accounts') {
        const moneyAccounts = await transaction.getAllAsync<DefaultCashSeedRow>(
          `SELECT
             id,
             ledger_id,
             opening_balance_paisa,
             opening_balance_confirmed,
             is_default,
             is_archived
           FROM money_accounts
           WHERE ledger_id = ?`,
          ledgerId,
        );

        if (moneyAccounts.length === 0) {
          continue;
        }

        const seed = moneyAccounts[0];
        const isOnlyGeneratedCashSeed =
          moneyAccounts.length === 1 &&
          seed !== undefined &&
          seed.id === `default-cash-${ledgerId}` &&
          seed.ledger_id === ledgerId &&
          seed.opening_balance_paisa === 0 &&
          seed.opening_balance_confirmed === 0 &&
          seed.is_default === 1 &&
          seed.is_archived === 0;

        if (!isOnlyGeneratedCashSeed) {
          throw new Error('RESTORE_REQUIRES_EMPTY_LOCAL_LEDGER');
        }

        continue;
      }

      const count = await transaction.getFirstAsync<CountRow>(
        `SELECT COUNT(*) AS row_count
         FROM ${quoteIdentifier(tableName)}
         WHERE ledger_id = ?`,
        ledgerId,
      );

      if ((count?.row_count ?? 0) > 0) {
        throw new Error('RESTORE_REQUIRES_EMPTY_LOCAL_LEDGER');
      }
    }
  }
}
