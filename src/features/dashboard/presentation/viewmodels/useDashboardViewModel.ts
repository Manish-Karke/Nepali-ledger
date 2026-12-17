import {
    useCallback,
    useEffect,
    useMemo,
    useReducer,
    useRef,
    useSyncExternalStore,
} from 'react';
import { useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import {
    dashboardViewModelReducer,
    INITIAL_DASHBOARD_VIEW_MODEL_STATE,
    loadDashboardData,
    selectDashboardMoneyBalances,
} from './dashboardViewModelState';

export function useDashboardViewModel() {
    const {
        appReadinessGate,
        getDashboardSummary,
        getRecentTransactions,
        getMoneyBalances,
        getOutstandingPeople,
    } = useAppDependencies();

    const readiness = useSyncExternalStore(
        appReadinessGate.subscribe,
        appReadinessGate.getSnapshot,
        appReadinessGate.getSnapshot,
    );
    const isReady = readiness.phase === 'READY';

    const [state, dispatch] = useReducer(
        dashboardViewModelReducer,
        INITIAL_DASHBOARD_VIEW_MODEL_STATE,
    );

    const hasLoaded = useRef(false);
    const requestIdRef = useRef(0);

    useEffect(() => {
        if (!isReady) {
            hasLoaded.current = false;
        }
    }, [isReady]);

    const reload = useCallback(async (): Promise<void> => {
        // Invalidate any older request even when a new request is blocked.
        const requestId = ++requestIdRef.current;

        // The readiness gate protects writes and syncs. The ViewModel must
        // separately protect financial reads and avoid showing stale rows.
        if (!appReadinessGate.canSynchronize()) {
            return;
        }

        const isInitialLoad = !hasLoaded.current;
        dispatch({ type: 'LOAD_STARTED', isInitialLoad });

        try {
            const data = await loadDashboardData(
                getDashboardSummary,
                getRecentTransactions,
                getMoneyBalances,
                getOutstandingPeople,
            );

            // Ignore results from requests superseded by refresh, blur, or
            // a transition back into a recovery-pending state.
            if (
                requestId !== requestIdRef.current ||
                !appReadinessGate.canSynchronize()
            ) {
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
    }, [
        appReadinessGate,
        getDashboardSummary,
        getRecentTransactions,
        getMoneyBalances,
    ]);

    useFocusEffect(
        useCallback(() => {
            if (isReady) {
                void reload();
            } else {
                // Invalidate an in-flight request when the screen is focused
                // while ownership/recovery is unresolved.
                requestIdRef.current += 1;
            }

            return () => {
                requestIdRef.current += 1;
            };
        }, [isReady, reload]),
    );

    const moneyBalanceView = useMemo(
        () =>
            selectDashboardMoneyBalances(
                isReady
                    ? state.moneyBalances
                    : INITIAL_DASHBOARD_VIEW_MODEL_STATE.moneyBalances,
            ),
        [isReady, state.moneyBalances],
    );

    // Never expose previous financial state while recovery is unresolved.
    return {
        summary: isReady
            ? state.summary
            : INITIAL_DASHBOARD_VIEW_MODEL_STATE.summary,

        recentTransactions: isReady
            ? state.recentTransactions
            : [],

        outstandingPeople: isReady
            ? state.outstandingPeople
            : [],

        ...moneyBalanceView,

        isReady,
        readiness,
        isLoading: !isReady || state.isLoading,
        isRefreshing: isReady && state.isRefreshing,
        error: isReady ? state.error : null,
        reload,
        refresh: reload,
    };
}
