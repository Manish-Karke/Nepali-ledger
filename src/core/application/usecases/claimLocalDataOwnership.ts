import type {
    ClaimLocalDataOwnerResult,
    LocalDataOwnershipRepository,
} from '../../domain/repositories/LocalDataOwnershipRepository';

type Dependencies = {
    localDataOwnershipRepository: LocalDataOwnershipRepository;
};

/**
 * Claims an unowned local database for a Google account.
 *
 * Call only after a completed backup restore, a confirmed no-backup decision
 * for an empty database, or an explicit user decision to adopt legacy data.
 */
export function createClaimLocalDataOwnershipUseCase(
    dependencies: Dependencies,
) {
    return (googleAccountId: string): Promise<ClaimLocalDataOwnerResult> =>
        dependencies.localDataOwnershipRepository
            .claimOwnerGoogleAccountId(googleAccountId);
}
