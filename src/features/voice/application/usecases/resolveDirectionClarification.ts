import type { TransactionType } from '../../../ledger/domain/types/TransactionType';

export function resolveDirectionClarification(
    transcript: string,
    originalUtterance: string,
): TransactionType | null {
    const response = transcript
        .normalize('NFKC')
        .toLocaleLowerCase()
        .replace(/[.,!?;:।॥]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const isRepayment = /फिर्ता|फर्का|चुक्ता|भुक्तान|repay|paid back|return/i.test(
        originalUtterance,
    );

    if (isRepayment) {
        if (
            /(?:फिर्ता|फर्का).*(?:पाएँ|पाएको|पाएँ|पाउन)|(?:पाएँ|पाएको).*फिर्ता|(?:received|got) (?:it )?back|repaid me/.test(
                response,
            )
        ) {
            return 'REPAYMENT_RECEIVED';
        }
        if (
            /(?:मैले|हामीले).*(?:फिर्ता|फर्का)|(?:फिर्ता|फर्का).*(?:दिएँ|दिएको)|(?:i )?(?:repaid|paid back)/.test(
                response,
            )
        ) {
            return 'REPAYMENT_MADE';
        }
        return null;
    }

    if (/दिएँ|दिएको|दिने|दिए|lent|lend|gave|give/.test(response)) {
        return 'LENT';
    }
    if (/लिएँ|लिएको|लिने|लिए|borrowed|borrow|took|take/.test(response)) {
        return 'BORROWED';
    }
    return null;
}
