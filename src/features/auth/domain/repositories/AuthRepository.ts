import type { AuthUser } from '../entities/AuthUser';

export interface AuthRepository {
  signInWithGoogle(): Promise<AuthUser>;
  signOut(): Promise<void>;
  getCurrentUser(): AuthUser | null;
  observeAuthState(listener: (user: AuthUser | null) => void): () => void;
}
