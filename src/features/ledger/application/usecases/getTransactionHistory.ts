
import type { AccountRepository } from '../../domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';

export type TransactionHistoryFilters = {
    limit: number;
    offset: number;
    accountId?: string;
    type?: LedgerEntry['type'];
    startDate?: number;
    endDate?: number;
};

export type TransactionHistoryItem = {
    entry: LedgerEntry;
    personName: string;
    correctionStatus: 'NORMAL' | 'REVERSED' | 'EDITED';
};

type Dependencies = {
    accountRepository: AccountRepository;
    ledgerEntryRepository: LedgerEntryRepository;
    ledgerId: string;
};

export function createGetTransactionHistoryUseCase(
    dependencies: Dependencies,
) {
    return async (
        filters: TransactionHistoryFilters,
    ): Promise<TransactionHistoryItem[]> => {
        const [entries, accounts] = await Promise.all([
            dependencies.ledgerEntryRepository.findPageByLedgerId(
                dependencies.ledgerId,
                filters,
            ),
            dependencies.accountRepository.findByLedgerId(
                dependencies.ledgerId,
            ),
        ]);

        const reversedEntryIds =
            await dependencies.ledgerEntryRepository.findReversedEntryIds(
                entries.map((entry) => entry.id),
            );

        const reversedEntryIdSet = new Set(reversedEntryIds);

        const accountNameById = new Map(
            accounts.map((account) => [account.id, account.name]),
        );

        return entries.map((entry) => ({
            entry,
            personName:
                accountNameById.get(entry.accountId) ?? 'Unknown person',

            correctionStatus: reversedEntryIdSet.has(entry.id)
                ? 'REVERSED'
                : entry.replacementForEntryId !== null
                    ? 'EDITED'
                    : 'NORMAL',
        }));
    };
}