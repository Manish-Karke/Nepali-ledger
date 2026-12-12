# Voice transaction flow

## What this feature does

The voice transaction flow parses speech into a transaction draft, resolves
the person against existing SQLite accounts, asks spoken clarification
questions when required, reads the completed draft aloud, and saves only after
the user says a supported positive confirmation or presses **Confirm and save**.
Parsing, account resolution, and persistence are local; no transaction data is
sent to a cloud AI service.

On Android, speech recognition fails closed unless the native provider reports
on-device recognition support and the selected language has an installed
offline locale. The app requests Android's on-device recognizer and sets
`EXTRA_PREFER_OFFLINE`; it never downloads a model or falls back to network
recognition. Availability is device- and OS-version-specific. The connected
Infinix test device runs Android 11 (API 30), where the installed
`expo-speech-recognition` version does not support its on-device recognition
API, so voice recognition is disabled on that device.

Text-to-speech uses `expo-speech` and the Android device's configured TTS
engine. It selects a voice matching Nepali or English when the engine reports
one, and waits for playback completion before listening. `expo-speech` does not
expose Android's `Voice.isNetworkConnectionRequired` metadata, so this app
cannot guarantee that a selected voice works offline. Offline TTS and
airplane-mode behavior require physical-device verification; no such claim is
made here.

For example:

> मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।

The parser produces an intent for person `राम`, type `LENT`, and amount `2000`
rupees. If that name matches exactly one existing account, the review form is
prepared with that account and `200000` paisa. The app speaks a localized
summary and asks the user to say yes or no. The user can also edit the person,
amount, transaction type, and note before using the manual confirmation button.

## End-to-end flow

1. The dashboard opens `/voice-transaction`. The existing `/voice-test` route
   remains available for speech-recognition testing.
2. The view model loads accounts through the injected `getAccounts` use case.
   That use case reads the current ledger's accounts from SQLite.
3. Speech input is started through the injected recognition repository. The
   view model tracks transaction, clarification, and confirmation recognition
   as separate typed modes.
4. Only the final transaction transcript is sent to `parseLedgerUtterance`.
   Clarification answers complete the pending intent instead of being treated
   as new transactions. Confirmation answers are normalized separately and
   never reach the transaction parser.
5. Account resolution prefers a normalized exact name match, then a
   word-boundary prefix match (for example `राम` to `राम श्रेष्ठ`). A sole
   fuzzy match is resolved automatically; multiple matches are all presented
   and spoken, never reduced to the first candidate.
6. A unique account match is passed to the existing
   `createTransactionDraftUseCase`. For zero matches, the app preserves the
   spoken name and asks the user to confirm it. A new person is created only
   after a positive spoken answer or the explicit manual **Confirm person and
   continue** action. Multiple matches require a spoken full-name selection or
   a visible choice.
7. Missing amount, person, and direction fields are asked one at a time.
   Similar-account prompts identify candidate names and accept a spoken
   full-name choice.
8. The local text-to-speech repository reads the interpreted transaction and
   confirmation prompt. Recognition starts only after speech output finishes.
   If speech output or recognition fails, the visual review and manual
   confirmation remain available.
9. A clear spoken positive response or the manual **Confirm and save** button
   calls the same `confirmDraft()` path. It saves through the ledger's
   `saveTransaction` use case with source `VOICE`; a saving lock and the
   ledger draft id prevent duplicate saves.

No account is created during parsing or account resolution. Confirming a new
person's name creates that person, but does not save the transaction. The
transaction itself remains pending until explicit spoken confirmation or the
manual **Confirm and save** action. If there are no accounts, the screen also
offers the existing add-person flow.

## Files and responsibilities

- `src/features/voice/data/datasources/ExpoSpeechRecognitionDataSource.ts`:
  device speech recognition datasource.
- `src/features/voice/data/datasources/ExpoSpeechOutputDataSource.ts`:
  local Expo Speech text-to-speech datasource with selected-language voice
  lookup and completion/error handling.
- `src/features/voice/data/repositories/SpeechRecognitionRepositoryImpl.ts`:
  speech recognition datasource adapter.
- `src/features/voice/data/repositories/SpeechOutputRepositoryImpl.ts` and
  `src/features/voice/domain/repositories/SpeechOutputRepository.ts`: speech
  output boundary.
- `src/features/voice/application/usecases/speakVoicePrompt.ts`: speech output
  use case and speak-before-listen ordering helper.
- `src/features/voice/application/usecases/confirmationIntent.ts`: normalized
  Nepali and English spoken confirmation intent with duplicate-submit guard
  and reset for successive transactions.
- `src/features/voice/application/usecases/resolveInstalledOfflineLocale.ts`:
  matches the selected language only against Android's installed offline
  locales.
- `src/features/voice/data/repositories/TransactionParserRepositoryImpl.ts`:
  deterministic, offline Nepali/English utterance parser.
- `src/features/voice/application/usecases/parseLedgerUtterance.ts`:
  parser orchestration, safe account resolution, and draft creation through the
  ledger's existing draft use case.
- `src/features/voice/presentation/viewmodels/useVoiceTransactionViewModel.ts`:
  typed recognition modes, final-result gating, spoken clarifications, account
  loading, draft editing, confirmation, and the shared save action.
- `src/features/voice/presentation/screens/VoiceTransactionScreen.tsx`:
  transcript, clarification/account selection, editable review form, and
  manual confirmation UI.
- `src/di/createAppDependencies.ts`: creates and injects repositories and
  use cases. View models do not construct native datasources or repositories.
- `src/app/voice-transaction.tsx` and `src/app/_layout.tsx`: Expo Router route
  and stack registration.
- `src/shared/localization/translations.ts`: English and Nepali UI text.

## Parse and account-resolution outcomes

`parseLedgerUtterance` returns one of these outcomes:

- `ready_for_confirmation`: includes the parsed intent and a
  `TransactionDraft`.
- `clarification` with `AMBIGUOUS_PERSON`: multiple existing accounts match;
  the user can choose by speaking a full name or using the visible choices.
- `clarification` with `PERSON_NOT_FOUND`: no account matches; the user can
  answer with another name, choose an existing person, or explicitly create
  an account through the review flow.
- Parser clarification for an unclear person, amount, or transaction
  direction.
- `unrecognized`: the utterance does not match a supported transaction
  pattern.

Supplying `selectedAccountId` represents an explicit user choice. It is
accepted only if that ID exists in the account list provided to the use case.

## Saving behavior

Preparing or editing a draft does not write to the ledger. The voice view model
calls `saveTransaction({ draft, source: 'VOICE' })` only from `confirmDraft()`,
after a spoken positive confirmation or the existing manual confirmation
action. A newly confirmed person name is saved to the accounts table before
transaction confirmation, but the ledger transaction is still written only
through `confirmDraft()`. After the transaction saves, the screen returns to
voice input and displays success feedback. The existing manual transaction
route and its save flow are unchanged.

## Tests and device validation

- Parser and account-resolution tests:
  `src/features/voice/application/usecases/parseLedgerUtterance.test.ts` and
  `src/features/voice/data/repositories/__tests__/TransactionParserRepositoryImpl.test.ts`.
- Final-result orchestration tests:
  `src/features/voice/presentation/viewmodels/voiceRecognitionResultHandler.test.ts`.
- Confirmation, summary, clarification, and speech-order tests are in the
  corresponding `src/features/voice/application/usecases/*.test.ts` files.
- Recognition datasource tests verify fail-closed locale checks and the
  on-device/offline request options. Automated tests do not prove Android
  provider behavior. The connected Android 11 device cannot exercise this
  package's on-device recognizer; Nepali/English offline recognition and
  offline TTS remain unverified on a supported device, including in airplane
  mode.
