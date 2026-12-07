
import { router } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

export default function AddPersonScreen() {
  const { createAccount } = useAppDependencies();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    if (isSaving) return;

    if (!name.trim()) {
      Alert.alert(t('personName'), t('personNamePlaceholder'));
      return;
    }

    setIsSaving(true);

    try {
      const result = await createAccount({ name });

      if (!result.success) {
        Alert.alert(t('addPerson'), t('personNamePlaceholder'));
        return;
      }

      Alert.alert(t('addPerson'), t('personCreated'), [
        {
          text: 'OK',
          onPress: () => router.replace('/people'),
        },
      ]);
    } catch (error) {
      console.error('Create account failed:', error);
      Alert.alert(t('addPerson'), t('personLoadFailed'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>← {t('peopleTitle')}</Text>
      </Pressable>

      <Text style={styles.title}>{t('addPerson')}</Text>

      <Text style={styles.label}>{t('personName')}</Text>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('personNamePlaceholder')}
        style={styles.input}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => void handleSave()}
        maxLength={100}
      />

      <Pressable
        style={[styles.button, isSaving && styles.disabled]}
        onPress={() => void handleSave()}
        disabled={isSaving}
      >
        <Text style={styles.buttonText}>
          {isSaving ? '...' : t('savePerson')}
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
  back: {
    color: '#2563EB',
    marginBottom: 28,
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    marginBottom: 30,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 16,
    fontSize: 17,
  },
  button: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
    marginTop: 24,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
