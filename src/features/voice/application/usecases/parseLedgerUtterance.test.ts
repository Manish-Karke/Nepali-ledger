
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import type { TransactionParserRepository } from '../../domain/repositories/TransactionParserRepository';
import type { TransactionParseResult } from '../../domain/types/TransactionParseResult';
import { parseLedgerUtterance } from './parseLedgerUtterance';

describe('parseLedgerUtterance', () => {
    let transactionParserRepository: jest.Mocked<TransactionParserRepository>;

    beforeEach(() => {
        transactionParserRepository = {
            parse: jest.fn(),
        };
    });

    const createParse = () =>
        parseLedgerUtterance({
            transactionParserRepository,
        });

    it('delegates the utterance to the parser repository', () => {
        const expectedResult: TransactionParseResult = {
            status: 'clarification',
            fields: ['person'],
        };

        transactionParserRepository.parse.mockReturnValue(expectedResult);

        const parse = createParse();
        const result = parse({
            utterance: 'मैले दुई हजार रुपैयाँ सापटी दिएँ।',
        });

        expect(transactionParserRepository.parse).toHaveBeenCalledWith(
            'मैले दुई हजार रुपैयाँ सापटी दिएँ।',
            undefined,
            undefined,
        );

        expect(result).toBe(expectedResult);
    });

    it('passes the direction override to the parser repository', () => {
        const direction: TransactionType = 'LENT';

        const expectedResult: TransactionParseResult = {
            status: 'clarification',
            fields: ['person'],
        };

        transactionParserRepository.parse.mockReturnValue(expectedResult);

        const parse = createParse();

        parse({
            utterance: 'I gave money.',
            directionOverride: direction,
        });

        expect(transactionParserRepository.parse).toHaveBeenCalledWith(
            'I gave money.',
            direction,
            undefined,
        );
    });

    it('passes the person name override to the parser repository', () => {
        const expectedResult: TransactionParseResult = {
            status: 'clarification',
            fields: ['amount'],
        };

        transactionParserRepository.parse.mockReturnValue(expectedResult);

        const parse = createParse();

        parse({
            utterance: 'I lent one thousand rupees.',
            personNameOverride: 'Ram Kumar',
        });

        expect(transactionParserRepository.parse).toHaveBeenCalledWith(
            'I lent one thousand rupees.',
            undefined,
            'Ram Kumar',
        );
    });

    it('returns a successful Nepali parsing result unchanged', () => {
        const expectedResult: TransactionParseResult = {
            status: 'success',
            intent: {
                personName: 'राम',
                type: 'LENT',
                amountRupees: '2000',
                note: null,
            },
        };

        transactionParserRepository.parse.mockReturnValue(expectedResult);

        const parse = createParse();

        const result = parse({
            utterance: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
        });

        expect(result).toBe(expectedResult);
    });

    it('returns an unrecognized result unchanged', () => {
        const expectedResult: TransactionParseResult = {
            status: 'unrecognized',
            reason: 'UNKNOWN_PATTERN',
        };

        transactionParserRepository.parse.mockReturnValue(expectedResult);

        const parse = createParse();

        const result = parse({
            utterance: 'Something unrelated',
        });

        expect(result).toBe(expectedResult);
    });
});
