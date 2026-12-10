import type { SQLiteDatabase } from 'expo-sqlite';

import type { LedgerEntry } from '../../../ledger/domain/entities/LedgerEntry';
import type {
  MoneyAccountLedgerEntry,
  MoneyAccountMovement,
  MoneyBalanceRepository,
  MoneyBalanceTransactions,
} from '../../domain/repositories/MoneyBalanceRepository';

type LedgerEntryRow = {
  id: string;
  ledger_id: string;
  account_id: string;
  money_account_id: string | null;
  type: LedgerEntry['type'];
  amount_paisa: number;
  note: string | null;
  occurred_at: number;
  created_at: number;
  source: LedgerEntry['source'];
  reversal_of_entry_id: string | null;
  reversal_reason: string | null;
  replacement_for_entry_id: string | null;
};

type MovementRow = {
  money_account_id: string;
  amount_paisa: number;
  occurred_at: number;
};

type TransferRow = {
  from_money_account_id: string;
  to_money_account_id: string;
  amount_paisa: number;
  occurred_at: number;
};

function mapLedgerEntry(row: LedgerEntryRow): MoneyAccountLedgerEntry {
  return {
    moneyAccountId: row.money_account_id,
    entry: {
      id: row.id,
      ledgerId: row.ledger_id,
      accountId: row.account_id,
      type: row.type,
      amountPaisa: row.amount_paisa,
      note: row.note,
      occurredAt: row.occurred_at,
      createdAt: row.created_at,
      source: row.source,
      reversalOfEntryId: row.reversal_of_entry_id,
      reversalReason: row.reversal_reason,
      replacementForEntryId: row.replacement_for_entry_id,
    },
  };
}

function mapMovement(row: MovementRow): MoneyAccountMovement {
  return {
    moneyAccountId: row.money_account_id,
    amountPaisa: row.amount_paisa,
    occurredAt: row.occurred_at,
  };
}

export class SqliteMoneyBalanceRepository
  implements MoneyBalanceRepository
{
  constructor(private readonly database: SQLiteDatabase) {}

  async findTransactionsByLedgerId(
    ledgerId: string,
  ): Promise<MoneyBalanceTransactions> {
    const [
      ledgerRows,
      incomeRows,
      expenseRows,
      transferRows,
    ] = await Promise.all([
      this.database.getAllAsync<LedgerEntryRow>(
        `SELECT
           id,
           ledger_id,
           account_id,
           money_account_id,
           type,
           amount_paisa,
           note,
           occurred_at,
           created_at,
           source,
           reversal_of_entry_id,
           reversal_reason,
           replacement_for_entry_id
         FROM ledger_entries
         WHERE ledger_id = ? AND deleted_at IS NULL`,
        ledgerId,
      ),
      this.database.getAllAsync<MovementRow>(
        `SELECT money_account_id, amount_paisa, occurred_at
         FROM income_entries
         WHERE ledger_id = ?`,
        ledgerId,
      ),
      this.database.getAllAsync<MovementRow>(
        `SELECT money_account_id, amount_paisa, occurred_at
         FROM expenses
         WHERE ledger_id = ?`,
        ledgerId,
      ),
      this.database.getAllAsync<TransferRow>(
        `SELECT
           from_money_account_id,
           to_money_account_id,
           amount_paisa,
           occurred_at
         FROM money_transfers
         WHERE ledger_id = ?`,
        ledgerId,
      ),
    ]);

    return {
      ledgerEntries: ledgerRows.map(mapLedgerEntry),
      incomes: incomeRows.map(mapMovement),
      expenses: expenseRows.map(mapMovement),
      transfers: transferRows.map((row) => ({
        fromMoneyAccountId: row.from_money_account_id,
        toMoneyAccountId: row.to_money_account_id,
        amountPaisa: row.amount_paisa,
        occurredAt: row.occurred_at,
      })),
    };
  }
}
