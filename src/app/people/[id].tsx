
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import type { PersonDetails } from '@/features/ledger/application/usecases/getPersonDetails';
import type { LedgerEntry } from '@/features/ledger/domain/entities/LedgerEntry';
import { translations } from '@/shared/localization/translations';

function formatMoney(amountPaisa: number): string {
  return `रु ${Math.abs(amountPaisa / 100).toFixed(2)}`;
}

function getTransactionLabel(
  type: LedgerEntry['type'],
  t: (key: keyof typeof translations.ne) => string,
): string {
  const labels = {
    LENT: 'transactionLent',
    BORROWED: 'transactionBorrowed',
    REPAYMENT_RECEIVED: 'transactionRepaymentReceived',
    REPAYMENT_MADE: 'transactionRepaymentMade',
  } as const;

  return t(labels[type]);
}

export default function PersonDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accountId = Array.isArray(id) ? id[0] : id;

  const { getPersonDetails } = useAppDependencies();
  const { t } = useLanguage();

  const [details, setDetails] = useState<PersonDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        if (!accountId) {
          setError(t('personNotFound'));
          setIsLoading(false);
          return;
        }

        setIsLoading(true);
        setError(null);

        try {
          const result = await getPersonDetails({ accountId });

          if (!active) return;

          if (!result.success) {
            setDetails(null);
            setError(t('personNotFound'));
            return;
          }

          setDetails(result.data);
        } catch (cause) {
          console.error('Loading person details failed:', cause);

          if (active) {
            setError(t('personLoadFailed'));
          }
        } finally {
          if (active) {
            setIsLoading(false);
          }
        }
      }

      void load();

      return () => {
        active = false;
      };
    }, [accountId, getPersonDetails, t]),
  );

  const handleAddTransaction = () => {
    if (!details) return;

    router.push({
      pathname: '/add-transaction',
      params: {
        accountId: details.account.id,
      },
    });
  };

  const balance = details?.outstandingBalancePaisa ?? 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← {t('back')}</Text>
      </Pressable>

      {isLoading ? (
        <ActivityIndicator size="large" />
      ) : error || !details ? (
        <View style={styles.empty}>
          <Text style={styles.error}>
            {error ?? t('personNotFound')}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <Text style={styles.title}>{details.account.name}</Text>

            {details.account.phoneNumber && (
              <Text style={styles.phone}>
                {details.account.phoneNumber}
              </Text>
            )}
          </View>

          <View style={styles.balanceCard}>
            <Text style={styles.cardLabel}>
              {t('netOutstanding')}
            </Text>

            <Text
              style={[
                styles.balance,
                balance > 0
                  ? styles.positive
                  : balance < 0
                    ? styles.negative
                    : styles.neutral,
              ]}
            >
              {balance < 0 ? '−' : balance > 0 ? '+' : ''}
              {formatMoney(balance)}
            </Text>

            <Text style={styles.balanceDescription}>
              {balance > 0
                ? t('owesYou')
                : balance < 0
                  ? t('youOwe')
                  : t('settled')}
            </Text>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>{t('totalLent')}</Text>
              <Text style={styles.summaryAmount}>
                {formatMoney(details.totalLentPaisa)}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>
                {t('totalBorrowed')}
              </Text>
              <Text style={styles.summaryAmount}>
                {formatMoney(details.totalBorrowedPaisa)}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>
                {t('totalRepaymentReceived')}
              </Text>
              <Text style={styles.summaryAmount}>
                {formatMoney(details.totalRepaymentReceivedPaisa)}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.cardLabel}>
                {t('totalRepaymentMade')}
              </Text>
              <Text style={styles.summaryAmount}>
                {formatMoney(details.totalRepaymentMadePaisa)}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>
            {t('transactionHistory')}
          </Text>

          {details.entries.length === 0 ? (
            <View style={styles.empty}>
              <Text>{t('noTransactions')}</Text>
            </View>
          ) : (
            details.entries.map((entry) => {
              const isPositive =
                entry.type === 'LENT' ||
                entry.type === 'REPAYMENT_MADE';

              return (
                <View key={entry.id} style={styles.transactionCard}>
                  <View style={styles.transactionDetails}>
                    <Text style={styles.transactionTitle}>
                      {getTransactionLabel(entry.type, t)}
                    </Text>

                    <Text style={styles.transactionDate}>
                      {new Date(entry.occurredAt).toLocaleDateString()}
                    </Text>

                    {entry.note && (
                      <Text style={styles.note}>{entry.note}</Text>
                    )}
                  </View>

                  <Text
                    style={[
                      styles.transactionAmount,
                      isPositive ? styles.positive : styles.negative,
                    ]}
                  >
                    {isPositive ? '+' : '−'}
                    {formatMoney(entry.amountPaisa)}
                  </Text>
                </View>
              );
            })
          )}

          <Pressable
            style={styles.addButton}
            onPress={handleAddTransaction}
          >
            <Text style={styles.addButtonText}>
              + {t('addTransaction')}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
    padding: 20,
    paddingTop: 55,
  },
  back: {
    color: '#2563EB',
    marginBottom: 24,
  },
  header: {
    marginBottom: 22,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  phone: {
    color: '#64748B',
    marginTop: 6,
  },
  balanceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    marginBottom: 12,
  },
  cardLabel: {
    color: '#64748B',
    fontSize: 13,
    marginBottom: 9,
  },
  balance: {
    fontSize: 27,
    fontWeight: '700',
  },
  balanceDescription: {
    color: '#64748B',
    marginTop: 6,
  },
  positive: {
    color: '#15803D',
  },
  negative: {
    color: '#DC2626',
  },
  neutral: {
    color: '#334155',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  summaryCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
  },
  summaryAmount: {
    fontSize: 17,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 12,
  },
  transactionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  transactionDetails: {
    flex: 1,
    gap: 5,
  },
  transactionTitle: {
    fontWeight: '600',
    fontSize: 15,
  },
  transactionDate: {
    color: '#64748B',
    fontSize: 12,
  },
  note: {
    color: '#64748B',
    fontSize: 13,
  },
  transactionAmount: {
    fontWeight: '700',
    fontSize: 15,
  },
  empty: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  error: {
    color: '#DC2626',
  },
  addButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 30,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
