import { parseAmountToPaisa } from '../../../ledger/domain/utils/parseAmountToPaisa';
import type { TransactionType } from '../../../ledger/domain/types/TransactionType';

import type { ParsedTransactionIntent } from '../../domain/entities/ParsedTransactionIntent';
import type { TransactionParserRepository } from '../../domain/repositories/TransactionParserRepository';
import type {
    TransactionParseClarification,
    TransactionParseResult,
} from '../../domain/types/TransactionParseResult';

type Token = {
    value: string;
    raw: string;
};

const DEVANAGARI_DIGITS: Record<string, string> = {
    '०': '0',
    '१': '1',
    '२': '2',
    '३': '3',
    '४': '4',
    '५': '5',
    '६': '6',
    '७': '7',
    '८': '8',
    '९': '9',
};

const NUMBER_WORDS: Record<string, number> = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
    शून्य: 0,
    सुन्य: 0,
    एक: 1,
    दुई: 2,
    तीन: 3,
    चार: 4,
    पाँच: 5,
    पाच: 5,
    छ: 6,
    सात: 7,
    आठ: 8,
    नौ: 9,
    दश: 10,
    दस: 10,
    एघार: 11,
    बाह्र: 12,
    तेह्र: 13,
    चौध: 14,
    पन्ध्र: 15,
    सोह्र: 16,
    सत्र: 17,
    अठार: 18,
    उन्नाइस: 19,
    बीस: 20,
    बिस: 20,
    एक्काइस: 21,
    बाइस: 22,
    तेइस: 23,
    चौबीस: 24,
    पच्चीस: 25,
    छब्बीस: 26,
    सत्ताइस: 27,
    अठ्ठाइस: 28,
    उनन्तिस: 29,
    उनन्तीस: 29,
    तीस: 30,
    एकतीस: 31,
    बत्तीस: 32,
    तेत्तीस: 33,
    चौतीस: 34,
    चौँतीस: 34,
    पैँतीस: 35,
    पैतीस: 35,
    छत्तीस: 36,
    सैंतीस: 37,
    सैँतीस: 37,
    अठतीस: 38,
    उनन्चालीस: 39,
    उनन्चालिस: 39,
    चालिस: 40,
    चालीस: 40,
    एकचालीस: 41,
    बयालीस: 42,
    त्रिचालीस: 43,
    चवालीस: 44,
    पैँतालीस: 45,
    पैतालीस: 45,
    छयालीस: 46,
    सतचालीस: 47,
    अठचालीस: 48,
    उनन्चास: 49,
    पचास: 50,
    एकाउन्न: 51,
    बाउन्न: 52,
    त्रिपन्न: 53,
    चौवन्न: 54,
    पचपन्न: 55,
    छपन्न: 56,
    सन्ताउन्न: 57,
    अन्ठाउन्न: 58,
    उनन्साठी: 59,
    साठी: 60,
    एकसट्ठी: 61,
    बासट्ठी: 62,
    त्रिसट्ठी: 63,
    चौंसट्ठी: 64,
    पैँसट्ठी: 65,
    छयसट्ठी: 66,
    सतसट्ठी: 67,
    अठसट्ठी: 68,
    उनन्सत्तरी: 69,
    सत्तरी: 70,
    एकहत्तर: 71,
    बहत्तर: 72,
    त्रिहत्तर: 73,
    चौहत्तर: 74,
    पचहत्तर: 75,
    छयहत्तर: 76,
    सतहत्तर: 77,
    अठहत्तर: 78,
    उनासी: 79,
    असी: 80,
    एकासी: 81,
    बयासी: 82,
    त्रियासी: 83,
    चौरासी: 84,
    पचासी: 85,
    छयासी: 86,
    सतासी: 87,
    अठासी: 88,
    उनान्नब्बे: 89,
    नब्बे: 90,
    एकान्नब्बे: 91,
    बयान्नब्बे: 92,
    त्रियान्नब्बे: 93,
    चौरान्नब्बे: 94,
    पन्चान्नब्बे: 95,
    छयान्नब्बे: 96,
    सन्तान्नब्बे: 97,
    अन्ठान्नब्बे: 98,
    उनान्सय: 99,
    सय: 100,
    hundred: 100,
    हजार: 1_000,
    thousand: 1_000,
    लाख: 100_000,
    lakh: 100_000,
    lakhs: 100_000,
    र: 0,
    and: 0,
};

const CURRENCY_WORDS = new Set([
    'रुपैयाँ',
    'रुपया',
    'रुपैँया',
    'रु',
    'rupee',
    'rupees',
    'npr',
    'rs',
]);

const SELF_WORDS = new Set([
    'i',
    'me',
    'my',
    'we',
    'us',
    'मैले',
    'मलाई',
    'मेरो',
    'हामीले',
    'हामीलाई',
]);

const NEPALI_NAME_STOP_WORDS = new Set([
    'मैले',
    'हामीले',
    'तिमीले',
    'तपाईंले',
    'म',
    'हामी',
    'मेरो',
]);

function normalizeText(value: string): string {
    return value
        .normalize('NFKC')
        .replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit)
        .replace(/,/g, '')
        .trim();
}

function tokenize(value: string): Token[] {
    return Array.from(
        normalizeText(value).matchAll(/[a-z]+(?:['-][a-z]+)*|\d+(?:\.\d+)?|[\u0900-\u097f]+/giu),
        (match) => ({
            value: match[0].toLocaleLowerCase(),
            raw: match[0],
        }),
    );
}

function isNumberToken(token: Token | undefined): boolean {
    return (
        token !== undefined &&
        (/^\d+(?:\.\d+)?$/.test(token.value) ||
            Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token.value))
    );
}

function parseNumberTokens(tokens: Token[]): number | null {
    if (tokens.length === 0) {
        return null;
    }

    if (tokens.length === 1 && /^\d+(?:\.\d+)?$/.test(tokens[0].value)) {
        const value = Number(tokens[0].value);
        return Number.isFinite(value) ? value : null;
    }

    let total = 0;
    let current = 0;

    for (const token of tokens) {
        if (token.value === 'and' || token.value === 'र') {
            continue;
        }

        if (/^\d+(?:\.\d+)?$/.test(token.value)) {
            if (tokens.length !== 1) {
                return null;
            }
            return Number(token.value);
        }

        const value = NUMBER_WORDS[token.value];
        if (value === undefined) {
            return null;
        }

        if (value === 0 && (token.value === 'and' || token.value === 'र')) {
            continue;
        }

        if (value >= 1_000) {
            total += (current || 1) * value;
            current = 0;
        } else if (value === 100) {
            current = (current || 1) * value;
        } else if (value >= 20) {
            current += value;
        } else {
            current += value;
        }
    }

    const result = total + current;
    return Number.isFinite(result) ? result : null;
}

function getNumberGroups(tokens: Token[]): {
    start: number;
    end: number;
    amount: number;
}[] {
    const groups: { start: number; end: number; amount: number }[] = [];
    let index = 0;

    while (index < tokens.length) {
        if (!isNumberToken(tokens[index])) {
            index += 1;
            continue;
        }

        const start = index;
        const group: Token[] = [tokens[index]];
        index += 1;

        while (index < tokens.length) {
            if (isNumberToken(tokens[index])) {
                group.push(tokens[index]);
                index += 1;
                continue;
            }

            if (
                (tokens[index].value === 'and' || tokens[index].value === 'र') &&
                isNumberToken(tokens[index + 1])
            ) {
                group.push(tokens[index], tokens[index + 1]);
                index += 2;
                continue;
            }

            break;
        }

        const amount = parseNumberTokens(group);
        if (amount !== null) {
            groups.push({ start, end: index - 1, amount });
        }
    }

    return groups;
}

function parseAmount(tokens: Token[]): number | null {
    const groups = getNumberGroups(tokens);
    const currencyIndexes = tokens
        .map((token, index) => (CURRENCY_WORDS.has(token.value) ? index : -1))
        .filter((index) => index >= 0);

    const adjacentAmounts = currencyIndexes.flatMap((currencyIndex) =>
        groups
            .filter(
                (group) =>
                    group.end === currencyIndex - 1 ||
                    group.start === currencyIndex + 1,
            )
            .map((group) => group.amount),
    );

    const candidates =
        adjacentAmounts.length > 0
            ? adjacentAmounts
            : groups.map((group) => group.amount);
    const uniqueCandidates = [...new Set(candidates)];

    return uniqueCandidates.length === 1 ? uniqueCandidates[0] : null;
}

function getNepaliPerson(
    tokens: Token[],
    suffixes: string[],
    excludedStems: Set<string>,
): string | null {
    // Prefer the grammatical marker that identifies the other participant.
    // Ignore first-person forms such as मैले/मलाई before stripping suffixes.
    for (let index = tokens.length - 1; index >= 0; index -= 1) {
        const token = tokens[index];

        if (SELF_WORDS.has(token.value) || NEPALI_NAME_STOP_WORDS.has(token.value)) {
            continue;
        }

        const suffix = suffixes.find((candidate) => token.value.endsWith(candidate));
        if (!suffix) {
            continue;
        }

        const stem = token.raw.slice(0, token.raw.length - suffix.length);
        const stemValue = token.value.slice(0, token.value.length - suffix.length);

        if (
            stemValue &&
            !excludedStems.has(stemValue) &&
            !SELF_WORDS.has(stemValue) &&
            !NEPALI_NAME_STOP_WORDS.has(stemValue)
        ) {
            return stem;
        }
    }

    return null;
}

function getEnglishNameAfter(
    tokens: Token[],
    word: string,
    ignored: Set<string> = SELF_WORDS,
): string | null {
    const index = tokens.findIndex((token) => token.value === word);
    if (index < 0 || !tokens[index + 1]) {
        return null;
    }

    const next = tokens[index + 1];
    if (
        isNumberToken(next) ||
        CURRENCY_WORDS.has(next.value) ||
        ignored.has(next.value)
    ) {
        return null;
    }

    return /^[a-z]/i.test(next.raw) ? next.raw : null;
}

function getEnglishNameBefore(
    tokens: Token[],
    words: Set<string>,
): string | null {
    const index = tokens.findIndex((token) => words.has(token.value));
    if (index <= 0) {
        return null;
    }

    const previous = tokens[index - 1];
    if (
        !/^[a-z]/i.test(previous.raw) ||
        SELF_WORDS.has(previous.value) ||
        isNumberToken(previous)
    ) {
        return null;
    }

    return previous.raw;
}

function getEnglishPerson(
    tokens: Token[],
    type: TransactionType,
): string | null {
    if (type === 'LENT') {
        return (
            getEnglishNameAfter(tokens, 'lent') ??
            getEnglishNameAfter(tokens, 'loaned') ??
            getEnglishNameAfter(tokens, 'to')
        );
    }

    if (type === 'BORROWED') {
        return getEnglishNameAfter(tokens, 'from');
    }

    if (type === 'REPAYMENT_MADE') {
        return (
            getEnglishNameAfter(tokens, 'to') ??
            getEnglishNameAfter(tokens, 'paid')
        );
    }

    return (
        getEnglishNameBefore(tokens, new Set(['repaid', 'returned', 'paid'])) ??
        getEnglishNameAfter(tokens, 'from')
    );
}

function classifyTransaction(
    normalizedText: string,
    tokens: Token[],
): { type: TransactionType } | { directionUnclear: true } | null {
    const hasFirstPersonSubject = /(?:मैले|हामीले)/.test(normalizedText);
    const hasFirstPersonObject = /(?:मलाई|हामीलाई)/.test(normalizedText);
    const hasOtherPersonObject = /(?:लाई|लाइ)/.test(normalizedText);
    const hasOtherPersonSubject = tokens.some(
        ({ value }) =>
            value.endsWith('ले') &&
            !SELF_WORDS.has(value) &&
            !NEPALI_NAME_STOP_WORDS.has(value),
    );

    const hasRepaymentVerb =
        /\b(?:repaid|repay(?:s|ing|ment)?|return(?:s|ed|ing)?|paid\s+back)\b/i.test(
            normalizedText,
        ) || /फिर्ता|फर्का|चुक्ता|भुक्तान/.test(normalizedText);

    // Repayment must be classified before ordinary give/take verbs.
    if (hasRepaymentVerb) {
        const received =
            (hasOtherPersonSubject && hasFirstPersonObject) ||
            /(?:बाट).*(?:पाएँ|पाएको|पायौँ|पायो)/.test(normalizedText) ||
            /\b(?:to me|me back|my account)\b/i.test(normalizedText);

        const made =
            (hasFirstPersonSubject && hasOtherPersonObject) ||
            /\bi\b.*\b(?:repaid|repay|returned|paid\s+back)\b/i.test(
                normalizedText,
            );

        if (received === made) {
            return { directionUnclear: true };
        }

        return {
            type: received ? 'REPAYMENT_RECEIVED' : 'REPAYMENT_MADE',
        };
    }

    const hasGiveVerb =
        /दिएँ|दिए|दियौँ|दियो|दिएका|दिएको|दिएकी|दिन्छु|दिन्छौँ/.test(
            normalizedText,
        ) || /\b(?:lend|lends|lent|loaned|give|gave|given)\b/i.test(normalizedText);

    const hasTakeVerb =
        /लिएँ|लिए|लियौँ|लियो|लिएका|लिएको|लिएकी|लिन्छु|लिन्छौँ/.test(
            normalizedText,
        ) || /\b(?:borrow|borrows|borrowed|borrowing|take|took|taken)\b/i.test(
            normalizedText,
        );

    // मैले रामलाई ... दिएँ / रामलाई मैले ... दिएको छु => I lent money.
    const isLent =
        /\b(?:lend|lends|lent|loaned)\b/i.test(normalizedText) ||
        // The speaker is often omitted: "हरिलाई ५००० दिएको छु".
        // Do not classify "रामले मलाई ... दियो" as LENT.
        (hasGiveVerb && hasOtherPersonObject && !hasOtherPersonSubject);

    // मैले रामबाट/रामसँग ... लिएँ => I borrowed.
    // रामले मलाई ... दियो => the other person gave money to me, so I borrowed.
    const isBorrowed =
        /\b(?:borrow|borrows|borrowed|borrowing)\b/i.test(normalizedText) ||
        (hasTakeVerb && hasFirstPersonSubject && /(?:बाट|सँग|संग)/.test(normalizedText)) ||
        (hasGiveVerb && hasOtherPersonSubject && hasFirstPersonObject);

    if (isLent && isBorrowed) {
        return { directionUnclear: true };
    }

    if (!isLent && !isBorrowed) {
        // Keep existing English transaction classification support.
        if (/\b(?:loaned|lent)\b/i.test(normalizedText)) {
            return { type: 'LENT' };
        }
        if (/\b(?:borrowed|borrowing)\b/i.test(normalizedText)) {
            return { type: 'BORROWED' };
        }
        return null;
    }

    return { type: isLent ? 'LENT' : 'BORROWED' };
}

function extractPerson(
    tokens: Token[],
    type: TransactionType,
): string | null {
    const excludedStems = new Set(['म', 'मै', 'हामी', 'हाम']);

    const nepaliSuffixes =
        type === 'BORROWED'
            ? ['बाट', 'सँग', 'संग', 'ले']
            : type === 'REPAYMENT_RECEIVED'
              ? ['ले', 'बाट']
              : ['लाई', 'लाइ'];

    const nepaliPerson = getNepaliPerson(tokens, nepaliSuffixes, excludedStems);
    if (nepaliPerson) {
        return nepaliPerson;
    }

    return getEnglishPerson(tokens, type);
}

export class TransactionParserRepositoryImpl
    implements TransactionParserRepository
{
    parse(utterance: string): TransactionParseResult {
        const normalizedText = normalizeText(utterance).toLocaleLowerCase();
        if (!normalizedText) {
            return { status: 'unrecognized', reason: 'EMPTY_UTTERANCE' };
        }

        const tokens = tokenize(utterance);
        const classification = classifyTransaction(normalizedText, tokens);
        if (!classification) {
            return { status: 'unrecognized', reason: 'UNKNOWN_PATTERN' };
        }

        if ('directionUnclear' in classification) {
            return { status: 'clarification', fields: ['direction'] };
        }

        const personName = extractPerson(tokens, classification.type);
        const amountRupees = parseAmount(tokens);
        const amountResult =
            amountRupees === null
                ? null
                : parseAmountToPaisa(String(amountRupees));
        const fields: TransactionParseClarification[] = [];

        if (!personName) {
            fields.push('person');
        }
        if (!amountResult?.success) {
            fields.push('amount');
        }

        if (fields.length > 0) {
            return { status: 'clarification', fields };
        }

        if (!personName || !amountResult?.success || amountRupees === null) {
            return { status: 'clarification', fields };
        }

        const intent: ParsedTransactionIntent = {
            personName,
            type: classification.type,
            amountRupees: String(amountRupees),
            note: null,
        };

        return { status: 'success', intent };
    }
}
