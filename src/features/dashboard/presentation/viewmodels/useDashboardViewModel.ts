
import { useCallback, useMemo, useReducer, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import { createGetDashboardSummaryUseCase } from '../../application/usecases/getDashboardSummary';

import { createGetRecentTransactionsUseCase } from '../../application/usecases/getRecentTransactions';
import {
    dashboardViewModelReducer,
    INITIAL_DASHBOARD_VIEW_MODEL_STATE,
    loadDashboardData,
    selectDashboardMoneyBalances,
} from './dashboardViewModelState';

export function useDashboardViewModel() {
    const {
        accountRepository,
        ledgerEntryRepository,
        getMoneyBalances,
        ledgerId,
    } = useAppDependencies();

    const [state, dispatch] = useReducer(
        dashboardViewModelReducer,
        INITIAL_DASHBOARD_VIEW_MODEL_STATE,
    );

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

        const isInitialLoad = !hasLoaded.current;
        dispatch({ type: 'LOAD_STARTED', isInitialLoad });

        try {
            const data = await loadDashboardData(
                getDashboardSummary,
                getRecentTransactions,
                getMoneyBalances,
            );

            // Ignore outdated requests.
            if (requestId !== requestIdRef.current) {
                return;
            }

            dispatch({ type: 'LOAD_SUCCEEDED', data });
            hasLoaded.current = true;
        } catch (cause) {
            if (requestId !== requestIdRef.current) {
                return;
            }

            console.error('Dashboard loading failed:', cause);
            dispatch({
                type: 'LOAD_FAILED',
                error: 'DASHBOARD_LOAD_FAILED',
            });
        }
    }, [getDashboardSummary, getRecentTransactions, getMoneyBalances]);

    useFocusEffect(
        useCallback(() => {
            void reload();
        }, [reload]),
    );

    const moneyBalanceView = useMemo(
        () => selectDashboardMoneyBalances(state.moneyBalances),
        [state.moneyBalances],
    );

    return {
        summary: state.summary,
        recentTransactions: state.recentTransactions,
        ...moneyBalanceView,
        isLoading: state.isLoading,
        isRefreshing: state.isRefreshing,
        error: state.error,
        reload,
        refresh: reload,
    };
}
