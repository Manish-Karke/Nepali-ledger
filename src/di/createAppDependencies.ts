
import * as Crypto from 'expo-crypto';

import { getDatabase } from '../core/database/database';

import { SqliteAccountRepository } from '../features/ledger/data/repositories/SqliteAccountRepository';
import { SqliteLedgerEntryRepository } from '../features/ledger/data/repositories/SqliteLedgerEntryRepository';

import { createSaveTransactionUseCase } from '../features/ledger/application/usecases/saveTransaction';
import { MOCK_ACCOUNTS } from '@/features/ledger/data/seed/mockAccounts';

export async function createAppDependencies() {
    const database = await getDatabase();

    const ledgerId = 'default-ledger';

    const accountRepository = new SqliteAccountRepository(database);

    const ledgerEntryRepository = new SqliteLedgerEntryRepository({
        database,
        generateId: () => Crypto.randomUUID(),
        getCurrentTime: () => Date.now(),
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

    return {
        ledgerId,
        accountRepository,
        ledgerEntryRepository,
        saveTransaction,
    };
}

export type AppDependencies = Awaited<
    ReturnType<typeof createAppDependencies>
>;
