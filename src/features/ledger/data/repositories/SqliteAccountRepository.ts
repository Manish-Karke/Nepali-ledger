
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Account } from '../../domain/entities/Account';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';

type AccountRow = {
  id: string;
  ledger_id: string;
  name: string;
  normalized_name: string;
  created_at: number;
};

function mapRow(row: AccountRow): Account {
  return {
    id: row.id,
    ledgerId: row.ledger_id,
    name: row.name,
    normalizedName: row.normalized_name,
    createdAt: row.created_at,
  };
}

export class SqliteAccountRepository implements AccountRepository {
  constructor(private readonly database: SQLiteDatabase) {}

  async create(account: Account): Promise<void> {
    await this.database.runAsync(
      `INSERT INTO accounts (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      account.id,
      account.ledgerId,
      account.name,
      account.normalizedName,
      account.createdAt,
    );
  }

  async findById(accountId: string): Promise<Account | null> {
    const row = await this.database.getFirstAsync<AccountRow>(
      'SELECT * FROM accounts WHERE id = ?',
      accountId,
    );

    return row ? mapRow(row) : null;
  }

  async findByLedgerId(ledgerId: string): Promise<Account[]> {
    const rows = await this.database.getAllAsync<AccountRow>(
      `SELECT * FROM accounts
       WHERE ledger_id = ?
       ORDER BY name COLLATE NOCASE ASC`,
      ledgerId,
    );

    return rows.map(mapRow);
  }
}
