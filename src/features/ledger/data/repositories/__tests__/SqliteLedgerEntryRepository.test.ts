import { migrateDatabase } from '../../../../../core/database/migrations';
import { SqliteLedgerEntryRepository } from '../SqliteLedgerEntryRepository';

import { createSqliteTestDatabase } from './helper/sqliteTestDatabase';

import type { LedgerEntry } from '../../../domain/entities/LedgerEntry';

const LEDGER_ID = 'ledger-001';
const ACCOUNT_ID = 'account-001';
const ORIGINAL_ID = 'original-001';
const FIXED_TIME = 1_700_000_000_000;

describe('SqliteLedgerEntryRepository - transaction correction', () => {
    let database: ReturnType<
        typeof createSqliteTestDatabase
    >;

    let repository: SqliteLedgerEntryRepository;

    let generatedId = 0;

    beforeEach(async () => {
        database = createSqliteTestDatabase();

        await migrateDatabase(database.database);

        generatedId = 0;

        repository = new SqliteLedgerEntryRepository({
            database: database.database,
            generateId: () => `generated-${++generatedId}`,
            getCurrentTime: () => FIXED_TIME,
        });

        await database.database.runAsync(
            `
                INSERT INTO accounts (
                    id,
                    ledger_id,
                    name,
                    normalized_name,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?)
            `,
            ACCOUNT_ID,
            LEDGER_ID,
            'Ram',
            'ram',
            FIXED_TIME,
        );
    });

    afterEach(() => {
        database.close();
    });

    function createOriginalEntry(): LedgerEntry {
        return {
            id: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            accountId: ACCOUNT_ID,
            type: 'LENT',
            amountPaisa: 100_000,
            note: 'Original loan',
            occurredAt: FIXED_TIME - 10_000,
            createdAt: FIXED_TIME - 10_000,
            source: 'MANUAL',
            reversalOfEntryId: null,
            reversalReason: null,
            replacementForEntryId: null,
        };
    }

    it('persists reversal and replacement atomically', async () => {
        const original = createOriginalEntry();

        await repository.save(original, 'original-draft');

        const result = await repository.correctTransaction({
            mode: 'REVERSE_AND_REPLACE',
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'Incorrect amount',
            draftId: 'correction-draft-001',
            replacement: {
                type: 'LENT',
                amountPaisa: 120_000,
                note: 'Corrected loan',
                occurredAt: FIXED_TIME,
                source: 'MANUAL',
            },
        });

        expect(result.reversal.reversalOfEntryId)
            .toBe(ORIGINAL_ID);

        expect(result.replacement).not.toBeNull();

        expect(result.replacement?.replacementForEntryId)
            .toBe(ORIGINAL_ID);

        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(3);

        const persistedOriginal = entries.find(
            entry => entry.id === ORIGINAL_ID,
        );

        expect(persistedOriginal).toEqual(original);

        const reversal = entries.find(
            entry => entry.reversalOfEntryId === ORIGINAL_ID,
        );

        const replacement = entries.find(
            entry => entry.replacementForEntryId === ORIGINAL_ID,
        );

        expect(reversal).toBeDefined();
        expect(replacement).toBeDefined();

        expect(replacement?.amountPaisa).toBe(120_000);

        const outboxRows = await database.database.getAllAsync<{
            entity_id: string;
            operation: string;
            status: string;
        }>(
            `
                SELECT entity_id, operation, status
                FROM export_outbox
                WHERE entity_id IN (?, ?)
            `,
            result.reversal.id,
            result.replacement!.id,
        );

        expect(outboxRows).toHaveLength(2);

        expect(outboxRows).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    entity_id: result.reversal.id,
                    operation: 'UPSERT',
                    status: 'PENDING',
                }),
                expect.objectContaining({
                    entity_id: result.replacement!.id,
                    operation: 'UPSERT',
                    status: 'PENDING',
                }),
            ]),
        );
    });


    it('does not create duplicate entries when the same correction is retried', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        const input = {
            mode: 'REVERSE_AND_REPLACE' as const,
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'Incorrect amount',
            draftId: 'correction-draft-001',
            replacement: {
                type: 'LENT' as const,
                amountPaisa: 120_000,
                note: 'Corrected loan',
                occurredAt: FIXED_TIME,
                source: 'MANUAL' as const,
            },
        };

        const firstResult =
            await repository.correctTransaction(input);

        const retryResult =
            await repository.correctTransaction(input);

        expect(retryResult).toEqual(firstResult);

        const entries =
            await repository.findByLedgerId(LEDGER_ID);

        // Original + reversal + replacement
        expect(entries).toHaveLength(3);

        const outboxRows = await database.database.getAllAsync<{
            entity_id: string;
        }>(
            `SELECT entity_id FROM export_outbox`,
        );

        // Original + reversal + replacement
        expect(outboxRows).toHaveLength(3);
    });

    it('rolls back the entire correction if replacement insertion fails', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        // Simulate a database failure specifically when
        // inserting a replacement transaction.
        await database.database.execAsync(`
        CREATE TRIGGER fail_replacement_insert
        BEFORE INSERT ON ledger_entries
        WHEN NEW.replacement_for_entry_id IS NOT NULL
        BEGIN
            SELECT RAISE(ABORT, 'SIMULATED_REPLACEMENT_FAILURE');
        END;
    `);

        await expect(
            repository.correctTransaction({
                mode: 'REVERSE_AND_REPLACE',
                originalEntryId: ORIGINAL_ID,
                ledgerId: LEDGER_ID,
                reason: 'Incorrect amount',
                draftId: 'correction-draft-rollback',
                replacement: {
                    type: 'LENT',
                    amountPaisa: 120_000,
                    note: 'Corrected loan',
                    occurredAt: FIXED_TIME,
                    source: 'MANUAL',
                },
            }),
        ).rejects.toThrow('SIMULATED_REPLACEMENT_FAILURE');

        // Only the original transaction should remain.
        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(1);
        expect(entries[0].id).toBe(ORIGINAL_ID);

        // The original outbox record remains.
        // The reversal's outbox record must have rolled back too.
        const outboxRows = await database.database.getAllAsync<{
            entity_id: string;
        }>(
            'SELECT entity_id FROM export_outbox',
        );

        expect(outboxRows).toHaveLength(1);
        expect(outboxRows[0].entity_id).toBe(ORIGINAL_ID);
    });

    it('persists a reverse-only correction without creating a replacement', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        const result = await repository.correctTransaction({
            mode: 'REVERSE_ONLY',
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'Incorrect transaction',
            draftId: 'reverse-only-draft-001',
        });

        expect(result.reversal.reversalOfEntryId).toBe(ORIGINAL_ID);
        expect(result.replacement).toBeNull();

        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(2);

        const reversal = entries.find(
            entry => entry.reversalOfEntryId === ORIGINAL_ID,
        );

        expect(reversal).toBeDefined();

        expect(
            entries.filter(entry => entry.replacementForEntryId !== null),
        ).toHaveLength(0);

        const outboxRows = await database.database.getAllAsync<{
            entity_id: string;
        }>('SELECT entity_id FROM export_outbox');

        expect(outboxRows).toHaveLength(2);
    });

    it('rejects reusing a correction draft with different replacement data', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        const input = {
            mode: 'REVERSE_AND_REPLACE' as const,
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'Incorrect amount',
            draftId: 'correction-draft-conflict',
            replacement: {
                type: 'LENT' as const,
                amountPaisa: 120_000,
                note: 'Corrected loan',
                occurredAt: FIXED_TIME,
                source: 'MANUAL' as const,
            },
        };

        await repository.correctTransaction(input);

        const conflictingInput = {
            ...input,
            replacement: {
                ...input.replacement,
                amountPaisa: 150_000,
            },
        };

        await expect(
            repository.correctTransaction(conflictingInput),
        ).rejects.toThrow('CORRECTION_DRAFT_ID_REUSED');

        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(3);

        const replacement = entries.find(
            entry => entry.replacementForEntryId === ORIGINAL_ID,
        );

        expect(replacement?.amountPaisa).toBe(120_000);
    });

    it('rejects correcting an already-reversed transaction', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        await repository.correctTransaction({
            mode: 'REVERSE_ONLY',
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'First correction',
            draftId: 'first-correction',
        });

        await expect(
            repository.correctTransaction({
                mode: 'REVERSE_ONLY',
                originalEntryId: ORIGINAL_ID,
                ledgerId: LEDGER_ID,
                reason: 'Second correction',
                draftId: 'second-correction',
            }),
        ).rejects.toThrow('TRANSACTION_ALREADY_REVERSED');

        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(2);
    });

    it('rejects correcting an original that already has a replacement', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        await repository.correctTransaction({
            mode: 'REVERSE_AND_REPLACE',
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'First correction',
            draftId: 'first-correction',
            replacement: {
                type: 'LENT',
                amountPaisa: 120_000,
                note: 'Corrected loan',
                occurredAt: FIXED_TIME,
                source: 'MANUAL',
            },
        });

        await expect(
            repository.correctTransaction({
                mode: 'REVERSE_AND_REPLACE',
                originalEntryId: ORIGINAL_ID,
                ledgerId: LEDGER_ID,
                reason: 'Second correction',
                draftId: 'second-correction',
                replacement: {
                    type: 'LENT',
                    amountPaisa: 150_000,
                    note: 'Another correction',
                    occurredAt: FIXED_TIME,
                    source: 'MANUAL',
                },
            }),
        ).rejects.toThrow('TRANSACTION_ALREADY_REVERSED');

        const entries = await repository.findByLedgerId(LEDGER_ID);

        expect(entries).toHaveLength(3);
    });

it('enforces unique reversal and replacement relationships at database level', async () => {
    await repository.save(
        createOriginalEntry(),
        'original-draft',
    );

    const first = await repository.correctTransaction({
        mode: 'REVERSE_AND_REPLACE',
        originalEntryId: ORIGINAL_ID,
        ledgerId: LEDGER_ID,
        reason: 'First correction',
        draftId: 'first-correction',
        replacement: {
            type: 'LENT',
            amountPaisa: 120_000,
            note: 'Corrected loan',
            occurredAt: FIXED_TIME,
            source: 'MANUAL',
        },
    });

    await expect(
        database.database.runAsync(
            `
                INSERT INTO ledger_entries (
                    id, draft_id, ledger_id, account_id,
                    type, amount_paisa, note, occurred_at,
                    created_at, source, revision, updated_at,
                    reversal_of_entry_id, reversal_reason,
                    replacement_for_entry_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            'duplicate-reversal',
            'duplicate-reversal-draft',
            LEDGER_ID,
            ACCOUNT_ID,
            'LENT',
            100_000,
            null,
            FIXED_TIME,
            FIXED_TIME,
            'MANUAL',
            1,
            FIXED_TIME,
            ORIGINAL_ID,
            'Duplicate reversal',
            null,
        ),
    ).rejects.toThrow();

    await expect(
        database.database.runAsync(
            `
                INSERT INTO ledger_entries (
                    id, draft_id, ledger_id, account_id,
                    type, amount_paisa, note, occurred_at,
                    created_at, source, revision, updated_at,
                    reversal_of_entry_id, reversal_reason,
                    replacement_for_entry_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            'duplicate-replacement',
            'duplicate-replacement-draft',
            LEDGER_ID,
            ACCOUNT_ID,
            'LENT',
            150_000,
            null,
            FIXED_TIME,
            FIXED_TIME,
            'MANUAL',
            1,
            FIXED_TIME,
            null,
            null,
            ORIGINAL_ID,
        ),
    ).rejects.toThrow();

    expect(first.reversal.reversalOfEntryId).toBe(ORIGINAL_ID);
});

});


