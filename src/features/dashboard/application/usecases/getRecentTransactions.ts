import type { AccountRepository } from '../../../ledger/domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../../ledger/domain/repositories/LedgerEntryRepository';
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';

export type RecentTransaction = {
  id: string;
  personName: string;
  amountPaisa: number;
  type: TransactionType;
  note: string | null;
  occurredAt: number;
};

export type GetRecentTransactionsDependencies = {
  accountRepository: AccountRepository;
  ledgerEntryRepository: LedgerEntryRepository;
};

export function createGetRecentTransactionsUseCase(
  dependencies: GetRecentTransactionsDependencies,
) {
  return async (limit = 5): Promise<RecentTransaction[]> => {
    const entries = await dependencies.ledgerEntryRepository.findAll();
    const sortedEntries = [...entries]
      .sort((left, right) =>
        right.occurredAt - left.occurredAt ||
        right.createdAt - left.createdAt,
      )
      .slice(0, limit);

    const transactions = await Promise.all(
      sortedEntries.map(async (entry) => {
        const account =
          await dependencies.accountRepository.findById(entry.accountId);

        return {
          id: entry.id,
          personName: account?.name ?? 'अज्ञात व्यक्ति',
          amountPaisa: entry.amountPaisa,
          type: entry.type,
          note: entry.note,
          occurredAt: entry.occurredAt,
        };
      }),
    );

    return transactions;
  };
}
