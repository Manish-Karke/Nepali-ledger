
import type { Account } from '../../../ledger/domain/entities/Account';

export type AccountMatch = {
    account: Account;
    score: number;
};

export type AccountNameMatches = {
  exact: Account | null;
  ambiguousExact: Account[];
  similar: AccountMatch[];
};

const SIMILARITY_THRESHOLD = 0.72;
const PARTIAL_NAME_SCORE = 0.85;

export function normalizeAccountName(name: string): string {
    return name
        .normalize('NFKC')
        .toLocaleLowerCase()
        .trim()
        .replace(/\s+/g, ' ');
}

/**
 * Levenshtein distance using Unicode code points.
 */
function levenshtein(a: string, b: string): number {
    const aChars = Array.from(a);
    const bChars = Array.from(b);

    if (!aChars.length) return bChars.length;
    if (!bChars.length) return aChars.length;

    let previous = Array.from(
        { length: bChars.length + 1 },
        (_, index) => index,
    );

    for (let i = 1; i <= aChars.length; i += 1) {
        const current = [i];

        for (let j = 1; j <= bChars.length; j += 1) {
            current[j] = Math.min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] + (aChars[i - 1] === bChars[j - 1] ? 0 : 1),
            );
        }

        previous = current;
    }

    return previous[bChars.length];
}

function calculateSimilarity(a: string, b: string): number {
    if (!a || !b) return 0;

    const longest = Math.max(Array.from(a).length, Array.from(b).length);

    if (longest === 0) return 0;

    const distance = levenshtein(a, b);

    return 1 - distance / longest;
}

/**
 * A partial name can identify a candidate, but never an exact match.
 *
 * Example:
 * "Ram" -> "Ram Bahadur" = candidate
 * "Ram Bahadur" -> "Ram Bahadur" = exact
 */
function calculatePartialNameScore(
    query: string,
    candidate: string,
): number {
    const queryTokens = query.split(' ');
    const candidateTokens = candidate.split(' ');

    const allQueryTokensExist = queryTokens.every((queryToken) =>
        candidateTokens.includes(queryToken),
    );

    if (allQueryTokensExist && queryTokens.length <= candidateTokens.length) {
        return PARTIAL_NAME_SCORE;
    }

    return 0;
}

function getAccountNames(account: Account): string[] {
    return [
        normalizeAccountName(account.name),
        normalizeAccountName(account.normalizedName),
    ].filter(Boolean);
}


function getAccountSimilarity(
    query: string,
    account: Account,
): number {
    const candidateNames = getAccountNames(account);

    return candidateNames.reduce((bestScore, candidate) => {
        const candidateTokens = candidate.split(' ');

        const comparisonNames = [
            candidate,
            ...candidateTokens,
        ];

        const score = comparisonNames.reduce((best, name) => {
            const fuzzyScore = calculateSimilarity(query, name);

            const partialScore = calculatePartialNameScore(
                query,
                name,
            );

            return Math.max(best, fuzzyScore, partialScore);
        }, 0);

        return Math.max(bestScore, score);
    }, 0);
}



export function findAccountNameMatches(
  personName: string,
  accounts: Account[],
): AccountNameMatches {
  const normalizedQuery = normalizeAccountName(personName);

  if (!normalizedQuery) {
    return {
      exact: null,
      ambiguousExact: [],
      similar: [],
    };
  }

  const exactMatches = accounts.filter((account) =>
    getAccountNames(account).includes(normalizedQuery),
  );

  if (exactMatches.length === 1) {
    return {
      exact: exactMatches[0],
      ambiguousExact: [],
      similar: [],
    };
  }

  if (exactMatches.length > 1) {
    return {
      exact: null,
      ambiguousExact: exactMatches,
      similar: [],
    };
  }

  const similar = accounts
    .map((account): AccountMatch | null => {
      const score = getAccountSimilarity(normalizedQuery, account);

      const queryLength = Array.from(normalizedQuery).length;
      const threshold =
        queryLength <= 4 ? 0.5 : SIMILARITY_THRESHOLD;

      if (score < threshold) {
        return null;
      }

      return { account, score };
    })
    .filter((match): match is AccountMatch => match !== null)
    .sort((a, b) => b.score - a.score);

  return {
    exact: null,
    ambiguousExact: [],
    similar,
  };
}

