import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { Account } from '../../../ledger/domain/entities/Account';
import type { VoiceAccountResolution } from '../../application/usecases/resolveVoiceTransactionAccount';
import { useLanguage } from '../../../../shared/localization/LanguageProvider';

type Props = {
  resolution: VoiceAccountResolution | null;
  selectedAccountId: string | null;
  newAccountName: string;
  newAccountPhone: string;
  onSelectAccount: (account: Account) => void;
  onCreateNewAccount: () => void;
  onUpdateName: (name: string) => void;
  onUpdatePhone: (phone: string) => void;
  onContinue: () => void;
  onCancel: () => void;
};

export function AccountResolutionSection({
  resolution,
  selectedAccountId,
  newAccountName,
  newAccountPhone,
  onSelectAccount,
  onCreateNewAccount,
  onUpdateName,
  onUpdatePhone,
  onContinue,
  onCancel,
}: Props) {
  const { t } = useLanguage();

  if (!resolution) return null;

  if (resolution.status === 'similar') {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{t('voiceSelectPerson')}</Text>
        {resolution.candidates.map((account) => (
          <Pressable
            key={account.id}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedAccountId === account.id }}
            onPress={() => onSelectAccount(account)}
            style={[
              styles.option,
              selectedAccountId === account.id && styles.selected,
            ]}
          >
            <Text style={styles.name}>{account.name}</Text>
            {account.phoneNumber ? (
              <Text style={styles.phone}>{account.phoneNumber}</Text>
            ) : null}
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={onCreateNewAccount}
          style={styles.createButton}
        >
          <Text style={styles.createText}>{t('voiceCreateDifferentPerson')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelButton}>
          <Text style={styles.cancelText}>{t('cancel')}</Text>
        </Pressable>
      </View>
    );
  }

  if (resolution.status === 'new') {
    const canContinue = newAccountName.trim().length > 0;

    return (
      <View style={styles.card}>
        <Text style={styles.title}>{t('voiceCreatePerson')}</Text>
        <Text style={styles.label}>{t('personName')} *</Text>
        <TextInput
          value={newAccountName}
          onChangeText={onUpdateName}
          autoCapitalize="words"
          returnKeyType="done"
          style={styles.input}
        />
        <Text style={styles.label}>{t('phoneNumberPlaceholder')}</Text>
        <TextInput
          value={newAccountPhone}
          onChangeText={onUpdatePhone}
          keyboardType="phone-pad"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!canContinue}
          onPress={onContinue}
          style={[styles.continueButton, !canContinue && styles.disabled]}
        >
          <Text style={styles.continueText}>{t('voiceConfirmPersonAndContinue')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelButton}>
          <Text style={styles.cancelText}>{t('cancel')}</Text>
        </Pressable>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 16,
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  label: { color: '#475569', fontSize: 14, marginBottom: 6, marginTop: 10 },
  option: {
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
    padding: 12,
  },
  selected: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  name: { color: '#0F172A', fontSize: 16 },
  phone: { color: '#64748B', marginTop: 3 },
  createButton: { marginTop: 12, paddingVertical: 10 },
  createText: { color: '#2563EB', fontWeight: '700' },
  continueButton: {
    alignItems: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 10,
    justifyContent: 'center',
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 12,
  },
  continueText: { color: '#FFFFFF', fontWeight: '700', textAlign: 'center' },
  disabled: { opacity: 0.45 },
  cancelButton: { marginTop: 8, paddingVertical: 10 },
  cancelText: { color: '#64748B', fontWeight: '700', textAlign: 'center' },
  input: {
    borderColor: '#CBD5E1',
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
  },
});
