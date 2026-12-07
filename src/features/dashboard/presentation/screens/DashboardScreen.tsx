import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLanguage } from '../../../../shared/localization/LanguageProvider';
import { RecentTransactionItem } from '../components/RecentTransactionItem';
import { SummaryCard } from '../components/SummaryCard';
import { useDashboardViewModel } from '../viewmodels/useDashboardViewModel';

export default function DashboardScreen() {
  const { language, setLanguage, t } = useLanguage();
  const { summary, recentTransactions, isLoading } =
    useDashboardViewModel();

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
      <Text style={styles.heading}>{t('dashboard')}</Text>

      <SummaryCard
        title={t('totalLent')}
        amountPaisa={summary.totalLentPaisa}
      />
      <SummaryCard
        title={t('totalBorrowed')}
        amountPaisa={summary.totalBorrowedPaisa}
      />
      <SummaryCard
        title={t('people')}
        value={String(summary.peopleCount)}
      />

      <Text style={styles.heading}>{t('recentTransactions')}</Text>

      {isLoading ? (
        <Text style={styles.emptyText}>...</Text>
      ) : recentTransactions.length === 0 ? (
        <Text style={styles.emptyText}>{t('recentTransactions')}</Text>
      ) : (
        recentTransactions.map((transaction) => (
          <RecentTransactionItem
            key={transaction.id}
            transaction={transaction}
          />
        ))
      )}

      <Pressable
        style={styles.addButton}
        onPress={() => router.push('/add-transaction')}
      >
        <Text style={styles.addButtonText}>
          + {t('addTransaction')}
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
    paddingTop: 60,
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
  emptyText: {
    color: '#64748B',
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
