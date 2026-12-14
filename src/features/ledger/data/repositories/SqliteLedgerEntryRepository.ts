
import type { SQLiteDatabase } from 'expo-sqlite';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';
import type {
    TransactionCorrectionInput,
    TransactionCorrectionResult,
} from '../../domain/types/TransactionCorrection';
type LedgerEntryRow = {
    id: string;
    ledger_id: string;
    account_id: string;
    money_account_id: string | null;
    type: LedgerEntry['type'];
    amount_paisa: number;
    note: string | null;
    occurred_at: number;
    created_at: number;
    source: LedgerEntry['source'];
    reversal_of_entry_id: string | null;
    reversal_reason: string | null;
    replacement_for_entry_id: string | null;
};

type Dependencies = {
    database: SQLiteDatabase;
    generateId: () => string;
    getCurrentTime: () => number;
};

function mapRow(row: LedgerEntryRow): LedgerEntry {
    return {
        id: row.id,
        ledgerId: row.ledger_id,
        accountId: row.account_id,
        ...(row.money_account_id !== null
            ? { moneyAccountId: row.money_account_id }
            : {}),
        type: row.type,
        amountPaisa: row.amount_paisa,
        note: row.note,
        occurredAt: row.occurred_at,
        createdAt: row.created_at,
        source: row.source,
        reversalOfEntryId: row.reversal_of_entry_id,
        reversalReason: row.reversal_reason,
        replacementForEntryId: row.replacement_for_entry_id,
    };
}

function hasSameTransaction(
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
        existing.replacementForEntryId === incoming.replacementForEntryId
    );
}

const LEDGER_ENTRY_SELECT = `
    SELECT
        id,
        ledger_id,
        account_id,
        money_account_id,
        type,
        amount_paisa,
        note,
        occurred_at,
        created_at,
        source,
        reversal_of_entry_id,
        reversal_reason,
        replacement_for_entry_id
    FROM ledger_entries
`;

export class SqliteLedgerEntryRepository
    implements LedgerEntryRepository {
    constructor(private readonly dependencies: Dependencies) { }

    async save(entry: LedgerEntry, draftId: string): Promise<void> {
        const { database, generateId, getCurrentTime } = this.dependencies;

        if (!draftId.trim()) {
            throw new Error('Draft ID is required.');
        }

        if (
            !Number.isSafeInteger(entry.amountPaisa) ||
            entry.amountPaisa <= 0
        ) {
            throw new Error(
                'Transaction amount must be a positive integer.',
            );
        }

        await database.withExclusiveTransactionAsync(async (transaction) => {
            const existingRow =
                await transaction.getFirstAsync<LedgerEntryRow>(
                    `
                        ${LEDGER_ENTRY_SELECT}
                        WHERE draft_id = ?
                    `,
                    draftId,
                );

            if (existingRow) {
                const existing = mapRow(existingRow);

                if (!hasSameTransaction(existing, entry)) {
                    throw new Error(
                        'DRAFT_ID_REUSED_WITH_DIFFERENT_TRANSACTION',
                    );
                }

                return;
            }

            const now = getCurrentTime();

            await transaction.runAsync(
                `
        INSERT INTO ledger_entries (
            id,
            draft_id,
            ledger_id,
            account_id,
            money_account_id,
            type,
            amount_paisa,
            note,
            occurred_at,
            created_at,
            source,
            revision,
            updated_at,
            reversal_of_entry_id,
            reversal_reason,
            replacement_for_entry_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
                entry.id,
                draftId,
                entry.ledgerId,
                entry.accountId,
                entry.moneyAccountId ?? null,
                entry.type,
                entry.amountPaisa,
                entry.note,
                entry.occurredAt,
                entry.createdAt,
                entry.source,
                1,
                now,
                entry.reversalOfEntryId,
                entry.reversalReason,
                entry.replacementForEntryId,
            );

            await transaction.runAsync(
                `
                    INSERT INTO export_outbox (
                        id,
                        entity_id,
                        operation,
                        status,
                        attempts,
                        created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                `,
                generateId(),
                entry.id,
                'UPSERT',
                'PENDING',
                0,
                now,
            );
        });
    }

    async findByDraftId(
        draftId: string,
    ): Promise<LedgerEntry | null> {
        const row =
            await this.dependencies.database.getFirstAsync<LedgerEntryRow>(
                `
                    ${LEDGER_ENTRY_SELECT}
                    WHERE draft_id = ?
                `,
                draftId,
            );

        return row ? mapRow(row) : null;
    }

    async findByAccountId(
        accountId: string,
    ): Promise<LedgerEntry[]> {
        const rows =
            await this.dependencies.database.getAllAsync<LedgerEntryRow>(
                `
                    ${LEDGER_ENTRY_SELECT}
                    WHERE account_id = ?
                    ORDER BY
                        occurred_at DESC,
                        created_at DESC,
                        id DESC
                `,
                accountId,
            );

        return rows.map(mapRow);
    }

    async findByLedgerId(
        ledgerId: string,
    ): Promise<LedgerEntry[]> {
        const rows =
            await this.dependencies.database.getAllAsync<LedgerEntryRow>(
                `
                    ${LEDGER_ENTRY_SELECT}
                    WHERE ledger_id = ?
                    ORDER BY
                        occurred_at DESC,
                        created_at DESC,
                        id DESC
                `,
                ledgerId,
            );

        return rows.map(mapRow);
    }

    async findPageByLedgerId(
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

        if (
            !Number.isSafeInteger(limit) ||
            limit <= 0 ||
            !Number.isSafeInteger(offset) ||
            offset < 0
        ) {
            throw new Error('INVALID_PAGINATION');
        }

        const conditions: string[] = ['ledger_id = ?'];
        const parameters: (string | number)[] = [ledgerId];

        if (accountId) {
            conditions.push('account_id = ?');
            parameters.push(accountId);
        }

        if (type) {
            conditions.push('type = ?');
            parameters.push(type);
        }

        if (startDate !== undefined) {
            conditions.push('occurred_at >= ?');
            parameters.push(startDate);
        }

        if (endDate !== undefined) {
            conditions.push('occurred_at <= ?');
            parameters.push(endDate);
        }

        if (search?.trim()) {
            conditions.push(`
                EXISTS (
                    SELECT 1
                    FROM accounts a
                    WHERE a.id = ledger_entries.account_id
                      AND a.ledger_id = ledger_entries.ledger_id
                      AND (
                          LOWER(a.name) LIKE LOWER(?)
                          OR LOWER(
                              COALESCE(ledger_entries.note, '')
                          ) LIKE LOWER(?)
                      )
                )
            `);

            const searchPattern = `%${search.trim()}%`;

            parameters.push(searchPattern, searchPattern);
        }

        const rows =
            await this.dependencies.database.getAllAsync<LedgerEntryRow>(
                `
        ${LEDGER_ENTRY_SELECT}
        WHERE ${conditions.join(' AND ')}
          AND reversal_of_entry_id IS NULL
          AND NOT EXISTS (
              SELECT 1
              FROM ledger_entries AS replacement
              WHERE replacement.replacement_for_entry_id = ledger_entries.id
                AND replacement.deleted_at IS NULL
          )
        ORDER BY
            occurred_at DESC,
            created_at DESC,
            id DESC
        LIMIT ? OFFSET ?
        `,
                ...parameters,
                limit,
                offset,
            );

        return rows.map(mapRow);
    }
    async findCorrectionHistory(
        entryId: string,
    ): Promise<LedgerEntry[]> {
        const rows =
            await this.dependencies.database.getAllAsync<LedgerEntryRow>(
                `
            WITH RECURSIVE related(id) AS (
                SELECT ?

                UNION

                SELECT entry.id
                FROM ledger_entries AS entry
                INNER JOIN related AS current
                    ON entry.replacement_for_entry_id = current.id
                    OR entry.reversal_of_entry_id = current.id

                UNION

                SELECT entry.replacement_for_entry_id
                FROM ledger_entries AS entry
                INNER JOIN related AS current
                    ON entry.id = current.id
                WHERE entry.replacement_for_entry_id IS NOT NULL

                UNION

                SELECT entry.reversal_of_entry_id
                FROM ledger_entries AS entry
                INNER JOIN related AS current
                    ON entry.id = current.id
                WHERE entry.reversal_of_entry_id IS NOT NULL
            )
            ${LEDGER_ENTRY_SELECT}
            WHERE id IN (SELECT id FROM related)
              AND deleted_at IS NULL
            ORDER BY created_at ASC, id ASC
            `,
                entryId,
            );

        return rows.map(mapRow);
    }

    async correctTransaction(
        input: TransactionCorrectionInput,
    ): Promise<TransactionCorrectionResult> {
        const { database, generateId, getCurrentTime } = this.dependencies;

        const draftId = input.draftId.trim();
        const reason = input.reason.trim();

        // 1. Validate input.
        if (!draftId) {
            throw new Error('CORRECTION_DRAFT_ID_REQUIRED');
        }

        if (!reason) {
            throw new Error('CORRECTION_REASON_REQUIRED');
        }

        if (input.mode === 'REVERSE_AND_REPLACE') {
            if (
                !Number.isSafeInteger(input.replacement.amountPaisa) ||
                input.replacement.amountPaisa <= 0
            ) {
                throw new Error('INVALID_REPLACEMENT_AMOUNT');
            }
        }

        let correctionResult: TransactionCorrectionResult | null = null;

        await database.withExclusiveTransactionAsync(
            async (transaction) => {
                const reversalDraftId = `${draftId}:reversal`;
                const replacementDraftId = `${draftId}:replacement`;

                // 2. Check whether this correction was already committed.
                // This makes retries safe after an interrupted UI request.
                const existingReversalRow =
                    await transaction.getFirstAsync<LedgerEntryRow>(
                        `
                        ${LEDGER_ENTRY_SELECT}
                        WHERE draft_id = ?
                    `,
                        reversalDraftId,
                    );

                if (existingReversalRow) {
                    const reversal = mapRow(existingReversalRow);

                    // 3. Fetch the original transaction.
                    // We need it to verify the persisted reversal.
                    const originalRow =
                        await transaction.getFirstAsync<LedgerEntryRow>(
                            `
                            ${LEDGER_ENTRY_SELECT}
                            WHERE id = ?
                              AND ledger_id = ?
                              AND deleted_at IS NULL
                        `,
                            input.originalEntryId,
                            input.ledgerId,
                        );

                    if (!originalRow) {
                        throw new Error('ORIGINAL_TRANSACTION_NOT_FOUND');
                    }

                    const original = mapRow(originalRow);

                    // 4. Verify that the persisted reversal matches
                    // the original transaction and requested correction.
                    const isSameCorrection =
                        original.reversalOfEntryId === null &&
                        reversal.reversalOfEntryId === original.id &&
                        reversal.reversalReason === reason &&
                        reversal.ledgerId === original.ledgerId &&
                        reversal.accountId === original.accountId &&
                        (reversal.moneyAccountId ?? null) ===
                        (original.moneyAccountId ?? null) &&
                        reversal.type === original.type &&
                        reversal.amountPaisa === original.amountPaisa &&
                        reversal.replacementForEntryId === null;

                    if (!isSameCorrection) {
                        throw new Error('CORRECTION_DRAFT_ID_REUSED');
                    }

                    // 5. Fetch the existing replacement, if any.
                    const existingReplacementRow =
                        await transaction.getFirstAsync<LedgerEntryRow>(
                            `
                            ${LEDGER_ENTRY_SELECT}
                            WHERE draft_id = ?
                        `,
                            replacementDraftId,
                        );

                    const replacement = existingReplacementRow
                        ? mapRow(existingReplacementRow)
                        : null;

                    // 6. Validate according to the requested correction mode.
                    if (input.mode === 'REVERSE_ONLY') {
                        if (replacement !== null) {
                            throw new Error('CORRECTION_DRAFT_ID_REUSED');
                        }
                    }

                    if (input.mode === 'REVERSE_AND_REPLACE') {
                        const requested = input.replacement;

                        const isSameReplacement =
                            replacement !== null &&
                            replacement.replacementForEntryId === original.id &&
                            replacement.reversalOfEntryId === null &&
                            replacement.reversalReason === null &&
                            replacement.ledgerId === original.ledgerId &&
                            replacement.accountId === original.accountId &&
                            (replacement.moneyAccountId ?? null) ===
                            (original.moneyAccountId ?? null) &&
                            replacement.type === requested.type &&
                            replacement.amountPaisa === requested.amountPaisa &&
                            replacement.note === requested.note &&
                            replacement.occurredAt === requested.occurredAt &&
                            replacement.source === requested.source;

                        if (!isSameReplacement) {
                            throw new Error('CORRECTION_DRAFT_ID_REUSED');
                        }
                    }

                    // Existing correction is valid. Return it instead
                    // of creating duplicate entries or outbox records.
                    correctionResult = {
                        reversal,
                        replacement,
                    };

                    return;
                }

                // 7. Fetch the original transaction for a new correction.
                const originalRow =
                    await transaction.getFirstAsync<LedgerEntryRow>(
                        `
                        ${LEDGER_ENTRY_SELECT}
                        WHERE id = ?
                          AND ledger_id = ?
                          AND deleted_at IS NULL
                    `,
                        input.originalEntryId,
                        input.ledgerId,
                    );

                if (!originalRow) {
                    throw new Error('ORIGINAL_TRANSACTION_NOT_FOUND');
                }

                const original = mapRow(originalRow);

                // A reversal entry cannot itself be reversed.
                if (original.reversalOfEntryId !== null) {
                    throw new Error('CANNOT_REVERSE_A_REVERSAL');
                }

                // 8. Reject an original that already has a reversal.
                const existingReversal =
                    await transaction.getFirstAsync<{ id: string }>(
                        `
                        SELECT id
                        FROM ledger_entries
                        WHERE reversal_of_entry_id = ?
                    `,
                        original.id,
                    );

                if (existingReversal) {
                    throw new Error('TRANSACTION_ALREADY_REVERSED');
                }

                // 9. Reject an entry that already has a replacement.
                // The latest replacement can still be corrected because
                // its own ID is different from the preceding entry's ID.
                const existingReplacement =
                    await transaction.getFirstAsync<{ id: string }>(
                        `
                        SELECT id
                        FROM ledger_entries
                        WHERE replacement_for_entry_id = ?
                    `,
                        original.id,
                    );

                if (existingReplacement) {
                    throw new Error('TRANSACTION_ALREADY_REPLACED');
                }

                const now = getCurrentTime();

                // 10. Create the reversal.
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

                // 11. Create the optional replacement.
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

                // 12. Persist entries and outbox records atomically.
                const persistEntry = async (
                    entry: LedgerEntry,
                    entryDraftId: string,
                ): Promise<void> => {
                    await transaction.runAsync(
                        `
                        INSERT INTO ledger_entries (
                            id,
                            draft_id,
                            ledger_id,
                            account_id,
                            money_account_id,
                            type,
                            amount_paisa,
                            note,
                            occurred_at,
                            created_at,
                            source,
                            revision,
                            updated_at,
                            reversal_of_entry_id,
                            reversal_reason,
                            replacement_for_entry_id
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `,
                        entry.id,
                        entryDraftId,
                        entry.ledgerId,
                        entry.accountId,
                        entry.moneyAccountId ?? null,
                        entry.type,
                        entry.amountPaisa,
                        entry.note,
                        entry.occurredAt,
                        entry.createdAt,
                        entry.source,
                        1,
                        now,
                        entry.reversalOfEntryId,
                        entry.reversalReason,
                        entry.replacementForEntryId,
                    );

                    await transaction.runAsync(
                        `
                        INSERT INTO export_outbox (
                            id,
                            entity_id,
                            operation,
                            status,
                            attempts,
                            created_at
                        )
                        VALUES (?, ?, ?, ?, ?, ?)
                    `,
                        generateId(),
                        entry.id,
                        'UPSERT',
                        'PENDING',
                        0,
                        now,
                    );
                };

                await persistEntry(reversal, reversalDraftId);

                if (replacement !== null) {
                    await persistEntry(
                        replacement,
                        replacementDraftId,
                    );
                }

                correctionResult = {
                    reversal,
                    replacement,
                };
            },
        );

        if (correctionResult === null) {
            throw new Error('TRANSACTION_CORRECTION_RESULT_MISSING');
        }

        return correctionResult;
    }
    async findById(
        entryId: string,
    ): Promise<LedgerEntry | null> {
        const row =
            await this.dependencies.database.getFirstAsync<LedgerEntryRow>(
                `
                ${LEDGER_ENTRY_SELECT}
                WHERE id = ?
            `,
                entryId,
            );

        return row ? mapRow(row) : null;
    }
    async findReversedEntryIds(entryIds: string[]): Promise<string[]> {
        if (entryIds.length === 0) {
            return [];
        }

        const placeholders = entryIds.map(() => '?').join(', ');

        const rows = await this.dependencies.database.getAllAsync<{
            id: string;
        }>(
            `
            SELECT DISTINCT reversal_of_entry_id AS id
            FROM ledger_entries
            WHERE reversal_of_entry_id IN (${placeholders})
        `,
            ...entryIds,
        );

        return rows.map((row) => row.id);
    }

}
