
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
        const startedAt = Date.now();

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

        console.log('[SpeechRecognition] Start requested', {
            requestId,
            startedAt,
            language,
            continuous: false,
            interimResults: true,
            maxAlternatives: 1,
            volumeIntervalMillis: 300,
        });

        return new Promise((resolve, reject) => {
            let latestResult: SpeechRecognitionResult | null = null;
            let settled = false;
            let nativeError: string | null = null;

            const resultSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'result',
                    (event) => {
                        // Results contain alternatives, not transcript history.
                        const nativeResult = event.results[0];

                        if (!nativeResult) {
                            return;
                        }
                        console.log('[VOICE] Speech result event:', {
                            transcript: nativeResult.transcript,
                            isFinal: event.isFinal,
                            confidence: nativeResult.confidence,
                            timestamp: Date.now(),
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
                    console.log('[VOICE] Recognition started', {
                        timestamp: Date.now(),
                        elapsedMillis: Date.now() - startedAt,
                        language,
                    });
                });

            const audioStartSubscription =
                ExpoSpeechRecognitionModule.addListener('audiostart', () => {
                    console.log('[VOICE] Audio capture started', {
                        timestamp: Date.now(),
                    });
                });

            const speechStartSubscription =
                ExpoSpeechRecognitionModule.addListener('speechstart', () => {
                    console.log('[VOICE] Sound activity detected', {
                        timestamp: Date.now(),
                    });
                });

            const speechEndSubscription =
                ExpoSpeechRecognitionModule.addListener('speechend', () => {
                    console.log('[VOICE] Speech activity ended', {
                        timestamp: Date.now(),
                    });
                });

            const volumeSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'volumechange',
                    (event) => {
                        console.log(
                            '[VOICE] Volume event:',
                            {
                                rawValue: event.value,
                                timestamp: Date.now(),
                                audible: event.value >= 0,
                            },
                        );
                    },
                );

            const audioEndSubscription =
                ExpoSpeechRecognitionModule.addListener('audioend', () => {
                    console.log('[VOICE] Audio capture ended', {
                        timestamp: Date.now(),
                    });
                });

            const errorSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'error',
                    (event) => {
                        if (
                            event.error === 'no-speech' ||
                            event.error === 'speech-timeout'
                        ) {
                            nativeError = event.error;
                            console.info(
                                '[SpeechRecognition] No usable speech detected.',
                                {
                                    timestamp: Date.now(),
                                    error: event.error,
                                    code: event.code,
                                },
                            );
                            return;
                        }

                        console.error(
                            '[SpeechRecognition] Native error:',
                            {
                                language,
                                error: event.error,
                                code: event.code,
                                message: event.message,
                                timestamp: Date.now(),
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
                    console.log('[VOICE] Recognition ended', {
                        timestamp: Date.now(),
                        elapsedMillis: Date.now() - startedAt,
                        nativeError,
                        hasTranscript: Boolean(
                            latestResult?.transcript.trim(),
                        ),
                    });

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
                });
            } catch (error) {
                finish(() => reject(error));
            }
        });
    }

    stop(): void {
        console.log('[VOICE] Native stop requested', {
            timestamp: Date.now(),
        });
        ExpoSpeechRecognitionModule.stop();
    }

    abort(): void {
        this.requestId += 1;
        console.log('[VOICE] Native abort requested', {
            timestamp: Date.now(),
        });
        ExpoSpeechRecognitionModule.abort();
    }
}
