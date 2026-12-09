export type SpeechRecognitionResult = {
    transcript: string;
    confidence: number | null;
    isFinal: boolean;
};
