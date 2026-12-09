import type { AuthUser } from '../../domain/entities/AuthUser';
import type { AuthRepository } from '../../domain/repositories/AuthRepository';
import type {
  FirebaseAuthDataSource,
} from '../datasources/FirebaseAuthDataSource';
import type {
  GoogleSignInDataSource,
} from '../datasources/GoogleSignInDataSource';

export class FirebaseAuthRepositoryImpl implements AuthRepository {
  constructor(
    private readonly firebaseAuthDataSource: FirebaseAuthDataSource,
    private readonly googleSignInDataSource: GoogleSignInDataSource,
  ) {}

  async signInWithGoogle(): Promise<AuthUser> {
    const googleResult = await this.googleSignInDataSource.signIn();
    if (!googleResult) {
      throw new Error('GOOGLE_SIGN_IN_CANCELLED');
    }

    return this.firebaseAuthDataSource.signInWithGoogleIdToken(
      googleResult.idToken,
    );
  }

  async signOut(): Promise<void> {
    await Promise.all([
      this.firebaseAuthDataSource.signOut(),
      this.googleSignInDataSource.signOut(),
    ]);
  }

  getCurrentUser(): AuthUser | null {
    return this.firebaseAuthDataSource.getCurrentUser();
  }

  observeAuthState(
    listener: (user: AuthUser | null) => void,
  ): () => void {
    return this.firebaseAuthDataSource.observeAuthState(listener);
  }
}
