
import {
    ActivityIndicator,
    Pressable,
    Text,
    View,
} from 'react-native';

import { useAuth } from '../providers/AuthProvider';

export function LoginScreen() {
    const {
        isLoading,
        error,
        signIn,
    } = useAuth();

    return (
        <View
            style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                gap: 16,
                padding: 24,
            }}
        >
            <Text style={{ fontSize: 26, fontWeight: '700' }}>
                Nepali Ledger
            </Text>

            <Pressable
                accessibilityRole="button"
                disabled={isLoading}
                onPress={() => void signIn()}
                style={{
                    backgroundColor: '#2563EB',
                    paddingHorizontal: 24,
                    paddingVertical: 14,
                    borderRadius: 10,
                    minWidth: 200,
                    alignItems: 'center',
                }}
            >
                {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                ) : (
                    <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>
                        Sign in with Google
                    </Text>
                )}
            </Pressable>

            {error ? (
                <Text accessibilityRole="alert" style={{ color: '#DC2626' }}>
                    {error}
                </Text>
            ) : null}
        </View>
    );
}
//here i think i need for signout also