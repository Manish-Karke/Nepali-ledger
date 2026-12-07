
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';

type FindPageOptions = {
    limit: number;
    offset: number;
    accountId?: string;
    type?: LedgerEntry['type'];
    startDate?: number;
    endDate?: number;
    search?: string;
};

export class InMemoryLedgerEntryRepository
    implements LedgerEntryRepository {

    private readonly entries = new Map<string, LedgerEntry>();

    private readonly draftIds = new Map<string, string>();

    constructor(
        private readonly accountRepository: AccountRepository,
    ) {}

    async save(entry: LedgerEntry, draftId: string): Promise<void> {
        if (!draftId.trim()) {
            throw new Error('Draft ID is required.');
        }

        const existingEntryId = this.draftIds.get(draftId);

        if (existingEntryId) {
            const existingEntry = this.entries.get(existingEntryId);

            if (
                !existingEntry ||
                !this.hasSameTransaction(existingEntry, entry)
            ) {
                throw new Error(
                    'DRAFT_ID_REUSED_WITH_DIFFERENT_TRANSACTION',
                );
            }

            return;
        }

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
        return Array.from(this.entries.values())
            .filter((entry) => entry.accountId === accountId)
            .sort(this.compareEntries);
    }

    async findAll(): Promise<LedgerEntry[]> {
        return Array.from(this.entries.values())
            .sort(this.compareEntries);
    }

    async findByLedgerId(
        ledgerId: string,
    ): Promise<LedgerEntry[]> {
        return Array.from(this.entries.values())
            .filter((entry) => entry.ledgerId === ledgerId)
            .sort(this.compareEntries);
    }

    async findPageByLedgerId(
        ledgerId: string,
        options: FindPageOptions,
    ): Promise<LedgerEntry[]> {
        const {
            limit,
            offset,
            accountId,
            type,
            startDate,
            endDate,
            search,
        } = options;

        this.validatePagination(limit, offset);

        let filteredEntries = Array.from(this.entries.values())
            .filter((entry) => entry.ledgerId === ledgerId);

        // Filter by person.
        if (accountId) {
            filteredEntries = filteredEntries.filter(
                (entry) => entry.accountId === accountId,
            );
        }

        // Filter by transaction type.
        if (type) {
            filteredEntries = filteredEntries.filter(
                (entry) => entry.type === type,
            );
        }

        // Filter by date range.
        if (startDate !== undefined) {
            filteredEntries = filteredEntries.filter(
                (entry) => entry.occurredAt >= startDate,
            );
        }

        if (endDate !== undefined) {
            filteredEntries = filteredEntries.filter(
                (entry) => entry.occurredAt <= endDate,
            );
        }

        // Search person name and transaction note.
        if (search?.trim()) {
            const query = search.trim().toLocaleLowerCase();

            const accounts =
                await this.accountRepository.findByLedgerId(ledgerId);

            const accountNameById = new Map(
                accounts.map((account) => [
                    account.id,
                    account.name.toLocaleLowerCase(),
                ]),
            );

            filteredEntries = filteredEntries.filter((entry) => {
                const personName =
                    accountNameById.get(entry.accountId) ?? '';

                const note =
                    entry.note?.toLocaleLowerCase() ?? '';

                return (
                    personName.includes(query) ||
                    note.includes(query)
                );
            });
        }

        // Sort newest first with deterministic tie-breaking.
        filteredEntries.sort(this.compareEntries);

        // Apply pagination after filtering and sorting.
        return filteredEntries.slice(offset, offset + limit);
    }

    private readonly compareEntries = (
        a: LedgerEntry,
        b: LedgerEntry,
    ): number =>
        b.occurredAt - a.occurredAt ||
        b.createdAt - a.createdAt ||
        b.id.localeCompare(a.id);

    private validatePagination(
        limit: number,
        offset: number,
    ): void {
        if (
            !Number.isSafeInteger(limit) ||
            limit <= 0 ||
            !Number.isSafeInteger(offset) ||
            offset < 0
        ) {
            throw new Error('INVALID_PAGINATION');
        }
    }

    private hasSameTransaction(
        existing: LedgerEntry,
        incoming: LedgerEntry,
    ): boolean {
        return (
            existing.ledgerId === incoming.ledgerId &&
            existing.accountId === incoming.accountId &&
            existing.type === incoming.type &&
            existing.amountPaisa === incoming.amountPaisa &&
            existing.note === incoming.note &&
            existing.occurredAt === incoming.occurredAt &&
            existing.source === incoming.source
        );
    }
}
