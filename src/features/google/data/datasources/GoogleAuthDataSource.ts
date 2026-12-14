
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GoogleAccount } from '../../domain/entities/GoogleAccount';
import type {
  GoogleIdentityDataSource,
  GoogleIdentitySession,
} from '@/core/data/GoogleIdentityDataSource';

export interface GoogleAuthDataSource {
  restoreSession(): Promise<GoogleAccount | null>;
  signIn(): Promise<GoogleAccount | null>;
  signOut(): Promise<void>;
}

const STORAGE_KEY = 'google-auth.connected-account.v1';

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

function mapSessionToAccount(
  session: GoogleIdentitySession,
  connectedAt: number = Date.now(),
): GoogleAccount {
  const user = session.user;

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
  constructor(
    private readonly googleIdentityDataSource: GoogleIdentityDataSource,
  ) {}

  async restoreSession(): Promise<GoogleAccount | null> {
    const session = this.googleIdentityDataSource.restoreSession();

    if (!session) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return null;
    }

    const storedAccount = await this.readStoredAccount();

    const connectedAt =
      storedAccount?.id === session.user.id
        ? storedAccount.connectedAt
        : Date.now();

    const account = mapSessionToAccount(session, connectedAt);

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(account));

    return account;
  }

  async signIn(): Promise<GoogleAccount | null> {
    const session = await this.googleIdentityDataSource.signIn();

    if (!session) {
      return null;
    }

    const account = mapSessionToAccount(session);

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(account));

    return account;
  }

  async signOut(): Promise<void> {
    try {
      await this.googleIdentityDataSource.signOut();
    } finally {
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
