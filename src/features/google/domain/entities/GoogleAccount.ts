/**
 * Google identity metadata for the account currently connected to the app.
 *
 * OAuth access tokens and ID tokens deliberately do not belong in this entity.
 */
export interface GoogleAccount {
  /** Stable Google account identifier. Do not use email as the primary ID. */
  id: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
  connectedAt: number;
}
