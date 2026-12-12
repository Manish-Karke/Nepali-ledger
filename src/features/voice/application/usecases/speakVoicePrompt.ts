import type { SpeechOutputRepository } from '../../domain/repositories/SpeechOutputRepository';

export function speakVoicePrompt(
    repository: SpeechOutputRepository,
    text: string,
    language: string,
): Promise<void> {
    return repository.speak(text, language);
}

export async function speakBeforeListening<T>(
    speak: () => Promise<void>,
    listen: () => Promise<T>,
): Promise<T> {
    await speak();
    return listen();
}
