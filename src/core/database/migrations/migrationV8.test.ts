import { createSqliteTestDatabase } from '../../../features/ledger/data/repositories/test-utils/sqliteTestDatabase';
import { migrateDatabase, migrateToV7 } from './migration';

describe('V8 money account archive migration', () => {
  it('upgrades a V7 database without changing transaction history', async () => {
    const testDatabase = createSqliteTestDatabase();

    try {
      await testDatabase.database.execAsync(`
        CREATE TABLE accounts (
          id TEXT PRIMARY KEY NOT NULL,
          ledger_id TEXT NOT NULL
        );
        CREATE TABLE ledger_entries (
          id TEXT PRIMARY KEY NOT NULL,
          ledger_id TEXT NOT NULL
        );
        INSERT INTO accounts (id, ledger_id)
        VALUES ('person-v7', 'ledger-v7');
        INSERT INTO ledger_entries (id, ledger_id)
        VALUES ('entry-v7', 'ledger-v7');
      `);

      await migrateToV7(testDatabase.database);

      await testDatabase.database.execAsync(`
        INSERT INTO money_accounts (
          id, ledger_id, name, account_type,
          opening_balance_paisa, created_at
        ) VALUES (
          'wallet-v7', 'ledger-v7', 'Wallet', 'CASH', 1200, 100
        );
        UPDATE ledger_entries
        SET money_account_id = 'wallet-v7'
        WHERE id = 'entry-v7';
        INSERT INTO income_entries (
          id, ledger_id, money_account_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'income-v7', 'ledger-v7', 'wallet-v7', 500, 101, 101, 'MANUAL'
        );
        INSERT INTO expense_categories (
          id, ledger_id, name, normalized_name, created_at
        ) VALUES (
          'category-v7', 'ledger-v7', 'Food', 'food', 100
        );
        INSERT INTO expenses (
          id, ledger_id, money_account_id, category_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'expense-v7', 'ledger-v7', 'wallet-v7', 'category-v7',
          200, 102, 102, 'MANUAL'
        );
        INSERT INTO money_transfers (
          id, ledger_id, from_money_account_id, to_money_account_id,
          amount_paisa, occurred_at, created_at, source
        ) VALUES (
          'transfer-v7', 'ledger-v7', 'wallet-v7',
          'default-cash-ledger-v7', 100, 103, 103, 'MANUAL'
        );
        PRAGMA user_version = 7;
      `);

      await migrateDatabase(testDatabase.database);

      const version =
        await testDatabase.database.getFirstAsync<{ user_version: number }>(
          'PRAGMA user_version;',
        );
      const archivedColumns =
        await testDatabase.database.getFirstAsync<{
          is_archived: number;
          archived_at: number | null;
        }>(`
          SELECT is_archived, archived_at
          FROM money_accounts
          WHERE id = 'wallet-v7';
        `);
      const transactionReferences =
        await testDatabase.database.getAllAsync<{
          kind: string;
          id: string;
          money_account_id: string;
        }>(`
          SELECT 'ledger' AS kind, id, money_account_id
          FROM ledger_entries WHERE id = 'entry-v7'
          UNION ALL
          SELECT 'income', id, money_account_id
          FROM income_entries WHERE id = 'income-v7'
          UNION ALL
          SELECT 'expense', id, money_account_id
          FROM expenses WHERE id = 'expense-v7'
          UNION ALL
          SELECT 'transfer', id, from_money_account_id
          FROM money_transfers WHERE id = 'transfer-v7'
          ORDER BY kind;
        `);

      expect(version?.user_version).toBe(8);
      expect(archivedColumns).toEqual({
        is_archived: 0,
        archived_at: null,
      });
      expect(transactionReferences).toEqual([
        {
          kind: 'expense',
          id: 'expense-v7',
          money_account_id: 'wallet-v7',
        },
        {
          kind: 'income',
          id: 'income-v7',
          money_account_id: 'wallet-v7',
        },
        {
          kind: 'ledger',
          id: 'entry-v7',
          money_account_id: 'wallet-v7',
        },
        {
          kind: 'transfer',
          id: 'transfer-v7',
          money_account_id: 'wallet-v7',
        },
      ]);
    } finally {
      testDatabase.close();
    }
  });
});
