import type { SpeechOutputRepository } from '../../domain/repositories/SpeechOutputRepository';
import type { ExpoSpeechOutputDataSource } from '../datasources/ExpoSpeechOutputDataSource';

export class SpeechOutputRepositoryImpl implements SpeechOutputRepository {
    constructor(private readonly dataSource: ExpoSpeechOutputDataSource) {}

    speak(text: string, language: string): Promise<void> {
        return this.dataSource.speak(text, language);
    }

    stop(): void {
        this.dataSource.stop();
    }
}
