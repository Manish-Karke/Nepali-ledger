import type { Account } from '../../../ledger/domain/entities/Account';
import type { ParsedTransactionIntent } from '../../domain/entities/ParsedTransactionIntent';
import { findAccountNameMatches } from '../../../accounts/domain/services/accountNameMatcher';

export type VoiceAccountResolution =
  | { status: 'exact'; account: Account }
  | { status: 'similar'; candidates: Account[] }
  | { status: 'new'; personName: string };

export function resolveVoiceTransactionAccount(
  intent: ParsedTransactionIntent,
  accounts: Account[],
): VoiceAccountResolution {
  const match = findAccountNameMatches(intent.personName, accounts);
  if (match.exact) return { status: 'exact', account: match.exact };
  if (match.similar.length > 0) {
    return { status: 'similar', candidates: match.similar.map((item) => item.account) };
  }
  return { status: 'new', personName: intent.personName };
}
