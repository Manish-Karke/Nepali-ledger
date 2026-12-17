import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useStartupRecoveryViewModel } from '../viewModels/useStartupRecoveryViewModel';

export function StartupRecoveryScreen() {
    const {
        readiness,
        isDrivePermissionRequired,
        isChecking,
        isRestoring,
        isBusy,
        isRequestingDriveAccess,
        isRetrying,
        isAdoptingLegacyData,
        message,
        requestDrivePermission,
        retryRecovery,
        adoptLocalData,
    } = useStartupRecoveryViewModel();

    const reason =
        readiness.phase === 'RESTORE_PENDING'
            ? readiness.reason
            : null;

    const isLegacyV1Blocked =
        reason ===
        'LEGACY_V1_BACKUP_FOUND_RESTORE_OR_MIGRATE_BEFORE_CONTINUING';

    const isLegacyLocalData =
        reason ===
        'LEGACY_LOCAL_DATA_REQUIRES_EXPLICIT_OWNERSHIP_CONFIRMATION';

    // Local ownership adoption is safe to attempt from either screen state.
    // The application use case independently verifies the actual database
    // classification and Google identity before claiming ownership.
    const canAdoptLocalData =
        isLegacyLocalData ;
    const isIdentityProblem =
        reason === 'GOOGLE_IDENTITY_MISMATCH' ||
        reason === 'FIREBASE_GOOGLE_PROVIDER_ID_MISSING' ||
        reason === 'LOCAL_DATA_OWNED_BY_DIFFERENT_ACCOUNT';

    let title = 'Preparing your ledger';
    let description = 'Checking local data and account ownership.';

    if (isDrivePermissionRequired) {
        title = 'Google Drive access required';
        description =
            'We need permission to check whether you have an existing ledger backup. Your financial records will remain locked until recovery is complete.';
    } else if (isRestoring) {
        title = 'Restoring your ledger';
        description =
            'Your backup is being imported into this device. Keep the app open until restoration finishes.';
    } else if (isChecking) {
        title = 'Checking your ledger';
        description = 'Verifying your local data and account ownership.';
    } else if (isLegacyV1Blocked) {
        title = 'Older backup found';
        description =
            'An older spreadsheet backup was found. This app version cannot safely restore that format yet. Keep your original installation and its data.';
    } else if (isLegacyLocalData) {
        title = 'Local data needs confirmation';
        description =
            'Existing local financial records have no saved account owner. They must be reviewed and explicitly adopted before the app can unlock.';
    } else if (isIdentityProblem) {
        title = 'Account verification required';
        description =
            'The Google account used by the app does not match the account associated with this local ledger. Switch to the correct account before continuing.';
    } else if (reason === 'STARTUP_RECOVERY_FAILED_RETRY_REQUIRED') {
        title = 'Recovery could not finish';
        description =
            'Check your internet connection and Google Drive access, then retry. Your local database remains protected.';
    }

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                <View style={styles.iconCircle}>
                    {isBusy ? (
                        <ActivityIndicator size="large" color="#2563EB" />
                    ) : (
                        <Text style={styles.iconText}>↻</Text>
                    )}
                </View>

                <Text style={styles.title}>{title}</Text>
                <Text style={styles.description}>{description}</Text>

                {reason ? (
                    <View style={styles.statusPanel}>
                        <Text style={styles.statusLabel}>Recovery status</Text>
                        <Text style={styles.statusValue}>{reason}</Text>
                    </View>
                ) : null}

                {message ? (
                    <Text accessibilityRole="alert" style={styles.message}>
                        {message}
                    </Text>
                ) : null}

                {canAdoptLocalData && !isBusy ? (
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            Alert.alert(
                                'Confirm your existing ledger',
                                'Your existing financial records are already stored on this device. Confirm only if these records belong to the Google account currently signed in. This will save the local ownership information; it will not restore, delete, or overwrite your financial records.',
                                [
                                    {
                                        text: 'Cancel',
                                        style: 'cancel',
                                    },
                                    {
                                        text: 'Confirm and continue',
                                        onPress: () => void adoptLocalData(),
                                    },
                                ],
                            );
                        }}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            pressed && styles.buttonPressed,
                        ]}
                    >
                        <Text style={styles.primaryButtonText}>
                            {isAdoptingLegacyData
                                ? 'Confirming ownership...'
                                : 'Use my existing ledger'}
                        </Text>
                    </Pressable>
                ) : null}

                {isDrivePermissionRequired ? (
                    <Pressable
                        accessibilityRole="button"
                        disabled={isBusy}
                        onPress={() => void requestDrivePermission()}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            pressed && styles.buttonPressed,
                            isBusy && styles.buttonDisabled,
                        ]}
                    >
                        <Text style={styles.primaryButtonText}>
                            {isRequestingDriveAccess
                                ? 'Requesting permission…'
                                : isRetrying
                                  ? 'Checking backup…'
                                  : 'Continue with Google Drive'}
                        </Text>
                    </Pressable>
                ) : null}

                {!isBusy &&
                !isDrivePermissionRequired &&
                !isLegacyV1Blocked &&
                !isLegacyLocalData &&
                !isIdentityProblem &&
                readiness.phase === 'RESTORE_PENDING' ? (
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => void retryRecovery()}
                        style={({ pressed }) => [
                            styles.primaryButton,
                            pressed && styles.buttonPressed,
                        ]}
                    >
                        <Text style={styles.primaryButtonText}>
                            {isRetrying ? 'Retrying…' : 'Retry recovery'}
                        </Text>
                    </Pressable>
                ) : null}

                <Text style={styles.footnote}>
                    Your financial records are not being deleted or overwritten while recovery is pending.
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        justifyContent: 'center',
        padding: 24,
    },
    content: {
        width: '100%',
        maxWidth: 440,
        alignSelf: 'center',
        alignItems: 'center',
    },
    iconCircle: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: '#DBEAFE',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    iconText: {
        color: '#2563EB',
        fontSize: 36,
        fontWeight: '600',
    },
    title: {
        color: '#0F172A',
        fontSize: 24,
        fontWeight: '700',
        textAlign: 'center',
    },
    description: {
        color: '#475569',
        fontSize: 15,
        lineHeight: 23,
        textAlign: 'center',
        marginTop: 12,
    },
    statusPanel: {
        width: '100%',
        padding: 14,
        marginTop: 24,
        backgroundColor: '#E2E8F0',
        borderRadius: 12,
    },
    statusLabel: {
        color: '#475569',
        fontSize: 12,
        fontWeight: '600',
        textTransform: 'uppercase',
    },
    statusValue: {
        color: '#0F172A',
        fontSize: 12,
        marginTop: 5,
    },
    message: {
        color: '#B45309',
        fontSize: 14,
        lineHeight: 20,
        marginTop: 16,
        textAlign: 'center',
    },
    primaryButton: {
        width: '100%',
        minHeight: 50,
        borderRadius: 12,
        backgroundColor: '#2563EB',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        marginTop: 24,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '600',
    },
    buttonPressed: {
        opacity: 0.84,
    },
    buttonDisabled: {
        opacity: 0.55,
    },
    footnote: {
        color: '#64748B',
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center',
        marginTop: 24,
    },
});
