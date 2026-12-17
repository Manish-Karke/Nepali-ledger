import type { LocalDataOwnershipDataSource } from '../datasources/LocalDataOwnershipDataSource';
import type {
    ClaimLocalDataOwnerResult,
    LocalDataOwnershipRepository,
} from '../../domain/repositories/LocalDataOwnershipRepository';

export class LocalDataOwnershipRepositoryImpl
implements LocalDataOwnershipRepository {
    constructor(
        private readonly dataSource: LocalDataOwnershipDataSource,
    ) {}

    findOwnerGoogleAccountId(): Promise<string | null> {
        return this.dataSource.findOwnerGoogleAccountId();
    }

    async claimOwnerGoogleAccountId(
        googleAccountId: string,
    ): Promise<ClaimLocalDataOwnerResult> {
        this.validateGoogleAccountId(googleAccountId);

        const inserted = await this.dataSource.insertOwnerIfAbsent(
            googleAccountId,
        );

        // Read back the persisted value. The INSERT is atomic, and this
        // comparison also handles concurrent claim attempts safely.
        const persistedOwner =
            await this.dataSource.findOwnerGoogleAccountId();

        if (persistedOwner === null) {
            throw new Error('LOCAL_DATA_OWNER_CLAIM_FAILED');
        }

        if (persistedOwner !== googleAccountId) {
            return 'OWNED_BY_DIFFERENT_ACCOUNT';
        }

        return inserted
            ? 'CLAIMED'
            : 'ALREADY_OWNED_BY_SAME_ACCOUNT';
    }

    private validateGoogleAccountId(googleAccountId: string): void {
        if (
            typeof googleAccountId !== 'string' ||
            googleAccountId.trim().length === 0
        ) {
            throw new Error('GOOGLE_ACCOUNT_ID_REQUIRED');
        }
    }
}
