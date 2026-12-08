
import type { LedgerEntry } from '../../../domain/entities/LedgerEntry';
import type { AccountRepository } from '../../../domain/repositories/AccountRepository';
import type {
    TransactionCorrectionInput,
} from '../../../domain/types/TransactionCorrection';

import { InMemoryLedgerEntryRepository } from '../InMemoryLedgerEntryRepository';

const LEDGER_ID = 'ledger-001';
const ACCOUNT_ID = 'account-001';
const ORIGINAL_ID = 'entry-original-001';
const ORIGINAL_ENTRY_ID = 'entry-1';
const FIXED_TIME = 1_800_000_000_000;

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

type ReverseOnlyInput = Extract<
    TransactionCorrectionInput,
    { mode: 'REVERSE_ONLY' }
>;

function createReverseOnlyInput(
    overrides: Partial<ReverseOnlyInput> = {},
): ReverseOnlyInput {
    return {
        mode: 'REVERSE_ONLY',
        originalEntryId: ORIGINAL_ID,
        ledgerId: LEDGER_ID,
        reason: 'Incorrect amount',
        draftId: 'correction-draft-001',
        ...overrides,
    };
}

type ReverseAndReplaceInput = Extract<
    TransactionCorrectionInput,
    { mode: 'REVERSE_AND_REPLACE' }
>;

function createReverseAndReplaceInput(
    overrides: Partial<ReverseAndReplaceInput> = {},
): ReverseAndReplaceInput {
    return {
        mode: 'REVERSE_AND_REPLACE',
        originalEntryId:  ORIGINAL_ID,
        ledgerId: LEDGER_ID,
        reason: 'Incorrect transaction',
        draftId: 'correction-draft-001',
        replacement: {
            type: 'LENT',
            amountPaisa: 120_000,
            note: null,
            occurredAt: FIXED_TIME,
            source: 'MANUAL',
        },
        ...overrides,
    };
}

function createRepository() {
    let idCounter = 0;

    // Correction tests don't need account lookup.
    const accountRepository = {
        findByLedgerId: jest.fn().mockResolvedValue([]),
    } as unknown as AccountRepository;

    const repository = new InMemoryLedgerEntryRepository(
        accountRepository,
        {
            generateId: () => `generated-${++idCounter}`,
            getCurrentTime: () => FIXED_TIME,
        },
    );

    return repository;
}

async function seedOriginal(
    repository: InMemoryLedgerEntryRepository,
): Promise<void> {
    await repository.save(
        createOriginalEntry(),
        'original-draft-001',
    );
}

describe('InMemoryLedgerEntryRepository - transaction correction', () => {
    let repository: InMemoryLedgerEntryRepository;

    beforeEach(() => {
        repository = createRepository();
    });

    describe('REVERSE_ONLY', () => {
        it('creates a reversal linked to the original transaction', async () => {
            await seedOriginal(repository);

            const result = await repository.correctTransaction(
                createReverseOnlyInput(),
            );

            expect(result.reversal).toMatchObject({
                ledgerId: LEDGER_ID,
                accountId: ACCOUNT_ID,
                type: 'LENT',
                amountPaisa: 100_000,
                reversalOfEntryId: ORIGINAL_ID,
                reversalReason: 'Incorrect amount',
                replacementForEntryId: null,
            });

            expect(result.replacement).toBeNull();

            const entries = await repository.findByLedgerId(LEDGER_ID);

            expect(entries).toHaveLength(2);
        });

        it('preserves the original transaction', async () => {
            await seedOriginal(repository);

            await repository.correctTransaction(
                createReverseOnlyInput(),
            );

            const original = await repository.findByDraftId(
                'original-draft-001',
            );

            expect(original).toEqual(createOriginalEntry());
        });
    });

    describe('REVERSE_AND_REPLACE', () => {
        it('creates both a reversal and a replacement', async () => {
            await seedOriginal(repository);

            const result = await repository.correctTransaction(
                createReverseAndReplaceInput(),
            );

            expect(result.reversal.reversalOfEntryId).toBe(
                ORIGINAL_ID,
            );

            expect(result.replacement).not.toBeNull();

            expect(result.replacement).toMatchObject({
                ledgerId: LEDGER_ID,
                accountId: ACCOUNT_ID,
                type: 'LENT',
                amountPaisa: 120_000,
                replacementForEntryId: ORIGINAL_ID,
                reversalOfEntryId: null,
                reversalReason: null,
            });

            const entries = await repository.findByLedgerId(LEDGER_ID);

            expect(entries).toHaveLength(3);
        });

        it('links the replacement directly to the original, not the reversal', async () => {
            await seedOriginal(repository);

            const result = await repository.correctTransaction(
                createReverseAndReplaceInput(),
            );

            expect(result.replacement?.replacementForEntryId).toBe(
                ORIGINAL_ID,
            );

            expect(result.replacement?.replacementForEntryId).not.toBe(
                result.reversal.id,
            );
        });
    });

    describe('idempotency', () => {
        it('returns the existing entries when the same correction is retried', async () => {
            await seedOriginal(repository);

            const input = createReverseAndReplaceInput();

            const firstResult =
                await repository.correctTransaction(input);

            const retryResult =
                await repository.correctTransaction(input);

            expect(retryResult).toEqual(firstResult);

            const entries = await repository.findByLedgerId(LEDGER_ID);

            expect(entries).toHaveLength(3);
        });

        it('rejects reusing a correction draft with different data', async () => {
            await seedOriginal(repository);

            await repository.correctTransaction(
                createReverseAndReplaceInput(),
            );

            const invalidInput: ReverseAndReplaceInput = {
                ...createReverseAndReplaceInput(),
                replacement: {
                    type: 'LENT',
                    amountPaisa: 0,
                    note: null,
                    occurredAt: FIXED_TIME,
                    source: 'MANUAL',
                },
            };

            await expect(
                repository.correctTransaction(invalidInput),
            ).rejects.toThrow('INVALID_REPLACEMENT_AMOUNT');
        });
    });

    describe('validation', () => {
        it('rejects reversing a transaction that has already been reversed', async () => {
            await seedOriginal(repository);

            await repository.correctTransaction(
                createReverseOnlyInput(),
            );

            await expect(
                repository.correctTransaction({
                    ...createReverseOnlyInput(),
                    draftId: 'correction-draft-002',
                }),
            ).rejects.toThrow('TRANSACTION_ALREADY_REVERSED');
        });

        it('rejects a correction with an empty reason', async () => {
            await seedOriginal(repository);

            await expect(
                repository.correctTransaction(
                    createReverseOnlyInput({
                        reason: '   ',
                    }),
                ),
            ).rejects.toThrow('CORRECTION_REASON_REQUIRED');
        });

        it('rejects a replacement with an invalid amount', async () => {
            await seedOriginal(repository);

            await expect(
                repository.correctTransaction({
                    ...createReverseAndReplaceInput(),
                    replacement: {
                        type: 'LENT',
                        amountPaisa: 0,
                        note: null,
                        occurredAt: FIXED_TIME,
                        source: 'MANUAL',
                    },
                }),
            ).rejects.toThrow('INVALID_REPLACEMENT_AMOUNT');
        });

        it('rejects an original transaction from another ledger', async () => {
            await seedOriginal(repository);

            await expect(
                repository.correctTransaction({
                    ...createReverseOnlyInput(),
                    ledgerId: 'another-ledger',
                }),
            ).rejects.toThrow('ORIGINAL_TRANSACTION_NOT_FOUND');
        });
    });

    describe('replacement correction chain', () => {
        it('allows correcting the latest replacement', async () => {
            await seedOriginal(repository);

            const firstCorrection =
                await repository.correctTransaction(
                    createReverseAndReplaceInput(),
                );

            const firstReplacement = firstCorrection.replacement;

            if (!firstReplacement) {
                throw new Error('Expected first replacement');
            }

            const secondCorrection =
                await repository.correctTransaction({
                    mode: 'REVERSE_AND_REPLACE',
                    originalEntryId: firstReplacement.id,
                    ledgerId: LEDGER_ID,
                    reason: 'Second correction',
                    draftId: 'correction-draft-002',
                    replacement: {
                        type: 'LENT',
                        amountPaisa: 150_000,
                        note: 'Second corrected loan',
                        occurredAt: FIXED_TIME + 1_000,
                        source: 'MANUAL',
                    },
                });

            expect(
                secondCorrection.reversal.reversalOfEntryId,
            ).toBe(firstReplacement.id);

            expect(
                secondCorrection.replacement?.replacementForEntryId,
            ).toBe(firstReplacement.id);

            const entries = await repository.findByLedgerId(LEDGER_ID);

            expect(entries).toHaveLength(5);
        });
    });
});
