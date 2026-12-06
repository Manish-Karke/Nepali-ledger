import type { LedgerEntry } from '../entities/LedgerEntry';
import { calculateBalance } from '@/app/features/ledger/domain/utils/calculateBalance';


const entries = [
  {
    id: '1',
    ledgerId: 'ledger-1',
    accountId: 'ram-1',
    type: 'LENT',
    amountPaisa: 50000,
    note: null,
    occurredAt: Date.now(),
    createdAt: Date.now(),
    source: 'MANUAL',
  },
  {
    id: '2',
    ledgerId: 'ledger-1',
    accountId: 'ram-1',
    type: 'REPAYMENT_RECEIVED',
    amountPaisa: 20000,
    note: null,
    occurredAt: Date.now(),
    createdAt: Date.now(),
    source: 'MANUAL',
  },
] satisfies LedgerEntry[];

console.log(calculateBalance(entries)); // 30000 paisa = Rs. 300
