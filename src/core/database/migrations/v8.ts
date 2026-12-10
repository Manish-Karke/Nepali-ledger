import type { SQLiteDatabase } from 'expo-sqlite';

type ColumnInfo = {
  name: string;
};

export async function migrateToV8(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<ColumnInfo>(
    'PRAGMA table_info(money_accounts);',
  );
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has('is_archived')) {
    await db.execAsync(`
      ALTER TABLE money_accounts
      ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0
      CHECK (is_archived IN (0, 1));
    `);
  }

  if (!columnNames.has('archived_at')) {
    await db.execAsync(`
      ALTER TABLE money_accounts
      ADD COLUMN archived_at INTEGER;
    `);
  }

  await db.execAsync(`
    DROP INDEX IF EXISTS idx_money_accounts_one_default;

    CREATE UNIQUE INDEX idx_money_accounts_one_default
    ON money_accounts(ledger_id)
    WHERE is_default = 1 AND is_archived = 0;
  `);
}
