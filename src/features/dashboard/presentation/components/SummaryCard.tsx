import { StyleSheet, Text, View } from 'react-native';

type SummaryCardProps = {
  title: string;
  amountPaisa?: number;
  value?: string;
};

export function SummaryCard({
  title,
  amountPaisa,
  value,
}: SummaryCardProps) {
  return (
    <View style={styles.card}>
      <Text>{title}</Text>
      <Text style={styles.amount}>
        {value ?? `रु ${((amountPaisa ?? 0) / 100).toLocaleString()}`}
      </Text>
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
  amount: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
  },
});
