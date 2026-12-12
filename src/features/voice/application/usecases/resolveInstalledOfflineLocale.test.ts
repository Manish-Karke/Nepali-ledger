import { resolveInstalledOfflineLocale } from './resolveInstalledOfflineLocale';

describe('resolveInstalledOfflineLocale', () => {
    it('prefers an exact installed locale', () => {
        expect(
            resolveInstalledOfflineLocale('en-US', ['en-GB', 'en-US']),
        ).toBe('en-US');
    });

    it('uses an installed locale for the selected language', () => {
        expect(
            resolveInstalledOfflineLocale('ne-NP', ['en-US', 'ne']),
        ).toBe('ne');
    });

    it('rejects supported but not installed locales', () => {
        expect(resolveInstalledOfflineLocale('ne-NP', ['en-US'])).toBeNull();
    });
});
