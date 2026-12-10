import { useCallback, useEffect, useRef, useState } from 'react';

import { parseAmountToPaisa } from '../../../ledger/domain/utils/parseAmountToPaisa';
import type { TransactionDraft } from '../../../ledger/application/drafts/TransactionDraft';
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import { useAppDependencies } from '../../../../di/AppDependenciesProvider';
import { startSpeechRecognition } from '../../application/usecases/startSpeechRecognition';
import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';
import type { Account } from '../../../ledger/domain/entities/Account';
import type { ParseLedgerUtteranceResult } from '../../application/usecases/parseLedgerUtterance';
import { createVoiceRecognitionResultHandler } from './voiceRecognitionResultHandler';

export function useVoiceTransactionViewModel() {
    const {
        speechRecognitionRepository,
        parseLedgerUtterance,
        getAccounts,
        saveTransaction,
    } = useAppDependencies();

    const [transcript, setTranscript] = useState('');
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [isAccountsLoading, setIsAccountsLoading] = useState(false);
    const [isAccountsLoaded, setIsAccountsLoaded] = useState(false);
    const [accountsLoadError, setAccountsLoadError] = useState(false);
    const [isRecognizing, setIsRecognizing] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const [hasSaved, setHasSaved] = useState(false);
    const hasSavedRef = useRef(false);
    const [parseResult, setParseResult] =
        useState<ParseLedgerUtteranceResult | null>(null);
    const [draft, setDraft] = useState<TransactionDraft | null>(null);
    const [amountText, setAmountText] = useState('');
    const [noteText, setNoteText] = useState('');
    const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
        null,
    );
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const requestIdRef = useRef(0);
    const isRecognizingRef = useRef(false);
    const accountsLoadingRef = useRef(false);
    const isSavingRef = useRef(false);
    const isMountedRef = useRef(true);
    const transcriptRef = useRef('');
    const accountsRef = useRef<Account[]>([]);
    const accountsLoadedRef = useRef(false);
    const selectedAccountIdRef = useRef<string | null>(null);

    const loadAccounts = useCallback(
        async (showLoading: boolean = true): Promise<Account[] | null> => {
            if (accountsLoadingRef.current) {
                return null;
            }
            accountsLoadingRef.current = true;
            if (showLoading) {
                setIsAccountsLoading(true);
                setAccountsLoadError(false);
            }

            try {
                const loadedAccounts = await getAccounts();
                if (!isMountedRef.current) {
                    return null;
                }

                accountsRef.current = loadedAccounts;
                accountsLoadedRef.current = true;
                setAccounts(loadedAccounts);
                setIsAccountsLoaded(true);
                setAccountsLoadError(false);
                return loadedAccounts;
            } catch (cause) {
                console.error('Loading voice transaction accounts failed:', cause);
                if (isMountedRef.current) {
                    setAccountsLoadError(true);
                }
                return null;
            } finally {
                accountsLoadingRef.current = false;
                if (isMountedRef.current) {
                    setIsAccountsLoading(false);
                }
            }
        },
        [getAccounts],
    );

    useEffect(() => {
        console.log('[VOICE LIFECYCLE] ViewModel mounted');

        isMountedRef.current = true;

        return () => {
            console.log('[VOICE LIFECYCLE] ViewModel unmounting', {
                isRecognizing: isRecognizingRef.current,
                requestId: requestIdRef.current,
            });

            isMountedRef.current = false;
            requestIdRef.current += 1;

            if (isRecognizingRef.current) {
                console.warn('[VOICE LIFECYCLE] Aborting active recognition');
                speechRecognitionRepository.abort();
            }
        };
    }, [speechRecognitionRepository]);

    const processFinalUtterance = useCallback(
        async (
            utterance: string,
            requestId: number,
            accountId?: string | null,
        ) => {
            if (
                !isMountedRef.current ||
                requestId !== requestIdRef.current
            ) {
                return;
            }

            if (accountsLoadError || isAccountsLoading) {
                setError('ACCOUNTS_UNAVAILABLE');
                return;
            }

            setIsParsing(true);
            setError(null);
            setParseResult(null);
            setDraft(null);

            console.log('[VOICE] Final utterance:', utterance);

            try {
                const result = parseLedgerUtterance({
                    utterance,
                    accounts: accountsRef.current,
                    selectedAccountId: accountId,
                });

                console.log('[VOICE] Parser result:', result);

                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    setParseResult(result);

                    if (result.status === 'ready_for_confirmation') {
                        setDraft(result.draft);
                        setAmountText(
                            String(result.draft.amountPaisa / 100),
                        );
                        setNoteText(result.draft.note ?? '');
                        setSelectedAccountId(result.draft.accountId);
                        selectedAccountIdRef.current =
                            result.draft.accountId;
                    }
                }
            } catch (cause) {
                console.error(
                    'Parsing voice transaction failed:',
                    cause,
                );

                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    setError(
                        cause instanceof Error
                            ? cause.message
                            : 'TRANSACTION_PARSE_FAILED',
                    );
                }
            } finally {
                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    setIsParsing(false);
                }
            }
        },
        [
            accountsLoadError,
            isAccountsLoading,
            parseLedgerUtterance,
        ],
    );


    const start = useCallback(
        async (language: string) => {
            if (
                isRecognizingRef.current ||
                isAccountsLoading ||
                accountsLoadingRef.current
            ) {
                return;
            }

            if (!accountsLoadedRef.current) {
                const loadedAccounts = await loadAccounts(true);
                if (!isMountedRef.current) {
                    return;
                }
                if (!loadedAccounts) {
                    setError('ACCOUNTS_UNAVAILABLE');
                    return;
                }
                if (loadedAccounts.length === 0) {
                    setError('NO_ACCOUNTS');
                    return;
                }
            }
            if (accountsRef.current.length === 0) {
                setError('NO_ACCOUNTS');
                return;
            }

            const requestId = ++requestIdRef.current;
            isRecognizingRef.current = true;
            setIsRecognizing(true);
            setIsParsing(false);
            setTranscript('');
            transcriptRef.current = '';
            setParseResult(null);
            setDraft(null);
            setAmountText('');
            setNoteText('');
            setSelectedAccountId(null);
            selectedAccountIdRef.current = null;
            setError(null);

            const resultHandler = createVoiceRecognitionResultHandler({
                onTranscript: (nextTranscript) => {
                    if (
                        isMountedRef.current &&
                        requestId === requestIdRef.current
                    ) {
                        transcriptRef.current = nextTranscript;
                        setTranscript(nextTranscript);
                    }
                },
                onFinalResult: (finalResult: SpeechRecognitionResult) => {
                    void processFinalUtterance(
                        finalResult.transcript,
                        requestId,
                    );

                },
            });
            hasSavedRef.current = false;
            setHasSaved(false);
            try {
                const finalResult = await startSpeechRecognition(
                    speechRecognitionRepository,
                    language,
                    resultHandler,
                );
                console.log('[VOICE] Promise returned:', finalResult);

                resultHandler(finalResult);
            } catch (cause) {
                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    console.error('Voice transaction recognition failed:', cause);
                    setError(
                        cause instanceof Error
                            ? cause.message
                            : 'SPEECH_RECOGNITION_FAILED',
                    );
                }
            } finally {
                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    isRecognizingRef.current = false;
                    setIsRecognizing(false);
                }
            }
        },
        [
            loadAccounts,
            isAccountsLoading,
            processFinalUtterance,
            speechRecognitionRepository,
        ],
    );

    const stop = useCallback(() => {
         console.log('[VOICE] Stop requested', {
        isRecognizing: isRecognizingRef.current,
    });
        if (isRecognizingRef.current) {
            speechRecognitionRepository.stop();
        }
    }, [speechRecognitionRepository]);

    const selectPerson = useCallback((account: Account) => {
        selectedAccountIdRef.current = account.id;
        setSelectedAccountId(account.id);
        setDraft((currentDraft) =>
            currentDraft
                ? {
                    ...currentDraft,
                    accountId: account.id,
                    personName: account.name,
                }
                : currentDraft,
        );
    }, []);

    const prepareWithSelectedPerson = useCallback(() => {
        const accountId = selectedAccountIdRef.current;
        const utterance = transcriptRef.current.trim();

        if (!accountId || !utterance) {
            return;
        }

        console.log('[VOICE] Reprocessing utterance:', utterance);

        void processFinalUtterance(
            utterance,
            requestIdRef.current,
            accountId,
        );
    }, [processFinalUtterance]);
    const updateAmount = useCallback((value: string) => {
        setAmountText(value);
        const amountResult = parseAmountToPaisa(value);
        if (amountResult.success) {
            setDraft((currentDraft) =>
                currentDraft
                    ? {
                        ...currentDraft,
                        amountPaisa: amountResult.amountPaisa,
                    }
                    : currentDraft,
            );
        }
    }, []);

    const updateType = useCallback((type: TransactionType) => {
        setDraft((currentDraft) =>
            currentDraft ? { ...currentDraft, type } : currentDraft,
        );
    }, []);

    const updateNote = useCallback((note: string) => {
        setNoteText(note);
        setDraft((currentDraft) =>
            currentDraft
                ? { ...currentDraft, note: note.trim() || null }
                : currentDraft,
        );
    }, []);

    const confirmDraft = useCallback(async (): Promise<boolean> => {
        if (
            !draft ||
            isSavingRef.current ||
            hasSavedRef.current ||
            isRecognizing ||
            isParsing
        ) {
            return false;
        }

        const amountResult = parseAmountToPaisa(amountText);
        if (!amountResult.success) {
            setError('INVALID_AMOUNT');
            return false;
        }

        const account = accountsRef.current.find(
            (item) => item.id === draft.accountId,
        );
        if (!account) {
            setError('ACCOUNT_NOT_FOUND');
            return false;
        }

        const confirmedDraft: TransactionDraft = {
            ...draft,
            personName: account.name,
            amountPaisa: amountResult.amountPaisa,
            note: noteText.trim() || null,
        };

        isSavingRef.current = true;
        setIsSaving(true);
        setError(null);
        try {
            const result = await saveTransaction({
                draft: confirmedDraft,
                source: 'VOICE',
            });
            if (!result.success) {
                setError(result.error);
                return false;
            }
            hasSavedRef.current = true;
            setHasSaved(true);


            return true;
        } catch (cause) {
            console.error('Saving voice transaction failed:', cause);
            setError(
                cause instanceof Error
                    ? cause.message
                    : 'VOICE_TRANSACTION_SAVE_FAILED',
            );
            return false;
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    }, [
    amountText,
    draft,
    isRecognizing,
    isParsing,
    noteText,
    saveTransaction,
]);
    return {
        transcript,
        accounts,
        isAccountsLoading,
        isAccountsLoaded,
        accountsLoadError,
        isRecognizing,
        isParsing,
        parseResult,
        draft,
        amountText,
        noteText,
        selectedAccountId,
        isSaving,
        error,
        start,
        stop,
        retryAccounts: () => void loadAccounts(true),
        selectPerson,
        prepareWithSelectedPerson,
        updateAmount,
        updateType,
        updateNote,
        confirmDraft,
    };
}
