import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import type { MoneyAccount } from '../../domain/entities/MoneyAccount';
import { parseOpeningBalanceToPaisa } from '../../domain/utils/parseOpeningBalanceToPaisa';

export type BankAccountDraft = {
  key: string;
  name: string;
  balanceText: string;
};

export type MoneySetupErrorCode =
  | 'LOAD_FAILED'
  | 'INVALID_CASH_BALANCE'
  | 'INVALID_BANK_NAME'
  | 'INVALID_BANK_BALANCE'
  | 'AT_LEAST_ONE_NEW_BANK_REQUIRED'
  | 'OPENING_BALANCE_ALREADY_CONFIRMED'
  | 'SAVE_FAILED';

export function useMoneySetupViewModel() {
  const { getMoneyAccounts, initializeMoneyAccounts } = useAppDependencies();

  const [existingAccounts, setExistingAccounts] = useState<MoneyAccount[]>([]);
  const [cashBalanceText, setCashBalanceText] = useState('');
  const [bankDrafts, setBankDrafts] = useState<BankAccountDraft[]>([
    { key: 'bank-draft-1', name: '', balanceText: '' },
  ]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<MoneySetupErrorCode | null>(null);

  const nextBankKeyRef = useRef(2);
  const savingRef = useRef(false);

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    setErrorCode(null);

    try {
      const accounts = await getMoneyAccounts();
      setExistingAccounts(accounts);
    } catch (cause) {
      console.error('Loading money accounts for setup failed:', cause);
      setErrorCode('LOAD_FAILED');
    } finally {
      setIsLoading(false);
    }
  }, [getMoneyAccounts]);

  useFocusEffect(
    useCallback(() => {
      void loadAccounts();
    }, [loadAccounts]),
  );

  const defaultCashAccount = useMemo(
    () =>
      existingAccounts.find(
        (account) => account.accountType === 'CASH' && account.isDefault,
      ) ??
      existingAccounts.find((account) => account.accountType === 'CASH') ??
      null,
    [existingAccounts],
  );

  const existingBankAccounts = useMemo(
    () =>
      existingAccounts.filter((account) => account.accountType === 'BANK'),
    [existingAccounts],
  );

  const isCashAlreadyConfirmed =
    defaultCashAccount?.openingBalanceConfirmed === true;

  const parsedCashBalancePaisa = useMemo(() => {
    if (isCashAlreadyConfirmed && defaultCashAccount) {
      return defaultCashAccount.openingBalancePaisa;
    }
    const parsed = parseOpeningBalanceToPaisa(cashBalanceText);
    return parsed.success ? parsed.amountPaisa : null;
  }, [cashBalanceText, defaultCashAccount, isCashAlreadyConfirmed]);

  const parsedBankDrafts = useMemo(
    () =>
      bankDrafts.map((draft) => {
        const parsed = parseOpeningBalanceToPaisa(draft.balanceText);
        return {
          key: draft.key,
          name: draft.name.trim(),
          balancePaisa: parsed.success ? parsed.amountPaisa : null,
        };
      }),
    [bankDrafts],
  );

  const combinedOpeningBalancePaisa = useMemo(() => {
    let total = 0;

    if (isCashAlreadyConfirmed) {
      for (const account of existingAccounts) {
        if (account.openingBalanceConfirmed) {
          total += account.openingBalancePaisa;
        }
      }
    } else if (parsedCashBalancePaisa !== null) {
      total += parsedCashBalancePaisa;
    }

    for (const draft of parsedBankDrafts) {
      if (draft.balancePaisa !== null) {
        total += draft.balancePaisa;
      }
    }

    return Number.isSafeInteger(total) ? total : null;
  }, [
    existingAccounts,
    isCashAlreadyConfirmed,
    parsedBankDrafts,
    parsedCashBalancePaisa,
  ]);

  const addBankDraft = useCallback(() => {
    const key = `bank-draft-${nextBankKeyRef.current++}`;
    setBankDrafts((current) => [
      ...current,
      { key, name: '', balanceText: '' },
    ]);
    setErrorCode(null);
  }, []);

  const removeBankDraft = useCallback((key: string) => {
    setBankDrafts((current) => current.filter((draft) => draft.key !== key));
    setErrorCode(null);
  }, []);

  const updateBankDraftName = useCallback((key: string, name: string) => {
    setBankDrafts((current) =>
      current.map((draft) => (draft.key === key ? { ...draft, name } : draft)),
    );
    setErrorCode(null);
  }, []);

  const updateBankDraftBalance = useCallback(
    (key: string, balanceText: string) => {
      setBankDrafts((current) =>
        current.map((draft) =>
          draft.key === key ? { ...draft, balanceText } : draft,
        ),
      );
      setErrorCode(null);
    },
    [],
  );

  const updateCashBalanceText = useCallback((value: string) => {
    setCashBalanceText(value);
    setErrorCode(null);
  }, []);

  const submit = useCallback(async (): Promise<boolean> => {
    if (savingRef.current || isLoading) {
      return false;
    }

    let cashOpeningBalancePaisa: number | undefined;
    if (!isCashAlreadyConfirmed) {
      const cashResult = parseOpeningBalanceToPaisa(cashBalanceText);
      if (!cashResult.success) {
        setErrorCode('INVALID_CASH_BALANCE');
        return false;
      }
      cashOpeningBalancePaisa = cashResult.amountPaisa;
    }

    if (isCashAlreadyConfirmed && bankDrafts.length === 0) {
      setErrorCode('AT_LEAST_ONE_NEW_BANK_REQUIRED');
      return false;
    }

    const validatedBanks: Array<{ name: string; openingBalancePaisa: number }> =
      [];

    for (const draft of bankDrafts) {
      const normalizedName = draft.name
        .trim()
        .normalize('NFC')
        .replace(/\s+/g, ' ');
      if (!normalizedName) {
        setErrorCode('INVALID_BANK_NAME');
        return false;
      }

      const balanceResult = parseOpeningBalanceToPaisa(draft.balanceText);
      if (!balanceResult.success) {
        setErrorCode('INVALID_BANK_BALANCE');
        return false;
      }

      validatedBanks.push({
        name: normalizedName,
        openingBalancePaisa: balanceResult.amountPaisa,
      });
    }

    savingRef.current = true;
    setIsSaving(true);
    setErrorCode(null);

    try {
      const result = await initializeMoneyAccounts({
        cashOpeningBalancePaisa,
        bankAccounts: validatedBanks,
      });

      if (!result.success) {
        if (result.error === 'OPENING_BALANCE_ALREADY_CONFIRMED') {
          setErrorCode('OPENING_BALANCE_ALREADY_CONFIRMED');
        } else if (result.error === 'INVALID_NAME') {
          setErrorCode('INVALID_BANK_NAME');
        } else if (result.error === 'INVALID_OPENING_BALANCE') {
          setErrorCode(
            result.bankIndex !== undefined
              ? 'INVALID_BANK_BALANCE'
              : 'INVALID_CASH_BALANCE',
          );
        } else {
          setErrorCode('SAVE_FAILED');
        }
        return false;
      }

      return true;
    } catch (cause) {
      console.error('Saving money setup failed:', cause);
      setErrorCode('SAVE_FAILED');
      return false;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }, [
    bankDrafts,
    cashBalanceText,
    initializeMoneyAccounts,
    isCashAlreadyConfirmed,
    isLoading,
  ]);

  return {
    defaultCashAccount,
    existingBankAccounts,
    isCashAlreadyConfirmed,
    cashBalanceText,
    bankDrafts,
    parsedCashBalancePaisa,
    parsedBankDrafts,
    combinedOpeningBalancePaisa,
    isLoading,
    isSaving,
    errorCode,
    loadAccounts,
    updateCashBalanceText,
    addBankDraft,
    removeBankDraft,
    updateBankDraftName,
    updateBankDraftBalance,
    submit,
  };
}
