
import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import {
    ActivityIndicator,
    Animated,
    Easing,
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

type VoiceVisualProps = {
    active: boolean;
    disabled: boolean;
    onPress: () => void;
    label: string;
};

function VoiceVisual({
    active,
    disabled,
    onPress,
    label,
}: VoiceVisualProps) {
    const pulse = useRef(new Animated.Value(0)).current;

    const bars = useRef(
        Array.from({ length: 5 }, () => new Animated.Value(0.2)),
    ).current;

    useEffect(() => {
        if (!active) {
            pulse.stopAnimation();
            pulse.setValue(0);

            bars.forEach((bar) => {
                bar.stopAnimation();
                bar.setValue(0.2);
            });

            return;
        }

        const pulseAnimation = Animated.loop(
            Animated.timing(pulse, {
                toValue: 1,
                duration: 1800,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
        );

        const barAnimations = bars.map((bar, index) =>
            Animated.loop(
                Animated.sequence([
                    Animated.delay(index * 90),
                    Animated.timing(bar, {
                        toValue: 1,
                        duration: 300,
                        useNativeDriver: true,
                    }),
                    Animated.timing(bar, {
                        toValue: 0.2,
                        duration: 400,
                        useNativeDriver: true,
                    }),
                ]),
            ),
        );

        pulseAnimation.start();
        barAnimations.forEach((animation) => animation.start());

        return () => {
            pulseAnimation.stop();
            barAnimations.forEach((animation) => animation.stop());
        };
    }, [active, bars, pulse]);

    const ringScale = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0.85, 1.5],
    });

    const ringOpacity = pulse.interpolate({
        inputRange: [0, 1],
        outputRange: [0.28, 0],
    });

    const heights = [13, 26, 43, 59, 34];

    const renderWaveform = (side: 'left' | 'right') => {
        const sideBars = side === 'left' ? [...bars].reverse() : bars;

        return (
            <View style={styles.waveform}>
                {sideBars.map((bar, index) => (
                    <Animated.View
                        key={`${side}-${index}`}
                        style={[
                            styles.waveformBar,
                            {
                                height: heights[index],
                                backgroundColor:
                                    index % 2 === 0 ? '#93C5FD' : '#C4B5FD',
                                transform: [
                                    { scaleY: active ? bar : 0.2 },
                                ],
                            },
                        ]}
                    />
                ))}
            </View>
        );
    };

    return (
        <View style={styles.voiceVisualContainer}>
            {renderWaveform('left')}

            <View style={styles.microphoneArea}>
                {active ? (
                    <>
                        <Animated.View
                            style={[
                                styles.pulseRing,
                                {
                                    opacity: ringOpacity,
                                    transform: [{ scale: ringScale }],
                                },
                            ]}
                        />

                        <Animated.View
                            style={[
                                styles.outerRing,
                                {
                                    opacity: ringOpacity.interpolate({
                                        inputRange: [0, 0.28],
                                        outputRange: [0.05, 0.17],
                                    }),
                                    transform: [{ scale: ringScale }],
                                },
                            ]}
                        />
                    </>
                ) : (
                    <View style={styles.idleRing} />
                )}

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{
                        disabled,
                        busy: active,
                    }}
                    disabled={disabled}
                    onPress={onPress}
                    style={({ pressed }) => [
                        styles.microphoneButton,
                        active && styles.microphoneButtonActive,
                        disabled && styles.microphoneDisabled,
                        pressed && styles.microphonePressed,
                    ]}
                >
                    <Text style={styles.microphoneIcon}>🎙</Text>
                </Pressable>
            </View>

            {renderWaveform('right')}
        </View>
    );
}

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

    const isMicDisabled =
        isAccountsLoading ||
        accountsLoadError ||
        isSpeaking ||
        (draft !== null &&
            voiceState !== 'awaiting_clarification' &&
            voiceState !== 'awaiting_voice_confirmation');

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

        if (
            error === 'ON_DEVICE_SPEECH_RECOGNITION_UNAVAILABLE' ||
            error === 'OFFLINE_SPEECH_RECOGNITION_UNSUPPORTED'
        ) {
            return t('voiceOfflineRecognitionUnavailable');
        }

        if (error === 'OFFLINE_SPEECH_LANGUAGE_UNAVAILABLE') {
            return t('voiceOfflineLanguageUnavailable');
        }

        if (error === 'PERSON_CONFIRMATION_REQUIRED') {
            return t('voicePersonNotFound');
        }

        if (error === 'VOICE_DRAFT_UNAVAILABLE') {
            return t('voiceUnrecognized');
        }

        return error;
    }

    function handleMicPress(): void {
        if (isRecognizing) {
            stop();
            return;
        }

        const mode =
            voiceState === 'awaiting_clarification'
                ? 'CLARIFICATION_INPUT'
                : voiceState === 'awaiting_voice_confirmation'
                  ? 'CONFIRMATION_INPUT'
                  : 'TRANSACTION_INPUT';

        void start(isNepali ? 'ne-NP' : 'en-US', mode);
    }

    async function handleConfirm(): Promise<void> {
        await confirmDraft();
    }

    function getVoiceStatus(): string {
        if (isRecognizing) {
            return t('listening');
        }

        if (isParsing) {
            return t('parsingVoiceTransaction');
        }

        if (isSpeaking) {
            return t('voiceTransactionDescription');
        }

        if (voiceState === 'awaiting_voice_confirmation') {
            return t('voiceConfirmationUnclear');
        }

        if (voiceState === 'completed') {
            return t('voiceTransactionSaved');
        }

        if (voiceState === 'cancelled') {
            return t('voiceTransactionCancelled');
        }

        return t('startVoiceTransaction');
    }

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
        >
            {/* Header */}
            <View style={styles.header}>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => router.back()}
                    hitSlop={12}
                    style={styles.backButton}
                >
                    <Text style={styles.backIcon}>←</Text>
                </Pressable>

                <Text style={styles.title}>
                    {t('voiceTransaction')}
                </Text>

                <Text style={styles.description}>
                    {t('voiceTransactionDescription')}
                </Text>
            </View>

            {/* Microphone and waveform */}
            <VoiceVisual
                active={isRecognizing}
                disabled={isMicDisabled}
                onPress={handleMicPress}
                label={
                    isRecognizing
                        ? t('stopVoiceTransaction')
                        : t('startVoiceTransaction')
                }
            />

            {/* Voice status */}
            <View style={styles.statusContainer}>
                <View
                    style={[
                        styles.statusDot,
                        isRecognizing && styles.statusDotActive,
                        isParsing && styles.statusDotProcessing,
                        saveCompleted && styles.statusDotSuccess,
                    ]}
                />

                <Text style={styles.statusText}>
                    {getVoiceStatus()}
                </Text>
            </View>

            {/* Account loading and errors */}
            {isAccountsLoading ? (
                <View style={styles.feedbackCard}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.feedbackText}>
                        {t('voiceTransactionDescription')}
                    </Text>
                </View>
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
                    <Text style={styles.feedbackText}>
                        {t('voiceNoAccounts')}
                    </Text>

                    <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/add-person')}
                    >
                        <Text style={styles.link}>
                            {t('addPerson')}
                        </Text>
                    </Pressable>
                </View>
            ) : null}

            {/* Example */}
            {!isReviewing && !transcript ? (
                <View style={styles.exampleCard}>
                    <Text style={styles.exampleIcon}>💡</Text>

                    <View style={styles.exampleContent}>
                        <Text style={styles.exampleTitle}>
                            {isNepali ? 'उदाहरण:' : 'Example:'}
                        </Text>

                        <Text style={styles.exampleText}>
                            {isNepali
                                ? '“रामलाई २,००० रुपैयाँ उधारो दिएँ”'
                                : '"I lent Ram 2,000 rupees"'}
                        </Text>
                    </View>
                </View>
            ) : null}

            {/* Transcript */}
            {(transcript || isRecognizing || isParsing) ? (
                <View style={styles.transcriptCard}>
                    <Text style={styles.cardTitle}>
                        {t('recognizedTranscript')}
                    </Text>

                    <Text
                        accessibilityLiveRegion="polite"
                        style={[
                            styles.transcriptText,
                            !transcript && styles.placeholder,
                        ]}
                    >
                        {transcript || t('transcriptPlaceholder')}
                    </Text>

                    {isParsing ? (
                        <View style={styles.inlineStatus}>
                            <ActivityIndicator
                                size="small"
                                color="#2563EB"
                            />
                            <Text style={styles.inlineStatusText}>
                                {t('parsingVoiceTransaction')}
                            </Text>
                        </View>
                    ) : null}
                </View>
            ) : null}

            {/* Transaction state messages */}
            {saveCompleted ? (
                <View style={styles.successCard}>
                    <Text style={styles.successIcon}>✓</Text>
                    <Text style={styles.successText}>
                        {t('voiceTransactionSaved')}
                    </Text>
                </View>
            ) : null}

            {voiceState === 'creating_person' ? (
                <View style={styles.feedbackCard}>
                    <ActivityIndicator size="small" color="#2563EB" />
                    <Text style={styles.feedbackText}>
                        {t('voiceCreatingPerson')}
                    </Text>
                </View>
            ) : null}

            {voiceState === 'cancelled' ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.feedbackText}>
                        {t('voiceTransactionCancelled')}
                    </Text>
                </View>
            ) : null}

            {parseResult?.status === 'unrecognized' ? (
                <View style={styles.feedbackCard}>
                    <Text style={styles.feedbackText}>
                        {t('voiceUnrecognized')}
                    </Text>
                </View>
            ) : null}

            {/* Clarification */}
            {clarification && !isReviewing ? (
                <View style={styles.sectionCard}>
                    <Text style={styles.cardTitle}>
                        {isNepali ? 'थप जानकारी आवश्यक छ' : 'More information needed'}
                    </Text>

                    <Text style={styles.feedbackText}>
                        {getClarificationMessage()}
                    </Text>

                    {needsPersonSelection && accounts.length > 0 ? (
                        <>
                            <Text style={styles.fieldLabel}>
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
                                    styles.primaryButton,
                                    (!selectedAccountId || isParsing) &&
                                        styles.disabled,
                                ]}
                            >
                                <Text style={styles.primaryButtonText}>
                                    {t('voiceUseSelectedPerson')}
                                </Text>
                            </Pressable>
                        </>
                    ) : null}
                </View>
            ) : null}

            {/* Account resolution */}
            {!isReviewing ? (
                <AccountResolutionSection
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
                />
            ) : null}

            {/* Transaction review */}
            {isReviewing && draft ? (
                <View style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                        <Text style={styles.reviewTitle}>
                            {t('voiceReviewTitle')}
                        </Text>

                        <View style={styles.reviewBadge}>
                            <Text style={styles.reviewBadgeText}>
                                {isNepali ? 'जाँच गर्नुहोस्' : 'Review'}
                            </Text>
                        </View>
                    </View>

                    <Text style={styles.fieldLabel}>
                        {draft.existingAccountId
                            ? `${t('voiceExistingAccount')}: ${draft.personName}`
                            : `${t('voiceNewAccount')}: ${draft.personName}`}
                    </Text>

                    <Text style={styles.fieldLabel}>
                        {t('transactionType')}
                    </Text>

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
                                <Text
                                    style={[
                                        styles.typeOptionText,
                                        draft.type === item.value &&
                                            styles.selectedTypeText,
                                    ]}
                                >
                                    {t(item.labelKey)}
                                </Text>
                            </Pressable>
                        ))}
                    </View>

                    <Text style={styles.fieldLabel}>
                        {t('amount')}
                    </Text>

                    <TextInput
                        accessibilityLabel={t('amount')}
                        value={amountText}
                        onChangeText={updateAmount}
                        onBlur={reviewUpdatedDraft}
                        keyboardType="decimal-pad"
                        style={styles.input}
                    />

                    <Text style={styles.fieldLabel}>
                        {t('note')}
                    </Text>

                    <TextInput
                        accessibilityLabel={t('note')}
                        value={noteText}
                        onChangeText={updateNote}
                        onBlur={reviewUpdatedDraft}
                        placeholder={t('notePlaceholder')}
                        placeholderTextColor="#94A3B8"
                        style={[styles.input, styles.noteInput]}
                        multiline
                    />

                    <View style={styles.dateContainer}>
                        <Text style={styles.dateLabel}>
                            {t('voiceDateTime')}
                        </Text>

                        <Text style={styles.dateValue}>
                            {new Date(draft.occurredAt).toLocaleString()}
                        </Text>
                    </View>

                    <Pressable
                        accessibilityRole="button"
                        disabled={isSaving}
                        onPress={cancelDraft}
                        style={[
                            styles.secondaryButton,
                            isSaving && styles.disabled,
                        ]}
                    >
                        <Text style={styles.secondaryButtonText}>
                            {t('cancel')}
                        </Text>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        disabled={isSaving}
                        onPress={() => void handleConfirm()}
                        style={[
                            styles.primaryButton,
                            isSaving && styles.disabled,
                        ]}
                    >
                        {isSaving ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <Text style={styles.primaryButtonText}>
                                {t('voiceConfirmAndSave')}
                            </Text>
                        )}
                    </Pressable>
                </View>
            ) : null}

            {/* Errors */}
            {error ? (
                <View style={styles.errorCard}>
                    <Text accessibilityRole="alert" style={styles.error}>
                        {getErrorMessage()}
                    </Text>
                </View>
            ) : null}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#F7F9FE',
    },
    container: {
        flexGrow: 1,
        paddingHorizontal: 20,
        paddingTop: 48,
        paddingBottom: 40,
    },

    // Header
    header: {
        alignItems: 'center',
        marginBottom: 12,
    },
    backButton: {
        alignSelf: 'flex-start',
        paddingVertical: 8,
        paddingRight: 16,
        marginBottom: 18,
    },
    backIcon: {
        color: '#1E293B',
        fontSize: 38,
        lineHeight: 42,
    },
    title: {
        color: '#0F172A',
        fontSize: 28,
        fontWeight: '800',
        textAlign: 'center',
    },
    description: {
        color: '#64748B',
        fontSize: 17,
        lineHeight: 26,
        marginTop: 12,
        textAlign: 'center',
    },

    // Microphone animation
    voiceVisualContainer: {
        width: '100%',
        minHeight: 250,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
        marginBottom: 8,
    },
    microphoneArea: {
        width: 180,
        height: 190,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pulseRing: {
        position: 'absolute',
        width: 145,
        height: 145,
        borderRadius: 100,
        backgroundColor: '#60A5FA',
    },
    outerRing: {
        position: 'absolute',
        width: 175,
        height: 175,
        borderRadius: 100,
        backgroundColor: '#BFDBFE',
    },
    idleRing: {
        position: 'absolute',
        width: 175,
        height: 175,
        borderRadius: 100,
        backgroundColor: '#EFF6FF',
    },
    microphoneButton: {
        width: 132,
        height: 132,
        borderRadius: 70,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#2563EB',
        borderWidth: 5,
        borderColor: '#DBEAFE',
        elevation: 9,
        shadowColor: '#2563EB',
        shadowOpacity: 0.24,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
    },
    microphoneButtonActive: {
        backgroundColor: '#1D4ED8',
    },
    microphoneDisabled: {
        opacity: 0.55,
    },
    microphonePressed: {
        transform: [{ scale: 0.96 }],
    },
    microphoneIcon: {
        color: '#FFFFFF',
        fontSize: 49,
    },
    waveform: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    waveformBar: {
        width: 6,
        borderRadius: 10,
    },

    // Listening status
    statusContainer: {
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingHorizontal: 24,
        paddingVertical: 13,
        marginTop: 4,
        marginBottom: 22,
        borderRadius: 30,
        backgroundColor: '#EEF2FF',
    },
    statusDot: {
        width: 11,
        height: 11,
        borderRadius: 10,
        backgroundColor: '#94A3B8',
    },
    statusDotActive: {
        backgroundColor: '#EF4444',
    },
    statusDotProcessing: {
        backgroundColor: '#F59E0B',
    },
    statusDotSuccess: {
        backgroundColor: '#16A34A',
    },
    statusText: {
        color: '#1E293B',
        fontSize: 16,
        fontWeight: '600',
    },

    // Example
    exampleCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        padding: 17,
        marginBottom: 18,
        borderRadius: 18,
        backgroundColor: '#EEF2FF',
        borderWidth: 1,
        borderColor: '#E0E7FF',
    },
    exampleIcon: {
        fontSize: 25,
    },
    exampleContent: {
        flex: 1,
        gap: 5,
    },
    exampleTitle: {
        color: '#1E293B',
        fontSize: 17,
        fontWeight: '700',
    },
    exampleText: {
        color: '#475569',
        fontSize: 16,
        lineHeight: 25,
    },

    // Transcript and feedback
    transcriptCard: {
        padding: 18,
        marginTop: 12,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    cardTitle: {
        color: '#0F172A',
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 8,
    },
    transcriptText: {
        color: '#1E293B',
        fontSize: 17,
        lineHeight: 28,
        marginTop: 8,
    },
    placeholder: {
        color: '#94A3B8',
    },
    inlineStatus: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 14,
    },
    inlineStatusText: {
        color: '#2563EB',
        fontSize: 13,
    },
    feedbackCard: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        padding: 16,
        marginTop: 14,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    feedbackText: {
        flex: 1,
        color: '#334155',
        fontSize: 14,
        lineHeight: 21,
    },
    successCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 17,
        marginTop: 16,
        borderRadius: 14,
        backgroundColor: '#DCFCE7',
    },
    successIcon: {
        color: '#15803D',
        fontSize: 24,
        fontWeight: '800',
    },
    successText: {
        color: '#166534',
        fontSize: 15,
        fontWeight: '700',
    },

    // Clarification and account selection
    sectionCard: {
        padding: 17,
        marginTop: 16,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    fieldLabel: {
        color: '#475569',
        fontSize: 14,
        fontWeight: '700',
        marginTop: 18,
        marginBottom: 9,
    },
    accountOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 58,
        paddingHorizontal: 14,
        marginTop: 8,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
    },
    selectedOption: {
        backgroundColor: '#EFF6FF',
        borderColor: '#2563EB',
    },
    accountDetails: {
        flex: 1,
        gap: 3,
    },
    accountName: {
        color: '#0F172A',
        fontSize: 15,
        fontWeight: '600',
    },
    phoneNumber: {
        color: '#64748B',
        fontSize: 13,
    },
    selectedMark: {
        color: '#2563EB',
        fontSize: 20,
        fontWeight: '800',
    },

    // Review
    reviewCard: {
        padding: 18,
        marginTop: 20,
        borderRadius: 18,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#DBEAFE',
        elevation: 2,
        shadowColor: '#64748B',
        shadowOpacity: 0.08,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },
    reviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    reviewTitle: {
        color: '#0F172A',
        fontSize: 20,
        fontWeight: '800',
    },
    reviewBadge: {
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: '#DBEAFE',
    },
    reviewBadgeText: {
        color: '#1D4ED8',
        fontSize: 12,
        fontWeight: '700',
    },
    typeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 9,
    },
    typeOption: {
        width: '48%',
        minHeight: 48,
        justifyContent: 'center',
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
    },
    typeOptionText: {
        color: '#475569',
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
    },
    selectedTypeText: {
        color: '#1D4ED8',
    },
    input: {
        minHeight: 50,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        fontSize: 16,
    },
    noteInput: {
        minHeight: 90,
        textAlignVertical: 'top',
    },
    dateContainer: {
        padding: 12,
        marginTop: 18,
        borderRadius: 10,
        backgroundColor: '#F8FAFC',
    },
    dateLabel: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '600',
    },
    dateValue: {
        color: '#334155',
        fontSize: 14,
        marginTop: 5,
    },

    // Buttons and errors
    primaryButton: {
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        marginTop: 14,
        borderRadius: 12,
        backgroundColor: '#2563EB',
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    secondaryButton: {
        minHeight: 50,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        marginTop: 20,
        borderRadius: 12,
        backgroundColor: '#F1F5F9',
        borderWidth: 1,
        borderColor: '#CBD5E1',
    },
    secondaryButtonText: {
        color: '#475569',
        fontSize: 15,
        fontWeight: '700',
    },
    disabled: {
        opacity: 0.5,
    },
    link: {
        color: '#2563EB',
        fontWeight: '700',
    },
    errorCard: {
        padding: 14,
        marginTop: 16,
        borderRadius: 12,
        backgroundColor: '#FEF2F2',
        borderWidth: 1,
        borderColor: '#FECACA',
    },
    error: {
        color: '#B91C1C',
        fontSize: 14,
        lineHeight: 21,
    },
});
