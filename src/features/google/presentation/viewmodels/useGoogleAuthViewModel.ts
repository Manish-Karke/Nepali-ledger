import { useCallback, useEffect, useRef, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import type { GoogleAccount } from '../../domain/entities/GoogleAccount';

type Dependencies = {
  getConnectedGoogleAccount: () => Promise<GoogleAccount | null>;
  connectGoogleAccount: () => Promise<GoogleAccount | null>;
  disconnectGoogleAccount: () => Promise<void>;
};

export function useGoogleAuthViewModel({
  getConnectedGoogleAccount,
  connectGoogleAccount,
  disconnectGoogleAccount,
}: Dependencies) {
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionInProgressRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const reload = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);

    try {
      const connectedAccount = await getConnectedGoogleAccount();
      if (isMountedRef.current) {
        setAccount(connectedAccount);
      }
    } catch (cause) {
      console.error('Google account restore failed:', cause);
      if (isMountedRef.current) {
        setError('GOOGLE_ACCOUNT_RESTORE_FAILED');
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [getConnectedGoogleAccount]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const connect = useCallback(async (): Promise<void> => {
    if (actionInProgressRef.current) {
      return;
    }

    actionInProgressRef.current = true;
    setIsConnecting(true);
    setError(null);

    try {
      const connectedAccount = await connectGoogleAccount();

      // null means the user cancelled the Google account picker.
      if (connectedAccount && isMountedRef.current) {
        setAccount(connectedAccount);
      }
    } catch (cause) {
      console.error('Google account connection failed:', cause);
      if (isMountedRef.current) {
        setError(
          cause instanceof Error && cause.message === 'GOOGLE_WEB_CLIENT_ID_MISSING'
            ? 'GOOGLE_WEB_CLIENT_ID_MISSING'
            : 'GOOGLE_ACCOUNT_CONNECT_FAILED',
        );
      }
    } finally {
      actionInProgressRef.current = false;
      if (isMountedRef.current) {
        setIsConnecting(false);
      }
    }
  }, [connectGoogleAccount]);

  const disconnect = useCallback(async (): Promise<void> => {
    if (actionInProgressRef.current) {
      return;
    }

    actionInProgressRef.current = true;
    setIsConnecting(true);
    setError(null);

    try {
      await disconnectGoogleAccount();
      if (isMountedRef.current) {
        setAccount(null);
      }
    } catch (cause) {
      console.error('Google account disconnection failed:', cause);
      if (isMountedRef.current) {
        setError('GOOGLE_ACCOUNT_DISCONNECT_FAILED');
      }
    } finally {
      actionInProgressRef.current = false;
      if (isMountedRef.current) {
        setIsConnecting(false);
      }
    }
  }, [disconnectGoogleAccount]);

  return {
    account,
    isLoading,
    isConnecting,
    error,
    connect,
    disconnect,
    reload,
  };
}
