
import * as Crypto from 'expo-crypto';

import { getDatabase } from '../core/database/database';
import { createGetPersonDetailsUseCase } from '../features/ledger/application/usecases/getPersonDetails';
import { SqliteAccountRepository } from '../features/ledger/data/repositories/SqliteAccountRepository';
import { SqliteLedgerEntryRepository } from '../features/ledger/data/repositories/SqliteLedgerEntryRepository';
import { createGetTransactionHistoryUseCase } from '../features/ledger/application/usecases/getTransactionHistory';
import { createUpdateAccountUseCase } from '@/features/ledger/application/usecases/updateAccount';
import { MOCK_ACCOUNTS } from '@/features/ledger/data/seed/mockAccounts';
import { createCreateAccountUseCase } from '../features/ledger/application/usecases/createAccount';
import { createGetAccountsUseCase } from '../features/ledger/application/usecases/getAccounts';
import { createSaveTransactionUseCase } from '../features/ledger/application/usecases/saveTransaction';
import { createCorrectTransactionUseCase } from '@/features/ledger/domain/usecases/correctTransactionUseCase';
import { GoogleAuthDataSourceImpl } from '@/features/google/data/datasources/GoogleAuthDataSource';
import { GoogleAuthRepositoryImpl } from '@/features/google/data/repositories/GoogleAuthRepositoryImpl';
import { createConnectGoogleAccountUseCase } from '@/features/google/application/usecases/connectGoogleAccount';
import { createDisconnectGoogleAccountUseCase } from '@/features/google/application/usecases/disconnectGoogleAccount';
import { createGetConnectedGoogleAccountUseCase } from '@/features/google/application/usecases/getConnectedGoogleAccount';
import { GoogleSignInDataSourceImpl } from '@/features/auth/data/datasources/GoogleSignInDataSource';
import { FirebaseAuthDataSourceImpl } from '@/features/auth/data/datasources/FirebaseAuthDataSource';
import { FirebaseAuthRepositoryImpl } from '@/features/auth/data/repositories/FirebaseAuthRepositoryImpl';
import { createSignInWithGoogleUseCase } from '@/features/auth/application/usecases/signInWithGoogle';
import { createSignOutUseCase } from '@/features/auth/application/usecases/signOut';
import { createGetCurrentUserUseCase } from '@/features/auth/application/usecases/getCurrentUser';
import { createObserveAuthStateUseCase } from '@/features/auth/application/usecases/observeAuthState';
import { ExpoSpeechRecognitionDataSource } from '../features/voice/data/datasources/ExpoSpeechRecognitionDataSource';
import { SpeechRecognitionRepositoryImpl } from '../features/voice/data/repositories/SpeechRecognitionRepositoryImpl';
import { TransactionParserRepositoryImpl } from '../features/voice/data/repositories/TransactionParserRepositoryImpl';
import { parseLedgerUtterance as createParseLedgerUtteranceUseCase } from '../features/voice/application/usecases/parseLedgerUtterance';

export async function createAppDependencies() {
    const database = await getDatabase();
    const ledgerId = 'default-ledger';
    const generateId = () => Crypto.randomUUID();

    const accountRepository = new SqliteAccountRepository(database);
    const updateAccount = createUpdateAccountUseCase({
        accountRepository,
    });
    const ledgerEntryRepository = new SqliteLedgerEntryRepository({
        database,
        generateId,
        getCurrentTime: () => Date.now(),
    });
    const correctTransaction = createCorrectTransactionUseCase({
        ledgerEntryRepository,
    });
    // Development-only seed: insert mock accounts if missing.
    for (const account of MOCK_ACCOUNTS) {
        const existing = await accountRepository.findById(account.id);

        if (!existing) {
            await accountRepository.create(account);
        }
    }
    const saveTransaction = createSaveTransactionUseCase({
        accountRepository,
        ledgerEntryRepository,
        generateId: () => Crypto.randomUUID(),
        getCurrentTime: () => Date.now(),
    });
    const createAccount = createCreateAccountUseCase({
        accountRepository,
        ledgerId,
        generateId: () => Crypto.randomUUID(),
        getCurrentTime: () => Date.now(),
    });


    const getAccounts = createGetAccountsUseCase({
        accountRepository,
        ledgerId,
    });
    const speechRecognitionRepository =
        new SpeechRecognitionRepositoryImpl(
            new ExpoSpeechRecognitionDataSource(),
        );
    const transactionParserRepository =
        new TransactionParserRepositoryImpl();
    const parseVoiceLedgerUtterance =
        createParseLedgerUtteranceUseCase({
            transactionParserRepository,
            generateId,
            getCurrentTime: () => Date.now(),
        });
    const getPersonDetails = createGetPersonDetailsUseCase({
        accountRepository,
        ledgerEntryRepository,
    });
    const getTransactionHistory = createGetTransactionHistoryUseCase({
        accountRepository,
        ledgerEntryRepository,
        ledgerId,
    });
    const googleAuthDataSource = new GoogleAuthDataSourceImpl();
    const googleAuthRepository = new GoogleAuthRepositoryImpl(
        googleAuthDataSource,
    );
    const connectGoogleAccount = createConnectGoogleAccountUseCase({
        googleAuthRepository,
    });
    const disconnectGoogleAccount = createDisconnectGoogleAccountUseCase({
        googleAuthRepository,
    });
    const getConnectedGoogleAccount =
        createGetConnectedGoogleAccountUseCase({
            googleAuthRepository,
        });
    const googleSignInDataSource = new GoogleSignInDataSourceImpl();
    const firebaseAuthDataSource = new FirebaseAuthDataSourceImpl();
    const authRepository = new FirebaseAuthRepositoryImpl(
        firebaseAuthDataSource,
        googleSignInDataSource,
    );
    const authSignInWithGoogle = createSignInWithGoogleUseCase({
        authRepository,
    });
    const authSignOut = createSignOutUseCase({ authRepository });
    const authGetCurrentUser = createGetCurrentUserUseCase({
        authRepository,
    });
    const authObserveState = createObserveAuthStateUseCase({
        authRepository,
    });
    return {
        ledgerId,
        accountRepository,
        ledgerEntryRepository,
        saveTransaction,
        createAccount,
        getAccounts,
        updateAccount,
        getPersonDetails,
        getTransactionHistory,
        correctTransaction,
        speechRecognitionRepository,
        parseLedgerUtterance: parseVoiceLedgerUtterance,
        generateId,
        googleAuthDataSource,
        googleAuthRepository,
        connectGoogleAccount,
        disconnectGoogleAccount,
        getConnectedGoogleAccount,
        googleSignInDataSource,
        firebaseAuthDataSource,
        authRepository,
        authSignInWithGoogle,
        authSignOut,
        authGetCurrentUser,
        authObserveState,
    };
}

export type AppDependencies = Awaited<
    ReturnType<typeof createAppDependencies>
>;
