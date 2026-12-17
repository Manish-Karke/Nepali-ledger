export type ClaimLocalDataOwnerResult =
    | 'CLAIMED'
    | 'ALREADY_OWNED_BY_SAME_ACCOUNT'
    | 'OWNED_BY_DIFFERENT_ACCOUNT';

/**
 * Persists the Google account that owns the single local SQLite database.
 * The stored identifier must be the stable Google account ID, never a
 * Firebase UID, email address, or display name.
 */
export interface LocalDataOwnershipRepository {
    findOwnerGoogleAccountId(): Promise<string | null>;

    /**
     * Sets the owner only when no owner has been stored previously.
     * This operation must never overwrite an existing owner.
     */
    claimOwnerGoogleAccountId(
        googleAccountId: string,
    ): Promise<ClaimLocalDataOwnerResult>;
}
