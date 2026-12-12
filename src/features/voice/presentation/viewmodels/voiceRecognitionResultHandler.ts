import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';

type Handlers = {
    onTranscript: (transcript: string) => void;
    onFinalResult: (result: SpeechRecognitionResult) => void;
    isCurrentSession?: () => boolean;
};

export function createVoiceRecognitionResultHandler({
    onTranscript,
    onFinalResult,
    isCurrentSession,
}: Handlers) {
    let hasProcessedFinalResult = false;

    return (result: SpeechRecognitionResult): void => {
        if (isCurrentSession && !isCurrentSession()) {
            return;
        }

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
