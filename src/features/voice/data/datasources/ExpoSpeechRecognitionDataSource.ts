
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
        const requestId = ++this.requestId;

        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
            throw new Error('SPEECH_RECOGNITION_UNAVAILABLE');
        }

        const permission =
            await ExpoSpeechRecognitionModule.requestPermissionsAsync();

        if (requestId !== this.requestId) {
            throw new Error('SPEECH_RECOGNITION_CANCELLED');
        }

        if (!permission.granted) {
            throw new Error('MICROPHONE_PERMISSION_DENIED');
        }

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

        return new Promise((resolve, reject) => {
            let latestResult: SpeechRecognitionResult | null = null;
            let settled = false;

            const resultSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'result',
                    (event) => {
                        // Results contain alternatives, not transcript history.
                        const nativeResult = event.results[0];

                        if (!nativeResult) {
                            return;
                        }
                        console.log('[VOICE] Transcript received:', {
                            transcript: nativeResult.transcript,
                            isFinal: event.isFinal,
                            confidence: nativeResult.confidence,
                        });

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

            const startSubscription =
                ExpoSpeechRecognitionModule.addListener('start', () => {
                    console.log('[VOICE] Recognition started');
                });

            const audioStartSubscription =
                ExpoSpeechRecognitionModule.addListener('audiostart', () => {
                    console.log('[VOICE] Audio capture started');
                });

            const speechStartSubscription =
                ExpoSpeechRecognitionModule.addListener('speechstart', () => {
                    console.log('[VOICE] Sound activity detected');
                });

            const speechEndSubscription =
                ExpoSpeechRecognitionModule.addListener('speechend', () => {
                    console.log('[VOICE] Speech activity ended');
                });

            const volumeSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'volumechange',
                    (event) => {
                        console.log(
                            '[VOICE] Input volume:',
                            event.value,
                        );
                    },
                );

            const audioEndSubscription =
                ExpoSpeechRecognitionModule.addListener('audioend', () => {
                    console.log('[VOICE] Audio capture ended');
                });

            const errorSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'error',
                    (event) => {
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

                        console.error(
                            '[SpeechRecognition] Native error:',
                            {
                                language,
                                error: event.error,
                                code: event.code,
                                message: event.message,
                            },
                        );

                        finish(() => {
                            reject(
                                new Error(
                                    `${event.error} (native code: ${event.code ?? 'unknown'
                                    }): ${event.message ??
                                    'Speech recognition failed.'
                                    }`,
                                ),
                            );
                        });
                    },
                );

            const endSubscription =
                ExpoSpeechRecognitionModule.addListener('end', () => {
                    console.log('[VOICE] Recognition ended');

                    finish(() => {
                        if (latestResult?.transcript.trim()) {
                            const acceptedResult: SpeechRecognitionResult = {
                                ...latestResult,
                                isFinal: true,
                            };

                            console.log(
                                '[VOICE] Using last available transcript:',
                                acceptedResult,
                            );

                            resolve(acceptedResult);
                            return;
                        }

                        resolve({
                            transcript: '',
                            confidence: null,
                            isFinal: true,
                        });
                    });
                });

            const cleanup = () => {
                resultSubscription.remove();
                startSubscription.remove();
                audioStartSubscription.remove();
                speechStartSubscription.remove();
                speechEndSubscription.remove();
                volumeSubscription.remove();
                audioEndSubscription.remove();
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

            function resolveWithoutSpeech(): void {
                finish(() => {
                    resolve(
                        latestResult ?? {
                            transcript: '',
                            confidence: null,
                            isFinal: true,
                        },
                    );
                });
            }

            try {
                ExpoSpeechRecognitionModule.start({
                    lang: language,
                    continuous: false,
                    interimResults: true,
                    maxAlternatives: 1,

                    volumeChangeEventOptions: {
                        enabled: true,
                        intervalMillis: 300,
                    },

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
