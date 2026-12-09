import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';
import type { SpeechRecognitionRepository } from '../../domain/repositories/SpeechRecognitionRepository';
import type { SpeechRecognitionDataSource } from '../datasources/ExpoSpeechRecognitionDataSource';

export class SpeechRecognitionRepositoryImpl
    implements SpeechRecognitionRepository
{
    constructor(
        private readonly dataSource: SpeechRecognitionDataSource,
    ) {}

    start(
        language: string,
        onResult: (result: SpeechRecognitionResult) => void,
    ): Promise<SpeechRecognitionResult> {
        return this.dataSource.start(language, onResult);
    }

    stop(): void {
        this.dataSource.stop();
    }

    abort(): void {
        this.dataSource.abort();
    }
}
