import type { MoneyAccountType } from '../types/MoneyAccountType';

export type MoneyAccount = {
  id: string;
  ledgerId: string;
  name: string;
  accountType: MoneyAccountType;
  openingBalancePaisa: number;
  openingBalanceConfirmed: boolean;
  openingBalanceConfirmedAt: number | null;
  openingBalanceEffectiveAt: number | null;
  openingBalanceAsOf: number | null;
  isDefault: boolean;
  isArchived: boolean;
  archivedAt: number | null;
  createdAt: number;
};
