import { migrateDatabase } from '../../migrations/migration';
import { createSqliteTestDatabase } from '../../../../features/ledger/data/repositories/test-utils/sqliteTestDatabase';
import { SqliteLocalDataInspector } from '../SqliteLocalDataInspector';

const LEDGER_ID = 'default-ledger';
const FIXED_TIME = 1_700_000_000_000;

describe('SqliteLocalDataInspector', () => {
    it('treats a newly migrated database as empty despite the default Cash row', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);

            const inspector = new SqliteLocalDataInspector(
                testDatabase.database,
            );

            await expect(inspector.inspect(LEDGER_ID)).resolves.toEqual({
                ledgerId: LEDGER_ID,
                counts: {
                    accounts: 0,
                    ledgerEntries: 0,
                    moneyAccounts: 0,
                    incomeEntries: 0,
                    expenseCategories: 0,
                    expenses: 0,
                    moneyTransfers: 0,
                },
                hasUserData: false,
            });
        } finally {
            testDatabase.close();
        }
    });

    it('detects a person account even when there are no ledger entries yet', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await testDatabase.database.runAsync(
                `INSERT INTO accounts (
                    id, ledger_id, name, normalized_name, created_at
                ) VALUES (?, ?, ?, ?, ?)`,
                'person-1',
                LEDGER_ID,
                'Ram',
                'ram',
                FIXED_TIME,
            );

            const result = await new SqliteLocalDataInspector(
                testDatabase.database,
            ).inspect(LEDGER_ID);

            expect(result.hasUserData).toBe(true);
            expect(result.counts.accounts).toBe(1);
            expect(result.counts.ledgerEntries).toBe(0);
        } finally {
            testDatabase.close();
        }
    });

    it('counts soft-deleted ledger entries as existing user data', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await testDatabase.database.runAsync(
                `INSERT INTO accounts (
                    id, ledger_id, name, normalized_name, created_at
                ) VALUES (?, ?, ?, ?, ?)`,
                'person-1',
                LEDGER_ID,
                'Ram',
                'ram',
                FIXED_TIME,
            );
            await testDatabase.database.runAsync(
                `INSERT INTO ledger_entries (
                    id, draft_id, ledger_id, account_id, type,
                    amount_paisa, occurred_at, created_at, source,
                    updated_at, deleted_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                'entry-1',
                'draft-1',
                LEDGER_ID,
                'person-1',
                'LENT',
                10_000,
                FIXED_TIME,
                FIXED_TIME,
                'MANUAL',
                FIXED_TIME,
                FIXED_TIME,
            );

            const result = await new SqliteLocalDataInspector(
                testDatabase.database,
            ).inspect(LEDGER_ID);

            expect(result.hasUserData).toBe(true);
            expect(result.counts.ledgerEntries).toBe(1);
        } finally {
            testDatabase.close();
        }
    });

    it('detects a confirmed opening balance on the migration-created Cash account', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await testDatabase.database.runAsync(
                `UPDATE money_accounts
                 SET opening_balance_paisa = ?,
                     opening_balance_confirmed = 1,
                     opening_balance_confirmed_at = ?,
                     opening_balance_as_of = ?
                 WHERE id = ? AND ledger_id = ?`,
                25_000,
                FIXED_TIME,
                FIXED_TIME,
                `default-cash-${LEDGER_ID}`,
                LEDGER_ID,
            );

            const result = await new SqliteLocalDataInspector(
                testDatabase.database,
            ).inspect(LEDGER_ID);

            expect(result.hasUserData).toBe(true);
            expect(result.counts.moneyAccounts).toBe(1);
        } finally {
            testDatabase.close();
        }
    });

    it('does not count infrastructure metadata or outbox records as business data', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            await testDatabase.database.runAsync(
                `INSERT INTO app_metadata (key, value) VALUES (?, ?)`,
                'some-local-setting',
                'enabled',
            );
            await testDatabase.database.runAsync(
                `INSERT INTO export_outbox (
                    id, entity_id, operation, status, created_at
                ) VALUES (?, ?, ?, ?, ?)`,
                'outbox-1',
                'ledger-entry-1',
                'UPSERT',
                'PENDING',
                FIXED_TIME,
            );

            const result = await new SqliteLocalDataInspector(
                testDatabase.database,
            ).inspect(LEDGER_ID);

            expect(result.hasUserData).toBe(false);
        } finally {
            testDatabase.close();
        }
    });

    it('rejects an empty ledger ID', async () => {
        const testDatabase = createSqliteTestDatabase();

        try {
            await migrateDatabase(testDatabase.database);
            const inspector = new SqliteLocalDataInspector(
                testDatabase.database,
            );

            await expect(inspector.inspect('   ')).rejects.toThrow(
                'LEDGER_ID_REQUIRED',
            );
        } finally {
            testDatabase.close();
        }
    });
});
