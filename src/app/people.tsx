
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import type { Account } from '@/features/ledger/domain/entities/Account';

export default function PeopleScreen() {
  const { getAccounts } = useAppDependencies();
  const { t } = useLanguage();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadAccounts = useCallback(async () => {
    setError(false);
    setIsLoading(true);

    try {
      const result = await getAccounts();
      setAccounts(result);
    } catch (cause) {
      console.error('Loading people failed:', cause);
      setError(true);
    } finally {
      setIsLoading(false);
    }
  }, [getAccounts]);

  useFocusEffect(
    useCallback(() => {
      void loadAccounts();
    }, [loadAccounts]),
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('peopleTitle')}</Text>

        <Pressable
          style={styles.addButton}
          onPress={() => router.push('/add-person')}
        >
          <Text style={styles.addButtonText}>+ {t('addPerson')}</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" />
      ) : error ? (
        <Pressable onPress={() => void loadAccounts()}>
          <Text style={styles.error}>{t('personLoadFailed')}</Text>
        </Pressable>
      ) : accounts.length === 0 ? (
        <Text style={styles.empty}>{t('noPeople')}</Text>
      ) : (
        <ScrollView>
          {accounts.map((account) => (
            <View key={account.id} style={styles.personCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {account.name.charAt(0)}
                </Text>
              </View>

              <Text style={styles.personName}>{account.name}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      <Pressable
        style={styles.transactionButton}
        onPress={() => router.push('/add-transaction')}
      >
        <Text style={styles.transactionButtonText}>
          {t('addTransaction')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 20,
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
  },
  addButton: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    padding: 12,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  personCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  personName: {
    fontSize: 16,
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    marginTop: 60,
    color: '#64748B',
  },
  error: {
    textAlign: 'center',
    color: '#DC2626',
    padding: 20,
  },
  transactionButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
    marginTop: 16,
  },
  transactionButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
