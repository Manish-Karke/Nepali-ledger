
import { useCallback, useRef, useState } from 'react';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import { TransactionCorrectionInput, TransactionCorrectionResult } from '../../domain/types/TransactionCorrection';


type CorrectionMode = TransactionCorrectionInput['mode'];

export function useCorrectTransactionViewModel(
    originalEntry: LedgerEntry,
) {
    const { correctTransaction, generateId } = useAppDependencies();

    const [mode, setMode] = useState<CorrectionMode>('REVERSE_ONLY');
    const [reason, setReason] = useState('');

    const [replacementType, setReplacementType] =
        useState<LedgerEntry['type']>(originalEntry.type);

    const [replacementAmountPaisa, setReplacementAmountPaisa] =
        useState(originalEntry.amountPaisa);

    const [replacementNote, setReplacementNote] =
        useState<string | null>(originalEntry.note);

    const [replacementOccurredAt, setReplacementOccurredAt] =
        useState(originalEntry.occurredAt);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [result, setResult] =
        useState<TransactionCorrectionResult | null>(null);

    const submittingRef = useRef(false);


    const submit = useCallback(
        async (replacementAmountPaisaOverride?: number) => {
            if (submittingRef.current) return null;

            setError(null);
            setResult(null);

            if (!reason.trim()) {
                setError('CORRECTION_REASON_REQUIRED');
                return null;
            }

            const amountToSubmit =
                replacementAmountPaisaOverride ?? replacementAmountPaisa;

            if (
                mode === 'REVERSE_AND_REPLACE' &&
                (!Number.isSafeInteger(amountToSubmit) || amountToSubmit <= 0)
            ) {
                setError('INVALID_REPLACEMENT_AMOUNT');
                return null;
            }

            if (originalEntry.reversalOfEntryId !== null) {
                setError('CANNOT_REVERSE_A_REVERSAL');
                return null;
            }

            submittingRef.current = true;
            setIsSubmitting(true);

            try {
                const baseInput = {
                    originalEntryId: originalEntry.id,
                    ledgerId: originalEntry.ledgerId,
                    reason: reason.trim(),
                    draftId: generateId(),
                };

                const input: TransactionCorrectionInput =
                    mode === 'REVERSE_ONLY'
                        ? { ...baseInput, mode: 'REVERSE_ONLY' }
                        : {
                            ...baseInput,
                            mode: 'REVERSE_AND_REPLACE',
                            replacement: {
                                type: replacementType,
                                amountPaisa: amountToSubmit,
                                note: replacementNote,
                                occurredAt: replacementOccurredAt,
                                source: 'MANUAL',
                            },
                        };

                const correctionResult = await correctTransaction(input);
                setResult(correctionResult);
                return correctionResult;
            } catch (cause) {
                const errorCode =
                    cause instanceof Error
                        ? cause.message
                        : 'TRANSACTION_CORRECTION_FAILED';

                setError(errorCode);
                return null;
            } finally {
                submittingRef.current = false;
                setIsSubmitting(false);
            }
        },
        [
            correctTransaction,
            generateId,
            mode,
            originalEntry,
            reason,
            replacementAmountPaisa,
            replacementNote,
            replacementOccurredAt,
            replacementType,
        ],
    );


    return {
        mode,
        setMode,

        reason,
        setReason,

        replacementType,
        setReplacementType,

        replacementAmountPaisa,
        setReplacementAmountPaisa,

        replacementNote,
        setReplacementNote,

        replacementOccurredAt,
        setReplacementOccurredAt,

        isSubmitting,
        error,
        result,

        submit,
    };
}
