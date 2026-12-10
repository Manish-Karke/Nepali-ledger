import type { AccountRepository } from '../../domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { TransactionDraft } from '../drafts/TransactionDraft';
import type { MoneyAccountRepository } from '../../../money/domain/repositories/MoneyAccountRepository';
import { resolveTransactionMoneyAccountId } from '../../../money/application/resolveTransactionMoneyAccountId';

type SaveTransactionInput = {
  draft: TransactionDraft;
  source: LedgerEntry['source'];
};

type SaveTransactionDependencies = {
  accountRepository: AccountRepository;
  ledgerEntryRepository: LedgerEntryRepository;
  moneyAccountRepository: MoneyAccountRepository;
  generateId: () => string;
  getCurrentTime: () => number;
};

export type SaveTransactionResult =
  | {
      success: true;
      entry: LedgerEntry;
      alreadySaved: boolean;
    }
  | {
      success: false;
      error:
        | 'ACCOUNT_NOT_FOUND'
        | 'MONEY_ACCOUNT_NOT_FOUND'
        | 'INVALID_AMOUNT'
        | 'INVALID_DRAFT_ID'
        | 'INVALID_TRANSACTION_DATE';
    };

export function createSaveTransactionUseCase(
  dependencies: SaveTransactionDependencies,
) {
  return async (
    input: SaveTransactionInput,
  ): Promise<SaveTransactionResult> => {
    const { draft } = input;

    if (!draft.draftId.trim()) {
      return { success: false, error: 'INVALID_DRAFT_ID' };
    }

    if (
      !Number.isSafeInteger(draft.amountPaisa) ||
      draft.amountPaisa <= 0
    ) {
      return { success: false, error: 'INVALID_AMOUNT' };
    }

    if (
      !Number.isSafeInteger(draft.occurredAt) ||
      draft.occurredAt <= 0
    ) {
      return { success: false, error: 'INVALID_TRANSACTION_DATE' };
    }

    // Check whether this draft has already been saved.
    const existingEntry =
      await dependencies.ledgerEntryRepository.findByDraftId(
        draft.draftId,
      );

    if (existingEntry) {
      return {
        success: true,
        entry: existingEntry,
        alreadySaved: true,
      };
    }

    // Confirm that the person account still exists.
    const account = await dependencies.accountRepository.findById(
      draft.accountId,
    );

    if (!account) {
      return { success: false, error: 'ACCOUNT_NOT_FOUND' };
    }

    // Resolve the selected money account, or fall back to active default Cash.
    const moneyAccountResolution = await resolveTransactionMoneyAccountId(
      dependencies.moneyAccountRepository,
      account.ledgerId,
      draft.moneyAccountId,
    );

    if (!moneyAccountResolution.success) {
      return { success: false, error: 'MONEY_ACCOUNT_NOT_FOUND' };
    }

    const entry: LedgerEntry = {
      id: dependencies.generateId(),
      ledgerId: account.ledgerId,
      accountId: account.id,
      moneyAccountId: moneyAccountResolution.moneyAccountId,
      type: draft.type,
      amountPaisa: draft.amountPaisa,
      note: draft.note?.trim() || null,
      occurredAt: draft.occurredAt,
      createdAt: dependencies.getCurrentTime(),
      source: input.source,

      // Normal transactions are not reversals.
      reversalOfEntryId: null,
      reversalReason: null,
      replacementForEntryId: null,
    };

    await dependencies.ledgerEntryRepository.save(
      entry,
      draft.draftId,
    );

    return {
      success: true,
      entry,
      alreadySaved: false,
    };
  };
}
