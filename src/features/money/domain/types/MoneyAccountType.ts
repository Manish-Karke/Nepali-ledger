export const MONEY_ACCOUNT_TYPES = ['CASH', 'BANK'] as const;

export type MoneyAccountType = (typeof MONEY_ACCOUNT_TYPES)[number];

export function isMoneyAccountType(
  value: unknown,
): value is MoneyAccountType {
  return (
    typeof value === 'string' &&
    MONEY_ACCOUNT_TYPES.some((accountType) => accountType === value)
  );
}
