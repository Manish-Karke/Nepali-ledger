import { isValidElement, type ReactNode } from 'react';

import type { MoneyAccount } from '../../../money/domain/entities/MoneyAccount';
import { formatPaisa } from '../../../../shared/utils/formatPaisa';
import { translations } from '../../../../shared/localization/translations';
import { MoneyBalanceSection } from './MoneyBalanceSection';

jest.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Pressable: 'Pressable',
  StyleSheet: {
    create: (styles: object) => styles,
  },
  Text: 'Text',
  View: 'View',
}));

function makeAccount(
  overrides: Partial<MoneyAccount> = {},
): MoneyAccount {
  return {
    id: 'cash-1',
    ledgerId: 'ledger-1',
    name: 'Main Cash',
    accountType: 'CASH',
    openingBalancePaisa: 0,
    openingBalanceConfirmed: false,
    openingBalanceConfirmedAt: null,
    openingBalanceEffectiveAt: null,
    openingBalanceAsOf: null,
    isDefault: false,
    isArchived: false,
    archivedAt: null,
    createdAt: 1,
    ...overrides,
  };
}

function collectText(node: ReactNode): string[] {
  if (node === null || typeof node === 'boolean') {
    return [];
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return [String(node)];
  }
  if (Array.isArray(node)) {
    return node.flatMap(collectText);
  }
  if (isValidElement(node)) {
    return collectText(
      (node.props as { children?: ReactNode }).children,
    );
  }
  return [];
}

function buildLabels(language: 'ne' | 'en') {
  const labels = translations[language];
  return {
    title: labels.moneyBalancesTitle,
    combined: labels.combinedMoneyBalance,
    accounts: labels.moneyAccounts,
    cash: labels.cashAccountType,
    bank: labels.bankAccountType,
    setOpeningBalance: labels.setOpeningBalance,
    addBankAccount: labels.addBankAccount,
    archivedIncluded: labels.archivedAccountsIncluded,
    unallocated: labels.unallocatedHistoricalBalance,
    loading: labels.moneyBalanceLoading,
    unavailable: labels.moneyBalanceUnavailable,
    noAccounts: labels.noMoneyAccounts,
  };
}

describe('MoneyBalanceSection', () => {
  const activeMoneyAccounts = [
    {
      account: makeAccount({ openingBalanceConfirmed: true }),
      balancePaisa: 25_500,
    },
    {
      account: makeAccount({
        id: 'bank-1',
        name: 'Main Bank',
        accountType: 'BANK',
        openingBalanceConfirmed: true,
      }),
      balancePaisa: 75_000,
    },
  ];

  it.each(['ne', 'en'] as const)(
    'presents account totals, archive inclusion, and unallocated history in %s',
    (language) => {
      const labels = translations[language];
      const props: Parameters<typeof MoneyBalanceSection>[0] = {
        combinedBalancePaisa: 100_500,
        activeMoneyAccounts,
        archivedAccountsIncluded: true,
        unallocatedHistoricalBalancePaisa: 250,
        hasConfirmedAccounts: true,
        hasUnconfirmedAccounts: false,
        onPressSetup: jest.fn(),
        isLoading: false,
        hasError: false,
        language,
        labels: buildLabels(language),
      };

      const text = collectText(MoneyBalanceSection(props));

      expect(text).toContain(labels.moneyBalancesTitle);
      expect(text).toContain(labels.archivedAccountsIncluded);
      expect(text).toContain(labels.unallocatedHistoricalBalance);
      expect(text).toContain('Main Cash');
      expect(text).toContain('Main Bank');
      expect(text).toContain(formatPaisa(100_500, language));
      expect(text).toContain(formatPaisa(25_500, language));
      expect(text).toContain(formatPaisa(75_000, language));
      expect(text).toContain(formatPaisa(250, language));
      expect(text).toContain(labels.addBankAccount);
    },
  );

  it.each(['ne', 'en'] as const)(
    'distinguishes unconfirmed zero from confirmed zero in %s',
    (language) => {
      const labels = translations[language];
      const unconfiguredText = collectText(
        MoneyBalanceSection({
          combinedBalancePaisa: 0,
          activeMoneyAccounts: [
            {
              account: makeAccount({ openingBalanceConfirmed: false }),
              balancePaisa: 0,
            },
          ],
          archivedAccountsIncluded: false,
          unallocatedHistoricalBalancePaisa: 0,
          hasConfirmedAccounts: false,
          hasUnconfirmedAccounts: true,
          onPressSetup: jest.fn(),
          isLoading: false,
          hasError: false,
          language,
          labels: buildLabels(language),
        }),
      );

      expect(unconfiguredText).toContain(labels.setOpeningBalance);
      expect(unconfiguredText).not.toContain(formatPaisa(0, language));

      const confirmedZeroText = collectText(
        MoneyBalanceSection({
          combinedBalancePaisa: 0,
          activeMoneyAccounts: [
            {
              account: makeAccount({ openingBalanceConfirmed: true }),
              balancePaisa: 0,
            },
          ],
          archivedAccountsIncluded: false,
          unallocatedHistoricalBalancePaisa: 0,
          hasConfirmedAccounts: true,
          hasUnconfirmedAccounts: false,
          onPressSetup: jest.fn(),
          isLoading: false,
          hasError: false,
          language,
          labels: buildLabels(language),
        }),
      );

      expect(confirmedZeroText).toContain(formatPaisa(0, language));
      expect(confirmedZeroText).not.toContain(labels.setOpeningBalance);
    },
  );

  it('shows loading and unavailable states without balance data', () => {
    const labels = translations.en;
    const baseProps: Parameters<typeof MoneyBalanceSection>[0] = {
      combinedBalancePaisa: null,
      activeMoneyAccounts: [],
      archivedAccountsIncluded: false,
      unallocatedHistoricalBalancePaisa: 0,
      isLoading: true,
      hasError: false,
      language: 'en',
      labels: buildLabels('en'),
    };

    expect(collectText(MoneyBalanceSection(baseProps))).toContain(
      labels.moneyBalanceLoading,
    );
    expect(
      collectText(
        MoneyBalanceSection({
          ...baseProps,
          isLoading: false,
          hasError: true,
        }),
      ),
    ).toContain(labels.moneyBalanceUnavailable);
  });
});
