import { ActivityIndicator, Text, View } from 'react-native';

export function AuthLoadingScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <ActivityIndicator size="large" />
      <Text>Checking authentication...</Text>
    </View>
  );
}
