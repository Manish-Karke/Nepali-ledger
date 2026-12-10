export type ParseOpeningBalanceResult =
  | { success: true; amountPaisa: number }
  | {
      success: false;
      error: 'EMPTY' | 'INVALID_FORMAT' | 'INVALID_AMOUNT';
    };

export function parseOpeningBalanceToPaisa(
  value: string,
): ParseOpeningBalanceResult {
  const normalized = value.trim().replace(/,/g, '');

  if (!normalized) {
    return { success: false, error: 'EMPTY' };
  }

  // Accept 0, 0.00, 500, 500.5, 500.50, but not negative or > 2 decimals.
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { success: false, error: 'INVALID_FORMAT' };
  }

  const rupees = Number(normalized);
  const amountPaisa = Math.round(rupees * 100);

  if (
    !Number.isFinite(rupees) ||
    rupees < 0 ||
    !Number.isSafeInteger(amountPaisa)
  ) {
    return { success: false, error: 'INVALID_AMOUNT' };
  }

  return {
    success: true,
    amountPaisa,
  };
}
