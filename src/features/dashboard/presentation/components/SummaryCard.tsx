
import { StyleSheet, Text, View } from 'react-native';

import { formatPaisa } from '../../../../shared/utils/formatPaisa';

type AmountTone = 'default' | 'positive' | 'negative';

type SummaryCardProps =
    | {
          title: string;
          kind: 'amount';
          amountPaisa: number;
          language: 'ne' | 'en';
          tone?: AmountTone;
      }
    | {
          title: string;
          kind: 'count';
          value: number;
      };

export function SummaryCard(props: SummaryCardProps) {
    const isAmount = props.kind === 'amount';

    const displayValue = isAmount
        ? formatPaisa(props.amountPaisa, props.language)
        : props.value.toLocaleString();

    const tone = isAmount ? props.tone ?? 'default' : 'default';

    return (
        <View
            style={[
                styles.card,
                tone === 'positive' && styles.positiveCard,
                tone === 'negative' && styles.negativeCard,
            ]}
        >
            <Text style={styles.title}>
                {props.title}
            </Text>

            <Text
                style={[
                    styles.amount,
                    tone === 'positive' && styles.positiveAmount,
                    tone === 'negative' && styles.negativeAmount,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
            >
                {displayValue}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: '#FFFFFF',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        minHeight: 94,
        justifyContent: 'center',
    },

    positiveCard: {
        backgroundColor: '#ECFDF3',
        borderColor: '#A7E5BF',
    },

    negativeCard: {
        backgroundColor: '#FFF1F2',
        borderColor: '#FECDD3',
    },

    title: {
        color: '#475569',
        fontSize: 13,
        fontWeight: '600',
    },

    amount: {
        color: '#0F172A',
        fontSize: 21,
        fontWeight: '800',
        marginTop: 8,
    },

    positiveAmount: {
        color: '#15803D',
    },

    negativeAmount: {
        color: '#DC2626',
    },
});
