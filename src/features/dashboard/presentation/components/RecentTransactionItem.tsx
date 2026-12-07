import { StyleSheet, Text, View } from 'react-native';

import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';

const TYPE_LABELS = {
  LENT: 'दिएको',
  BORROWED: 'लिएको',
  REPAYMENT_RECEIVED: 'फिर्ता पाएको',
  REPAYMENT_MADE: 'फिर्ता दिएको',
};

export function RecentTransactionItem({
  transaction,
}: {
  transaction: RecentTransaction;
}) {
  return (
    <View style={styles.item}>
      <View>
        <Text style={styles.personName}>{transaction.personName}</Text>
        <Text style={styles.type}>{TYPE_LABELS[transaction.type]}</Text>
      </View>
      <Text style={styles.amount}>
        रु {(transaction.amountPaisa / 100).toLocaleString()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  personName: {
    fontSize: 16,
    fontWeight: '700',
  },
  type: {
    color: '#64748B',
    marginTop: 4,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
  },
});
