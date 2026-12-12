import { resolveDirectionClarification } from './resolveDirectionClarification';

describe('resolveDirectionClarification', () => {
    it.each([
        ['दिएको हो', 'मैले रामलाई पाँच सय रुपैयाँ दिएँ वा लिएँ', 'LENT'],
        ['लिएको हो', 'मैले रामलाई पाँच सय रुपैयाँ दिएँ वा लिएँ', 'BORROWED'],
        ['I lent it', 'Ram gave me five hundred rupees', 'LENT'],
        ['I borrowed it', 'Ram gave me five hundred rupees', 'BORROWED'],
        ['मैले फिर्ता दिएको', 'रामले पाँच सय रुपैयाँ फिर्ता गर्‍यो', 'REPAYMENT_MADE'],
        ['फिर्ता पाएको', 'रामले पाँच सय रुपैयाँ फिर्ता गर्‍यो', 'REPAYMENT_RECEIVED'],
    ] as const)(
        'resolves "%s" to %s',
        (answer, original, expected) => {
            expect(resolveDirectionClarification(answer, original)).toBe(
                expected,
            );
        },
    );

    it('does not guess when the answer is unclear', () => {
        expect(
            resolveDirectionClarification('maybe', 'I lent or borrowed'),
        ).toBeNull();
    });
});
