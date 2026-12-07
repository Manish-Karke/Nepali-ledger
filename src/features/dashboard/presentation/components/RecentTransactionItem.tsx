
import { StyleSheet, Text, View } from 'react-native';

import type { RecentTransaction } from '../../application/usecases/getRecentTransactions';
import { formatPaisa } from '../../../../shared/utils/formatPaisa';

type Props = {
  transaction: RecentTransaction;
  language: 'ne' | 'en';
  labels: {
    lent: string;
    borrowed: string;
    repaymentReceived: string;
    repaymentMade: string;
  };
};

export function RecentTransactionItem({
  transaction,
  language,
  labels,
}: Props) {
  const typeLabel = {
    LENT: labels.lent,
    BORROWED: labels.borrowed,
    REPAYMENT_RECEIVED: labels.repaymentReceived,
    REPAYMENT_MADE: labels.repaymentMade,
  }[transaction.type];

  const isPositive =
    transaction.type === 'LENT' ||
    transaction.type === 'REPAYMENT_MADE';

  const formattedDate = new Intl.DateTimeFormat(
    language === 'ne' ? 'ne-NP' : 'en-NP',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    },
  ).format(new Date(transaction.occurredAt));

  return (
    <View style={styles.item}>
      <View style={styles.details}>
        <Text style={styles.personName}>
          {transaction.personName}
        </Text>

        <Text style={styles.type}>
          {typeLabel} · {formattedDate}
        </Text>

        {transaction.note ? (
          <Text style={styles.note} numberOfLines={1}>
            {transaction.note}
          </Text>
        ) : null}
      </View>

      <Text
        style={[
          styles.amount,
          isPositive ? styles.positive : styles.negative,
        ]}
      >
        {isPositive ? '+' : '−'}
        {formatPaisa(transaction.amountPaisa, language)}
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
    gap: 12,
  },
  details: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: '700',
  },
  type: {
    color: '#64748B',
    marginTop: 4,
  },
  note: {
    color: '#64748B',
    marginTop: 4,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
  positive: {
    color: '#15803D',
  },
  negative: {
    color: '#DC2626',
  },
});
