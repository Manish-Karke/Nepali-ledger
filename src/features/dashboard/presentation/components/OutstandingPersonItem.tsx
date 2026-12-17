
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatPaisa } from '../../../../shared/utils/formatPaisa';
import { OutstandingPerson } from '@/application/services/calculateOutstandingByPerson';

type Props = {
    person: OutstandingPerson;
    language: 'ne' | 'en';
    onPress: (personId: string) => void;
};

export function OutstandingPersonItem({
    person,
    language,
    onPress,
}: Props) {
    const isReceivable = person.position === 'RECEIVABLE';
    const isPayable = person.position === 'PAYABLE';

    return (
        <Pressable
            onPress={() => onPress(person.personId)}
            accessibilityRole="button"
            style={[
                styles.card,
                isReceivable && styles.receivableCard,
                isPayable && styles.payableCard,
            ]}
        >
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                        {person.name.charAt(0).toUpperCase()}
                    </Text>
                </View>

                <View style={styles.identity}>
                    <Text style={styles.name}>{person.name}</Text>
                    <Text style={styles.position}>
                        {isReceivable
                            ? language === 'ne'
                                ? 'तपाईंले पाउनुपर्ने'
                                : 'Person owes you'
                            : isPayable
                                ? language === 'ne'
                                    ? 'तपाईंले तिर्नुपर्ने'
                                    : 'You owe person'
                                : language === 'ne'
                                    ? 'हिसाब बराबर'
                                    : 'Settled'}
                    </Text>
                </View>

                <Text style={[
                    styles.net,
                    isReceivable && styles.green,
                    isPayable && styles.red,
                ]}>
                    {formatPaisa(
                        Math.abs(person.netBalancePaisa),
                        language,
                    )}
                </Text>
            </View>

            <View style={styles.breakdown}>
                <View>
                    <Text style={styles.label}>Receivable</Text>
                    <Text style={styles.green}>
                        {formatPaisa(person.receivablePaisa, language)}
                    </Text>
                </View>

                <View>
                    <Text style={styles.label}>Payable</Text>
                    <Text style={styles.red}>
                        {formatPaisa(person.payablePaisa, language)}
                    </Text>
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
    },
    receivableCard: {
        borderColor: '#BBF7D0',
        backgroundColor: '#F0FDF4',
    },
    payableCard: {
        borderColor: '#FECDD3',
        backgroundColor: '#FFF1F2',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    avatar: {
        height: 42,
        width: 42,
        borderRadius: 21,
        backgroundColor: '#E2E8F0',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: {
        fontWeight: '800',
        fontSize: 17,
        color: '#334155',
    },
    identity: {
        flex: 1,
    },
    name: {
        fontWeight: '800',
        fontSize: 15,
        color: '#0F172A',
    },
    position: {
        color: '#64748B',
        fontSize: 12,
        marginTop: 4,
    },
    net: {
        fontWeight: '800',
        fontSize: 16,
    },
    breakdown: {
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        marginTop: 14,
        paddingTop: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    label: {
        fontSize: 11,
        color: '#64748B',
        marginBottom: 5,
    },
    green: {
        color: '#15803D',
        fontWeight: '700',
    },
    red: {
        color: '#DC2626',
        fontWeight: '700',
    },
});
