import type { SQLiteDatabase } from 'expo-sqlite';
import { migrateToV8 } from './v8';
import { migrateToV9 } from './migrationV9';

const DATABASE_VERSION = 9;

type ColumnInfo = {
    name: string;
};

type DatabaseVersion = {
    user_version: number;
};

async function getColumnNames(
    db: SQLiteDatabase,
    tableName: string,
): Promise<Set<string>> {
    const columns = await db.getAllAsync<ColumnInfo>(
        `PRAGMA table_info(${tableName});`,
    );

    return new Set(columns.map((column) => column.name));
}

async function ensureReversalColumns(
    db: SQLiteDatabase,
): Promise<void> {
    const columns = await getColumnNames(db, 'ledger_entries');

    if (!columns.has('reversal_of_entry_id')) {
        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN reversal_of_entry_id TEXT
            REFERENCES ledger_entries(id);
        `);
    }

    if (!columns.has('reversal_reason')) {
        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN reversal_reason TEXT;
        `);
    }

    await db.execAsync(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_entries_reversal_of
        ON ledger_entries(reversal_of_entry_id)
        WHERE reversal_of_entry_id IS NOT NULL;
    `);
}

async function ensureReplacementColumn(
    db: SQLiteDatabase,
): Promise<void> {
    const columns = await getColumnNames(db, 'ledger_entries');

    if (!columns.has('replacement_for_entry_id')) {
        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN replacement_for_entry_id TEXT
            REFERENCES ledger_entries(id);
        `);
    }

    await db.execAsync(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_entries_replacement_for
        ON ledger_entries(replacement_for_entry_id)
        WHERE replacement_for_entry_id IS NOT NULL;
    `);
}

export async function migrateToV7(db: SQLiteDatabase): Promise<void> {
    const now = Date.now();

    await db.execAsync(`
        CREATE TABLE IF NOT EXISTS money_accounts (
            id TEXT PRIMARY KEY NOT NULL,
            ledger_id TEXT NOT NULL,
            name TEXT NOT NULL,
            account_type TEXT NOT NULL CHECK (
                account_type IN ('CASH', 'BANK')
            ),
            opening_balance_paisa INTEGER NOT NULL DEFAULT 0
                CHECK (opening_balance_paisa >= 0),
            opening_balance_confirmed INTEGER NOT NULL DEFAULT 0
                CHECK (opening_balance_confirmed IN (0, 1)),
            opening_balance_confirmed_at INTEGER,
            opening_balance_effective_at INTEGER,
            opening_balance_as_of INTEGER,
            is_default INTEGER NOT NULL DEFAULT 0
                CHECK (is_default IN (0, 1)),
            created_at INTEGER NOT NULL,
            UNIQUE (ledger_id, id)
        );

        CREATE INDEX IF NOT EXISTS idx_money_accounts_ledger
            ON money_accounts(ledger_id);

        CREATE UNIQUE INDEX IF NOT EXISTS idx_money_accounts_one_default
            ON money_accounts(ledger_id)
            WHERE is_default = 1;

        CREATE TABLE IF NOT EXISTS income_entries (
            id TEXT PRIMARY KEY NOT NULL,
            ledger_id TEXT NOT NULL,
            money_account_id TEXT NOT NULL,
            amount_paisa INTEGER NOT NULL CHECK (amount_paisa > 0),
            category TEXT,
            note TEXT,
            occurred_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            source TEXT NOT NULL CHECK (
                source IN ('VOICE', 'MANUAL')
            ),
            FOREIGN KEY (ledger_id, money_account_id)
                REFERENCES money_accounts(ledger_id, id)
                ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS expense_categories (
            id TEXT PRIMARY KEY NOT NULL,
            ledger_id TEXT NOT NULL,
            name TEXT NOT NULL,
            normalized_name TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            UNIQUE (ledger_id, normalized_name),
            UNIQUE (ledger_id, id)
        );

        CREATE TABLE IF NOT EXISTS expenses (
            id TEXT PRIMARY KEY NOT NULL,
            ledger_id TEXT NOT NULL,
            money_account_id TEXT NOT NULL,
            category_id TEXT,
            amount_paisa INTEGER NOT NULL CHECK (amount_paisa > 0),
            note TEXT,
            occurred_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            source TEXT NOT NULL CHECK (
                source IN ('VOICE', 'MANUAL')
            ),
            FOREIGN KEY (ledger_id, money_account_id)
                REFERENCES money_accounts(ledger_id, id)
                ON DELETE RESTRICT,
            FOREIGN KEY (ledger_id, category_id)
                REFERENCES expense_categories(ledger_id, id)
                ON DELETE NO ACTION,
            FOREIGN KEY (category_id)
                REFERENCES expense_categories(id)
                ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS money_transfers (
            id TEXT PRIMARY KEY NOT NULL,
            ledger_id TEXT NOT NULL,
            from_money_account_id TEXT NOT NULL,
            to_money_account_id TEXT NOT NULL,
            amount_paisa INTEGER NOT NULL CHECK (amount_paisa > 0),
            note TEXT,
            occurred_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            source TEXT NOT NULL CHECK (
                source IN ('VOICE', 'MANUAL')
            ),
            FOREIGN KEY (ledger_id, from_money_account_id)
                REFERENCES money_accounts(ledger_id, id)
                ON DELETE RESTRICT,
            FOREIGN KEY (ledger_id, to_money_account_id)
                REFERENCES money_accounts(ledger_id, id)
                ON DELETE RESTRICT,
            CHECK (from_money_account_id != to_money_account_id)
        );

        CREATE INDEX IF NOT EXISTS idx_income_ledger_date
            ON income_entries(ledger_id, occurred_at);
        CREATE INDEX IF NOT EXISTS idx_income_money_account
            ON income_entries(money_account_id);
        CREATE INDEX IF NOT EXISTS idx_expenses_ledger_date
            ON expenses(ledger_id, occurred_at);
        CREATE INDEX IF NOT EXISTS idx_expenses_money_account
            ON expenses(money_account_id);
        CREATE INDEX IF NOT EXISTS idx_expenses_category
            ON expenses(category_id);
        CREATE INDEX IF NOT EXISTS idx_money_transfers_ledger_date
            ON money_transfers(ledger_id, occurred_at);
        CREATE INDEX IF NOT EXISTS idx_money_transfers_from
            ON money_transfers(from_money_account_id);
        CREATE INDEX IF NOT EXISTS idx_money_transfers_to
            ON money_transfers(to_money_account_id);
    `);

    const ledgers = await db.getAllAsync<{ ledger_id: string }>(`
        SELECT ledger_id FROM accounts
        UNION
        SELECT ledger_id FROM ledger_entries
        UNION
        SELECT 'default-ledger' AS ledger_id;
    `);

    for (const { ledger_id: ledgerId } of ledgers) {
        await db.runAsync(
            `
                INSERT OR IGNORE INTO money_accounts (
                    id,
                    ledger_id,
                    name,
                    account_type,
                    opening_balance_paisa,
                    opening_balance_confirmed,
                    opening_balance_confirmed_at,
                    opening_balance_effective_at,
                    is_default,
                    created_at
                )
                VALUES (?, ?, 'Cash', 'CASH', 0, 0, NULL, NULL, 1, ?)
            `,
            `default-cash-${ledgerId}`,
            ledgerId,
            now,
        );
    }

    const ledgerColumns = await getColumnNames(db, 'ledger_entries');

    if (!ledgerColumns.has('money_account_id')) {
        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN money_account_id TEXT
            REFERENCES money_accounts(id)
            ON DELETE RESTRICT;
        `);
    }

    await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_entries_money_account
        ON ledger_entries(money_account_id);
    `);
}

export async function migrateDatabase(
    db: SQLiteDatabase,
): Promise<void> {
    const result = await db.getFirstAsync<DatabaseVersion>(
        'PRAGMA user_version;',
    );
    const currentVersion = result?.user_version ?? 0;

    await db.withExclusiveTransactionAsync(async (transaction) => {
        if (currentVersion < 1) {
            await transaction.execAsync(`
                CREATE TABLE accounts (
                    id TEXT PRIMARY KEY NOT NULL,
                    ledger_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    normalized_name TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE INDEX idx_accounts_ledger_id ON accounts(ledger_id);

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
                    amount_paisa INTEGER NOT NULL CHECK (amount_paisa > 0),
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
                        status IN (
                            'PENDING',
                            'PROCESSING',
                            'SYNCED',
                            'FAILED'
                        )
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
            const columns = await getColumnNames(transaction, 'accounts');
            if (!columns.has('phone_number')) {
                await transaction.execAsync(`
                    ALTER TABLE accounts ADD COLUMN phone_number TEXT;
                `);
            }
        }

        if (currentVersion < 3) {
            await ensureReversalColumns(transaction);
        }

        if (currentVersion < 7) {
            await migrateToV7(transaction);
        }

        await ensureReversalColumns(transaction);
        await ensureReplacementColumn(transaction);

        if (currentVersion < 8) {
            await migrateToV8(transaction);
        }
        if (currentVersion < 9) {
            await migrateToV9(transaction);
        }
        if (currentVersion < DATABASE_VERSION) {
            await transaction.execAsync(
                `PRAGMA user_version = ${DATABASE_VERSION};`,
            );
        }
    });

    const finalVersion = await db.getFirstAsync<DatabaseVersion>(
        'PRAGMA user_version;',
    );
    const finalColumns = await getColumnNames(db, 'ledger_entries');
    const moneyTables = await db.getAllAsync<{ name: string }>(`
        SELECT name FROM sqlite_master
        WHERE type = 'table'
          AND name IN (
              'money_accounts',
              'income_entries',
              'expenses',
              'expense_categories',
              'money_transfers'
          );
    `);

    const requiredTables = new Set(
        moneyTables.map((table) => table.name),
    );
    const requiredColumns: Record<string, string[]> = {
        money_accounts: [
            'id',
            'ledger_id',
            'opening_balance_as_of',
            'is_archived',
            'archived_at',
        ],
        income_entries: ['id', 'ledger_id', 'money_account_id'],
        expenses: ['id', 'ledger_id', 'money_account_id', 'category_id'],
        expense_categories: ['id', 'ledger_id'],
        money_transfers: [
            'id',
            'ledger_id',
            'from_money_account_id',
            'to_money_account_id',
            'amount_paisa',
        ],
    };
    const missingRequiredColumns: string[] = [];

    for (const [tableName, columns] of Object.entries(requiredColumns)) {
        const existingColumns = await getColumnNames(db, tableName);
        missingRequiredColumns.push(
            ...columns.filter((column) => !existingColumns.has(column)),
        );
    }

    if (
        finalVersion?.user_version !== DATABASE_VERSION ||
        !finalColumns.has('reversal_of_entry_id') ||
        !finalColumns.has('reversal_reason') ||
        !finalColumns.has('replacement_for_entry_id') ||
        !finalColumns.has('money_account_id') ||
        ![
            'money_accounts',
            'income_entries',
            'expenses',
            'expense_categories',
            'money_transfers',
        ].every((table) => requiredTables.has(table)) ||
        missingRequiredColumns.length > 0
    ) {
        throw new Error('DATABASE_MIGRATION_VERIFICATION_FAILED');
    }
}
