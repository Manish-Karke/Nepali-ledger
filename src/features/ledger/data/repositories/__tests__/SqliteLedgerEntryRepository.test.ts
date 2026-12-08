import {
    mkdtempSync,
    rmSync,
} from 'node:fs';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrateDatabase } from '../../../../../core/database/migrations';
import { SqliteLedgerEntryRepository } from '../SqliteLedgerEntryRepository';

import { createSqliteTestDatabase } from '../test-utils/sqliteTestDatabase';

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

    it('preserves correction history after closing and reopening the database', async () => {
        const temporaryDirectory = mkdtempSync(
            join(tmpdir(), 'nepali-ledger-'),
        );

        const databasePath = join(temporaryDirectory, 'test.db');

        let firstDatabase:
            | ReturnType<typeof createSqliteTestDatabase>
            | undefined;

        let reopenedDatabase:
            | ReturnType<typeof createSqliteTestDatabase>
            | undefined;

        try {
            // 1. Open the first database connection.
            firstDatabase = createSqliteTestDatabase(databasePath);

            await migrateDatabase(firstDatabase.database);

            const firstRepository = new SqliteLedgerEntryRepository({
                database: firstDatabase.database,
                generateId: () => `first-${++generatedId}`,
                getCurrentTime: () => FIXED_TIME,
            });

            // 2. Create the account.
            await firstDatabase.database.runAsync(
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

            // 3. Save the original transaction.
            const original = createOriginalEntry();

            await firstRepository.save(original, 'original-draft');

            // 4. Correct the original transaction.
            const correction = await firstRepository.correctTransaction({
                mode: 'REVERSE_AND_REPLACE',
                originalEntryId: ORIGINAL_ID,
                ledgerId: LEDGER_ID,
                reason: 'Incorrect amount',
                draftId: 'persistent-correction',
                replacement: {
                    type: 'LENT',
                    amountPaisa: 120_000,
                    note: 'Corrected loan',
                    occurredAt: FIXED_TIME,
                    source: 'MANUAL',
                },
            });

            expect(correction.replacement).not.toBeNull();

            // 5. Close the first connection.
            firstDatabase.close();
            firstDatabase = undefined;

            // 6. Reopen the exact same database file.
            reopenedDatabase = createSqliteTestDatabase(databasePath);

            // Migrations should detect the existing schema version.
            await migrateDatabase(reopenedDatabase.database);

            const reopenedRepository = new SqliteLedgerEntryRepository({
                database: reopenedDatabase.database,
                generateId: () => `reopened-${++generatedId}`,
                getCurrentTime: () => FIXED_TIME,
            });

            // 7. Read the persisted transactions.
            const entries = await reopenedRepository.findByLedgerId(
                LEDGER_ID,
            );

            expect(entries).toHaveLength(3);

            const persistedOriginal = entries.find(
                entry => entry.id === ORIGINAL_ID,
            );

            const persistedReversal = entries.find(
                entry => entry.reversalOfEntryId === ORIGINAL_ID,
            );

            const persistedReplacement = entries.find(
                entry => entry.replacementForEntryId === ORIGINAL_ID,
            );

            // 8. Verify the complete correction chain.
            expect(persistedOriginal).toEqual(original);

            expect(persistedReversal).toBeDefined();
            expect(persistedReversal?.reversalReason).toBe(
                'Incorrect amount',
            );

            expect(persistedReplacement).toBeDefined();
            expect(persistedReplacement?.amountPaisa).toBe(120_000);

            expect(persistedReversal?.id).toBe(
                correction.reversal.id,
            );

            expect(persistedReplacement?.id).toBe(
                correction.replacement?.id,
            );

            // 9. Verify outbox records also survived reopening.
            const outboxRows = await reopenedDatabase.database.getAllAsync<{
                entity_id: string;
                status: string;
            }>(
                `
                SELECT entity_id, status
                FROM export_outbox
            `,
            );

            expect(outboxRows).toHaveLength(3);

            expect(
                outboxRows.every(row => row.status === 'PENDING'),
            ).toBe(true);
        } finally {
            firstDatabase?.close();
            reopenedDatabase?.close();

            rmSync(temporaryDirectory, {
                recursive: true,
                force: true,
            });
        }
    });

    it('rejects retry when persisted reversal amount does not match original', async () => {
        await repository.save(
            createOriginalEntry(),
            'original-draft',
        );

        const input = {
            mode: 'REVERSE_AND_REPLACE' as const,
            originalEntryId: ORIGINAL_ID,
            ledgerId: LEDGER_ID,
            reason: 'Incorrect amount',
            draftId: 'corrupted-reversal-retry',
            replacement: {
                type: 'LENT' as const,
                amountPaisa: 120_000,
                note: 'Corrected loan',
                occurredAt: FIXED_TIME,
                source: 'MANUAL' as const,
            },
        };

        await repository.correctTransaction(input);

        // Simulate inconsistent persisted data.
        await database.database.runAsync(
            `
            UPDATE ledger_entries
            SET amount_paisa = ?
            WHERE draft_id = ?
        `,
            90_000,
            `${input.draftId}:reversal`,
        );

        await expect(
            repository.correctTransaction(input),
        ).rejects.toThrow('CORRECTION_DRAFT_ID_REUSED');
    });

it('rejects retry when persisted reversal account does not match original', async () => {
    await repository.save(
        createOriginalEntry(),
        'original-draft',
    );

    const input = {
        mode: 'REVERSE_AND_REPLACE' as const,
        originalEntryId: ORIGINAL_ID,
        ledgerId: LEDGER_ID,
        reason: 'Incorrect amount',
        draftId: 'corrupted-account-retry',
        replacement: {
            type: 'LENT' as const,
            amountPaisa: 120_000,
            note: 'Corrected loan',
            occurredAt: FIXED_TIME,
            source: 'MANUAL' as const,
        },
    };

    await repository.correctTransaction(input);

    // Create another valid account to satisfy the foreign key.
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
        'account-002',
        LEDGER_ID,
        'Shyam',
        'shyam',
        FIXED_TIME,
    );

    // Simulate inconsistent persisted reversal data.
    await database.database.runAsync(
        `
            UPDATE ledger_entries
            SET account_id = ?
            WHERE draft_id = ?
        `,
        'account-002',
        `${input.draftId}:reversal`,
    );

    await expect(
        repository.correctTransaction(input),
    ).rejects.toThrow('CORRECTION_DRAFT_ID_REUSED');
});


});


