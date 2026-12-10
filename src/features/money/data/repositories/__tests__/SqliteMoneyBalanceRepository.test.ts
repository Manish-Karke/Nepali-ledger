import { migrateDatabase } from '../../../../../core/database/migrations';
import { createSqliteTestDatabase } from '../../../../ledger/data/repositories/test-utils/sqliteTestDatabase';
import { SqliteMoneyAccountRepository } from '../SqliteMoneyAccountRepository';
import { SqliteMoneyBalanceRepository } from '../SqliteMoneyBalanceRepository';
import { createGetMoneyBalancesUseCase } from '../../../application/usecases/getMoneyBalances';
import type { MoneyAccount } from '../../../domain/entities/MoneyAccount';

const FIXED_TIME = 1_700_000_000_000;

describe('SqliteMoneyBalanceRepository', () => {
  it('calculates balances from persisted movements without assigning NULL history', async () => {
    const testDatabase = createSqliteTestDatabase();
    try {
      await migrateDatabase(testDatabase.database);
      const moneyAccountRepository = new SqliteMoneyAccountRepository(
        testDatabase.database,
        () => FIXED_TIME,
      );
      const cashAccount: MoneyAccount = {
        id: 'cash-1',
        ledgerId: 'ledger-1',
        name: 'Cash',
        accountType: 'CASH',
        openingBalancePaisa: 1_000,
        openingBalanceConfirmed: true,
        openingBalanceConfirmedAt: FIXED_TIME,
        openingBalanceEffectiveAt: null,
        openingBalanceAsOf: FIXED_TIME,
        isDefault: true,
        isArchived: false,
        archivedAt: null,
        createdAt: FIXED_TIME,
      };
      const archivedBank: MoneyAccount = {
        ...cashAccount,
        id: 'bank-1',
        name: 'Bank',
        accountType: 'BANK',
        isDefault: false,
        isArchived: true,
        archivedAt: FIXED_TIME,
        openingBalancePaisa: 2_000,
      };
      await moneyAccountRepository.create(cashAccount);
      await moneyAccountRepository.create(archivedBank);
      await moneyAccountRepository.archive(
        archivedBank.id,
        archivedBank.ledgerId,
      );

      await testDatabase.database.execAsync(`
        INSERT INTO accounts (
          id, ledger_id, name, normalized_name, created_at
        ) VALUES ('person-1', 'ledger-1', 'Person', 'person', ${FIXED_TIME});
        INSERT INTO ledger_entries (
          id, draft_id, ledger_id, account_id, type, amount_paisa,
          occurred_at, created_at, source, updated_at, money_account_id
        ) VALUES (
          'lent-1', 'draft-1', 'ledger-1', 'person-1', 'LENT', 300,
          ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL', ${FIXED_TIME}, 'cash-1'
        );
        INSERT INTO ledger_entries (
          id, draft_id, ledger_id, account_id, type, amount_paisa,
          occurred_at, created_at, source, updated_at, money_account_id
        ) VALUES (
          'historical-borrowed', 'draft-2', 'ledger-1', 'person-1',
          'BORROWED', 100, ${FIXED_TIME - 1}, ${FIXED_TIME}, 'MANUAL',
          ${FIXED_TIME}, NULL
        );
        INSERT INTO ledger_entries (
          id, draft_id, ledger_id, account_id, type, amount_paisa,
          occurred_at, created_at, source, updated_at, money_account_id
        ) VALUES (
          'pre-snapshot-borrowed', 'draft-4', 'ledger-1', 'person-1',
          'BORROWED', 90000, ${FIXED_TIME - 1}, ${FIXED_TIME}, 'MANUAL',
          ${FIXED_TIME}, 'cash-1'
        );
        INSERT INTO ledger_entries (
          id, draft_id, ledger_id, account_id, type, amount_paisa,
          occurred_at, created_at, source, updated_at, money_account_id,
          deleted_at
        ) VALUES (
          'deleted-borrowed', 'draft-3', 'ledger-1', 'person-1',
          'BORROWED', 90000, ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL',
          ${FIXED_TIME}, 'cash-1', ${FIXED_TIME}
        );
        INSERT INTO income_entries (
          id, ledger_id, money_account_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'income-1', 'ledger-1', 'cash-1', 500,
          ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
        );
        INSERT INTO income_entries (
          id, ledger_id, money_account_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'pre-snapshot-income', 'ledger-1', 'cash-1', 80000,
          ${FIXED_TIME - 1}, ${FIXED_TIME}, 'MANUAL'
        );
        INSERT INTO expenses (
          id, ledger_id, money_account_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'expense-1', 'ledger-1', 'cash-1', 150,
          ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
        );
        INSERT INTO expenses (
          id, ledger_id, money_account_id, amount_paisa,
          occurred_at, created_at, source
        ) VALUES (
          'pre-snapshot-expense', 'ledger-1', 'cash-1', 70000,
          ${FIXED_TIME - 1}, ${FIXED_TIME}, 'MANUAL'
        );
        INSERT INTO money_transfers (
          id, ledger_id, from_money_account_id, to_money_account_id,
          amount_paisa, occurred_at, created_at, source
        ) VALUES (
          'transfer-1', 'ledger-1', 'cash-1', 'bank-1', 200,
          ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
        );
        INSERT INTO money_transfers (
          id, ledger_id, from_money_account_id, to_money_account_id,
          amount_paisa, occurred_at, created_at, source
        ) VALUES (
          'pre-snapshot-transfer', 'ledger-1', 'cash-1', 'bank-1', 60000,
          ${FIXED_TIME - 1}, ${FIXED_TIME}, 'MANUAL'
        );
      `);

      const getMoneyBalances = createGetMoneyBalancesUseCase({
        moneyAccountRepository,
        moneyBalanceRepository: new SqliteMoneyBalanceRepository(
          testDatabase.database,
        ),
        ledgerId: 'ledger-1',
      });

      await expect(
        moneyAccountRepository.findByLedgerId('ledger-1'),
      ).resolves.toEqual([cashAccount]);
      const result = await getMoneyBalances();

      expect(
        result.accounts.map(({ account, balancePaisa }) => [
          account.id,
          balancePaisa,
        ]),
      ).toEqual([
        ['cash-1', 850],
        ['bank-1', 2_200],
      ]);
      expect(result.combinedBalancePaisa).toBe(3_050);
      expect(result.unallocatedHistoricalBalancePaisa).toBe(100);
      expect(result.combinedBalancePaisa).toBe(
        result.accounts.reduce(
          (sum, account) => sum + account.balancePaisa,
          0,
        ),
      );
      await expect(
        testDatabase.database.getFirstAsync<{
          id: string;
          deleted_at: number;
        }>(
          `SELECT id, deleted_at
           FROM ledger_entries
           WHERE id = 'deleted-borrowed'`,
        ),
      ).resolves.toEqual({
        id: 'deleted-borrowed',
        deleted_at: FIXED_TIME,
      });
    } finally {
      testDatabase.close();
    }
  });
});
