import type { AppLanguage } from '../../../../shared/localization/translations';
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import type { VoiceTransactionDraft } from '../../domain/entities/VoiceTransactionDraft';

const TRANSACTION_SUMMARIES = {
    ne: {
        LENT: 'तपाईंले {person}लाई {amount} रुपैयाँ दिनुभएको भनेर मैले बुझेँ।',
        BORROWED: 'तपाईंले {person}बाट {amount} रुपैयाँ लिनुभएको भनेर मैले बुझेँ।',
        REPAYMENT_RECEIVED: '{person}बाट तपाईंले {amount} रुपैयाँ फिर्ता पाउनुभएको भनेर मैले बुझेँ।',
        REPAYMENT_MADE: 'तपाईंले {person}लाई {amount} रुपैयाँ फिर्ता दिनुभएको भनेर मैले बुझेँ।',
        prompt: 'यो कारोबार ठीक छ? हो वा होइन भन्नुहोस्।',
    },
    en: {
        LENT: 'I understood that you lent {person} NPR {amount}.',
        BORROWED: 'I understood that you borrowed NPR {amount} from {person}.',
        REPAYMENT_RECEIVED: 'I understood that {person} repaid you NPR {amount}.',
        REPAYMENT_MADE: 'I understood that you repaid {person} NPR {amount}.',
        prompt: 'Is this correct? Please say yes or no.',
    },
} satisfies Record<
    AppLanguage,
    Record<TransactionType | 'prompt', string>
>;

export function formatVoiceTransactionSummary(
    draft: VoiceTransactionDraft,
    language: AppLanguage,
): string {
    const amount = new Intl.NumberFormat(
        language === 'ne' ? 'ne-NP' : 'en-NP',
        { maximumFractionDigits: 2 },
    ).format(draft.amountPaisa / 100);
    const summary = TRANSACTION_SUMMARIES[language][draft.type]
        .replace('{person}', draft.personName)
        .replace('{amount}', amount);

    return `${summary} ${TRANSACTION_SUMMARIES[language].prompt}`;
}
