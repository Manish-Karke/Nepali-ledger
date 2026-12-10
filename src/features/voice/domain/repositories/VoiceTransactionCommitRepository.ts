import type { Account } from '../../../ledger/domain/entities/Account';
import type { LedgerEntry } from '../../../ledger/domain/entities/LedgerEntry';
import type { VoiceTransactionDraft } from '../entities/VoiceTransactionDraft';

export type VoiceCommitResult =
  | { success: true; account: Account | null; entry: LedgerEntry }
  | { success: false; error: 'ACCOUNT_CREATION_FAILED' | 'TRANSACTION_CREATION_FAILED' };

export interface VoiceTransactionCommitRepository {
  commit(draft: VoiceTransactionDraft, ledgerId: 'default-ledger'): Promise<VoiceCommitResult>;
}
