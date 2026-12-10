
import type { LedgerEntry } from '../entities/LedgerEntry';
import { calculateBalance } from './calculateBalance';

const BASE_ENTRY: LedgerEntry = {
    id: '1',
    ledgerId: 'ledger-1',
    accountId: 'account-1',
    type: 'LENT',
    amountPaisa: 50_000,
    note: null,
    occurredAt: 1000,
    createdAt: 1000,
    source: 'MANUAL',
    reversalOfEntryId: null,
    reversalReason: null,
    replacementForEntryId: null,
};

describe('calculateBalance', () => {
    it('returns zero for an empty transaction list', () => {
        expect(calculateBalance([])).toBe(0);
    });

    it('rejects amounts that cannot be represented as integer paisa', () => {
        expect(() =>
            calculateBalance([
                { ...BASE_ENTRY, amountPaisa: Number.MAX_SAFE_INTEGER + 1 },
            ]),
        ).toThrow('INVALID_LEDGER_ENTRY_AMOUNT');
    });

    it('rejects unsafe intermediate balance totals', () => {
        expect(() =>
            calculateBalance([
                { ...BASE_ENTRY, amountPaisa: Number.MAX_SAFE_INTEGER },
                {
                    ...BASE_ENTRY,
                    id: '2',
                    amountPaisa: Number.MAX_SAFE_INTEGER,
                },
            ]),
        ).toThrow('LEDGER_BALANCE_EXCEEDS_SAFE_INTEGER');
    });

    it('calculates LENT correctly', () => {
        expect(
            calculateBalance([
                { ...BASE_ENTRY, type: 'LENT' },
            ]),
        ).toBe(50_000);
    });

    it('calculates BORROWED correctly', () => {
        expect(
            calculateBalance([
                { ...BASE_ENTRY, type: 'BORROWED' },
            ]),
        ).toBe(-50_000);
    });

    it('subtracts REPAYMENT_RECEIVED', () => {
        const entries: LedgerEntry[] = [
            BASE_ENTRY,
            {
                ...BASE_ENTRY,
                id: '2',
                type: 'REPAYMENT_RECEIVED',
                amountPaisa: 20_000,
            },
        ];

        expect(calculateBalance(entries)).toBe(30_000);
    });

    it('adds REPAYMENT_MADE', () => {
        const entries: LedgerEntry[] = [
            { ...BASE_ENTRY, type: 'BORROWED' },
            {
                ...BASE_ENTRY,
                id: '2',
                type: 'REPAYMENT_MADE',
                amountPaisa: 20_000,
            },
        ];

        expect(calculateBalance(entries)).toBe(-30_000);
    });

    it('cancels the original transaction when reversed', () => {
        const original = BASE_ENTRY;

        const reversal: LedgerEntry = {
            ...BASE_ENTRY,
            id: 'reversal-1',
            reversalOfEntryId: original.id,
            reversalReason: 'Incorrect amount',
        };

        expect(
            calculateBalance([original, reversal]),
        ).toBe(0);
    });

    it('calculates the correct balance after reverse and replace', () => {
        const original = BASE_ENTRY;

        const reversal: LedgerEntry = {
            ...BASE_ENTRY,
            id: 'reversal-1',
            reversalOfEntryId: original.id,
            reversalReason: 'Incorrect amount',
        };

        const replacement: LedgerEntry = {
            ...BASE_ENTRY,
            id: 'replacement-1',
            amountPaisa: 120_000,
            replacementForEntryId: original.id,
        };

        expect(
            calculateBalance([
                original,
                reversal,
                replacement,
            ]),
        ).toBe(120_000);
    });


    it.each([
        ['LENT', 50_000],
        ['BORROWED', -50_000],
        ['REPAYMENT_RECEIVED', -50_000],
        ['REPAYMENT_MADE', 50_000],
    ] as const)(
        'cancels a reversed %s transaction',
        (type, expectedEffect) => {
            const original: LedgerEntry = {
                ...BASE_ENTRY,
                id: `original-${type}`,
                type,
            };

            const reversal: LedgerEntry = {
                ...original,
                id: `reversal-${type}`,
                reversalOfEntryId: original.id,
                reversalReason: 'Correction',
            };

            expect(
                calculateBalance([original, reversal]),
            ).toBe(0);

            // Also verify the reversal independently.
            expect(calculateBalance([reversal])).toBe(-expectedEffect);
        },
    );

    it('calculates balance correctly across multiple correction generations', () => {
        const original: LedgerEntry = {
            ...BASE_ENTRY,
            id: 'original-1',
            type: 'LENT',
            amountPaisa: 50_000,
        };

        const firstReversal: LedgerEntry = {
            ...original,
            id: 'reversal-1',
            reversalOfEntryId: original.id,
            reversalReason: 'Incorrect amount',
        };

        const firstReplacement: LedgerEntry = {
            ...original,
            id: 'replacement-1',
            amountPaisa: 120_000,
            replacementForEntryId: original.id,
        };

        const secondReversal: LedgerEntry = {
            ...firstReplacement,
            id: 'reversal-2',
            reversalOfEntryId: firstReplacement.id,
            reversalReason: 'Second correction',
        };

        const secondReplacement: LedgerEntry = {
            ...firstReplacement,
            id: 'replacement-2',
            type: 'BORROWED',
            amountPaisa: 30_000,
            replacementForEntryId: firstReplacement.id,
        };

        expect(
            calculateBalance([
                original,
                firstReversal,
                firstReplacement,
                secondReversal,
                secondReplacement,
            ]),
        ).toBe(-30_000);
    });

});
