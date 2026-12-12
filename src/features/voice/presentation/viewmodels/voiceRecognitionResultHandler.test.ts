import { createVoiceRecognitionResultHandler } from './voiceRecognitionResultHandler';

describe('createVoiceRecognitionResultHandler', () => {
    it('updates the transcript for interim results without parsing them', () => {
        const onTranscript = jest.fn();
        const parseLedgerUtterance = jest.fn();
        const handleResult = createVoiceRecognitionResultHandler({
            onTranscript,
            onFinalResult: (result) =>
                parseLedgerUtterance(result.transcript),
        });

        handleResult({
            transcript: 'मैले रामलाई',
            confidence: null,
            isFinal: false,
        });

        expect(onTranscript).toHaveBeenCalledWith('मैले रामलाई');
        expect(parseLedgerUtterance).not.toHaveBeenCalled();
    });

    it('processes the final result once even when both callback and promise return it', () => {
        const parseLedgerUtterance = jest.fn();
        const finalResult = {
            transcript: 'मैले रामलाई दुई हजार रुपैयाँ सापटी दिएँ।',
            confidence: 0.9,
            isFinal: true,
        };
        const handleResult = createVoiceRecognitionResultHandler({
            onTranscript: jest.fn(),
            onFinalResult: (result) =>
                parseLedgerUtterance(result.transcript),
        });

        handleResult(finalResult);
        handleResult(finalResult);

        expect(parseLedgerUtterance).toHaveBeenCalledTimes(1);
        expect(parseLedgerUtterance).toHaveBeenCalledWith(
            finalResult.transcript,
        );
    });

    it('does not parse an empty final transcript', () => {
        const parseLedgerUtterance = jest.fn();
        const handleResult = createVoiceRecognitionResultHandler({
            onTranscript: jest.fn(),
            onFinalResult: (result) =>
                parseLedgerUtterance(result.transcript),
        });

        handleResult({
            transcript: '',
            confidence: null,
            isFinal: true,
        });

        expect(parseLedgerUtterance).not.toHaveBeenCalled();
    });

    it('ignores callbacks from a previous recognition session', () => {
        const onTranscript = jest.fn();
        const onFinalResult = jest.fn();
        const handleResult = createVoiceRecognitionResultHandler({
            onTranscript,
            onFinalResult,
            isCurrentSession: () => false,
        });

        handleResult({
            transcript: 'stale result',
            confidence: 1,
            isFinal: true,
        });

        expect(onTranscript).not.toHaveBeenCalled();
        expect(onFinalResult).not.toHaveBeenCalled();
    });

    it('keeps transcripts scoped to their recognition session', () => {
        const firstSessionTranscript = jest.fn();
        const secondSessionTranscript = jest.fn();
        const firstSession = createVoiceRecognitionResultHandler({
            onTranscript: firstSessionTranscript,
            onFinalResult: jest.fn(),
        });
        const secondSession = createVoiceRecognitionResultHandler({
            onTranscript: secondSessionTranscript,
            onFinalResult: jest.fn(),
        });

        firstSession({
            transcript: 'Ram lent',
            confidence: null,
            isFinal: false,
        });
        secondSession({
            transcript: 'yes',
            confidence: null,
            isFinal: false,
        });

        expect(firstSessionTranscript).toHaveBeenCalledTimes(1);
        expect(firstSessionTranscript).toHaveBeenCalledWith('Ram lent');
        expect(secondSessionTranscript).toHaveBeenCalledTimes(1);
        expect(secondSessionTranscript).toHaveBeenCalledWith('yes');
    });
});
