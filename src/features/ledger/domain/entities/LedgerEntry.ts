import type { TransactionType } from '../types/TransactionType';

export type LedgerEntry = {
    id: string;
    ledgerId: string;
    accountId: string;
    moneyAccountId?: string | null;
    type: TransactionType;
    amountPaisa: number;
    note: string | null;
    occurredAt: number;
    createdAt: number;
    source: 'VOICE' | 'MANUAL';

    reversalOfEntryId: string | null;
    reversalReason: string | null;
    replacementForEntryId: string | null;
};
