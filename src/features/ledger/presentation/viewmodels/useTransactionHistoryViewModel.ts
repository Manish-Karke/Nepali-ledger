
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type {
    TransactionHistoryFilters,
    TransactionHistoryItem,
} from '../../application/usecases/getTransactionHistory';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export type TransactionTypeFilter =
    | 'ALL'
    | LedgerEntry['type'];

export type DateRangeFilter =
    | 'ALL'
    | 'TODAY'
    | 'WEEK'
    | 'MONTH';

function getDateRange(
    range: DateRangeFilter,
): Pick<TransactionHistoryFilters, 'startDate' | 'endDate'> {
    const now = new Date();

    if (range === 'ALL') {
        return {};
    }

    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    if (range === 'WEEK') {
        const day = start.getDay();
        const daysSinceMonday = (day + 6) % 7;
        start.setDate(start.getDate() - daysSinceMonday);
    }

    if (range === 'MONTH') {
        start.setDate(1);
    }

    return {
        startDate: start.getTime(),
        endDate: now.getTime(),
    };
}

export function useTransactionHistoryViewModel() {
    const { getTransactionHistory } = useAppDependencies();

    const [transactions, setTransactions] = useState<
        TransactionHistoryItem[]
    >([]);

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');

    const [typeFilter, setTypeFilter] =
        useState<TransactionTypeFilter>('ALL');

    const [dateFilter, setDateFilter] =
        useState<DateRangeFilter>('ALL');

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const requestIdRef = useRef(0);
    const loadingMoreRef = useRef(false);
    const hasLoadedRef = useRef(false);
    const offsetRef = useRef(0);

    // Debounce search input.
    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedSearch(search.trim());
        }, SEARCH_DEBOUNCE_MS);

        return () => clearTimeout(timeout);
    }, [search]);

    const filters = useMemo(() => {
        const dateRange = getDateRange(dateFilter);

        return {
            ...(typeFilter !== 'ALL' && { type: typeFilter }),
            ...dateRange,
            ...(debouncedSearch && { search: debouncedSearch }),
        };
    }, [typeFilter, dateFilter, debouncedSearch]);

    const loadPage = useCallback(async (
        offset: number,
        append: boolean,
    ) => {
        const requestId = ++requestIdRef.current;

        try {
            setError(null);

            if (append) {
                setIsLoadingMore(true);
            } else if (!hasLoadedRef.current) {
                setIsLoading(true);
            }

            const result = await getTransactionHistory({
                limit: PAGE_SIZE,
                offset,
                ...filters,
            });

            if (requestId !== requestIdRef.current) {
                return;
            }

            setTransactions((previous) =>
                append ? [...previous, ...result] : result,
            );

            offsetRef.current = offset + result.length;
            setHasMore(result.length === PAGE_SIZE);
            hasLoadedRef.current = true;
        } catch (cause) {
            if (requestId !== requestIdRef.current) {
                return;
            }

            console.error('Transaction history loading failed:', cause);
            setError('TRANSACTION_HISTORY_LOAD_FAILED');
        } finally {
            if (requestId === requestIdRef.current) {
                setIsLoading(false);
                setIsRefreshing(false);
                setIsLoadingMore(false);
                loadingMoreRef.current = false;
            }
        }
    }, [getTransactionHistory, filters]);

    const reload = useCallback(async () => {
        offsetRef.current = 0;
        loadingMoreRef.current = false;

        await loadPage(0, false);
    }, [loadPage]);

    const refresh = useCallback(async () => {
        setIsRefreshing(true);
        await reload();
    }, [reload]);

    const loadMore = useCallback(async () => {
        if (
            loadingMoreRef.current ||
            !hasMore ||
            isLoading ||
            isLoadingMore ||
            error
        ) {
            return;
        }

        loadingMoreRef.current = true;

        await loadPage(offsetRef.current, true);
    }, [error, hasMore, isLoading, isLoadingMore, loadPage]);

    useFocusEffect(
        useCallback(() => {
            void reload();

            return () => {
                // Invalidate outstanding requests when screen loses focus.
                requestIdRef.current += 1;
                loadingMoreRef.current = false;
            };
        }, [reload]),
    );

    return {
        transactions,
        search,
        setSearch,
        typeFilter,
        setTypeFilter,
        dateFilter,
        setDateFilter,
        isLoading,
        isRefreshing,
        isLoadingMore,
        hasMore,
        error,
        refresh,
        reload,
        loadMore,
    };
}
