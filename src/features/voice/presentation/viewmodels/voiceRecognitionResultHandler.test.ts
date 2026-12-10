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
});
