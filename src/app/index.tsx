
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '../shared/localization/LanguageProvider';
import { router } from 'expo-router';
export default function HomeScreen() {
    const { language, setLanguage, t } = useLanguage();

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>{t('appName')}</Text>

                <View style={styles.languageSwitch}>
                    <Pressable
                        onPress={() => void setLanguage('ne')}
                        style={[
                            styles.languageButton,
                            language === 'ne' && styles.selectedLanguage,
                        ]}
                    >
                        <Text>नेपाली</Text>
                    </Pressable>

                    <Pressable
                        onPress={() => void setLanguage('en')}
                        style={[
                            styles.languageButton,
                            language === 'en' && styles.selectedLanguage,
                        ]}
                    >
                        <Text>English</Text>
                    </Pressable>
                </View>
            </View>

            <Text style={styles.greeting}>{t('greeting')}</Text>
            <Text style={styles.heading}>{t('dashboard')}</Text>

            <View style={styles.card}>
                <Text>{t('totalLent')}</Text>
                <Text style={styles.amount}>रु 0</Text>
            </View>

            <View style={styles.card}>
                <Text>{t('totalBorrowed')}</Text>
                <Text style={styles.amount}>रु 0</Text>
            </View>

            <View style={styles.card}>
                <Text>{t('people')}</Text>
                <Text style={styles.amount}>0</Text>
            </View>

            <Text style={styles.heading}>{t('recentTransactions')}</Text>

            <Pressable
                style={styles.addButton}
                onPress={() => router.push('/add-transaction')}
            >
                <Text style={styles.addButtonText}>
                    + {t('addTransaction')}
                </Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
        padding: 20,
        paddingTop: 60,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
    },
    languageSwitch: {
        flexDirection: 'row',
        gap: 6,
    },
    languageButton: {
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: '#E2E8F0',
    },
    selectedLanguage: {
        backgroundColor: '#BFDBFE',
    },
    greeting: {
        marginTop: 35,
        fontSize: 16,
        color: '#64748B',
    },
    heading: {
        marginTop: 24,
        marginBottom: 12,
        fontSize: 20,
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#FFFFFF',
        padding: 20,
        borderRadius: 12,
        marginBottom: 12,
    },
    amount: {
        fontSize: 24,
        fontWeight: '700',
        marginTop: 8,
    },
    addButton: {
        backgroundColor: '#2563EB',
        padding: 16,
        borderRadius: 12,
        marginTop: 20,
        alignItems: 'center',
    },
    addButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
});
