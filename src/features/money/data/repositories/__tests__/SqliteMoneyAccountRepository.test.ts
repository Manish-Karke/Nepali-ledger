import { migrateDatabase } from '../../../../../core/database/migrations';
import type { MoneyAccount } from '../../../domain/entities/MoneyAccount';
import { createCreateMoneyAccountUseCase } from '../../../application/usecases/createMoneyAccount';
import { SqliteMoneyAccountRepository } from '../SqliteMoneyAccountRepository';
import { createSqliteTestDatabase } from '../../../../ledger/data/repositories/test-utils/sqliteTestDatabase';

const FIXED_TIME = 1_700_000_000_000;

describe('SqliteMoneyAccountRepository', () => {
  let testDatabase: ReturnType<typeof createSqliteTestDatabase>;
  let repository: SqliteMoneyAccountRepository;

  beforeEach(async () => {
    testDatabase = createSqliteTestDatabase();
    await migrateDatabase(testDatabase.database);
    repository = new SqliteMoneyAccountRepository(
      testDatabase.database,
      () => FIXED_TIME,
    );
  });

  afterEach(() => {
    testDatabase.close();
  });

  function makeAccount(overrides: Partial<MoneyAccount> = {}): MoneyAccount {
    return {
      id: 'money-account-1',
      ledgerId: 'ledger-1',
      name: 'Everyday Cash',
      accountType: 'CASH',
      openingBalancePaisa: 0,
      openingBalanceConfirmed: false,
      openingBalanceConfirmedAt: null,
      openingBalanceEffectiveAt: null,
      openingBalanceAsOf: null,
      isDefault: false,
      isArchived: false,
      archivedAt: null,
      createdAt: FIXED_TIME,
      ...overrides,
    };
  }

  it('creates Cash accounts', async () => {
    await repository.create(makeAccount());

    await expect(repository.findByLedgerId('ledger-1')).resolves.toEqual([
      makeAccount(),
    ]);
  });

  it('creates Bank accounts', async () => {
    const bankAccount = makeAccount({
      id: 'money-account-bank',
      name: 'Main Bank',
      accountType: 'BANK',
    });

    await repository.create(bankAccount);

    await expect(repository.findByLedgerId('ledger-1')).resolves.toEqual([
      bankAccount,
    ]);
  });

  it('retrieves accounts by ledger ID only', async () => {
    const ledgerOneAccount = makeAccount();
    const ledgerTwoAccount = makeAccount({
      id: 'money-account-2',
      ledgerId: 'ledger-2',
    });
    await repository.create(ledgerOneAccount);
    await repository.create(ledgerTwoAccount);

    await expect(repository.findByLedgerId('ledger-1')).resolves.toEqual([
      ledgerOneAccount,
    ]);
  });

  it('retrieves the migration-created default Cash account', async () => {
    await expect(
      repository.findDefaultByLedgerId('default-ledger'),
    ).resolves.toEqual(
      expect.objectContaining({
        id: 'default-cash-default-ledger',
        ledgerId: 'default-ledger',
        name: 'Cash',
        accountType: 'CASH',
        isDefault: true,
      }),
    );
  });

  it('prevents a second default account in the same ledger', async () => {
    await repository.create(makeAccount({ isDefault: true }));

    await expect(
      repository.create(
        makeAccount({
          id: 'money-account-2',
          name: 'Second default',
          isDefault: true,
        }),
      ),
    ).rejects.toThrow();
  });

  it('archives accounts and omits them from active account retrieval', async () => {
    await repository.create(makeAccount());

    await repository.archive('money-account-1', 'ledger-1');

    await expect(repository.findByLedgerId('ledger-1')).resolves.toEqual([]);
    await expect(
      repository.findAllByLedgerIdIncludingArchived('ledger-1'),
    ).resolves.toEqual([
      expect.objectContaining({
        id: 'money-account-1',
        isArchived: true,
        archivedAt: FIXED_TIME,
      }),
    ]);
    await expect(
      testDatabase.database.getFirstAsync<{
        is_archived: number;
        archived_at: number;
      }>(
        `SELECT is_archived, archived_at
         FROM money_accounts
         WHERE id = ?`,
        'money-account-1',
      ),
    ).resolves.toEqual({
      is_archived: 1,
      archived_at: FIXED_TIME,
    });

    await repository.archive('money-account-1', 'ledger-1');

    await expect(
      testDatabase.database.getFirstAsync<{ archived_at: number }>(
        'SELECT archived_at FROM money_accounts WHERE id = ?',
        'money-account-1',
      ),
    ).resolves.toEqual({ archived_at: FIXED_TIME });
  });

  it('does not return an archived default and allows an active replacement', async () => {
    const originalDefault =
      await repository.findDefaultByLedgerId('default-ledger');
    expect(originalDefault?.isDefault).toBe(true);

    await repository.archive(
      originalDefault!.id,
      originalDefault!.ledgerId,
    );

    await expect(
      repository.findDefaultByLedgerId('default-ledger'),
    ).resolves.toBeNull();

    const replacementDefault = makeAccount({
      id: 'replacement-default',
      ledgerId: 'default-ledger',
      isDefault: true,
    });
    await repository.create(replacementDefault);

    await expect(
      repository.findDefaultByLedgerId('default-ledger'),
    ).resolves.toEqual(replacementDefault);
  });

  it('preserves opening balance confirmation and effective dates', async () => {
    const createMoneyAccount = createCreateMoneyAccountUseCase({
      moneyAccountRepository: repository,
      ledgerId: 'ledger-1',
      generateId: () => 'confirmed-account',
      getCurrentTime: () => FIXED_TIME,
    });

    const result = await createMoneyAccount({
      name: 'Confirmed Cash',
      accountType: 'CASH',
      openingBalancePaisa: 25_500,
      openingBalanceConfirmed: true,
      openingBalanceEffectiveAt: FIXED_TIME - 86_400_000,
      openingBalanceAsOf: FIXED_TIME - 1_000,
    });

    expect(result.success).toBe(true);
    await expect(repository.findByLedgerId('ledger-1')).resolves.toContainEqual(
      expect.objectContaining({
        openingBalancePaisa: 25_500,
        openingBalanceConfirmed: true,
        openingBalanceConfirmedAt: FIXED_TIME,
        openingBalanceEffectiveAt: FIXED_TIME - 86_400_000,
        openingBalanceAsOf: FIXED_TIME - 1_000,
      }),
    );
  });

  it('preserves transaction history and account references when archiving', async () => {
    const account = makeAccount();
    const destinationAccount = makeAccount({
      id: 'money-account-destination',
      accountType: 'BANK',
      name: 'Destination Bank',
    });
    await repository.create(account);
    await repository.create(destinationAccount);

    await testDatabase.database.execAsync(`
      INSERT INTO accounts (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES ('person-1', 'ledger-1', 'Person', 'person', ${FIXED_TIME});
      INSERT INTO ledger_entries (
        id, draft_id, ledger_id, account_id, type, amount_paisa,
        occurred_at, created_at, source, updated_at, money_account_id
      ) VALUES (
        'entry-1', 'draft-1', 'ledger-1', 'person-1',
        'LENT', 100, ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL',
        ${FIXED_TIME}, 'money-account-1'
      );
      INSERT INTO income_entries (
        id, ledger_id, money_account_id, amount_paisa,
        occurred_at, created_at, source
      ) VALUES (
        'income-1', 'ledger-1', 'money-account-1', 500,
        ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
      );
      INSERT INTO expense_categories (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES (
        'category-1', 'ledger-1', 'Food', 'food', ${FIXED_TIME}
      );
      INSERT INTO expenses (
        id, ledger_id, money_account_id, category_id, amount_paisa,
        occurred_at, created_at, source
      ) VALUES (
        'expense-1', 'ledger-1', 'money-account-1', 'category-1', 200,
        ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
      );
      INSERT INTO money_transfers (
        id, ledger_id, from_money_account_id, to_money_account_id,
        amount_paisa, occurred_at, created_at, source
      ) VALUES (
        'transfer-1', 'ledger-1', 'money-account-1',
        'money-account-destination', 300,
        ${FIXED_TIME}, ${FIXED_TIME}, 'MANUAL'
      );
    `);

    await repository.archive(account.id, account.ledgerId);

    const historicalReferences = await Promise.all([
      testDatabase.database.getFirstAsync<{ money_account_id: string }>(
        'SELECT money_account_id FROM ledger_entries WHERE id = ?',
        'entry-1',
      ),
      testDatabase.database.getFirstAsync<{ money_account_id: string }>(
        'SELECT money_account_id FROM income_entries WHERE id = ?',
        'income-1',
      ),
      testDatabase.database.getFirstAsync<{ money_account_id: string }>(
        'SELECT money_account_id FROM expenses WHERE id = ?',
        'expense-1',
      ),
      testDatabase.database.getFirstAsync<{
        from_money_account_id: string;
      }>(
        'SELECT from_money_account_id FROM money_transfers WHERE id = ?',
        'transfer-1',
      ),
    ]);

    expect(historicalReferences).toEqual([
      { money_account_id: account.id },
      { money_account_id: account.id },
      { money_account_id: account.id },
      { from_money_account_id: account.id },
    ]);
    await expect(
      testDatabase.database.getFirstAsync<{ count: number }>(`
        SELECT
          (SELECT COUNT(*) FROM ledger_entries WHERE id = 'entry-1') +
          (SELECT COUNT(*) FROM income_entries WHERE id = 'income-1') +
          (SELECT COUNT(*) FROM expenses WHERE id = 'expense-1') +
          (SELECT COUNT(*) FROM money_transfers WHERE id = 'transfer-1')
          AS count;
      `),
    ).resolves.toEqual({ count: 4 });
  });
});
