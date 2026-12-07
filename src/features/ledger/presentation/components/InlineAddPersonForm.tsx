
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  onSave: (input: {
    name: string;
    phoneNumber: string | null;
  }) => Promise<void>;
  onCancel: () => void;
};

export function InlineAddPersonForm({ onSave, onCancel }: Props) {
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Please enter a person name.');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);

      await onSave({
        name: name.trim(),
        phoneNumber: phoneNumber.trim() || null,
      });
    } catch {
      setError('Could not save this person. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Add Person</Text>

      <TextInput
        style={styles.input}
        placeholder="Person name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
      />

      <TextInput
        style={styles.input}
        placeholder="Phone number (optional)"
        value={phoneNumber}
        onChangeText={setPhoneNumber}
        keyboardType="phone-pad"
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.actions}>
        <Pressable onPress={onCancel} style={styles.cancelButton}>
          <Text>Cancel</Text>
        </Pressable>

        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={styles.saveButton}
        >
          <Text style={styles.saveText}>
            {isSaving ? 'Saving...' : 'Save Person'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    gap: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  error: {
    color: '#DC2626',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelButton: {
    padding: 12,
  },
  saveButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    padding: 12,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
