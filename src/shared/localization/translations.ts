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

    // Transaction types
    transactionLent: 'दिएको',
    transactionBorrowed: 'लिएको',
    transactionRepaymentReceived: 'फिर्ता पाएको',
    transactionRepaymentMade: 'फिर्ता दिएको',

    // Dashboard
    netOutstanding: 'खुद बाँकी रकम',
    dashboardLoadError: 'ड्यासबोर्डको विवरण लोड गर्न सकिएन।',
    retry: 'पुनः प्रयास गर्नुहोस्',
    noTransactions: 'अहिलेसम्म कुनै कारोबार छैन',
    noTransactionsDescription:
      'आफ्नो पहिलो कारोबार थपेर हिसाब राख्न सुरु गर्नुहोस्।',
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

    // Transaction types
    transactionLent: 'Lent',
    transactionBorrowed: 'Borrowed',
    transactionRepaymentReceived: 'Repayment received',
    transactionRepaymentMade: 'Repayment made',

    // Dashboard
    netOutstanding: 'Net outstanding',
    dashboardLoadError: 'Could not load dashboard data.',
    retry: 'Retry',
    noTransactions: 'No transactions yet',
    noTransactionsDescription:
      'Add your first transaction to start tracking your ledger.',
  },
} satisfies Record<AppLanguage, Record<string, string>>;