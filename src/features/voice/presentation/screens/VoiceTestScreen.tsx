import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { useLanguage } from '@/shared/localization/LanguageProvider';

import { useSpeechRecognitionViewModel } from '../viewmodels/useSpeechRecognitionViewModel';

export default function VoiceTestScreen() {
    const { language } = useLanguage();
    const { result, isRecognizing, error, start, stop } =
        useSpeechRecognitionViewModel();
    const isNepali = language === 'ne';

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.container}>
                <Text style={styles.title}>
                    {isNepali ? 'आवाज परीक्षण' : 'Voice test'}
                </Text>
                <Text style={styles.description}>
                    {isNepali
                        ? 'बोल्न सुरु गर्नुहोस् र तपाईंको आवाजलाई पाठमा रूपान्तरण गर्नुहोस्।'
                        : 'Speak to convert your voice into text.'}
                </Text>

                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        if (isRecognizing) {
                            stop();
                        } else {
                            void start(isNepali ? 'ne-NP' : 'en-US');
                        }
                    }}
                    style={[
                        styles.button,
                        isRecognizing && styles.stopButton,
                    ]}
                >
                    <Text style={styles.buttonText}>
                        {isRecognizing
                            ? isNepali
                                ? 'रोक्नुहोस्'
                                : 'Stop listening'
                            : isNepali
                                ? 'बोल्न थाल्नुहोस्'
                                : 'Start listening'}
                    </Text>
                </Pressable>

                <View style={styles.resultCard}>
                    <Text style={styles.resultLabel}>
                        {isNepali ? 'पहिचान गरिएको पाठ' : 'Recognized text'}
                    </Text>
                    <Text
                        accessibilityLiveRegion="polite"
                        style={[
                            styles.transcript,
                            !result?.transcript && styles.placeholder,
                        ]}
                    >
                        {result?.transcript ||
                            (isNepali
                                ? 'तपाईंको पाठ यहाँ देखिनेछ'
                                : 'Your transcript will appear here')}
                    </Text>
                    {isRecognizing ? (
                        <Text style={styles.status}>
                            {isNepali ? 'सुन्दैछ...' : 'Listening...'}
                        </Text>
                    ) : null}
                </View>

                {!isRecognizing &&
                    result !== null &&
                    !result.transcript.trim() && (
                        <Text style={styles.status}>
                            {isNepali
                                ? 'आवाज स्पष्ट बुझिएन। फेरि बोल्ने प्रयास गर्नुहोस्।'
                                : "I didn't catch that. Please try speaking again."}
                        </Text>
                    )}

                {/* Genuine recognition errors */}
                {error ? (
                    <Text accessibilityRole="alert" style={styles.error}>
                        {isNepali
                            ? 'आवाज पहिचान सेवा चलाउन सकिएन। फेरि प्रयास गर्नुहोस्।'
                            : error}
                    </Text>
                ) : null}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    container: {
        flex: 1,
        padding: 24,
        paddingTop: 40,
    },
    title: {
        color: '#0F172A',
        fontSize: 28,
        fontWeight: '700',
    },
    description: {
        color: '#64748B',
        fontSize: 16,
        lineHeight: 24,
        marginTop: 8,
    },
    button: {
        alignItems: 'center',
        backgroundColor: '#2563EB',
        borderRadius: 14,
        justifyContent: 'center',
        marginTop: 32,
        minHeight: 56,
        paddingHorizontal: 20,
    },
    stopButton: {
        backgroundColor: '#DC2626',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    resultCard: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E2E8F0',
        borderRadius: 14,
        borderWidth: 1,
        marginTop: 24,
        minHeight: 160,
        padding: 18,
    },
    resultLabel: {
        color: '#475569',
        fontSize: 14,
        fontWeight: '700',
    },
    transcript: {
        color: '#0F172A',
        fontSize: 18,
        lineHeight: 28,
        marginTop: 16,
    },
    placeholder: {
        color: '#94A3B8',
    },
    status: {
        color: '#2563EB',
        fontSize: 14,
        fontWeight: '600',
        marginTop: 16,
    },
    error: {
        color: '#B91C1C',
        fontSize: 14,
        lineHeight: 20,
        marginTop: 16,
    },
});
