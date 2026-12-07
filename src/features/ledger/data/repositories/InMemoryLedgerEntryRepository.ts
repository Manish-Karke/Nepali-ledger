
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';

export class InMemoryLedgerEntryRepository
    implements LedgerEntryRepository {
    private readonly entries = new Map<string, LedgerEntry>();

    private readonly draftIds = new Map<string, string>();

    async save(entry: LedgerEntry, draftId: string): Promise<void> {
        if (!draftId.trim()) {
            throw new Error('Draft ID is required.');
        }

        // Prevent the same draft from being saved twice.
        if (this.draftIds.has(draftId)) {
            return;
        }

        // Prevent duplicate entry IDs.
        if (this.entries.has(entry.id)) {
            throw new Error('Transaction ID already exists.');
        }

        this.entries.set(entry.id, entry);
        this.draftIds.set(draftId, entry.id);
    }

    async findByDraftId(
        draftId: string,
    ): Promise<LedgerEntry | null> {
        const entryId = this.draftIds.get(draftId);

        if (!entryId) {
            return null;
        }

        return this.entries.get(entryId) ?? null;
    }

    async findByAccountId(
        accountId: string,
    ): Promise<LedgerEntry[]> {
        return Array.from(this.entries.values()).filter(
            (entry) => entry.accountId === accountId,
        );
    }

    async findAll(): Promise<LedgerEntry[]> {
        return Array.from(this.entries.values());
    }
    async findByLedgerId(
        ledgerId: string,
    ): Promise<LedgerEntry[]> {
        return Array.from(this.entries.values()).filter(
            (entry) => entry.ledgerId === ledgerId,
        );
    }
}
