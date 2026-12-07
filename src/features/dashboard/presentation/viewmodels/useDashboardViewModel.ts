
import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import type { DashboardSummary } from '../../application/usecases/getDashboardSummary';
import { createGetDashboardSummaryUseCase } from '../../application/usecases/getDashboardSummary';

import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';
import { createGetRecentTransactionsUseCase } from '../../application/usecases/getRecentTransactions';

const INITIAL_SUMMARY: DashboardSummary = {
    totalLentPaisa: 0,
    totalBorrowedPaisa: 0,
    totalRepaymentReceivedPaisa: 0,
    totalRepaymentMadePaisa: 0,
    netOutstandingPaisa: 0,
    peopleCount: 0,
    transactionCount: 0,
};

export function useDashboardViewModel() {
    const {
        accountRepository,
        ledgerEntryRepository,
        ledgerId,
    } = useAppDependencies();

    const [summary, setSummary] =
        useState<DashboardSummary>(INITIAL_SUMMARY);

    const [recentTransactions, setRecentTransactions] =
        useState<RecentTransaction[]>([]);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const hasLoaded = useRef(false);

    const { getDashboardSummary, getRecentTransactions } = useMemo(() => ({
        getDashboardSummary: createGetDashboardSummaryUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
        }),
        getRecentTransactions: createGetRecentTransactionsUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
        }),
    }), [accountRepository, ledgerEntryRepository, ledgerId]);

    const requestIdRef = useRef(0);

    const reload = useCallback(async () => {
        const requestId = ++requestIdRef.current;

        if (!hasLoaded.current) {
            setIsLoading(true);
        }

        setError(null);

        try {
            const [nextSummary, nextTransactions] = await Promise.all([
                getDashboardSummary(),
                getRecentTransactions(10),
            ]);

            // Ignore outdated requests.
            if (requestId !== requestIdRef.current) {
                return;
            }

            setSummary(nextSummary);
            setRecentTransactions(nextTransactions);
            hasLoaded.current = true;
        } catch (cause) {
            if (requestId !== requestIdRef.current) {
                return;
            }

            console.error('Dashboard loading failed:', cause);
            setError('DASHBOARD_LOAD_FAILED');
        } finally {
            if (requestId === requestIdRef.current) {
                setIsLoading(false);
            }
        }
    }, [getDashboardSummary, getRecentTransactions]);

    useFocusEffect(
        useCallback(() => {
            void reload();
        }, [reload]),
    );

    return {
        summary,
        recentTransactions,
        isLoading,
        error,
        reload,
    };
}
