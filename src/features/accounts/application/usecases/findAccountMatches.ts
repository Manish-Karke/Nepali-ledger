import type { Account } from '../../../ledger/domain/entities/Account';
import { findAccountNameMatches } from '../../domain/services/accountNameMatcher';

export function createFindAccountMatchesUseCase(
  getAccounts: (ledgerId: string) => Promise<Account[]>,
  ledgerId: string,
) {
  return async (personName: string) => {
    const accounts = await getAccounts(ledgerId);
    return findAccountNameMatches(personName, accounts);
  };
}
