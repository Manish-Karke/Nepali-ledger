
import { describe, expect, it, jest } from '@jest/globals';

import { createCorrectTransactionUseCase } from '../correctTransactionUseCase';
import type { LedgerEntryRepository } from '../../repositories/LedgerEntryRepository';
import type { TransactionCorrectionInput } from '../../types/TransactionCorrection';

describe('createCorrectTransactionUseCase', () => {
    it('delegates correction to the repository and returns its result', async () => {
        const input: TransactionCorrectionInput = {
            mode: 'REVERSE_ONLY',
            originalEntryId: 'original-001',
            ledgerId: 'ledger-001',
            reason: 'Incorrect amount',
            draftId: 'correction-001',
        };

        const expectedResult = {
            reversal: {
                id: 'reversal-001',
            },
            replacement: null,
        };

        const correctTransaction = jest.fn<
            LedgerEntryRepository['correctTransaction']
        >().mockResolvedValue(expectedResult as Awaited<
            ReturnType<LedgerEntryRepository['correctTransaction']>
        >);

        const repository = {
            correctTransaction,
        } as unknown as LedgerEntryRepository;

        const correctTransactionUseCase =
            createCorrectTransactionUseCase({
                ledgerEntryRepository: repository,
            });

        const result = await correctTransactionUseCase(input);

        expect(correctTransaction).toHaveBeenCalledTimes(1);
        expect(correctTransaction).toHaveBeenCalledWith(input);
        expect(result).toEqual(expectedResult);
    });

    it('propagates repository errors', async () => {
        const input: TransactionCorrectionInput = {
            mode: 'REVERSE_ONLY',
            originalEntryId: 'original-001',
            ledgerId: 'ledger-001',
            reason: 'Incorrect amount',
            draftId: 'correction-001',
        };

        const correctTransaction = jest.fn<
            LedgerEntryRepository['correctTransaction']
        >().mockRejectedValue(
            new Error('TRANSACTION_ALREADY_REVERSED'),
        );

        const repository = {
            correctTransaction,
        } as unknown as LedgerEntryRepository;

        const useCase = createCorrectTransactionUseCase({
            ledgerEntryRepository: repository,
        });

        await expect(useCase(input)).rejects.toThrow(
            'TRANSACTION_ALREADY_REVERSED',
        );
    });
});
