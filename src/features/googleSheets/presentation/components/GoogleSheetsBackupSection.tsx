import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useGoogleSheetsBackupViewModel } from '../viewmodels/useGoogleSheetsBackupViewModel';
import { CreateBackupV2Button } from './CreateBackupV2Button';

type Props = {
    language: 'en' | 'ne';
};

const COPY = {
    en: {
        title: 'Google Sheets Backup',
        description: 'Keep a backup of your ledger transactions in Google Sheets.',
        connected: 'Google account',
        disconnected: 'No connected Google account',
        enabled: 'Backup enabled',
        disabled: 'Backup disabled',
        loading: 'Loading backup status...',
        connectFirst: 'Connect your Google account above, then refresh this section.',
        enable: 'Enable Google Sheets Backup',
        disable: 'Disable Backup',
        refresh: 'Refresh status',
        enableTitle: 'Enable Google Sheets Backup?',
        enableMessage:
            'Your ledger transactions will be exported to a spreadsheet in your Google account. This includes existing transaction history and future backup synchronization.',
        disableTitle: 'Disable Google Sheets Backup?',
        disableMessage:
            'Future exports will stop. Your existing Google spreadsheet and its data will not be deleted.',
        cancel: 'Cancel',
        confirmEnable: 'Enable backup',
        confirmDisable: 'Disable backup',
        enabledNotice: 'Google Sheets backup is enabled.',
        disabledNotice: 'Google Sheets backup is disabled.',
        cancelledNotice: 'Google Drive authorization was cancelled.',
        synced: 'Initially synchronized',
        failed: 'Failed',
        error: 'Backup operation failed',
    },
    ne: {
        title: 'Google Sheets ब्याकअप',
        description: 'तपाईंका कारोबारहरू Google Sheets मा ब्याकअप गर्नुहोस्।',
        connected: 'Google खाता',
        disconnected: 'Google खाता जोडिएको छैन',
        enabled: 'ब्याकअप सक्रिय छ',
        disabled: 'ब्याकअप बन्द छ',
        loading: 'ब्याकअप स्थिति लोड हुँदैछ...',
        connectFirst: 'पहिले माथिबाट Google खाता जोड्नुहोस्, त्यसपछि स्थिति रिफ्रेस गर्नुहोस्।',
        enable: 'Google Sheets ब्याकअप सुरु गर्नुहोस्',
        disable: 'ब्याकअप बन्द गर्नुहोस्',
        refresh: 'स्थिति रिफ्रेस गर्नुहोस्',
        enableTitle: 'Google Sheets ब्याकअप सुरु गर्ने?',
        enableMessage:
            'तपाईंको लेजरका कारोबारहरू Google खाताको स्प्रेडसिटमा निर्यात हुनेछन्। यसमा पुराना कारोबारहरू र भविष्यका ब्याकअपहरू समावेश हुनेछन्।',
        disableTitle: 'Google Sheets ब्याकअप बन्द गर्ने?',
        disableMessage:
            'आगामी निर्यात बन्द हुनेछ। तपाईंको पुरानो Google स्प्रेडसिट र त्यसको डाटा मेटिने छैन।',
        cancel: 'रद्द गर्नुहोस्',
        confirmEnable: 'ब्याकअप सुरु गर्नुहोस्',
        confirmDisable: 'ब्याकअप बन्द गर्नुहोस्',
        enabledNotice: 'Google Sheets ब्याकअप सक्रिय भयो।',
        disabledNotice: 'Google Sheets ब्याकअप बन्द भयो।',
        cancelledNotice: 'Google Drive अनुमति अनुरोध रद्द गरियो।',
        synced: 'सुरुमा सिङ्क गरिएका कारोबार',
        failed: 'असफल',
        error: 'ब्याकअप कार्य असफल भयो',
    },
} as const;

export function GoogleSheetsBackupSection({ language }: Props) {
    const copy = COPY[language];

    const {
        status,
        googleEmail,
        isLoading,
        isRefreshing,
        isSubmitting,
        error,
        notice,
        lastSyncResult,
        reload,
        enableBackup,
        disableBackup,
    } = useGoogleSheetsBackupViewModel();

    const isEnabled = status === 'enabled';
    const isConnected =
        status === 'enabled' || status === 'disabled';

    const confirmEnable = () => {
        Alert.alert(
            copy.enableTitle,
            copy.enableMessage,
            [
                {
                    text: copy.cancel,
                    style: 'cancel',
                },
                {
                    text: copy.confirmEnable,
                    onPress: () => {
                         console.log('[SHEETS][ENABLE_BUTTON_PRESSED]');
                        void enableBackup();
                    },
                },
            ],
        );
    };

    const confirmDisable = () => {
        Alert.alert(
            copy.disableTitle,
            copy.disableMessage,
            [
                {
                    text: copy.cancel,
                    style: 'cancel',
                },
                {
                    text: copy.confirmDisable,
                    style: 'destructive',
                    onPress: () => {
                        void disableBackup();
                    },
                },
            ],
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.iconContainer}>
                    <Text style={styles.icon}>☁</Text>
                </View>
<CreateBackupV2Button />
                <View style={styles.headerText}>
                    <Text style={styles.title}>{copy.title}</Text>
                    <Text style={styles.description}>
                        {copy.description}
                    </Text>
                </View>
            </View>

            {isLoading ? (
                <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" />
                    <Text style={styles.secondaryText}>
                        {copy.loading}
                    </Text>
                </View>
            ) : (
                <>
                    <Text style={styles.accountText}>
                        {copy.connected}: {googleEmail ?? copy.disconnected}
                    </Text>

                    <View style={styles.statusRow}>
                        <View
                            style={[
                                styles.statusDot,
                                isEnabled
                                    ? styles.enabledDot
                                    : styles.disabledDot,
                            ]}
                        />

                        <Text
                            style={[
                                styles.statusText,
                                isEnabled
                                    ? styles.enabledText
                                    : styles.disabledText,
                            ]}
                        >
                            {isEnabled
                                ? copy.enabled
                                : status === 'disconnected' || status === 'error'
                                    ? copy.disconnected
                                    : copy.disabled}
                        </Text>
                    </View>

                    {!isConnected && (
                        <Text style={styles.secondaryText}>
                            {copy.connectFirst}
                        </Text>
                    )}

                    {isConnected && (
                        <Pressable
                            accessibilityRole="button"
                            disabled={isSubmitting}
                            onPress={
                                isEnabled
                                    ? confirmDisable
                                    : confirmEnable
                            }
                            style={[
                                styles.actionButton,
                                isEnabled
                                    ? styles.disableButton
                                    : styles.enableButton,
                                isSubmitting && styles.buttonDisabled,
                            ]}
                        >
                            {isSubmitting ? (
                                <ActivityIndicator
                                    size="small"
                                    color="#FFFFFF"
                                />
                            ) : (
                                <Text style={styles.actionButtonText}>
                                    {isEnabled
                                        ? copy.disable
                                        : copy.enable}
                                </Text>
                            )}
                        </Pressable>
                    )}
                </>
            )}

            {notice === 'SPREADSHEET_BACKUP_ENABLED' && (
                <Text style={styles.successText}>
                    {copy.enabledNotice}
                </Text>
            )}

            {notice === 'SPREADSHEET_BACKUP_DISABLED' && (
                <Text style={styles.secondaryText}>
                    {copy.disabledNotice}
                </Text>
            )}

            {notice === 'DRIVE_AUTHORIZATION_CANCELLED' && (
                <Text style={styles.secondaryText}>
                    {copy.cancelledNotice}
                </Text>
            )}

            {lastSyncResult && (
                <Text style={styles.secondaryText}>
                    {copy.synced}: {lastSyncResult.syncedCount}
                    {' · '}
                    {copy.failed}: {lastSyncResult.failedCount}
                </Text>
            )}

            {error && (
                <Text style={styles.errorText}>
                    {copy.error}: {error}
                </Text>
            )}

            <Pressable
                accessibilityRole="button"
                disabled={isRefreshing || isSubmitting}
                onPress={() => void reload()}
                style={styles.refreshButton}
            >
                <Text style={styles.refreshText}>
                    {isRefreshing ? '...' : copy.refresh}
                </Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginTop: 20,
        padding: 16,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        gap: 12,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconContainer: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#DBEAFE',
        justifyContent: 'center',
        alignItems: 'center',
    },
    icon: {
        fontSize: 23,
        color: '#1D4ED8',
    },
    headerText: {
        flex: 1,
        gap: 3,
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        color: '#0F172A',
    },
    description: {
        fontSize: 13,
        lineHeight: 19,
        color: '#64748B',
    },
    accountText: {
        fontSize: 13,
        color: '#475569',
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    statusDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
    },
    enabledDot: {
        backgroundColor: '#16A34A',
    },
    disabledDot: {
        backgroundColor: '#94A3B8',
    },
    statusText: {
        fontSize: 14,
        fontWeight: '600',
    },
    enabledText: {
        color: '#15803D',
    },
    disabledText: {
        color: '#64748B',
    },
    actionButton: {
        minHeight: 46,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    enableButton: {
        backgroundColor: '#2563EB',
    },
    disableButton: {
        backgroundColor: '#475569',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    actionButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
        fontSize: 14,
    },
    loadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    secondaryText: {
        color: '#64748B',
        fontSize: 13,
        lineHeight: 19,
    },
    successText: {
        color: '#15803D',
        fontSize: 13,
        fontWeight: '600',
    },
    errorText: {
        color: '#DC2626',
        fontSize: 13,
    },
    refreshButton: {
        alignSelf: 'flex-start',
        paddingVertical: 4,
    },
    refreshText: {
        color: '#2563EB',
        fontWeight: '600',
        fontSize: 13,
    },
});