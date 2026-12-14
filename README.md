# Nepali Voice Ledger

> An offline-first, bilingual (Nepali and English) personal lending and borrowing ledger with conversational voice-based transaction entry.

**Project status:** Active Development  
**Last updated:** December 11, 2026  
**Platform:** Android (React Native / Expo)  
**Primary language:** Nepali and English  
**Currency:** Nepalese Rupee (NPR)  
**Architecture:** Clean Architecture  
**Persistence:** SQLite (Expo SQLite)  
**Development language:** TypeScript

---

## 1. Project Overview

Nepali Voice Ledger is a mobile application designed to help people manage their personal lending and borrowing records without depending on complicated forms, spreadsheets, or manual calculations.

The application allows users to:

- Record money they lend to other people.
- Record money they borrow from other people.
- Track repayments and outstanding balances.
- Maintain individual transaction histories for each person.
- Track actual money held in Cash and Bank accounts.
- Record transactions using Nepali or English voice input.
- Review and confirm transactions before saving.
- Use the application with offline-first local persistence.

The long-term vision is to make financial record-keeping accessible to people who may not be comfortable reading, typing, or navigating traditional mobile applications.

The application should feel like having a simple conversation with a digital ledger assistant.

For example:

**User:**
मैले रामलाई एक हजार रुपैयाँ दिएँ।

**Application:**
तपाईंले रामलाई एक हजार रुपैयाँ दिनुभएको भनेर मैले बुझेँ। यो कारोबार ठीक छ?

**User:**
हो।

**Application:**
तपाईंको कारोबार सुरक्षित भयो।

The application then saves exactly one transaction and updates the relevant ledger.

---

## 2. Product Vision and Main Goals

### Primary goal

Build a reliable, offline-first Nepali lending ledger that allows users to manage their financial records through both traditional manual entry and natural voice interaction.

### Product goals

1. Make lending and borrowing records easy to maintain.
2. Support Nepali and English throughout the application.
3. Minimize typing through conversational voice interaction.
4. Ensure financial calculations are accurate.
5. Maintain a reliable historical transaction record.
6. Prevent accidental or duplicate transactions.
7. Keep user data locally available without requiring constant internet access.
8. Follow scalable software architecture so new features can be introduced without rewriting existing functionality.

### Core product principles

- Financial correctness over convenience.
- Explicit confirmation before saving.
- Offline-first persistence.
- No silent modification of historical financial records.
- No unnecessary cloud dependency.
- Reusable business logic.
- Clear separation of responsibilities.
- Accessible and simple user experience.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Mobile framework | React Native |
| Development framework | Expo |
| Routing | Expo Router |
| Programming language | TypeScript |
| Database | Expo SQLite |
| Authentication | Google authentication |
| Speech recognition | expo-speech-recognition |
| Text-to-speech | Speech output repository abstraction |
| State management | React hooks and ViewModels |
| Testing | Jest |
| Localization | Custom Nepali/English LanguageProvider |
| Architecture | Clean Architecture |

### Development environment

- Primary development OS: Windows.
- Android development environment: Android SDK.
- Physical test device: Infinix X6816.
- Android version recorded during device testing: Android 11 / API 30.
- Package identifier recorded: `com.anonymous.nepaliledger`.
- Firebase project: `nepali-voice-ledger`.

**Database decision:** The current project uses SQLite through Expo SQLite. WatermelonDB is not the persistence implementation of this project.

---

## 4. Architecture

The application follows Clean Architecture with clearly separated responsibilities.

### Dependency flow

```text
Presentation
     |
     v
Application
     |
     v
Domain

Data
  |
  +---- implements Domain interfaces
```

The practical execution flow is:

```text
UI
 |
 v
ViewModel
 |
 v
Use Case
 |
 v
Repository Interface
 |
 v
Repository Implementation
 |
 v
DataSource
 |
 v
SQLite / Native Platform
```

### 4.1 Domain Layer

Location:

`src/features/<feature>/domain/`

Responsibilities:

- Define business entities.
- Define repository contracts.
- Define business types and rules.
- Keep business logic independent of React Native and Expo.

Examples:

- `Account`
- `LedgerEntry`
- `MoneyAccount`
- `VoiceTransactionDraft`
- `SpeechRecognitionResult`
- `LedgerEntryRepository`
- `SpeechRecognitionRepository`

The domain layer must not import React Native components, Expo modules, or SQLite implementation details.

### 4.2 Data Layer

Location:

`src/features/<feature>/data/`

Responsibilities:

- Implement repository interfaces.
- Communicate with SQLite.
- Communicate with native speech services.
- Convert database records into domain entities.
- Handle persistence and external platform details.

Examples:

- `SqliteLedgerEntryRepository`
- `SqliteMoneyAccountRepository`
- `SqliteMoneyBalanceRepository`
- `SpeechRecognitionRepositoryImpl`
- `ExpoSpeechRecognitionDataSource`

### 4.3 Application Layer

Location:

`src/features/<feature>/application/`

Responsibilities:

- Implement application use cases.
- Coordinate domain operations.
- Validate application workflows.
- Coordinate transaction parsing and account resolution.
- Keep business workflows independent of the UI.

Examples:

- `createTransactionDraft`
- `getTransactionHistory`
- `getDashboardSummary`
- `getRecentTransactions`
- `getMoneyBalances`
- `parseLedgerUtterance`
- `resolveVoiceTransactionAccount`
- `startSpeechRecognition`
- `speakVoicePrompt`

### 4.4 Presentation Layer

Location:

`src/features/<feature>/presentation/`

Responsibilities:

- Display application state.
- Handle user interactions.
- Coordinate use cases through ViewModels.
- Manage loading, error, and interaction states.
- Keep business logic out of React components.

Contains:

- Screens
- Components
- ViewModels
- Presentation-specific controllers

### 4.5 Dependency Injection

Application dependencies are provided through the existing dependency factory and provider.

Relevant files:

- `src/di/appDependencies.ts`
- `src/di/createAppDependencies.ts`
- `src/di/AppDependenciesProvider.tsx`

Dependencies should be constructed centrally and injected into the relevant application or presentation components.

Avoid creating repositories and data sources directly inside screens or ViewModels.

---

## 5. Existing Project Structure

The following represents the known feature organization, not a claim that every directory or file has been exhaustively verified.

```text
src/
│
├── app/
│   ├── _layout.tsx
│   ├── index.tsx
│   ├── add-transaction.tsx
│   └── voice-transaction.tsx
│
├── di/
│   ├── appDependencies.ts
│   ├── createAppDependencies.ts
│   └── AppDependenciesProvider.tsx
│
├── core/
│   └── database/
│       ├── database.ts
│       └── migrations.ts
│
├── features/
│   │
│   ├── ledger/
│   │   ├── domain/
│   │   │   ├── entities/
│   │   │   ├── repositories/
│   │   │   ├── types/
│   │   │   └── utils/
│   │   │
│   │   ├── data/
│   │   │   ├── datasources/
│   │   │   └── repositories/
│   │   │
│   │   ├── application/
│   │   │   ├── usecases/
│   │   │   └── drafts/
│   │   │
│   │   └── presentation/
│   │       ├── screens/
│   │       ├── components/
│   │       └── viewmodels/
│   │
│   ├── money/
│   │   ├── domain/
│   │   ├── data/
│   │   └── application/
│   │
│   ├── dashboard/
│   │   ├── application/
│   │   └── presentation/
│   │       ├── screens/
│   │       ├── components/
│   │       └── viewmodels/
│   │
│   ├── voice/
│       ├── domain/
│       │   ├── entities/
│       │   ├── repositories/
│       │   └── types/
│       │
│       ├── data/
│       │   ├── datasources/
│       │   └── repositories/
│       │
│       ├── application/
│       │   └── usecases/
│       │
│       └── presentation/
│           ├── screens/
│           ├── components/
│           └── viewmodels/
│
│   └── googleSheets/ (scaffold; files are empty placeholders)
│       ├── domain/
│       │   ├── entities/
│       │   │   ├── SpreadsheetConnection.ts
│       │   │   ├── SpreadsheetMetadata.ts
│       │   │   └── SpreadsheetIntegrityResult.ts
│       │   ├── repositories/
│       │   │   ├── GoogleSheetsRepository.ts
│       │   │   └── SpreadsheetSyncRepository.ts
│       │   └── types/
│       │       ├── SpreadsheetStatus.ts
│       │       └── SyncStatus.ts
│       ├── application/
│       │   ├── usecases/
│       │   │   ├── ConnectGoogleAccount.ts
│       │   │   ├── CreateUserSpreadsheet.ts
│       │   │   ├── ExportLedgerToSpreadsheet.ts
│       │   │   ├── CheckSpreadsheetIntegrity.ts
│       │   │   ├── RecoverSpreadsheet.ts
│       │   │   └── SyncLedgerToSpreadsheet.ts
│       │   └── services/
│       │       ├── SpreadsheetRowMapper.ts
│       │       └── SpreadsheetIntegrityService.ts
│       ├── infrastructure/
│       │   ├── datasources/
│       │   │   ├── GoogleSheetsDataSource.ts
│       │   │   └── GoogleAuthDataSource.ts
│       │   ├── repositories/
│       │   │   ├── GoogleSheetsRepositoryImpl.ts
│       │   │   └── SpreadsheetSyncRepositoryImpl.ts
│       │   └── mappers/
│       │       └── GoogleSheetsRowMapper.ts
│       └── presentation/
│           ├── viewmodels/
│           │   └── useGoogleSheetsViewModel.ts
│           └── components/
│               ├── GoogleAccountConnectButton.tsx
│               └── SpreadsheetSyncStatus.tsx
│
└── shared/
    ├── localization/
    └── utils/
```

---

## 6. Implemented Features

This section records functionality supported by the available implementation and development records.

### 6.1 Authentication

- Google authentication integration.
- Authentication flow established.
- Authentication is reported working in the latest project history.

Authentication improvements are not part of the current Stage 3 scope.

### 6.2 Localization

The application supports two selectable interface languages:

- Nepali (Devanagari).
- English.

The application uses a shared LanguageProvider and translation definitions.

Language selection should be respected across screens and voice interactions.

The application must not be permanently hardcoded to Devanagari.

### 6.3 Ledger Management

The existing ledger supports:

- Individual accounts for people.
- Lending transactions.
- Borrowing transactions.
- Repayment transactions.
- Transaction history.
- Account balance calculations.
- Transaction correction.
- Reversal records.
- Replacement transactions.

Important domain entities include:

- `Account`
- `LedgerEntry`

The existing balance calculation is handled by domain logic rather than UI components.

### 6.4 Transaction History

The application has a transaction history screen with:

- Transaction listing.
- Transaction type filters.
- Date range filters.
- Search functionality.
- Refresh support.
- Transaction correction functionality.

The correction workflow supports reversal and replacement semantics.

### 6.5 Transaction Correction

The application preserves historical transaction records.

Instead of silently editing an existing financial record, the correction workflow supports:

- Reversing an incorrect transaction.
- Recording a reason for correction.
- Creating a replacement transaction.
- Maintaining a direct relationship between replacement and original entries.

Relevant database fields include:

- `reversal_of_entry_id`
- `reversal_reason`
- `replacement_for_entry_id`

A replacement must remain traceable to the original transaction.

### 6.6 People Management

The application has a People screen supporting account management.

The voice workflow also uses existing accounts to identify the person involved in a transaction.

### 6.7 Dashboard

The dashboard already includes:

- People-related lending and borrowing summaries.
- Recent transactions.
- Navigation to transaction entry.
- Navigation to voice transaction entry.
- Language selection.

The dashboard has also received Cash and Bank balance integration, described in the current milestone below.

---

## 7. Database Architecture

The project uses SQLite for local persistence.

The database is designed around offline-first financial records.

### Important tables and relationships

The known schema includes:

- Accounts.
- Ledger entries.
- Money accounts.

The ledger entry table includes fields such as:

```text
id
ledger_id
account_id
type
amount_paisa
note
occurred_at
created_at
source
revision
updated_at
deleted_at
reversal_of_entry_id
reversal_reason
replacement_for_entry_id
money_account_id
```

The latest captured device database log reported:

```text
user_version = 8
```

This is the latest recorded database version, not a guarantee that every development environment currently has the same schema.

### Financial data rules

1. Store amounts as integer paisa.
2. Never use floating-point arithmetic for persisted financial values.
3. Convert entered rupees into paisa once.
4. Preserve transaction history.
5. Use proper database migrations.
6. Preserve reversal and replacement relationships.
7. Never silently assign old transactions to a new money account.
8. Never clear the user's local database during routine testing.

### Balance calculation

The application uses `calculateBalance` to calculate individual people's outstanding balances.

Historical corrections must be accounted for in balance calculations.

Reversal and replacement records must not result in double-counting.

---

## 8. Current Development Milestone — Stage 3

**The immediate objective is to finish two major deliverables.**

### Deliverable A: Cash + Bank Combined Money Balance

The purpose is to distinguish actual money held by the user from money owed by other people.

These are different financial concepts.

**People ledger:**

- Money lent to others.
- Money borrowed from others.
- Repayments.
- Outstanding receivables and payables.

**Money accounts:**

- Cash.
- Bank accounts.
- Actual available money balances.

These must never be mixed.

#### Existing implementation

The project already contains or has established the following money-related components:

- `MoneyAccount`
- `MoneyAccountRepository`
- `SqliteMoneyAccountRepository`
- `MoneyBalanceRepository`
- `SqliteMoneyBalanceRepository`
- `createMoneyAccount`
- `getMoneyAccounts`
- `getMoneyBalances`
- `MoneyBalanceSection`

The database includes a nullable `money_account_id` relationship on ledger entries.

The balance calculation recognizes confirmed opening balances and the shared `openingBalanceAsOf` snapshot cutoff.

Dashboard integration has been implemented.

The dashboard displays:

- Combined Cash + Bank balance.
- Cash account balance.
- Active Bank account balances.
- Archived-account information.
- Unallocated historical transaction information separately.
- Existing people-related summaries.

The dashboard refreshes when returning to it and supports pull-to-refresh.

#### Remaining work

The complete user-facing opening-balance setup must be finished and verified.

The user must be able to:

1. Configure the existing default Cash account.
2. Enter the actual current Cash balance.
3. Add an existing Bank account.
4. Enter its current balance.
5. Add additional Bank accounts if needed.
6. Review all account balances.
7. Explicitly confirm the initial setup.

The setup must be safe and atomic.

All accounts initialized together must use the same `openingBalanceAsOf` timestamp.

Existing confirmed balances must never be silently overwritten.

Historical transactions with `money_account_id = NULL` must remain unallocated until explicitly reconciled.

#### Expected calculation

Example:

| Account | Opening balance |
|---|---:|
| Cash | NPR 10,000 |
| Nabil Bank | NPR 50,000 |
| Combined balance | NPR 60,000 |

Transfer example:

| Account | Before | After |
|---|---:|---:|
| Cash | 10,000 | 5,000 |
| Bank | 50,000 | 55,000 |
| Combined | 60,000 | 60,000 |

A transfer changes individual account balances but must not change the combined balance.

---

### Deliverable B: Conversational Voice Transaction

This is one of the most important product goals.

The user should be able to record a transaction through a conversation rather than filling out a traditional form.

#### Existing implementation

The project has:

- `SpeechRecognitionResult`
- `SpeechRecognitionRepository`
- `SpeechRecognitionRepositoryImpl`
- `ExpoSpeechRecognitionDataSource`
- `startSpeechRecognition`
- `parseLedgerUtterance`
- `resolveVoiceTransactionAccount`
- `formatVoiceTransactionSummary`
- `confirmationIntent`
- `speakVoicePrompt`
- `SpeechOutputRepository` dependency integration
- `VoiceTransactionDraft`
- `useVoiceTransactionViewModel`
- `VoiceTransactionScreen`

The existing parser has been improved to support:

- Nepali digits.
- Nepali number words.
- Hundreds.
- Thousands.
- Lakhs.
- English numbers.
- Currency prefixes and suffixes.
- Amount validation.
- Invalid and ambiguous amount clarification.

A recorded parser test run passed 55 voice tests across four suites.

TypeScript typechecking and targeted ESLint also passed during that work.

#### Expected voice workflow

```text
Open Voice Transaction
        |
        v
Start microphone
        |
        v
Recognize speech
        |
        v
Obtain transcript
        |
        v
Parse transaction
        |
        v
Resolve person
        |
        v
Create transaction draft
        |
        v
Speak transaction summary
        |
        v
Ask for confirmation
        |
        v
Recognize confirmation
        |
        +--------------------+
        |                    |
       YES                   NO
        |                    |
        v                    v
 Save transaction       Cancel draft
 exactly once           Do not save
        |
        v
 Speak success message
        |
        v
 Update ledger/dashboard
```

#### Supported recognition modes

Recognition must distinguish between:

```ts
type VoiceRecognitionMode =
    | 'TRANSACTION_INPUT'
    | 'CLARIFICATION_INPUT'
    | 'CONFIRMATION_INPUT';
```

A confirmation response must never accidentally enter the normal transaction parser.

#### Spoken clarification

The application must ask for missing information.

Examples:

Missing amount:

"कति रुपैयाँ दिनुभएको हो?"

Missing person:

"कसलाई पैसा दिनुभएको हो?"

Unclear transaction direction:

"तपाईंले पैसा दिनुभएको हो कि लिनुभएको हो?"

Similar account names:

"राम नामका दुई व्यक्ति भेटिए। कुन व्यक्तिको कारोबार हो?"

Only one clarification should be requested at a time.

After clarification, the system must validate the complete draft again and read the final transaction summary.

#### Spoken confirmation

Positive Nepali responses:

- हो
- हुन्छ
- ठीक छ

Positive English responses:

- yes
- confirm
- correct

Negative Nepali responses:

- होइन
- हुँदैन
- रद्द गर

Negative English responses:

- no
- cancel
- reject

The rules are strict:

- Never save automatically after parsing.
- Require explicit confirmation.
- Never save an incomplete draft.
- Never save on a negative response.
- Ask again when the response is unclear.
- Prevent duplicate saves.
- Reuse the existing `confirmDraft()` operation.
- Preserve the existing manual confirmation option.

#### Text-to-Speech

Speech output is already represented by an injected repository abstraction in the ViewModel.

The complete native implementation and device behavior still require verification.

Requirements:

- Support Nepali and English voices where available.
- Speak clarification questions.
- Speak transaction summaries.
- Wait for speech completion before starting confirmation recognition.
- Stop speech when leaving the screen.
- Handle missing language voices.
- Handle speech failures.
- Keep manual visual review and confirmation available.

No paid remote speech service or cloud AI processing should be introduced.

---

## 9. Current Voice Architecture Improvement

The existing `useVoiceTransactionViewModel.ts` has grown substantially.

The inspected version is approximately 1,400 lines and currently coordinates:

- Recognition lifecycle.
- Transcript processing.
- Transaction parsing.
- Account resolution.
- Clarification.
- Draft management.
- Text-to-speech coordination.
- Spoken confirmation.
- Saving.
- Cleanup.

This is an architectural improvement target.

The intended direction is to keep the main ViewModel as a coordinator and extract focused presentation controllers.

Proposed organization:

```text
voice/
└── presentation/
    ├── screens/
    │   └── VoiceTransactionScreen.tsx
    │
    ├── components/
    │
    └── viewmodels/
        ├── useVoiceTransactionViewModel.ts
        │
        └── controllers/
            ├── useSpeechRecognitionController.ts
            ├── useVoiceClarificationController.ts
            └── useVoiceConfirmationController.ts
```

Responsibilities:

**useSpeechRecognitionController**

- Start recognition.
- Stop recognition.
- Abort recognition.
- Track recognition lifecycle.
- Manage recognition session cleanup.

**useVoiceClarificationController**

- Coordinate missing amount clarification.
- Coordinate missing person clarification.
- Handle ambiguous account resolution.
- Coordinate direction clarification.

**useVoiceConfirmationController**

- Handle positive responses.
- Handle negative responses.
- Handle unclear responses.
- Coordinate confirmation prompts.

**useVoiceTransactionViewModel**

- Coordinate application workflows.
- Maintain screen-facing state.
- Connect controllers and use cases.
- Coordinate the existing save operation.

Important: These controllers are presentation-level React hooks. They must not become alternative repositories or duplicate business logic.

This refactoring must preserve the existing transaction parser, account resolution, save use case, and confirmation protections.

---

## 10. Known Issues and Risks

### 10.1 On-device speech recognition availability

The physical Android test device previously reported:

```text
ON_DEVICE_SPEECH_RECOGNITION_UNAVAILABLE
```

The Android speech recognition provider list subsequently showed:

```text
com.google.android.googlequicksearchbox
com.anthropic.claude
```

This demonstrates that recognition service availability and on-device recognition availability are not the same thing.

The application must clearly distinguish:

- Recognition service availability.
- On-device recognition support.
- Installed language availability.
- Actual recognition success.

Offline speech recognition must not be claimed until verified on the physical device.

### 10.2 Recognition lifecycle

Previous device logs showed recognition being aborted during ViewModel unmounting.

This is an important lifecycle area to verify.

Ensure:

- Recognition does not remain active after leaving the screen.
- Old asynchronous results cannot modify new sessions.
- Cancellation does not appear as an unexpected user-facing error.
- Repeated microphone actions cannot create overlapping sessions.

### 10.3 Nepali speech accuracy

Parser correctness and speech recognition accuracy are separate problems.

The parser can correctly interpret:

`रामलाई ५० हजार दिएको छु।`

only if the recognition service supplies a sufficiently accurate transcript.

Test both independently.

### 10.4 Voice ViewModel complexity

The main voice ViewModel has accumulated too many responsibilities.

Refactor incrementally rather than performing a large rewrite.

### 10.5 Automated test configuration

An earlier full Jest run incorrectly discovered helper files inside the test directory as independent test suites.

The affected helper files included:

- `sqliteTestDatabase.ts`
- `temporaryDatabase.ts`

This caused the error:

```text
Your test suite must contain at least one test.
```

The relevant ledger repository tests themselves were passing in that run.

The Jest test discovery configuration should eventually be corrected.

### 10.6 Full-project lint

A previous full lint run reported two errors in:

- `AppDependenciesProvider.tsx`
- `useGoogleAuthViewModel.ts`

Targeted lint for the dashboard and voice work passed in the recorded development sessions.

These existing lint issues should be tracked separately from the current milestone.

---

## 11. Testing Strategy

Testing must cover each architectural layer.

### Domain tests

- Balance calculations.
- Transaction types.
- Reversal calculations.
- Replacement calculations.
- Money amount validation.

### Application tests

- Transaction draft creation.
- Transaction correction.
- Account resolution.
- Voice parsing.
- Clarification.
- Confirmation intent.

### Data tests

- SQLite repositories.
- Database migrations.
- Transaction persistence.
- Atomic account initialization.
- Reversal and replacement persistence.

### Presentation tests

- ViewModel state transitions.
- Loading states.
- Error handling.
- Refresh behavior.
- Voice workflow coordination.

### Voice tests

Required cases:

1. Nepali transaction recognition and parsing.
2. English transaction recognition and parsing.
3. Missing amount.
4. Missing person.
5. Ambiguous direction.
6. Similar person selection.
7. Spoken transaction summary.
8. Positive Nepali confirmation.
9. Positive English confirmation.
10. Negative Nepali confirmation.
11. Negative English confirmation.
12. Unknown confirmation.
13. No save before confirmation.
14. Exactly one save after confirmation.
15. Repeated confirmation protection.
16. TTS completion before listening.
17. Speech recognition failure.
18. Existing manual confirmation.

### Physical Android testing

Automated tests are not sufficient to prove native speech integration.

The following must be tested on the actual Android device:

- Microphone permissions.
- Nepali recognition.
- English recognition.
- Language availability.
- TTS language availability.
- Recognition lifecycle.
- Speech playback completion.
- Voice clarification.
- Spoken confirmation.
- Exactly-once persistence.
- Database persistence after application restart.

---

## 12. Immediate Roadmap

### Stage 3A — Finish Money Account Setup

- [x] Establish money account domain and data foundations.
- [x] Establish money balance calculation.
- [x] Integrate money balance into the dashboard.
- [x] Display Cash and Bank balances separately.
- [x] Display combined balance.
- [x] Separate unallocated historical transactions.
- [x] Add dashboard refresh behavior.
- [x] Add dashboard and money tests.
- [ ] Complete user-facing Cash opening-balance setup.
- [ ] Complete Bank account creation and opening-balance setup.
- [ ] Implement and verify atomic initialization.
- [ ] Verify setup persistence on the physical Android device.
- [ ] Verify transfer behavior and combined balance.

### Stage 3B — Finish Conversational Voice Transaction

- [x] Establish speech recognition abstraction.
- [x] Establish Expo speech recognition data source.
- [x] Establish speech recognition repository implementation.
- [x] Establish transaction parser integration.
- [x] Improve Nepali and English amount parsing.
- [x] Establish person account resolution.
- [x] Establish transaction draft handling.
- [x] Establish confirmation intent handling.
- [x] Establish speech output repository integration.
- [ ] Complete and verify the full conversational workflow.
- [ ] Verify missing-field clarification.
- [ ] Verify ambiguous person handling.
- [ ] Verify spoken transaction summaries.
- [ ] Verify TTS completion before recognition.
- [ ] Verify spoken confirmation.
- [ ] Verify exactly-once transaction saving.
- [ ] Verify graceful recognition and TTS failures.
- [ ] Refactor the oversized voice ViewModel incrementally.
- [ ] Complete physical Android end-to-end testing.

### Stage 3C — Final Validation

- [ ] Run money tests.
- [ ] Run dashboard tests.
- [ ] Run voice tests.
- [ ] Run ledger regression tests.
- [ ] Run transaction correction tests.
- [ ] Run TypeScript typecheck.
- [ ] Run targeted ESLint.
- [ ] Resolve full-project lint issues.
- [ ] Correct Jest helper-file discovery.
- [ ] Run `git diff --check`.
- [ ] Build Android development application.
- [ ] Complete physical-device acceptance testing.

**Stage 3 is complete only when both major deliverables work correctly and the required tests and physical-device acceptance checks have been completed.**

---

## 13. Scope Boundaries

Until Stage 3 is finished, avoid starting unrelated development.

Not part of the current milestone:

- Google account synchronization improvements.
- New income and expense workflows.
- Advanced financial analytics.
- Cloud AI integration.
- Open-ended chatbot functionality.
- A complete application redesign.
- A new database architecture.
- Unrelated navigation changes.

Preserve:

- Existing manual transaction entry.
- Existing transaction history.
- Existing account relationships.
- Reversal and replacement semantics.
- Local database records.
- Offline-first behavior.
- Existing business logic.

Any database change must have an appropriate migration and regression tests.

---

## 14. Final Product Goal

The final application should provide a simple financial management experience.

A user should be able to open the application and immediately understand:

- How much money they have in Cash.
- How much money they have in each Bank account.
- Their combined actual money balance.
- How much money they have lent to other people.
- How much money they have borrowed.
- How much remains unpaid.
- Their recent financial activity.

They should also be able to record a transaction by speaking naturally in Nepali or English.

The system should understand the transaction, ask for missing details, identify the correct person, read back its interpretation, and save only after the user explicitly confirms.

The application must remain reliable even when speech recognition fails or the device has no internet connection.

The manual workflow must always remain available.

### Definition of success

A person who is not comfortable typing should still be able to maintain an accurate lending and borrowing ledger through a simple conversation.

A person who prefers traditional interaction should be able to use manual transaction entry without any limitations.

Both experiences must use the same underlying transaction domain, validation rules, and persistence mechanisms.

---

## 15. Development Rules for Future Contributions

All future development should follow these rules.

1. Inspect existing implementations before creating new files.
2. Reuse existing use cases and repositories.
3. Do not duplicate business logic.
4. Keep UI components focused on presentation.
5. Keep ViewModels focused on presentation coordination.
6. Keep business rules in the domain/application layers.
7. Use dependency injection.
8. Prefer explicit TypeScript types.
9. Keep money in integer paisa.
10. Never silently mutate historical transactions.
11. Add tests alongside business logic.
12. Preserve the user's existing local database.
13. Avoid unnecessary effects and repeated renders.
14. Prefer small, independently testable changes.
15. Verify actual Android behavior before claiming native functionality works.

### Architecture standard

```text
Datasource
    ↓
Repository Implementation
    ↓
Repository Interface
    ↓
Use Case
    ↓
ViewModel
    ↓
UI
```

The repository interface belongs to the domain. Its implementation belongs to the data layer.

The dependency direction must remain controlled by abstractions and dependency injection.

---

## 16. Current Project Status Summary

| Area | Status |
|---|---|
| Expo React Native foundation | Established |
| TypeScript | Established |
| Clean Architecture | Established |
| Dependency injection | Established |
| SQLite persistence | Established |
| Database migrations | Established |
| Authentication | Reported working |
| Nepali/English localization | Established |
| People management | Implemented |
| Manual transactions | Implemented |
| Transaction history | Implemented |
| Reversal and replacement | Implemented |
| Ledger balance calculation | Implemented |
| Money account foundation | Implemented |
| Dashboard Cash + Bank integration | Implemented |
| Opening-balance setup experience | Remaining |
| Voice recognition abstraction | Implemented |
| Nepali/English parser improvements | Implemented and unit-tested |
| Voice clarification coordination | Implemented, needs end-to-end verification |
| Voice confirmation coordination | Implemented, needs end-to-end verification |
| Native TTS integration | Needs verification |
| Full voice ViewModel refactoring | Remaining |
| Physical Android acceptance | Remaining |
| Stage 3 completion | In progress |

---

**The priority is simple: finish the Cash + Bank balance setup, finish the complete Nepali/English voice transaction experience, validate both on Android, and preserve the existing financial architecture.**

Do not expand the scope until these objectives are achieved.