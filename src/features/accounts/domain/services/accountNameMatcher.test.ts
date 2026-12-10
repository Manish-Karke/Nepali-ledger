import type { Account } from '../../../ledger/domain/entities/Account';
import { findAccountNameMatches } from './accountNameMatcher';

function account(id: string, name: string): Account {
  return {
    id,
    ledgerId: 'default-ledger',
    name,
    normalizedName: name.toLocaleLowerCase(),
    phoneNumber: null,
    createdAt: 1,
  };
}

describe('accountNameMatcher', () => {
  it('finds an exact account match', () => {
    const result = findAccountNameMatches('मनिष श्रेष्ठ', [
      account('1', 'मनिष श्रेष्ठ'),
    ]);
    expect(result.exact?.id).toBe('1');
  });

  it('returns similar candidates without selecting automatically', () => {
    const result = findAccountNameMatches('मनिष', [
      account('1', 'मनीष श्रेष्ठ'),
      account('2', 'राम शर्मा'),
    ]);
    expect(result.exact).toBeNull();
    expect(result.similar.map((match) => match.account.id)).toContain('1');
  });

  it('does not treat rejected similar matches as exact', () => {
    const result = findAccountNameMatches('मनिष', [
      account('1', 'मनीष श्रेष्ठ'),
    ]);
    expect(result.exact).toBeNull();
    expect(result.similar).not.toHaveLength(0);
  });
});
