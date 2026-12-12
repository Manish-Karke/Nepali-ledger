import { speakBeforeListening } from './speakVoicePrompt';

describe('speakBeforeListening', () => {
    it('starts recognition only after speech output completes', async () => {
        const order: string[] = [];
        let finishSpeech: (() => void) | undefined;
        const speak = jest.fn(
            () =>
                new Promise<void>((resolve) => {
                    finishSpeech = () => {
                        order.push('speech-finished');
                        resolve();
                    };
                }),
        );
        const listen = jest.fn(async () => {
            order.push('listening-started');
            return 'heard';
        });

        const result = speakBeforeListening(speak, listen);
        await Promise.resolve();
        expect(listen).not.toHaveBeenCalled();

        finishSpeech?.();
        await expect(result).resolves.toBe('heard');
        expect(order).toEqual(['speech-finished', 'listening-started']);
    });

    it('does not start recognition when text-to-speech fails', async () => {
        const listen = jest.fn();
        await expect(
            speakBeforeListening(
                async () => {
                    throw new Error('TTS_UNAVAILABLE');
                },
                listen,
            ),
        ).rejects.toThrow('TTS_UNAVAILABLE');
        expect(listen).not.toHaveBeenCalled();
    });
});
