import { TransactionParserRepositoryImpl } from '../TransactionParserRepositoryImpl';

describe('TransactionParserRepositoryImpl', () => {
    const parser = new TransactionParserRepositoryImpl();

    it.each([
        [
            'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
            'राम',
            'LENT',
            '2000',
        ],
        [
            'I lent Ram two thousand rupees.',
            'Ram',
            'LENT',
            '2000',
        ],
        [
            'मैले रामसँग पाँच सय रुपैयाँ सापटी लिएँ।',
            'राम',
            'BORROWED',
            '500',
        ],
        [
            'I borrowed five hundred rupees from Ram.',
            'Ram',
            'BORROWED',
            '500',
        ],
        [
            'रामले मेरो एक हजार रुपैयाँ फिर्ता गर्‍यो।',
            'राम',
            'REPAYMENT_RECEIVED',
            '1000',
        ],
        [
            'Ram repaid one thousand rupees to me.',
            'Ram',
            'REPAYMENT_RECEIVED',
            '1000',
        ],
        [
            'मैले रामलाई आठ सय रुपैयाँ फिर्ता गरेँ।',
            'राम',
            'REPAYMENT_MADE',
            '800',
        ],
        [
            'I repaid eight hundred rupees to Ram.',
            'Ram',
            'REPAYMENT_MADE',
            '800',
        ],
        [
            'मैले रामलाई २,००० रुपैयाँ सापटी दिएँ।',
            'राम',
            'LENT',
            '2000',
        ],
        [
            'I lent Ram NPR 2,000.',
            'Ram',
            'LENT',
            '2000',
        ],
    ])(
        'parses "%s"',
        (utterance, personName, type, amountRupees) => {
            expect(parser.parse(utterance)).toEqual({
                status: 'success',
                intent: {
                    personName,
                    type,
                    amountRupees,
                    note: null,
                },
            });
        },
    );

    it('asks for direction when a repayment does not say who repaid whom', () => {
        expect(parser.parse('रामले पाँच सय रुपैयाँ फिर्ता गर्‍यो।')).toEqual({
            status: 'clarification',
            fields: ['direction'],
        });
    });

    it('asks for an amount when the transaction pattern has no amount', () => {
        expect(parser.parse('I lent Ram some money.')).toEqual({
            status: 'clarification',
            fields: ['amount'],
        });
    });

    it('asks for the person when a transaction pattern has no person', () => {
        expect(parser.parse('I borrowed five hundred rupees.')).toEqual({
            status: 'clarification',
            fields: ['person'],
        });
    });

    it('returns an unrecognized result for unsupported utterances', () => {
        expect(parser.parse('The weather is nice today.')).toEqual({
            status: 'unrecognized',
            reason: 'UNKNOWN_PATTERN',
        });
    });

    it('returns an explicit result for an empty utterance', () => {
        expect(parser.parse('  ')).toEqual({
            status: 'unrecognized',
            reason: 'EMPTY_UTTERANCE',
        });
    });
});
