import type { MoneyAccountRepository } from '../domain/repositories/MoneyAccountRepository';

export type ResolveMoneyAccountResult =
  | { success: true; moneyAccountId: string }
  | { success: false; error: 'MONEY_ACCOUNT_NOT_FOUND' };

export async function resolveTransactionMoneyAccountId(
  moneyAccountRepository: MoneyAccountRepository,
  ledgerId: string,
  requestedMoneyAccountId?: string | null,
): Promise<ResolveMoneyAccountResult> {
  const trimmedId =
    typeof requestedMoneyAccountId === 'string'
      ? requestedMoneyAccountId.trim()
      : '';

  if (trimmedId) {
    const activeAccounts =
      await moneyAccountRepository.findByLedgerId(ledgerId);
    const matched = activeAccounts.find((account) => account.id === trimmedId);

    if (!matched) {
      return { success: false, error: 'MONEY_ACCOUNT_NOT_FOUND' };
    }

    return { success: true, moneyAccountId: matched.id };
  }

  const defaultAccount =
    await moneyAccountRepository.findDefaultByLedgerId(ledgerId);

  if (!defaultAccount) {
    return { success: false, error: 'MONEY_ACCOUNT_NOT_FOUND' };
  }

  return { success: true, moneyAccountId: defaultAccount.id };
}
