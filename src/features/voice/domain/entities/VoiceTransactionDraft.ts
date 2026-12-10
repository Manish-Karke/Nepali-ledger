import type { TransactionType } from '../../../ledger/domain/types/TransactionType';

export type VoiceTransactionDraft = {
  draftId: string;
  existingAccountId: string | null;
  moneyAccountId?: string | null;
  personName: string;
  newAccountPhoneNumber: string | null;
  amountPaisa: number;
  type: TransactionType;
  note: string | null;
  occurredAt: number;
};
