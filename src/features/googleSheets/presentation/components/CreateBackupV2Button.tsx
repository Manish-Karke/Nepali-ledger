import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useCreateBackupV2ViewModel } from '../viewmodels/useCreateBackupV2ViewModel';

/**
 * Temporary manual action for creating the first complete V2 snapshot.
 * Mount this inside the Google Sheets backup settings section.
 */
export function CreateBackupV2Button() {
    const {
        readiness,
        canCreate,
        isCreating,
        hasCompleted,
        error,
        createFullRecoveryBackup,
    } = useCreateBackupV2ViewModel();

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Full recovery backup (V2)</Text>
            <Text style={styles.description}>
                Creates a complete snapshot of this device's SQLite ledger in
                the existing Google Sheets workbook. Existing V1 tabs are not
                modified.
            </Text>

            <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canCreate, busy: isCreating }}
                disabled={!canCreate}
                onPress={() => void createFullRecoveryBackup()}
                style={({ pressed }) => [
                    styles.button,
                    !canCreate && styles.buttonDisabled,
                    pressed && canCreate && styles.buttonPressed,
                ]}
            >
                {isCreating ? (
                    <ActivityIndicator color="#FFFFFF" />
                ) : (
                    <Text style={styles.buttonText}>
                        Create full recovery backup
                    </Text>
                )}
            </Pressable>

            {readiness.phase !== 'READY' ? (
                <Text style={styles.muted}>
                    Available after startup recovery is complete.
                    {' '}
                    Current state: {readiness.phase}.
                </Text>
            ) : null}

            {hasCompleted ? (
                <Text accessibilityRole="alert" style={styles.success}>
                    V2 snapshot creation completed. Verify BackupManifest and
                    all seven B2 dataset tabs in Google Sheets before testing
                    restoration.
                </Text>
            ) : null}

            {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                    Backup failed: {error}
                </Text>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: 8,
        padding: 16,
        borderRadius: 12,
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#CBD5E1',
    },
    title: {
        color: '#0F172A',
        fontSize: 16,
        fontWeight: '700',
    },
    description: {
        color: '#475569',
        fontSize: 13,
        lineHeight: 19,
    },
    button: {
        minHeight: 46,
        paddingHorizontal: 16,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#2563EB',
    },
    buttonDisabled: {
        opacity: 0.45,
    },
    buttonPressed: {
        opacity: 0.8,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
    },
    muted: {
        color: '#64748B',
        fontSize: 12,
    },
    success: {
        color: '#166534',
        fontSize: 13,
        lineHeight: 19,
    },
    error: {
        color: '#B91C1C',
        fontSize: 13,
        lineHeight: 19,
    },
});
