
import React from 'react';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../providers/AuthProvider';

export function LoginScreen() {
    const { isLoading, error, signIn } = useAuth();

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.container}>
                {/* Brand */}
                <View style={styles.brand}>
                    <View style={styles.logo}>
                        <MaterialCommunityIcons
                            name="book-account-outline"
                            size={38}
                            color="#FFFFFF"
                        />
                    </View>

                    <Text style={styles.brandName}>
                        Nepali Ledger
                    </Text>

                    <Text style={styles.tagline}>
                        Your money, clearly remembered.
                    </Text>
                </View>

                {/* Illustration / feature section */}
                <View style={styles.illustration}>
                    <View style={styles.iconCircle}>
                        <MaterialCommunityIcons
                            name="account-cash-outline"
                            size={76}
                            color="#2563EB"
                        />
                    </View>

                    <View style={styles.featureCard}>
                        <View style={styles.featureIcon}>
                            <MaterialCommunityIcons
                                name="arrow-up-circle-outline"
                                size={25}
                                color="#16A34A"
                            />
                        </View>

                        <View style={styles.featureText}>
                            <Text style={styles.featureTitle}>
                                Money lent
                            </Text>
                            <Text style={styles.featureSubtitle}>
                                Keep track of who owes you.
                            </Text>
                        </View>
                    </View>

                    <View style={styles.featureCard}>
                        <View style={styles.featureIcon}>
                            <MaterialCommunityIcons
                                name="arrow-down-circle-outline"
                                size={25}
                                color="#2563EB"
                            />
                        </View>

                        <View style={styles.featureText}>
                            <Text style={styles.featureTitle}>
                                Money borrowed
                            </Text>
                            <Text style={styles.featureSubtitle}>
                                Remember what you need to repay.
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Authentication */}
                <View style={styles.authSection}>
                    <Text style={styles.welcome}>
                        Welcome
                    </Text>

                    <Text style={styles.description}>
                        Sign in to manage your personal ledger.
                    </Text>

                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Continue with Google"
                        disabled={isLoading}
                        onPress={() => void signIn()}
                        style={({ pressed }) => [
                            styles.googleButton,
                            pressed && styles.googleButtonPressed,
                            isLoading && styles.disabledButton,
                        ]}
                    >
                        {isLoading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <>
                                <MaterialCommunityIcons
                                    name="google"
                                    size={22}
                                    color="#FFFFFF"
                                />
                                <Text style={styles.googleButtonText}>
                                    Continue with Google
                                </Text>
                            </>
                        )}
                    </Pressable>

                    {error ? (
                        <Text
                            accessibilityRole="alert"
                            style={styles.error}
                        >
                            {error}
                        </Text>
                    ) : null}

                    <Text style={styles.privacy}>
                        Your personal ledger stays private.
                    </Text>
                </View>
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
        paddingHorizontal: 26,
        justifyContent: 'space-between',
        paddingTop: 28,
        paddingBottom: 24,
    },
    brand: {
        alignItems: 'center',
        gap: 9,
    },
    logo: {
        width: 66,
        height: 66,
        borderRadius: 22,
        backgroundColor: '#2563EB',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 5,
    },
    brandName: {
        fontSize: 27,
        fontWeight: '800',
        color: '#0F172A',
    },
    tagline: {
        fontSize: 14,
        color: '#64748B',
    },
    illustration: {
        gap: 13,
        alignItems: 'center',
        paddingVertical: 10,
    },
    iconCircle: {
        width: 155,
        height: 155,
        borderRadius: 78,
        backgroundColor: '#DBEAFE',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    featureCard: {
        width: '100%',
        minHeight: 66,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
    },
    featureIcon: {
        width: 42,
        height: 42,
        borderRadius: 13,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    featureText: {
        flex: 1,
        gap: 3,
    },
    featureTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#0F172A',
    },
    featureSubtitle: {
        fontSize: 12,
        color: '#64748B',
    },
    authSection: {
        gap: 12,
    },
    welcome: {
        fontSize: 25,
        fontWeight: '800',
        color: '#0F172A',
        textAlign: 'center',
    },
    description: {
        fontSize: 14,
        color: '#64748B',
        textAlign: 'center',
        marginBottom: 8,
    },
    googleButton: {
        minHeight: 56,
        borderRadius: 15,
        backgroundColor: '#2563EB',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        elevation: 3,
        shadowColor: '#2563EB',
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
    },
    googleButtonPressed: {
        opacity: 0.88,
        transform: [{ scale: 0.99 }],
    },
    disabledButton: {
        opacity: 0.65,
    },
    googleButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    error: {
        color: '#DC2626',
        fontSize: 13,
        textAlign: 'center',
    },
    privacy: {
        fontSize: 12,
        color: '#94A3B8',
        textAlign: 'center',
        marginTop: 8,
    },
});
