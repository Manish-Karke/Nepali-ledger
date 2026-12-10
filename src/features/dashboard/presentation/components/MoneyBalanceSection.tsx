import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { MoneyAccountBalance } from '../../../money/application/usecases/getMoneyBalances';
import { formatPaisa } from '../../../../shared/utils/formatPaisa';

type Props = {
  combinedBalancePaisa: number | null;
  activeMoneyAccounts: MoneyAccountBalance[];
  archivedAccountsIncluded: boolean;
  unallocatedHistoricalBalancePaisa: number;
  hasConfirmedAccounts?: boolean;
  hasUnconfirmedAccounts?: boolean;
  onPressSetup?: () => void;
  isLoading: boolean;
  hasError: boolean;
  language: 'ne' | 'en';
  labels: {
    title: string;
    combined: string;
    accounts: string;
    cash: string;
    bank: string;
    setOpeningBalance: string;
    addBankAccount: string;
    archivedIncluded: string;
    unallocated: string;
    loading: string;
    unavailable: string;
    noAccounts: string;
  };
};

export function MoneyBalanceSection({
  combinedBalancePaisa,
  activeMoneyAccounts,
  archivedAccountsIncluded,
  unallocatedHistoricalBalancePaisa,
  hasConfirmedAccounts,
  hasUnconfirmedAccounts,
  onPressSetup,
  isLoading,
  hasError,
  language,
  labels,
}: Props) {
  if (combinedBalancePaisa === null) {
    if (isLoading) {
      return (
        <View style={styles.state} accessibilityRole="progressbar">
          <ActivityIndicator size="small" />
          <Text style={styles.mutedText}>{labels.loading}</Text>
        </View>
      );
    }

    if (hasError) {
      return (
        <View style={styles.state}>
          <Text style={styles.mutedText}>{labels.unavailable}</Text>
        </View>
      );
    }

    return null;
  }

  const anyConfirmed =
    hasConfirmedAccounts ??
    activeMoneyAccounts.some(
      ({ account }) => account.openingBalanceConfirmed,
    );
  const anyUnconfirmed =
    hasUnconfirmedAccounts ??
    activeMoneyAccounts.some(
      ({ account }) => !account.openingBalanceConfirmed,
    );

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{labels.title}</Text>

      <View style={styles.combinedCard}>
        <Text style={styles.combinedLabel}>{labels.combined}</Text>
        <Text
          style={
            anyConfirmed
              ? styles.combinedAmount
              : styles.combinedUnconfigured
          }
        >
          {anyConfirmed
            ? formatPaisa(combinedBalancePaisa, language)
            : labels.setOpeningBalance}
        </Text>
        {archivedAccountsIncluded ? (
          <Text style={styles.archivedNote}>
            {labels.archivedIncluded}
          </Text>
        ) : null}
      </View>

      <Text style={styles.accountsTitle}>{labels.accounts}</Text>
      {activeMoneyAccounts.length === 0 ? (
        <View style={styles.accountRow}>
          <Text style={styles.mutedText}>{labels.noAccounts}</Text>
        </View>
      ) : (
        activeMoneyAccounts.map(({ account, balancePaisa }) => {
          const isConfigured = account.openingBalanceConfirmed;
          const rowContent = (
            <View style={styles.accountRow}>
              <View style={styles.accountDetails}>
                <Text style={styles.accountName}>{account.name}</Text>
                <Text style={styles.accountType}>
                  {account.accountType === 'CASH' ? labels.cash : labels.bank}
                </Text>
              </View>
              <Text
                style={
                  isConfigured
                    ? styles.accountAmount
                    : styles.unconfiguredAmount
                }
              >
                {isConfigured
                  ? formatPaisa(balancePaisa, language)
                  : labels.setOpeningBalance}
              </Text>
            </View>
          );

          if (!isConfigured && onPressSetup) {
            return (
              <Pressable
                key={account.id}
                onPress={onPressSetup}
                accessibilityRole="button"
              >
                {rowContent}
              </Pressable>
            );
          }

          return <View key={account.id}>{rowContent}</View>;
        })
      )}

      {onPressSetup ? (
        <Pressable
          onPress={onPressSetup}
          accessibilityRole="button"
          style={
            anyUnconfirmed ? styles.setupButton : styles.secondarySetupButton
          }
        >
          <Text
            style={
              anyUnconfirmed
                ? styles.setupButtonText
                : styles.secondarySetupButtonText
            }
          >
            {anyUnconfirmed
              ? labels.setOpeningBalance
              : labels.addBankAccount}
          </Text>
        </Pressable>
      ) : null}

      {unallocatedHistoricalBalancePaisa !== 0 ? (
        <View style={styles.unallocatedCard}>
          <Text style={styles.unallocatedLabel}>{labels.unallocated}</Text>
          <Text style={styles.unallocatedAmount}>
            {formatPaisa(unallocatedHistoricalBalancePaisa, language)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    color: '#0F172A',
  },
  combinedCard: {
    backgroundColor: '#0F766E',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  combinedLabel: {
    color: '#CCFBF1',
    fontSize: 15,
    fontWeight: '600',
  },
  combinedAmount: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 8,
  },
  combinedUnconfigured: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 8,
  },
  archivedNote: {
    color: '#CCFBF1',
    fontSize: 13,
    marginTop: 10,
  },
  accountsTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 8,
    color: '#0F172A',
  },
  accountRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  accountDetails: {
    flex: 1,
  },
  accountName: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  accountType: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  accountAmount: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'right',
  },
  unconfiguredAmount: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  setupButton: {
    backgroundColor: '#0F766E',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  setupButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondarySetupButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 13,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  secondarySetupButtonText: {
    color: '#0F766E',
    fontSize: 14,
    fontWeight: '700',
  },
  unallocatedCard: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  unallocatedLabel: {
    color: '#475569',
    fontSize: 13,
  },
  unallocatedAmount: {
    color: '#334155',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },
  state: {
    minHeight: 88,
    marginTop: 24,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  mutedText: {
    color: '#64748B',
    textAlign: 'center',
  },
});
