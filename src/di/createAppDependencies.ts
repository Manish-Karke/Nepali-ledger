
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
    const getPersonDetails = createGetPersonDetailsUseCase({
        accountRepository,
        ledgerEntryRepository,
    });
    const getTransactionHistory = createGetTransactionHistoryUseCase({
    accountRepository,
    ledgerEntryRepository,
    ledgerId,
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
        generateId,
    };
}

export type AppDependencies = Awaited<
    ReturnType<typeof createAppDependencies>
>;
