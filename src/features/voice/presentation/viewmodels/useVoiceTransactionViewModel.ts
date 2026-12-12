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
import type { AppLanguage } from '../../../../shared/localization/translations';
import { resolveAccountByName } from '../../../accounts/application/usecases/resolveAccountByName';
import { speakBeforeListening, speakVoicePrompt } from '../../application/usecases/speakVoicePrompt';
import { formatVoiceTransactionSummary } from '../../application/usecases/formatVoiceTransactionSummary';
import {
    createSpokenConfirmationHandler,
    confirmPersonName,
} from '../../application/usecases/confirmationIntent';
import { resolveDirectionClarification } from '../../application/usecases/resolveDirectionClarification';
import type { TransactionDraft } from '../../../ledger/application/drafts/TransactionDraft';
import { translations } from '../../../../shared/localization/translations';

export type VoiceRecognitionMode =
    | 'TRANSACTION_INPUT'
    | 'CLARIFICATION_INPUT'
    | 'CONFIRMATION_INPUT';

export type VoiceTransactionState =
    | 'idle'
    | 'listening_for_transaction'
    | 'processing_transcript'
    | 'awaiting_clarification'
    | 'speaking_clarification'
    | 'speaking_transaction_summary'
    | 'awaiting_voice_confirmation'
    | 'speaking_confirmation_prompt'
    | 'creating_person'
    | 'saving'
    | 'completed'
    | 'cancelled'
    | 'error';

export function useVoiceTransactionViewModel() {
    const {
        speechRecognitionRepository,
        speechOutputRepository,
        parseLedgerUtterance,
        getAccounts,
        saveTransaction,
        createAccount,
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
    const [voiceState, setVoiceState] = useState<VoiceTransactionState>('idle');
    const [saveCompleted, setSaveCompleted] = useState(false);

    const requestIdRef = useRef(0);
    const isRecognizingRef = useRef(false);
    const accountsLoadingRef = useRef(false);
    const isSavingRef = useRef(false);
    const isCreatingPersonRef = useRef(false);
    const isMountedRef = useRef(true);
    const transcriptRef = useRef('');
    const accountsRef = useRef<Account[]>([]);
    const accountsLoadedRef = useRef(false);
    const selectedAccountIdRef = useRef<string | null>(null);
    const pendingUtteranceRef = useRef('');
    const clarificationFieldRef = useRef<
        'person' | 'person_name_confirmation' | 'amount' | 'direction' | null
    >(null);
    const languageRef = useRef<AppLanguage>('ne');
    const startRecognitionRef = useRef<
        ((language: string, mode: VoiceRecognitionMode) => Promise<void>) | null
    >(null);
    const clarificationHandlerRef = useRef<
        ((transcript: string, language: AppLanguage, requestId: number) => void) | null
    >(null);
    const confirmationHandlerRef = useRef<
        ((transcript: string, language: AppLanguage) => void) | null
    >(null);
    const [spokenConfirmationHandler] = useState(() =>
        createSpokenConfirmationHandler(),
    );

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
            speechOutputRepository.stop();
        };
    }, [speechRecognitionRepository, speechOutputRepository]);

    const promptAndListen = useCallback(
        async (
            text: string,
            language: AppLanguage,
            mode: VoiceRecognitionMode,
        ) => {
            setVoiceState(
                mode === 'CLARIFICATION_INPUT'
                    ? 'speaking_clarification'
                    : mode === 'CONFIRMATION_INPUT'
                        ? 'speaking_confirmation_prompt'
                        : 'speaking_transaction_summary',
            );
            try {
                await speakBeforeListening(
                    () =>
                        speakVoicePrompt(
                            speechOutputRepository,
                            text,
                            language === 'ne' ? 'ne-NP' : 'en-US',
                        ),
                    async () => {
                        setVoiceState(
                            mode === 'CONFIRMATION_INPUT'
                                ? 'awaiting_voice_confirmation'
                                : mode === 'CLARIFICATION_INPUT'
                                    ? 'awaiting_clarification'
                                    : 'idle',
                        );
                        await startRecognitionRef.current?.(
                            language === 'ne' ? 'ne-NP' : 'en-US',
                            mode,
                        );
                    },
                );
            } catch (cause) {
                console.warn('Voice prompt playback failed:', cause);
                if (isMountedRef.current) {
                    setError('SPEECH_OUTPUT_UNAVAILABLE');
                    setVoiceState(
                        mode === 'CONFIRMATION_INPUT'
                            ? 'awaiting_voice_confirmation'
                            : mode === 'CLARIFICATION_INPUT'
                                ? 'awaiting_clarification'
                                : 'idle',
                    );
                }
            }
        },
        [speechOutputRepository],
    );



    const processFinalUtterance = useCallback(
        async (
            utterance: string,
            requestId: number,
            accountId?: string | null,
            language: AppLanguage = languageRef.current,
            directionOverride?: TransactionType,
            parsedResult?: ParseLedgerUtteranceResult,
            personNameOverride?: string,
            preservePendingDraft: boolean = false,
        ): Promise<void> => {
            // Ignore callbacks from unmounted components or outdated sessions.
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
            setVoiceState('processing_transcript');
            setError(null);
            setParseResult(null);

            if (!preservePendingDraft) {
                setDraft(null);
                setIsReviewingDraft(false);
                setAccountResolution(null);
                setNewAccountName('');
                setNewAccountPhone('');
            }

            pendingUtteranceRef.current = utterance;

            console.log('[VOICE] Final utterance:', utterance);

            try {
                const result =
                    parsedResult ??
                    parseLedgerUtterance({
                        utterance,
                        directionOverride,
                        personNameOverride,
                    });

                console.log('[VOICE] Parser result:', result);

                // The request may have become outdated while processing.
                if (
                    !isMountedRef.current ||
                    requestId !== requestIdRef.current
                ) {
                    return;
                }

                setParseResult(result);

                // 1. Handle unrecognized speech.
                if (result.status === 'unrecognized') {
                    clarificationFieldRef.current = null;
                    setVoiceState('idle');

                    void promptAndListen(
                        translations[language].voiceUnrecognized,
                        language,
                        'TRANSACTION_INPUT',
                    );

                    return;
                }

                // 2. Handle missing transaction information.
                if (result.status === 'clarification') {
                    const field = result.fields[0] ?? 'person';

                    clarificationFieldRef.current = field;
                    pendingUtteranceRef.current = utterance;

                    setVoiceState('awaiting_clarification');

                    const prompt =
                        field === 'direction'
                            ? /फिर्ता|repay|repaid|repayment|returned/i.test(
                                utterance,
                            )
                                ? translations[language]
                                    .voiceAskRepaymentDirection
                                : translations[language].voiceAskDirection
                            : field === 'amount'
                                ? translations[language].voiceAskAmount
                                : translations[language].voiceAskPerson;

                    void promptAndListen(
                        prompt,
                        language,
                        'CLARIFICATION_INPUT',
                    );

                    return;
                }

                // 3. The parser returned a valid transaction intent.
                const intent = result.intent;

                // Validate the amount before creating any transaction draft.
                const amountResult = parseAmountToPaisa(
                    intent.amountRupees,
                );

                if (!amountResult.success) {
                    clarificationFieldRef.current = 'amount';
                    pendingUtteranceRef.current = utterance;

                    setVoiceState('awaiting_clarification');

                    void promptAndListen(
                        translations[language].voiceAskAmount,
                        language,
                        'CLARIFICATION_INPUT',
                    );

                    return;
                }

                const amountPaisa = amountResult.amountPaisa;

                // 4. Resolve the account.
                let resolution: VoiceAccountResolution;

                if (accountId) {
                    const selectedAccount = accountsRef.current.find(
                        (account) => account.id === accountId,
                    );

                    if (!selectedAccount) {
                        throw new Error('SELECTED_ACCOUNT_NOT_FOUND');
                    }

                    resolution = {
                        status: 'exact',
                        account: selectedAccount,
                    };
                } else {
                    resolution = resolveVoiceTransactionAccount(
                        intent,
                        accountsRef.current,
                    );
                }

                setAccountResolution(resolution);

                // 5. Exact account match: create the transaction draft.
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
                    setAmountText(String(amountPaisa / 100));
                    setNoteText(voiceDraft.note ?? '');

                    setSelectedAccountId(resolution.account.id);
                    selectedAccountIdRef.current = resolution.account.id;

                    setIsReviewingDraft(true);

                    clarificationFieldRef.current = null;
                    setVoiceState('speaking_transaction_summary');

                    void promptAndListen(
                        formatVoiceTransactionSummary(
                            voiceDraft,
                            language,
                        ),
                        language,
                        'CONFIRMATION_INPUT',
                    );

                    return;
                }

                // 6. Similar account matches: ask the user to identify the person.
                if (resolution.status === 'similar') {
                    // Never automatically select a fuzzy candidate.
                    clarificationFieldRef.current = 'person';

                    setVoiceState('awaiting_clarification');

                    const candidateNames = resolution.candidates
                        .map((candidate) => candidate.name)
                        .join(language === 'ne' ? ' वा ' : ' or ');

                    const prompt =
                        language === 'ne'
                            ? `यीमध्ये कुन व्यक्ति हो: ${candidateNames}? पूरा नाम भन्नुहोस्।`
                            : `Which person is this transaction with: ${candidateNames}? Please say the full name.`;

                    void promptAndListen(
                        prompt,
                        language,
                        'CLARIFICATION_INPUT',
                    );

                    return;
                }

                // 7. No existing account matched: prepare new-person confirmation.
                setNewAccountName(resolution.personName);

                const voiceDraft: VoiceTransactionDraft = {
                    draftId: `${requestId}-${Date.now()}`,
                    existingAccountId: null,
                    personName: resolution.personName,
                    newAccountPhoneNumber: null,
                    amountPaisa,
                    type: intent.type,
                    note: intent.note,
                    occurredAt: Date.now(),
                };

                setDraft(voiceDraft);

                setAmountText(String(amountPaisa / 100));
                setNoteText(intent.note ?? '');

                setIsReviewingDraft(true);
                setVoiceState('awaiting_clarification');

                clarificationFieldRef.current =
                    'person_name_confirmation';
                setSelectedAccountId(null);
                selectedAccountIdRef.current = null;

                void promptAndListen(
                    translations[language].voiceConfirmPersonName.replace(
                        '{name}',
                        resolution.personName,
                    ),
                    language,
                    'CLARIFICATION_INPUT',
                );
            } catch (cause: unknown) {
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

                    setVoiceState('error');
                }
            } finally {
                // Do not let an outdated request update the current UI state.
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
            promptAndListen,
        ],
    );




    const start = useCallback(
        async (
            language: string,
            mode: VoiceRecognitionMode = 'TRANSACTION_INPUT',
        ) => {
            if (
                isRecognizingRef.current ||
                (mode === 'TRANSACTION_INPUT' && isAccountsLoading) ||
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
            const appLanguage: AppLanguage = language
                .toLocaleLowerCase()
                .startsWith('ne')
                ? 'ne'
                : 'en';
            languageRef.current = appLanguage;
            const pendingRecognitionResult: { current: SpeechRecognitionResult | null } = {
                current: null,
            };
            isRecognizingRef.current = true;
            setIsRecognizing(true);
            setIsParsing(false);
            setTranscript('');
            transcriptRef.current = '';
            if (mode === 'TRANSACTION_INPUT') {
                setVoiceState('listening_for_transaction');
                setParseResult(null);
                setDraft(null);
                setIsReviewingDraft(false);
                setAmountText('');
                setNoteText('');
                setSelectedAccountId(null);
                selectedAccountIdRef.current = null;
                pendingUtteranceRef.current = '';
                clarificationFieldRef.current = null;
                hasSavedRef.current = false;
                spokenConfirmationHandler.reset();
                setSaveCompleted(false);
            } else {
                setVoiceState(
                    mode === 'CLARIFICATION_INPUT'
                        ? 'awaiting_clarification'
                        : 'awaiting_voice_confirmation',
                );
            }
            setError(null);

            const resultHandler = createVoiceRecognitionResultHandler({
                isCurrentSession: () =>
                    isMountedRef.current &&
                    requestId === requestIdRef.current,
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
                    pendingRecognitionResult.current = finalResult;
                },
            });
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
                    setVoiceState('error');
                }
            } finally {
                if (
                    isMountedRef.current &&
                    requestId === requestIdRef.current
                ) {
                    isRecognizingRef.current = false;
                    setIsRecognizing(false);
                    if (!pendingRecognitionResult.current) {
                        setVoiceState(
                            mode === 'TRANSACTION_INPUT'
                                ? 'idle'
                                : mode === 'CLARIFICATION_INPUT'
                                    ? 'awaiting_clarification'
                                    : 'awaiting_voice_confirmation',
                        );
                    }
                }
            }
            if (
                pendingRecognitionResult.current &&
                isMountedRef.current &&
                requestId === requestIdRef.current
            ) {
                if (mode === 'TRANSACTION_INPUT') {
                    void processFinalUtterance(
                        pendingRecognitionResult.current.transcript,
                        requestId,
                        undefined,
                        appLanguage,
                    );
                } else if (mode === 'CLARIFICATION_INPUT') {
                    clarificationHandlerRef.current?.(
                        pendingRecognitionResult.current.transcript,
                        appLanguage,
                        requestId,
                    );
                } else if (mode === 'CONFIRMATION_INPUT') {
                    confirmationHandlerRef.current?.(
                        pendingRecognitionResult.current.transcript,
                        appLanguage,
                    );
                }
            }
        },
        [
            loadAccounts,
            isAccountsLoading,
            processFinalUtterance,
            speechRecognitionRepository,
            spokenConfirmationHandler,
        ],
    );
    useEffect(() => {
        startRecognitionRef.current = start;
    }, [start]);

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

    const confirmNewPerson = useCallback(
        async (
            name: string,
            phoneNumber: string,
            language: AppLanguage,
            requestId: number,
        ) => {
            if (
                !draft ||
                isCreatingPersonRef.current ||
                !isMountedRef.current ||
                requestId !== requestIdRef.current
            ) {
                return;
            }

            let activeRequestId = requestId;
            if (isRecognizingRef.current) {
                activeRequestId = ++requestIdRef.current;
                speechRecognitionRepository.abort();
                isRecognizingRef.current = false;
                setIsRecognizing(false);
            }

            const normalizedName = name.trim();
            if (!normalizedName) {
                setError('INVALID_NAME');
                return;
            }

            isCreatingPersonRef.current = true;
            setVoiceState('creating_person');
            setError(null);
            try {
                const result = await createAccount({
                    name: normalizedName,
                    phoneNumber: phoneNumber.trim() || null,
                });
                if (!result.success) {
                    clarificationFieldRef.current =
                        'person_name_confirmation';
                    setError(result.error);
                    setVoiceState('awaiting_clarification');
                    return;
                }

                const account = result.account;
                clarificationFieldRef.current = null;
                const updatedAccounts = [
                    ...accountsRef.current.filter(
                        (existing) => existing.id !== account.id,
                    ),
                    account,
                ];
                accountsRef.current = updatedAccounts;
                setAccounts(updatedAccounts);
                setNewAccountName(account.name);
                setNewAccountPhone(account.phoneNumber ?? '');
                setAccountResolution({ status: 'exact', account });
                setSelectedAccountId(account.id);
                selectedAccountIdRef.current = account.id;
                setDraft({
                    ...draft,
                    existingAccountId: account.id,
                    personName: account.name,
                    newAccountPhoneNumber: null,
                });

                await processFinalUtterance(
                    pendingUtteranceRef.current,
                    activeRequestId,
                    account.id,
                    language,
                    undefined,
                    undefined,
                    undefined,
                    true,
                );
            } catch (cause) {
                console.error('Creating voice transaction person failed:', cause);
                setError(
                    cause instanceof Error
                        ? cause.message
                        : 'ACCOUNT_CREATION_FAILED',
                );
                setVoiceState('awaiting_clarification');
            } finally {
                isCreatingPersonRef.current = false;
            }
        },
        [
            createAccount,
            draft,
            processFinalUtterance,
            speechRecognitionRepository,
        ],
    );

    const processClarificationAnswer = useCallback(
        (
            answer: string,
            language: AppLanguage,
            requestId: number,
        ) => {
           

            const field = clarificationFieldRef.current;
            const pendingUtterance = pendingUtteranceRef.current;
            const normalizedAnswer = answer.trim();
            if (!field || !normalizedAnswer) {
                return;
            }

            if (field === 'person_name_confirmation') {
                void confirmPersonName(normalizedAnswer, async () => {
                    if (!draft) {
                        setError('VOICE_DRAFT_UNAVAILABLE');
                        return;
                    }
                    clarificationFieldRef.current = null;
                    await confirmNewPerson(
                        draft.personName,
                        newAccountPhone,
                        language,
                        requestId,
                    );
                }).then((intent) => {
                     if (
                !isMountedRef.current ||
                requestId !== requestIdRef.current
            ) {
                return;
            }
                    if (intent === 'positive') {
                        return;
                    }
                    if (intent === 'negative') {
                        clarificationFieldRef.current = 'person';
                        void promptAndListen(
                            translations[language].voiceAskPersonName,
                            language,
                            'CLARIFICATION_INPUT',
                        );
                        return;
                    }
                    void promptAndListen(
                        translations[language].voiceConfirmPersonName.replace(
                            '{name}',
                            draft?.personName ?? '',
                        ),
                        language,
                        'CLARIFICATION_INPUT',
                    );
                }).catch((cause: unknown) => {
                     if (
                !isMountedRef.current ||
                requestId !== requestIdRef.current
            ) {
                return;
            }
                    console.error(
                        'Confirming new person name failed:',
                        cause,
                    );
                    setError(
                        cause instanceof Error
                            ? cause.message
                            : 'PERSON_CONFIRMATION_FAILED',
                    );
                    setVoiceState('awaiting_clarification');
                });
                return;
            }

            if (field === 'direction') {
                const direction = resolveDirectionClarification(
                    normalizedAnswer,
                    pendingUtterance,
                );
                if (!direction) {
                    void promptAndListen(
                        /फिर्ता|फर्का|चुक्ता|भुक्तान|repay|paid back|return/i.test(
                            pendingUtterance,
                        )
                            ? translations[language].voiceAskRepaymentDirection
                            : translations[language].voiceAskDirection,
                        language,
                        'CLARIFICATION_INPUT',
                    );
                    return;
                }

                void processFinalUtterance(
                    pendingUtterance,
                    requestId,
                    undefined,
                    language,
                    direction,
                    undefined,
                    undefined,
                    true,
                );
                return;
            }

            if (field === 'amount') {
                const currency = language === 'ne' ? 'रुपैयाँ' : 'NPR';
                void processFinalUtterance(
                    `${pendingUtterance} ${normalizedAnswer} ${currency}`,
                    requestId,
                    undefined,
                    language,
                    undefined,
                    undefined,
                    undefined,
                    true,
                );
                return;
            }

            const nameResolution = resolveAccountByName({
                personName: normalizedAnswer,
                accounts: accountsRef.current,
            });

            if (nameResolution.status === 'exact') {
                void processFinalUtterance(
                    pendingUtterance,
                    requestId,
                    nameResolution.account.id,
                    language,
                    undefined,
                    undefined,
                    nameResolution.account.name,
                    true,
                );
                return;
            }

            const ambiguousCandidates: Account[] =
                nameResolution.status === 'ambiguous'
                    ? nameResolution.candidates
                    : nameResolution.status === 'similar'
                        ? nameResolution.candidates.map(
                            (candidate) => candidate.account,
                        )
                        : [];

            if (ambiguousCandidates.length > 0) {
                setAccountResolution({
                    status: 'similar',
                    candidates: ambiguousCandidates,
                });

                const candidateNames = ambiguousCandidates
                    .map((candidate) => candidate.name)
                    .join(language === 'ne' ? ' वा ' : ' or ');

                void promptAndListen(
                    language === 'ne'
                        ? `कृपया यीमध्ये पूरा नाम भन्नुहोस्: ${candidateNames}।`
                        : `Please say one of these full names: ${candidateNames}.`,
                    language,
                    'CLARIFICATION_INPUT',
                );
                return;
            }

            const candidateUtterances =
                language === 'ne'
                    ? /(?:लाई|लाइ|बाट|सँग|संग|ले)$/.test(normalizedAnswer)
                        ? [`${pendingUtterance} ${normalizedAnswer}`]
                        : ['लाई', 'बाट', 'सँग', 'ले'].map(
                            (marker) =>
                                `${pendingUtterance} ${normalizedAnswer}${marker}`,
                        )
                    : /^(?:to|from)\s/i.test(normalizedAnswer)
                        ? [`${pendingUtterance} ${normalizedAnswer}`]
                        : [
                            `${pendingUtterance} to ${normalizedAnswer}`,
                            `${pendingUtterance} from ${normalizedAnswer}`,
                            `${normalizedAnswer} ${pendingUtterance}`,
                        ];
            let selectedUtterance = candidateUtterances[0];
            let selectedResult: ParseLedgerUtteranceResult | undefined;

            for (const candidate of candidateUtterances) {
                const result = parseLedgerUtterance({
                    utterance: candidate,
                });
                selectedUtterance = candidate;
                selectedResult = result;
                if (
                    result.status !== 'clarification' ||
                    !result.fields.includes('person')
                ) {
                    break;
                }
            }

            void processFinalUtterance(
                selectedUtterance,
                requestId,
                undefined,
                language,
                undefined,
                selectedResult,
                undefined,
                true,
            );
        },

        [
            confirmNewPerson,
            draft,
            newAccountPhone,
            parseLedgerUtterance,
            processFinalUtterance,
            promptAndListen,
        ]
    );

    const selectPerson = useCallback((account: Account) => {
        if (!parseResult || !('intent' in parseResult)) {
            return;
        }

        const intent = parseResult.intent;
        const amountResult = parseAmountToPaisa(intent.amountRupees);

        if (!amountResult.success) {
            setError('INVALID_AMOUNT');
            return;
        }

        selectedAccountIdRef.current = account.id;
        setSelectedAccountId(account.id);
        setAccountResolution({ status: 'exact', account });

        setDraft({
            draftId: `${requestIdRef.current}-${Date.now()}`,
            existingAccountId: account.id,
            personName: account.name,
            newAccountPhoneNumber: null,
            amountPaisa: amountResult.amountPaisa,
            type: intent.type,
            note: intent.note,
            occurredAt: Date.now(),
        });
    }, [parseResult]);

    const announceDraft = useCallback(
        (updatedDraft: VoiceTransactionDraft | null) => {
            if (!updatedDraft || hasSavedRef.current) {
                return;
            }
            if (isRecognizingRef.current) {
                requestIdRef.current += 1;
                speechRecognitionRepository.abort();
                isRecognizingRef.current = false;
                setIsRecognizing(false);
            }
            setVoiceState('speaking_transaction_summary');
            void promptAndListen(
                formatVoiceTransactionSummary(
                    updatedDraft,
                    languageRef.current,
                ),
                languageRef.current,
                'CONFIRMATION_INPUT',
            );
        },
        [promptAndListen, speechRecognitionRepository],
    );

    const prepareWithSelectedPerson = useCallback(() => {
        const accountId = selectedAccountIdRef.current;
        if (!accountId) return;
        void processFinalUtterance(
            pendingUtteranceRef.current,
            requestIdRef.current,
            accountId,
            languageRef.current,
            undefined,
            undefined,
            undefined,
            true,
        );
    }, [processFinalUtterance]);

    const reviewUpdatedDraft = useCallback(() => {
        announceDraft(draft);
    }, [announceDraft, draft]);

    const updateAmount = useCallback((value: string) => {
        if (isRecognizingRef.current) {
            requestIdRef.current += 1;
            speechRecognitionRepository.abort();
            isRecognizingRef.current = false;
            setIsRecognizing(false);
        }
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
    }, [speechRecognitionRepository]);

    const updateType = useCallback(
        (type: TransactionType) => {
            setDraft((currentDraft) =>
                currentDraft ? { ...currentDraft, type } : currentDraft,
            );
            if (draft) {
                announceDraft({ ...draft, type });
            }
        },
        [announceDraft, draft],
    );

    const updateNote = useCallback((note: string) => {
        if (isRecognizingRef.current) {
            requestIdRef.current += 1;
            speechRecognitionRepository.abort();
            isRecognizingRef.current = false;
            setIsRecognizing(false);
        }
        setNoteText(note);
        setDraft((currentDraft) =>
            currentDraft
                ? { ...currentDraft, note: note.trim() || null }
                : currentDraft,
        );
    }, [speechRecognitionRepository]);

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
        const amountResult = parseAmountToPaisa(
            intent.amountRupees,
        );

        if (!amountResult.success) {
            setError('INVALID_AMOUNT');
            return;
        }
        setAccountResolution({ status: 'new', personName: intent.personName });
        setNewAccountName(intent.personName);
        setDraft({
            draftId: `${requestIdRef.current}-${Date.now()}`,
            existingAccountId: null,
            personName: intent.personName,
            newAccountPhoneNumber: null,
            amountPaisa: amountResult.amountPaisa,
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

        void confirmNewPerson(
            name,
            newAccountPhone,
            languageRef.current,
            requestIdRef.current,
        );
    }, [confirmNewPerson, draft, newAccountName, newAccountPhone]);

    const cancelDraft = useCallback(() => {
        if (isRecognizingRef.current) {
            requestIdRef.current += 1;
            speechRecognitionRepository.abort();
            isRecognizingRef.current = false;
            setIsRecognizing(false);
        }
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
        spokenConfirmationHandler.reset();
        setVoiceState('idle');
    }, [speechRecognitionRepository, spokenConfirmationHandler]);

    const confirmDraft = useCallback(async (): Promise<boolean> => {
        if (
            !draft ||
            isSavingRef.current ||
            hasSavedRef.current ||
            isParsing
        ) {
            return false;
        }

        if (isRecognizingRef.current) {
            requestIdRef.current += 1;
            speechRecognitionRepository.abort();
            isRecognizingRef.current = false;
            setIsRecognizing(false);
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
            setError('PERSON_CONFIRMATION_REQUIRED');
            return false;
        }

        const accountId = draft.existingAccountId;
        const confirmedDraft: VoiceTransactionDraft = {
            ...draft,
            personName: draft.personName,
            newAccountPhoneNumber: null,
            amountPaisa: draft.amountPaisa,
            note: noteText.trim() || null,
        };

        isSavingRef.current = true;
        setIsSaving(true);
        setVoiceState('saving');
        setError(null);
        try {
            const transactionDraft: TransactionDraft = {
                draftId: confirmedDraft.draftId,
                accountId,
                personName: confirmedDraft.personName,
                amountPaisa: confirmedDraft.amountPaisa,
                type: confirmedDraft.type,
                note: confirmedDraft.note,
                occurredAt: confirmedDraft.occurredAt,
            };
            const result = await saveTransaction({
                draft: transactionDraft,
                source: 'VOICE',
            });
            if (!result.success) {
                setError(result.error);
                setVoiceState('error');
                return false;
            }
            hasSavedRef.current = true;
            setSaveCompleted(true);
            setVoiceState('completed');
            try {
                await speakVoicePrompt(
                    speechOutputRepository,
                    translations[languageRef.current].voiceTransactionSaved,
                    languageRef.current === 'ne' ? 'ne-NP' : 'en-US',
                );
            } catch (speechError) {
                console.warn('Voice success announcement failed:', speechError);
                setError('SPEECH_OUTPUT_UNAVAILABLE');
            }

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
            setTranscript('');
            transcriptRef.current = '';
            clarificationFieldRef.current = null;
            pendingUtteranceRef.current = '';
            setVoiceState('idle');
            return true;
        } catch (cause) {
            console.error('Saving voice transaction failed:', cause);
            setError(
                cause instanceof Error
                    ? cause.message
                    : 'VOICE_TRANSACTION_SAVE_FAILED',
            );
            setVoiceState('error');
            return false;
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    }, [
        amountText,
        draft,
        isParsing,
        saveTransaction,
        speechOutputRepository,
        speechRecognitionRepository,
        noteText,
    ]);

    const processConfirmationAnswer = useCallback(
        (transcriptValue: string, language: AppLanguage) => {
            if (hasSavedRef.current || isSavingRef.current) {
                return;
            }
            if (!draft) {
                setError('VOICE_DRAFT_UNAVAILABLE');
                setVoiceState('awaiting_clarification');
                return;
            }

            void spokenConfirmationHandler.handle(transcriptValue, confirmDraft)
                .then((intent) => {
                    if (intent === 'positive') {
                        return;
                    }

                    if (intent === 'negative') {
                        cancelDraft();
                        setVoiceState('cancelled');
                        void speakVoicePrompt(
                            speechOutputRepository,
                            translations[language].voiceTransactionCancelled,
                            language === 'ne' ? 'ne-NP' : 'en-US',
                        ).catch((cause: unknown) => {
                            console.warn(
                                'Cancellation announcement failed:',
                                cause,
                            );
                            setError('SPEECH_OUTPUT_UNAVAILABLE');
                        });
                        return;
                    }

                    setVoiceState('speaking_confirmation_prompt');
                    void promptAndListen(
                        `${translations[language].voiceConfirmationUnclear} ${formatVoiceTransactionSummary(draft, language)}`,
                        language,
                        'CONFIRMATION_INPUT',
                    );
                })
                .catch((cause: unknown) => {
                    console.error('Processing spoken confirmation failed:', cause);
                    setError('VOICE_TRANSACTION_SAVE_FAILED');
                    setVoiceState('error');
                });
        },
        [
            cancelDraft,
            confirmDraft,
            draft,
            promptAndListen,
            speechOutputRepository,
            spokenConfirmationHandler,
        ],
    );

    useEffect(() => {
        clarificationHandlerRef.current = processClarificationAnswer;
        confirmationHandlerRef.current = processConfirmationAnswer;
    }, [processClarificationAnswer, processConfirmationAnswer]);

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
        voiceState,
        saveCompleted,
        start,
        stop,
        retryAccounts: () => void loadAccounts(true),
        selectPerson,
        prepareWithSelectedPerson,
        updateAmount,
        updateType,
        updateNote,
        reviewUpdatedDraft,
        updateNewAccountName,
        updateNewAccountPhone,
        chooseCreateNewAccount,
        continueWithNewAccount,
        cancelDraft,
        confirmDraft,
    };
}
