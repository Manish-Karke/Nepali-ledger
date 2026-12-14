
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
  type OneTapSuccessData,
} from 'react-native-nitro-google-signin';

export const GOOGLE_DRIVE_FILE_SCOPE =
  'https://www.googleapis.com/auth/drive.file';

export type GoogleIdentitySession = Pick<
  OneTapSuccessData,
  'user' | 'idToken' | 'scopes'
>;

export interface GoogleIdentityDataSource {
  signIn(): Promise<GoogleIdentitySession | null>;

  restoreSession(): GoogleIdentitySession | null;

  requestDriveAccess(): Promise<string | null>;

  getDriveAccessToken(): Promise<string>;

  clearCachedAccessToken(accessToken: string): Promise<void>;

  signOut(): Promise<void>;
}

const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

let isConfigured = false;

function configureGoogleSdk(): void {
  if (isConfigured) {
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

  isConfigured = true;
}

function mapSession(data: OneTapSuccessData): GoogleIdentitySession {
  return {
    user: data.user,
    idToken: data.idToken,
    scopes: data.scopes,
  };
}

export class GoogleIdentityDataSourceImpl
  implements GoogleIdentityDataSource
{
  async signIn(): Promise<GoogleIdentitySession | null> {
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

    if (!isSuccessResponse(response) || !response.data) {
      throw new Error('GOOGLE_SIGN_IN_FAILED');
    }

    return mapSession(response.data);
  }

  restoreSession(): GoogleIdentitySession | null {
    configureGoogleSdk();

    const currentUser = GoogleOneTapSignIn.getCurrentUser();

    return currentUser ? mapSession(currentUser) : null;
  }

  async requestDriveAccess(): Promise<string | null> {
    configureGoogleSdk();

    const currentUser = GoogleOneTapSignIn.getCurrentUser();

    if (!currentUser) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }

    if (currentUser.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
      return this.getDriveAccessToken();
    }

    try {
      const result = await GoogleOneTapSignIn.requestScopes([
        GOOGLE_DRIVE_FILE_SCOPE,
      ]);

      return result.accessToken;
    } catch (cause) {
      if (
        isErrorWithCode(cause) &&
        cause.code === statusCodes.SIGN_IN_CANCELLED
      ) {
        return null;
      }

      throw cause;
    }
  }

  async getDriveAccessToken(): Promise<string> {
    configureGoogleSdk();

    const currentUser = GoogleOneTapSignIn.getCurrentUser();

    if (!currentUser) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }

    if (!currentUser.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
      throw new Error('GOOGLE_DRIVE_SCOPE_NOT_GRANTED');
    }

    const tokens = await GoogleOneTapSignIn.getTokens();

    if (!tokens.accessToken) {
      throw new Error('GOOGLE_DRIVE_ACCESS_TOKEN_MISSING');
    }

    return tokens.accessToken;
  }

  async clearCachedAccessToken(accessToken: string): Promise<void> {
    configureGoogleSdk();

    if (!accessToken.trim()) {
      throw new Error('GOOGLE_ACCESS_TOKEN_REQUIRED');
    }

    await GoogleOneTapSignIn.clearCachedAccessToken(accessToken);
  }

  async signOut(): Promise<void> {
    configureGoogleSdk();

    await GoogleOneTapSignIn.signOut();
  }
}
