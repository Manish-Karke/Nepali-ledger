
import { Stack } from 'expo-router';

import { LanguageProvider } from '../shared/localization/LanguageProvider';
import { AppDependenciesProvider } from '../di/AppDependenciesProvider';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <AppDependenciesProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </AppDependenciesProvider>
    </LanguageProvider>
  );
}
