import { useCallback, useEffect, useState } from 'react';

import { appDependencies } from '@/di/appDependencies';
import type { DashboardSummary } from '../../application/usecases/getDashboardSummary';
import { createGetDashboardSummaryUseCase } from '../../application/usecases/getDashboardSummary';
import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';
import { createGetRecentTransactionsUseCase } from '../../application/usecases/getRecentTransactions';

const getDashboardSummary = createGetDashboardSummaryUseCase({
  ledgerEntryRepository: appDependencies.ledgerEntryRepository,
});

const getRecentTransactions = createGetRecentTransactionsUseCase({
  accountRepository: appDependencies.accountRepository,
  ledgerEntryRepository: appDependencies.ledgerEntryRepository,
});

export function useDashboardViewModel() {
  const [summary, setSummary] = useState<DashboardSummary>({
    totalLentPaisa: 0,
    totalBorrowedPaisa: 0,
    peopleCount: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState<
    RecentTransaction[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    setIsLoading(true);

    try {
      const [nextSummary, nextTransactions] = await Promise.all([
        getDashboardSummary(),
        getRecentTransactions(),
      ]);

      setSummary(nextSummary);
      setRecentTransactions(nextTransactions);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void reload();
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [reload]);

  return {
    summary,
    recentTransactions,
    isLoading,
    reload,
  };
}
