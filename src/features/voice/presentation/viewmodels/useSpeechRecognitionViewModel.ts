import { useCallback, useEffect, useRef, useState } from 'react';

import { startSpeechRecognition } from '../../application/usecases/startSpeechRecognition';
import type { SpeechRecognitionResult } from '../../domain/entities/SpeechRecognitionResult';
import { ExpoSpeechRecognitionDataSource } from '../../data/datasources/ExpoSpeechRecognitionDataSource';
import { SpeechRecognitionRepositoryImpl } from '../../data/repositories/SpeechRecognitionRepositoryImpl';

const speechRecognitionRepository = new SpeechRecognitionRepositoryImpl(
    new ExpoSpeechRecognitionDataSource(),
);

export function useSpeechRecognitionViewModel() {
    const [result, setResult] =
        useState<SpeechRecognitionResult | null>(null);
    const [isRecognizing, setIsRecognizing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const requestIdRef = useRef(0);
    const isRecognizingRef = useRef(false);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;

        return () => {
            isMountedRef.current = false;
            requestIdRef.current += 1;

            if (isRecognizingRef.current) {
                speechRecognitionRepository.abort();
            }
        };
    }, []);

    const start = useCallback(async (language: string) => {
        if (isRecognizingRef.current) {
            return;
        }

        const requestId = ++requestIdRef.current;
        isRecognizingRef.current = true;
        setIsRecognizing(true);
        setError(null);
        setResult(null);

        // try {
        //     await startSpeechRecognition(
        //         speechRecognitionRepository,
        //         language,
        //         (nextResult) => {
        //             if (
        //                 isMountedRef.current &&
        //                 requestId === requestIdRef.current
        //             ) {
        //                 setResult(nextResult);
        //             }
        //         },
        //     );
        // } catch (cause) {
        //     if (
        //         isMountedRef.current &&
        //         requestId === requestIdRef.current
        //     ) {
        //         console.error('Speech recognition failed:', cause);
        //         setError(
        //             cause instanceof Error
        //                 ? cause.message
        //                 : 'SPEECH_RECOGNITION_FAILED',
        //         );
        //     }
        // } finally {
        //     if (
        //         isMountedRef.current &&
        //         requestId === requestIdRef.current
        //     ) {
        //         isRecognizingRef.current = false;
        //         setIsRecognizing(false);
        //     }
        // }
        try {
            const finalResult = await startSpeechRecognition(
                speechRecognitionRepository,
                language,
                (nextResult) => {
                    if (
                        isMountedRef.current &&
                        requestId === requestIdRef.current
                    ) {
                        // Interim and native result updates.
                        setResult(nextResult);
                    }
                },
            );

            if (
                isMountedRef.current &&
                requestId === requestIdRef.current
            ) {
                // Also handles an empty result when no speech was detected.
                setResult(finalResult);
            }
        } catch (cause) {
            if (
                isMountedRef.current &&
                requestId === requestIdRef.current
            ) {
                console.error('Speech recognition failed:', cause);

                setError(
                    cause instanceof Error
                        ? cause.message
                        : 'SPEECH_RECOGNITION_FAILED',
                );
            }
        } finally {
            if (
                isMountedRef.current &&
                requestId === requestIdRef.current
            ) {
                isRecognizingRef.current = false;
                setIsRecognizing(false);
            }
        }
    }, []);

    const stop = useCallback(() => {
        if (isRecognizingRef.current) {
            speechRecognitionRepository.stop();
        }
    }, []);

    return {
        result,
        isRecognizing,
        error,
        start,
        stop,
    };
}
