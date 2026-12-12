
import type { Account } from '../../../ledger/domain/entities/Account';
import {
    findAccountNameMatches,
    normalizeAccountName,
} from './accountNameMatcher';

function account(id: string, name: string): Account {
    return {
        id,
        ledgerId: 'default-ledger',
        name,
        normalizedName: normalizeAccountName(name),
        phoneNumber: null,
        createdAt: 1,
    };
}

describe('accountNameMatcher', () => {
    it('finds an exact account match', () => {
        const result = findAccountNameMatches('मनिष श्रेष्ठ', [
            account('1', 'मनिष श्रेष्ठ'),
        ]);

        expect(result.exact?.id).toBe('1');
        expect(result.similar).toHaveLength(0);
    });

    it('matches names regardless of letter case', () => {
        const result = findAccountNameMatches('RAM BAHADUR', [
            account('1', 'Ram Bahadur'),
        ]);

        expect(result.exact?.id).toBe('1');
    });

    it('returns similar candidates without selecting automatically', () => {
        const result = findAccountNameMatches('मनिष', [
            account('1', 'मनीष श्रेष्ठ'),
            account('2', 'राम शर्मा'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar.map((match) => match.account.id)).toContain('1');
    });

    it('does not treat rejected similar matches as exact', () => {
        const result = findAccountNameMatches('मनिष', [
            account('1', 'मनीष श्रेष्ठ'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar).not.toHaveLength(0);
    });

    it('returns a partial multi-word name as a similar candidate', () => {
        const result = findAccountNameMatches('राम', [
            account('1', 'राम बहादुर'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar.map((match) => match.account.id)).toContain('1');
    });

    it('returns multiple candidates for an ambiguous partial name', () => {
        const result = findAccountNameMatches('राम', [
            account('1', 'राम बहादुर'),
            account('2', 'राम शर्मा'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar).toHaveLength(2);
    });

    it('does not match unrelated account names', () => {
        const result = findAccountNameMatches('सीता', [
            account('1', 'राम शर्मा'),
            account('2', 'हरि श्रेष्ठ'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar).toHaveLength(0);
    });

    it('returns no matches for an empty name', () => {
        const result = findAccountNameMatches('   ', [
            account('1', 'राम शर्मा'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.similar).toHaveLength(0);
    });

    it('does not silently select the first duplicate exact account', () => {
        const result = findAccountNameMatches('राम शर्मा', [
            account('1', 'राम शर्मा'),
            account('2', 'राम शर्मा'),
        ]);

        expect(result.exact).toBeNull();
        expect(result.ambiguousExact).toHaveLength(2);
        expect(result.similar).toHaveLength(0);
    });
});
