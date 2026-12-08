
import { useState } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { TransactionCorrectionResult } from '../../domain/types/TransactionCorrection';
import { useLanguage } from '@/shared/localization/LanguageProvider';
import { useCorrectTransactionViewModel } from '../viewmodels/useCorrectTransactionViewModel';

type Props = {
    visible: boolean;
    originalEntry: LedgerEntry;
    onClose: () => void;
    onSuccess: (result: TransactionCorrectionResult) => void;
};

type Language = 'en' | 'ne';

const COPY = {
    en: {
        details: 'Transaction details',
        correction: 'Correct transaction',
        close: 'Close',
        back: 'Back',
        type: 'Transaction type',
        amount: 'Amount (NPR)',
        date: 'Transaction date',
        note: 'Note',
        reason: 'Reason for correction',
        reasonPlaceholder: 'Explain why this transaction needs correction',
        correctionMode: 'Correction mode',
        reverseOnly: 'Reverse only',
        reverseAndReplace: 'Reverse and replace',
        replacementType: 'Replacement transaction type',
        replacementAmount: 'Replacement amount (NPR)',
        replacementNote: 'Replacement note',
        submit: 'Confirm correction',
        submitting: 'Processing...',
        cancel: 'Cancel',
        lent: 'Lent',
        borrowed: 'Borrowed',
        repaymentReceived: 'Repayment received',
        repaymentMade: 'Repayment made',
        success: 'Transaction corrected successfully.',
        errors: {
            CORRECTION_REASON_REQUIRED: 'Please provide a reason for the correction.',
            INVALID_REPLACEMENT_AMOUNT: 'Enter a valid replacement amount greater than zero.',
            CANNOT_REVERSE_A_REVERSAL: 'A reversal entry cannot be corrected.',
            TRANSACTION_ALREADY_REVERSED: 'This transaction has already been reversed.',
            TRANSACTION_ALREADY_REPLACED: 'This transaction already has a replacement.',
            CORRECTION_DRAFT_ID_REUSED: 'This correction conflicts with an earlier submission. Please try again.',
            TRANSACTION_CORRECTION_FAILED: 'Something went wrong. Please try again.',
        },
    },
    ne: {
        details: 'कारोबारको विवरण',
        correction: 'कारोबार सच्याउनुहोस्',
        close: 'बन्द गर्नुहोस्',
        back: 'पछाडि',
        type: 'कारोबारको प्रकार',
        amount: 'रकम (रु.)',
        date: 'कारोबार मिति',
        note: 'कैफियत',
        reason: 'सच्याउनुको कारण',
        reasonPlaceholder: 'यो कारोबार किन सच्याउनुपर्छ?',
        correctionMode: 'सच्याउने तरिका',
        reverseOnly: 'उल्ट्याउने मात्र',
        reverseAndReplace: 'उल्ट्याएर नयाँ कारोबार राख्ने',
        replacementType: 'नयाँ कारोबारको प्रकार',
        replacementAmount: 'नयाँ रकम (रु.)',
        replacementNote: 'नयाँ कैफियत',
        submit: 'सच्याउने पुष्टि गर्नुहोस्',
        submitting: 'प्रक्रियामा छ...',
        cancel: 'रद्द गर्नुहोस्',
        lent: 'दिएको',
        borrowed: 'लिएको',
        repaymentReceived: 'फिर्ता पाएको',
        repaymentMade: 'फिर्ता गरेको',
        success: 'कारोबार सफलतापूर्वक सच्याइयो।',
        errors: {
            CORRECTION_REASON_REQUIRED: 'कृपया कारोबार सच्याउनुको कारण लेख्नुहोस्।',
            INVALID_REPLACEMENT_AMOUNT: 'शून्यभन्दा बढी सही रकम लेख्नुहोस्।',
            CANNOT_REVERSE_A_REVERSAL: 'उल्ट्याइएको कारोबारलाई फेरि सच्याउन मिल्दैन।',
            TRANSACTION_ALREADY_REVERSED: 'यो कारोबार पहिले नै उल्ट्याइएको छ।',
            TRANSACTION_ALREADY_REPLACED: 'यो कारोबारको नयाँ प्रतिस्थापन पहिले नै राखिएको छ।',
            CORRECTION_DRAFT_ID_REUSED: 'यो अनुरोध पहिलेको अनुरोधसँग बाझिएको छ। फेरि प्रयास गर्नुहोस्।',
            TRANSACTION_CORRECTION_FAILED: 'केही समस्या भयो। फेरि प्रयास गर्नुहोस्।',
        },
    },
} satisfies Record<Language, object>;

const TRANSACTION_TYPES = [
    'LENT',
    'BORROWED',
    'REPAYMENT_RECEIVED',
    'REPAYMENT_MADE',
] as const;

function parseRupeesToPaisa(value: string): number | null {
    const normalized = value.trim();

    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        return null;
    }

    const [rupees, paisa = ''] = normalized.split('.');
    const amount = Number(rupees) * 100 + Number(paisa.padEnd(2, '0'));

    return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function formatPaisa(amountPaisa: number): string {
    return (amountPaisa / 100).toFixed(2);
}

function formatDate(timestamp: number, language: Language): string {
    return new Intl.DateTimeFormat(language === 'ne' ? 'ne-NP' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(timestamp));
}

function getTypeLabel(
    type: LedgerEntry['type'],
    language: Language,
): string {
    const copy = COPY[language];

    switch (type) {
        case 'LENT':
            return copy.lent;
        case 'BORROWED':
            return copy.borrowed;
        case 'REPAYMENT_RECEIVED':
            return copy.repaymentReceived;
        case 'REPAYMENT_MADE':
            return copy.repaymentMade;
    }
}

export function TransactionCorrectionModal({
    visible,
    originalEntry,
    onClose,
    onSuccess,
}: Props) {
    const { language } = useLanguage();
    const currentLanguage: Language = language === 'ne' ? 'ne' : 'en';
    const copy = COPY[currentLanguage];

    const [step, setStep] = useState<'details' | 'correction'>('details');
    const [amountText, setAmountText] = useState(
        formatPaisa(originalEntry.amountPaisa),
    );

    const vm = useCorrectTransactionViewModel(originalEntry);

    const isReversal = originalEntry.reversalOfEntryId !== null;

    const errorMessage = vm.error
        ? copy.errors[vm.error as keyof typeof copy.errors] ??
        vm.error
        : null;

    const handleSubmit = async () => {
        if (vm.mode === 'REVERSE_AND_REPLACE') {
            const parsedAmount = parseRupeesToPaisa(amountText);

            if (parsedAmount === null) {
                return;
            }

            const result = await vm.submit(parsedAmount);

            if (result) {
                onSuccess(result);
            }

            return;
        }

        const result = await vm.submit();

        if (result) {
            onSuccess(result);
        }
    };

    const handleClose = () => {
        setStep('details');
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleClose}
        >
            <View style={styles.overlay}>
                <View style={styles.modal}>
                    <View style={styles.header}>
                        <Text style={styles.title}>
                            {step === 'details' ? copy.details : copy.correction}
                        </Text>

                        <Pressable onPress={handleClose} hitSlop={12}>
                            <Text style={styles.closeText}>✕</Text>
                        </Pressable>
                    </View>

                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.content}
                    >
                        {step === 'details' ? (
                            <>
                                <DetailRow
                                    label={copy.type}
                                    value={getTypeLabel(originalEntry.type, currentLanguage)}
                                />
                                <DetailRow
                                    label={copy.amount}
                                    value={`NPR ${formatPaisa(originalEntry.amountPaisa)}`}
                                />
                                <DetailRow
                                    label={copy.date}
                                    value={formatDate(originalEntry.occurredAt, currentLanguage)}
                                />
                                <DetailRow
                                    label={copy.note}
                                    value={originalEntry.note || '—'}
                                />

                                {isReversal ? (
                                    <Text style={styles.warning}>
                                        {copy.errors.CANNOT_REVERSE_A_REVERSAL}
                                    </Text>
                                ) : (
                                    <Text style={styles.helper}>
                                        {currentLanguage === 'ne'
                                            ? 'सच्याउँदा पुरानो कारोबार मेटिँदैन। त्यसको उल्टो कारोबार र आवश्यक परे नयाँ कारोबार थपिन्छ।'
                                            : 'The original transaction is preserved. A reversal and, optionally, a replacement transaction will be recorded.'}
                                    </Text>
                                )}

                                <Pressable
                                    disabled={isReversal}
                                    style={[
                                        styles.primaryButton,
                                        isReversal && styles.disabledButton,
                                    ]}
                                    onPress={() => setStep('correction')}
                                >
                                    <Text style={styles.primaryButtonText}>
                                        {copy.correction}
                                    </Text>
                                </Pressable>

                                <Pressable style={styles.secondaryButton} onPress={handleClose}>
                                    <Text style={styles.secondaryButtonText}>{copy.close}</Text>
                                </Pressable>
                            </>
                        ) : (
                            <>
                                <Text style={styles.label}>{copy.correctionMode}</Text>

                                <View style={styles.segment}>
                                    <ModeButton
                                        label={copy.reverseOnly}
                                        selected={vm.mode === 'REVERSE_ONLY'}
                                        onPress={() => vm.setMode('REVERSE_ONLY')}
                                    />
                                    <ModeButton
                                        label={copy.reverseAndReplace}
                                        selected={vm.mode === 'REVERSE_AND_REPLACE'}
                                        onPress={() => vm.setMode('REVERSE_AND_REPLACE')}
                                    />
                                </View>

                                <Text style={styles.label}>{copy.reason}</Text>
                                <TextInput
                                    value={vm.reason}
                                    onChangeText={vm.setReason}
                                    placeholder={copy.reasonPlaceholder}
                                    multiline
                                    style={[styles.input, styles.multilineInput]}
                                    textAlignVertical="top"
                                />

                                {vm.mode === 'REVERSE_AND_REPLACE' ? (
                                    <>
                                        <Text style={styles.label}>{copy.replacementType}</Text>

                                        <View style={styles.typeList}>
                                            {TRANSACTION_TYPES.map((type) => (
                                                <ModeButton
                                                    key={type}
                                                    label={getTypeLabel(type, currentLanguage)}
                                                    selected={vm.replacementType === type}
                                                    onPress={() => vm.setReplacementType(type)}
                                                />
                                            ))}
                                        </View>

                                        <Text style={styles.label}>{copy.replacementAmount}</Text>
                                        <TextInput
                                            value={amountText}
                                            onChangeText={setAmountText}
                                            keyboardType="decimal-pad"
                                            placeholder="0.00"
                                            style={styles.input}
                                        />

                                        <Text style={styles.label}>{copy.replacementNote}</Text>
                                        <TextInput
                                            value={vm.replacementNote ?? ''}
                                            onChangeText={vm.setReplacementNote}
                                            style={styles.input}
                                        />
                                    </>
                                ) : null}

                                {errorMessage ? (
                                    <Text style={styles.error}>{errorMessage}</Text>
                                ) : null}

                                <Pressable
                                    disabled={vm.isSubmitting}
                                    style={[
                                        styles.primaryButton,
                                        vm.isSubmitting && styles.disabledButton,
                                    ]}
                                    onPress={() => void handleSubmit()}
                                >
                                    <Text style={styles.primaryButtonText}>
                                        {vm.isSubmitting ? copy.submitting : copy.submit}
                                    </Text>
                                </Pressable>

                                <Pressable
                                    disabled={vm.isSubmitting}
                                    style={styles.secondaryButton}
                                    onPress={() => setStep('details')}
                                >
                                    <Text style={styles.secondaryButtonText}>{copy.back}</Text>
                                </Pressable>
                            </>
                        )}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value}</Text>
        </View>
    );
}

function ModeButton({
    label,
    selected,
    onPress,
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            onPress={onPress}
            style={[styles.modeButton, selected && styles.selectedModeButton]}
        >
            <Text
                style={[
                    styles.modeButtonText,
                    selected && styles.selectedModeButtonText,
                ]}
            >
                {label}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    modal: {
        maxHeight: '90%',
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingBottom: 24,
    },
    header: {
        minHeight: 60,
        paddingHorizontal: 20,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#E5E7EB',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#111827',
    },
    closeText: {
        fontSize: 20,
        color: '#6B7280',
        padding: 4,
    },
    content: {
        padding: 20,
        gap: 14,
    },
    detailRow: {
        gap: 4,
        paddingBottom: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#E5E7EB',
    },
    detailLabel: {
        fontSize: 13,
        color: '#6B7280',
    },
    detailValue: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111827',
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
        marginBottom: -6,
    },
    helper: {
        color: '#4B5563',
        fontSize: 13,
        lineHeight: 20,
        backgroundColor: '#F3F4F6',
        padding: 12,
        borderRadius: 8,
    },
    warning: {
        color: '#B45309',
        backgroundColor: '#FEF3C7',
        padding: 12,
        borderRadius: 8,
        lineHeight: 20,
    },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        paddingHorizontal: 12,
        color: '#111827',
        fontSize: 15,
    },
    multilineInput: {
        minHeight: 90,
        paddingTop: 12,
    },
    segment: {
        gap: 8,
    },
    typeList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    modeButton: {
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    selectedModeButton: {
        borderColor: '#2563EB',
        backgroundColor: '#EFF6FF',
    },
    modeButtonText: {
        color: '#374151',
        fontSize: 13,
        fontWeight: '500',
    },
    selectedModeButtonText: {
        color: '#1D4ED8',
    },
    primaryButton: {
        minHeight: 48,
        borderRadius: 8,
        backgroundColor: '#2563EB',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        marginTop: 8,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
        fontSize: 15,
    },
    secondaryButton: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryButtonText: {
        color: '#4B5563',
        fontWeight: '600',
    },
    disabledButton: {
        opacity: 0.5,
    },
    error: {
        color: '#DC2626',
        fontSize: 13,
        lineHeight: 19,
    },
});
