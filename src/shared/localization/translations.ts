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
        peopleTitle: 'व्यक्तिहरू',
        addPerson: 'व्यक्ति थप्नुहोस्',
        personName: 'व्यक्तिको नाम',
        personNamePlaceholder: 'नाम लेख्नुहोस्',
        savePerson: 'व्यक्ति सुरक्षित गर्नुहोस्',
        noPeople: 'अहिलेसम्म कुनै व्यक्ति थपिएको छैन',
        personCreated: 'व्यक्ति सफलतापूर्वक थपियो।',
        personLoadFailed: 'व्यक्तिहरू लोड गर्न सकिएन।',
        // Transaction form
        back: 'पछाडि',
        selectPerson: 'व्यक्ति छान्नुहोस्',
        transactionType: 'कारोबारको प्रकार',
        amount: 'रकम (रुपैयाँ)',
        note: 'कैफियत (ऐच्छिक)',
        notePlaceholder: 'केही लेख्नुहोस्...',
        reviewTransaction: 'कारोबार समीक्षा गर्नुहोस्',

        // Validation
        accountRequired: 'कृपया व्यक्ति छान्नुहोस्।',
        invalidAmount: 'कृपया सही रकम राख्नुहोस्।',
        invalidTransactionType: 'कारोबारको प्रकार सही छैन।',

        searchPeople: 'नाम वा फोन नम्बर खोज्नुहोस्...',
        editPerson: 'सम्पादन गर्नुहोस्',
        phoneNumberPlaceholder: 'फोन नम्बर (ऐच्छिक)',
        noPhoneNumber: 'फोन नम्बर उपलब्ध छैन',
        saveChanges: 'परिवर्तन सुरक्षित गर्नुहोस्',
        cancel: 'रद्द गर्नुहोस्',
        saving: 'सुरक्षित गर्दै...',
        personUpdateFailed: 'व्यक्तिको विवरण अपडेट गर्न सकिएन।',
        invalidPersonName: 'कृपया व्यक्तिको नाम लेख्नुहोस्।',
        noSearchResults: 'कुनै व्यक्ति भेटिएन।',

        personNotFound: 'व्यक्ति फेला परेन।',
        owesYou: 'तपाईंलाई तिर्नुपर्ने रकम',
        youOwe: 'तपाईंले तिर्नुपर्ने रकम',
        settled: 'सबै हिसाब मिलेको छ',
        totalRepaymentReceived: 'प्राप्त भुक्तानी',
        totalRepaymentMade: 'गरिएको भुक्तानी',
        transactionHistory: 'कारोबार इतिहास',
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
        peopleTitle: 'People',
        addPerson: 'Add Person',
        personName: 'Person Name',
        personNamePlaceholder: 'Enter a name',
        savePerson: 'Save Person',
        noPeople: 'No people added yet',
        personCreated: 'Person added successfully.',
        personLoadFailed: 'Could not load people.',
        // Transaction form
        back: 'Back',
        selectPerson: 'Select Person',
        transactionType: 'Transaction Type',
        amount: 'Amount (NPR)',
        note: 'Note (optional)',
        notePlaceholder: 'Write something...',
        reviewTransaction: 'Review Transaction',

        // Validation
        accountRequired: 'Please select a person.',
        invalidAmount: 'Please enter a valid amount.',
        invalidTransactionType: 'Invalid transaction type.',

        searchPeople: 'Search by name or phone number...',
        editPerson: 'Edit',
        phoneNumberPlaceholder: 'Phone number (optional)',
        noPhoneNumber: 'No phone number',
        saveChanges: 'Save Changes',
        cancel: 'Cancel',
        saving: 'Saving...',
        personUpdateFailed: 'Could not update person details.',
        invalidPersonName: 'Please enter a person name.',
        noSearchResults: 'No people found.',

        personNotFound: 'Person not found.',
        owesYou: 'This person owes you',
        youOwe: 'You owe this person',
        settled: 'All settled',
        totalRepaymentReceived: 'Repayments received',
        totalRepaymentMade: 'Repayments made',
        transactionHistory: 'Transaction History',
    },
} satisfies Record<AppLanguage, Record<string, string>>;