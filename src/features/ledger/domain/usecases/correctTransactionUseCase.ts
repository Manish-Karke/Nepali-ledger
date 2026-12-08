
import type { LedgerEntryRepository } from '../repositories/LedgerEntryRepository';
import { TransactionCorrectionInput, TransactionCorrectionResult } from '../types/TransactionCorrection';


type Dependencies = {
    ledgerEntryRepository: LedgerEntryRepository;
};

export function createCorrectTransactionUseCase({
    ledgerEntryRepository,
}: Dependencies) {
    return async (
        input: TransactionCorrectionInput,
    ): Promise<TransactionCorrectionResult> => {
        return ledgerEntryRepository.correctTransaction(input);
    };
}
