import type { VoiceTransactionDraft } from '../../domain/entities/VoiceTransactionDraft';
import { formatVoiceTransactionSummary } from './formatVoiceTransactionSummary';

const draft: VoiceTransactionDraft = {
    draftId: 'draft-1',
    existingAccountId: 'account-1',
    personName: 'राम',
    newAccountPhoneNumber: null,
    amountPaisa: 100_000,
    type: 'LENT',
    note: null,
    occurredAt: 1,
};

describe('formatVoiceTransactionSummary', () => {
    it('speaks the interpreted Nepali transaction and asks for confirmation', () => {
        expect(formatVoiceTransactionSummary(draft, 'ne')).toBe(
            'तपाईंले रामलाई १,००० रुपैयाँ दिनुभएको भनेर मैले बुझेँ। यो कारोबार ठीक छ? हो वा होइन भन्नुहोस्।',
        );
    });

    it('speaks the interpreted English transaction and asks for confirmation', () => {
        expect(formatVoiceTransactionSummary(draft, 'en')).toBe(
            'I understood that you lent राम NPR 1,000. Is this correct? Please say yes or no.',
        );
    });
});
