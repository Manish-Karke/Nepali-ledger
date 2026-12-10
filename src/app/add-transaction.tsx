
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from 'expo-router';
import * as Crypto from 'expo-crypto';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import { createTransactionDraftUseCase } from '../features/ledger/application/usecases/createTransactionDraft';
import { InlineAddPersonForm } from '../features/ledger/presentation/components/InlineAddPersonForm';

import type { TransactionType } from '../features/ledger/domain/types/TransactionType';
import type { Account } from '../features/ledger/domain/entities/Account';
import type { MoneyAccount } from '../features/money/domain/entities/MoneyAccount';

const MAX_VISIBLE_ACCOUNTS = 3;

const TRANSACTION_TYPES: {
  value: TransactionType;
  labelKey:
    | 'transactionLent'
    | 'transactionBorrowed'
    | 'transactionRepaymentReceived'
    | 'transactionRepaymentMade';
}[] = [
  { value: 'LENT', labelKey: 'transactionLent' },
  { value: 'BORROWED', labelKey: 'transactionBorrowed' },
  {
    value: 'REPAYMENT_RECEIVED',
    labelKey: 'transactionRepaymentReceived',
  },
  {
    value: 'REPAYMENT_MADE',
    labelKey: 'transactionRepaymentMade',
  },
];

const createDraft = createTransactionDraftUseCase({
  generateId: () => Crypto.randomUUID(),
  getCurrentTime: () => Date.now(),
});

export default function AddTransactionScreen() {
  const { accountId: routeAccountId } =
    useLocalSearchParams<{ accountId?: string }>();

  const requestedAccountId = Array.isArray(routeAccountId)
    ? routeAccountId[0]
    : routeAccountId;

  const { getAccounts, createAccount, getMoneyAccounts } =
    useAppDependencies();
  const { t } = useLanguage();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [moneyAccounts, setMoneyAccounts] = useState<MoneyAccount[]>([]);
  const [moneyAccountId, setMoneyAccountId] = useState<string | null>(null);

  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('LENT');
  const [note, setNote] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showAddPerson, setShowAddPerson] = useState(false);

  // Load accounts whenever this screen becomes active.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        setIsLoading(true);
        setLoadFailed(false);

        try {
          const [result, loadedMoneyAccounts] = await Promise.all([
            getAccounts(),
            getMoneyAccounts(),
          ]);

          if (!active) return;

          setAccounts(result);
          setMoneyAccounts(loadedMoneyAccounts);

          setMoneyAccountId((currentMoneyAccountId) => {
            if (
              currentMoneyAccountId &&
              loadedMoneyAccounts.some(
                (account) => account.id === currentMoneyAccountId,
              )
            ) {
              return currentMoneyAccountId;
            }
            return (
              loadedMoneyAccounts.find((account) => account.isDefault)?.id ??
              loadedMoneyAccounts[0]?.id ??
              null
            );
          });

          setAccountId((currentId) => {
            // Preselect the person passed from Person Details.
            if (
              requestedAccountId &&
              result.some(
                (account) => account.id === requestedAccountId,
              )
            ) {
              return requestedAccountId;
            }

            // Otherwise preserve the current selection.
            return currentId &&
              result.some((account) => account.id === currentId)
              ? currentId
              : null;
          });
        } catch (cause) {
          console.error('Loading transaction accounts failed:', cause);

          if (active) {
            setLoadFailed(true);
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
    }, [getAccounts, getMoneyAccounts, requestedAccountId]),
  );

  // Keep the selected person visible within the maximum of three.
  const visibleAccounts = useMemo(() => {
    const selectedAccount = accounts.find(
      (account) => account.id === accountId,
    );

    if (!selectedAccount) {
      return accounts.slice(0, MAX_VISIBLE_ACCOUNTS);
    }

    const otherAccounts = accounts.filter(
      (account) => account.id !== selectedAccount.id,
    );

    return [
      selectedAccount,
      ...otherAccounts.slice(0, MAX_VISIBLE_ACCOUNTS - 1),
    ];
  }, [accounts, accountId]);

  // Create a person directly from this screen.
  const handleCreatePerson = async (input: {
    name: string;
    phoneNumber: string | null;
  }) => {
    const result = await createAccount(input);

    if (!result.success) {
      throw new Error(result.error);
    }

    // Reload the latest accounts from SQLite.
    const updatedAccounts = await getAccounts();

    setAccounts(updatedAccounts);

    // Automatically select the newly created person.
    setAccountId(result.account.id);

    setShowAddPerson(false);
    setError(null);
  };

  // Retry loading accounts.
  const handleRetry = async () => {
    setIsLoading(true);
    setLoadFailed(false);

    try {
      const [result, loadedMoneyAccounts] = await Promise.all([
        getAccounts(),
        getMoneyAccounts(),
      ]);

      setAccounts(result);
      setMoneyAccounts(loadedMoneyAccounts);

      setMoneyAccountId((currentMoneyAccountId) => {
        if (
          currentMoneyAccountId &&
          loadedMoneyAccounts.some(
            (account) => account.id === currentMoneyAccountId,
          )
        ) {
          return currentMoneyAccountId;
        }
        return (
          loadedMoneyAccounts.find((account) => account.isDefault)?.id ??
          loadedMoneyAccounts[0]?.id ??
          null
        );
      });

      setAccountId((currentId) => {
        if (
          requestedAccountId &&
          result.some(
            (account) => account.id === requestedAccountId,
          )
        ) {
          return requestedAccountId;
        }

        return currentId &&
          result.some((account) => account.id === currentId)
          ? currentId
          : null;
      });
    } catch (cause) {
      console.error('Retrying account loading failed:', cause);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  function handleReview() {
    const selectedAccount =
      accounts.find((account) => account.id === accountId) ?? null;
    const selectedMoneyAccount =
      moneyAccounts.find((account) => account.id === moneyAccountId) ?? null;

    const result = createDraft({
      account: selectedAccount,
      moneyAccountId: selectedMoneyAccount?.id ?? null,
      moneyAccountName: selectedMoneyAccount?.name ?? null,
      amount,
      type,
      note,
    });

    if (!result.success) {
      const messages: Record<string, string> = {
        ACCOUNT_REQUIRED: t('accountRequired'),
        INVALID_AMOUNT: t('invalidAmount'),
        INVALID_TRANSACTION_TYPE: t('invalidTransactionType'),
      };

      setError(messages[result.error] ?? t('invalidAmount'));
      return;
    }

    setError(null);

    router.push({
      pathname: '/confirm-transaction',
      params: {
        draft: JSON.stringify(result.draft),
      },
    });
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← {t('back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('addTransaction')}</Text>
      </View>

      {/* Person selection */}
      <View style={styles.peopleHeader}>
        <Text style={styles.label}>{t('selectPerson')}</Text>

        <Pressable onPress={() => router.push('/people')}>
          <Text style={styles.link}>{t('peopleTitle')}</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" />
      ) : loadFailed ? (
        <Pressable onPress={handleRetry} style={styles.empty}>
          <Text style={styles.error}>{t('personLoadFailed')}</Text>
          <Text style={styles.link}>{t('retry')}</Text>
        </Pressable>
      ) : (
        <>
          {visibleAccounts.map((account) => (
            <Pressable
              key={account.id}
              onPress={() => {
                setAccountId(account.id);
                setError(null);
              }}
              style={[
                styles.accountOption,
                accountId === account.id && styles.selectedOption,
              ]}
            >
              <View style={styles.accountDetails}>
                <Text style={styles.accountName}>
                  {account.name}
                </Text>

                {account.phoneNumber && (
                  <Text style={styles.phoneNumber}>
                    {account.phoneNumber}
                  </Text>
                )}
              </View>

              {accountId === account.id && (
                <Text style={styles.selectedMark}>✓</Text>
              )}
            </Pressable>
          ))}

          {!showAddPerson ? (
            <Pressable
              style={styles.addPersonButton}
              onPress={() => setShowAddPerson(true)}
            >
              <Text style={styles.addPersonText}>
                + {t('addPerson')}
              </Text>
            </Pressable>
          ) : (
            <InlineAddPersonForm
              onSave={handleCreatePerson}
              onCancel={() => setShowAddPerson(false)}
            />
          )}
        </>
      )}

      {/* Transaction type */}
      <Text style={styles.label}>{t('transactionType')}</Text>

      <View style={styles.typeGrid}>
        {TRANSACTION_TYPES.map((item) => (
          <Pressable
            key={item.value}
            onPress={() => setType(item.value)}
            style={[
              styles.typeOption,
              type === item.value && styles.selectedOption,
            ]}
          >
            <Text>{t(item.labelKey)}</Text>
          </Pressable>
        ))}
      </View>

      {/* Money account */}
      <Text style={styles.label}>{t('moneyAccountLabel')}</Text>

      {moneyAccounts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.error}>{t('noActiveMoneyAccount')}</Text>
        </View>
      ) : (
        <View style={styles.moneyAccountList}>
          {moneyAccounts.map((moneyAccount) => (
            <Pressable
              key={moneyAccount.id}
              onPress={() => {
                setMoneyAccountId(moneyAccount.id);
                setError(null);
              }}
              style={[
                styles.accountOption,
                moneyAccountId === moneyAccount.id && styles.selectedOption,
              ]}
            >
              <View style={styles.accountDetails}>
                <Text style={styles.accountName}>
                  {moneyAccount.name}
                </Text>
                <Text style={styles.phoneNumber}>
                  {moneyAccount.accountType === 'CASH'
                    ? t('cashAccountType')
                    : t('bankAccountType')}
                </Text>
              </View>

              {moneyAccountId === moneyAccount.id && (
                <Text style={styles.selectedMark}>✓</Text>
              )}
            </Pressable>
          ))}
        </View>
      )}

      {/* Amount */}
      <Text style={styles.label}>{t('amount')}</Text>

      <TextInput
        value={amount}
        onChangeText={setAmount}
        placeholder="500"
        keyboardType="decimal-pad"
        style={styles.input}
      />

      {/* Note */}
      <Text style={styles.label}>{t('note')}</Text>

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t('notePlaceholder')}
        style={[styles.input, styles.noteInput]}
        multiline
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable
        style={[
          styles.button,
          (isLoading || loadFailed || !accountId) && styles.disabled,
        ]}
        onPress={handleReview}
        disabled={isLoading || loadFailed || !accountId}
      >
        <Text style={styles.buttonText}>
          {t('reviewTransaction')}
        </Text>
      </Pressable>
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
  header: {
    marginBottom: 28,
  },
  back: {
    color: '#2563EB',
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  peopleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 22,
    marginBottom: 10,
  },
  link: {
    color: '#2563EB',
    fontWeight: '600',
  },
  accountOption: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accountDetails: {
    flex: 1,
    gap: 4,
  },
  accountName: {
    fontSize: 16,
    fontWeight: '500',
  },
  phoneNumber: {
    color: '#64748B',
    fontSize: 13,
  },
  selectedMark: {
    color: '#2563EB',
    fontWeight: '700',
  },
  selectedOption: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  addPersonButton: {
    paddingVertical: 14,
  },
  addPersonText: {
    color: '#2563EB',
    fontWeight: '600',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  typeOption: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 10,
  },
  moneyAccountList: {
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 15,
    fontSize: 17,
  },
  noteInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  empty: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    alignItems: 'center',
  },
  error: {
    color: '#DC2626',
    marginTop: 12,
  },
  button: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 30,
  },
  disabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
