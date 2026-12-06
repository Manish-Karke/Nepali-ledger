import { Stack } from 'expo-router';
import { LanguageProvider } from '../shared/localization/LanguageProvider';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </LanguageProvider>
  );
}