import type { VoiceTransactionDraft } from '../../domain/entities/VoiceTransactionDraft';
import type { VoiceTransactionCommitRepository } from '../../domain/repositories/VoiceTransactionCommitRepository';

export function createConfirmVoiceTransactionUseCase(
  repository: VoiceTransactionCommitRepository,
) {
  return async (draft: VoiceTransactionDraft) => {
    if (!Number.isSafeInteger(draft.amountPaisa) || draft.amountPaisa <= 0) {
      return { success: false as const, error: 'INVALID_AMOUNT' as const };
    }
    if (!draft.personName.trim()) {
      return { success: false as const, error: 'INVALID_NAME' as const };
    }
    if (!draft.existingAccountId && !draft.personName.trim()) {
      return { success: false as const, error: 'INVALID_NAME' as const };
    }
    return repository.commit(draft, 'default-ledger');
  };
}
