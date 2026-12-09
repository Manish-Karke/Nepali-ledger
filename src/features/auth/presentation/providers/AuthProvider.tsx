
import React, {
    createContext,
    useContext,
    type PropsWithChildren,
} from 'react';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useAuthViewModel } from '../viewmodels/useAuthViewModel';

type AuthContextValue = ReturnType<typeof useAuthViewModel>;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
    const {
        authObserveState,
        authSignInWithGoogle,
        authSignOut,
    } = useAppDependencies();

    const auth = useAuthViewModel({
        observeAuthState: authObserveState,
        signInWithGoogle: authSignInWithGoogle,
        signOut: authSignOut,
    });

    return (
        <AuthContext.Provider value={auth}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            'useAuth must be used inside AuthProvider',
        );
    }

    return context;
}
