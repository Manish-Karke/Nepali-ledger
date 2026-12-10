import type { SQLiteDatabase } from 'expo-sqlite';

import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import type {
  ConfirmOpeningBalanceInput,
  InitializeOpeningBalancesInput,
  InitializeOpeningBalancesResult,
  MoneyAccountRepository,
} from '../../domain/repositories/MoneyAccountRepository';
import { isMoneyAccountType } from '../../domain/types/MoneyAccountType';

type MoneyAccountRow = {
  id: string;
  ledger_id: string;
  name: string;
  account_type: string;
  opening_balance_paisa: number;
  opening_balance_confirmed: number;
  opening_balance_confirmed_at: number | null;
  opening_balance_effective_at: number | null;
  opening_balance_as_of: number | null;
  is_default: number;
  is_archived: number;
  archived_at: number | null;
  created_at: number;
};

function mapRow(row: MoneyAccountRow): MoneyAccount {
  if (!isMoneyAccountType(row.account_type)) {
    throw new Error('INVALID_MONEY_ACCOUNT_TYPE_IN_DATABASE');
  }

  return {
    id: row.id,
    ledgerId: row.ledger_id,
    name: row.name,
    accountType: row.account_type,
    openingBalancePaisa: row.opening_balance_paisa,
    openingBalanceConfirmed: row.opening_balance_confirmed === 1,
    openingBalanceConfirmedAt: row.opening_balance_confirmed_at,
    openingBalanceEffectiveAt: row.opening_balance_effective_at,
    openingBalanceAsOf: row.opening_balance_as_of,
    isDefault: row.is_default === 1,
    isArchived: row.is_archived === 1,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
  };
}

const SELECT_COLUMNS = `
  id,
  ledger_id,
  name,
  account_type,
  opening_balance_paisa,
  opening_balance_confirmed,
  opening_balance_confirmed_at,
  opening_balance_effective_at,
  opening_balance_as_of,
  is_default,
  is_archived,
  archived_at,
  created_at
`;

function validateOpeningBalancePaisa(openingBalancePaisa: number): void {
  if (
    !Number.isSafeInteger(openingBalancePaisa) ||
    openingBalancePaisa < 0
  ) {
    throw new Error('INVALID_OPENING_BALANCE');
  }
}

function validateOptionalTimestamp(
  value: number | null | undefined,
  errorCode: string,
): number | null {
  if (value == null) {
    return null;
  }
  if (!Number.isSafeInteger(value)) {
    throw new Error(errorCode);
  }
  return value;
}

async function assertConsistentConfirmedSnapshot(
  db: SQLiteDatabase,
  ledgerId: string,
  openingBalanceAsOf: number | null,
): Promise<void> {
  const confirmedRows = await db.getAllAsync<{
    opening_balance_as_of: number | null;
  }>(
    `SELECT opening_balance_as_of
     FROM money_accounts
     WHERE ledger_id = ? AND opening_balance_confirmed = 1`,
    ledgerId,
  );

  if (
    confirmedRows.some(
      (row) => row.opening_balance_as_of !== openingBalanceAsOf,
    )
  ) {
    throw new Error('CONFLICTING_OPENING_BALANCE_SNAPSHOT');
  }
}

async function insertMoneyAccount(
  db: SQLiteDatabase,
  account: MoneyAccount,
): Promise<void> {
  if (!isMoneyAccountType(account.accountType)) {
    throw new Error('INVALID_MONEY_ACCOUNT_TYPE');
  }

  if (!account.name.trim()) {
    throw new Error('INVALID_NAME');
  }

  validateOpeningBalancePaisa(account.openingBalancePaisa);

  if (account.openingBalanceConfirmed) {
    await assertConsistentConfirmedSnapshot(
      db,
      account.ledgerId,
      account.openingBalanceAsOf,
    );
  }

  await db.runAsync(
    `INSERT INTO money_accounts (
      id,
      ledger_id,
      name,
      account_type,
      opening_balance_paisa,
      opening_balance_confirmed,
      opening_balance_confirmed_at,
      opening_balance_effective_at,
      opening_balance_as_of,
      is_default,
      is_archived,
      archived_at,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    account.id,
    account.ledgerId,
    account.name,
    account.accountType,
    account.openingBalancePaisa,
    account.openingBalanceConfirmed ? 1 : 0,
    account.openingBalanceConfirmedAt,
    account.openingBalanceEffectiveAt,
    account.openingBalanceAsOf,
    account.isDefault ? 1 : 0,
    account.isArchived ? 1 : 0,
    account.archivedAt,
    account.createdAt,
  );
}

async function confirmAccountOpeningBalance(
  db: SQLiteDatabase,
  input: ConfirmOpeningBalanceInput,
  confirmedAt: number,
): Promise<MoneyAccount> {
  validateOpeningBalancePaisa(input.openingBalancePaisa);
  const effectiveAt = validateOptionalTimestamp(
    input.openingBalanceEffectiveAt,
    'INVALID_EFFECTIVE_DATE',
  );
  const asOf = validateOptionalTimestamp(
    input.openingBalanceAsOf,
    'INVALID_AS_OF_DATE',
  );

  const existingRow = await db.getFirstAsync<MoneyAccountRow>(
    `SELECT ${SELECT_COLUMNS}
     FROM money_accounts
     WHERE id = ? AND ledger_id = ?`,
    input.accountId,
    input.ledgerId,
  );

  if (!existingRow) {
    throw new Error('MONEY_ACCOUNT_NOT_FOUND');
  }

  if (existingRow.is_archived === 1) {
    throw new Error('MONEY_ACCOUNT_ARCHIVED');
  }

  if (existingRow.opening_balance_confirmed === 1) {
    throw new Error('OPENING_BALANCE_ALREADY_CONFIRMED');
  }

  await assertConsistentConfirmedSnapshot(db, input.ledgerId, asOf);

  const result = await db.runAsync(
    `UPDATE money_accounts
     SET opening_balance_paisa = ?,
         opening_balance_confirmed = 1,
         opening_balance_confirmed_at = ?,
         opening_balance_effective_at = ?,
         opening_balance_as_of = ?
     WHERE id = ? AND ledger_id = ? AND opening_balance_confirmed = 0`,
    input.openingBalancePaisa,
    confirmedAt,
    effectiveAt,
    asOf,
    input.accountId,
    input.ledgerId,
  );

  if (result.changes === 0) {
    throw new Error('OPENING_BALANCE_ALREADY_CONFIRMED');
  }

  const updatedRow = await db.getFirstAsync<MoneyAccountRow>(
    `SELECT ${SELECT_COLUMNS}
     FROM money_accounts
     WHERE id = ? AND ledger_id = ?`,
    input.accountId,
    input.ledgerId,
  );

  if (!updatedRow) {
    throw new Error('MONEY_ACCOUNT_NOT_FOUND');
  }

  return mapRow(updatedRow);
}

export class SqliteMoneyAccountRepository implements MoneyAccountRepository {
  constructor(
    private readonly database: SQLiteDatabase,
    private readonly getCurrentTime: () => number = Date.now,
  ) {}

  async create(account: MoneyAccount): Promise<void> {
    await insertMoneyAccount(this.database, account);
  }

  async confirmOpeningBalance(
    input: ConfirmOpeningBalanceInput,
  ): Promise<MoneyAccount> {
    let confirmedAccount: MoneyAccount | null = null;
    const now = this.getCurrentTime();

    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      confirmedAccount = await confirmAccountOpeningBalance(
        transaction,
        input,
        now,
      );
    });

    if (!confirmedAccount) {
      throw new Error('MONEY_ACCOUNT_CONFIRMATION_FAILED');
    }

    return confirmedAccount;
  }

  async initializeOpeningBalances(
    input: InitializeOpeningBalancesInput,
  ): Promise<InitializeOpeningBalancesResult> {
    const asOf = validateOptionalTimestamp(
      input.openingBalanceAsOf,
      'INVALID_AS_OF_DATE',
    );
    const now = this.getCurrentTime();
    let confirmedCashAccount: MoneyAccount | null = null;
    const createdBankAccounts: MoneyAccount[] = [];

    await this.database.withExclusiveTransactionAsync(async (transaction) => {
      await assertConsistentConfirmedSnapshot(
        transaction,
        input.ledgerId,
        asOf,
      );

      if (input.cashConfirmation) {
        confirmedCashAccount = await confirmAccountOpeningBalance(
          transaction,
          {
            accountId: input.cashConfirmation.accountId,
            ledgerId: input.ledgerId,
            openingBalancePaisa: input.cashConfirmation.openingBalancePaisa,
            openingBalanceEffectiveAt:
              input.cashConfirmation.openingBalanceEffectiveAt,
            openingBalanceAsOf: asOf,
          },
          now,
        );
      }

      for (const bankAccount of input.newBankAccounts) {
        if (
          bankAccount.ledgerId !== input.ledgerId ||
          bankAccount.accountType !== 'BANK' ||
          bankAccount.isDefault ||
          !bankAccount.openingBalanceConfirmed ||
          bankAccount.openingBalanceAsOf !== asOf
        ) {
          throw new Error('INVALID_INITIAL_BANK_ACCOUNT');
        }

        await insertMoneyAccount(transaction, bankAccount);
        createdBankAccounts.push(bankAccount);
      }
    });

    return {
      confirmedCashAccount,
      createdBankAccounts,
    };
  }

  async findByLedgerId(ledgerId: string): Promise<MoneyAccount[]> {
    const rows = await this.database.getAllAsync<MoneyAccountRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM money_accounts
       WHERE ledger_id = ? AND is_archived = 0
       ORDER BY is_default DESC, name COLLATE NOCASE ASC, id ASC`,
      ledgerId,
    );

    return rows.map(mapRow);
  }

  async findAllByLedgerIdIncludingArchived(
    ledgerId: string,
  ): Promise<MoneyAccount[]> {
    const rows = await this.database.getAllAsync<MoneyAccountRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM money_accounts
       WHERE ledger_id = ?
       ORDER BY is_default DESC, name COLLATE NOCASE ASC, id ASC`,
      ledgerId,
    );

    return rows.map(mapRow);
  }

  async findDefaultByLedgerId(
    ledgerId: string,
  ): Promise<MoneyAccount | null> {
    const row = await this.database.getFirstAsync<MoneyAccountRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM money_accounts
       WHERE ledger_id = ? AND is_default = 1 AND is_archived = 0`,
      ledgerId,
    );

    return row ? mapRow(row) : null;
  }

  async archive(accountId: string, ledgerId: string): Promise<void> {
    const result = await this.database.runAsync(
      `UPDATE money_accounts
       SET is_archived = 1,
           archived_at = COALESCE(archived_at, ?)
       WHERE id = ? AND ledger_id = ?`,
      this.getCurrentTime(),
      accountId,
      ledgerId,
    );

    if (result.changes === 0) {
      throw new Error('MONEY_ACCOUNT_NOT_FOUND');
    }
  }
}
