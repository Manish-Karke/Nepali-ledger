import type { LedgerEntry } from '../entities/LedgerEntry';
import type {
    TransactionCorrectionInput,
    TransactionCorrectionResult,
} from '../types/TransactionCorrection';

export interface LedgerEntryRepository {
    save(
        entry: LedgerEntry,
        draftId: string,
    ): Promise<void>;

    correctTransaction(
        input: TransactionCorrectionInput,
    ): Promise<TransactionCorrectionResult>;

    findByDraftId(
        draftId: string,
    ): Promise<LedgerEntry | null>;

    findByAccountId(
        accountId: string,
    ): Promise<LedgerEntry[]>;

    findByLedgerId(
        ledgerId: string,
    ): Promise<LedgerEntry[]>;

    findPageByLedgerId(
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
    ): Promise<LedgerEntry[]>;

    findCorrectionHistory(
        entryId: string,
    ): Promise<LedgerEntry[]>;
    findReversedEntryIds(
        entryIds: string[],
    ): Promise<string[]>;
    findById(entryId: string): Promise<LedgerEntry | null>;
}