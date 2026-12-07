
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Crypto from 'expo-crypto';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import { createTransactionDraftUseCase } from '../features/ledger/application/usecases/createTransactionDraft';
import type { TransactionType } from '../features/ledger/domain/types/TransactionType';
import type { Account } from '../features/ledger/domain/entities/Account';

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
  { value: 'REPAYMENT_RECEIVED', labelKey: 'transactionRepaymentReceived' },
  { value: 'REPAYMENT_MADE', labelKey: 'transactionRepaymentMade' },
];

const createDraft = createTransactionDraftUseCase({
  generateId: () => Crypto.randomUUID(),
  getCurrentTime: () => Date.now(),
});

export default function AddTransactionScreen() {
  const { getAccounts } = useAppDependencies();
  const { t } = useLanguage();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<TransactionType>('LENT');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadPeople() {
        setIsLoading(true);
        setLoadFailed(false);

        try {
          const result = await getAccounts();

          if (active) {
            setAccounts(result);

            setAccountId((currentId) =>
              currentId && result.some((item) => item.id === currentId)
                ? currentId
                : null,
            );
          }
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

      void loadPeople();

      return () => {
        active = false;
      };
    }, [getAccounts]),
  );

  function handleReview() {
    const selectedAccount =
      accounts.find((account) => account.id === accountId) ?? null;

    const result = createDraft({
      account: selectedAccount,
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
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← {t('back')}</Text>
        </Pressable>

        <Text style={styles.title}>{t('addTransaction')}</Text>
      </View>

      <View style={styles.peopleHeader}>
        <Text style={styles.label}>{t('selectPerson')}</Text>

        <Pressable onPress={() => router.push('/people')}>
          <Text style={styles.link}>{t('peopleTitle')}</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" />
      ) : loadFailed ? (
        <Pressable onPress={() => router.replace('/add-transaction')}>
          <Text style={styles.error}>{t('personLoadFailed')}</Text>
        </Pressable>
      ) : accounts.length === 0 ? (
        <View style={styles.empty}>
          <Text>{t('noPeople')}</Text>

          <Pressable
            style={styles.addPersonButton}
            onPress={() => router.push('/add-person')}
          >
            <Text style={styles.buttonText}>{t('addPerson')}</Text>
          </Pressable>
        </View>
      ) : (
        accounts.map((account) => (
          <Pressable
            key={account.id}
            onPress={() => setAccountId(account.id)}
            style={[
              styles.accountOption,
              accountId === account.id && styles.selectedOption,
            ]}
          >
            <Text style={styles.accountName}>{account.name}</Text>

            {accountId === account.id && (
              <Text style={styles.selectedMark}>✓</Text>
            )}
          </Pressable>
        ))
      )}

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

      <Text style={styles.label}>{t('amount')}</Text>

      <TextInput
        value={amount}
        onChangeText={setAmount}
        placeholder="500"
        keyboardType="decimal-pad"
        style={styles.input}
      />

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
          (isLoading || loadFailed || accounts.length === 0) &&
            styles.disabled,
        ]}
        onPress={handleReview}
        disabled={isLoading || loadFailed || accounts.length === 0}
      >
        <Text style={styles.buttonText}>{t('reviewTransaction')}</Text>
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
    justifyContent: 'space-between',
  },
  accountName: {
    fontSize: 16,
  },
  selectedMark: {
    color: '#2563EB',
    fontWeight: '700',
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
  selectedOption: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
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
  addPersonButton: {
    backgroundColor: '#2563EB',
    padding: 13,
    borderRadius: 10,
    marginTop: 16,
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
