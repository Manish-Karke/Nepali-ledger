import type { LedgerEntry } from '../../../ledger/domain/entities/LedgerEntry';
import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type {
  MoneyBalanceRepository,
  MoneyBalanceTransactions,
} from '../../domain/repositories/MoneyBalanceRepository';
import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';
import { createGetMoneyBalancesUseCase } from './getMoneyBalances';

const BASE_ACCOUNT: MoneyAccount = {
  id: 'cash-1',
  ledgerId: 'ledger-1',
  name: 'Cash',
  accountType: 'CASH',
  openingBalancePaisa: 0,
  openingBalanceConfirmed: false,
  openingBalanceConfirmedAt: null,
  openingBalanceEffectiveAt: null,
  openingBalanceAsOf: null,
  isDefault: true,
  isArchived: false,
  archivedAt: null,
  createdAt: 1,
};

const EMPTY_TRANSACTIONS: MoneyBalanceTransactions = {
  ledgerEntries: [],
  incomes: [],
  expenses: [],
  transfers: [],
};

function makeEntry(
  overrides: Partial<LedgerEntry> = {},
): LedgerEntry {
  return {
    id: 'entry-1',
    ledgerId: 'ledger-1',
    accountId: 'person-1',
    type: 'LENT',
    amountPaisa: 100,
    note: null,
    occurredAt: 1,
    createdAt: 1,
    source: 'MANUAL',
    reversalOfEntryId: null,
    reversalReason: null,
    replacementForEntryId: null,
    ...overrides,
  };
}

function calculate(
  accounts: MoneyAccount[] = [BASE_ACCOUNT],
  transactions: MoneyBalanceTransactions = EMPTY_TRANSACTIONS,
) {
  const moneyAccountRepository: MoneyAccountRepository = {
    create: async () => undefined,
    confirmOpeningBalance: async () => {
      throw new Error('NOT_IMPLEMENTED');
    },
    initializeOpeningBalances: async () => {
      throw new Error('NOT_IMPLEMENTED');
    },
    findByLedgerId: async () => accounts.filter((account) => !account.isArchived),
    findAllByLedgerIdIncludingArchived: async () => accounts,
    findDefaultByLedgerId: async () => accounts[0] ?? null,
    archive: async () => undefined,
  };
  const moneyBalanceRepository: MoneyBalanceRepository = {
    findTransactionsByLedgerId: async () => transactions,
  };

  return createGetMoneyBalancesUseCase({
    moneyAccountRepository,
    moneyBalanceRepository,
    ledgerId: 'ledger-1',
  })();
}

const SNAPSHOT_ACCOUNT: MoneyAccount = {
  ...BASE_ACCOUNT,
  openingBalancePaisa: 100_000,
  openingBalanceConfirmed: true,
  openingBalanceAsOf: 100,
};

function calculateSnapshotLedger(entries: LedgerEntry[]) {
  return calculate([SNAPSHOT_ACCOUNT], {
    ...EMPTY_TRANSACTIONS,
    ledgerEntries: entries.map((entry) => ({
      moneyAccountId: SNAPSHOT_ACCOUNT.id,
      entry,
    })),
  });
}

describe('getMoneyBalances use case', () => {
  it('counts only explicitly confirmed opening balances', async () => {
    const confirmedAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 5_250,
      openingBalanceConfirmed: true,
    };
    const unconfirmedAccount = {
      ...BASE_ACCOUNT,
      id: 'cash-2',
      isDefault: false,
      openingBalancePaisa: 9_999,
    };

    await expect(
      calculate([confirmedAccount, unconfirmedAccount]),
    ).resolves.toMatchObject({
      accounts: [
        { account: confirmedAccount, balancePaisa: 5_250 },
        { account: unconfirmedAccount, balancePaisa: 0 },
      ],
      combinedBalancePaisa: 5_250,
    });
  });

  it.each([
    ['LENT', -100],
    ['BORROWED', 100],
    ['REPAYMENT_RECEIVED', 100],
    ['REPAYMENT_MADE', -100],
  ] as const)(
    'calculates the %s cash movement using ledger reversal semantics',
    async (type, expectedBalance) => {
      const result = await calculate(undefined, {
        ...EMPTY_TRANSACTIONS,
        ledgerEntries: [
          {
            moneyAccountId: BASE_ACCOUNT.id,
            entry: makeEntry({ type }),
          },
        ],
      });

      expect(result.accounts[0]?.balancePaisa).toBe(expectedBalance);
      expect(result.combinedBalancePaisa).toBe(expectedBalance);
    },
  );

  it('adds income and subtracts expenses from their assigned accounts', async () => {
    const result = await calculate(undefined, {
      ...EMPTY_TRANSACTIONS,
      incomes: [
        { moneyAccountId: BASE_ACCOUNT.id, amountPaisa: 500, occurredAt: 1 },
      ],
      expenses: [
        { moneyAccountId: BASE_ACCOUNT.id, amountPaisa: 175, occurredAt: 1 },
      ],
    });

    expect(result.accounts[0]?.balancePaisa).toBe(325);
    expect(result.combinedBalancePaisa).toBe(325);
  });

  it('moves transfers between Cash and Bank without changing the combined balance', async () => {
    const bankAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'bank-1',
      name: 'Bank',
      accountType: 'BANK',
      isDefault: false,
      openingBalancePaisa: 1_000,
      openingBalanceConfirmed: true,
    };
    const cashAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 500,
      openingBalanceConfirmed: true,
    };

    const result = await calculate([cashAccount, bankAccount], {
      ...EMPTY_TRANSACTIONS,
      transfers: [
        {
          fromMoneyAccountId: cashAccount.id,
          toMoneyAccountId: bankAccount.id,
          amountPaisa: 250,
          occurredAt: 1,
        },
      ],
    });

    expect(result.accounts.map(({ balancePaisa }) => balancePaisa)).toEqual([
      250,
      1_250,
    ]);
    expect(result.combinedBalancePaisa).toBe(1_500);
  });

  it('retains archived balances and reports NULL-attributed history as unallocated', async () => {
    const archivedAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'bank-archived',
      name: 'Archived Bank',
      accountType: 'BANK',
      isDefault: false,
      isArchived: true,
      archivedAt: 2,
      openingBalancePaisa: 2_000,
      openingBalanceConfirmed: true,
    };

    const result = await calculate(
      [BASE_ACCOUNT, archivedAccount],
      {
        ...EMPTY_TRANSACTIONS,
        ledgerEntries: [
          {
            moneyAccountId: null,
            entry: makeEntry({ id: 'historical-borrowing', type: 'BORROWED' }),
          },
          {
            moneyAccountId: archivedAccount.id,
            entry: makeEntry({
              id: 'archived-loan',
              type: 'LENT',
              amountPaisa: 300,
            }),
          },
        ],
      },
    );

    expect(result.accounts).toHaveLength(2);
    expect(result.accounts[1]?.balancePaisa).toBe(1_700);
    expect(result.unallocatedHistoricalBalancePaisa).toBe(100);
    expect(result.combinedBalancePaisa).toBe(1_700);
  });

  it('preserves reversal and replacement effects', async () => {
    const original = makeEntry({ amountPaisa: 500 });
    const reversal = makeEntry({
      id: 'reversal-1',
      amountPaisa: 500,
      reversalOfEntryId: original.id,
    });
    const replacement = makeEntry({
      id: 'replacement-1',
      type: 'BORROWED',
      amountPaisa: 300,
      replacementForEntryId: original.id,
    });

    const result = await calculate(undefined, {
      ...EMPTY_TRANSACTIONS,
      ledgerEntries: [original, reversal, replacement].map((entry) => ({
        moneyAccountId: BASE_ACCOUNT.id,
        entry,
      })),
    });

    expect(result.accounts[0]?.balancePaisa).toBe(300);
    expect(result.combinedBalancePaisa).toBe(300);
  });

  it('calculates multiple correction generations together', async () => {
    const original = makeEntry({
      id: 'original-1',
      amountPaisa: 50_000,
    });
    const firstReversal = makeEntry({
      id: 'reversal-1',
      amountPaisa: 50_000,
      reversalOfEntryId: original.id,
    });
    const firstReplacement = makeEntry({
      id: 'replacement-1',
      amountPaisa: 120_000,
      replacementForEntryId: original.id,
    });
    const secondReversal = makeEntry({
      id: 'reversal-2',
      amountPaisa: 120_000,
      reversalOfEntryId: firstReplacement.id,
    });
    const secondReplacement = makeEntry({
      id: 'replacement-2',
      type: 'BORROWED',
      amountPaisa: 30_000,
      replacementForEntryId: firstReplacement.id,
    });

    const result = await calculate(undefined, {
      ...EMPTY_TRANSACTIONS,
      ledgerEntries: [
        original,
        firstReversal,
        firstReplacement,
        secondReversal,
        secondReplacement,
      ].map((entry) => ({
        moneyAccountId: BASE_ACCOUNT.id,
        entry,
      })),
    });

    expect(result.accounts[0]?.balancePaisa).toBe(30_000);
    expect(result.combinedBalancePaisa).toBe(30_000);
  });

  it('applies a post-snapshot reversal against an original before the snapshot', async () => {
    const result = await calculateSnapshotLedger([
      makeEntry({
        id: 'original-1',
        amountPaisa: 500,
        occurredAt: 99,
      }),
      makeEntry({
        id: 'reversal-1',
        amountPaisa: 500,
        occurredAt: 101,
        reversalOfEntryId: 'original-1',
      }),
    ]);

    expect(result.accounts[0]?.balancePaisa).toBe(100_500);
    expect(result.combinedBalancePaisa).toBe(100_500);
  });

  it('applies a post-snapshot replacement for an original before the snapshot', async () => {
    const result = await calculateSnapshotLedger([
      makeEntry({
        id: 'original-1',
        amountPaisa: 500,
        occurredAt: 99,
      }),
      makeEntry({
        id: 'reversal-1',
        amountPaisa: 500,
        occurredAt: 101,
        reversalOfEntryId: 'original-1',
      }),
      makeEntry({
        id: 'replacement-1',
        type: 'BORROWED',
        amountPaisa: 300,
        occurredAt: 101,
        replacementForEntryId: 'original-1',
      }),
    ]);

    expect(result.accounts[0]?.balancePaisa).toBe(100_800);
  });

  it('excludes an original and its reversal when both precede the snapshot', async () => {
    const result = await calculateSnapshotLedger([
      makeEntry({
        id: 'original-1',
        amountPaisa: 500,
        occurredAt: 90,
      }),
      makeEntry({
        id: 'reversal-1',
        amountPaisa: 500,
        occurredAt: 99,
        reversalOfEntryId: 'original-1',
      }),
    ]);

    expect(result.accounts[0]?.balancePaisa).toBe(100_000);
  });

  it('calculates an original and replacement entirely after the snapshot', async () => {
    const result = await calculateSnapshotLedger([
      makeEntry({
        id: 'original-1',
        amountPaisa: 500,
        occurredAt: 101,
      }),
      makeEntry({
        id: 'reversal-1',
        amountPaisa: 500,
        occurredAt: 102,
        reversalOfEntryId: 'original-1',
      }),
      makeEntry({
        id: 'replacement-1',
        type: 'BORROWED',
        amountPaisa: 300,
        occurredAt: 102,
        replacementForEntryId: 'original-1',
      }),
    ]);

    expect(result.accounts[0]?.balancePaisa).toBe(100_300);
  });

  it('calculates multi-generation corrections that span the snapshot', async () => {
    const original = makeEntry({
      id: 'original-1',
      amountPaisa: 50_000,
      occurredAt: 90,
    });
    const firstReplacement = makeEntry({
      id: 'replacement-1',
      amountPaisa: 120_000,
      occurredAt: 120,
      replacementForEntryId: original.id,
    });

    const result = await calculateSnapshotLedger([
      original,
      makeEntry({
        id: 'reversal-1',
        amountPaisa: 50_000,
        occurredAt: 110,
        reversalOfEntryId: original.id,
      }),
      firstReplacement,
      makeEntry({
        id: 'reversal-2',
        amountPaisa: 120_000,
        occurredAt: 130,
        reversalOfEntryId: firstReplacement.id,
      }),
      makeEntry({
        id: 'replacement-2',
        type: 'BORROWED',
        amountPaisa: 30_000,
        occurredAt: 140,
        replacementForEntryId: firstReplacement.id,
      }),
    ]);

    expect(result.accounts[0]?.balancePaisa).toBe(180_000);
  });

  it('keeps reversed account-attributed history unallocated when the reversal has no account', async () => {
    const original = makeEntry({
      id: 'original-1',
      amountPaisa: 500,
    });
    const reversal = makeEntry({
      id: 'reversal-1',
      amountPaisa: 500,
      reversalOfEntryId: original.id,
    });
    const replacement = makeEntry({
      id: 'replacement-1',
      type: 'BORROWED',
      amountPaisa: 300,
      replacementForEntryId: original.id,
    });

    const result = await calculate(undefined, {
      ...EMPTY_TRANSACTIONS,
      ledgerEntries: [
        { moneyAccountId: BASE_ACCOUNT.id, entry: original },
        { moneyAccountId: null, entry: reversal },
        { moneyAccountId: BASE_ACCOUNT.id, entry: replacement },
      ],
    });

    expect(result.accounts[0]?.balancePaisa).toBe(-200);
    expect(result.unallocatedHistoricalBalancePaisa).toBe(500);
    expect(result.combinedBalancePaisa).toBe(-200);
  });

  it('applies one as-of cutoff across account movements and both transfer endpoints', async () => {
    const cashAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 500,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
      openingBalanceEffectiveAt: 1_000,
    };
    const bankAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'bank-1',
      name: 'Bank',
      accountType: 'BANK',
      isDefault: false,
      openingBalancePaisa: 1_000,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
      openingBalanceEffectiveAt: 50,
    };

    const result = await calculate([cashAccount, bankAccount], {
      ...EMPTY_TRANSACTIONS,
      incomes: [
        { moneyAccountId: cashAccount.id, amountPaisa: 100, occurredAt: 99 },
        { moneyAccountId: cashAccount.id, amountPaisa: 50, occurredAt: 100 },
        { moneyAccountId: cashAccount.id, amountPaisa: 75, occurredAt: 101 },
      ],
      expenses: [
        { moneyAccountId: cashAccount.id, amountPaisa: 10, occurredAt: 99 },
        { moneyAccountId: cashAccount.id, amountPaisa: 20, occurredAt: 100 },
      ],
      ledgerEntries: [
        {
          moneyAccountId: cashAccount.id,
          entry: makeEntry({
            id: 'before-cutoff',
            type: 'BORROWED',
            amountPaisa: 90,
            occurredAt: 99,
          }),
        },
        {
          moneyAccountId: cashAccount.id,
          entry: makeEntry({
            id: 'at-cutoff',
            type: 'LENT',
            amountPaisa: 30,
            occurredAt: 100,
          }),
        },
      ],
      transfers: [
        {
          fromMoneyAccountId: cashAccount.id,
          toMoneyAccountId: bankAccount.id,
          amountPaisa: 40,
          occurredAt: 99,
        },
        {
          fromMoneyAccountId: cashAccount.id,
          toMoneyAccountId: bankAccount.id,
          amountPaisa: 25,
          occurredAt: 100,
        },
      ],
    });

    expect(result.accounts.map(({ balancePaisa }) => balancePaisa)).toEqual([
      550,
      1_025,
    ]);
    expect(result.combinedBalancePaisa).toBe(1_575);
  });

  it('does not cut off unconfirmed accounts or confirmed accounts without an as-of date', async () => {
    const unconfirmedAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 500,
      openingBalanceAsOf: 100,
    };
    const noSnapshotAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'cash-2',
      isDefault: false,
      openingBalancePaisa: 200,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: null,
    };

    const result = await calculate(
      [unconfirmedAccount, noSnapshotAccount],
      {
        ...EMPTY_TRANSACTIONS,
        incomes: [
          {
            moneyAccountId: unconfirmedAccount.id,
            amountPaisa: 25,
            occurredAt: 99,
          },
          {
            moneyAccountId: noSnapshotAccount.id,
            amountPaisa: 30,
            occurredAt: 1,
          },
        ],
      },
    );

    expect(result.accounts.map(({ balancePaisa }) => balancePaisa)).toEqual([
      25,
      230,
    ]);
    expect(result.combinedBalancePaisa).toBe(255);
  });

  it('rejects conflicting and mixed confirmed snapshot dates', async () => {
    const snapshotAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
    };
    const differentSnapshot: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'cash-2',
      isDefault: false,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 200,
    };
    const missingSnapshot: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'cash-3',
      isDefault: false,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: null,
    };

    await expect(
      calculate([snapshotAccount, differentSnapshot]),
    ).rejects.toThrow('CONFLICTING_OPENING_BALANCE_SNAPSHOT');
    await expect(
      calculate([snapshotAccount, missingSnapshot]),
    ).rejects.toThrow('CONFLICTING_OPENING_BALANCE_SNAPSHOT');
  });

  it('keeps NULL-attributed history unallocated and outside the combined balance', async () => {
    const snapshottedAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 1_000,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
    };

    const result = await calculate([snapshottedAccount], {
      ...EMPTY_TRANSACTIONS,
      ledgerEntries: [
        {
          moneyAccountId: null,
          entry: makeEntry({
            id: 'pre-snapshot-unallocated',
            type: 'BORROWED',
            amountPaisa: 200,
            occurredAt: 50,
          }),
        },
        {
          moneyAccountId: null,
          entry: makeEntry({
            id: 'unallocated-original',
            amountPaisa: 500,
            occurredAt: 50,
          }),
        },
        {
          moneyAccountId: null,
          entry: makeEntry({
            id: 'unallocated-reversal',
            amountPaisa: 500,
            occurredAt: 150,
            reversalOfEntryId: 'unallocated-original',
          }),
        },
        {
          moneyAccountId: null,
          entry: makeEntry({
            id: 'unallocated-replacement',
            type: 'BORROWED',
            amountPaisa: 300,
            occurredAt: 150,
            replacementForEntryId: 'unallocated-original',
          }),
        },
      ],
    });

    expect(result.accounts[0]?.balancePaisa).toBe(1_000);
    expect(result.unallocatedHistoricalBalancePaisa).toBe(500);
    expect(result.combinedBalancePaisa).toBe(1_000);
  });

  it('handles zero and large valid paisa values exactly', async () => {
    const result = await calculate(undefined, {
      ...EMPTY_TRANSACTIONS,
      incomes: [
        {
          moneyAccountId: BASE_ACCOUNT.id,
          amountPaisa: Number.MAX_SAFE_INTEGER,
          occurredAt: 1,
        },
      ],
    });

    expect(result.accounts[0]?.balancePaisa).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.combinedBalancePaisa).toBe(Number.MAX_SAFE_INTEGER);
    await expect(calculate()).resolves.toMatchObject({
      accounts: [{ balancePaisa: 0 }],
      combinedBalancePaisa: 0,
      unallocatedHistoricalBalancePaisa: 0,
    });
  });

  it('handles the NPR 10,000 Cash + NPR 50,000 Bank - NPR 5,000 transfer scenario', async () => {
    const cashAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      openingBalancePaisa: 1_000_000,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
    };
    const bankAccount: MoneyAccount = {
      ...BASE_ACCOUNT,
      id: 'bank-1',
      name: 'Nabil Bank',
      accountType: 'BANK',
      isDefault: false,
      openingBalancePaisa: 5_000_000,
      openingBalanceConfirmed: true,
      openingBalanceAsOf: 100,
    };

    const result = await calculate([cashAccount, bankAccount], {
      ...EMPTY_TRANSACTIONS,
      transfers: [
        {
          fromMoneyAccountId: cashAccount.id,
          toMoneyAccountId: bankAccount.id,
          amountPaisa: 500_000,
          occurredAt: 100,
        },
      ],
    });

    expect(result.accounts.map(({ balancePaisa }) => balancePaisa)).toEqual([
      500_000,
      5_500_000,
    ]);
    expect(result.combinedBalancePaisa).toBe(6_000_000);
  });

  it('rejects totals that cannot be represented safely as integer paisa', async () => {
    await expect(
      calculate(
        [
          {
            ...BASE_ACCOUNT,
            openingBalancePaisa: Number.MAX_SAFE_INTEGER,
            openingBalanceConfirmed: true,
          },
        ],
        {
          ...EMPTY_TRANSACTIONS,
          incomes: [
            { moneyAccountId: BASE_ACCOUNT.id, amountPaisa: 1, occurredAt: 1 },
          ],
        },
      ),
    ).rejects.toThrow('MONEY_BALANCE_EXCEEDS_SAFE_INTEGER');
  });
});
