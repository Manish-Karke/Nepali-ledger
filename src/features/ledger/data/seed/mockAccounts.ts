
import type { Account } from '../../domain/entities/Account';

export const MOCK_ACCOUNTS: Account[] = [
  {
    id: 'ram-1',
    ledgerId: 'default-ledger',
    name: 'राम श्रेष्ठ',
    normalizedName: 'राम श्रेष्ठ',
    createdAt: Date.now(),
    phoneNumber: null,
  },
  {
    id: 'sita-1',
    ledgerId: 'default-ledger',
    name: 'सीता शर्मा',
    normalizedName: 'सीता शर्मा',
    createdAt: Date.now(),
    phoneNumber: null,
  },
  {
    id: 'hari-1',
    ledgerId: 'default-ledger',
    name: 'हरि थापा',
    normalizedName: 'हरि थापा',
    createdAt: Date.now(),
    phoneNumber: null,
  },
];
