import type { MoneyAccount } from '../entities/MoneyAccount';

export type ConfirmOpeningBalanceInput = {
  accountId: string;
  ledgerId: string;
  openingBalancePaisa: number;
  openingBalanceEffectiveAt?: number | null;
  openingBalanceAsOf: number | null;
};

export type InitializeOpeningBalancesInput = {
  ledgerId: string;
  cashConfirmation?: {
    accountId: string;
    openingBalancePaisa: number;
    openingBalanceEffectiveAt?: number | null;
  };
  newBankAccounts: MoneyAccount[];
  openingBalanceAsOf: number | null;
};

export type InitializeOpeningBalancesResult = {
  confirmedCashAccount: MoneyAccount | null;
  createdBankAccounts: MoneyAccount[];
};

export interface MoneyAccountRepository {
  create(account: MoneyAccount): Promise<void>;
  confirmOpeningBalance(
    input: ConfirmOpeningBalanceInput,
  ): Promise<MoneyAccount>;
  initializeOpeningBalances(
    input: InitializeOpeningBalancesInput,
  ): Promise<InitializeOpeningBalancesResult>;
  findByLedgerId(ledgerId: string): Promise<MoneyAccount[]>;
  findAllByLedgerIdIncludingArchived(ledgerId: string): Promise<MoneyAccount[]>;
  findDefaultByLedgerId(ledgerId: string): Promise<MoneyAccount | null>;
  archive(accountId: string, ledgerId: string): Promise<void>;
}
