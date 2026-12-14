
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';
import type {
    TransactionCorrectionInput,
    TransactionCorrectionResult,
} from '../../domain/types/TransactionCorrection';


type FindPageOptions = {
    limit: number;
    offset: number;
    accountId?: string;
    type?: LedgerEntry['type'];
    startDate?: number;
    endDate?: number;
    search?: string;
};

type Dependencies = {
    generateId: () => string;
    getCurrentTime: () => number;
};

export class InMemoryLedgerEntryRepository
    implements LedgerEntryRepository {

    private readonly entries = new Map<string, LedgerEntry>();
    private readonly draftIds = new Map<string, string>();

    constructor(
        private readonly accountRepository: AccountRepository,
        private readonly dependencies: Dependencies = {
            generateId: () => `memory-${Date.now()}-${Math.random()}`,
            getCurrentTime: () => Date.now(),
        },
    ) { }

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
    async findById(
        entryId: string,
    ): Promise<LedgerEntry | null> {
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
            .filter((entry) => {
                if (entry.ledgerId !== ledgerId) {
                    return false;
                }

                // Reversal entries are audit records, not ordinary transactions.
                if (entry.reversalOfEntryId !== null) {
                    return false;
                }

                // Hide an original when a replacement exists.
                // The latest replacement remains visible.
                const hasReplacement = Array.from(this.entries.values()).some(
                    (candidate) =>
                        candidate.replacementForEntryId === entry.id,
                );

                return !hasReplacement;
            });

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

    async findCorrectionHistory(
        entryId: string,
    ): Promise<LedgerEntry[]> {
        const allEntries = Array.from(this.entries.values());

        if (!this.entries.has(entryId)) {
            return [];
        }

        const relatedIds = new Set<string>([entryId]);

        let changed = true;

        while (changed) {
            changed = false;

            for (const entry of allEntries) {
                const isAlreadyRelated = relatedIds.has(entry.id);

                const referencesRelatedEntry =
                    (entry.reversalOfEntryId !== null &&
                        relatedIds.has(entry.reversalOfEntryId)) ||
                    (entry.replacementForEntryId !== null &&
                        relatedIds.has(entry.replacementForEntryId));

                const referencesParent =
                    (entry.reversalOfEntryId !== null &&
                        relatedIds.has(entry.reversalOfEntryId)) ||
                    (entry.replacementForEntryId !== null &&
                        relatedIds.has(entry.replacementForEntryId));

                if (referencesRelatedEntry && !isAlreadyRelated) {
                    relatedIds.add(entry.id);
                    changed = true;
                }

                if (isAlreadyRelated) {
                    if (entry.reversalOfEntryId !== null) {
                        if (!relatedIds.has(entry.reversalOfEntryId)) {
                            relatedIds.add(entry.reversalOfEntryId);
                            changed = true;
                        }
                    }

                    if (entry.replacementForEntryId !== null) {
                        if (!relatedIds.has(entry.replacementForEntryId)) {
                            relatedIds.add(entry.replacementForEntryId);
                            changed = true;
                        }
                    }
                }
            }
        }

        return allEntries
            .filter((entry) => relatedIds.has(entry.id))
            .sort(this.compareEntries);
    }
    async correctTransaction(
        input: TransactionCorrectionInput,
    ): Promise<TransactionCorrectionResult> {
        const { generateId, getCurrentTime } = this.dependencies;

        const draftId = input.draftId.trim();
        const reason = input.reason.trim();

        if (!draftId) {
            throw new Error('CORRECTION_DRAFT_ID_REQUIRED');
        }

        if (!reason) {
            throw new Error('CORRECTION_REASON_REQUIRED');
        }

        if (
            input.mode === 'REVERSE_AND_REPLACE' &&
            (
                !Number.isSafeInteger(input.replacement.amountPaisa) ||
                input.replacement.amountPaisa <= 0
            )
        ) {
            throw new Error('INVALID_REPLACEMENT_AMOUNT');
        }

        const reversalDraftId = `${draftId}:reversal`;
        const replacementDraftId = `${draftId}:replacement`;

        // 1. Handle retries.
        const existingReversalId =
            this.draftIds.get(reversalDraftId);

        if (existingReversalId) {
            const existingReversal =
                this.entries.get(existingReversalId);

            if (
                !existingReversal ||
                existingReversal.reversalOfEntryId !== input.originalEntryId ||
                existingReversal.reversalReason !== reason ||
                existingReversal.ledgerId !== input.ledgerId
            ) {
                throw new Error('CORRECTION_DRAFT_ID_REUSED');
            }

            const existingReplacementId =
                this.draftIds.get(replacementDraftId);

            const existingReplacement = existingReplacementId
                ? this.entries.get(existingReplacementId) ?? null
                : null;

            if (
                input.mode === 'REVERSE_ONLY' &&
                existingReplacement
            ) {
                throw new Error('CORRECTION_DRAFT_ID_REUSED');
            }

            if (input.mode === 'REVERSE_AND_REPLACE') {
                const requested = input.replacement;

                if (
                    !existingReplacement ||
                    existingReplacement.replacementForEntryId !==
                    input.originalEntryId ||
                    existingReplacement.ledgerId !== input.ledgerId ||
                    existingReplacement.accountId !==
                    existingReversal.accountId ||
                    existingReplacement.type !== requested.type ||
                    existingReplacement.amountPaisa !==
                    requested.amountPaisa ||
                    existingReplacement.note !== requested.note ||
                    existingReplacement.occurredAt !==
                    requested.occurredAt ||
                    existingReplacement.source !== requested.source
                ) {
                    throw new Error('CORRECTION_DRAFT_ID_REUSED');
                }
            }

            return {
                reversal: existingReversal,
                replacement: existingReplacement,
            };
        }

        // Prevent a partially occupied correction draft.
        if (this.draftIds.has(replacementDraftId)) {
            throw new Error('CORRECTION_DRAFT_ID_REUSED');
        }

        // 2. Find and validate the original transaction.
        const original = this.entries.get(input.originalEntryId);

        if (!original || original.ledgerId !== input.ledgerId) {
            throw new Error('ORIGINAL_TRANSACTION_NOT_FOUND');
        }

        if (original.reversalOfEntryId !== null) {
            throw new Error('CANNOT_REVERSE_A_REVERSAL');
        }

        // 3. Check whether the original has already been reversed.
        const alreadyReversed = Array.from(this.entries.values()).some(
            (entry) => entry.reversalOfEntryId === original.id,
        );

        if (alreadyReversed) {
            throw new Error('TRANSACTION_ALREADY_REVERSED');
        }

        // 4. Check whether the original already has a replacement.
        const alreadyReplaced = Array.from(this.entries.values()).some(
            (entry) => entry.replacementForEntryId === original.id,
        );

        if (alreadyReplaced) {
            throw new Error('TRANSACTION_ALREADY_REPLACED');
        }

        const now = getCurrentTime();

        // 5. Build reversal.
        const reversal: LedgerEntry = {
            id: generateId(),
            ledgerId: original.ledgerId,
            accountId: original.accountId,
            ...(original.moneyAccountId !== undefined
                ? { moneyAccountId: original.moneyAccountId }
                : {}),
            type: original.type,
            amountPaisa: original.amountPaisa,
            note: null,
            occurredAt: now,
            createdAt: now,
            source: 'MANUAL',
            reversalOfEntryId: original.id,
            reversalReason: reason,
            replacementForEntryId: null,
        };

        // 6. Build optional replacement.
        const replacement: LedgerEntry | null =
            input.mode === 'REVERSE_AND_REPLACE'
                ? {
                    id: generateId(),
                    ledgerId: original.ledgerId,
                    accountId: original.accountId,
                    ...(original.moneyAccountId !== undefined
                        ? { moneyAccountId: original.moneyAccountId }
                        : {}),
                    type: input.replacement.type,
                    amountPaisa: input.replacement.amountPaisa,
                    note: input.replacement.note,
                    occurredAt: input.replacement.occurredAt,
                    createdAt: now,
                    source: input.replacement.source,
                    reversalOfEntryId: null,
                    reversalReason: null,
                    replacementForEntryId: original.id,
                }
                : null;

        // 7. Validate generated IDs before changing either Map.
        if (
            this.entries.has(reversal.id) ||
            (replacement && (
                replacement.id === reversal.id ||
                this.entries.has(replacement.id)
            ))
        ) {
            throw new Error('GENERATED_TRANSACTION_ID_ALREADY_EXISTS');
        }

        // 8. Commit to in-memory storage.
        // All validation happens before these mutations.
        this.entries.set(reversal.id, reversal);
        this.draftIds.set(reversalDraftId, reversal.id);

        if (replacement) {
            this.entries.set(replacement.id, replacement);
            this.draftIds.set(replacementDraftId, replacement.id);
        }

        return {
            reversal,
            replacement,
        };
    }

    async findReversedEntryIds(entryIds: string[]): Promise<string[]> {
        const requestedIds = new Set(entryIds);

        return Array.from(this.entries.values())
            .filter(
                (entry) =>
                    entry.reversalOfEntryId !== null &&
                    requestedIds.has(entry.reversalOfEntryId),
            )
            .map((entry) => entry.reversalOfEntryId as string);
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
            (existing.moneyAccountId ?? null) ===
            (incoming.moneyAccountId ?? null) &&
            existing.type === incoming.type &&
            existing.amountPaisa === incoming.amountPaisa &&
            existing.note === incoming.note &&
            existing.occurredAt === incoming.occurredAt &&
            existing.source === incoming.source &&
            existing.reversalOfEntryId === incoming.reversalOfEntryId &&
            existing.reversalReason === incoming.reversalReason &&
            existing.replacementForEntryId ===
            incoming.replacementForEntryId
        );
    }
}
