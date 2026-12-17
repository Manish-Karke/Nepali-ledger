
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useLanguage } from '../../shared/localization/LanguageProvider';

import { ConnectGoogleButton } from '@/features/google/presentation/components/ConnectGoogleButton';
import { GoogleSheetsBackupSection } from '@/features/googleSheets/presentation/components/GoogleSheetsBackupSection';

export default function SettingsScreen() {
    const { language, setLanguage, t } = useLanguage();

    const isNepali = language === 'ne';

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.container}
            showsVerticalScrollIndicator={false}
        >
            <View style={styles.header}>
                <Text style={styles.title}>
                    {isNepali ? 'सेटिङहरू' : 'Settings'}
                </Text>
                <Text style={styles.subtitle}>
                    {isNepali
                        ? 'आफ्नो एप र खाता व्यवस्थापन गर्नुहोस्।'
                        : 'Manage your app preferences and account.'}
                </Text>
            </View>

            {/* Language */}
            <View style={styles.card}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                        {isNepali ? 'भाषा' : 'Language'}
                    </Text>
                    <Text style={styles.sectionDescription}>
                        {isNepali
                            ? 'एपमा प्रयोग हुने भाषा छान्नुहोस्।'
                            : 'Choose your preferred app language.'}
                    </Text>
                </View>

                <View style={styles.languageRow}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: language === 'ne' }}
                        onPress={() => void setLanguage('ne')}
                        style={[
                            styles.languageButton,
                            language === 'ne' && styles.selectedLanguage,
                        ]}
                    >
                        <Text
                            style={[
                                styles.languageText,
                                language === 'ne' && styles.selectedLanguageText,
                            ]}
                        >
                            नेपाली
                        </Text>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: language === 'en' }}
                        onPress={() => void setLanguage('en')}
                        style={[
                            styles.languageButton,
                            language === 'en' && styles.selectedLanguage,
                        ]}
                    >
                        <Text
                            style={[
                                styles.languageText,
                                language === 'en' && styles.selectedLanguageText,
                            ]}
                        >
                            English
                        </Text>
                    </Pressable>
                </View>
            </View>

            {/* Google Account */}
            <View style={styles.card}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                        {isNepali ? 'Google खाता' : 'Google Account'}
                    </Text>
                    <Text style={styles.sectionDescription}>
                        {isNepali
                            ? 'ब्याकअपका लागि प्रयोग हुने Google खाता व्यवस्थापन गर्नुहोस्।'
                            : 'Manage the Google account used for backups.'}
                    </Text>
                </View>

                <ConnectGoogleButton />
            </View>

            {/* Backup and Recovery */}
            <View style={styles.sectionHeading}>
                <Text style={styles.sectionTitle}>
                    {isNepali ? 'ब्याकअप तथा रिकभरी' : 'Backup & Recovery'}
                </Text>
                <Text style={styles.sectionDescription}>
                    {isNepali
                        ? 'आफ्नो लेजर डाटा सुरक्षित राख्नुहोस्।'
                        : 'Keep your ledger data backed up and safe.'}
                </Text>
            </View>

            <GoogleSheetsBackupSection language={language} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    container: {
        padding: 20,
        paddingTop: 60,
        paddingBottom: 40,
    },
    header: {
        marginBottom: 24,
    },
    title: {
        fontSize: 26,
        fontWeight: '700',
        color: '#0F172A',
    },
    subtitle: {
        marginTop: 6,
        fontSize: 14,
        color: '#64748B',
    },
    card: {
        padding: 16,
        marginBottom: 16,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        gap: 16,
    },
    sectionHeader: {
        gap: 5,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#0F172A',
    },
    sectionDescription: {
        fontSize: 13,
        lineHeight: 19,
        color: '#64748B',
    },
    languageRow: {
        flexDirection: 'row',
        gap: 10,
    },
    languageButton: {
        flex: 1,
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        backgroundColor: '#F1F5F9',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    selectedLanguage: {
        backgroundColor: '#DBEAFE',
        borderColor: '#2563EB',
    },
    languageText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#475569',
    },
    selectedLanguageText: {
        color: '#1D4ED8',
    },
    sectionHeading: {
        marginTop: 8,
        marginBottom: 0,
        gap: 5,
    },
});
