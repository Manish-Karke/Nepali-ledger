
import type { SQLiteDatabase } from 'expo-sqlite';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';

type LedgerEntryRow = {
  id: string;
  ledger_id: string;
  account_id: string;
  type: LedgerEntry['type'];
  amount_paisa: number;
  note: string | null;
  occurred_at: number;
  created_at: number;
  source: LedgerEntry['source'];
};

type Dependencies = {
  database: SQLiteDatabase;
  generateId: () => string;
  getCurrentTime: () => number;
};

function mapRow(row: LedgerEntryRow): LedgerEntry {
  return {
    id: row.id,
    ledgerId: row.ledger_id,
    accountId: row.account_id,
    type: row.type,
    amountPaisa: row.amount_paisa,
    note: row.note,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    source: row.source,
  };
}

function hasSameTransaction(
  existing: LedgerEntry,
  incoming: LedgerEntry,
): boolean {
  return (
    existing.ledgerId === incoming.ledgerId &&
    existing.accountId === incoming.accountId &&
    existing.type === incoming.type &&
    existing.amountPaisa === incoming.amountPaisa &&
    existing.note === incoming.note &&
    existing.occurredAt === incoming.occurredAt &&
    existing.source === incoming.source
  );
}

export class SqliteLedgerEntryRepository
  implements LedgerEntryRepository
{
  constructor(private readonly dependencies: Dependencies) {}

  async save(entry: LedgerEntry, draftId: string): Promise<void> {
    const { database, generateId, getCurrentTime } = this.dependencies;

    if (!draftId.trim()) {
      throw new Error('Draft ID is required.');
    }

    if (!Number.isSafeInteger(entry.amountPaisa) || entry.amountPaisa <= 0) {
      throw new Error('Transaction amount must be a positive integer.');
    }

    await database.withExclusiveTransactionAsync(async (transaction) => {
      const existingRow =
        await transaction.getFirstAsync<LedgerEntryRow>(
          `SELECT id, ledger_id, account_id, type, amount_paisa,
                  note, occurred_at, created_at, source
           FROM ledger_entries
           WHERE draft_id = ?`,
          draftId,
        );

      if (existingRow) {
        const existing = mapRow(existingRow);

        if (!hasSameTransaction(existing, entry)) {
          throw new Error('DRAFT_ID_REUSED_WITH_DIFFERENT_TRANSACTION');
        }

        return;
      }

      const now = getCurrentTime();

      await transaction.runAsync(
        `INSERT INTO ledger_entries (
          id, draft_id, ledger_id, account_id, type,
          amount_paisa, note, occurred_at, created_at,
          source, revision, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        entry.id,
        draftId,
        entry.ledgerId,
        entry.accountId,
        entry.type,
        entry.amountPaisa,
        entry.note,
        entry.occurredAt,
        entry.createdAt,
        entry.source,
        1,
        now,
      );

      await transaction.runAsync(
        `INSERT INTO export_outbox (
          id, entity_id, operation, status, attempts, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        generateId(),
        entry.id,
        'UPSERT',
        'PENDING',
        0,
        now,
      );
    });
  }

  async findByDraftId(draftId: string): Promise<LedgerEntry | null> {
    const row = await this.dependencies.database.getFirstAsync<LedgerEntryRow>(
      `SELECT id, ledger_id, account_id, type, amount_paisa,
              note, occurred_at, created_at, source
       FROM ledger_entries
       WHERE draft_id = ?`,
      draftId,
    );

    return row ? mapRow(row) : null;
  }

  async findByAccountId(accountId: string): Promise<LedgerEntry[]> {
    const rows = await this.dependencies.database.getAllAsync<LedgerEntryRow>(
      `SELECT id, ledger_id, account_id, type, amount_paisa,
              note, occurred_at, created_at, source
       FROM ledger_entries
       WHERE account_id = ?
       ORDER BY occurred_at DESC, created_at DESC`,
      accountId,
    );

    return rows.map(mapRow);
  }

  async findByLedgerId(ledgerId: string): Promise<LedgerEntry[]> {
    const rows = await this.dependencies.database.getAllAsync<LedgerEntryRow>(
      `SELECT id, ledger_id, account_id, type, amount_paisa,
              note, occurred_at, created_at, source
       FROM ledger_entries
       WHERE ledger_id = ?
       ORDER BY occurred_at DESC, created_at DESC`,
      ledgerId,
    );

    return rows.map(mapRow);
  }
  async findPageByLedgerId(
  ledgerId: string,
  options: {
    limit: number;
    offset: number;
    accountId?: string;
    type?: LedgerEntry['type'];
    startDate?: number;
    endDate?: number;
    search?: string;
  },
): Promise<LedgerEntry[]> {
  const {
    limit,
    offset,
    accountId,
    type,
    startDate,
    endDate,
    search,
  } = options;

  if (
    !Number.isSafeInteger(limit) ||
    limit <= 0 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw new Error('INVALID_PAGINATION');
  }

  const conditions = ['ledger_id = ?'];
  const parameters: (string | number)[] = [ledgerId];

  if (accountId) {
    conditions.push('account_id = ?');
    parameters.push(accountId);
  }

  if (type) {
    conditions.push('type = ?');
    parameters.push(type);
  }

  if (startDate !== undefined) {
    conditions.push('occurred_at >= ?');
    parameters.push(startDate);
  }

  if (endDate !== undefined) {
    conditions.push('occurred_at <= ?');
    parameters.push(endDate);
  }
  if (search?.trim()) {
  conditions.push(`
    EXISTS (
      SELECT 1
      FROM accounts a
      WHERE a.id = ledger_entries.account_id
        AND a.ledger_id = ledger_entries.ledger_id
        AND (
          LOWER(a.name) LIKE LOWER(?)
          OR LOWER(COALESCE(ledger_entries.note, '')) LIKE LOWER(?)
        )
    )
  `);

  const searchPattern = `%${search.trim()}%`;

  parameters.push(searchPattern, searchPattern);
}

  const rows = await this.dependencies.database.getAllAsync<LedgerEntryRow>(
    `SELECT id, ledger_id, account_id, type, amount_paisa,
            note, occurred_at, created_at, source
     FROM ledger_entries
     WHERE ${conditions.join(' AND ')}
     ORDER BY occurred_at DESC, created_at DESC
     LIMIT ? OFFSET ?`,
    ...parameters,
    limit,
    offset,
  );

  return rows.map(mapRow);
}
}
