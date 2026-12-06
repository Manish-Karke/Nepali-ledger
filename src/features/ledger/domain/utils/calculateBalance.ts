import type { LedgerEntry } from '../entities/LedgerEntry';

export function calculateBalance(entries: LedgerEntry[]): number {
  return entries.reduce((balance, entry) => {
    switch (entry.type) {
      case 'LENT':
      case 'REPAYMENT_MADE':
        return balance + entry.amountPaisa;

      case 'BORROWED':
      case 'REPAYMENT_RECEIVED':
        return balance - entry.amountPaisa;
    }
  }, 0);
}