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
        [
            'अस्मिताले मलाई रु.५००० दिई',
            'अस्मिता',
            'BORROWED',
            '5000',
        ],
        [
            'रामले मलाई पाँच हजार रुपैयाँ दियो।',
            'राम',
            'BORROWED',
            '5000',
        ],
        [
            'रामले मलाई पाँच हजार रुपैयाँ दिए।',
            'राम',
            'BORROWED',
            '5000',
        ],

        [
            'मैले फलिन्द्र कार्कीलाई ५०० रुपैयाँ सापटी दिएँ।',
            'फलिन्द्र कार्की',
            'LENT',
            '500',
        ],
        [
            'फलिन्द्र कार्कीले मलाई ५०० रुपैयाँ दियो।',
            'फलिन्द्र कार्की',
            'BORROWED',
            '500',
        ],
        [
            'फलिन्द्र कार्कीले मेरो एक हजार रुपैयाँ फिर्ता गर्‍यो।',
            'फलिन्द्र कार्की',
            'REPAYMENT_RECEIVED',
            '1000',
        ],
        [
            'मैले फलिन्द्र कार्कीलाई ८०० रुपैयाँ फिर्ता गरेँ।',
            'फलिन्द्र कार्की',
            'REPAYMENT_MADE',
            '800',
        ],
        [
            'I lent David Fernandez 500 rupees.',
            'David Fernandez',
            'LENT',
            '500',
        ],
        [
            'I borrowed five hundred rupees from David Fernandez.',
            'David Fernandez',
            'BORROWED',
            '500',
        ],
        [
            'David Fernandez repaid one thousand rupees to me.',
            'David Fernandez',
            'REPAYMENT_RECEIVED',
            '1000',
        ],
        [
            'I repaid eight hundred rupees to David Fernandez.',
            'David Fernandez',
            'REPAYMENT_MADE',
            '800',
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

    it.each([
        ['५००००', '50000'],
        ['५० हजार', '50000'],
        ['पचास हजार', '50000'],
        ['१ लाख ५० हजार', '150000'],
        ['एक लाख पचास हजार', '150000'],
        ['दुई लाख पचास हजार', '250000'],
        ['Two lakh fifty thousand', '250000'],
        ['रु ५० हजार', '50000'],
        ['रु. ५० हजार रुपैयाँ', '50000'],
        ['५० हजार रुपैयाँ', '50000'],
        ['NPR 50,000', '50000'],
    ])('extracts %s as NPR %s', (amount, expectedRupees) => {
        expect(parser.parse(`रामलाई ${amount} दिएको छु।`)).toMatchObject({
            status: 'success',
            intent: {
                personName: 'राम',
                type: 'LENT',
                amountRupees: expectedRupees,
            },
        });
    });

    it.each([
        'हजार',
        'लाख पचास हजार',
        'पचास and',
        '५० हजार २०२४',
        '५० र २०',
        '०',
        '-५०',
        '५०.१२५',
        '90071992547410',
        '५० र ५०',
    ])('asks for amount clarification for ambiguous or invalid expression %s', (
        amount,
    ) => {
        expect(parser.parse(`रामलाई ${amount} दिएको छु।`)).toEqual({
            status: 'clarification',
            fields: ['amount'],
        });
    });

    it('preserves decimal rupee amounts', () => {
        expect(parser.parse('I lent Ram 500.50 rupees.')).toMatchObject({
            status: 'success',
            intent: {
                personName: 'Ram',
                type: 'LENT',
                amountRupees: '500.5',
            },
        });
    });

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

    it('applies a spoken person answer to an existing partial transaction', () => {
        expect(
            parser.parse(
                'I lent one thousand rupees.',
                undefined,
                'Ram Kumar',
            ),
        ).toEqual({
            status: 'success',
            intent: {
                personName: 'Ram Kumar',
                type: 'LENT',
                amountRupees: '1000',
                note: null,
            },
        });
    });

    it('uses the spoken direction to resolve an unclear transaction', () => {
        expect(
            parser.parse(
                'रामले मलाई पाँच सय रुपैयाँ फिर्ता गर्‍यो।',
                'REPAYMENT_RECEIVED',
            ),
        ).toEqual({
            status: 'success',
            intent: {
                personName: 'राम',
                type: 'REPAYMENT_RECEIVED',
                amountRupees: '500',
                note: null,
            },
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
