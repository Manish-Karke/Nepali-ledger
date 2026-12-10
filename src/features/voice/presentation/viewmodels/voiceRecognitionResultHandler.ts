import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';

type Handlers = {
    onTranscript: (transcript: string) => void;
    onFinalResult: (result: SpeechRecognitionResult) => void;
};

export function createVoiceRecognitionResultHandler({
    onTranscript,
    onFinalResult,
}: Handlers) {
    let hasProcessedFinalResult = false;

    return (result: SpeechRecognitionResult): void => {
        onTranscript(result.transcript);

        if (
            !result.isFinal ||
            !result.transcript.trim() ||
            hasProcessedFinalResult
        ) {
            return;
        }

        hasProcessedFinalResult = true;
        onFinalResult(result);
    };
}
