import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';
import {
  buildValidatedMoneyAccount,
  createCreateMoneyAccountUseCase,
  type CreateMoneyAccountError,
} from './createMoneyAccount';

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
  generateId: () => string;
  getCurrentTime: () => number;
  ledgerId: string;
};

export type InitializeMoneyAccountsInput = {
  cashOpeningBalancePaisa?: number;
  bankAccounts: Array<{
    name: string;
    openingBalancePaisa: number;
  }>;
};

export type InitializeMoneyAccountsError =
  | CreateMoneyAccountError
  | 'DEFAULT_CASH_ACCOUNT_NOT_FOUND'
  | 'OPENING_BALANCE_ALREADY_CONFIRMED'
  | 'CASH_OPENING_BALANCE_REQUIRED'
  | 'AT_LEAST_ONE_BANK_REQUIRED'
  | 'CONFLICTING_OPENING_BALANCE_SNAPSHOT';

export type InitializeMoneyAccountsResult =
  | {
      success: true;
      confirmedCashAccount: MoneyAccount | null;
      createdBankAccounts: MoneyAccount[];
      openingBalanceAsOf: number | null;
    }
  | {
      success: false;
      error: InitializeMoneyAccountsError;
      bankIndex?: number;
    };

function resolveSharedSnapshotAsOf(
  existingAccounts: MoneyAccount[],
  now: number,
): { ok: true; openingBalanceAsOf: number | null } | { ok: false } {
  const confirmedAccounts = existingAccounts.filter(
    (account) => account.openingBalanceConfirmed,
  );

  if (confirmedAccounts.length === 0) {
    return { ok: true, openingBalanceAsOf: now };
  }

  const firstConfirmed = confirmedAccounts[0];
  if (firstConfirmed === undefined) {
    return { ok: true, openingBalanceAsOf: now };
  }

  const sharedAsOf = firstConfirmed.openingBalanceAsOf;
  const hasConflict = confirmedAccounts.some(
    (account) => account.openingBalanceAsOf !== sharedAsOf,
  );

  if (hasConflict) {
    return { ok: false };
  }

  return { ok: true, openingBalanceAsOf: sharedAsOf };
}

export function createInitializeMoneyAccountsUseCase(
  dependencies: Dependencies,
) {
  const createMoneyAccount = createCreateMoneyAccountUseCase(dependencies);

  return async (
    input: InitializeMoneyAccountsInput,
  ): Promise<InitializeMoneyAccountsResult> => {
    const existingAccounts =
      await dependencies.moneyAccountRepository.findAllByLedgerIdIncludingArchived(
        dependencies.ledgerId,
      );

    const now = dependencies.getCurrentTime();
    const snapshotResolution = resolveSharedSnapshotAsOf(
      existingAccounts,
      now,
    );

    if (!snapshotResolution.ok) {
      return {
        success: false,
        error: 'CONFLICTING_OPENING_BALANCE_SNAPSHOT',
      };
    }

    const sharedAsOf = snapshotResolution.openingBalanceAsOf;
    const defaultCashAccount =
      await dependencies.moneyAccountRepository.findDefaultByLedgerId(
        dependencies.ledgerId,
      );

    let cashConfirmation:
      | {
          accountId: string;
          openingBalancePaisa: number;
          openingBalanceEffectiveAt: null;
        }
      | undefined;

    if (input.cashOpeningBalancePaisa !== undefined) {
      if (!defaultCashAccount) {
        return {
          success: false,
          error: 'DEFAULT_CASH_ACCOUNT_NOT_FOUND',
        };
      }

      if (defaultCashAccount.openingBalanceConfirmed) {
        return {
          success: false,
          error: 'OPENING_BALANCE_ALREADY_CONFIRMED',
        };
      }

      if (
        !Number.isSafeInteger(input.cashOpeningBalancePaisa) ||
        input.cashOpeningBalancePaisa < 0
      ) {
        return {
          success: false,
          error: 'INVALID_OPENING_BALANCE',
        };
      }

      cashConfirmation = {
        accountId: defaultCashAccount.id,
        openingBalancePaisa: input.cashOpeningBalancePaisa,
        openingBalanceEffectiveAt: null,
      };
    } else {
      if (!defaultCashAccount || !defaultCashAccount.openingBalanceConfirmed) {
        return {
          success: false,
          error: 'CASH_OPENING_BALANCE_REQUIRED',
        };
      }

      if (input.bankAccounts.length === 0) {
        return {
          success: false,
          error: 'AT_LEAST_ONE_BANK_REQUIRED',
        };
      }
    }

    const newBankAccounts: MoneyAccount[] = [];
    for (let index = 0; index < input.bankAccounts.length; index += 1) {
      const bankInput = input.bankAccounts[index];
      if (!bankInput) {
        continue;
      }

      const built = buildValidatedMoneyAccount(
        {
          name: bankInput.name,
          accountType: 'BANK',
          openingBalancePaisa: bankInput.openingBalancePaisa,
          openingBalanceConfirmed: true,
          openingBalanceEffectiveAt: null,
          openingBalanceAsOf: sharedAsOf,
          isDefault: false,
        },
        {
          generateId: dependencies.generateId,
          now,
          ledgerId: dependencies.ledgerId,
        },
      );

      if (!built.success) {
        return {
          success: false,
          error: built.error,
          bankIndex: index,
        };
      }

      newBankAccounts.push(built.account);
    }

    // When Cash is already confirmed and a single Bank account is added later,
    // use the existing createMoneyAccount use case directly.
    if (!cashConfirmation && input.bankAccounts.length === 1) {
      const singleBank = input.bankAccounts[0];
      if (singleBank) {
        const created = await createMoneyAccount({
          name: singleBank.name,
          accountType: 'BANK',
          openingBalancePaisa: singleBank.openingBalancePaisa,
          openingBalanceConfirmed: true,
          openingBalanceEffectiveAt: null,
          openingBalanceAsOf: sharedAsOf,
          isDefault: false,
        });

        if (!created.success) {
          return {
            success: false,
            error: created.error,
            bankIndex: 0,
          };
        }

        return {
          success: true,
          confirmedCashAccount: null,
          createdBankAccounts: [created.account],
          openingBalanceAsOf: sharedAsOf,
        };
      }
    }

    const result =
      await dependencies.moneyAccountRepository.initializeOpeningBalances({
        ledgerId: dependencies.ledgerId,
        cashConfirmation,
        newBankAccounts,
        openingBalanceAsOf: sharedAsOf,
      });

    return {
      success: true,
      confirmedCashAccount: result.confirmedCashAccount,
      createdBankAccounts: result.createdBankAccounts,
      openingBalanceAsOf: sharedAsOf,
    };
  };
}
