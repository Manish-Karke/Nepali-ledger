# Voice transaction flow

## What this feature does

The voice transaction flow converts a final speech-recognition transcript into
a transaction draft, matches the spoken person to an existing SQLite account,
and presents the draft for editing. It does not create accounts and does not
save a transaction until the user presses **Confirm and save**.

For example:

> मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।

The parser produces an intent for person `राम`, type `LENT`, and amount `2000`
rupees. If that name matches exactly one existing account, the review form is
prepared with that account and `200000` paisa. The user can edit the person,
amount, transaction type, and note before confirming.

## End-to-end flow

1. The dashboard opens `/voice-transaction`. The existing `/voice-test` route
   remains available for speech-recognition testing.
2. The view model loads accounts through the injected `getAccounts` use case.
   That use case reads the current ledger's accounts from SQLite.
3. Speech is started through the injected speech repository and the existing
   `startSpeechRecognition` use case.
4. Every recognition result updates the transcript. Only a result with
   `isFinal === true` is sent to `parseLedgerUtterance`. Duplicate final
   results from the event callback and promise completion are handled once.
5. The parser extracts a transaction intent. Account resolution prefers a
   normalized exact name match, then a word-boundary prefix match (for example
   `राम` to `राम श्रेष्ठ`).
6. A unique account match is passed to the existing
   `createTransactionDraftUseCase`. If no account matches, the user must
   select an existing account. If multiple accounts match, the user must
   choose one; the app never picks between them automatically.
7. The review form allows editing the selected person, amount, type, and note.
8. Only the explicit **Confirm and save** action calls the existing
   `saveTransaction` use case, with source `VOICE`.

No account is created during parsing or account resolution. If there are no
accounts, the screen offers the existing add-person flow.

## Files and responsibilities

- `src/features/voice/data/datasources/ExpoSpeechRecognitionDataSource.ts`:
  device speech recognition datasource.
- `src/features/voice/data/repositories/SpeechRecognitionRepositoryImpl.ts`:
  speech datasource adapter.
- `src/features/voice/application/usecases/startSpeechRecognition.ts`:
  existing speech-recognition use case.
- `src/features/voice/data/repositories/TransactionParserRepositoryImpl.ts`:
  deterministic, offline Nepali/English utterance parser.
- `src/features/voice/application/usecases/parseLedgerUtterance.ts`:
  parser orchestration, safe account resolution, and draft creation through the
  ledger's existing draft use case.
- `src/features/voice/presentation/viewmodels/useVoiceTransactionViewModel.ts`:
  recognition lifecycle, final-result gating, account loading, draft editing,
  and explicit save action.
- `src/features/voice/presentation/screens/VoiceTransactionScreen.tsx`:
  transcript, clarification/account selection, editable review form, and
  confirmation UI.
- `src/di/createAppDependencies.ts`: creates and injects repositories and
  use cases. View models do not construct native datasources or repositories.
- `src/app/voice-transaction.tsx` and `src/app/_layout.tsx`: Expo Router route
  and stack registration.
- `src/features/dashboard/presentation/screens/DashboardScreen.tsx`: entry
  point for voice transactions; the voice-test entry remains available.
- `src/shared/localization/translations.ts`: English and Nepali UI text.

## Parse and account-resolution outcomes

`parseLedgerUtterance` returns one of these outcomes:

- `ready_for_confirmation`: includes the parsed intent and a
  `TransactionDraft`.
- `clarification` with `AMBIGUOUS_PERSON`: multiple existing accounts match;
  the user must select one.
- `clarification` with `PERSON_NOT_FOUND`: no account matches; the user can
  choose an existing account or add a person using the separate add-person
  flow.
- Parser clarification for an unclear person, amount, or transaction
  direction.
- `unrecognized`: the utterance does not match a supported transaction
  pattern.

Supplying `selectedAccountId` represents an explicit user choice. It is
accepted only if that ID exists in the account list provided to the use case.

## Saving behavior

Preparing or editing a draft does not write to the ledger. The voice view model
calls `saveTransaction({ draft, source: 'VOICE' })` only from its confirmation
handler. The existing manual transaction route and its save flow are unchanged.

## Tests and checks

- Parser and account-resolution tests:
  `src/features/voice/application/usecases/parseLedgerUtterance.test.ts` and
  `src/features/voice/data/repositories/__tests__/TransactionParserRepositoryImpl.test.ts`.
- Final-result orchestration tests:
  `src/features/voice/presentation/viewmodels/voiceRecognitionResultHandler.test.ts`.
- The full Jest suite and TypeScript typecheck passed after integration.
- Full lint still reports existing errors in
  `src/di/AppDependenciesProvider.tsx` and
  `src/features/google/presentation/viewmodels/useGoogleAuthViewModel.ts`;
  the voice integration files pass targeted lint.
