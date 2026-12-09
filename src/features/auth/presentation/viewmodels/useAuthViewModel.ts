import { useCallback, useEffect, useState } from 'react';

import type { AuthUser } from '../../domain/entities/AuthUser';

type Dependencies = {
  observeAuthState: (
    listener: (user: AuthUser | null) => void,
  ) => () => void;
  signInWithGoogle: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
};

export function useAuthViewModel({
  observeAuthState,
  signInWithGoogle,
  signOut,
}: Dependencies) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = observeAuthState((nextUser) => {
      setUser(nextUser);
      setIsLoading(false);
    });
    return unsubscribe;
  }, [observeAuthState]);

  const signIn = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch (cause) {
      console.error('Firebase Google sign-in failed:', cause);
      setError(
        cause instanceof Error ? cause.message : 'AUTH_SIGN_IN_FAILED',
      );
      setIsLoading(false);
    }
  }, [signInWithGoogle]);

  const logOut = useCallback(async () => {
    setError(null);
    try {
      await signOut();
    } catch (cause) {
      console.error('Firebase sign-out failed:', cause);
      setError(
        cause instanceof Error ? cause.message : 'AUTH_SIGN_OUT_FAILED',
      );
    }
  }, [signOut]);

  return { user, isLoading, error, signIn, logOut };
}
