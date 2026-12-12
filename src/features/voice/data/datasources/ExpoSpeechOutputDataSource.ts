import * as Speech from 'expo-speech';

export class ExpoSpeechOutputDataSource {
    async speak(text: string, language: string): Promise<void> {
        const voices = await Speech.getAvailableVoicesAsync();
        const languageCode = language.split('-')[0].toLocaleLowerCase();
        const voice = voices.find(
            (candidate) =>
                candidate.language.split('-')[0].toLocaleLowerCase() ===
                languageCode,
        );

        if (!voice) {
            throw new Error('SPEECH_VOICE_UNAVAILABLE');
        }

        return new Promise((resolve, reject) => {
            Speech.speak(text, {
                language,
                voice: voice.identifier,
                onDone: resolve,
                onStopped: () => reject(new Error('SPEECH_OUTPUT_STOPPED')),
                onError: (error) => reject(error),
            });
        });
    }

    stop(): void {
        void Speech.stop().catch((error: unknown) => {
            console.warn('Stopping speech output failed:', error);
        });
    }
}
