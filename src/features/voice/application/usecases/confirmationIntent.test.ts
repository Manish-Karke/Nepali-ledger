import {
    confirmPersonName,
    createSpokenConfirmationHandler,
    recognizeConfirmationIntent,
} from './confirmationIntent';

describe('recognizeConfirmationIntent', () => {
    it.each([
        'हो हो',
        'हुन्छ हुन्छ',
        'ठीक छ ठीक छ',
        'yes yes',
        'confirm confirm',
    ])('recognizes repeated positive response: %s', (transcript) => {
        expect(recognizeConfirmationIntent(transcript)).toBe('positive');
    });

    it.each([
        'होइन होइन',
        'हुँदैन हुँदैन',
        'रद्द गर रद्द गर',
        'no no',
        'cancel cancel',
    ])('recognizes repeated negative response: %s', (transcript) => {
        expect(recognizeConfirmationIntent(transcript)).toBe('negative');
    });

    it.each([
        'होइन हो',
        'yes no',
        'no yes',
        'हो हुन्छ होइन',
    ])('rejects conflicting response: %s', (transcript) => {
        expect(recognizeConfirmationIntent(transcript)).toBe('unclear');
    });
    it('allows retry when saving returns false', async () => {
        const confirmDraft = jest
            .fn<Promise<boolean>, []>()
            .mockResolvedValueOnce(false)
            .mockResolvedValueOnce(true);

        const handler = createSpokenConfirmationHandler();

        await handler.handle('yes', confirmDraft);
        await handler.handle('yes', confirmDraft);

        expect(confirmDraft).toHaveBeenCalledTimes(2);
    });

    describe('confirmPersonName', () => {
        it('creates a person only after a positive response', async () => {
            const confirmName = jest.fn(async () => undefined);

            await expect(confirmPersonName('no', confirmName)).resolves.toBe(
                'negative',
            );
            await expect(confirmPersonName('not sure', confirmName)).resolves.toBe(
                'unclear',
            );
            expect(confirmName).not.toHaveBeenCalled();

            await expect(confirmPersonName('हो', confirmName)).resolves.toBe(
                'positive',
            );
            expect(confirmName).toHaveBeenCalledTimes(1);
        });
    });

    it('does not save before a positive response and saves only once after it', async () => {
        const confirmDraft = jest.fn(async () => true);
        const handle = createSpokenConfirmationHandler();

        expect(confirmDraft).not.toHaveBeenCalled();
        await expect(handle.handle('होइन', confirmDraft)).resolves.toBe('negative');
        await expect(handle.handle('no', confirmDraft)).resolves.toBe('negative');
        await expect(handle.handle('maybe', confirmDraft)).resolves.toBe('unclear');
        expect(confirmDraft).not.toHaveBeenCalled();

        await expect(handle.handle('yes', confirmDraft)).resolves.toBe('positive');
        await expect(handle.handle('हो', confirmDraft)).resolves.toBe('positive');
        expect(confirmDraft).toHaveBeenCalledTimes(1);
    });

    it('does not save twice during concurrent positive results', async () => {
        let finishConfirmation: ((saved: boolean) => void) | undefined;
        const confirmDraft = jest.fn(
            () =>
                new Promise<boolean>((resolve) => {
                    finishConfirmation = resolve;
                }),
        );
        const handle = createSpokenConfirmationHandler();
        const first = handle.handle('yes', confirmDraft);
        const duplicate = handle.handle('confirm', confirmDraft);

        expect(confirmDraft).toHaveBeenCalledTimes(1);
        finishConfirmation?.(false);
        await Promise.all([first, duplicate]);
        expect(confirmDraft).toHaveBeenCalledTimes(1);
    });

    it('can be reset for a new voice transaction after a successful save', async () => {
        const confirmDraft = jest.fn(async () => true);
        const handler = createSpokenConfirmationHandler();

        await handler.handle('yes', confirmDraft);
        handler.reset();
        await handler.handle('yes', confirmDraft);

        expect(confirmDraft).toHaveBeenCalledTimes(2);
    });
});
