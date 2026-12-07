import type { LedgerEntryRepository } from '../../../ledger/domain/repositories/LedgerEntryRepository';

export type DashboardSummary = {
  totalLentPaisa: number;
  totalBorrowedPaisa: number;
  peopleCount: number;
};

export type GetDashboardSummaryDependencies = {
  ledgerEntryRepository: LedgerEntryRepository;
};

export function createGetDashboardSummaryUseCase(
  dependencies: GetDashboardSummaryDependencies,
) {
  return async (): Promise<DashboardSummary> => {
    const entries = await dependencies.ledgerEntryRepository.findAll();

    let totalLentPaisa = 0;
    let totalBorrowedPaisa = 0;
    const accountIds = new Set<string>();

    for (const entry of entries) {
      accountIds.add(entry.accountId);

      if (entry.type === 'LENT') {
        totalLentPaisa += entry.amountPaisa;
      } else if (entry.type === 'BORROWED') {
        totalBorrowedPaisa += entry.amountPaisa;
      }
    }

    return {
      totalLentPaisa,
      totalBorrowedPaisa,
      peopleCount: accountIds.size,
    };
  };
}
