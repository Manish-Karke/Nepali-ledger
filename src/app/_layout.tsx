
import { Stack } from 'expo-router';

import { LanguageProvider } from '../shared/localization/LanguageProvider';
import { AppDependenciesProvider } from '../di/AppDependenciesProvider';

import { AuthProvider, useAuth } from '@/features/auth/presentation/providers/AuthProvider';
import { AuthLoadingScreen } from '@/features/auth/presentation/screens/AuthLoadingScreen';

function AppNavigator() {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return <AuthLoadingScreen />;
    }

    const isAuthenticated = user !== null;

    return (
        <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected
                guard={!isAuthenticated}
                redirectTo="/"
            >
                <Stack.Screen name="login" />
            </Stack.Protected>

            <Stack.Protected
                guard={isAuthenticated}
                redirectTo="/login"
            >
                <Stack.Screen name="index" />
                <Stack.Screen name="money-setup" />
                <Stack.Screen name="add-person" />
                <Stack.Screen name="add-transaction" />
                <Stack.Screen name="confirm-transaction" />
                <Stack.Screen name="explore" />
                <Stack.Screen name="people" />
                <Stack.Screen name="people/[id]" />
                <Stack.Screen name="transaction-history" />
                <Stack.Screen name="voice-test" />
                <Stack.Screen name="voice-transaction" />
            </Stack.Protected>
        </Stack>
    );
}

export default function RootLayout() {
    return (
        <LanguageProvider>
            <AppDependenciesProvider>
                <AuthProvider>
                    <AppNavigator />
                </AuthProvider>
            </AppDependenciesProvider>
        </LanguageProvider>
    );
}
