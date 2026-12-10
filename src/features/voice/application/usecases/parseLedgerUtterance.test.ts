import { TransactionParserRepositoryImpl } from '../../data/repositories/TransactionParserRepositoryImpl';
import { parseLedgerUtterance } from './parseLedgerUtterance';

describe('parseLedgerUtterance', () => {
    const account = {
        id: 'account-1',
        ledgerId: 'ledger-1',
        name: 'राम श्रेष्ठ',
        normalizedName: 'राम श्रेष्ठ',
        phoneNumber: null,
        createdAt: 1,
    };

    it('resolves a unique name match and creates a draft for confirmation', () => {
        const parse = parseLedgerUtterance({
            transactionParserRepository: new TransactionParserRepositoryImpl(),
            generateId: () => 'draft-1',
            getCurrentTime: () => 123,
        });

        expect(
            parse({
                utterance: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
                accounts: [account],
            }),
        ).toEqual({
            status: 'ready_for_confirmation',
            intent: {
                personName: 'राम',
                type: 'LENT',
                amountRupees: '2000',
                note: null,
            },
            draft: {
                draftId: 'draft-1',
                accountId: 'account-1',
                personName: 'राम श्रेष्ठ',
                amountPaisa: 200_000,
                type: 'LENT',
                note: null,
                occurredAt: 123,
            },
        });
    });

    it.each([
        'रामलाई ५० हजार दिएको छु।',
        'रामलाई पचास हजार दिएको छु।',
        'रामलाई ५०००० दिएको छु।',
    ])('resolves the person and prepares %s for confirmation', (utterance) => {
        const parse = parseLedgerUtterance({
            transactionParserRepository: new TransactionParserRepositoryImpl(),
            generateId: () => 'draft-amount',
            getCurrentTime: () => 456,
        });

        expect(
            parse({
                utterance,
                accounts: [account],
            }),
        ).toEqual({
            status: 'ready_for_confirmation',
            intent: {
                personName: 'राम',
                type: 'LENT',
                amountRupees: '50000',
                note: null,
            },
            draft: {
                draftId: 'draft-amount',
                accountId: 'account-1',
                personName: 'राम श्रेष्ठ',
                amountPaisa: 5_000_000,
                type: 'LENT',
                note: null,
                occurredAt: 456,
            },
        });
    });

    it('does not guess between multiple accounts with the same person name', () => {
        const generateId = jest.fn(() => 'draft-1');
        const parse = parseLedgerUtterance({
            transactionParserRepository: new TransactionParserRepositoryImpl(),
            generateId,
            getCurrentTime: () => 123,
        });
        const secondAccount = {
            ...account,
            id: 'account-2',
            name: 'राम थापा',
            normalizedName: 'राम थापा',
        };

        expect(
            parse({
                utterance: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
                accounts: [account, secondAccount],
            }),
        ).toMatchObject({
            status: 'clarification',
            fields: ['person'],
            reason: 'AMBIGUOUS_PERSON',
            candidates: [account, secondAccount],
        });
        expect(generateId).not.toHaveBeenCalled();
    });

    it('prepares a draft after the user explicitly selects an ambiguous account', () => {
        const parse = parseLedgerUtterance({
            transactionParserRepository: new TransactionParserRepositoryImpl(),
            generateId: () => 'draft-2',
            getCurrentTime: () => 456,
        });
        const secondAccount = {
            ...account,
            id: 'account-2',
            name: 'राम थापा',
            normalizedName: 'राम थापा',
        };

        expect(
            parse({
                utterance: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
                accounts: [account, secondAccount],
                selectedAccountId: 'account-2',
            }),
        ).toMatchObject({
            status: 'ready_for_confirmation',
            draft: {
                accountId: 'account-2',
                personName: 'राम थापा',
                amountPaisa: 200_000,
            },
        });
    });

    it('does not create an account when no existing account matches', () => {
        const generateId = jest.fn(() => 'draft-3');
        const parse = parseLedgerUtterance({
            transactionParserRepository: new TransactionParserRepositoryImpl(),
            generateId,
            getCurrentTime: () => 789,
        });

        expect(
            parse({
                utterance: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
                accounts: [],
            }),
        ).toMatchObject({
            status: 'clarification',
            fields: ['person'],
            reason: 'PERSON_NOT_FOUND',
            candidates: [],
        });
        expect(generateId).not.toHaveBeenCalled();
    });
});
