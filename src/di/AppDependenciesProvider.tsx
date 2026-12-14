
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

/* -------------------------------------------------------------------------- */
/* Context                                                                    */
/* -------------------------------------------------------------------------- */

type AppDependenciesContextValue = {
    dependencies: AppDependencies;
};

const AppDependenciesContext =
    createContext<AppDependenciesContextValue | null>(null);

/* -------------------------------------------------------------------------- */
/* Provider                                                                   */
/* -------------------------------------------------------------------------- */

export function AppDependenciesProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [dependencies, setDependencies] =
        useState<AppDependencies | null>(null);

    const [error, setError] =
        useState<string | null>(null);

    /* ---------------------------------------------------------------------- */
    /* Initialize App Dependencies                                             */
    /* ---------------------------------------------------------------------- */

    const initialize = useCallback(async () => {
        setError(null);

        try {
            console.log('[APP][INITIALIZATION_START]');

            const result = await createAppDependencies();

            setDependencies(result);

            console.log('[APP][INITIALIZATION_SUCCESS]');
        } catch (cause) {
            console.error(
                '[APP][INITIALIZATION_FAILED]',
                cause,
            );

            setError('DATABASE_INITIALIZATION_FAILED');
        }
    }, []);

    useEffect(() => {
        void initialize();
    }, [initialize]);

    /* ---------------------------------------------------------------------- */
    /* Spreadsheet Synchronization Lifecycle                                  */
    /* ---------------------------------------------------------------------- */

    useEffect(() => {
        if (!dependencies) {
            return;
        }

        console.log(
            '[SHEETS][LIFECYCLE_LISTENER_START]',
        );

        // Starts:
        // 1. Initial pending synchronization.
        // 2. Internet reconnect monitoring.
        //
        // Returns an unsubscribe function.
        const stopSyncListener =
            dependencies.startSpreadsheetSyncOnReconnect();

        return () => {
            console.log(
                '[SHEETS][LIFECYCLE_LISTENER_STOP]',
            );

            stopSyncListener();
        };
    }, [dependencies]);

    /* ---------------------------------------------------------------------- */
    /* Initialization Error                                                    */
    /* ---------------------------------------------------------------------- */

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

                <Pressable
                    onPress={() => void initialize()}
                >
                    <Text
                        style={{
                            marginTop: 16,
                            color: '#2563EB',
                        }}
                    >
                        पुनः प्रयास गर्नुहोस्
                    </Text>
                </Pressable>
            </View>
        );
    }

    /* ---------------------------------------------------------------------- */
    /* Loading                                                                 */
    /* ---------------------------------------------------------------------- */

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

    /* ---------------------------------------------------------------------- */
    /* Provider                                                                */
    /* ---------------------------------------------------------------------- */

    return (
        <AppDependenciesContext.Provider
            value={{ dependencies }}
        >
            {children}
        </AppDependenciesContext.Provider>
    );
}

/* -------------------------------------------------------------------------- */
/* Hook                                                                       */
/* -------------------------------------------------------------------------- */

export function useAppDependencies(): AppDependencies {
    const context = useContext(AppDependenciesContext);

    if (!context) {
        throw new Error(
            'useAppDependencies must be used inside AppDependenciesProvider',
        );
    }

    return context.dependencies;
}
