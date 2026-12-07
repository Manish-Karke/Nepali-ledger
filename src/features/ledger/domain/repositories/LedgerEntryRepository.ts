import type { LedgerEntry } from '../entities/LedgerEntry';

export interface LedgerEntryRepository {
    save(
        entry: LedgerEntry,
        draftId: string,
    ): Promise<void>;

    findByDraftId(
        draftId: string,
    ): Promise<LedgerEntry | null>;

    findByAccountId(
        accountId: string,
    ): Promise<LedgerEntry[]>;

    findByLedgerId(
        ledgerId: string,
    ): Promise<LedgerEntry[]>;
}