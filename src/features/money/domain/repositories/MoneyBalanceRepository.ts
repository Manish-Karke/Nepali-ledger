import type { LedgerEntry } from '../../../ledger/domain/entities/LedgerEntry';

export type MoneyAccountLedgerEntry = {
  entry: LedgerEntry;
  moneyAccountId: string | null;
};

export type MoneyAccountMovement = {
  moneyAccountId: string;
  amountPaisa: number;
  occurredAt: number;
};

export type MoneyTransferMovement = {
  fromMoneyAccountId: string;
  toMoneyAccountId: string;
  amountPaisa: number;
  occurredAt: number;
};

export type MoneyBalanceTransactions = {
  ledgerEntries: MoneyAccountLedgerEntry[];
  incomes: MoneyAccountMovement[];
  expenses: MoneyAccountMovement[];
  transfers: MoneyTransferMovement[];
};

export interface MoneyBalanceRepository {
  findTransactionsByLedgerId(
    ledgerId: string,
  ): Promise<MoneyBalanceTransactions>;
}
