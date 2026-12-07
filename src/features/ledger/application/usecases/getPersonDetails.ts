
import type { Account } from '../../domain/entities/Account';
import type { LedgerEntry } from '../../domain/entities/LedgerEntry';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';
import type { LedgerEntryRepository } from '../../domain/repositories/LedgerEntryRepository';

type Dependencies = {
  accountRepository: AccountRepository;
  ledgerEntryRepository: LedgerEntryRepository;
};

type PersonDetailsInput = {
  accountId: string;
};

export type PersonDetails = {
  account: Account;
  entries: LedgerEntry[];
  totalLentPaisa: number;
  totalBorrowedPaisa: number;
  totalRepaymentReceivedPaisa: number;
  totalRepaymentMadePaisa: number;
  outstandingBalancePaisa: number;
};

export type GetPersonDetailsResult =
  | { success: true; data: PersonDetails }
  | { success: false; error: 'ACCOUNT_NOT_FOUND' };

export function createGetPersonDetailsUseCase(
  dependencies: Dependencies,
) {
  return async (
    input: PersonDetailsInput,
  ): Promise<GetPersonDetailsResult> => {
    const account = await dependencies.accountRepository.findById(
      input.accountId,
    );

    if (!account) {
      return {
        success: false,
        error: 'ACCOUNT_NOT_FOUND',
      };
    }

    const entries = await dependencies.ledgerEntryRepository.findByAccountId(
      account.id,
    );

    const totals = {
      totalLentPaisa: 0,
      totalBorrowedPaisa: 0,
      totalRepaymentReceivedPaisa: 0,
      totalRepaymentMadePaisa: 0,
    };

    for (const entry of entries) {
      switch (entry.type) {
        case 'LENT':
          totals.totalLentPaisa += entry.amountPaisa;
          break;

        case 'BORROWED':
          totals.totalBorrowedPaisa += entry.amountPaisa;
          break;

        case 'REPAYMENT_RECEIVED':
          totals.totalRepaymentReceivedPaisa += entry.amountPaisa;
          break;

        case 'REPAYMENT_MADE':
          totals.totalRepaymentMadePaisa += entry.amountPaisa;
          break;
      }
    }

    const outstandingBalancePaisa =
      totals.totalLentPaisa +
      totals.totalRepaymentMadePaisa -
      totals.totalBorrowedPaisa -
      totals.totalRepaymentReceivedPaisa;

    const sortedEntries = [...entries].sort(
      (a, b) => b.occurredAt - a.occurredAt,
    );

    return {
      success: true,
      data: {
        account,
        entries: sortedEntries,
        ...totals,
        outstandingBalancePaisa,
      },
    };
  };
}
