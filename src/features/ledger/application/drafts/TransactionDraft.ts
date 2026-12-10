import type { TransactionType } from '../../domain/types/TransactionType';

export type TransactionDraft = {
  draftId: string;
  accountId: string;
  moneyAccountId?: string | null;
  moneyAccountName?: string | null;
  personName: string;
  amountPaisa: number;
  type: TransactionType;
  note: string | null;
  occurredAt: number;
};
