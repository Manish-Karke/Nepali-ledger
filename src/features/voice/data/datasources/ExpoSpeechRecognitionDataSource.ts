import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Platform } from 'react-native';
import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';

export interface SpeechRecognitionDataSource {
    start(
        language: string,
        onResult: (result: SpeechRecognitionResult) => void,
    ): Promise<SpeechRecognitionResult>;
    stop(): void;
    abort(): void;
}

export class ExpoSpeechRecognitionDataSource
    implements SpeechRecognitionDataSource {
    private requestId = 0;

    async start(
        language: string,
        onResult: (result: SpeechRecognitionResult) => void,
    ): Promise<SpeechRecognitionResult> {
        if (Platform.OS === 'android') {
            console.log(
                '[SpeechRecognition] Available services:',
                ExpoSpeechRecognitionModule.getSpeechRecognitionServices(),
            );

            console.log(
                '[SpeechRecognition] Default service:',
                ExpoSpeechRecognitionModule.getDefaultRecognitionService(),
            );
        }
        const requestId = ++this.requestId;

        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
            throw new Error('Speech recognition is unavailable on this device.');
        }

        const permission =
            await ExpoSpeechRecognitionModule.requestPermissionsAsync();

        if (requestId !== this.requestId) {
            throw new Error('Speech recognition was cancelled.');
        }

        if (!permission.granted) {
            throw new Error('Speech recognition permission was not granted.');
        }

        return new Promise((resolve, reject) => {
            let latestResult: SpeechRecognitionResult | null = null;
            let settled = false;

            const cleanup = () => {
                resultSubscription.remove();
                errorSubscription.remove();
                endSubscription.remove();
            };

            const finish = (callback: () => void) => {
                if (settled) {
                    return;
                }

                settled = true;
                cleanup();
                callback();
            };

            const resultSubscription = ExpoSpeechRecognitionModule.addListener(
                'result',
                (event) => {
                    const nativeResult =
                        event.results[event.results.length - 1];

                    if (!nativeResult) {
                        return;
                    }

                    latestResult = {
                        transcript: nativeResult.transcript,
                        confidence:
                            nativeResult.confidence >= 0
                                ? nativeResult.confidence
                                : null,
                        isFinal: event.isFinal,
                    };
                    onResult(latestResult);
                },
            );
            const resolveWithoutSpeech = (): void => {
                finish(() => {
                    resolve(
                        latestResult ?? {
                            transcript: '',
                            confidence: null,
                            isFinal: true,
                        },
                    );
                });
            };
            const errorSubscription = ExpoSpeechRecognitionModule.addListener(
                'error',
                (event) => {
                    // These are expected recognition outcomes, not app failures.
                    if (
                        event.error === 'no-speech' ||
                        event.error === 'speech-timeout'
                    ) {
                        console.info(
                            '[SpeechRecognition] No usable speech detected.',
                        );

                        resolveWithoutSpeech();
                        return;
                    }

                    // Genuine failures should still be reported.
                    console.error('[SpeechRecognition] Native error:', {
                        language,
                        error: event.error,
                        code: event.code,
                        message: event.message,
                    });

                    finish(() => {
                        reject(
                            new Error(
                                `${event.error} (native code: ${event.code ?? 'unknown'}): ${event.message || 'Speech recognition failed.'
                                }`,
                            ),
                        );
                    });
                },
            );

            const endSubscription = ExpoSpeechRecognitionModule.addListener(
                'end',
                () => {
                    finish(() => {
                        resolve(
                            latestResult ?? {
                                transcript: '',
                                confidence: null,
                                isFinal: true,
                            },
                        );
                    });
                },
            );

            try {
                ExpoSpeechRecognitionModule.start({
                    lang: language,
                    continuous: false,
                    interimResults: true,
                    maxAlternatives: 1,

                    androidIntentOptions: {
                        EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 4000,
                        EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 8000,
                    },

                    ...(Platform.OS === 'android'
                        ? {
                            androidRecognitionServicePackage:
                                'com.google.android.googlequicksearchbox',
                        }
                        : {}),
                });
            } catch (error) {
                finish(() => reject(error));
            }
        });
    }

    stop(): void {
        ExpoSpeechRecognitionModule.stop();
    }

    abort(): void {
        this.requestId += 1;
        ExpoSpeechRecognitionModule.abort();
    }
}
