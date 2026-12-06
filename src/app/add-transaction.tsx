
import { useState } from 'react';
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { router } from 'expo-router';
import { createTransactionDraftUseCase } from
    '../features/ledger/application/usecases/createTransactionDraft';
import type { TransactionType } from '../features/ledger/domain/types/TransactionType';
import type { Account } from
    '../features/ledger/domain/entities/Account';
import * as Crypto from 'expo-crypto';
const MOCK_ACCOUNTS: Account[] = [
    {
        id: 'ram-1',
        ledgerId: 'default-ledger',
        name: 'राम श्रेष्ठ',
        normalizedName: 'राम श्रेष्ठ',
        createdAt: Date.now(),
    },
    {
        id: 'sita-1',
        ledgerId: 'default-ledger',
        name: 'सीता शर्मा',
        normalizedName: 'सीता शर्मा',
        createdAt: Date.now(),
    },
    {
        id: 'hari-1',
        ledgerId: 'default-ledger',
        name: 'हरि थापा',
        normalizedName: 'हरि थापा',
        createdAt: Date.now(),
    },
];

const TRANSACTION_TYPES: {
    value: TransactionType;
    label: string;
}[] = [
        { value: 'LENT', label: 'दिएको' },
        { value: 'BORROWED', label: 'लिएको' },
        { value: 'REPAYMENT_RECEIVED', label: 'फिर्ता पाएको' },
        { value: 'REPAYMENT_MADE', label: 'फिर्ता दिएको' },
    ];

type DraftError =
    | 'ACCOUNT_REQUIRED'
    | 'INVALID_AMOUNT'
    | 'INVALID_TRANSACTION_TYPE';

const errorMessages: Record<DraftError, string> = {
    ACCOUNT_REQUIRED: 'कृपया व्यक्ति छान्नुहोस्।',
    INVALID_AMOUNT: 'कृपया सही रकम राख्नुहोस्।',
    INVALID_TRANSACTION_TYPE: 'कारोबारको प्रकार सही छैन।',
};

const createDraft = createTransactionDraftUseCase({
    generateId: () => Crypto.randomUUID(),
    getCurrentTime: () => Date.now(),
});

export default function AddTransactionScreen() {
    const [accountId, setAccountId] = useState<string | null>(null);
    const [amount, setAmount] = useState('');
    const [type, setType] = useState<TransactionType>('LENT');
    const [note, setNote] = useState('');
    const [error, setError] = useState<string | null>(null);

    function handleReview() {
        const selectedAccount =
            MOCK_ACCOUNTS.find((account) => account.id === accountId) ?? null;

        const result = createDraft({
            account: selectedAccount,
            amount,
            type,
            note,
        });

        if (!result.success) {
            setError(errorMessages[result.error]);
            return;
        }

        setError(null);

        router.push({
            pathname: '/confirm-transaction',
            params: {
                draft: JSON.stringify(result.draft),
            },
        });
    }

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <Pressable onPress={() => router.back()}>
                    <Text style={styles.back}>← पछाडि</Text>
                </Pressable>

                <Text style={styles.title}>नयाँ कारोबार</Text>
            </View>

            <Text style={styles.label}>व्यक्ति छान्नुहोस्</Text>

            {MOCK_ACCOUNTS.map((account) => (
                <Pressable
                    key={account.id}
                    onPress={() => setAccountId(account.id)}
                    style={[
                        styles.accountOption,
                        accountId === account.id && styles.selectedOption,
                    ]}
                >
                    <Text>{account.name}</Text>
                    {accountId === account.id && <Text>✓</Text>}
                </Pressable>
            ))}

            <Text style={styles.label}>कारोबारको प्रकार</Text>

            <View style={styles.typeGrid}>
                {TRANSACTION_TYPES.map((item) => (
                    <Pressable
                        key={item.value}
                        onPress={() => setType(item.value)}
                        style={[
                            styles.typeOption,
                            type === item.value && styles.selectedOption,
                        ]}
                    >
                        <Text>{item.label}</Text>
                    </Pressable>
                ))}
            </View>

            <Text style={styles.label}>रकम (रुपैयाँ)</Text>

            <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="उदाहरण: 500"
                keyboardType="decimal-pad"
                style={styles.input}
            />

            <Text style={styles.label}>कैफियत (ऐच्छिक)</Text>

            <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="केही लेख्नुहोस्..."
                style={[styles.input, styles.noteInput]}
                multiline
            />

            {error && <Text style={styles.error}>{error}</Text>}

            <Pressable style={styles.button} onPress={handleReview}>
                <Text style={styles.buttonText}>कारोबार समीक्षा गर्नुहोस्</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        backgroundColor: '#F8FAFC',
        padding: 20,
        paddingTop: 55,
    },
    header: {
        marginBottom: 28,
    },
    back: {
        color: '#2563EB',
        marginBottom: 18,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
    },
    label: {
        fontSize: 15,
        fontWeight: '600',
        marginTop: 22,
        marginBottom: 10,
    },
    accountOption: {
        backgroundColor: '#FFFFFF',
        padding: 16,
        borderRadius: 10,
        marginBottom: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    typeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    typeOption: {
        width: '48%',
        backgroundColor: '#FFFFFF',
        padding: 16,
        borderRadius: 10,
    },
    selectedOption: {
        borderWidth: 1.5,
        borderColor: '#2563EB',
        backgroundColor: '#EFF6FF',
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 10,
        padding: 15,
        fontSize: 17,
    },
    noteInput: {
        minHeight: 90,
        textAlignVertical: 'top',
    },
    error: {
        color: '#DC2626',
        marginTop: 12,
    },
    button: {
        backgroundColor: '#2563EB',
        borderRadius: 12,
        padding: 17,
        alignItems: 'center',
        marginTop: 28,
        marginBottom: 30,
    },
    buttonText: {
        color: '#FFFFFF',
        fontWeight: '600',
    },
});
