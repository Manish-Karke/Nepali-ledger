import {
    GoogleOneTapSignIn,
    isCancelledResponse,
    isErrorWithCode,
    isNoSavedCredentialFoundResponse,
    isSuccessResponse,
    statusCodes,
    type OneTapSuccessData,
} from 'react-native-nitro-google-signin';

/**
 * Google Drive permission used by the spreadsheet backup feature.
 *
 * Keep this as an incremental scope: signing in to Firebase does not
 * automatically request Drive access.
 */
export const GOOGLE_DRIVE_FILE_SCOPE =
    'https://www.googleapis.com/auth/drive.file';

/**
 * The subset of the native Google session that the application needs.
 *
 * `user.id` is Google's stable account identifier. It is not the Firebase UID.
 */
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

function toGoogleIdentitySession(
    data: OneTapSuccessData,
): GoogleIdentitySession {
    return {
        user: data.user,
        idToken: data.idToken,
        scopes: [...data.scopes],
    };
}

function isUserCancelled(cause: unknown): boolean {
    return (
        isErrorWithCode(cause) &&
        cause.code === statusCodes.SIGN_IN_CANCELLED
    );
}

export class GoogleIdentityDataSourceImpl
    implements GoogleIdentityDataSource
{
    private configured = false;

    /** Configure the native SDK once before using any of its methods. */
    private configure(): void {
        if (this.configured) {
            return;
        }

        const webClientId =
            process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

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

    async signIn(): Promise<GoogleIdentitySession | null> {
        this.configure();
        await GoogleOneTapSignIn.checkPlayServices();

        let response = await GoogleOneTapSignIn.signIn();

        // The low-friction sign-in flow only considers previously authorized
        // accounts. Fall back to the interactive account chooser when needed.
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

        return toGoogleIdentitySession(response.data);
    }

    /**
     * Read the native SDK's persisted session without showing account UI.
     * `getCurrentUser()` is synchronous in react-native-nitro-google-signin.
     */
    restoreSession(): GoogleIdentitySession | null {
        this.configure();

        const currentUser = GoogleOneTapSignIn.getCurrentUser();

        return currentUser
            ? toGoogleIdentitySession(currentUser)
            : null;
    }

    /**
     * Obtain Drive permission only when required. Existing users who have
     * already granted the scope do not see another consent prompt.
     */
    async requestDriveAccess(): Promise<string | null> {
        this.configure();

        const session = this.restoreSession();

        if (!session) {
            throw new Error('GOOGLE_SIGN_IN_REQUIRED');
        }

        if (session.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
            return this.getDriveAccessToken();
        }

        try {
            const authorization =
                await GoogleOneTapSignIn.requestScopes([
                    GOOGLE_DRIVE_FILE_SCOPE,
                ]);

            return authorization.accessToken;
        } catch (cause) {
            // Android reports scope-consent cancellation as a rejected
            // SIGN_IN_CANCELLED error; iOS may return a null access token.
            if (isUserCancelled(cause)) {
                return null;
            }

            throw cause;
        }
    }

    /** Retrieve a token only when the persisted session has Drive permission. */
    async getDriveAccessToken(): Promise<string> {
        this.configure();

        const session = this.restoreSession();

        if (!session) {
            throw new Error('GOOGLE_SIGN_IN_REQUIRED');
        }

        if (!session.scopes.includes(GOOGLE_DRIVE_FILE_SCOPE)) {
            throw new Error('GOOGLE_DRIVE_SCOPE_NOT_GRANTED');
        }

        const tokens = await GoogleOneTapSignIn.getTokens();

        if (!tokens.accessToken) {
            throw new Error('GOOGLE_DRIVE_ACCESS_TOKEN_MISSING');
        }

        return tokens.accessToken;
    }

    async clearCachedAccessToken(accessToken: string): Promise<void> {
        this.configure();

        if (!accessToken.trim()) {
            throw new Error('GOOGLE_ACCESS_TOKEN_REQUIRED');
        }

        await GoogleOneTapSignIn.clearCachedAccessToken(accessToken);
    }

    async signOut(): Promise<void> {
        this.configure();
        await GoogleOneTapSignIn.signOut();
    }
}
