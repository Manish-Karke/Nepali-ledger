
import * as Crypto from 'expo-crypto';

// Core
import { getDatabase } from '../core/database/database';

// Network
import { NetInfoConnectivityRepository } from
    '@/core/network/data/repositories/NetInfoConnectivityRepository';

// Application orchestration
import { createRunLedgerMutationWithSpreadsheetSync } from
    '@/application/usecases/RunLedgerMutationWithSpreadsheetSync';

// Ledger
import { SqliteAccountRepository } from
    '../features/ledger/data/repositories/SqliteAccountRepository';

import { SqliteLedgerEntryRepository } from
    '../features/ledger/data/repositories/SqliteLedgerEntryRepository';

import { MOCK_ACCOUNTS } from
    '@/features/ledger/data/seed/mockAccounts';

import { createGetPersonDetailsUseCase } from
    '../features/ledger/application/usecases/getPersonDetails';

import { createGetTransactionHistoryUseCase } from
    '../features/ledger/application/usecases/getTransactionHistory';

import { createUpdateAccountUseCase } from
    '@/features/ledger/application/usecases/updateAccount';

import { createCreateAccountUseCase } from
    '../features/ledger/application/usecases/createAccount';

import { createGetAccountsUseCase } from
    '../features/ledger/application/usecases/getAccounts';

import { createSaveTransactionUseCase } from
    '../features/ledger/application/usecases/saveTransaction';

import { createCorrectTransactionUseCase } from
    '@/features/ledger/domain/usecases/correctTransactionUseCase';

// Money
import { SqliteMoneyAccountRepository } from
    '../features/money/data/repositories/SqliteMoneyAccountRepository';

import { createCreateMoneyAccountUseCase } from
    '../features/money/application/usecases/createMoneyAccount';

import { createGetMoneyAccountsUseCase } from
    '../features/money/application/usecases/getMoneyAccounts';

import { createGetDefaultMoneyAccountUseCase } from
    '../features/money/application/usecases/getDefaultMoneyAccount';

import { createArchiveMoneyAccountUseCase } from
    '../features/money/application/usecases/archiveMoneyAccount';

import { SqliteMoneyBalanceRepository } from
    '../features/money/data/repositories/SqliteMoneyBalanceRepository';

import { createGetMoneyBalancesUseCase } from
    '../features/money/application/usecases/getMoneyBalances';

import { createInitializeMoneyAccountsUseCase } from
    '../features/money/application/usecases/initializeMoneyAccounts';

// Google Authentication
import { GoogleAuthDataSourceImpl } from
    '@/features/google/data/datasources/GoogleAuthDataSource';

import { GoogleAuthRepositoryImpl } from
    '@/features/google/data/repositories/GoogleAuthRepositoryImpl';

import { createConnectGoogleAccountUseCase } from
    '@/features/google/application/usecases/connectGoogleAccount';

import { createDisconnectGoogleAccountUseCase } from
    '@/features/google/application/usecases/disconnectGoogleAccount';

import { createGetConnectedGoogleAccountUseCase } from
    '@/features/google/application/usecases/getConnectedGoogleAccount';

import { GoogleIdentityDataSourceImpl } from
    '@/core/data/GoogleIdentityDataSource';

// Google Sheets infrastructure
import { GoogleSheetsDataSourceImpl } from
    '@/features/googleSheets/infrastructure/datasources/GoogleSheetsDataSource';

import { GoogleSpreadsheetRepositoryImpl } from
    '@/features/googleSheets/infrastructure/repositories/GoogleSheetsRepositoryImpl';

import { SqliteExportOutboxDataSourceImpl } from
    '@/features/googleSheets/infrastructure/datasources/SqliteExportOutboxDataSource';

import { SqliteExportOutboxRepository } from
    '@/features/googleSheets/infrastructure/repositories/SqliteExportOutboxRepository';

import { SqliteSpreadsheetSyncStateRepository } from
    '@/features/googleSheets/infrastructure/repositories/SqliteSpreadsheetSyncStateRepository';

import { SqliteSpreadsheetBackupSettingsRepository } from
    '@/features/googleSheets/infrastructure/repositories/SqliteSpreadsheetBackupSettingsRepository';

import { SpreadsheetSyncRepositoryImpl } from
    '@/features/googleSheets/infrastructure/repositories/SpreadsheetSyncRepositoryImpl';

import { SpreadsheetRowMapper } from
    '@/features/googleSheets/application/services/SpreadsheetRowMapper';

// Google Sheets application use cases
import { createSyncLedgerToSpreadsheet } from
    '@/features/googleSheets/application/usecases/SyncLedgerToSpreadsheet';

import { createExportLedgerToSpreadsheet } from
    '@/features/googleSheets/application/usecases/ExportLedgerToSpreadsheet';

import { createCreateUserSpreadsheet } from
    '@/features/googleSheets/application/usecases/CreateUserSpreadsheet';

import { createEnableSpreadsheetBackup } from
    '@/features/googleSheets/application/usecases/EnableSpreadsheetBackup';

import { createDisableSpreadsheetBackup } from
    '@/features/googleSheets/application/usecases/DisableSpreadsheetBackup';

import { createGetSpreadsheetBackupStatus } from
    '@/features/googleSheets/application/usecases/GetSpreadsheetBackupStatus';

import { createSyncPendingSpreadsheetChanges } from
    '@/features/googleSheets/application/usecases/SyncPendingSpreadsheetChanges';

// Voice
import { ExpoSpeechRecognitionDataSource } from
    '../features/voice/data/datasources/ExpoSpeechRecognitionDataSource';

import { SpeechRecognitionRepositoryImpl } from
    '../features/voice/data/repositories/SpeechRecognitionRepositoryImpl';

import { ExpoSpeechOutputDataSource } from
    '../features/voice/data/datasources/ExpoSpeechOutputDataSource';

import { SpeechOutputRepositoryImpl } from
    '../features/voice/data/repositories/SpeechOutputRepositoryImpl';

import { TransactionParserRepositoryImpl } from
    '../features/voice/data/repositories/TransactionParserRepositoryImpl';

import { parseLedgerUtterance as createParseLedgerUtteranceUseCase } from
    '../features/voice/application/usecases/parseLedgerUtterance';

// Firebase Authentication
import { FirebaseAuthDataSourceImpl } from
    '@/features/auth/data/datasources/FirebaseAuthDataSource';

import { FirebaseAuthRepositoryImpl } from
    '@/features/auth/data/repositories/FirebaseAuthRepositoryImpl';

import { createSignInWithGoogleUseCase } from
    '@/features/auth/application/usecases/signInWithGoogle';

import { createSignOutUseCase } from
    '@/features/auth/application/usecases/signOut';

import { createGetCurrentUserUseCase } from
    '@/features/auth/application/usecases/getCurrentUser';

import { createObserveAuthStateUseCase } from
    '@/features/auth/application/usecases/observeAuthState';

/* -------------------------------------------------------------------------- */
/* Dependency Factory                                                         */
/* -------------------------------------------------------------------------- */

export async function createAppDependencies() {
    /* ---------------------------------------------------------------------- */
    /* Core                                                                    */
    /* ---------------------------------------------------------------------- */

    const database = await getDatabase();

    const ledgerId = 'default-ledger';

    const generateId = () => Crypto.randomUUID();

    const getCurrentTime = () => Date.now();

    /* ---------------------------------------------------------------------- */
    /* Connectivity                                                            */
    /* ---------------------------------------------------------------------- */

    const connectivityRepository =
        new NetInfoConnectivityRepository();

    /* ---------------------------------------------------------------------- */
    /* Ledger Repositories                                                     */
    /* ---------------------------------------------------------------------- */

    const accountRepository =
        new SqliteAccountRepository(database);

    const ledgerEntryRepository =
        new SqliteLedgerEntryRepository({
            database,
            generateId,
            getCurrentTime,
        });

    /* ---------------------------------------------------------------------- */
    /* Money Repositories                                                      */
    /* ---------------------------------------------------------------------- */

    const moneyAccountRepository =
        new SqliteMoneyAccountRepository(
            database,
            getCurrentTime,
        );

    const moneyBalanceRepository =
        new SqliteMoneyBalanceRepository(database);

    /* ---------------------------------------------------------------------- */
    /* Money Use Cases                                                         */
    /* ---------------------------------------------------------------------- */

    const createMoneyAccount =
        createCreateMoneyAccountUseCase({
            moneyAccountRepository,
            ledgerId,
            generateId,
            getCurrentTime,
        });

    const getMoneyAccounts =
        createGetMoneyAccountsUseCase({
            moneyAccountRepository,
            ledgerId,
        });

    const getDefaultMoneyAccount =
        createGetDefaultMoneyAccountUseCase({
            moneyAccountRepository,
            ledgerId,
        });

    const archiveMoneyAccount =
        createArchiveMoneyAccountUseCase({
            moneyAccountRepository,
        });

    const getMoneyBalances =
        createGetMoneyBalancesUseCase({
            moneyAccountRepository,
            moneyBalanceRepository,
            ledgerId,
        });

    const initializeMoneyAccounts =
        createInitializeMoneyAccountsUseCase({
            moneyAccountRepository,
            generateId,
            getCurrentTime,
            ledgerId,
        });

    /* ---------------------------------------------------------------------- */
    /* Ledger Use Cases                                                        */
    /* ---------------------------------------------------------------------- */

    const updateAccount =
        createUpdateAccountUseCase({
            accountRepository,
        });

    const createAccount =
        createCreateAccountUseCase({
            accountRepository,
            ledgerId,
            generateId,
            getCurrentTime,
        });

    const getAccounts =
        createGetAccountsUseCase({
            accountRepository,
            ledgerId,
        });

    const getPersonDetails =
        createGetPersonDetailsUseCase({
            accountRepository,
            ledgerEntryRepository,
        });

    const getTransactionHistory =
        createGetTransactionHistoryUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
        });

    /* ---------------------------------------------------------------------- */
    /* Development Seed                                                        */
    /* ---------------------------------------------------------------------- */

    for (const account of MOCK_ACCOUNTS) {
        const existing =
            await accountRepository.findById(account.id);

        if (!existing) {
            await accountRepository.create(account);
        }
    }

    /* ---------------------------------------------------------------------- */
    /* Local Transaction Use Cases                                             */
    /* ---------------------------------------------------------------------- */

    // These use cases know nothing about Google Sheets.
    const saveTransactionLocal =
        createSaveTransactionUseCase({
            accountRepository,
            ledgerEntryRepository,
            moneyAccountRepository,
            generateId,
            getCurrentTime,
        });

    const correctTransactionLocal =
        createCorrectTransactionUseCase({
            ledgerEntryRepository,
        });

    /* ---------------------------------------------------------------------- */
    /* Voice                                                                   */
    /* ---------------------------------------------------------------------- */

    const speechRecognitionRepository =
        new SpeechRecognitionRepositoryImpl(
            new ExpoSpeechRecognitionDataSource(),
        );

    const speechOutputRepository =
        new SpeechOutputRepositoryImpl(
            new ExpoSpeechOutputDataSource(),
        );

    const transactionParserRepository =
        new TransactionParserRepositoryImpl();

    const parseVoiceLedgerUtterance =
        createParseLedgerUtteranceUseCase({
            transactionParserRepository,
        });

    /* ---------------------------------------------------------------------- */
    /* Google Identity                                                         */
    /* ---------------------------------------------------------------------- */

    const googleIdentityDataSource =
        new GoogleIdentityDataSourceImpl();

    const googleAuthDataSource =
        new GoogleAuthDataSourceImpl(
            googleIdentityDataSource,
        );

    const googleAuthRepository =
        new GoogleAuthRepositoryImpl(
            googleAuthDataSource,
        );

    /* ---------------------------------------------------------------------- */
    /* Google Sheets Infrastructure                                            */
    /* ---------------------------------------------------------------------- */

    const googleSheetsDataSource =
        new GoogleSheetsDataSourceImpl(
            googleIdentityDataSource,
        );

    const googleSpreadsheetRepository =
        new GoogleSpreadsheetRepositoryImpl({
            googleSheetsDataSource,
            googleAuthDataSource,
        });

    const backupSettingsRepository =
        new SqliteSpreadsheetBackupSettingsRepository(
            database,
        );

    const sqliteExportOutboxDataSource =
        new SqliteExportOutboxDataSourceImpl(
            database,
            getCurrentTime,
        );

    const exportOutboxRepository =
        new SqliteExportOutboxRepository(
            sqliteExportOutboxDataSource,
        );

    const syncStateRepository =
        new SqliteSpreadsheetSyncStateRepository(
            database,
        );

    const spreadsheetRowMapper =
        new SpreadsheetRowMapper();

    /* ---------------------------------------------------------------------- */
    /* Spreadsheet Repository                                                  */
    /* ---------------------------------------------------------------------- */

    const spreadsheetSyncRepository =
        new SpreadsheetSyncRepositoryImpl({
            googleSpreadsheetRepository,
            googleSheetsDataSource,
            googleAuthDataSource,
            backupSettingsRepository,
            exportOutboxRepository,
            syncStateRepository,
            ledgerEntryRepository,
            accountRepository,
            rowMapper: spreadsheetRowMapper,

            maxAttempts: 5,
            batchSize: 50,
            processingLeaseMs: 120_000,

            getCurrentTime,
        });

    /* ---------------------------------------------------------------------- */
    /* Spreadsheet Use Cases                                                   */
    /* ---------------------------------------------------------------------- */

    const exportLedgerToSpreadsheet =
        createExportLedgerToSpreadsheet(
            spreadsheetSyncRepository,
        );

    const syncLedgerToSpreadsheet =
        createSyncLedgerToSpreadsheet(
            spreadsheetSyncRepository,
        );

    const createUserSpreadsheet =
        createCreateUserSpreadsheet(
            googleSpreadsheetRepository,
            googleIdentityDataSource,
        );

    const getConnectedGoogleAccount =
        createGetConnectedGoogleAccountUseCase({
            googleAuthRepository,
        });

    const getSpreadsheetBackupStatus =
        createGetSpreadsheetBackupStatus({
            getConnectedGoogleAccount,
            backupSettingsRepository,
        });

    const enableSpreadsheetBackup =
        createEnableSpreadsheetBackup({
            googleAuthRepository,
            backupSettingsRepository,
            createUserSpreadsheet,
            exportLedgerToSpreadsheet,
            getCurrentTime,
        });

    const disableSpreadsheetBackup =
        createDisableSpreadsheetBackup({
            backupSettingsRepository,
            getCurrentTime,
        });

    /* ---------------------------------------------------------------------- */
    /* Pending Spreadsheet Synchronization                                    */
    /* ---------------------------------------------------------------------- */

    const syncPendingSpreadsheetChanges =
        createSyncPendingSpreadsheetChanges({
            getSpreadsheetBackupStatus,
            syncLedgerToSpreadsheet,
            connectivityRepository,
        });

    /* ---------------------------------------------------------------------- */
    /* Transaction + Spreadsheet Orchestration                                */
    /* ---------------------------------------------------------------------- */

    // Normal transactions:
    // SQLite commit first, spreadsheet sync second.
    const saveTransaction =
        createRunLedgerMutationWithSpreadsheetSync({
            executeMutation: saveTransactionLocal,

            // Includes alreadySaved === true.
            isCommitted: (result) => result.success,

            syncPendingSpreadsheetChanges,

            onSyncResult: (result) => {
                console.log(
                    '[SHEETS][TRANSACTION_SYNC_RESULT]',
                    result,
                );
            },

            onUnexpectedSyncError: (error) => {
                console.error(
                    '[SHEETS][UNEXPECTED_TRANSACTION_SYNC_ERROR]',
                    error,
                );
            },
        });

    // Corrections:
    // The correction use case resolves only after the atomic
    // SQLite correction transaction has committed.
    const correctTransaction =
        createRunLedgerMutationWithSpreadsheetSync({
            executeMutation: correctTransactionLocal,

            isCommitted: () => true,

            syncPendingSpreadsheetChanges,

            onSyncResult: (result) => {
                console.log(
                    '[SHEETS][CORRECTION_SYNC_RESULT]',
                    result,
                );
            },

            onUnexpectedSyncError: (error) => {
                console.error(
                    '[SHEETS][UNEXPECTED_CORRECTION_SYNC_ERROR]',
                    error,
                );
            },
        });

    /* ---------------------------------------------------------------------- */
    /* Google Account Use Cases                                                */
    /* ---------------------------------------------------------------------- */

    const connectGoogleAccount =
        createConnectGoogleAccountUseCase({
            googleAuthRepository,
        });

    const disconnectGoogleAccount =
        createDisconnectGoogleAccountUseCase({
            googleAuthRepository,
        });

    /* ---------------------------------------------------------------------- */
    /* Automatic Sync Lifecycle                                                */
    /* ---------------------------------------------------------------------- */

    let stopSpreadsheetSyncListener: (() => void) | null = null;

    const startSpreadsheetSyncOnReconnect = (): (() => void) => {
        // Prevent duplicate listeners.
        if (stopSpreadsheetSyncListener) {
            return stopSpreadsheetSyncListener;
        }

        let wasOnline: boolean | null = null;

        const requestSync = (trigger: string): void => {
            console.log(`[SHEETS][${trigger}]`);

            void syncPendingSpreadsheetChanges
                .execute()
                .then((result) => {
                    console.log(
                        `[SHEETS][${trigger}_RESULT]`,
                        result,
                    );
                })
                .catch((error: unknown) => {
                    console.error(
                        `[SHEETS][${trigger}_ERROR]`,
                        error,
                    );
                });
        };

        // 1. Listen for connectivity changes.
        const unsubscribe =
            connectivityRepository.subscribe((network) => {
                const isOnline =
                    network.isConnected &&
                    network.isInternetReachable !== false;

                if (wasOnline === false && isOnline) {
                    requestSync('INTERNET_RECONNECTED');
                }

                wasOnline = isOnline;
            });

        // 2. Recover pending events on app startup.
        requestSync('APP_STARTUP_SYNC');

        // 3. Return cleanup function.
        const stop = (): void => {
            unsubscribe();

            if (stopSpreadsheetSyncListener === stop) {
                stopSpreadsheetSyncListener = null;
            }
        };

        stopSpreadsheetSyncListener = stop;

        return stop;
    };

    /* ---------------------------------------------------------------------- */
    /* Firebase Authentication                                                 */
    /* ---------------------------------------------------------------------- */

    const firebaseAuthDataSource =
        new FirebaseAuthDataSourceImpl();

    const authRepository =
        new FirebaseAuthRepositoryImpl(
            firebaseAuthDataSource,
            googleIdentityDataSource,
        );

    const authSignInWithGoogle =
        createSignInWithGoogleUseCase({
            authRepository,
        });

    const authSignOut =
        createSignOutUseCase({
            authRepository,
        });

    const authGetCurrentUser =
        createGetCurrentUserUseCase({
            authRepository,
        });

    const authObserveState =
        createObserveAuthStateUseCase({
            authRepository,
        });

    /* ---------------------------------------------------------------------- */
    /* Return Dependencies                                                     */
    /* ---------------------------------------------------------------------- */

    return {
        // Core
        ledgerId,
        generateId,

        // Ledger repositories
        accountRepository,
        ledgerEntryRepository,

        // Ledger use cases
        saveTransaction,
        correctTransaction,
        createAccount,
        getAccounts,
        updateAccount,
        getPersonDetails,
        getTransactionHistory,

        // Money
        moneyAccountRepository,
        moneyBalanceRepository,
        createMoneyAccount,
        initializeMoneyAccounts,
        getMoneyAccounts,
        getDefaultMoneyAccount,
        archiveMoneyAccount,
        getMoneyBalances,

        // Voice
        speechRecognitionRepository,
        speechOutputRepository,
        parseLedgerUtterance: parseVoiceLedgerUtterance,

        // Google authentication
        googleAuthDataSource,
        googleAuthRepository,
        googleIdentityDataSource,
        connectGoogleAccount,
        disconnectGoogleAccount,
        getConnectedGoogleAccount,

        // Connectivity
        connectivityRepository,

        // Firebase authentication
        firebaseAuthDataSource,
        authRepository,
        authSignInWithGoogle,
        authSignOut,
        authGetCurrentUser,
        authObserveState,

        // Google Sheets infrastructure
        googleSheetsDataSource,
        googleSpreadsheetRepository,
        sqliteExportOutboxDataSource,
        exportOutboxRepository,
        syncStateRepository,
        spreadsheetRowMapper,
        spreadsheetSyncRepository,

        // Google Sheets use cases
        exportLedgerToSpreadsheet,
        syncLedgerToSpreadsheet,
        backupSettingsRepository,
        createUserSpreadsheet,
        enableSpreadsheetBackup,
        disableSpreadsheetBackup,
        getSpreadsheetBackupStatus,
        syncPendingSpreadsheetChanges,

        // Automatic synchronization lifecycle
        startSpreadsheetSyncOnReconnect,
    };
}

export type AppDependencies = Awaited<
    ReturnType<typeof createAppDependencies>
>;
