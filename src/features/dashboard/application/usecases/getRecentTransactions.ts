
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

type Dependencies = {
  accountRepository: AccountRepository;
  ledgerEntryRepository: LedgerEntryRepository;
  ledgerId: string;
};

export function createGetRecentTransactionsUseCase(
  dependencies: Dependencies,
) {
  return async (limit = 5): Promise<RecentTransaction[]> => {
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new Error('Limit must be a positive integer.');
    }

    const entries =
      await dependencies.ledgerEntryRepository.findByLedgerId(
        dependencies.ledgerId,
      );

    const sortedEntries = [...entries]
      .sort(
        (left, right) =>
          right.occurredAt - left.occurredAt ||
          right.createdAt - left.createdAt,
      )
      .slice(0, limit);

    const accountIds = [
      ...new Set(sortedEntries.map((entry) => entry.accountId)),
    ];

    const accounts = await Promise.all(
      accountIds.map((id) =>
        dependencies.accountRepository.findById(id),
      ),
    );

    const accountNames = new Map(
      accounts
        .filter((account) => account !== null)
        .map((account) => [account.id, account.name]),
    );

    return sortedEntries.map((entry) => ({
      id: entry.id,
      personName:
        accountNames.get(entry.accountId) ?? 'Unknown person',
      amountPaisa: entry.amountPaisa,
      type: entry.type,
      note: entry.note,
      occurredAt: entry.occurredAt,
    }));
  };
}
