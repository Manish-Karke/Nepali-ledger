export type ConfirmationIntent = 'positive' | 'negative' | 'unclear';

const POSITIVE_RESPONSES = new Set(['हो', 'हुन्छ', 'ठीक छ', 'yes', 'confirm', 'correct']);
const NEGATIVE_RESPONSES = new Set([
    'होइन',
    'हुँदैन',
    'रद्द गर',
    'no',
    'cancel',
    'reject',
]);

export function normalizeConfirmationTranscript(transcript: string): string {
    return transcript
        .normalize('NFKC')
        .toLocaleLowerCase()
        .replace(/[.,!?;:।॥]/g, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

export async function confirmPersonName(
    transcript: string,
    confirmName: () => Promise<void>,
): Promise<ConfirmationIntent> {
    const intent = recognizeConfirmationIntent(transcript);
    if (intent === 'positive') {
        await confirmName();
    }
    return intent;
}

export type SpokenConfirmationHandler = {
    handle(
        transcript: string,
        confirmDraft: () => Promise<boolean>,
    ): Promise<ConfirmationIntent>;
    reset(): void;
};

export function createSpokenConfirmationHandler(): SpokenConfirmationHandler {
    let isSaving = false;
    let hasSaved = false;

    return {
        async handle(transcript, confirmDraft) {
            const intent = recognizeConfirmationIntent(transcript);
            if (intent !== 'positive' || isSaving || hasSaved) {
                return intent;
            }

            isSaving = true;
            try {
                hasSaved = await confirmDraft();
            } finally {
                isSaving = false;
            }
            return intent;
        },
        reset() {
            if (!isSaving) {
                hasSaved = false;
            }
        },
    };
}


function isExactOrRepeatedResponse(
    transcript: string,
    response: string,
): boolean {
    if (transcript === response) {
        return true;
    }

    const transcriptWords = transcript.split(' ');
    const responseWords = response.split(' ');

    if (transcriptWords.length % responseWords.length !== 0) {
        return false;
    }

    for (
        let index = 0;
        index < transcriptWords.length;
        index += responseWords.length
    ) {
        const chunk = transcriptWords
            .slice(index, index + responseWords.length)
            .join(' ');

        if (chunk !== response) {
            return false;
        }
    }

    return true;
}

export function recognizeConfirmationIntent(
    transcript: string,
): ConfirmationIntent {
    const normalized = normalizeConfirmationTranscript(transcript);

    if (!normalized) {
        return 'unclear';
    }

    const isPositive = [...POSITIVE_RESPONSES].some((response) =>
        isExactOrRepeatedResponse(normalized, response),
    );

    const isNegative = [...NEGATIVE_RESPONSES].some((response) =>
        isExactOrRepeatedResponse(normalized, response),
    );

    // Conflicting answers must never trigger a save or cancellation.
    if (isPositive === isNegative) {
        return 'unclear';
    }

    return isPositive ? 'positive' : 'negative';
}

