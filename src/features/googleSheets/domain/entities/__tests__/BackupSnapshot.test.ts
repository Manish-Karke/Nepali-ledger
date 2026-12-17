import { describe, expect, it } from '@jest/globals';

import {
  BACKUP_FORMAT_VERSION,
  BACKUP_TABLES,
  assertBackupSnapshot,
  type BackupSnapshot,
  type BackupSnapshotTables,
} from '../BackupSnapshot';

function createValidSnapshot(): BackupSnapshot {
  const tables = {} as BackupSnapshotTables;

  for (const tableName of BACKUP_TABLES) {
    tables[tableName] = {
      columns: ['id', 'ledger_id'],
      rows: [],
    };
  }

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    databaseVersion: 9,
    snapshotId: 'snapshot-001',
    ledgerId: 'default-ledger',
    ownerGoogleAccountId: 'google-account-001',
    createdAt: 1_765_700_000_000,
    tables,
  };
}

describe('assertBackupSnapshot', () => {
  it('accepts a valid version 2 snapshot with all business tables', () => {
    expect(() => assertBackupSnapshot(createValidSnapshot())).not.toThrow();
  });

  it('rejects an unsupported backup format version', () => {
    const invalid: unknown = {
      ...createValidSnapshot(),
      formatVersion: 1,
    };

    expect(() => assertBackupSnapshot(invalid)).toThrow(
      'BACKUP_FORMAT_VERSION_UNSUPPORTED',
    );
  });

  it('rejects a row from another ledger', () => {
    const snapshot = createValidSnapshot();
    snapshot.tables.accounts.rows = [
      { id: 'account-001', ledger_id: 'another-ledger' },
    ];

    expect(() => assertBackupSnapshot(snapshot)).toThrow(
      'BACKUP_ROW_LEDGER_MISMATCH:accounts',
    );
  });

  it('rejects nested values that cannot be bound to SQLite', () => {
    const snapshot = createValidSnapshot();
    snapshot.tables.accounts.columns = ['id', 'ledger_id', 'extra'];
    snapshot.tables.accounts.rows = [
      {
        id: 'account-001',
        ledger_id: 'default-ledger',
        extra: { unexpected: true } as unknown as string,
      },
    ];

    expect(() => assertBackupSnapshot(snapshot)).toThrow(
      'BACKUP_ROW_VALUE_UNSUPPORTED:accounts.extra',
    );
  });

  it('rejects duplicated column names', () => {
    const snapshot = createValidSnapshot();
    snapshot.tables.accounts.columns = ['id', 'ledger_id', 'id'];

    expect(() => assertBackupSnapshot(snapshot)).toThrow(
      'BACKUP_TABLE_COLUMNS_INVALID:accounts',
    );
  });
});
