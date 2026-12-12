import type { Account } from '../../../ledger/domain/entities/Account';
import { resolveVoiceTransactionAccount } from './resolveVoiceTransactionAccount';

const intent = {
  personName: 'Ram',
  amountRupees: '1000',
  type: 'LENT' as const,
  note: null,
};

const account = (id: string, name: string): Account => ({
  id,
  ledgerId: 'ledger-1',
  name,
  normalizedName: name.toLocaleLowerCase(),
  phoneNumber: null,
  createdAt: 1,
});

describe('resolveVoiceTransactionAccount', () => {
  it('preserves a zero-match spoken name as a new-person resolution', () => {
    expect(resolveVoiceTransactionAccount(intent, [])).toEqual({
      status: 'new',
      personName: 'Ram',
    });
  });

 it('returns a single partial match as a suggestion', () => {
    const ram = account('ram', 'Ram Kumar');

    expect(resolveVoiceTransactionAccount(intent, [ram])).toEqual({
        status: 'similar',
        candidates: [ram],
    });
});

it('automatically resolves a unique exact account name', () => {
    const ram = account('ram', 'Ram');

    expect(resolveVoiceTransactionAccount(intent, [ram])).toEqual({
        status: 'exact',
        account: ram,
    });
});

  it('returns every matching candidate without selecting the first', () => {
    const candidates = [
      account('ram-kumar', 'Ram Kumar'),
      account('ram-sharma', 'Ram Sharma'),
    ];

    expect(resolveVoiceTransactionAccount(intent, candidates)).toEqual({
      status: 'similar',
      candidates,
    });
  });
});
