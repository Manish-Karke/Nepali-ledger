
import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_VERSION = 2;

export async function migrateDatabase(
  db: SQLiteDatabase,
): Promise<void> {
  const result = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );

  const currentVersion = result?.user_version ?? 0;

  if (currentVersion >= DATABASE_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (currentVersion < 1) {
      await db.execAsync(`
        CREATE TABLE accounts (
          id TEXT PRIMARY KEY NOT NULL,
          ledger_id TEXT NOT NULL,
          name TEXT NOT NULL,
          normalized_name TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE INDEX idx_accounts_ledger_id
          ON accounts(ledger_id);

        CREATE TABLE ledger_entries (
          id TEXT PRIMARY KEY NOT NULL,
          draft_id TEXT NOT NULL UNIQUE,
          ledger_id TEXT NOT NULL,
          account_id TEXT NOT NULL,
          type TEXT NOT NULL CHECK (
            type IN (
              'LENT',
              'BORROWED',
              'REPAYMENT_RECEIVED',
              'REPAYMENT_MADE'
            )
          ),
          amount_paisa INTEGER NOT NULL CHECK (
            amount_paisa > 0
          ),
          note TEXT,
          occurred_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          source TEXT NOT NULL CHECK (
            source IN ('VOICE', 'MANUAL')
          ),
          revision INTEGER NOT NULL DEFAULT 1,
          updated_at INTEGER NOT NULL,
          deleted_at INTEGER,
          FOREIGN KEY (account_id)
            REFERENCES accounts(id)
            ON DELETE RESTRICT
        );

        CREATE INDEX idx_entries_ledger_occurred
          ON ledger_entries(ledger_id, occurred_at DESC);

        CREATE INDEX idx_entries_account
          ON ledger_entries(account_id);

        CREATE TABLE export_outbox (
          id TEXT PRIMARY KEY NOT NULL,
          entity_id TEXT NOT NULL,
          operation TEXT NOT NULL CHECK (
            operation IN ('UPSERT', 'DELETE')
          ),
          status TEXT NOT NULL CHECK (
            status IN ('PENDING', 'PROCESSING', 'SYNCED', 'FAILED')
          ),
          attempts INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          last_error TEXT
        );

        CREATE INDEX idx_outbox_status_created
          ON export_outbox(status, created_at);

        CREATE TABLE app_metadata (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
    }

    if (currentVersion < 2) {
      await db.execAsync(`
        ALTER TABLE accounts
        ADD COLUMN phone_number TEXT;
      `);
    }

    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });
}
