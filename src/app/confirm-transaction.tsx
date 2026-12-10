
import { useLocalSearchParams, router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDependencies } from '@/di/AppDependenciesProvider';
import type { TransactionDraft } from '../features/ledger/application/drafts/TransactionDraft';
import { useState } from 'react';
import { appDependencies } from '@/di/appDependencies';

const TYPE_LABELS = {
    LENT: 'दिएको',
    BORROWED: 'लिएको',
    REPAYMENT_RECEIVED: 'फिर्ता पाएको',
    REPAYMENT_MADE: 'फिर्ता दिएको',
};
export default function ConfirmTransactionScreen() {
    const [isSaving, setIsSaving] = useState(false);
    const { saveTransaction } = useAppDependencies();
    const { draft: draftParam } = useLocalSearchParams<{
        draft: string;
    }>();

    let draft: TransactionDraft | null = null;

    try {
        if (typeof draftParam === 'string') {
            draft = JSON.parse(draftParam) as TransactionDraft;
        }
    } catch {
        draft = null;
    }

    if (!draft) {
        return (
            <View style={styles.container}>
                <Text>कारोबारको विवरण उपलब्ध छैन।</Text>
                <Pressable onPress={() => router.back()}>
                    <Text>पछाडि जानुहोस्</Text>
                </Pressable>
            </View>
        );
    }

    async function handleConfirm() {
        if (!draft || isSaving) return;

        setIsSaving(true);

        try {
            const result = await saveTransaction({
                draft,
                source: 'MANUAL',
            });

            if (!result.success) {
                Alert.alert(
                    'कारोबार सुरक्षित भएन',
                    result.error === 'ACCOUNT_NOT_FOUND'
                        ? 'यो व्यक्ति फेला परेन।'
                        : result.error === 'MONEY_ACCOUNT_NOT_FOUND'
                            ? 'पैसाको खाता फेला परेन।'
                            : 'कारोबारको विवरण जाँच गर्नुहोस्।',
                );
                return;
            }

            router.replace('/');
        } catch (error) {
            console.error('Failed to save transaction:', error);
            Alert.alert('त्रुटि', 'कारोबार सुरक्षित गर्न सकिएन।');
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <View style={styles.container}>
            <Text style={styles.title}>कारोबार पुष्टि गर्नुहोस्</Text>

            <View style={styles.card}>
                <Text style={styles.label}>व्यक्ति</Text>
                <Text style={styles.value}>{draft.personName}</Text>

                <Text style={styles.label}>कारोबारको प्रकार</Text>
                <Text style={styles.value}>
                    {TYPE_LABELS[draft.type]}
                </Text>

                {draft.moneyAccountName ? (
                    <>
                        <Text style={styles.label}>पैसाको खाता</Text>
                        <Text style={styles.value}>
                            {draft.moneyAccountName}
                        </Text>
                    </>
                ) : null}

                <Text style={styles.label}>रकम</Text>
                <Text style={styles.amount}>
                    रु {(draft.amountPaisa / 100).toFixed(2)}
                </Text>

                <Text style={styles.label}>कैफियत</Text>
                <Text style={styles.value}>{draft.note ?? 'छैन'}</Text>
            </View>

            <Pressable
                style={styles.button}
                onPress={handleConfirm}
                disabled={isSaving}
            >
                <Text style={styles.buttonText}>
                    {isSaving ? 'सुरक्षित गर्दैछ...' : 'पुष्टि गर्नुहोस्'}
                </Text>
            </Pressable>

            <Pressable
                style={styles.cancelButton}
                onPress={() => router.back()}
            >
                <Text>सच्याउन पछाडि जानुहोस्</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        padding: 20,
        paddingTop: 60,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 24,
    },
    card: {
        backgroundColor: '#FFFFFF',
        padding: 20,
        borderRadius: 14,
    },
    label: {
        color: '#64748B',
        marginTop: 16,
        marginBottom: 5,
    },
    value: {
        fontSize: 17,
        fontWeight: '600',
    },
    amount: {
        fontSize: 28,
        fontWeight: '700',
        color: '#2563EB',
    },
    button: {
        backgroundColor: '#2563EB',
        padding: 17,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 24,
    },
    buttonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    cancelButton: {
        alignItems: 'center',
        padding: 16,
    },
});
