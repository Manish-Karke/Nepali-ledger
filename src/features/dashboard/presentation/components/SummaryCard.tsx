
import { StyleSheet, Text, View } from 'react-native';

import { formatPaisa } from '../../../../shared/utils/formatPaisa';

type SummaryCardProps =
  | {
      title: string;
      kind: 'amount';
      amountPaisa: number;
      language: 'ne' | 'en';
    }
  | {
      title: string;
      kind: 'count';
      value: number;
    };

export function SummaryCard(props: SummaryCardProps) {
  const displayValue =
    props.kind === 'amount'
      ? formatPaisa(props.amountPaisa, props.language)
      : props.value.toLocaleString();

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{props.title}</Text>
      <Text style={styles.amount}>{displayValue}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginBottom: 12,
  },
  title: {
    color: '#64748B',
  },
  amount: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
  },
});
