
export type AppLanguage = 'ne' | 'en';

export const translations = {
  ne: {
    appName: 'नेपाली लेजर',
    greeting: 'नमस्कार!',
    dashboard: 'ड्यासबोर्ड',
    totalLent: 'जम्मा दिएको',
    totalBorrowed: 'जम्मा लिएको',
    people: 'व्यक्तिहरू',
    recentTransactions: 'हालैका कारोबार',
    addTransaction: 'कारोबार थप्नुहोस्',
    language: 'भाषा',
    nepali: 'नेपाली',
    english: 'English',
  },
  en: {
    appName: 'Nepali Ledger',
    greeting: 'Hello!',
    dashboard: 'Dashboard',
    totalLent: 'Total Lent',
    totalBorrowed: 'Total Borrowed',
    people: 'People',
    recentTransactions: 'Recent Transactions',
    addTransaction: 'Add Transaction',
    language: 'Language',
    nepali: 'नेपाली',
    english: 'English',
  },
} satisfies Record<AppLanguage, Record<string, string>>;
