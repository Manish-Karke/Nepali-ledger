
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native';

import {
  createAppDependencies,
  type AppDependencies,
} from './createAppDependencies';

type AppDependenciesContextValue = {
  dependencies: AppDependencies;
};

const AppDependenciesContext =
  createContext<AppDependenciesContextValue | null>(null);

export function AppDependenciesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [dependencies, setDependencies] =
    useState<AppDependencies | null>(null);

  const [error, setError] = useState<string | null>(null);

  const initialize = useCallback(async () => {
    setError(null);

    try {
      const result = await createAppDependencies();
      setDependencies(result);
    } catch (cause) {
      console.error('App initialization failed:', cause);
      setError('DATABASE_INITIALIZATION_FAILED');
    }
  }, []);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}
      >
        <Text>App initialize गर्न सकिएन।</Text>

        <Pressable onPress={() => void initialize()}>
          <Text style={{ marginTop: 16, color: '#2563EB' }}>
            पुनः प्रयास गर्नुहोस्
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!dependencies) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 12 }}>
          App तयार हुँदैछ...
        </Text>
      </View>
    );
  }

  return (
    <AppDependenciesContext.Provider value={{ dependencies }}>
      {children}
    </AppDependenciesContext.Provider>
  );
}

export function useAppDependencies(): AppDependencies {
  const context = useContext(AppDependenciesContext);

  if (!context) {
    throw new Error(
      'useAppDependencies must be used inside AppDependenciesProvider',
    );
  }

  return context.dependencies;
}
