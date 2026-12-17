import type {
    LocalDataInspection,
    SqliteLocalDataInspector,
} from '../../database/datasources/SqliteLocalDataInspector';
import type { LocalDataOwnershipRepository } from '../../domain/repositories/LocalDataOwnershipRepository';

export type LocalDataOwnershipResolution =
    | {
        status: 'IDENTITY_MISMATCH';
        authenticatedGoogleAccountId: string | null;
        googleSessionAccountId: string | null;
    }
    | {
        status: 'EMPTY_UNCLAIMED';
        inspection: LocalDataInspection;
    }
    | {
        status: 'LEGACY_UNCLAIMED_DATA';
        inspection: LocalDataInspection;
    }
    | {
        status: 'OWNED_BY_CURRENT_ACCOUNT';
        ownerGoogleAccountId: string;
        inspection: LocalDataInspection;
    }
    | {
        status: 'OWNED_BY_DIFFERENT_ACCOUNT';
        ownerGoogleAccountId: string;
        inspection: LocalDataInspection;
    };

type Dependencies = {
    localDataInspector: Pick<SqliteLocalDataInspector, 'inspect'>;
    localDataOwnershipRepository: Pick<
        LocalDataOwnershipRepository,
        'findOwnerGoogleAccountId'
    >;
};

export type ResolveLocalDataOwnershipInput = {
    ledgerId: string;
    authenticatedGoogleAccountId: string | null;
    googleSessionAccountId: string | null;
};

/**
 * Classifies local records only after confirming both authentication layers
 * refer to the same stable Google account ID.
 *
 * This use case never claims ownership, restores data, or unlocks writes.
 */
export function createResolveLocalDataOwnershipUseCase(
    dependencies: Dependencies,
) {
    return async (
        input: ResolveLocalDataOwnershipInput,
    ): Promise<LocalDataOwnershipResolution> => {
        const authenticatedId = input.authenticatedGoogleAccountId;
        const sessionId = input.googleSessionAccountId;

        if (
            typeof authenticatedId !== 'string' ||
            authenticatedId.trim().length === 0 ||
            typeof sessionId !== 'string' ||
            sessionId.trim().length === 0 ||
            authenticatedId !== sessionId
        ) {
            return {
                status: 'IDENTITY_MISMATCH',
                authenticatedGoogleAccountId: authenticatedId,
                googleSessionAccountId: sessionId,
            };
        }

        const inspection = await dependencies.localDataInspector.inspect(
            input.ledgerId,
        );
        const ownerGoogleAccountId =
            await dependencies.localDataOwnershipRepository
                .findOwnerGoogleAccountId();

        if (ownerGoogleAccountId === null) {
            return {
                status: inspection.hasUserData
                    ? 'LEGACY_UNCLAIMED_DATA'
                    : 'EMPTY_UNCLAIMED',
                inspection,
            };
        }

        if (ownerGoogleAccountId === authenticatedId) {
            return {
                status: 'OWNED_BY_CURRENT_ACCOUNT',
                ownerGoogleAccountId,
                inspection,
            };
        }

        return {
            status: 'OWNED_BY_DIFFERENT_ACCOUNT',
            ownerGoogleAccountId,
            inspection,
        };
    };
}
