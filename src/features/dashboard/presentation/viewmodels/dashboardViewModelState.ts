import type { DashboardSummary } from '../../application/usecases/getDashboardSummary';
import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';
import type {
    MoneyAccountBalance,
    MoneyBalances,
} from '../../../money/application/usecases/getMoneyBalances';
import { OutstandingPerson } from '@/application/services/calculateOutstandingByPerson';

export type DashboardData = {
    summary: DashboardSummary;
    recentTransactions: RecentTransaction[];
    moneyBalances: MoneyBalances;
    outstandingPeople: OutstandingPerson[];
};

export type DashboardViewModelState = Omit<DashboardData, 'moneyBalances'> & {
    moneyBalances: MoneyBalances | null;
    isLoading: boolean;
    isRefreshing: boolean;
    error: string | null;
};

export type DashboardViewModelAction =
    | { type: 'LOAD_STARTED'; isInitialLoad: boolean }
    | { type: 'LOAD_SUCCEEDED'; data: DashboardData }
    | { type: 'LOAD_FAILED'; error: string };

export type DashboardMoneyBalanceView = {
    combinedMoneyBalancePaisa: number | null;
    activeMoneyAccounts: MoneyAccountBalance[];
    archivedAccountsIncluded: boolean;
    unallocatedHistoricalBalancePaisa: number;
    hasConfirmedMoneyAccounts: boolean;
    hasUnconfirmedMoneyAccounts: boolean;
};

export const INITIAL_DASHBOARD_VIEW_MODEL_STATE: DashboardViewModelState = {
    summary: {
        totalLentPaisa: 0,
        totalBorrowedPaisa: 0,
        totalRepaymentReceivedPaisa: 0,
        totalRepaymentMadePaisa: 0,

        totalReceivablePaisa: 0,
        totalPayablePaisa: 0,
        netOutstandingPaisa: 0,

        peopleCount: 0,
        transactionCount: 0,
    },
    recentTransactions: [],
    moneyBalances: null,
    isLoading: true,
    isRefreshing: false,
    error: null,
    outstandingPeople: [],
};

export function dashboardViewModelReducer(
    state: DashboardViewModelState,
    action: DashboardViewModelAction,
): DashboardViewModelState {
    switch (action.type) {
        case 'LOAD_STARTED':
            return {
                ...state,
                isLoading: action.isInitialLoad,
                isRefreshing: !action.isInitialLoad,
                error: null,
            };
        case 'LOAD_SUCCEEDED':
            return {
                ...state,
                ...action.data,
                isLoading: false,
                isRefreshing: false,
                error: null,
            };
        case 'LOAD_FAILED':
            return {
                ...state,
                isLoading: false,
                isRefreshing: false,
                error: action.error,
            };
    }
}

export async function loadDashboardData(
    getDashboardSummary: () => Promise<DashboardSummary>,
    getRecentTransactions: (limit: number) => Promise<RecentTransaction[]>,
    getMoneyBalances: () => Promise<MoneyBalances>,
    getOutstandingPeople: () => Promise<OutstandingPerson[]>,
): Promise<DashboardData> {
    const [
        summary,
        recentTransactions,
        moneyBalances,
        outstandingPeople,
    ] = await Promise.all([
        getDashboardSummary(),
        getRecentTransactions(10),
        getMoneyBalances(),
        getOutstandingPeople(),
    ]);

    return {
        summary,
        recentTransactions,
        moneyBalances,
        outstandingPeople,

    };
}

export function selectDashboardMoneyBalances(
    moneyBalances: MoneyBalances | null,
): DashboardMoneyBalanceView {
    if (moneyBalances === null) {
        return {
            combinedMoneyBalancePaisa: null,
            activeMoneyAccounts: [],
            archivedAccountsIncluded: false,
            unallocatedHistoricalBalancePaisa: 0,
            hasConfirmedMoneyAccounts: false,
            hasUnconfirmedMoneyAccounts: false,
        };
    }

    return {
        combinedMoneyBalancePaisa: moneyBalances.combinedBalancePaisa,
        activeMoneyAccounts: moneyBalances.accounts.filter(
            ({ account }) => !account.isArchived,
        ),
        archivedAccountsIncluded: moneyBalances.accounts.some(
            ({ account }) => account.isArchived,
        ),
        unallocatedHistoricalBalancePaisa:
            moneyBalances.unallocatedHistoricalBalancePaisa,
        hasConfirmedMoneyAccounts: moneyBalances.accounts.some(
            ({ account }) => account.openingBalanceConfirmed,
        ),
        hasUnconfirmedMoneyAccounts: moneyBalances.accounts.some(
            ({ account }) => !account.isArchived && !account.openingBalanceConfirmed,
        ),
    };
}
