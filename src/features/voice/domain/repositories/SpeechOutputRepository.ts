export interface SpeechOutputRepository {
    speak(text: string, language: string): Promise<void>;
    stop(): void;
}
