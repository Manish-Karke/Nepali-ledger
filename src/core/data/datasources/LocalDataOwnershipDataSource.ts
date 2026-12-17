export interface LocalDataOwnershipDataSource {
    findOwnerGoogleAccountId(): Promise<string | null>;

    /** Inserts the owner only when the metadata key does not exist. */
    insertOwnerIfAbsent(googleAccountId: string): Promise<boolean>;
}
