
import type { Account } from '../../../ledger/domain/entities/Account';
import { normalizeAccountName } from '../../domain/services/accountNameMatcher';
import { resolveAccountByName } from './resolveAccountByName';

function createAccount(id: string, name: string): Account {
  return {
    id,
    ledgerId: 'default-ledger',
    name,
    normalizedName: normalizeAccountName(name),
    phoneNumber: null,
    createdAt: 1,
  };
}

describe('resolveAccountByName', () => {
  it('resolves a single exact account', () => {
    const result = resolveAccountByName({
      personName: 'Ram Bahadur',
      accounts: [
        createAccount('1', 'Ram Bahadur'),
      ],
    });

    expect(result.status).toBe('exact');

    if (result.status === 'exact') {
      expect(result.account.id).toBe('1');
    }
  });

  it('resolves an exact Nepali account name', () => {
    const result = resolveAccountByName({
      personName: 'मनिष श्रेष्ठ',
      accounts: [
        createAccount('1', 'मनिष श्रेष्ठ'),
      ],
    });

    expect(result.status).toBe('exact');
  });

  it('returns similar candidates for a partial name', () => {
    const result = resolveAccountByName({
      personName: 'Ram',
      accounts: [
        createAccount('1', 'Ram Bahadur'),
      ],
    });

    expect(result.status).toBe('similar');

    if (result.status === 'similar') {
      expect(result.candidates.map((item) => item.account.id))
        .toContain('1');
    }
  });

  it('returns multiple similar candidates without selecting one', () => {
    const result = resolveAccountByName({
      personName: 'Ram',
      accounts: [
        createAccount('1', 'Ram Bahadur'),
        createAccount('2', 'Ram Sharma'),
      ],
    });

    expect(result.status).toBe('similar');

    if (result.status === 'similar') {
      expect(result.candidates).toHaveLength(2);
    }
  });

  it('returns ambiguous when multiple accounts have the same exact name', () => {
    const result = resolveAccountByName({
      personName: 'Ram Sharma',
      accounts: [
        createAccount('1', 'Ram Sharma'),
        createAccount('2', 'Ram Sharma'),
      ],
    });

    expect(result.status).toBe('ambiguous');

    if (result.status === 'ambiguous') {
      expect(result.candidates).toHaveLength(2);
    }
  });

  it('returns not_found when no account matches', () => {
    const result = resolveAccountByName({
      personName: 'Sita',
      accounts: [
        createAccount('1', 'Ram Sharma'),
        createAccount('2', 'Hari Shrestha'),
      ],
    });

    expect(result.status).toBe('not_found');
  });

  it('returns not_found for an empty person name', () => {
    const result = resolveAccountByName({
      personName: '   ',
      accounts: [
        createAccount('1', 'Ram Sharma'),
      ],
    });

    expect(result.status).toBe('not_found');
  });
});
