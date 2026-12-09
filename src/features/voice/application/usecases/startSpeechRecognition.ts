import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';
import type { SpeechRecognitionRepository } from '../../domain/repositories/SpeechRecognitionRepository';

export function startSpeechRecognition(
    repository: SpeechRecognitionRepository,
    language: string,
    onResult: (result: SpeechRecognitionResult) => void,
): Promise<SpeechRecognitionResult> {
    return repository.start(language, onResult);
}
