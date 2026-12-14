import { createSqliteTestDatabase } from '../../../features/ledger/data/repositories/test-utils/sqliteTestDatabase';
import { migrateDatabase, migrateToV7 } from './migration';

describe('V7 database migration', () => {
    it('migrates a fresh database from version 0', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);

            const version =
                await testDatabase.database.getFirstAsync<{ user_version: number }>(
                    'PRAGMA user_version;',
                );
            const defaultCash =
                await testDatabase.database.getFirstAsync<{
                    id: string;
                    opening_balance_as_of: number | null;
                }>(`
                    SELECT id, opening_balance_as_of
                    FROM money_accounts
                    WHERE ledger_id = 'default-ledger' AND is_default = 1;
                `);
            const accountColumnNames = await testDatabase.database.getAllAsync<{
                name: string;
            }>('PRAGMA table_info(money_accounts);');
const outboxColumns = await testDatabase.database.getAllAsync<{
    name: string;
}>('PRAGMA table_info(export_outbox);');

expect(version?.user_version).toBe(9);

expect(outboxColumns.map((column) => column.name)).toContain(
    'processing_started_at',
);

            expect(version?.user_version).toBe(9);
            
            expect(defaultCash).toEqual({
                id: 'default-cash-default-ledger',
                opening_balance_as_of: null,
            });
            expect(accountColumnNames.map((column) => column.name)).toContain(
                'opening_balance_as_of',
            );
        } finally {
            testDatabase.close();
        }
    });

    it('upgrades V6 without assigning existing ledger entries to an account', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await testDatabase.database.execAsync(`
                PRAGMA foreign_keys = ON;
                PRAGMA user_version = 6;

                CREATE TABLE accounts (
                    id TEXT PRIMARY KEY NOT NULL,
                    ledger_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    normalized_name TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    phone_number TEXT
                );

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
                    reversal_of_entry_id TEXT REFERENCES ledger_entries(id),
                    reversal_reason TEXT,
                    replacement_for_entry_id TEXT REFERENCES ledger_entries(id),
                    FOREIGN KEY (account_id)
                        REFERENCES accounts(id)
                        ON DELETE RESTRICT
                );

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

                CREATE TABLE app_metadata (
                    key TEXT PRIMARY KEY NOT NULL,
                    value TEXT NOT NULL
                );

                INSERT INTO accounts (
                    id, ledger_id, name, normalized_name, created_at
                )
                VALUES (
                    'account-1', 'ledger-1', 'Ram', 'ram', 1000
                );
                INSERT INTO accounts (
                    id, ledger_id, name, normalized_name, created_at
                )
                VALUES (
                    'account-2', 'ledger-2', 'Sita', 'sita', 1000
                );

                INSERT INTO ledger_entries (
                    id,
                    draft_id,
                    ledger_id,
                    account_id,
                    type,
                    amount_paisa,
                    note,
                    occurred_at,
                    created_at,
                    source,
                    updated_at
                )
                VALUES (
                    'entry-1',
                    'draft-1',
                    'ledger-1',
                    'account-1',
                    'LENT',
                    12500,
                    'Existing debt',
                    2000,
                    2000,
                    'MANUAL',
                    2000
                );

                INSERT INTO ledger_entries (
                    id, draft_id, ledger_id, account_id, type,
                    amount_paisa, occurred_at, created_at, source, updated_at,
                    reversal_of_entry_id, reversal_reason
                )
                VALUES (
                    'entry-reversal', 'draft-reversal', 'ledger-1',
                    'account-1', 'BORROWED', 12500, 3000, 3000,
                    'MANUAL', 3000, 'entry-1', 'Correction'
                );

                INSERT INTO ledger_entries (
                    id, draft_id, ledger_id, account_id, type,
                    amount_paisa, occurred_at, created_at, source, updated_at,
                    replacement_for_entry_id
                )
                VALUES (
                    'entry-replacement', 'draft-replacement', 'ledger-1',
                    'account-1', 'LENT', 14000, 4000, 4000,
                    'MANUAL', 4000, 'entry-1'
                );

                INSERT INTO export_outbox (
                    id, entity_id, operation, status, attempts, created_at
                )
                VALUES
                    ('outbox-1', 'entry-1', 'UPSERT', 'SYNCED', 1, 2000),
                    ('outbox-2', 'entry-reversal', 'UPSERT', 'PENDING', 0, 3000);
            `);

            await migrateDatabase(testDatabase.database);

            const version =
                await testDatabase.database.getFirstAsync<{ user_version: number }>(
                    'PRAGMA user_version;',
                );
            expect(version?.user_version).toBe(9);
            

            const moneyAccount =
                await testDatabase.database.getFirstAsync<{
                    id: string;
                    account_type: string;
                    opening_balance_confirmed: number;
                    opening_balance_confirmed_at: number | null;
                    opening_balance_effective_at: number | null;
                    is_default: number;
                }>(`
                    SELECT
                        id,
                        account_type,
                        opening_balance_confirmed,
                        opening_balance_confirmed_at,
                        opening_balance_effective_at,
                        is_default
                    FROM money_accounts
                    WHERE ledger_id = 'ledger-1';
                `);

            expect(moneyAccount).toEqual(
                expect.objectContaining({
                    id: 'default-cash-ledger-1',
                    account_type: 'CASH',
                    opening_balance_confirmed: 0,
                    opening_balance_confirmed_at: null,
                    opening_balance_effective_at: null,
                    is_default: 1,
                }),
            );

            const existingEntry =
                await testDatabase.database.getFirstAsync<{
                    id: string;
                    amount_paisa: number;
                    money_account_id: string | null;
                }>(`
                    SELECT id, amount_paisa, money_account_id
                    FROM ledger_entries
                    WHERE id = 'entry-1';
                `);

            expect(existingEntry).toEqual({
                id: 'entry-1',
                amount_paisa: 12500,
                money_account_id: null,
            });

            const transferTable =
                await testDatabase.database.getFirstAsync<{
                    name: string;
                }>(`
                    SELECT name
                    FROM sqlite_master
                    WHERE type = 'table' AND name = 'money_transfers';
                `);

            expect(transferTable?.name).toBe('money_transfers');

            const preservedRecords =
                await testDatabase.database.getFirstAsync<{
                    reversal_of_entry_id: string;
                    reversal_reason: string;
                    replacement_for_entry_id: string;
                    outbox_count: number;
                }>(`
                    SELECT
                        reversal.reversal_of_entry_id,
                        reversal.reversal_reason,
                        replacement.replacement_for_entry_id,
                        (
                            SELECT COUNT(*) FROM export_outbox
                        ) AS outbox_count
                    FROM ledger_entries AS reversal
                    JOIN ledger_entries AS replacement
                        ON replacement.id = 'entry-replacement'
                    WHERE reversal.id = 'entry-reversal';
                `);

            expect(preservedRecords).toEqual({
                reversal_of_entry_id: 'entry-1',
                reversal_reason: 'Correction',
                replacement_for_entry_id: 'entry-1',
                outbox_count: 2,
            });
        } finally {
            testDatabase.close();
        }
    });

    it('can run the V7 migration twice', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await migrateToV7(testDatabase.database);
            await migrateToV7(testDatabase.database);

            const version =
                await testDatabase.database.getFirstAsync<{ user_version: number }>(
                    'PRAGMA user_version;',
                );

            expect(version?.user_version).toBe(9);

            const cashAccounts =
                await testDatabase.database.getAllAsync<{ id: string }>(`
                    SELECT id
                    FROM money_accounts
                    WHERE ledger_id = 'default-ledger';
                `);

            expect(cashAccounts).toHaveLength(1);
        } finally {
            testDatabase.close();
        }
    });

    it('does not advance user_version when a migration fails', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await testDatabase.database.execAsync(`
                PRAGMA user_version = 6;
                CREATE TABLE accounts (id TEXT PRIMARY KEY NOT NULL);
                CREATE TABLE ledger_entries (id TEXT PRIMARY KEY NOT NULL);
            `);

            await expect(migrateDatabase(testDatabase.database)).rejects.toThrow();

            const version =
                await testDatabase.database.getFirstAsync<{ user_version: number }>(
                    'PRAGMA user_version;',
                );
            const migratedTable =
                await testDatabase.database.getFirstAsync<{ name: string }>(`
                    SELECT name FROM sqlite_master
                    WHERE type = 'table' AND name = 'money_accounts';
                `);

            expect(version?.user_version).toBe(6);
            expect(migratedTable).toBeNull();
        } finally {
            testDatabase.close();
        }
    });

    it('rejects cross-ledger account and category references', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await testDatabase.database.execAsync(`
                INSERT INTO money_accounts (
                    id, ledger_id, name, account_type, created_at
                )
                VALUES
                    ('cash-a', 'ledger-a', 'Cash A', 'CASH', 1),
                    ('cash-a2', 'ledger-a', 'Cash A2', 'BANK', 1),
                    ('cash-b', 'ledger-b', 'Cash B', 'CASH', 1);
                INSERT INTO expense_categories (
                    id, ledger_id, name, normalized_name, created_at
                )
                VALUES ('category-b', 'ledger-b', 'Food', 'food', 1);
            `);

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO income_entries (
                        id, ledger_id, money_account_id, amount_paisa,
                        occurred_at, created_at, source
                    ) VALUES ('income-cross', 'ledger-a', 'cash-b', 100, 1, 1, 'MANUAL');`,
                ),
            ).rejects.toThrow();

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO expenses (
                        id, ledger_id, money_account_id, category_id,
                        amount_paisa, occurred_at, created_at, source
                    ) VALUES (
                        'expense-cross-account', 'ledger-a', 'cash-b',
                        NULL, 100, 1, 1, 'MANUAL'
                    );`,
                ),
            ).rejects.toThrow();

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO expenses (
                        id, ledger_id, money_account_id, category_id,
                        amount_paisa, occurred_at, created_at, source
                    ) VALUES (
                        'expense-cross-category', 'ledger-a', 'cash-a',
                        'category-b', 100, 1, 1, 'MANUAL'
                    );`,
                ),
            ).rejects.toThrow();

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO money_transfers (
                        id, ledger_id, from_money_account_id,
                        to_money_account_id, amount_paisa,
                        occurred_at, created_at, source
                    ) VALUES (
                        'transfer-cross', 'ledger-a', 'cash-a', 'cash-b',
                        100, 1, 1, 'MANUAL'
                    );`,
                ),
            ).rejects.toThrow();

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO money_transfers (
                        id, ledger_id, from_money_account_id,
                        to_money_account_id, amount_paisa,
                        occurred_at, created_at, source
                    ) VALUES (
                        'transfer-self', 'ledger-a', 'cash-a', 'cash-a',
                        100, 1, 1, 'MANUAL'
                    );`,
                ),
            ).rejects.toThrow();

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO money_transfers (
                        id, ledger_id, from_money_account_id,
                        to_money_account_id, amount_paisa,
                        occurred_at, created_at, source
                    ) VALUES (
                        'transfer-zero', 'ledger-a', 'cash-a', 'cash-a2',
                        0, 1, 1, 'MANUAL'
                    );`,
                ),
            ).rejects.toThrow();
        } finally {
            testDatabase.close();
        }
    });

    it('allows only one default Cash account per ledger', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);

            await expect(
                testDatabase.database.runAsync(
                    `INSERT INTO money_accounts (
                        id, ledger_id, name, account_type, is_default, created_at
                    ) VALUES (
                        'second-default-cash', 'default-ledger', 'Cash 2',
                        'CASH', 1, 1
                    );`,
                ),
            ).rejects.toThrow();
        } finally {
            testDatabase.close();
        }
    });
});
