import type { TransactionType } from '@/features/ledger/domain/types/TransactionType';

export type ParsedTransactionIntent = {
    personName: string;
    type: TransactionType;
    amountRupees: string;
    note: string | null;
};
