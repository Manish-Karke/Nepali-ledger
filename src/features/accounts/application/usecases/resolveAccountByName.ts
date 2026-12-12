
import type { Account } from '../../../ledger/domain/entities/Account';
import {
  findAccountNameMatches,
  type AccountMatch,
} from '../../domain/services/accountNameMatcher';

export type ResolveAccountByNameResult =
  | {
      status: 'exact';
      account: Account;
    }
  | {
      status: 'similar';
      candidates: AccountMatch[];
    }
  | {
      status: 'ambiguous';
      candidates: Account[];
    }
  | {
      status: 'not_found';
      personName: string;
    };

export type ResolveAccountByNameInput = {
  personName: string;
  accounts: Account[];
};

export function resolveAccountByName(
  input: ResolveAccountByNameInput,
): ResolveAccountByNameResult {
  const { personName, accounts } = input;

  const matches = findAccountNameMatches(personName, accounts);

  if (matches.exact) {
    return {
      status: 'exact',
      account: matches.exact,
    };
  }

  if (matches.ambiguousExact.length > 0) {
    return {
      status: 'ambiguous',
      candidates: matches.ambiguousExact,
    };
  }

  if (matches.similar.length > 0) {
    return {
      status: 'similar',
      candidates: matches.similar,
    };
  }

  return {
    status: 'not_found',
    personName,
  };
}
