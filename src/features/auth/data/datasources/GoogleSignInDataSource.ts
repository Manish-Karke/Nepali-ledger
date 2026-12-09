import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';

export interface GoogleSignInDataSource {
  signIn(): Promise<{ idToken: string } | null>;
  signOut(): Promise<void>;
}

export class GoogleSignInDataSourceImpl implements GoogleSignInDataSource {
  private configured = false;

  private configure(): void {
    if (this.configured) {
      return;
    }

    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    if (!webClientId) {
      throw new Error('GOOGLE_WEB_CLIENT_ID_MISSING');
    }

    GoogleOneTapSignIn.configure({
      webClientId,
      offlineAccess: false,
      autoSelectOnSignIn: false,
    });
    this.configured = true;
  }

  async signIn(): Promise<{ idToken: string } | null> {
    this.configure();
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

    return { idToken: response.data.idToken };
  }

  async signOut(): Promise<void> {
    this.configure();
    await GoogleOneTapSignIn.signOut();
  }
}
