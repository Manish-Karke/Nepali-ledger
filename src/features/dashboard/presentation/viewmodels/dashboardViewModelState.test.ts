
import type { DashboardSummary } from '../../application/usecases/getDashboardSummary';
import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';
import type { MoneyAccount } from '../../../money/domain/entities/MoneyAccount';
import type { MoneyBalances } from '../../../money/application/usecases/getMoneyBalances';

import {
    dashboardViewModelReducer,
    INITIAL_DASHBOARD_VIEW_MODEL_STATE,
    loadDashboardData,
    selectDashboardMoneyBalances,
} from './dashboardViewModelState';

const SUMMARY: DashboardSummary = {
    totalLentPaisa: 0,
    totalBorrowedPaisa: 0,
    totalRepaymentReceivedPaisa: 0,
    totalRepaymentMadePaisa: 0,
    totalReceivablePaisa: 0,
    totalPayablePaisa: 0,
    netOutstandingPaisa: 0,
    peopleCount: 0,
    transactionCount: 0,
};

const RECENT_TRANSACTIONS: RecentTransaction[] = [];

function makeMoneyAccount(
    overrides: Partial<MoneyAccount> = {},
): MoneyAccount {
    return {
        id: 'cash-1',
        ledgerId: 'ledger-1',
        name: 'Cash',
        accountType: 'CASH',
        openingBalancePaisa: 0,
        openingBalanceConfirmed: false,
        openingBalanceConfirmedAt: null,
        openingBalanceEffectiveAt: null,
        openingBalanceAsOf: null,
        isDefault: false,
        isArchived: false,
        archivedAt: null,
        createdAt: 1,
        ...overrides,
    };
}

function makeBalances(combinedBalancePaisa: number): MoneyBalances {
    const accounts = [
        { account: makeMoneyAccount(), balancePaisa: 100 },
        {
            account: makeMoneyAccount({
                id: 'cash-2',
                name: 'Shop Cash',
            }),
            balancePaisa: 200,
        },
        {
            account: makeMoneyAccount({
                id: 'bank-1',
                name: 'Bank',
                accountType: 'BANK',
            }),
            balancePaisa: 300,
        },
        {
            account: makeMoneyAccount({
                id: 'old-bank',
                name: 'Archived Bank',
                accountType: 'BANK',
                isArchived: true,
                archivedAt: 2,
            }),
            balancePaisa: 400,
        },
    ];

    return {
        accounts,
        combinedBalancePaisa,
        unallocatedHistoricalBalancePaisa: 50,
    };
}

describe('dashboard ViewModel state', () => {
    it('starts in the initial loading state without displaying a zero balance', () => {
        expect(INITIAL_DASHBOARD_VIEW_MODEL_STATE.isLoading).toBe(true);
        expect(INITIAL_DASHBOARD_VIEW_MODEL_STATE.isRefreshing).toBe(false);
        expect(INITIAL_DASHBOARD_VIEW_MODEL_STATE.moneyBalances).toBeNull();

        expect(
            selectDashboardMoneyBalances(
                INITIAL_DASHBOARD_VIEW_MODEL_STATE.moneyBalances,
            ).combinedMoneyBalancePaisa,
        ).toBeNull();
    });

    it('loads dashboard data and exposes active money accounts separately', async () => {
        const balances = makeBalances(1_000);
        const getMoneyBalances = jest.fn(async () => balances);
        const getOutstandingPeople = jest.fn(async () => []);

        const getDashboardData = await loadDashboardData(
            async () => SUMMARY,
            async (limit) => {
                expect(limit).toBe(10);
                return RECENT_TRANSACTIONS;
            },
            getMoneyBalances,
            getOutstandingPeople,
        );

        const state = dashboardViewModelReducer(
            INITIAL_DASHBOARD_VIEW_MODEL_STATE,
            { type: 'LOAD_SUCCEEDED', data: getDashboardData },
        );

        const moneyBalanceView = selectDashboardMoneyBalances(
            state.moneyBalances,
        );

        expect(getMoneyBalances).toHaveBeenCalledTimes(1);
        expect(getOutstandingPeople).toHaveBeenCalledTimes(1);

        expect(moneyBalanceView.combinedMoneyBalancePaisa).toBe(1_000);

        expect(
            moneyBalanceView.activeMoneyAccounts.map(({ account }) => [
                account.name,
                account.accountType,
            ]),
        ).toEqual([
            ['Cash', 'CASH'],
            ['Shop Cash', 'CASH'],
            ['Bank', 'BANK'],
        ]);

        expect(moneyBalanceView.archivedAccountsIncluded).toBe(true);
        expect(moneyBalanceView.unallocatedHistoricalBalancePaisa).toBe(50);
        expect(moneyBalanceView.hasConfirmedMoneyAccounts).toBe(false);
        expect(moneyBalanceView.hasUnconfirmedMoneyAccounts).toBe(true);
    });

    it('retains existing values while refreshing and replaces them after new data loads', async () => {
        const firstBalances = makeBalances(1_000);
        const updatedBalances = makeBalances(1_250);

        const getMoneyBalances = jest
            .fn<Promise<MoneyBalances>, []>()
            .mockResolvedValueOnce(firstBalances)
            .mockResolvedValueOnce(updatedBalances);

        const getDashboardSummary = jest.fn(async () => SUMMARY);
        const getRecentTransactions = jest.fn(
            async () => RECENT_TRANSACTIONS,
        );
        const getOutstandingPeople = jest.fn(async () => []);

        const firstData = await loadDashboardData(
            getDashboardSummary,
            getRecentTransactions,
            getMoneyBalances,
            getOutstandingPeople,
        );

        const loadedState = dashboardViewModelReducer(
            INITIAL_DASHBOARD_VIEW_MODEL_STATE,
            { type: 'LOAD_SUCCEEDED', data: firstData },
        );

        const refreshingState = dashboardViewModelReducer(
            loadedState,
            { type: 'LOAD_STARTED', isInitialLoad: false },
        );

        expect(refreshingState.isRefreshing).toBe(true);
        expect(refreshingState.moneyBalances).toBe(firstBalances);

        const refreshedData = await loadDashboardData(
            getDashboardSummary,
            getRecentTransactions,
            getMoneyBalances,
            getOutstandingPeople,
        );

        const refreshedState = dashboardViewModelReducer(
            refreshingState,
            { type: 'LOAD_SUCCEEDED', data: refreshedData },
        );

        expect(getMoneyBalances).toHaveBeenCalledTimes(2);
        expect(refreshedState.moneyBalances).toBe(updatedBalances);

        expect(
            selectDashboardMoneyBalances(
                refreshedState.moneyBalances,
            ).combinedMoneyBalancePaisa,
        ).toBe(1_250);

        expect(refreshedState.isRefreshing).toBe(false);
    });

    it('preserves the last successful data when refreshing fails', async () => {
        const balances = makeBalances(1_000);

        const loadedState = dashboardViewModelReducer(
            INITIAL_DASHBOARD_VIEW_MODEL_STATE,
            {
                type: 'LOAD_SUCCEEDED',
                data: {
                    summary: SUMMARY,
                    recentTransactions: RECENT_TRANSACTIONS,
                    moneyBalances: balances,
                    outstandingPeople: [],
                },
            },
        );

        const refreshingState = dashboardViewModelReducer(
            loadedState,
            { type: 'LOAD_STARTED', isInitialLoad: false },
        );

        const failedState = dashboardViewModelReducer(
            refreshingState,
            {
                type: 'LOAD_FAILED',
                error: 'DASHBOARD_LOAD_FAILED',
            },
        );

        expect(failedState.error).toBe('DASHBOARD_LOAD_FAILED');
        expect(failedState.isRefreshing).toBe(false);
        expect(failedState.moneyBalances).toBe(balances);
    });
});
