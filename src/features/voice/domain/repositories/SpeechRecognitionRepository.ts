import type { SpeechRecognitionResult } from '../entities/SpeechRecognitionResult';

export interface SpeechRecognitionRepository {
    start(
        language: string,
        onResult: (result: SpeechRecognitionResult) => void,
    ): Promise<SpeechRecognitionResult>;
    stop(): void;
    abort(): void;
}
