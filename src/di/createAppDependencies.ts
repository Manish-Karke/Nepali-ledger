
import * as Crypto from 'expo-crypto';

// Core
import { getDatabase } from '../core/database/database';

import {
    createAppReadinessGate,
    type AppReadinessGate,
} from '@/application/services/AppReadinessGate';

import { SqliteLocalDataInspector } from
    '@/core/database/datasources/SqliteLocalDataInspector';

import { SqliteLocalDataOwnershipDataSource } from
    '@/core/database/datasources/SqliteLocalDataOwnershipDataSource';

import { LocalDataOwnershipRepositoryImpl } from
    '@/core/data/repositories/LocalDataOwnershipRepositoryImpl';

import { createResolveLocalDataOwnershipUseCase } from
    '@/core/application/usecases/resolveLocalDataOwnership';

import { createClaimLocalDataOwnershipUseCase } from
    '@/core/application/usecases/claimLocalDataOwnership';

// Network
import { NetInfoConnectivityRepository } from
    '@/core/network/data/repositories/NetInfoConnectivityRepository';
import { SqliteBackupSnapshotDataSource } from
    '@/features/googleSheets/infrastructure/datasources/SqliteBackupSnapshotDataSource';
import { GoogleSheetsBackupV2Repository } from
    '@/features/googleSheets/infrastructure/repositories/GoogleSheetsBackupV2Repository';
import { createCreateBackupV2UseCase } from
    '@/features/googleSheets/application/usecases/createBackupV2';
import { createRestoreBackupV2UseCase } from
    '@/features/googleSheets/application/usecases/restoreBackupV2';
// Application orchestration
import { createRunLedgerMutationWithSpreadsheetSync } from
    '@/application/usecases/RunLedgerMutationWithSpreadsheetSync';

// Ledger
import { SqliteAccountRepository } from
    '../features/ledger/data/repositories/SqliteAccountRepository';

import { SqliteLedgerEntryRepository } from
    '../features/ledger/data/repositories/SqliteLedgerEntryRepository';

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

import { GOOGLE_DRIVE_FILE_SCOPE, GoogleIdentityDataSourceImpl } from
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
import { createStartupRecoveryUseCase } from '@/core/application/usecases/startupRecovery';
import { createGetRecentTransactionsUseCase } from '@/features/dashboard/application/usecases/getRecentTransactions';
import { createGetDashboardSummaryUseCase } from '@/features/dashboard/application/usecases/getDashboardSummary';
import { createGetOutstandingPeopleUseCase } from '@/features/dashboard/application/usecases/getOutstandingPeople';

type OperationFunction<TArguments extends unknown[], TResult> =
    (...args: TArguments) => TResult;

type ExecutableOperation<TArguments extends unknown[], TResult> = {
    execute: (...args: TArguments) => TResult;
};

type AsyncOperationFunction<TArguments extends unknown[], TResult> =
    (...args: TArguments) => Promise<TResult>;

type AsyncExecutableOperation<TArguments extends unknown[], TResult> = {
    execute: (...args: TArguments) => Promise<TResult>;
};

/**
 * Reads the Google provider UID exposed by the Firebase Auth mapper.
 * Never substitute Firebase UID, email, or display name for this value.
 *
 * FirebaseAuthDataSource must populate AuthUser.googleAccountId from:
 * user.providerData.find(
 *   (provider) => provider.providerId === GoogleAuthProvider.PROVIDER_ID,
 * )?.uid ?? null
 */
function getFirebaseGoogleAccountId(user: unknown): string | null {
    if (typeof user !== 'object' || user === null) {
        return null;
    }

    if (!('googleAccountId' in user)) {
        return null;
    }

    const googleAccountId = user.googleAccountId;

    return (
        typeof googleAccountId === 'string' &&
        googleAccountId.trim().length > 0
    )
        ? googleAccountId
        : null;
}

function withWriteAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation: OperationFunction<TArguments, TResult>,
): OperationFunction<TArguments, TResult>;
function withWriteAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation: ExecutableOperation<TArguments, TResult>,
): ExecutableOperation<TArguments, TResult>;
function withWriteAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation:
        | OperationFunction<TArguments, TResult>
        | ExecutableOperation<TArguments, TResult>,
):
    | OperationFunction<TArguments, TResult>
    | ExecutableOperation<TArguments, TResult> {
    if (typeof operation === 'function') {
        return (...args: TArguments): TResult => {
            readinessGate.assertCanWrite();
            return operation(...args);
        };
    }

    return {
        execute: (...args: TArguments): TResult => {
            readinessGate.assertCanWrite();
            return operation.execute(...args);
        },
    };
}

function withSynchronizationAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation: AsyncOperationFunction<TArguments, TResult>,
): AsyncOperationFunction<TArguments, TResult>;
function withSynchronizationAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation: AsyncExecutableOperation<TArguments, TResult>,
): AsyncExecutableOperation<TArguments, TResult>;
function withSynchronizationAccess<TArguments extends unknown[], TResult>(
    readinessGate: AppReadinessGate,
    operation:
        | AsyncOperationFunction<TArguments, TResult>
        | AsyncExecutableOperation<TArguments, TResult>,
):
    | AsyncOperationFunction<TArguments, TResult>
    | AsyncExecutableOperation<TArguments, TResult> {
    const assertCanSynchronize = (): void => {
        if (!readinessGate.canSynchronize()) {
            throw new Error('APP_SYNCHRONIZATION_BLOCKED_DURING_RECOVERY');
        }
    };

    if (typeof operation === 'function') {
        return (...args: TArguments): Promise<TResult> => {
            try {
                assertCanSynchronize();
                return operation(...args);
            } catch (cause) {
                return Promise.reject(cause);
            }
        };
    }

    return {
        execute: (...args: TArguments): Promise<TResult> => {
            try {
                assertCanSynchronize();
                return operation.execute(...args);
            } catch (cause) {
                return Promise.reject(cause);
            }
        },
    };
}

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

    // One shared gate controls writes and cloud synchronization for this app instance.
    const appReadinessGate = createAppReadinessGate();
    let backupRestoreOperationInFlight = false;

    const assertAuthenticationCanChange = (): void => {
        if (
            backupRestoreOperationInFlight ||
            appReadinessGate.getSnapshot().phase === 'RESTORING'
        ) {
            throw new Error('AUTH_SESSION_CHANGE_BLOCKED_DURING_RESTORE');
        }
    };

    const backupSnapshotDataSource =
        new SqliteBackupSnapshotDataSource(database);
    const localDataInspector =
        new SqliteLocalDataInspector(database);

    const localDataOwnershipDataSource =
        new SqliteLocalDataOwnershipDataSource(database);

    const localDataOwnershipRepository =
        new LocalDataOwnershipRepositoryImpl(
            localDataOwnershipDataSource,
        );

    const resolveLocalDataOwnership =
        createResolveLocalDataOwnershipUseCase({
            localDataInspector,
            localDataOwnershipRepository,
        });

    const claimLocalDataOwnership =
        createClaimLocalDataOwnershipUseCase({
            localDataOwnershipRepository,
        });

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
    const getOutstandingPeople =
        createGetOutstandingPeopleUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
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

    const createMoneyAccountLocal =
        createCreateMoneyAccountUseCase({
            moneyAccountRepository,
            ledgerId,
            generateId,
            getCurrentTime,
        });

    const createMoneyAccount =
        withWriteAccess(appReadinessGate, createMoneyAccountLocal);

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

    const archiveMoneyAccountLocal =
        createArchiveMoneyAccountUseCase({
            moneyAccountRepository,
        });

    const archiveMoneyAccount =
        withWriteAccess(appReadinessGate, archiveMoneyAccountLocal);

    const getMoneyBalances =
        createGetMoneyBalancesUseCase({
            moneyAccountRepository,
            moneyBalanceRepository,
            ledgerId,
        });

    const initializeMoneyAccountsLocal =
        createInitializeMoneyAccountsUseCase({
            moneyAccountRepository,
            generateId,
            getCurrentTime,
            ledgerId,
        });

    const initializeMoneyAccounts =
        withWriteAccess(appReadinessGate, initializeMoneyAccountsLocal);

    /* ---------------------------------------------------------------------- */
    /* Ledger Use Cases                                                        */
    /* ---------------------------------------------------------------------- */

    const updateAccountLocal =
        createUpdateAccountUseCase({
            accountRepository,
        });

    const updateAccount =
        withWriteAccess(appReadinessGate, updateAccountLocal);

    const createAccountLocal =
        createCreateAccountUseCase({
            accountRepository,
            ledgerId,
            generateId,
            getCurrentTime,
        });

    const createAccount =
        withWriteAccess(appReadinessGate, createAccountLocal);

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

    // Development seed is intentionally deferred until local ownership and
    // remote-backup discovery have completed. Never seed before classification.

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
    const backupSnapshotRepository =
        new GoogleSheetsBackupV2Repository({
            googleSheetsDataSource,
            googleSpreadsheetRepository,
            googleAuthDataSource,
        });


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
    const createBackupV2Local = createCreateBackupV2UseCase({
        googleAuthDataSource,
        backupSettingsRepository,
        snapshotDataSource: backupSnapshotDataSource,
        backupSnapshotRepository,
        generateId,
        getCurrentTime,
    });

    // V2 snapshot creation writes to Google Sheets, so it is blocked until
    // local ownership and startup recovery have been resolved.
    const createBackupV2 = withSynchronizationAccess(
        appReadinessGate,
        createBackupV2Local,
    );

    // Restore is intentionally NOT wrapped in the readiness guard. Only the
    // startup-recovery use case receives this operation and controls when it
    // may execute. Its pre-import callback validates identity after discovery.
    const restoreBackupV2 = createRestoreBackupV2UseCase({
        googleAuthDataSource,
        backupSnapshotRepository,
        snapshotDataSource: backupSnapshotDataSource,
    });
    /* ---------------------------------------------------------------------- */
    /* Spreadsheet Use Cases                                                   */
    /* ---------------------------------------------------------------------- */

    const exportLedgerToSpreadsheetLocal =
        createExportLedgerToSpreadsheet(
            spreadsheetSyncRepository,
        );

    // Exporting ledger contents is a protected operation too.
    const exportLedgerToSpreadsheet =
        withWriteAccess(
            appReadinessGate,
            exportLedgerToSpreadsheetLocal,
        );

    const syncLedgerToSpreadsheetLocal =
        createSyncLedgerToSpreadsheet(
            spreadsheetSyncRepository,
        );

    const syncLedgerToSpreadsheet =
        withSynchronizationAccess(
            appReadinessGate,
            syncLedgerToSpreadsheetLocal,
        );

    const createUserSpreadsheetLocal =
        createCreateUserSpreadsheet(
            googleSpreadsheetRepository,
            googleIdentityDataSource,
        );

    const createUserSpreadsheet =
        withWriteAccess(
            appReadinessGate,
            createUserSpreadsheetLocal,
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

    const enableSpreadsheetBackupLocal =
        createEnableSpreadsheetBackup({
            googleAuthRepository,
            backupSettingsRepository,
            createUserSpreadsheet,
            exportLedgerToSpreadsheet,
            getCurrentTime,
        });

    const enableSpreadsheetBackup =
        withWriteAccess(
            appReadinessGate,
            enableSpreadsheetBackupLocal,
        );

    const disableSpreadsheetBackup =
        createDisableSpreadsheetBackup({
            backupSettingsRepository,
            getCurrentTime,
        });

    /* ---------------------------------------------------------------------- */
    /* Pending Spreadsheet Synchronization                                    */
    /* ---------------------------------------------------------------------- */

    const syncPendingSpreadsheetChangesLocal =
        createSyncPendingSpreadsheetChanges({
            getSpreadsheetBackupStatus,
            syncLedgerToSpreadsheet,
            connectivityRepository,
        });

    const syncPendingSpreadsheetChanges =
        withSynchronizationAccess(
            appReadinessGate,
            syncPendingSpreadsheetChangesLocal,
        );

    /* ---------------------------------------------------------------------- */
    /* Transaction + Spreadsheet Orchestration                                */
    /* ---------------------------------------------------------------------- */

    // Normal transactions:
    // SQLite commit first, spreadsheet sync second.
    const saveTransaction =
        createRunLedgerMutationWithSpreadsheetSync({
            executeMutation: withWriteAccess(
                appReadinessGate,
                saveTransactionLocal,
            ),

            // Includes alreadySaved === true.
            isCommitted: (result: unknown): boolean => {
                if (typeof result !== 'object' || result === null) {
                    return false;
                }

                return 'success' in result && result.success === true;
            },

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
            executeMutation: withWriteAccess(
                appReadinessGate,
                correctTransactionLocal,
            ),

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

    const connectGoogleAccountLocal =
        createConnectGoogleAccountUseCase({
            googleAuthRepository,
        });

    const connectGoogleAccount = async (
        ...args: Parameters<typeof connectGoogleAccountLocal>
    ): Promise<Awaited<ReturnType<typeof connectGoogleAccountLocal>>> => {
        assertAuthenticationCanChange();
        return connectGoogleAccountLocal(...args);
    };

    const disconnectGoogleAccountLocal =
        createDisconnectGoogleAccountUseCase({
            googleAuthRepository,
        });

    const disconnectGoogleAccount = async (
        ...args: Parameters<typeof disconnectGoogleAccountLocal>
    ): Promise<Awaited<ReturnType<typeof disconnectGoogleAccountLocal>>> => {
        assertAuthenticationCanChange();
        return disconnectGoogleAccountLocal(...args);
    };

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
        let wasReady = appReadinessGate.canSynchronize();

        const requestSync = (trigger: string): void => {
            if (!appReadinessGate.canSynchronize()) {
                console.log('[SHEETS][SYNC_SKIPPED_NOT_READY]', {
                    trigger,
                    readiness: appReadinessGate.getSnapshot(),
                });
                return;
            }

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

        // 1. Listen for connectivity changes. Reconnects cannot bypass readiness.
        const unsubscribeConnectivity =
            connectivityRepository.subscribe((network) => {
                const isOnline =
                    network.isConnected &&
                    network.isInternetReachable !== false;

                if (wasOnline === false && isOnline) {
                    requestSync('INTERNET_RECONNECTED');
                }

                wasOnline = isOnline;
            });

        // 2. If startup/auth recovery completes after this listener starts,
        // run one sync on the transition into READY.
        const unsubscribeReadiness = appReadinessGate.subscribe(() => {
            const isReady = appReadinessGate.canSynchronize();

            if (!wasReady && isReady) {
                requestSync('APP_BECAME_READY');
            }

            wasReady = isReady;
        });

        // 3. This is a no-op while recovery is pending; safe when already READY.
        requestSync('APP_STARTUP_SYNC');

        // 4. Return cleanup function.
        const stop = (): void => {
            unsubscribeConnectivity();
            unsubscribeReadiness();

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

    const authSignInWithGoogleLocal =
        createSignInWithGoogleUseCase({
            authRepository,
        });

    const authSignOutLocal =
        createSignOutUseCase({
            authRepository,
        });

    const authGetCurrentUser =
        createGetCurrentUserUseCase({
            authRepository,
        });
    const requestGoogleDriveAccess = async (): Promise<boolean> => {
        const expectedGoogleAccountId =
            getFirebaseGoogleAccountId(authGetCurrentUser());

        const initialSession =
            googleIdentityDataSource.restoreSession();

        if (
            !expectedGoogleAccountId ||
            !initialSession ||
            initialSession.user.id !== expectedGoogleAccountId
        ) {
            throw new Error('GOOGLE_IDENTITY_MISMATCH');
        }

        // This opens Google's incremental permission-consent flow.
        const accessToken =
            await googleIdentityDataSource.requestDriveAccess();

        // User cancelled the consent dialog.
        if (!accessToken) {
            return false;
        }

        // Verify that permission was actually granted to the same account.
        const updatedSession =
            googleIdentityDataSource.restoreSession();

        const currentGoogleAccountId =
            getFirebaseGoogleAccountId(authGetCurrentUser());

        if (
            currentGoogleAccountId !== expectedGoogleAccountId ||
            !updatedSession ||
            updatedSession.user.id !== expectedGoogleAccountId
        ) {
            throw new Error('GOOGLE_IDENTITY_CHANGED_DURING_DRIVE_CONSENT');
        }

        if (!updatedSession.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
            throw new Error('GOOGLE_DRIVE_SCOPE_NOT_PERSISTED');
        }

        return true;
    };

    // Signing in/out changes the Google identity used by restore. Do not
    // permit those transitions while an atomic snapshot import is running.
    const authSignInWithGoogle = async (
        ...args: Parameters<typeof authSignInWithGoogleLocal>
    ): Promise<Awaited<ReturnType<typeof authSignInWithGoogleLocal>>> => {
        assertAuthenticationCanChange();
        return authSignInWithGoogleLocal(...args);
    };

    const authSignOut = async (
        ...args: Parameters<typeof authSignOutLocal>
    ): Promise<Awaited<ReturnType<typeof authSignOutLocal>>> => {
        assertAuthenticationCanChange();
        return authSignOutLocal(...args);
    };
    const hasGoogleDriveAccess = (): boolean =>
        googleIdentityDataSource
            .restoreSession()
            ?.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE) ?? false;

    const startupRecovery = createStartupRecoveryUseCase({
        ledgerId,
        readinessGate: appReadinessGate,
        getCurrentUser: authGetCurrentUser,
        getAuthenticatedGoogleAccountId: getFirebaseGoogleAccountId,
        getCurrentAuthenticatedGoogleAccountId: () =>
            getFirebaseGoogleAccountId(authGetCurrentUser()),
        getNativeGoogleAccountId: () =>
            googleIdentityDataSource.restoreSession()?.user.id ?? null,
        resolveLocalDataOwnership,
        claimLocalDataOwnership,
        restoreBackupV2,
        hasGoogleDriveAccess,
        findLegacySpreadsheet: () =>
            googleSpreadsheetRepository.findSpreadsheet(),
        onRestoreOperationStateChange: (inProgress) => {
            backupRestoreOperationInFlight = inProgress;
        },
    });

    const resolveCurrentLocalDataOwnership =
        startupRecovery.resolveCurrent;

    const runStartupRecovery =
        startupRecovery.retry;

    const adoptLegacyLocalData =
        startupRecovery.adoptLegacyLocalData;

    const authObserveStateBase =
        createObserveAuthStateUseCase({
            authRepository,
        });
    const getDashboardSummary =
        createGetDashboardSummaryUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
        });

    const getRecentTransactions =

        createGetRecentTransactionsUseCase({
            accountRepository,
            ledgerEntryRepository,
            ledgerId,
        });

    const authObserveState = (
        listener: Parameters<typeof authObserveStateBase>[0],
    ): (() => void) =>
        authObserveStateBase((user) => {
            // Lock first, before the presentation layer sees the new user.
            appReadinessGate.markRestorePending(
                user
                    ? 'AUTHENTICATED_SESSION_RECOVERY_IN_PROGRESS'
                    : 'AUTHENTICATION_REQUIRED',
            );

            listener(user);

            void startupRecovery.run(user).catch(
                (cause: unknown) => {
                    console.error(
                        '[APP][STARTUP_RECOVERY_ERROR]',
                        cause,
                    );
                },
            );
        });

    /* ---------------------------------------------------------------------- */
    /* Return Dependencies                                                     */
    /* ---------------------------------------------------------------------- */

    return {
        // Core
        ledgerId,
        appReadinessGate,

        // Startup recovery application APIs
        resolveCurrentLocalDataOwnership,
        runStartupRecovery,
        retryStartupRecovery: runStartupRecovery,
        adoptLegacyLocalData,

        // Ledger application use cases
        saveTransaction,
        correctTransaction,
        createAccount,
        generateId,
        getAccounts,
        updateAccount,
        getPersonDetails,
        getTransactionHistory,

        // Money application use cases
        createMoneyAccount,
        initializeMoneyAccounts,
        getMoneyAccounts,
        getDefaultMoneyAccount,
        archiveMoneyAccount,
        getMoneyBalances,

        // Voice ports and use cases
        speechRecognitionRepository,
        speechOutputRepository,
        parseLedgerUtterance: parseVoiceLedgerUtterance,

        // Google account application use cases
        connectGoogleAccount,
        disconnectGoogleAccount,
        getConnectedGoogleAccount,

        // Firebase authentication application APIs
        authSignInWithGoogle,
        authSignOut,
        authGetCurrentUser,
        authObserveState,

        // Google Sheets application use cases
        exportLedgerToSpreadsheet,
        syncLedgerToSpreadsheet,
        createUserSpreadsheet,
        enableSpreadsheetBackup,
        disableSpreadsheetBackup,
        getSpreadsheetBackupStatus,
        syncPendingSpreadsheetChanges,
        startSpreadsheetSyncOnReconnect,
        createBackupV2,
        getDashboardSummary,
        getRecentTransactions,
        getOutstandingPeople,
        requestGoogleDriveAccess
    };
}

export type AppDependencies = Awaited<
    ReturnType<typeof createAppDependencies>
>;
