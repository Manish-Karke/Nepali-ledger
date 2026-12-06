
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import type { AppLanguage } from './translations';
import { translations } from './translations';
const LANGUAGE_STORAGE_KEY = '@nepali-ledger/language';

type LanguageContextValue = {
    language: AppLanguage;
    setLanguage: (language: AppLanguage) => Promise<void>;
    t: (key: keyof typeof translations.ne) => string;
    isReady: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [language, setLanguageState] = useState<AppLanguage>('ne');
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        let active = true;

        async function loadLanguage() {
            try {
                const savedLanguage = await AsyncStorage.getItem(
                    LANGUAGE_STORAGE_KEY,
                );

                if (
                    active &&
                    (savedLanguage === 'ne' || savedLanguage === 'en')
                ) {
                    setLanguageState(savedLanguage);
                }
            } catch (error) {
                console.warn('Could not load language preference:', error);
            } finally {
                if (active) {
                    setIsReady(true);
                }
            }
        }

        void loadLanguage();

        return () => {
            active = false;
        };
    }, []);

    const setLanguage = useCallback(async (nextLanguage: AppLanguage) => {
        setLanguageState(nextLanguage);

        try {
            await AsyncStorage.setItem(
                LANGUAGE_STORAGE_KEY,
                nextLanguage,
            );
        } catch (error) {
            console.warn('Could not save language preference:', error);
        }
    }, []);

    const t = useCallback(
        (key: keyof typeof translations.ne) => translations[language][key],
        [language],
    );

    const value = useMemo(
        () => ({ language, setLanguage, t, isReady }),
        [language, setLanguage, t, isReady],
    );

    // Wait for the saved preference before rendering to avoid language flicker.
    if (!isReady) {
        return null;
    }

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);

    if (!context) {
        throw new Error(
            'useLanguage must be used inside LanguageProvider',
        );
    }

    return context;
}
