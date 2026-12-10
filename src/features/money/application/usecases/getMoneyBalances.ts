import { calculateBalance } from '../../../ledger/domain/utils/calculateBalance';
import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';
import type {
  MoneyAccountLedgerEntry,
  MoneyBalanceRepository,
} from '../../domain/repositories/MoneyBalanceRepository';

export type MoneyAccountBalance = {
  account: MoneyAccount;
  balancePaisa: number;
};

export type MoneyBalances = {
  accounts: MoneyAccountBalance[];
  combinedBalancePaisa: number;
  /** Historical ledger movement without an account; excluded from combinedBalancePaisa. */
  unallocatedHistoricalBalancePaisa: number;
};

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
  moneyBalanceRepository: MoneyBalanceRepository;
  ledgerId: string;
};

function addPaisa(current: number, amount: number): number {
  const result = current + amount;
  if (!Number.isSafeInteger(result)) {
    throw new Error('MONEY_BALANCE_EXCEEDS_SAFE_INTEGER');
  }
  return result;
}

function validatePaisaAmount(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('INVALID_MONEY_BALANCE_AMOUNT');
  }
}

function getSnapshotCutoff(accounts: MoneyAccount[]): number | null {
  const confirmedAccounts = accounts.filter(
    (account) => account.openingBalanceConfirmed,
  );
  if (confirmedAccounts.length === 0) {
    return null;
  }

  const firstConfirmedAccount = confirmedAccounts[0];
  if (firstConfirmedAccount === undefined) {
    return null;
  }
  const snapshotCutoff = firstConfirmedAccount.openingBalanceAsOf;
  if (
    snapshotCutoff !== null &&
    !Number.isSafeInteger(snapshotCutoff)
  ) {
    throw new Error('INVALID_OPENING_BALANCE_SNAPSHOT');
  }

  if (
    confirmedAccounts.some(
      (account) => account.openingBalanceAsOf !== snapshotCutoff,
    )
  ) {
    throw new Error('CONFLICTING_OPENING_BALANCE_SNAPSHOT');
  }

  return snapshotCutoff;
}

function calculateCashMovement(
  entries: MoneyAccountLedgerEntry[],
): number {
  const movementPaisa = -calculateBalance(
    entries.map(({ entry }) => entry),
  );
  if (!Number.isSafeInteger(movementPaisa)) {
    throw new Error('MONEY_BALANCE_EXCEEDS_SAFE_INTEGER');
  }
  return movementPaisa;
}

function calculatePostSnapshotCashMovement(
  entries: MoneyAccountLedgerEntry[],
  snapshotCutoff: number | null,
): number {
  const movementThroughPresent = calculateCashMovement(entries);
  if (snapshotCutoff === null) {
    return movementThroughPresent;
  }

  const movementBeforeSnapshot = calculateCashMovement(
    entries.filter(({ entry }) => entry.occurredAt < snapshotCutoff),
  );
  return addPaisa(movementThroughPresent, -movementBeforeSnapshot);
}

export function createGetMoneyBalancesUseCase(
  dependencies: Dependencies,
) {
  return async (): Promise<MoneyBalances> => {
    const [accounts, transactions] = await Promise.all([
      dependencies.moneyAccountRepository.findAllByLedgerIdIncludingArchived(
        dependencies.ledgerId,
      ),
      dependencies.moneyBalanceRepository.findTransactionsByLedgerId(
        dependencies.ledgerId,
      ),
    ]);
    const snapshotCutoff = getSnapshotCutoff(accounts);

    const accountBalanceById = new Map<string, number>();
    const accountById = new Map(
      accounts.map((account) => [account.id, account]),
    );
    for (const account of accounts) {
      validatePaisaAmount(account.openingBalancePaisa);
      accountBalanceById.set(
        account.id,
        account.openingBalanceConfirmed
          ? account.openingBalancePaisa
          : 0,
      );
    }

    const applyMovement = (
      accountId: string,
      amountPaisa: number,
      occurredAt: number,
      sign: 1 | -1,
    ): void => {
      validatePaisaAmount(amountPaisa);
      const currentBalance = accountBalanceById.get(accountId);
      const account = accountById.get(accountId);
      if (currentBalance === undefined || account === undefined) {
        throw new Error('MONEY_BALANCE_ACCOUNT_NOT_FOUND');
      }
      if (
        snapshotCutoff !== null &&
        occurredAt < snapshotCutoff
      ) {
        return;
      }

      accountBalanceById.set(
        accountId,
        addPaisa(currentBalance, sign * amountPaisa),
      );
    };

    for (const income of transactions.incomes) {
      applyMovement(
        income.moneyAccountId,
        income.amountPaisa,
        income.occurredAt,
        1,
      );
    }
    for (const expense of transactions.expenses) {
      applyMovement(
        expense.moneyAccountId,
        expense.amountPaisa,
        expense.occurredAt,
        -1,
      );
    }

    const ledgerEntriesByMoneyAccount = new Map<
      string | null,
      MoneyAccountLedgerEntry[]
    >();
    for (const ledgerEntry of transactions.ledgerEntries) {
      validatePaisaAmount(ledgerEntry.entry.amountPaisa);
      const entries =
        ledgerEntriesByMoneyAccount.get(ledgerEntry.moneyAccountId) ?? [];
      entries.push(ledgerEntry);
      ledgerEntriesByMoneyAccount.set(ledgerEntry.moneyAccountId, entries);
    }

    let unallocatedHistoricalBalancePaisa = 0;
    for (const [moneyAccountId, entries] of ledgerEntriesByMoneyAccount) {
      if (moneyAccountId === null) {
        unallocatedHistoricalBalancePaisa = addPaisa(
          unallocatedHistoricalBalancePaisa,
          calculateCashMovement(entries),
        );
        continue;
      }

      if (!accountById.has(moneyAccountId)) {
        throw new Error('MONEY_BALANCE_ACCOUNT_NOT_FOUND');
      }
      const currentBalance = accountBalanceById.get(moneyAccountId);
      if (currentBalance === undefined) {
        throw new Error('MONEY_BALANCE_ACCOUNT_NOT_FOUND');
      }

      const postSnapshotMovement = calculatePostSnapshotCashMovement(
        entries,
        snapshotCutoff,
      );
      accountBalanceById.set(
        moneyAccountId,
        addPaisa(currentBalance, postSnapshotMovement),
      );
    }

    for (const transfer of transactions.transfers) {
      applyMovement(
        transfer.fromMoneyAccountId,
        transfer.amountPaisa,
        transfer.occurredAt,
        -1,
      );
      applyMovement(
        transfer.toMoneyAccountId,
        transfer.amountPaisa,
        transfer.occurredAt,
        1,
      );
    }

    const combinedBalancePaisa = accounts.reduce((balance, account) => {
      const accountBalance = accountBalanceById.get(account.id);
      if (accountBalance === undefined) {
        throw new Error('MONEY_BALANCE_ACCOUNT_NOT_FOUND');
      }
      return addPaisa(balance, accountBalance);
    }, 0);

    return {
      accounts: accounts.map((account) => {
        const balancePaisa = accountBalanceById.get(account.id);
        if (balancePaisa === undefined) {
          throw new Error('MONEY_BALANCE_ACCOUNT_NOT_FOUND');
        }
        return { account, balancePaisa };
      }),
      combinedBalancePaisa,
      unallocatedHistoricalBalancePaisa,
    };
  };
}
