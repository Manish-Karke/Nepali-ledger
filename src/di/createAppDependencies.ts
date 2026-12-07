import * as Crypto from 'expo-crypto';

import { InMemoryAccountRepository } from '../features/ledger/data/repositories/InMemoryAccountRepository';
import { InMemoryLedgerEntryRepository } from '../features/ledger/data/repositories/InMemoryLedgerEntryRepository';
import { MOCK_ACCOUNTS } from '../features/ledger/data/seed/mockAccounts';

import { createSaveTransactionUseCase } from '../features/ledger/application/usecases/saveTransaction';

export function createAppDependencies() {
  const ledgerId = 'default-ledger';

  const accountRepository = new InMemoryAccountRepository(
    MOCK_ACCOUNTS,
  );

  const ledgerEntryRepository =
    new InMemoryLedgerEntryRepository();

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

export type AppDependencies = ReturnType<
  typeof createAppDependencies
>;