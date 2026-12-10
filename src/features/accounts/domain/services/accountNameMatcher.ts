import type { Account } from '../../../ledger/domain/entities/Account';

export type AccountMatch = {
  account: Account;
  score: number;
};

export function normalizeAccountName(name: string): string {
  return name
    .normalize('NFC')
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function levenshtein(a: string, b: string): number {
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

export function findAccountNameMatches(
  personName: string,
  accounts: Account[],
): {
  exact: Account | null;
  similar: AccountMatch[];
} {
  const normalized = normalizeAccountName(personName);
  if (!normalized) return { exact: null, similar: [] };

  const exact = accounts.find((account) =>
    [normalizeAccountName(account.name), normalizeAccountName(account.normalizedName)]
      .includes(normalized),
  ) ?? null;

  if (exact) return { exact, similar: [] };

  const similar = accounts
    .map((account): AccountMatch | null => {
      const candidate = normalizeAccountName(account.name);
      if (!candidate) return null;

      let score = 0;
      const candidateParts = candidate.split(' ');
      const comparisonNames = [candidate, ...candidateParts];
      if (
        comparisonNames.some(
          (name) => name.includes(normalized) || normalized.includes(name),
        )
      ) {
        score = 0.9;
      } else {
        score = comparisonNames.reduce((best, name) => {
          const distance = levenshtein(normalized, name);
          const longest = Math.max(normalized.length, name.length);
          const nameScore = longest === 0 ? 0 : 1 - distance / longest;
          return Math.max(best, nameScore);
        }, 0);
      }

      return score >= 0.72 ? { account, score } : null;
    })
    .filter((match): match is AccountMatch => match !== null)
    .sort((a, b) => b.score - a.score);

  return { exact: null, similar };
}
