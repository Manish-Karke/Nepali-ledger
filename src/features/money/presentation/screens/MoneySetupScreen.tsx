import { router } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useLanguage } from '@/shared/localization/LanguageProvider';
import { formatPaisa } from '@/shared/utils/formatPaisa';
import {
  useMoneySetupViewModel,
  type MoneySetupErrorCode,
} from '../viewmodels/useMoneySetupViewModel';

function getErrorMessage(
  errorCode: MoneySetupErrorCode | null,
  t: ReturnType<typeof useLanguage>['t'],
): string | null {
  switch (errorCode) {
    case null:
      return null;
    case 'LOAD_FAILED':
      return t('moneyBalanceUnavailable');
    case 'INVALID_CASH_BALANCE':
      return t('invalidCashBalance');
    case 'INVALID_BANK_NAME':
      return t('invalidBankName');
    case 'INVALID_BANK_BALANCE':
      return t('invalidBankBalance');
    case 'AT_LEAST_ONE_NEW_BANK_REQUIRED':
      return t('atLeastOneNewBankRequired');
    case 'OPENING_BALANCE_ALREADY_CONFIRMED':
      return t('moneySetupAlreadyConfirmed');
    case 'SAVE_FAILED':
      return t('moneySetupSaveFailed');
  }
}

export default function MoneySetupScreen() {
  const { language, t } = useLanguage();
  const {
    defaultCashAccount,
    existingBankAccounts,
    isCashAlreadyConfirmed,
    cashBalanceText,
    bankDrafts,
    parsedCashBalancePaisa,
    parsedBankDrafts,
    combinedOpeningBalancePaisa,
    isLoading,
    isSaving,
    errorCode,
    loadAccounts,
    updateCashBalanceText,
    addBankDraft,
    removeBankDraft,
    updateBankDraftName,
    updateBankDraftBalance,
    submit,
  } = useMoneySetupViewModel();

  const errorMessage = getErrorMessage(errorCode, t);

  async function handleConfirm() {
    const saved = await submit();
    if (saved) {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← {t('back')}</Text>
      </Pressable>

      <Text style={styles.title}>{t('moneySetupTitle')}</Text>
      <Text style={styles.subtitle}>{t('moneySetupSubtitle')}</Text>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" />
          <Text style={styles.mutedText}>{t('moneyBalanceLoading')}</Text>
        </View>
      ) : (
        <>
          {isCashAlreadyConfirmed ? (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                {t('existingConfiguredAccounts')}
              </Text>
              {defaultCashAccount ? (
                <View style={styles.existingRow}>
                  <View>
                    <Text style={styles.accountName}>
                      {defaultCashAccount.name}
                    </Text>
                    <Text style={styles.accountMeta}>
                      {t('cashAccountType')} •{' '}
                      {t('openingBalanceConfirmedBadge')}
                    </Text>
                  </View>
                  <Text style={styles.existingAmount}>
                    {formatPaisa(
                      defaultCashAccount.openingBalancePaisa,
                      language,
                    )}
                  </Text>
                </View>
              ) : null}

              {existingBankAccounts.map((bank) => (
                <View key={bank.id} style={styles.existingRow}>
                  <View>
                    <Text style={styles.accountName}>{bank.name}</Text>
                    <Text style={styles.accountMeta}>
                      {t('bankAccountType')}
                      {bank.openingBalanceConfirmed
                        ? ` • ${t('openingBalanceConfirmedBadge')}`
                        : ''}
                    </Text>
                  </View>
                  <Text style={styles.existingAmount}>
                    {bank.openingBalanceConfirmed
                      ? formatPaisa(bank.openingBalancePaisa, language)
                      : t('setOpeningBalance')}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{t('cashSectionTitle')}</Text>
              <Text style={styles.accountName}>
                {defaultCashAccount?.name ?? t('cashAccountType')}
              </Text>
              <Text style={styles.label}>{t('openingBalanceLabel')}</Text>
              <TextInput
                value={cashBalanceText}
                onChangeText={updateCashBalanceText}
                placeholder={t('openingBalancePlaceholder')}
                keyboardType="decimal-pad"
                style={styles.input}
                accessibilityLabel={`${t('cashSectionTitle')} ${t('openingBalanceLabel')}`}
              />
            </View>
          )}

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {t('bankAccountsSectionTitle')}
            </Text>

            {bankDrafts.map((draft, index) => (
              <View key={draft.key} style={styles.bankDraftCard}>
                <View style={styles.bankDraftHeader}>
                  <Text style={styles.bankIndexTitle}>
                    {t('bankAccountType')} #{index + 1}
                  </Text>
                  <Pressable
                    onPress={() => removeBankDraft(draft.key)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.removeText}>
                      {t('removeBankAccount')}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.label}>{t('bankNameLabel')}</Text>
                <TextInput
                  value={draft.name}
                  onChangeText={(value) =>
                    updateBankDraftName(draft.key, value)
                  }
                  placeholder={t('bankNamePlaceholder')}
                  style={styles.input}
                  autoCapitalize="words"
                />

                <Text style={styles.label}>{t('openingBalanceLabel')}</Text>
                <TextInput
                  value={draft.balanceText}
                  onChangeText={(value) =>
                    updateBankDraftBalance(draft.key, value)
                  }
                  placeholder={t('openingBalancePlaceholder')}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>
            ))}

            <Pressable
              onPress={addBankDraft}
              style={styles.addBankButton}
              accessibilityRole="button"
            >
              <Text style={styles.addBankText}>
                {bankDrafts.length === 0
                  ? t('addBankAccount')
                  : t('addAnotherBankAccount')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.reviewCard}>
            <Text style={styles.sectionTitle}>
              {t('reviewOpeningBalances')}
            </Text>

            {defaultCashAccount ? (
              <View style={styles.reviewRow}>
                <Text style={styles.reviewName}>{defaultCashAccount.name}</Text>
                <Text style={styles.reviewAmount}>
                  {parsedCashBalancePaisa !== null
                    ? formatPaisa(parsedCashBalancePaisa, language)
                    : t('setOpeningBalance')}
                </Text>
              </View>
            ) : null}

            {isCashAlreadyConfirmed
              ? existingBankAccounts.map((bank) => (
                  <View key={bank.id} style={styles.reviewRow}>
                    <Text style={styles.reviewName}>{bank.name}</Text>
                    <Text style={styles.reviewAmount}>
                      {bank.openingBalanceConfirmed
                        ? formatPaisa(bank.openingBalancePaisa, language)
                        : t('setOpeningBalance')}
                    </Text>
                  </View>
                ))
              : null}

            {parsedBankDrafts.map((bank, index) => (
              <View key={bank.key} style={styles.reviewRow}>
                <Text style={styles.reviewName}>
                  {bank.name || `${t('bankAccountType')} #${index + 1}`}
                </Text>
                <Text style={styles.reviewAmount}>
                  {bank.balancePaisa !== null
                    ? formatPaisa(bank.balancePaisa, language)
                    : t('setOpeningBalance')}
                </Text>
              </View>
            ))}

            <View style={styles.combinedRow}>
              <Text style={styles.combinedLabel}>
                {t('combinedOpeningBalance')}
              </Text>
              <Text style={styles.combinedValue}>
                {combinedOpeningBalancePaisa !== null
                  ? formatPaisa(combinedOpeningBalancePaisa, language)
                  : '—'}
              </Text>
            </View>
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
              {errorCode === 'LOAD_FAILED' ? (
                <Pressable onPress={() => void loadAccounts()}>
                  <Text style={styles.retryText}>{t('retry')}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <Pressable
            onPress={() => void handleConfirm()}
            disabled={isSaving || errorCode === 'LOAD_FAILED'}
            style={[
              styles.confirmButton,
              (isSaving || errorCode === 'LOAD_FAILED') && styles.disabled,
            ]}
            accessibilityRole="button"
          >
            <Text style={styles.confirmButtonText}>
              {isSaving ? t('saving') : t('confirmOpeningBalances')}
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
    paddingBottom: 40,
  },
  back: {
    color: '#2563EB',
    fontWeight: '600',
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20,
  },
  loadingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    color: '#64748B',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 10,
  },
  accountName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  accountMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  existingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  existingAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F766E',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#0F172A',
  },
  bankDraftCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  bankDraftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bankIndexTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  removeText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  addBankButton: {
    borderWidth: 1.5,
    borderColor: '#2563EB',
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  addBankText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 14,
  },
  reviewCard: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  reviewName: {
    fontSize: 14,
    color: '#134E4A',
  },
  reviewAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#134E4A',
  },
  combinedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#99F6E4',
  },
  combinedLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F766E',
  },
  combinedValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F766E',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#991B1B',
    fontSize: 14,
    fontWeight: '500',
  },
  retryText: {
    color: '#2563EB',
    fontWeight: '700',
    marginTop: 8,
  },
  confirmButton: {
    backgroundColor: '#0F766E',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.55,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
