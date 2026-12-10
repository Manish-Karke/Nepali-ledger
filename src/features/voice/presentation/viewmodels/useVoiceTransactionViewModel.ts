import { useCallback, useEffect, useRef, useState } from 'react';

import { parseAmountToPaisa } from '../../../ledger/domain/utils/parseAmountToPaisa';
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import { useAppDependencies } from '../../../../di/AppDependenciesProvider';
import { startSpeechRecognition } from '../../application/usecases/startSpeechRecognition';
import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';
import type { Account } from '../../../ledger/domain/entities/Account';
import type { ParseLedgerUtteranceResult } from '../../application/usecases/parseLedgerUtterance';
import { createVoiceRecognitionResultHandler } from './voiceRecognitionResultHandler';
import type { VoiceTransactionDraft } from '../../domain/entities/VoiceTransactionDraft';
import { resolveVoiceTransactionAccount } from '../../application/usecases/resolveVoiceTransactionAccount';
import type { VoiceAccountResolution } from '../../application/usecases/resolveVoiceTransactionAccount';

export function useVoiceTransactionViewModel() {
    const {
        speechRecognitionRepository,
        parseLedgerUtterance,
        getAccounts,
        confirmVoiceTransaction,
    } = useAppDependencies();

    const [transcript, setTranscript] = useState('');
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [isAccountsLoading, setIsAccountsLoading] = useState(false);
    const [isAccountsLoaded, setIsAccountsLoaded] = useState(false);
    const [accountsLoadError, setAccountsLoadError] = useState(false);
    const [isRecognizing, setIsRecognizing] = useState(false);
    const [isParsing, setIsParsing] = useState(false);
    const hasSavedRef = useRef(false);
    const [parseResult, setParseResult] =
        useState<ParseLedgerUtteranceResult | null>(null);
    const [draft, setDraft] = useState<VoiceTransactionDraft | null>(null);
    const [isReviewingDraft, setIsReviewingDraft] = useState(false);
    const [accountResolution, setAccountResolution] =
        useState<VoiceAccountResolution | null>(null);
    const [newAccountName, setNewAccountName] = useState('');
    const [newAccountPhone, setNewAccountPhone] = useState('');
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
                console.warn('[VOICE LIFECYCLE] Abort requested', {
                    timestamp: Date.now(),
                    caller: 'useVoiceTransactionViewModel.cleanup',
                    reason: 'viewmodel-unmounted',
                    requestId: requestIdRef.current,
                });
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
            setIsReviewingDraft(false);
            setAccountResolution(null);
            setNewAccountName('');
            setNewAccountPhone('');
            setAccountResolution(null);
            setNewAccountName('');
            setNewAccountPhone('');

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

                    if (
                        result.status === 'ready_for_confirmation' ||
                        result.status === 'clarification'
                    ) {
                        const intent =
                            'intent' in result
                                ? result.intent
                                : null;
                        if (intent) {
                            const parsedAmountPaisa =
                                result.status === 'ready_for_confirmation'
                                    ? result.draft.amountPaisa
                                    : null;
                            const amountResult =
                                parsedAmountPaisa === null
                                    ? parseAmountToPaisa(intent.amountRupees)
                                    : null;
                            const amountPaisa =
                                parsedAmountPaisa ??
                                (amountResult?.success
                                    ? amountResult.amountPaisa
                                    : 0);
                            const resolution = resolveVoiceTransactionAccount(
                                intent,
                                accountsRef.current,
                            );
                            setAccountResolution(resolution);

                            if (resolution.status === 'exact') {
                                const voiceDraft: VoiceTransactionDraft = {
                                    draftId: `${requestId}-${Date.now()}`,
                                    existingAccountId: resolution.account.id,
                                    personName: resolution.account.name,
                                    newAccountPhoneNumber: null,
                                    amountPaisa,
                                    type: intent.type,
                                    note: intent.note,
                                    occurredAt: Date.now(),
                                };
                                setDraft(voiceDraft);
                                setAmountText(
                                    String(voiceDraft.amountPaisa / 100),
                                );
                                setNoteText(voiceDraft.note ?? '');
                                setSelectedAccountId(resolution.account.id);
                                selectedAccountIdRef.current =
                                    resolution.account.id;
                            } else if (resolution.status === 'new') {
                                setNewAccountName(resolution.personName);
                                setDraft({
                                    draftId: `${requestId}-${Date.now()}`,
                                    existingAccountId: null,
                                    personName: resolution.personName,
                                    newAccountPhoneNumber: null,
                                    amountPaisa,
                                    type: intent.type,
                                    note: intent.note,
                                    occurredAt: Date.now(),
                                });
                                setAmountText(String(amountPaisa / 100));
                                setNoteText(intent.note ?? '');
                            }
                        }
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
            }

            const requestId = ++requestIdRef.current;
            isRecognizingRef.current = true;
            setIsRecognizing(true);
            setIsParsing(false);
            setTranscript('');
            transcriptRef.current = '';
            setParseResult(null);
            setDraft(null);
            setIsReviewingDraft(false);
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
            timestamp: Date.now(),
            caller: 'useVoiceTransactionViewModel.stop',
            reason: 'manual-button',
            isRecognizing: isRecognizingRef.current,
            requestId: requestIdRef.current,
        });
        if (isRecognizingRef.current) {
            speechRecognitionRepository.stop();
        }
    }, [speechRecognitionRepository]);

    const selectPerson = useCallback((account: Account) => {
        selectedAccountIdRef.current = account.id;
        setSelectedAccountId(account.id);
        setAccountResolution({ status: 'exact', account });
        if (
            parseResult &&
            'intent' in parseResult
        ) {
            const amountResult =
                parseAmountToPaisa(parseResult.intent.amountRupees);
            setDraft({
                draftId: `${requestIdRef.current}-${Date.now()}`,
                existingAccountId: account.id,
                personName: account.name,
                newAccountPhoneNumber: null,
                amountPaisa: amountResult.success
                    ? amountResult.amountPaisa
                    : 0,
                type: parseResult.intent.type,
                note: parseResult.intent.note,
                occurredAt: Date.now(),
            });
        }
    }, [parseResult]);

    const prepareWithSelectedPerson = useCallback(() => {
        const accountId = selectedAccountIdRef.current;
        if (!accountId) return;
        setDraft((currentDraft) =>
            currentDraft
                ? { ...currentDraft, existingAccountId: accountId }
                : currentDraft,
        );
        setIsReviewingDraft(true);
    }, []);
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

    const updateNewAccountName = useCallback((name: string) => {
        setNewAccountName(name);
    }, []);

    const updateNewAccountPhone = useCallback((phone: string) => {
        setNewAccountPhone(phone);
    }, []);

    const chooseCreateNewAccount = useCallback(() => {
        if (
            !parseResult ||
            !('intent' in parseResult)
        ) return;
        const intent = parseResult.intent;
        const amountResult = parseAmountToPaisa(intent.amountRupees);
        setAccountResolution({ status: 'new', personName: intent.personName });
        setNewAccountName(intent.personName);
        setDraft({
            draftId: `${requestIdRef.current}-${Date.now()}`,
            existingAccountId: null,
            personName: intent.personName,
            newAccountPhoneNumber: null,
            amountPaisa: amountResult.success ? amountResult.amountPaisa : 0,
            type: intent.type,
            note: intent.note,
            occurredAt: Date.now(),
        });
        setAmountText(
            amountResult.success ? String(amountResult.amountPaisa / 100) : '',
        );
        setNoteText(intent.note ?? '');
        setSelectedAccountId(null);
        selectedAccountIdRef.current = null;
    }, [parseResult]);

    const continueWithNewAccount = useCallback(() => {
        const name = newAccountName.trim();
        if (!name) {
            setError('INVALID_NAME');
            return;
        }

        if (!draft || draft.existingAccountId) {
            setError('VOICE_DRAFT_UNAVAILABLE');
            return;
        }

        setDraft((currentDraft) =>
            currentDraft
                ? { ...currentDraft, personName: name }
                : currentDraft,
        );
        setError(null);
        setIsReviewingDraft(true);
    }, [draft, newAccountName]);

    const cancelDraft = useCallback(() => {
        setDraft(null);
        setIsReviewingDraft(false);
        setAccountResolution(null);
        setNewAccountName('');
        setNewAccountPhone('');
        setSelectedAccountId(null);
        selectedAccountIdRef.current = null;
        setParseResult(null);
        setAmountText('');
        setNoteText('');
        setError(null);
        hasSavedRef.current = false;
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

        const normalizedAmountText = amountText.trim();
        const amountRupees = Number(normalizedAmountText);
        const amountMatchesDraft =
            /^\d+(?:\.\d{1,2})?$/.test(normalizedAmountText) &&
            Number.isFinite(amountRupees) &&
            amountRupees > 0 &&
            Number.isSafeInteger(draft.amountPaisa) &&
            draft.amountPaisa > 0 &&
            amountRupees === draft.amountPaisa / 100;
        if (!amountMatchesDraft) {
            setError('INVALID_AMOUNT');
            return false;
        }

        if (!draft.existingAccountId) {
            const name = newAccountName.trim();
            if (!name) {
                setError('INVALID_NAME');
                return false;
            }
        }

        const confirmedDraft: VoiceTransactionDraft = {
            ...draft,
            personName: draft.existingAccountId
                ? draft.personName
                : newAccountName.trim(),
            newAccountPhoneNumber: draft.existingAccountId
                ? null
                : newAccountPhone.trim() || null,
            amountPaisa: draft.amountPaisa,
            note: noteText.trim() || null,
        };

        isSavingRef.current = true;
        setIsSaving(true);
        setError(null);
        try {
            const result =
                await confirmVoiceTransaction(confirmedDraft);
            if (!result.success) {
                setError(result.error);
                return false;
            }
            hasSavedRef.current = true;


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
    confirmVoiceTransaction,
    newAccountName,
    newAccountPhone,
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
        isReviewingDraft,
        accountResolution,
        newAccountName,
        newAccountPhone,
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
        updateNewAccountName,
        updateNewAccountPhone,
        chooseCreateNewAccount,
        continueWithNewAccount,
        cancelDraft,
        confirmDraft,
    };
}
