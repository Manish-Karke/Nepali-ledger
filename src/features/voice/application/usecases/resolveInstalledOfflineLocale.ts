export function resolveInstalledOfflineLocale(
    requestedLocale: string,
    installedLocales: string[],
): string | null {
    const requestedLanguage = requestedLocale
        .split('-')[0]
        .toLocaleLowerCase();
    const normalizedRequested = requestedLocale.toLocaleLowerCase();

    return (
        installedLocales.find(
            (locale) => locale.toLocaleLowerCase() === normalizedRequested,
        ) ??
        installedLocales.find(
            (locale) =>
                locale.split('-')[0].toLocaleLowerCase() === requestedLanguage,
        ) ??
        null
    );
}
