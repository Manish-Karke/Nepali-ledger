import type { GoogleAccount } from '../entities/GoogleAccount';

export interface GoogleAuthRepository {
  /** Restore the native Google session, if one is still available. */
  getConnectedAccount(): Promise<GoogleAccount | null>;

  /** Open Google account selection and connect the selected account. */
  connect(): Promise<GoogleAccount | null>;

  /** Sign out from Google and remove the locally cached account metadata. */
  disconnect(): Promise<void>;
}
