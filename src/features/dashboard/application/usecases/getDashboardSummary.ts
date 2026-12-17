
import { calculateOutstandingByPerson } from '@/application/services/calculateOutstandingByPerson';
import type { AccountRepository } from '../../../ledger/domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../../ledger/domain/repositories/LedgerEntryRepository';


export type DashboardSummary = {
    totalLentPaisa: number;
    totalBorrowedPaisa: number;
    totalRepaymentReceivedPaisa: number;
    totalRepaymentMadePaisa: number;

    totalReceivablePaisa: number;
    totalPayablePaisa: number;
    netOutstandingPaisa: number;

    peopleCount: number;
    transactionCount: number;
};

type Dependencies = {
    accountRepository: AccountRepository;
    ledgerEntryRepository: LedgerEntryRepository;
    ledgerId: string;
};

export function createGetDashboardSummaryUseCase(
    dependencies: Dependencies,
) {
    return async (): Promise<DashboardSummary> => {
        const [accounts, entries] = await Promise.all([
            dependencies.accountRepository.findByLedgerId(
                dependencies.ledgerId,
            ),
            dependencies.ledgerEntryRepository.findByLedgerId(
                dependencies.ledgerId,
            ),
        ]);

        let totalLentPaisa = 0;
        let totalBorrowedPaisa = 0;
        let totalRepaymentReceivedPaisa = 0;
        let totalRepaymentMadePaisa = 0;

        for (const entry of entries) {
            switch (entry.type) {
                case 'LENT':
                    totalLentPaisa += entry.amountPaisa;
                    break;

                case 'BORROWED':
                    totalBorrowedPaisa += entry.amountPaisa;
                    break;

                case 'REPAYMENT_RECEIVED':
                    totalRepaymentReceivedPaisa += entry.amountPaisa;
                    break;

                case 'REPAYMENT_MADE':
                    totalRepaymentMadePaisa += entry.amountPaisa;
                    break;
            }
        }

        const outstanding = calculateOutstandingByPerson(
            accounts,
            entries,
        );

        return {
            totalLentPaisa,
            totalBorrowedPaisa,
            totalRepaymentReceivedPaisa,
            totalRepaymentMadePaisa,

            ...outstanding.totals,

            peopleCount: accounts.length,
            transactionCount: entries.length,
        };
    };
}
