export function formatPaisa(
  amountPaisa: number,
  language: 'ne' | 'en',
): string {
  const amount = amountPaisa / 100;

  const formatted = new Intl.NumberFormat(
    language === 'ne' ? 'ne-NP' : 'en-NP',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  ).format(amount);

  return `रु ${formatted}`;
}