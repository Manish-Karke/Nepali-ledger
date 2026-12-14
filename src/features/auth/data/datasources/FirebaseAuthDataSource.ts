import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
  type User,
} from 'firebase/auth';

import { getFirebaseAuth } from '@/core/firebase/firebaseAuth';
import type { AuthUser } from '../../domain/entities/AuthUser';

export interface FirebaseAuthDataSource {
  signInWithGoogleIdToken(idToken: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  getCurrentUser(): AuthUser | null;
  observeAuthState(listener: (user: AuthUser | null) => void): () => void;
}

function mapUser(user: User): AuthUser {
  const googleProvider = user.providerData.find(
    (provider) => provider.providerId === GoogleAuthProvider.PROVIDER_ID,
  );

  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    googleAccountId: googleProvider?.uid ?? null,
  };
}

export class FirebaseAuthDataSourceImpl implements FirebaseAuthDataSource {
  async signInWithGoogleIdToken(idToken: string): Promise<AuthUser> {
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(getFirebaseAuth(), credential);
    return mapUser(result.user);
  }

  async signOut(): Promise<void> {
    await signOut(getFirebaseAuth());
  }

  getCurrentUser(): AuthUser | null {
    const user = getFirebaseAuth().currentUser;
    return user ? mapUser(user) : null;
  }

  observeAuthState(
    listener: (user: AuthUser | null) => void,
  ): () => void {
    return onAuthStateChanged(getFirebaseAuth(), (user) => {
      listener(user ? mapUser(user) : null);
    });
  }
}
