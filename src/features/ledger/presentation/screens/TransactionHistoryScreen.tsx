
import { useMemo } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { router } from 'expo-router';

import { useLanguage } from '@/shared/localization/LanguageProvider';

import {
    useTransactionHistoryViewModel,
    type DateRangeFilter,
    type TransactionTypeFilter,
} from '../viewmodels/useTransactionHistoryViewModel';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import { useState } from 'react';
import { TransactionCorrectionModal } from '../components/TransactionCorrectionModal';
const TYPE_FILTERS: TransactionTypeFilter[] = [
    'ALL',
    'LENT',
    'BORROWED',
    'REPAYMENT_RECEIVED',
    'REPAYMENT_MADE',
];

const DATE_FILTERS: DateRangeFilter[] = [
    'ALL',
    'TODAY',
    'WEEK',
    'MONTH',
];

const TYPE_LABELS: Record<
    LedgerEntry['type'],
    { en: string; ne: string }
> = {
    LENT: { en: 'Lent', ne: 'दिएको' },
    BORROWED: { en: 'Borrowed', ne: 'लिएको' },
    REPAYMENT_RECEIVED: {
        en: 'Repayment received',
        ne: 'भुक्तानी प्राप्त',
    },
    REPAYMENT_MADE: {
        en: 'Repayment made',
        ne: 'भुक्तानी गरेको',
    },
};

const FILTER_LABELS: Record<
    TransactionTypeFilter,
    { en: string; ne: string }
> = {
    ALL: { en: 'All', ne: 'सबै' },
    ...TYPE_LABELS,
};

const DATE_LABELS: Record<
    DateRangeFilter,
    { en: string; ne: string }
> = {
    ALL: { en: 'All time', ne: 'सबै समय' },
    TODAY: { en: 'Today', ne: 'आज' },
    WEEK: { en: 'This week', ne: 'यो हप्ता' },
    MONTH: { en: 'This month', ne: 'यो महिना' },
};

function formatAmount(amountPaisa: number): string {
    return `रु ${(
        amountPaisa / 100
    ).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatDate(timestamp: number, language: 'en' | 'ne'): string {
    return new Date(timestamp).toLocaleDateString(
        language === 'ne' ? 'ne-NP' : 'en-GB',
        {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        },
    );
}


type TransactionRowProps = {
    item: {
        entry: LedgerEntry;
        personName: string;
        correctionStatus: 'NORMAL' | 'REVERSED' | 'EDITED';
    };
    language: 'en' | 'ne';
    onPress: (entry: LedgerEntry) => void;
};

function TransactionRow({
    item,
    language,
    onPress,
}: TransactionRowProps) {
    const { entry, personName, correctionStatus } = item;
    const typeLabel = TYPE_LABELS[entry.type][language];

    const statusLabel = {
        NORMAL: '',
        EDITED: language === 'ne' ? 'सम्पादन गरिएको' : 'Edited',
        REVERSED: language === 'ne' ? 'रद्द गरिएको' : 'Reversed',
    }[correctionStatus];

    return (
        <Pressable
            style={styles.transactionCard}
            onPress={() => onPress(entry)}
        >
            <View style={styles.transactionInfo}>
                <Text style={styles.personName}>{personName}</Text>

                <Text style={styles.transactionMeta}>
                    {typeLabel} · {formatDate(entry.occurredAt, language)}
                </Text>

                {entry.note ? (
                    <Text style={styles.note}>{entry.note}</Text>
                ) : null}

                {statusLabel ? (
                    <Text style={styles.correctionStatus}>
                        {statusLabel}
                    </Text>
                ) : null}
            </View>

            <Text style={styles.amount}>
                {formatAmount(entry.amountPaisa)}
            </Text>
        </Pressable>
    );
}

export default function TransactionHistoryScreen() {
    const { language } = useLanguage();
    const [selectedEntry, setSelectedEntry] = useState<LedgerEntry | null>(null);
    const {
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
    } = useTransactionHistoryViewModel();

    const isNepali = language === 'ne';

    const emptyMessage = useMemo(
        () => isNepali
            ? 'कुनै कारोबार भेटिएन।'
            : 'No transactions found.',
        [isNepali],
    );

    const renderFooter = () => {
        if (isLoadingMore) {
            return (
                <ActivityIndicator
                    style={styles.footer}
                    size="small"
                />
            );
        }

        if (hasMore && transactions.length > 0) {
            return (
                <Pressable
                    style={styles.loadMoreButton}
                    onPress={() => void loadMore()}
                >
                    <Text style={styles.loadMoreText}>
                        {isNepali ? 'थप हेर्नुहोस्' : 'Load More'}
                    </Text>
                </Pressable>
            );
        }

        return null;
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.container}>
                <View style={styles.header}>
                    <Pressable
                        onPress={() => router.back()}
                        style={styles.backButton}
                    >
                        <Text style={styles.backText}>
                            ← {isNepali ? 'फर्कनुहोस्' : 'Back'}
                        </Text>
                    </Pressable>

                    <Text style={styles.title}>
                        {isNepali ? 'कारोबार इतिहास' : 'Transaction History'}
                    </Text>
                </View>

                <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder={
                        isNepali
                            ? 'व्यक्ति वा टिप्पणी खोज्नुहोस्...'
                            : 'Search person or note...'
                    }
                    placeholderTextColor="#94A3B8"
                    style={styles.searchInput}
                    autoCapitalize="none"
                    returnKeyType="search"
                />

                <Text style={styles.sectionTitle}>
                    {isNepali ? 'कारोबारको प्रकार' : 'Transaction Type'}
                </Text>

                <View style={styles.filters}>
                    {TYPE_FILTERS.map((filter) => {
                        const selected = typeFilter === filter;

                        return (
                            <Pressable
                                key={filter}
                                onPress={() => setTypeFilter(filter)}
                                style={[
                                    styles.filterButton,
                                    selected && styles.selectedFilter,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.filterText,
                                        selected && styles.selectedFilterText,
                                    ]}
                                >
                                    {FILTER_LABELS[filter][language]}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <Text style={styles.sectionTitle}>
                    {isNepali ? 'मिति' : 'Date Range'}
                </Text>

                <View style={styles.filters}>
                    {DATE_FILTERS.map((filter) => {
                        const selected = dateFilter === filter;

                        return (
                            <Pressable
                                key={filter}
                                onPress={() => setDateFilter(filter)}
                                style={[
                                    styles.filterButton,
                                    selected && styles.selectedFilter,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.filterText,
                                        selected && styles.selectedFilterText,
                                    ]}
                                >
                                    {DATE_LABELS[filter][language]}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                {error ? (
                    <View style={styles.errorContainer}>
                        <Text style={styles.errorText}>
                            {isNepali
                                ? 'कारोबार लोड गर्न सकिएन।'
                                : 'Could not load transactions.'}
                        </Text>

                        <Pressable onPress={() => void reload()}>
                            <Text style={styles.retryText}>
                                {isNepali ? 'पुनः प्रयास' : 'Retry'}
                            </Text>
                        </Pressable>
                    </View>
                ) : null}

                {isLoading && transactions.length === 0 ? (
                    <ActivityIndicator
                        style={styles.initialLoading}
                        size="large"
                    />
                ) : (
                    <FlatList
                        data={transactions}
                        keyExtractor={(item) => item.entry.id}
                        renderItem={({ item }) => (
                            <TransactionRow
                                item={item}
                                language={language}
                                onPress={setSelectedEntry}
                            />
                            
                        )}
                        
                        contentContainerStyle={styles.listContent}
                        refreshControl={
                            <RefreshControl
                                refreshing={isRefreshing}
                                onRefresh={() => void refresh()}
                            />
                        }
                        ListEmptyComponent={
                            !error ? (
                                <Text style={styles.emptyText}>
                                    {emptyMessage}
                                </Text>
                            ) : undefined
                        }
                        ListFooterComponent={renderFooter}
                        onEndReached={() => {
                            if (hasMore) {
                                void loadMore();
                            }
                        }}
                        onEndReachedThreshold={0.4}
                    />

                )}
                {selectedEntry ? (
                    <TransactionCorrectionModal
                        key={selectedEntry.id}
                        visible={true}
                        originalEntry={selectedEntry}
                        onClose={() => setSelectedEntry(null)}
                        onSuccess={() => {
                            setSelectedEntry(null);
                            void refresh();
                        }}
                    />
                ) : null}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    container: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 12,
    },
    header: {
        marginBottom: 20,
    },
    backButton: {
        marginBottom: 12,
        alignSelf: 'flex-start',
    },
    backText: {
        color: '#2563EB',
        fontWeight: '600',
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#0F172A',
    },
    searchInput: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 13,
        fontSize: 15,
        color: '#0F172A',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#334155',
        marginBottom: 9,
        marginTop: 5,
    },
    filters: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 14,
    },
    filterButton: {
        backgroundColor: '#E2E8F0',
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 20,
    },
    selectedFilter: {
        backgroundColor: '#2563EB',
    },
    filterText: {
        color: '#334155',
        fontSize: 12,
        fontWeight: '600',
    },
    selectedFilterText: {
        color: '#FFFFFF',
    },
    listContent: {
        paddingBottom: 30,
        flexGrow: 1,
    },
    transactionCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    transactionInfo: {
        flex: 1,
        marginRight: 12,
    },
    personName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0F172A',
    },
    transactionMeta: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 5,
    },
    note: {
        fontSize: 13,
        color: '#475569',
        marginTop: 5,
    },
    correctionStatus: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    marginTop: 6,
},
    amount: {
        fontSize: 15,
        fontWeight: '700',
        color: '#0F172A',
    },
    emptyText: {
        textAlign: 'center',
        color: '#64748B',
        marginTop: 50,
    },
    initialLoading: {
        marginTop: 40,
    },
    footer: {
        padding: 20,
    },
    loadMoreButton: {
        padding: 16,
        alignItems: 'center',
    },
    loadMoreText: {
        color: '#2563EB',
        fontWeight: '700',
    },
    errorContainer: {
        padding: 12,
        backgroundColor: '#FEE2E2',
        borderRadius: 10,
        marginBottom: 12,
    },
    errorText: {
        color: '#991B1B',
    },
    retryText: {
        color: '#2563EB',
        fontWeight: '700',
        marginTop: 8,
    },
});
