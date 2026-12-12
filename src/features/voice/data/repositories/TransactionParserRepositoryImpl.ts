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
};

const NUMBER_CONNECTORS = new Set(['and']);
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

const NUMERIC_TOKEN_PATTERN = /^-?\d+(?:\.\d+)?$/;
const MAX_SAFE_RUPEES = Number.MAX_SAFE_INTEGER / 100;

function normalizeText(value: string): string {
    return value
        .normalize('NFKC')
        .replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit)
        .replace(/,/g, '')
        .trim();
}

function tokenize(value: string): Token[] {
    return Array.from(
        normalizeText(value).matchAll(/-?\d+(?:\.\d+)?|[a-z]+(?:['-][a-z]+)*|[\u0900-\u097f]+/giu),
        (match) => ({
            value: match[0].toLocaleLowerCase(),
            raw: match[0],
        }),
    );
}

function isNumberToken(token: Token | undefined): boolean {
    return (
        token !== undefined &&
        (NUMERIC_TOKEN_PATTERN.test(token.value) ||
            (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token.value) &&
                !NUMBER_CONNECTORS.has(token.value)))
    );
}

function parseNumberTokens(tokens: Token[]): number | null {
    if (tokens.length === 0) {
        return null;
    }

    if (tokens.length === 1 && NUMERIC_TOKEN_PATTERN.test(tokens[0].value)) {
        const value = Number(tokens[0].value);
        return Number.isFinite(value) ? value : null;
    }

    let total = 0;
    let current = 0;
    let appendMode: 'hundred' | 'tens' | null = null;
    let lastMultiplier = Infinity;

    for (let index = 0; index < tokens.length; index += 1) {
        const token = tokens[index];

        if (NUMBER_CONNECTORS.has(token.value)) {
            if (
                index === 0 ||
                index === tokens.length - 1 ||
                !isNumberToken(tokens[index - 1]) ||
                !isNumberToken(tokens[index + 1])
            ) {
                return null;
            }
            continue;
        }

        if (NUMERIC_TOKEN_PATTERN.test(token.value)) {
            const nextValue = NUMBER_WORDS[tokens[index + 1]?.value ?? ''];
            if (
                !/^\d+$/.test(token.value) ||
                current !== 0 ||
                (total > 0 && (nextValue === undefined || nextValue < 1_000)) ||
                !Number.isSafeInteger(Number(token.value))
            ) {
                return null;
            }
            current = Number(token.value);
            appendMode = null;
            continue;
        }

        const value = NUMBER_WORDS[token.value];
        if (value === undefined) {
            return null;
        }

        if (value >= 1_000) {
            if (current <= 0 || value >= lastMultiplier) {
                return null;
            }
            total += current * value;
            if (!Number.isSafeInteger(total)) {
                return null;
            }
            current = 0;
            appendMode = null;
            lastMultiplier = value;
        } else if (value === 100) {
            if (current <= 0 || current >= 100) {
                return null;
            }
            current *= value;
            appendMode = 'hundred';
        } else if (value === 0) {
            if (current !== 0 || total !== 0) {
                return null;
            }
            appendMode = null;
        } else if (value >= 20) {
            if (current === 0) {
                current = value;
                appendMode = 'tens';
            } else if (appendMode === 'hundred') {
                current += value;
                appendMode = 'tens';
            } else {
                return null;
            }
        } else {
            if (current === 0) {
                current = value;
                appendMode = null;
            } else if (appendMode === 'hundred') {
                current += value;
                appendMode = null;
            } else if (appendMode === 'tens') {
                current += value;
                appendMode = null;
            } else {
                return null;
            }
        }

        if (!Number.isSafeInteger(current)) {
            return null;
        }
    }

    const result = total + current;
    return Number.isSafeInteger(result) ? result : null;
}

function getNumberGroups(tokens: Token[]): {
    start: number;
    end: number;
    amount: number | null;
}[] {
    const groups: { start: number; end: number; amount: number | null }[] = [];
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
                NUMBER_CONNECTORS.has(tokens[index].value) &&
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
    if (
        tokens.some(({ value }) =>
            ['minus', 'negative', 'ऋण', 'ऋणात्मक'].includes(value),
        )
    ) {
        return null;
    }

    const currencyIndexes = tokens
        .map((token, index) => (CURRENCY_WORDS.has(token.value) ? index : -1))
        .filter((index) => index >= 0);

    if (
        tokens.some(
            (token, index) =>
                NUMBER_CONNECTORS.has(token.value) &&
                (!isNumberToken(tokens[index - 1]) ||
                    !isNumberToken(tokens[index + 1])),
        )
    ) {
        return null;
    }

    const currencyAdjacentGroups = new Set<number>();
    currencyIndexes.forEach((currencyIndex) => {
        groups.forEach((group, groupIndex) => {
            if (
                group.end === currencyIndex - 1 ||
                group.start === currencyIndex + 1
            ) {
                currencyAdjacentGroups.add(groupIndex);
            }
        });
    });

    if (currencyIndexes.length > 0 && currencyAdjacentGroups.size === 0) {
        return null;
    }

    const candidateIndexes =
        currencyAdjacentGroups.size > 0
            ? [...currencyAdjacentGroups]
            : groups.map((_, index) => index);
    if (candidateIndexes.length !== 1) {
        return null;
    }

    const candidateIndex = candidateIndexes[0];
    const group = groups[candidateIndex];
    if (
        group.amount === null ||
        groups.some((candidate, index) => index !== candidateIndex && candidate.amount === null)
    ) {
        return null;
    }

    const numericTokens = tokens.slice(group.start, group.end + 1);
    if (
        numericTokens.some((token) => {
            const decimalPart = token.value.match(/\.(\d+)$/)?.[1];
            return decimalPart !== undefined && decimalPart.length > 2;
        }) ||
        !Number.isFinite(group.amount) ||
        group.amount <= 0 ||
        group.amount > MAX_SAFE_RUPEES
    ) {
        return null;
    }

    return group.amount;
}


function getNepaliPerson(
    tokens: Token[],
    suffixes: string[],
    excludedStems: Set<string>,
): string | null {
    for (let index = tokens.length - 1; index >= 0; index -= 1) {
        const token = tokens[index];

        if (
            SELF_WORDS.has(token.value) ||
            NEPALI_NAME_STOP_WORDS.has(token.value)
        ) {
            continue;
        }

        const suffix = suffixes.find((candidate) =>
            token.value.endsWith(candidate),
        );

        if (!suffix) {
            continue;
        }

        const stem = token.raw.slice(0, -suffix.length);
        const stemValue = token.value.slice(0, -suffix.length);

        if (
            !stemValue ||
            excludedStems.has(stemValue) ||
            SELF_WORDS.has(stemValue) ||
            NEPALI_NAME_STOP_WORDS.has(stemValue)
        ) {
            continue;
        }

        const nameParts: string[] = [stem];

        // Collect consecutive Nepali name tokens before the suffixed token.
        for (
            let previousIndex = index - 1;
            previousIndex >= 0;
            previousIndex -= 1
        ) {
            const previous = tokens[previousIndex];

            if (
                !/^[\u0900-\u097f]+$/u.test(previous.raw) ||
                NEPALI_NAME_BOUNDARY_WORDS.has(previous.value) ||
                excludedStems.has(previous.value)
            ) {
                break;
            }

            nameParts.unshift(previous.raw);
        }

        return nameParts.join(' ');
    }

    return null;
}



function isEnglishNameToken(token: Token | undefined): boolean {
    return (
        token !== undefined &&
        /^[a-z]+(?:['-][a-z]+)*$/i.test(token.raw) &&
        !ENGLISH_NAME_STOP_WORDS.has(token.value) &&
        !isNumberToken(token) &&
        !CURRENCY_WORDS.has(token.value)
    );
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

    const first = tokens[index + 1];

    if (
        !isEnglishNameToken(first) ||
        ignored.has(first.value)
    ) {
        return null;
    }

    const nameParts: string[] = [];

    for (let currentIndex = index + 1; currentIndex < tokens.length; currentIndex += 1) {
        const current = tokens[currentIndex];

        if (
            !isEnglishNameToken(current) ||
            ignored.has(current.value)
        ) {
            break;
        }

        nameParts.push(current.raw);
    }

    return nameParts.length > 0 ? nameParts.join(' ') : null;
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

    if (!isEnglishNameToken(previous)) {
        return null;
    }

    const nameParts: string[] = [];

    for (
        let currentIndex = index - 1;
        currentIndex >= 0;
        currentIndex -= 1
    ) {
        const current = tokens[currentIndex];

        if (!isEnglishNameToken(current)) {
            break;
        }

        nameParts.unshift(current.raw);
    }

    return nameParts.length > 0 ? nameParts.join(' ') : null;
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
    const hasFirstPersonObject = /(?:मलाई|हामीलाई|मेरो)/.test(normalizedText);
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
        /दिएँ|दिए|दियौँ|दियो|दिई|दिइन्|दिएका|दिएको|दिएकी|दिन्छु|दिन्छौँ/.test(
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
    parse(
        utterance: string,
        directionOverride?: TransactionType,
        personNameOverride?: string,
    ): TransactionParseResult {
        const normalizedText = normalizeText(utterance).toLocaleLowerCase();
        if (!normalizedText) {
            return { status: 'unrecognized', reason: 'EMPTY_UTTERANCE' };
        }

        const tokens = tokenize(utterance);
        const classification = directionOverride
            ? { type: directionOverride }
            : classifyTransaction(normalizedText, tokens);
        if (!classification) {
            return { status: 'unrecognized', reason: 'UNKNOWN_PATTERN' };
        }

        if ('directionUnclear' in classification) {
            return { status: 'clarification', fields: ['direction'] };
        }

        const personName =
            personNameOverride?.trim() ||
            extractPerson(tokens, classification.type);
        const amountRupees = parseAmount(tokens);
        const fields: TransactionParseClarification[] = [];

        if (!personName) {
            fields.push('person');
        }
        if (amountRupees === null) {
            fields.push('amount');
        }

        if (fields.length > 0) {
            return { status: 'clarification', fields };
        }

        if (!personName || amountRupees === null) {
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

const ENGLISH_NAME_STOP_WORDS = new Set([
    ...SELF_WORDS,
    'a',
    'an',
    'the',
    'some',
    'money',
    'rupee',
    'rupees',
    'npr',
    'rs',
    'to',
    'from',
    'lent',
    'loaned',
    'borrowed',
    'repaid',
    'repay',
    'returned',
    'return',
    'paid',
    'back',
    'give',
    'gave',
    'given',
    'take',
    'took',
    'taken',
    'yesterday',
    'today',
]);

const NEPALI_NAME_BOUNDARY_WORDS = new Set([
    ...NEPALI_NAME_STOP_WORDS,
    'सापटी',
    'रुपैयाँ',
    'रुपया',
    'रुपैँया',
    'दिएँ',
    'दिए',
    'दियौँ',
    'दियो',
    'दिई',
    'दिइन्',
    'दिएको',
    'दिएका',
    'दिएकी',
    'दिन्छु',
    'लिएँ',
    'लिए',
    'लियो',
    'लिएको',
    'लिएका',
    'लिएकी',
    'फिर्ता',
    'गर्‍यो',
    'गरेँ',
    'गर्नुभयो',
    'पैसा',
]);
