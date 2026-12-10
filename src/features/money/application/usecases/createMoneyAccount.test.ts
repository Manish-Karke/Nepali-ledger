import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';
import { isMoneyAccountType } from '../../domain/types/MoneyAccountType';
import { createCreateMoneyAccountUseCase } from './createMoneyAccount';

function createUseCase() {
  const moneyAccountRepository: MoneyAccountRepository = {
    create: async (_account: MoneyAccount) => undefined,
    confirmOpeningBalance: async () => {
      throw new Error('NOT_IMPLEMENTED');
    },
    initializeOpeningBalances: async () => {
      throw new Error('NOT_IMPLEMENTED');
    },
    findByLedgerId: async () => [],
    findAllByLedgerIdIncludingArchived: async () => [],
    findDefaultByLedgerId: async () => null,
    archive: async () => undefined,
  };

  return createCreateMoneyAccountUseCase({
    moneyAccountRepository,
    ledgerId: 'ledger-1',
    generateId: () => 'money-account-1',
    getCurrentTime: () => 1_700_000_000_000,
  });
}

describe('createMoneyAccount use case', () => {
  it.each(['', '   ', '\t\n'])('rejects invalid name %j', async (name) => {
    const createMoneyAccount = createUseCase();

    await expect(
      createMoneyAccount({ name, accountType: 'CASH' }),
    ).resolves.toEqual({ success: false, error: 'INVALID_NAME' });
  });

  it.each([-1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN])(
    'rejects invalid opening balance %s',
    async (openingBalancePaisa) => {
      const createMoneyAccount = createUseCase();

      await expect(
        createMoneyAccount({
          name: 'Cash',
          accountType: 'CASH',
          openingBalancePaisa,
        }),
      ).resolves.toEqual({
        success: false,
        error: 'INVALID_OPENING_BALANCE',
      });
    },
  );

  it('accepts only supported account types', () => {
    expect(isMoneyAccountType('CASH')).toBe(true);
    expect(isMoneyAccountType('BANK')).toBe(true);
    expect(isMoneyAccountType('CREDIT')).toBe(false);
  });
});
