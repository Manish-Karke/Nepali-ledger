import type { AppReadinessGate } from '@/application/services/AppReadinessGate';
import type {
    ClaimLocalDataOwnerResult,
} from '../../domain/repositories/LocalDataOwnershipRepository';
import type {
    LocalDataOwnershipResolution,
    ResolveLocalDataOwnershipInput,
} from './resolveLocalDataOwnership';

type RestoreBackupV2Outcome =
    | { status: 'NO_V2_BACKUP' }
    | { status: 'RESTORED' };

type RestoreBackupV2 = (input: {
    ledgerId: string;
    onRestoreStarting?: () => void;
}) => Promise<RestoreBackupV2Outcome>;

type StartupRecoveryUser = unknown;

type StartupRecoveryResult =
    | {
        status: 'READY';
        source: 'LOCAL_DATA' | 'BACKUP_RESTORED' | 'NO_REMOTE_BACKUP';
    }
    | { status: 'GOOGLE_DRIVE_PERMISSION_REQUIRED' }
    | { status: 'AUTHENTICATION_REQUIRED' }
    | { status: 'IDENTITY_MISMATCH' }
    | { status: 'LEGACY_DATA_REQUIRES_CONFIRMATION' }
    | { status: 'LOCAL_DATA_OWNED_BY_DIFFERENT_ACCOUNT' }
    | { status: 'LEGACY_V1_BACKUP_REQUIRES_RESTORE' }
    | { status: 'OWNERSHIP_CONFLICT' }
    | { status: 'SUPERSEDED' };

type Dependencies = {
    ledgerId: string;
    readinessGate: AppReadinessGate;
    getCurrentUser: () => StartupRecoveryUser | null;
    getAuthenticatedGoogleAccountId: (user: StartupRecoveryUser | null) => string | null;
    getCurrentAuthenticatedGoogleAccountId: () => string | null;
    getNativeGoogleAccountId: () => string | null;
    resolveLocalDataOwnership: (
        input: ResolveLocalDataOwnershipInput,
    ) => Promise<LocalDataOwnershipResolution>;
    claimLocalDataOwnership: (
        googleAccountId: string,
    ) => Promise<ClaimLocalDataOwnerResult>;
    restoreBackupV2: RestoreBackupV2;
    findLegacySpreadsheet: () => Promise<unknown | null>;
    onRestoreOperationStateChange?: (inProgress: boolean) => void;
    hasGoogleDriveAccess: () => boolean;
};

export interface StartupRecoveryUseCase {
    run(user: StartupRecoveryUser | null): Promise<StartupRecoveryResult>;
    retry(): Promise<StartupRecoveryResult>;
    resolveCurrent(): Promise<LocalDataOwnershipResolution | null>;
    adoptLegacyLocalData(input: {
        confirmed: boolean;
    }): Promise<{ status: 'ADOPTED' } | { status: 'NOT_ADOPTED' }>;
    isRestoreInProgress(): boolean;
}

/**
 * Owns the startup recovery policy for the local financial database.
 *
 * It verifies the Firebase Google provider ID against the native Google
 * session, classifies local ownership, restores only into an eligible empty
 * database, claims ownership only after a successful import, and unlocks the
 * app readiness gate only after the full sequence succeeds.
 */
export function createStartupRecoveryUseCase(
    dependencies: Dependencies,
): StartupRecoveryUseCase {
    let recoveryRevision = 0;
    let restoreInProgress = false;

    const isCurrentRecovery = (revision: number): boolean =>
        revision === recoveryRevision;

    const isCurrentGoogleIdentity = (googleAccountId: string): boolean =>
        dependencies.getCurrentAuthenticatedGoogleAccountId() === googleAccountId &&
        dependencies.getNativeGoogleAccountId() === googleAccountId;

    const markPending = (reason: string): void => {
        dependencies.readinessGate.markRestorePending(reason);
    };

    const claimOwnershipAndUnlock = async (
        googleAccountId: string,
        source: 'BACKUP_RESTORED' | 'NO_REMOTE_BACKUP',
        revision: number,
    ): Promise<StartupRecoveryResult> => {
        if (!isCurrentRecovery(revision)) {
            return { status: 'SUPERSEDED' };
        }

        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_CHANGED_DURING_RECOVERY');
            return { status: 'IDENTITY_MISMATCH' };
        }

        const claimResult = await dependencies.claimLocalDataOwnership(
            googleAccountId,
        );

        if (!isCurrentRecovery(revision)) {
            return { status: 'SUPERSEDED' };
        }

        if (claimResult === 'OWNED_BY_DIFFERENT_ACCOUNT') {
            markPending('LOCAL_DATA_OWNERSHIP_CHANGED_DURING_RECOVERY');
            return { status: 'OWNERSHIP_CONFLICT' };
        }

        // The identity must still match after the asynchronous ownership write.
        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_CHANGED_AFTER_OWNERSHIP_CLAIM');
            return { status: 'IDENTITY_MISMATCH' };
        }

        dependencies.readinessGate.markReady(source);

        return { status: 'READY', source };
    };

    const restoreOrResolveNoBackup = async (
        resolution: Extract<
            LocalDataOwnershipResolution,
            { status: 'EMPTY_UNCLAIMED' | 'OWNED_BY_CURRENT_ACCOUNT' }
        >,
        googleAccountId: string,
        revision: number,
    ): Promise<StartupRecoveryResult> => {
        if (!isCurrentRecovery(revision)) {
            return { status: 'SUPERSEDED' };
        }

        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_CHANGED_BEFORE_REMOTE_RESTORE');
            return { status: 'IDENTITY_MISMATCH' };
        }

        markPending('REMOTE_BACKUP_DISCOVERY_IN_PROGRESS');
        restoreInProgress = true;
        dependencies.onRestoreOperationStateChange?.(true);

        let restoreResult: RestoreBackupV2Outcome;

        try {
            if (!dependencies.hasGoogleDriveAccess()) {
                markPending('GOOGLE_DRIVE_PERMISSION_REQUIRED');

                return {
                    status: 'GOOGLE_DRIVE_PERMISSION_REQUIRED',
                };
            }
            restoreResult = await dependencies.restoreBackupV2({
                ledgerId: dependencies.ledgerId,
                onRestoreStarting: () => {
                    if (!isCurrentRecovery(revision)) {
                        throw new Error(
                            'STARTUP_RECOVERY_SUPERSEDED_BEFORE_IMPORT',
                        );
                    }

                    if (!isCurrentGoogleIdentity(googleAccountId)) {
                        throw new Error(
                            'GOOGLE_IDENTITY_CHANGED_BEFORE_IMPORT',
                        );
                    }

                    dependencies.readinessGate.markRestoring();
                },
            });
        } finally {
            restoreInProgress = false;
            dependencies.onRestoreOperationStateChange?.(false);
        }

        if (!isCurrentRecovery(revision)) {
            return { status: 'SUPERSEDED' };
        }

        if (restoreResult.status === 'RESTORED') {
            // Import has committed atomically. Ownership is claimed afterwards;
            // READY is never published before both operations succeed.
            return claimOwnershipAndUnlock(
                googleAccountId,
                'BACKUP_RESTORED',
                revision,
            );
        }

        // NO_V2_BACKUP is not proof that the legacy V1 workbook is absent.
        // This lookup must throw on permission, auth, or network failures.
        const legacySpreadsheet = await dependencies.findLegacySpreadsheet();

        if (!isCurrentRecovery(revision)) {
            return { status: 'SUPERSEDED' };
        }

        if (legacySpreadsheet) {
            markPending(
                'LEGACY_V1_BACKUP_FOUND_RESTORE_OR_MIGRATE_BEFORE_CONTINUING',
            );
            return { status: 'LEGACY_V1_BACKUP_REQUIRES_RESTORE' };
        }

        // No V2 snapshot and no legacy workbook were found. Only an empty
        // database can be classified as having no remote backup.
        if (resolution.status === 'EMPTY_UNCLAIMED') {
            return claimOwnershipAndUnlock(
                googleAccountId,
                'NO_REMOTE_BACKUP',
                revision,
            );
        }

        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_CHANGED_DURING_BACKUP_DISCOVERY');
            return { status: 'IDENTITY_MISMATCH' };
        }

        dependencies.readinessGate.markReady('NO_REMOTE_BACKUP');
        return { status: 'READY', source: 'NO_REMOTE_BACKUP' };
    };

    const run = async (
        user: StartupRecoveryUser | null,
    ): Promise<StartupRecoveryResult> => {
        const revision = ++recoveryRevision;

        markPending(
            user
                ? 'STARTUP_RECOVERY_IN_PROGRESS'
                : 'AUTHENTICATION_REQUIRED',
        );

        if (!user) {
            return { status: 'AUTHENTICATION_REQUIRED' };
        }

        try {
            const authenticatedGoogleAccountId =
                dependencies.getAuthenticatedGoogleAccountId(user);
            const googleSessionAccountId =
                dependencies.getNativeGoogleAccountId();

            const resolution = await dependencies.resolveLocalDataOwnership({
                ledgerId: dependencies.ledgerId,
                authenticatedGoogleAccountId,
                googleSessionAccountId,
            });

            if (!isCurrentRecovery(revision)) {
                return { status: 'SUPERSEDED' };
            }

            console.log('[APP][LOCAL_DATA_OWNERSHIP_RESOLVED]', {
                status: resolution.status,
                readiness: dependencies.readinessGate.getSnapshot(),
            });

            switch (resolution.status) {
                case 'IDENTITY_MISMATCH':
                    markPending('GOOGLE_IDENTITY_MISMATCH');
                    return { status: 'IDENTITY_MISMATCH' };

                case 'OWNED_BY_DIFFERENT_ACCOUNT':
                    markPending('LOCAL_DATA_OWNED_BY_DIFFERENT_ACCOUNT');
                    return {
                        status: 'LOCAL_DATA_OWNED_BY_DIFFERENT_ACCOUNT',
                    };

                case 'LEGACY_UNCLAIMED_DATA':
                    // Existing financial rows without an owner marker must
                    // never be auto-claimed on a fresh sign-in.
                    markPending(
                        'LEGACY_LOCAL_DATA_REQUIRES_EXPLICIT_OWNERSHIP_CONFIRMATION',
                    );
                    return {
                        status: 'LEGACY_DATA_REQUIRES_CONFIRMATION',
                    };

                case 'OWNED_BY_CURRENT_ACCOUNT':
                    if (resolution.inspection.hasUserData) {
                        if (!isCurrentGoogleIdentity(resolution.ownerGoogleAccountId)) {
                            markPending(
                                'GOOGLE_IDENTITY_CHANGED_DURING_LOCAL_DATA_CHECK',
                            );
                            return { status: 'IDENTITY_MISMATCH' };
                        }

                        dependencies.readinessGate.markReady('LOCAL_DATA');
                        return { status: 'READY', source: 'LOCAL_DATA' };
                    }

                    return restoreOrResolveNoBackup(
                        resolution,
                        resolution.ownerGoogleAccountId,
                        revision,
                    );

                case 'EMPTY_UNCLAIMED': {
                    if (!authenticatedGoogleAccountId) {
                        markPending('FIREBASE_GOOGLE_PROVIDER_ID_MISSING');
                        return { status: 'IDENTITY_MISMATCH' };
                    }

                    return restoreOrResolveNoBackup(
                        resolution,
                        authenticatedGoogleAccountId,
                        revision,
                    );
                }

                default: {
                    const unreachableResolution: never = resolution;
                    throw new Error(
                        `UNSUPPORTED_LOCAL_DATA_OWNERSHIP_STATUS:${String(unreachableResolution)}`,
                    );
                }
            }
        } catch (cause) {
            if (isCurrentRecovery(revision)) {
                // A network/auth/permission/SQLite error is never converted
                // into EMPTY_UNCLAIMED or NO_REMOTE_BACKUP.
                markPending('STARTUP_RECOVERY_FAILED_RETRY_REQUIRED');
            }

            throw cause;
        }
    };

    const resolveCurrent = async (): Promise<LocalDataOwnershipResolution | null> => {
        const user = dependencies.getCurrentUser();

        if (!user) {
            return null;
        }

        return dependencies.resolveLocalDataOwnership({
            ledgerId: dependencies.ledgerId,
            authenticatedGoogleAccountId:
                dependencies.getAuthenticatedGoogleAccountId(user),
            googleSessionAccountId:
                dependencies.getNativeGoogleAccountId(),
        });
    };

    const adoptLegacyLocalData = async (input: {
        confirmed: boolean;
    }): Promise<{ status: 'ADOPTED' } | { status: 'NOT_ADOPTED' }> => {
        if (!input.confirmed) {
            return { status: 'NOT_ADOPTED' };
        }

        const revision = ++recoveryRevision;
        markPending('LEGACY_LOCAL_DATA_ADOPTION_IN_PROGRESS');

        const user = dependencies.getCurrentUser();
        if (!user) {
            markPending('AUTHENTICATION_REQUIRED');
            throw new Error('AUTHENTICATION_REQUIRED');
        }

        const googleAccountId =
            dependencies.getAuthenticatedGoogleAccountId(user);

        if (
            !googleAccountId ||
            !isCurrentGoogleIdentity(googleAccountId)
        ) {
            markPending('GOOGLE_IDENTITY_MISMATCH');
            throw new Error('GOOGLE_IDENTITY_MISMATCH');
        }

        const resolution = await dependencies.resolveLocalDataOwnership({
            ledgerId: dependencies.ledgerId,
            authenticatedGoogleAccountId: googleAccountId,
            googleSessionAccountId: dependencies.getNativeGoogleAccountId(),
        });

        if (!isCurrentRecovery(revision)) {
            return { status: 'NOT_ADOPTED' };
        }

        if (resolution.status !== 'LEGACY_UNCLAIMED_DATA') {
            markPending('LEGACY_DATA_NOT_AVAILABLE_FOR_ADOPTION');
            throw new Error('LEGACY_DATA_NOT_AVAILABLE_FOR_ADOPTION');
        }

        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_MISMATCH');
            throw new Error('GOOGLE_IDENTITY_MISMATCH');
        }

        const claimResult = await dependencies.claimLocalDataOwnership(
            googleAccountId,
        );

        if (!isCurrentRecovery(revision)) {
            return { status: 'NOT_ADOPTED' };
        }

        if (claimResult === 'OWNED_BY_DIFFERENT_ACCOUNT') {
            markPending('LOCAL_DATA_OWNERSHIP_CONFLICT');
            throw new Error('LOCAL_DATA_OWNERSHIP_CONFLICT');
        }

        if (!isCurrentGoogleIdentity(googleAccountId)) {
            markPending('GOOGLE_IDENTITY_CHANGED_AFTER_ADOPTION');
            throw new Error('GOOGLE_IDENTITY_CHANGED_AFTER_ADOPTION');
        }

        dependencies.readinessGate.markReady('LOCAL_DATA');
        return { status: 'ADOPTED' };
    };

    return {
        run,
        retry: () => run(dependencies.getCurrentUser()),
        resolveCurrent,
        adoptLegacyLocalData,
        isRestoreInProgress: () => restoreInProgress,
    };
}
