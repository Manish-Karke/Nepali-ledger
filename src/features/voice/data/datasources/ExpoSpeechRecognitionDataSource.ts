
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
    private activeSession: {
        requestId: number;
        stopRequested: boolean;
        cancel: () => void;
    } | null = null;
    async start(
        language: string,
        onResult: (result: SpeechRecognitionResult) => void,
    ): Promise<SpeechRecognitionResult> {
        if (this.activeSession) {
            this.abort();
        }

        const requestId = ++this.requestId;
        const startedAt = Date.now();
        let recognitionLanguage = language;

        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
            throw new Error('SPEECH_RECOGNITION_UNAVAILABLE');
        }

        // if (Platform.OS === 'android') {
        //     if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
        //         throw new Error('ON_DEVICE_SPEECH_RECOGNITION_UNAVAILABLE');
        //     }

        //     const { installedLocales } =
        //         await ExpoSpeechRecognitionModule.getSupportedLocales({});
        //     recognitionLanguage =
        //         resolveInstalledOfflineLocale(language, installedLocales) ?? '';
        //     if (!recognitionLanguage) {
        //         throw new Error('OFFLINE_SPEECH_LANGUAGE_UNAVAILABLE');
        //     }
        // } else if (Platform.OS === 'web') {
        //     throw new Error('OFFLINE_SPEECH_RECOGNITION_UNSUPPORTED');
        // }
        if (Platform.OS === 'android') {
            // Use Android's normal speech recognition service.
            // Offline recognition is optional, not mandatory.
            recognitionLanguage = language;
        } else if (Platform.OS === 'web') {
            throw new Error('SPEECH_RECOGNITION_UNSUPPORTED');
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
            language: recognitionLanguage,
            continuous: false,
            interimResults: true,
            maxAlternatives: 1,
            volumeIntervalMillis: 300,
        });

        return new Promise((resolve, reject) => {
            let latestInterimResult: SpeechRecognitionResult | null = null;
            let finalResult: SpeechRecognitionResult | null = null;
            let settled = false;
            let nativeError: string | null = null;

            const resultSubscription =
                ExpoSpeechRecognitionModule.addListener(
                    'result',
                    (event) => {
                        if (requestId !== this.requestId) {
                            return;
                        }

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

                        const result: SpeechRecognitionResult = {
                            transcript: nativeResult.transcript,
                            confidence:
                                nativeResult.confidence >= 0
                                    ? nativeResult.confidence
                                    : null,
                            isFinal: event.isFinal,
                        };

                        if (event.isFinal) {
                            finalResult = result;
                        } else {
                            latestInterimResult = result;
                        }

                        onResult(result);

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
                    const manuallyStopped =
                        this.activeSession?.requestId === requestId &&
                        this.activeSession.stopRequested;

                    const fallbackResult =
                        latestInterimResult?.transcript.trim()
                            ? {
                                ...latestInterimResult,
                                isFinal: true,
                            }
                            : null;

                    const acceptedResult =
                        finalResult ??
                        fallbackResult ?? {
                            transcript: '',
                            confidence: null,
                            isFinal: true,
                        };

                    console.log('[VOICE] Recognition ended', {
                        requestId,
                        elapsedMillis: Date.now() - startedAt,
                        nativeError,
                        manuallyStopped,
                        receivedNativeFinal: Boolean(finalResult),
                        usedInterimFallback: Boolean(fallbackResult),
                        hasTranscript: Boolean(acceptedResult.transcript.trim()),
                    });

                    finish(() => {
                        resolve(acceptedResult);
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

                if (this.activeSession?.requestId === requestId) {
                    this.activeSession = null;
                }

                callback();
            };
            this.activeSession = {
                requestId,
                stopRequested: false,
                cancel: () =>
                    finish(() => {
                        reject(new Error('SPEECH_RECOGNITION_CANCELLED'));
                    }),
            };
            try {
                ExpoSpeechRecognitionModule.start({
                    lang: recognitionLanguage,
                    requiresOnDeviceRecognition: false,
                    continuous: false,
                    interimResults: true,
                    maxAlternatives: 1,

                    volumeChangeEventOptions: {
                        enabled: true,
                        intervalMillis: 300,
                    },

                    androidIntentOptions: {
                        // EXTRA_PREFER_OFFLINE: true,
                        EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 1500,
                        EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1500,
                    },
                });
            } catch (error) {
                finish(() => reject(error));
            }
        });
    }

    stop(): void {
        const session = this.activeSession;

        if (session) {
            session.stopRequested = true;
        }

        console.log('[VOICE] Native stop requested', {
            timestamp: Date.now(),
            requestId: session?.requestId,
        });

        ExpoSpeechRecognitionModule.stop();
    }

    abort(): void {
        const session = this.activeSession;

        this.requestId += 1;

        console.log('[VOICE] Native abort requested', {
            timestamp: Date.now(),
            requestId: session?.requestId,
        });

        session?.cancel();

        ExpoSpeechRecognitionModule.abort();
    }
}
