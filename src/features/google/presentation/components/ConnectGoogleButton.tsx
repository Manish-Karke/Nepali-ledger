import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import { useGoogleAuthViewModel } from '../viewmodels/useGoogleAuthViewModel';

export function ConnectGoogleButton() {
  const {
    getConnectedGoogleAccount,
    connectGoogleAccount,
    disconnectGoogleAccount,
  } = useAppDependencies();
  const { language } = useLanguage();

  const {
    account,
    isLoading,
    isConnecting,
    error,
    connect,
    disconnect,
  } = useGoogleAuthViewModel({
    getConnectedGoogleAccount,
    connectGoogleAccount,
    disconnectGoogleAccount,
  });

  const isNepali = language === 'ne';

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {account ? (
        <>
          <Text style={styles.accountText}>
            {isNepali ? 'जडान गरिएको खाता:' : 'Connected account:'}{' '}
            {account.email}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={isConnecting}
            onPress={() => void disconnect()}
            style={({ pressed }) => [
              styles.disconnectButton,
              pressed && styles.pressed,
              isConnecting && styles.disabled,
            ]}
          >
            {isConnecting ? (
              <ActivityIndicator size="small" color="#DC2626" />
            ) : (
              <Text style={styles.disconnectText}>
                {isNepali ? 'Google विच्छेद गर्नुहोस्' : 'Disconnect Google'}
              </Text>
            )}
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          disabled={isConnecting}
          onPress={() => void connect()}
          style={({ pressed }) => [
            styles.connectButton,
            pressed && styles.pressed,
            isConnecting && styles.disabled,
          ]}
        >
          {isConnecting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.connectText}>
              {isNepali ? 'Google जडान गर्नुहोस्' : 'Connect Google'}
            </Text>
          )}
        </Pressable>
      )}

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {getErrorMessage(error, isNepali)}
        </Text>
      ) : null}
    </View>
  );
}

function getErrorMessage(error: string, isNepali: boolean): string {
  const messages: Record<string, { en: string; ne: string }> = {
    GOOGLE_WEB_CLIENT_ID_MISSING: {
      en: 'Google authentication is not configured. Add the Web client ID.',
      ne: 'Google प्रमाणीकरण कन्फिगर गरिएको छैन। Web client ID थप्नुहोस्।',
    },
    GOOGLE_ACCOUNT_RESTORE_FAILED: {
      en: 'Could not restore the Google account. Please try again.',
      ne: 'Google खाता पुनः प्राप्त गर्न सकिएन। फेरि प्रयास गर्नुहोस्।',
    },
    GOOGLE_ACCOUNT_CONNECT_FAILED: {
      en: 'Could not connect your Google account. Please try again.',
      ne: 'Google खाता जडान गर्न सकिएन। फेरि प्रयास गर्नुहोस्।',
    },
    GOOGLE_ACCOUNT_DISCONNECT_FAILED: {
      en: 'Could not disconnect Google. Please try again.',
      ne: 'Google विच्छेद गर्न सकिएन। फेरि प्रयास गर्नुहोस्।',
    },
  };

  const message = messages[error];
  return message ? message[isNepali ? 'ne' : 'en'] : error;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    gap: 10,
  },
  loadingContainer: {
    minHeight: 36,
    justifyContent: 'center',
  },
  accountText: {
    color: '#374151',
    fontSize: 14,
  },
  connectButton: {
    minWidth: 160,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  connectText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  disconnectButton: {
    minWidth: 160,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DC2626',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  disconnectText: {
    color: '#DC2626',
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.55,
  },
  error: {
    color: '#DC2626',
    fontSize: 12,
  },
});
