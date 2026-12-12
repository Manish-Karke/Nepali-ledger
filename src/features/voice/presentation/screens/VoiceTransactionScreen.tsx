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

import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import { useLanguage } from '../../../../shared/localization/LanguageProvider';
import { useVoiceTransactionViewModel } from '../viewmodels/useVoiceTransactionViewModel';
import { AccountResolutionSection } from '../components/AccountResolutionSection';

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
        {
            value: 'REPAYMENT_RECEIVED',
            labelKey: 'transactionRepaymentReceived',
        },
        {
            value: 'REPAYMENT_MADE',
            labelKey: 'transactionRepaymentMade',
        },
    ];

export default function VoiceTransactionScreen() {
    const { language, t } = useLanguage();
    const isNepali = language === 'ne';
    const {
        transcript,
        accounts,
        isAccountsLoading,
        isAccountsLoaded,
        accountsLoadError,
        isRecognizing,
        isParsing,
        parseResult,
        isReviewingDraft,
        draft,
        amountText,
        noteText,
        selectedAccountId,
        isSaving,
        error,
        voiceState,
        saveCompleted,
        start,
        stop,
        retryAccounts,
        selectPerson,
        prepareWithSelectedPerson,
        updateAmount,
        updateType,
        updateNote,
        reviewUpdatedDraft,
        confirmDraft,
        accountResolution,
        newAccountName,
        newAccountPhone,
        updateNewAccountName,
        updateNewAccountPhone,
        chooseCreateNewAccount,
        continueWithNewAccount,
        cancelDraft,
    } = useVoiceTransactionViewModel();

    const isReviewing = draft !== null && isReviewingDraft;
    const isSpeaking =
        voiceState === 'speaking_clarification' ||
        voiceState === 'speaking_transaction_summary' ||
        voiceState === 'speaking_confirmation_prompt';
    const clarification =
        parseResult?.status === 'clarification' ? parseResult : null;
    const needsPersonSelection =
        clarification !== null &&
        'reason' in clarification &&
        (clarification.reason === 'PERSON_NOT_FOUND' ||
            clarification.reason === 'AMBIGUOUS_PERSON');

    function getClarificationMessage(): string {
        if (!clarification) {
            return '';
        }
        if ('reason' in clarification) {
            return clarification.reason === 'AMBIGUOUS_PERSON'
                ? t('voicePersonAmbiguous')
                : clarification.reason === 'PERSON_NOT_FOUND'
                    ? t('voicePersonNotFound')
                    : t('voiceUnrecognized');
        }
        if (clarification.fields.includes('amount')) {
            return t('voiceClarifyAmount');
        }
        if (clarification.fields.includes('direction')) {
            return t('voiceClarifyDirection');
        }
        return t('voicePersonNotFound');
    }

    function getErrorMessage(): string {
        if (!error) {
            return '';
        }
        if (error === 'ACCOUNTS_UNAVAILABLE') {
            return t('voiceAccountsLoadFailed');
        }
        if (error === 'INVALID_AMOUNT') {
            return t('voiceInvalidAmount');
        }
        if (error === 'ACCOUNT_NOT_FOUND') {
            return t('voicePersonNotFound');
        }
        if (error === 'NO_ACCOUNTS') {
            return t('voiceNoAccounts');
        }
        if (error === 'SPEECH_OUTPUT_UNAVAILABLE') {
            return t('voiceSpeechUnavailable');
        }
        if (error === 'ON_DEVICE_SPEECH_RECOGNITION_UNAVAILABLE') {
            return t('voiceOfflineRecognitionUnavailable');
        }
        if (error === 'OFFLINE_SPEECH_LANGUAGE_UNAVAILABLE') {
            return t('voiceOfflineLanguageUnavailable');
        }
        if (error === 'OFFLINE_SPEECH_RECOGNITION_UNSUPPORTED') {
            return t('voiceOfflineRecognitionUnavailable');
        }
        if (error === 'PERSON_CONFIRMATION_REQUIRED') {
            return t('voicePersonNotFound');
        }
        if (error === 'VOICE_DRAFT_UNAVAILABLE') {
            return t('voiceUnrecognized');
        }
        return error;
    }

    async function handleConfirm(): Promise<void> {
        await confirmDraft();
    }

    return (
        <ScrollView
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()}>
                    <Text style={styles.back}>← {t('back')}</Text>
                </Pressable>
                <Text style={styles.title}>{t('voiceTransaction')}</Text>
                <Text style={styles.description}>
                    {t('voiceTransactionDescription')}
                </Text>
            </View>

            <Pressable
                accessibilityRole="button"
                disabled={
                    isAccountsLoading ||
                    accountsLoadError ||
                    isSpeaking ||
                    (draft !== null &&
                        voiceState !== 'awaiting_clarification' &&
                        voiceState !== 'awaiting_voice_confirmation')
                }
                onPress={() => {
                    if (isRecognizing) {
                        stop();
                    } else {
                        const mode =
                            voiceState === 'awaiting_clarification'
                                ? 'CLARIFICATION_INPUT'
                                : voiceState === 'awaiting_voice_confirmation'
                                  ? 'CONFIRMATION_INPUT'
                                  : 'TRANSACTION_INPUT';
                        void start(isNepali ? 'ne-NP' : 'en-US', mode);
                    }
                }}
                style={[
                    styles.button,
                    isRecognizing && styles.stopButton,
                    (isAccountsLoading ||
                        accountsLoadError ||
                        isSpeaking ||
                    (draft !== null &&
                        voiceState !== 'awaiting_clarification' &&
                        voiceState !== 'awaiting_voice_confirmation')) &&
                    styles.disabled,
                ]}
            >
                <Text style={styles.buttonText}>
                    {isRecognizing
                        ? t('stopVoiceTransaction')
                        : t('startVoiceTransaction')}
                </Text>
            </Pressable>

            {isAccountsLoading ? (
                <ActivityIndicator style={styles.status} size="small" />
            ) : accountsLoadError ? (
                <Pressable
                    accessibilityRole="button"
                    onPress={retryAccounts}
                    style={styles.feedbackCard}
                >
                    <Text style={styles.error}>
                        {t('voiceAccountsLoadFailed')}
                    </Text>
                    <Text style={styles.link}>
                        {t('voiceAccountLoadRetry')}
                    </Text>
                </Pressable>
            ) : isAccountsLoaded && accounts.length === 0 ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.status}>{t('voiceNoAccounts')}</Text>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/add-person')}
                    >
                        <Text style={styles.link}>{t('addPerson')}</Text>
                    </Pressable>
                </View>
            ) : null}

            <View style={styles.transcriptCard}>
                <Text style={styles.label}>{t('recognizedTranscript')}</Text>
                <Text
                    accessibilityLiveRegion="polite"
                    style={[
                        styles.transcript,
                        !transcript && styles.placeholder,
                    ]}
                >
                    {transcript || t('transcriptPlaceholder')}
                </Text>
                {isRecognizing ? (
                    <Text style={styles.status}>{t('listening')}</Text>
                ) : null}
                {isParsing ? (
                    <Text style={styles.status}>
                        {t('parsingVoiceTransaction')}
                    </Text>
                ) : null}
                {voiceState === 'awaiting_voice_confirmation' &&
                !isRecognizing ? (
                    <Text style={styles.status}>
                        {t('voiceConfirmationUnclear')}
                    </Text>
                ) : null}
            </View>

            {saveCompleted ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.status}>{t('voiceTransactionSaved')}</Text>
                </View>
            ) : null}
            {voiceState === 'creating_person' ? (
                <View style={styles.feedbackCard}>
                    <ActivityIndicator size="small" />
                    <Text style={styles.status}>{t('voiceCreatingPerson')}</Text>
                </View>
            ) : null}
            {voiceState === 'cancelled' ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.status}>
                        {t('voiceTransactionCancelled')}
                    </Text>
                </View>
            ) : null}

            {parseResult?.status === 'unrecognized' ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.status}>{t('voiceUnrecognized')}</Text>
                </View>
            ) : null}

            {clarification && !isReviewing ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.status}>
                        {getClarificationMessage()}
                    </Text>
                    {needsPersonSelection && accounts.length > 0 ? (
                        <>
                            <Text style={styles.label}>
                                {t('voiceSelectPerson')}
                            </Text>
                            {accounts.map((account) => (
                                <Pressable
                                    key={account.id}
                                    accessibilityRole="button"
                                    accessibilityState={{
                                        selected:
                                            selectedAccountId === account.id,
                                    }}
                                    onPress={() => selectPerson(account)}
                                    style={[
                                        styles.accountOption,
                                        selectedAccountId === account.id &&
                                        styles.selectedOption,
                                    ]}
                                >
                                    <View style={styles.accountDetails}>
                                        <Text style={styles.accountName}>
                                            {account.name}
                                        </Text>
                                        {account.phoneNumber ? (
                                            <Text style={styles.phoneNumber}>
                                                {account.phoneNumber}
                                            </Text>
                                        ) : null}
                                    </View>
                                    {selectedAccountId === account.id ? (
                                        <Text style={styles.selectedMark}>
                                            ✓
                                        </Text>
                                    ) : null}
                                </Pressable>
                            ))}
                            <Pressable
                                accessibilityRole="button"
                                disabled={!selectedAccountId || isParsing}
                                onPress={prepareWithSelectedPerson}
                                style={[
                                    styles.button,
                                    (!selectedAccountId || isParsing) &&
                                    styles.disabled,
                                ]}
                            >
                                <Text style={styles.buttonText}>
                                    {t('voiceUseSelectedPerson')}
                                </Text>
                            </Pressable>
                        </>
                    ) : null}
                </View>
            ) : null}

            {!isReviewing ? <AccountResolutionSection
                resolution={accountResolution}
                selectedAccountId={selectedAccountId}
                newAccountName={newAccountName}
                newAccountPhone={newAccountPhone}
                onSelectAccount={selectPerson}
                onCreateNewAccount={chooseCreateNewAccount}
                onUpdateName={updateNewAccountName}
                onUpdatePhone={updateNewAccountPhone}
                onContinue={continueWithNewAccount}
                onCancel={cancelDraft}
            /> : null}

            {isReviewing && draft ? (
                <View style={styles.reviewCard}>
                    <Text style={styles.reviewTitle}>
                        {t('voiceReviewTitle')}
                    </Text>

                    <Text style={styles.label}>
                        {draft.existingAccountId
                            ? `${t('voiceExistingAccount')}: ${draft.personName}`
                            : `${t('voiceNewAccount')}: ${draft.personName}`}
                    </Text>

                    <Text style={styles.label}>{t('transactionType')}</Text>
                    <View style={styles.typeGrid}>
                        {TRANSACTION_TYPES.map((item) => (
                            <Pressable
                                key={item.value}
                                accessibilityRole="button"
                                accessibilityState={{
                                    selected: draft.type === item.value,
                                }}
                                onPress={() => updateType(item.value)}
                                style={[
                                    styles.typeOption,
                                    draft.type === item.value &&
                                    styles.selectedOption,
                                ]}
                            >
                                <Text>{t(item.labelKey)}</Text>
                            </Pressable>
                        ))}
                    </View>

                    <Text style={styles.label}>{t('amount')}</Text>
                    <TextInput
                        accessibilityLabel={t('amount')}
                        value={amountText}
                        onChangeText={updateAmount}
                        onBlur={reviewUpdatedDraft}
                        keyboardType="decimal-pad"
                        style={styles.input}
                    />

                    <Text style={styles.label}>{t('note')}</Text>
                    <TextInput
                        accessibilityLabel={t('note')}
                        value={noteText}
                        onChangeText={updateNote}
                        onBlur={reviewUpdatedDraft}
                        placeholder={t('notePlaceholder')}
                        style={[styles.input, styles.noteInput]}
                        multiline
                    />

                    <Text style={styles.label}>
                        {t('voiceDateTime')}:{' '}
                        {new Date(draft.occurredAt).toLocaleString()}
                    </Text>

                    <Pressable
                        accessibilityRole="button"
                        disabled={isSaving}
                        onPress={cancelDraft}
                        style={[styles.button, styles.cancelButton]}
                    >
                        <Text style={styles.buttonText}>{t('cancel')}</Text>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        disabled={isSaving}
                        onPress={() => void handleConfirm()}
                        style={[
                            styles.button,
                            isSaving && styles.disabled,
                        ]}
                    >
                        <Text style={styles.buttonText}>
                            {isSaving
                                ? t('voiceSaving')
                                : t('voiceConfirmAndSave')}
                        </Text>
                    </Pressable>
                </View>
            ) : null}

            {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                    {getErrorMessage()}
                </Text>
            ) : null}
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
        marginBottom: 16,
    },
    back: {
        color: '#2563EB',
        marginBottom: 18,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
    },
    description: {
        color: '#64748B',
        fontSize: 15,
        lineHeight: 22,
        marginTop: 8,
    },
    button: {
        alignItems: 'center',
        backgroundColor: '#2563EB',
        borderRadius: 12,
        justifyContent: 'center',
        marginTop: 16,
        minHeight: 52,
        paddingHorizontal: 16,
    },
    stopButton: {
        backgroundColor: '#DC2626',
    },
    cancelButton: {
        backgroundColor: '#64748B',
    },
    disabled: {
        opacity: 0.5,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    transcriptCard: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E2E8F0',
        borderRadius: 12,
        borderWidth: 1,
        marginTop: 20,
        padding: 16,
    },
    feedbackCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        marginTop: 16,
        padding: 16,
    },
    reviewCard: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E2E8F0',
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 20,
        padding: 16,
    },
    reviewTitle: {
        fontSize: 20,
        fontWeight: '700',
    },
    label: {
        color: '#475569',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
        marginTop: 18,
    },
    transcript: {
        color: '#0F172A',
        fontSize: 17,
        lineHeight: 26,
        marginTop: 12,
    },
    placeholder: {
        color: '#94A3B8',
    },
    status: {
        color: '#2563EB',
        fontSize: 14,
        lineHeight: 20,
        marginTop: 8,
    },
    error: {
        color: '#B91C1C',
        fontSize: 14,
        lineHeight: 20,
        marginTop: 12,
    },
    link: {
        color: '#2563EB',
        fontWeight: '700',
        marginTop: 10,
    },
    accountOption: {
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        borderColor: '#E2E8F0',
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
        minHeight: 48,
        paddingHorizontal: 14,
    },
    selectedOption: {
        backgroundColor: '#EFF6FF',
        borderColor: '#2563EB',
    },
    accountName: {
        color: '#0F172A',
        fontSize: 16,
    },
    accountDetails: {
        flex: 1,
        gap: 3,
    },
    phoneNumber: {
        color: '#64748B',
        fontSize: 13,
    },
    selectedMark: {
        color: '#2563EB',
        fontWeight: '700',
    },
    typeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    typeOption: {
        backgroundColor: '#F8FAFC',
        borderColor: '#E2E8F0',
        borderRadius: 10,
        borderWidth: 1,
        minHeight: 50,
        justifyContent: 'center',
        padding: 12,
        width: '47%',
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderColor: '#CBD5E1',
    },
    noteInput: {
        minHeight: 80,
    }
})