import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';
import {
  isMoneyAccountType,
  type MoneyAccountType,
} from '../../domain/types/MoneyAccountType';

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
  generateId: () => string;
  getCurrentTime: () => number;
  ledgerId: string;
};

export type CreateMoneyAccountInput = {
  name: string;
  accountType: MoneyAccountType;
  openingBalancePaisa?: number;
  openingBalanceConfirmed?: boolean;
  openingBalanceEffectiveAt?: number | null;
  openingBalanceAsOf?: number | null;
  isDefault?: boolean;
};

export type CreateMoneyAccountError =
  | 'INVALID_NAME'
  | 'INVALID_ACCOUNT_TYPE'
  | 'INVALID_OPENING_BALANCE'
  | 'INVALID_CONFIRMATION'
  | 'INVALID_EFFECTIVE_DATE'
  | 'INVALID_AS_OF_DATE'
  | 'INVALID_DEFAULT_FLAG';

export type CreateMoneyAccountResult =
  | { success: true; account: MoneyAccount }
  | {
      success: false;
      error: CreateMoneyAccountError;
    };

function isOptionalInteger(value: number | null | undefined): boolean {
  return value == null || Number.isSafeInteger(value);
}

export function buildValidatedMoneyAccount(
  input: CreateMoneyAccountInput,
  context: {
    generateId: () => string;
    now: number;
    ledgerId: string;
  },
): CreateMoneyAccountResult {
  const name =
    typeof input.name === 'string'
      ? input.name.trim().normalize('NFC').replace(/\s+/g, ' ')
      : '';

  if (!name) {
    return { success: false, error: 'INVALID_NAME' };
  }

  if (!isMoneyAccountType(input.accountType)) {
    return { success: false, error: 'INVALID_ACCOUNT_TYPE' };
  }

  const openingBalancePaisa =
    input.openingBalancePaisa === undefined ? 0 : input.openingBalancePaisa;
  if (
    !Number.isSafeInteger(openingBalancePaisa) ||
    openingBalancePaisa < 0
  ) {
    return { success: false, error: 'INVALID_OPENING_BALANCE' };
  }

  const openingBalanceConfirmed =
    input.openingBalanceConfirmed === undefined
      ? false
      : input.openingBalanceConfirmed;
  if (typeof openingBalanceConfirmed !== 'boolean') {
    return { success: false, error: 'INVALID_CONFIRMATION' };
  }

  const openingBalanceEffectiveAt = input.openingBalanceEffectiveAt ?? null;
  if (!isOptionalInteger(openingBalanceEffectiveAt)) {
    return { success: false, error: 'INVALID_EFFECTIVE_DATE' };
  }

  const openingBalanceAsOf = input.openingBalanceAsOf ?? null;
  if (!isOptionalInteger(openingBalanceAsOf)) {
    return { success: false, error: 'INVALID_AS_OF_DATE' };
  }

  const isDefault = input.isDefault === undefined ? false : input.isDefault;
  if (typeof isDefault !== 'boolean') {
    return { success: false, error: 'INVALID_DEFAULT_FLAG' };
  }

  const account: MoneyAccount = {
    id: context.generateId(),
    ledgerId: context.ledgerId,
    name,
    accountType: input.accountType,
    openingBalancePaisa,
    openingBalanceConfirmed,
    openingBalanceConfirmedAt: openingBalanceConfirmed ? context.now : null,
    openingBalanceEffectiveAt,
    openingBalanceAsOf,
    isDefault,
    isArchived: false,
    archivedAt: null,
    createdAt: context.now,
  };

  return { success: true, account };
}

export function createCreateMoneyAccountUseCase(
  dependencies: Dependencies,
) {
  return async (
    input: CreateMoneyAccountInput,
  ): Promise<CreateMoneyAccountResult> => {
    const built = buildValidatedMoneyAccount(input, {
      generateId: dependencies.generateId,
      now: dependencies.getCurrentTime(),
      ledgerId: dependencies.ledgerId,
    });

    if (!built.success) {
      return built;
    }

    await dependencies.moneyAccountRepository.create(built.account);

    return built;
  };
}
