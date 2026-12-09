import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';

import type { GoogleAccount } from '../../domain/entities/GoogleAccount';

export interface GoogleAuthDataSource {
  restoreSession(): Promise<GoogleAccount | null>;
  signIn(): Promise<GoogleAccount | null>;
  signOut(): Promise<void>;
}

const STORAGE_KEY = 'google-auth.connected-account.v1';
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/**
 * GoogleOneTapSignIn.configure() must run once before any other SDK operation.
 * This feature is Android-first and uses the Web OAuth client ID as required
 * by the native SDK when google-services.json / autoDetect is not configured.
 */
let isGoogleSdkConfigured = false;

function configureGoogleSdk(): void {
  if (isGoogleSdkConfigured) {
    return;
  }

  if (!GOOGLE_WEB_CLIENT_ID) {
    throw new Error('GOOGLE_WEB_CLIENT_ID_MISSING');
  }

  GoogleOneTapSignIn.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    offlineAccess: false,
    autoSelectOnSignIn: false,
  });

  isGoogleSdkConfigured = true;
}

type NativeGoogleUser = {
  id: string;
  email: string | null;
  name: string | null;
  photo: string | null;
};

function isGoogleAccount(value: unknown): value is GoogleAccount {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === 'string' &&
    typeof candidate.email === 'string' &&
    (typeof candidate.name === 'string' || candidate.name === null) &&
    (typeof candidate.photoUrl === 'string' || candidate.photoUrl === null) &&
    typeof candidate.connectedAt === 'number'
  );
}

function mapNativeUser(
  user: NativeGoogleUser,
  connectedAt: number = Date.now(),
): GoogleAccount {
  if (!user.id) {
    throw new Error('GOOGLE_ACCOUNT_ID_MISSING');
  }

  if (!user.email) {
    throw new Error('GOOGLE_ACCOUNT_EMAIL_MISSING');
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    photoUrl: user.photo,
    connectedAt,
  };
}

export class GoogleAuthDataSourceImpl implements GoogleAuthDataSource {
  async restoreSession(): Promise<GoogleAccount | null> {
    configureGoogleSdk();

    const nativeUser = GoogleOneTapSignIn.getCurrentUser();

    if (!nativeUser) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return null;
    }

    const storedAccount = await this.readStoredAccount();
    const connectedAt =
      storedAccount?.id === nativeUser.user.id
        ? storedAccount.connectedAt
        : Date.now();

    const account = mapNativeUser(nativeUser.user, connectedAt);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(account));

    return account;
  }

  async signIn(): Promise<GoogleAccount | null> {
    configureGoogleSdk();
    await GoogleOneTapSignIn.checkPlayServices();

    let response = await GoogleOneTapSignIn.signIn();

    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.createAccount();
    }

    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.presentExplicitSignIn();
    }

    if (isCancelledResponse(response)) {
      return null;
    }

    if (!isSuccessResponse(response)) {
      throw new Error('GOOGLE_SIGN_IN_FAILED');
    }

    const account = mapNativeUser(response.data.user);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(account));

    return account;
  }

  async signOut(): Promise<void> {
    configureGoogleSdk();

    try {
      await GoogleOneTapSignIn.signOut();
    } finally {
      // Account metadata is not a credential. Clear it even if native sign-out
      // reports an error, so the UI does not continue showing a connected user.
      await AsyncStorage.removeItem(STORAGE_KEY);
    }
  }

  private async readStoredAccount(): Promise<GoogleAccount | null> {
    const serialized = await AsyncStorage.getItem(STORAGE_KEY);

    if (!serialized) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(serialized);

      if (isGoogleAccount(parsed)) {
        return parsed;
      }
    } catch {
      // Invalid persisted JSON is treated as an absent account.
    }

    await AsyncStorage.removeItem(STORAGE_KEY);
    return null;
  }
}
