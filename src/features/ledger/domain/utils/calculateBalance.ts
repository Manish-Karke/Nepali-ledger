
import type { LedgerEntry } from '../entities/LedgerEntry';

export function calculateBalance(entries: LedgerEntry[]): number {
    return entries.reduce((balance, entry) => {
        if (
            !Number.isSafeInteger(entry.amountPaisa) ||
            entry.amountPaisa < 0
        ) {
            throw new Error('INVALID_LEDGER_ENTRY_AMOUNT');
        }

        let effect: number;

        switch (entry.type) {
            case 'LENT':
            case 'REPAYMENT_MADE':
                effect = entry.amountPaisa;
                break;

            case 'BORROWED':
            case 'REPAYMENT_RECEIVED':
                effect = -entry.amountPaisa;
                break;

            default: {
                const exhaustiveCheck: never = entry.type;
                throw new Error(
                    `Unsupported transaction type: ${exhaustiveCheck}`,
                );
            }
        }

        // A reversal cancels the financial effect of its original entry.
        if (entry.reversalOfEntryId !== null) {
            effect = -effect;
        }

        const nextBalance = balance + effect;
        if (!Number.isSafeInteger(nextBalance)) {
            throw new Error('LEDGER_BALANCE_EXCEEDS_SAFE_INTEGER');
        }
        return nextBalance;
    }, 0);
}
