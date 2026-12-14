
import { router } from 'expo-router';
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useLanguage } from '../../../../shared/localization/LanguageProvider';

import { RecentTransactionItem } from '../components/RecentTransactionItem';
import { SummaryCard } from '../components/SummaryCard';
import { DashboardEmptyState } from '../components/DashboardEmptyState';
import { MoneyBalanceSection } from '../components/MoneyBalanceSection';
import { useDashboardViewModel } from '../viewmodels/useDashboardViewModel';
import { ConnectGoogleButton } from '@/features/google/presentation/components/ConnectGoogleButton';
import { GoogleSheetsBackupSection } from '@/features/googleSheets/presentation/components/GoogleSheetsBackupSection';

export default function DashboardScreen() {
    const { language, setLanguage, t } = useLanguage();

    const {
        summary,
        recentTransactions,
        combinedMoneyBalancePaisa,
        activeMoneyAccounts,
        archivedAccountsIncluded,
        unallocatedHistoricalBalancePaisa,
        hasConfirmedMoneyAccounts,
        hasUnconfirmedMoneyAccounts,
        isLoading,
        isRefreshing,
        error,
        reload,
        refresh,
    } = useDashboardViewModel();

    const transactionLabels = {
        lent: t('transactionLent'),
        borrowed: t('transactionBorrowed'),
        repaymentReceived: t('transactionRepaymentReceived'),
        repaymentMade: t('transactionRepaymentMade'),
    };

    return (
        <ScrollView
            contentContainerStyle={styles.container}
            refreshControl={
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => void refresh()}
                />
            }
        >
            <View style={styles.header}>
                <Text style={styles.title}>{t('appName')}</Text>

                <View style={styles.languageSwitch}>
                    <Pressable
                        onPress={() => void setLanguage('ne')}
                        style={[
                            styles.languageButton,
                            language === 'ne' && styles.selectedLanguage,
                        ]}
                    >
                        <Text>नेपाली</Text>
                    </Pressable>

                    <Pressable
                        onPress={() => void setLanguage('en')}
                        style={[
                            styles.languageButton,
                            language === 'en' && styles.selectedLanguage,
                        ]}
                    >
                        <Text>English</Text>
                    </Pressable>
                </View>
            </View>

            <Text style={styles.greeting}>{t('greeting')}</Text>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('voiceTransaction')}
                onPress={() => router.push('/voice-transaction')}
                style={styles.voiceTransactionButton}
            >
                <Text style={styles.voiceTestButtonText}>
                    🎙 {t('voiceTransaction')}
                </Text>
            </Pressable>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('manualTransaction')}
                onPress={() => router.push('/add-transaction')}
                style={styles.addButton}
            >
                <Text style={styles.addButtonText}>
                    + {t('manualTransaction')}
                </Text>
            </Pressable>

            <ConnectGoogleButton />

            <GoogleSheetsBackupSection language={language} />
            <Text style={styles.heading}>{t('dashboard')}</Text>

            {error ? (
                <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>
                        {t('dashboardLoadError')}
                    </Text>
                    <Pressable onPress={() => void reload()}>
                        <Text style={styles.retryText}>{t('retry')}</Text>
                    </Pressable>
                </View>
            ) : null}

            <MoneyBalanceSection
                combinedBalancePaisa={combinedMoneyBalancePaisa}
                activeMoneyAccounts={activeMoneyAccounts}
                archivedAccountsIncluded={archivedAccountsIncluded}
                unallocatedHistoricalBalancePaisa={
                    unallocatedHistoricalBalancePaisa
                }
                hasConfirmedAccounts={hasConfirmedMoneyAccounts}
                hasUnconfirmedAccounts={hasUnconfirmedMoneyAccounts}
                onPressSetup={() => router.push('/money-setup')}
                isLoading={isLoading}
                hasError={error !== null}
                language={language}
                labels={{
                    title: t('moneyBalancesTitle'),
                    combined: t('combinedMoneyBalance'),
                    accounts: t('moneyAccounts'),
                    cash: t('cashAccountType'),
                    bank: t('bankAccountType'),
                    setOpeningBalance: t('setOpeningBalance'),
                    addBankAccount: t('addBankAccount'),
                    archivedIncluded: t('archivedAccountsIncluded'),
                    unallocated: t('unallocatedHistoricalBalance'),
                    loading: t('moneyBalanceLoading'),
                    unavailable: t('moneyBalanceUnavailable'),
                    noAccounts: t('noMoneyAccounts'),
                }}
            />

            <Text style={styles.heading}>{t('peopleTitle')}</Text>

            <SummaryCard
                kind="amount"
                title={t('totalLent')}
                amountPaisa={summary.totalLentPaisa}
                language={language}
            />

            <SummaryCard
                kind="amount"
                title={t('totalBorrowed')}
                amountPaisa={summary.totalBorrowedPaisa}
                language={language}
            />

            <SummaryCard
                kind="amount"
                title={t('netOutstanding')}
                amountPaisa={summary.netOutstandingPaisa}
                language={language}
            />

            <SummaryCard
                kind="count"
                title={t('people')}
                value={summary.peopleCount}
            />

            <View style={styles.historyHeader}>
                <Text style={styles.heading}>
                    {t('recentTransactions')}
                </Text>

                <Pressable
                    onPress={() => router.push('/transaction-history')}
                >
                    <Text style={styles.viewAllText}>
                        {language === 'ne' ? 'सबै हेर्नुहोस्' : 'View All'}
                    </Text>
                </Pressable>
            </View>

            {isLoading && recentTransactions.length === 0 ? (
                <ActivityIndicator size="large" />
            ) : recentTransactions.length === 0 ? (
                <DashboardEmptyState
                    title={t('noTransactions')}
                    description={t('noTransactionsDescription')}
                />
            ) : (
                recentTransactions.map((transaction) => (
                    <RecentTransactionItem
                        key={transaction.id}
                        transaction={transaction}
                        language={language}
                        labels={transactionLabels}
                    />
                ))
            )}

        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        backgroundColor: '#F8FAFC',
        padding: 20,
        paddingTop: 60,
    },
    voiceTestButton: {
        backgroundColor: '#0F766E',
        padding: 16,
        borderRadius: 12,
        marginTop: 20,
        marginBottom: 12,
        alignItems: 'center',
    },

    voiceTestButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    voiceTransactionButton: {
        backgroundColor: '#2563EB',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
        alignItems: 'center',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
    },
    languageSwitch: {
        flexDirection: 'row',
        gap: 6,
    },
    languageButton: {
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: '#E2E8F0',
    },
    selectedLanguage: {
        backgroundColor: '#BFDBFE',
    },
    greeting: {
        marginTop: 35,
        fontSize: 16,
        color: '#64748B',
    },
    heading: {
        marginTop: 24,
        marginBottom: 12,
        fontSize: 20,
        fontWeight: '700',
    },
    errorContainer: {
        padding: 16,
        backgroundColor: '#FEE2E2',
        borderRadius: 12,
    },
    errorText: {
        color: '#991B1B',
    },
    retryText: {
        color: '#2563EB',
        fontWeight: '700',
        marginTop: 12,
    },
    historyHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },

    viewAllText: {
        color: '#2563EB',
        fontWeight: '600',
    },
    addButton: {
        backgroundColor: '#2563EB',
        padding: 16,
        borderRadius: 12,
        marginTop: 20,
        alignItems: 'center',
    },
    addButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
});
