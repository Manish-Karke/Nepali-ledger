import type { SQLiteDatabase } from 'expo-sqlite';

import type { Account } from '../../../ledger/domain/entities/Account';
import type { LedgerEntry } from '../../../ledger/domain/entities/LedgerEntry';
import type {
  VoiceCommitResult,
  VoiceTransactionCommitRepository,
} from '../../domain/repositories/VoiceTransactionCommitRepository';
import type { VoiceTransactionDraft } from '../../domain/entities/VoiceTransactionDraft';
import { SqliteMoneyAccountRepository } from '../../../money/data/repositories/SqliteMoneyAccountRepository';
import { resolveTransactionMoneyAccountId } from '../../../money/application/resolveTransactionMoneyAccountId';

type Dependencies = {
  database: SQLiteDatabase;
  generateId: () => string;
  getCurrentTime: () => number;
};

export class VoiceTransactionCommitRepositoryImpl
  implements VoiceTransactionCommitRepository
{
  constructor(private readonly dependencies: Dependencies) {}

  async commit(
    draft: VoiceTransactionDraft,
    ledgerId: 'default-ledger',
  ): Promise<VoiceCommitResult> {
    const { database, generateId, getCurrentTime } = this.dependencies;
    const now = getCurrentTime();

    if (!Number.isSafeInteger(draft.amountPaisa) || draft.amountPaisa <= 0) {
      return { success: false, error: 'TRANSACTION_CREATION_FAILED' };
    }
    if (!draft.draftId.trim()) {
      return { success: false, error: 'TRANSACTION_CREATION_FAILED' };
    }

    let committedAccount: Account | null = null;
    let committedEntry: LedgerEntry | null = null;

    try {
      await database.withExclusiveTransactionAsync(async (transaction) => {
        let account: Account | null = null;

        if (draft.existingAccountId) {
          const row = await transaction.getFirstAsync<{
            id: string;
            ledger_id: string;
            name: string;
            normalized_name: string;
            phone_number: string | null;
            created_at: number;
          }>(
            'SELECT * FROM accounts WHERE id = ?',
            draft.existingAccountId,
          );
          if (!row) throw new Error('ACCOUNT_NOT_FOUND');

          account = {
            id: row.id,
            ledgerId: row.ledger_id,
            name: row.name,
            normalizedName: row.normalized_name,
            phoneNumber: row.phone_number,
            createdAt: row.created_at,
          };
        } else {
          const name = draft.personName.normalize('NFC').trim().replace(/\s+/g, ' ');
          if (!name) throw new Error('ACCOUNT_CREATION_FAILED');

          account = {
            id: generateId(),
            ledgerId,
            name,
            normalizedName: name.toLocaleLowerCase(),
            phoneNumber: draft.newAccountPhoneNumber?.trim() || null,
            createdAt: now,
          };

          try {
            await transaction.runAsync(
              `INSERT INTO accounts (
                id, ledger_id, name, normalized_name, created_at, phone_number
              ) VALUES (?, ?, ?, ?, ?, ?)`,
              account.id,
              account.ledgerId,
              account.name,
              account.normalizedName,
              account.createdAt,
              account.phoneNumber,
            );
          } catch (error) {
            throw new Error('ACCOUNT_CREATION_FAILED', { cause: error });
          }
          committedAccount = account;
        }

        const moneyAccountRepository = new SqliteMoneyAccountRepository(
          transaction,
          () => now,
        );
        const moneyAccountResolution = await resolveTransactionMoneyAccountId(
          moneyAccountRepository,
          account.ledgerId,
          draft.moneyAccountId,
        );
        if (!moneyAccountResolution.success) {
          throw new Error('TRANSACTION_CREATION_FAILED');
        }

        const entry: LedgerEntry = {
          id: generateId(),
          ledgerId: account.ledgerId,
          accountId: account.id,
          moneyAccountId: moneyAccountResolution.moneyAccountId,
          type: draft.type,
          amountPaisa: draft.amountPaisa,
          note: draft.note?.trim() || null,
          occurredAt: draft.occurredAt,
          createdAt: now,
          source: 'VOICE',
          reversalOfEntryId: null,
          reversalReason: null,
          replacementForEntryId: null,
        };

        try {
          await transaction.runAsync(
            `INSERT INTO ledger_entries (
              id, draft_id, ledger_id, account_id, money_account_id, type, amount_paisa, note,
              occurred_at, created_at, source, revision, updated_at,
              reversal_of_entry_id, reversal_reason, replacement_for_entry_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, NULL, NULL, NULL)`,
            entry.id,
            draft.draftId,
            entry.ledgerId,
            entry.accountId,
            entry.moneyAccountId ?? null,
            entry.type,
            entry.amountPaisa,
            entry.note,
            entry.occurredAt,
            entry.createdAt,
            entry.source,
            now,
          );

          await transaction.runAsync(
            `INSERT INTO export_outbox (
              id, entity_id, operation, status, attempts, created_at
            ) VALUES (?, ?, 'UPSERT', 'PENDING', 0, ?)`,
            generateId(),
            entry.id,
            now,
          );
        } catch (error) {
          throw new Error('TRANSACTION_CREATION_FAILED', { cause: error });
        }

        committedEntry = entry;
      });
    } catch (error) {
      committedAccount = null;
      if (error instanceof Error && error.message === 'ACCOUNT_CREATION_FAILED') {
        return { success: false, error: 'ACCOUNT_CREATION_FAILED' };
      }
      if (error instanceof Error && error.message === 'TRANSACTION_CREATION_FAILED') {
        return { success: false, error: 'TRANSACTION_CREATION_FAILED' };
      }
      return { success: false, error: 'TRANSACTION_CREATION_FAILED' };
    }

    if (!committedEntry) {
      return { success: false, error: 'TRANSACTION_CREATION_FAILED' };
    }
    return { success: true, account: committedAccount, entry: committedEntry };
  }
}
