import { useCallback, useState, useSyncExternalStore } from 'react';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

const GOOGLE_DRIVE_PERMISSION_REQUIRED = 'GOOGLE_DRIVE_PERMISSION_REQUIRED';

export function useStartupRecoveryViewModel() {
    const {
        appReadinessGate,
        requestGoogleDriveAccess,
        retryStartupRecovery,
        adoptLegacyLocalData: adoptLegacyLocalDataUseCase,
    } = useAppDependencies();

    const readiness = useSyncExternalStore(
        appReadinessGate.subscribe,
        appReadinessGate.getSnapshot,
        appReadinessGate.getSnapshot,
    );

    const [isRequestingDriveAccess, setIsRequestingDriveAccess] =
        useState(false);
    const [isRetrying, setIsRetrying] = useState(false);
    const [isAdoptingLegacyData, setIsAdoptingLegacyData] =
        useState(false);
    const [message, setMessage] = useState<string | null>(null);

    const isDrivePermissionRequired =
        readiness.phase === 'RESTORE_PENDING' &&
        readiness.reason === GOOGLE_DRIVE_PERMISSION_REQUIRED;

    const isRestoring = readiness.phase === 'RESTORING';
    const pendingReason =
        readiness.phase === 'RESTORE_PENDING'
            ? readiness.reason
            : null;
    const isChecking =
        readiness.phase === 'CHECKING_LOCAL_DATA' ||
        pendingReason === 'AUTHENTICATED_SESSION_RECOVERY_IN_PROGRESS' ||
        pendingReason === 'STARTUP_RECOVERY_IN_PROGRESS' ||
        pendingReason === 'STARTUP_RECOVERY_RETRY_IN_PROGRESS' ||
        pendingReason === 'REMOTE_BACKUP_DISCOVERY_IN_PROGRESS';

    const requestDrivePermission = useCallback(async (): Promise<void> => {
        if (isRequestingDriveAccess || isRetrying) {
            return;
        }

        setMessage(null);
        setIsRequestingDriveAccess(true);

        try {
            const granted = await requestGoogleDriveAccess();

            if (!granted) {
                setMessage(
                    'Google Drive permission was not granted. Your local data has not been changed.',
                );
                return;
            }

            setIsRetrying(true);
            await retryStartupRecovery();
        } catch (cause) {
            console.error('[RECOVERY_UI][DRIVE_PERMISSION_FAILED]', cause);
            setMessage(
                'We could not authorize Google Drive. Check your connection and try again.',
            );
        } finally {
            setIsRequestingDriveAccess(false);
            setIsRetrying(false);
        }
    }, [
        isRequestingDriveAccess,
        isRetrying,
        requestGoogleDriveAccess,
        retryStartupRecovery,
    ]);

    const retryRecovery = useCallback(async (): Promise<void> => {
        if (isRequestingDriveAccess || isRetrying) {
            return;
        }

        setMessage(null);
        setIsRetrying(true);

        try {
            await retryStartupRecovery();
        } catch (cause) {
            console.error('[RECOVERY_UI][RETRY_FAILED]', cause);
            setMessage(
                'Recovery could not be completed. Your local data remains protected. Please try again.',
            );
        } finally {
            setIsRetrying(false);
        }
    }, [isRequestingDriveAccess, isRetrying, retryStartupRecovery]);

    const adoptLocalData = useCallback(async (): Promise<void> => {
        if (isRequestingDriveAccess || isRetrying || isAdoptingLegacyData) {
            return;
        }

        setMessage(null);
        setIsAdoptingLegacyData(true);

        try {
            const result = await adoptLegacyLocalDataUseCase({
                confirmed: true,
            });

            if (result.status !== 'ADOPTED') {
                setMessage(
                    'Your existing ledger could not be adopted. Please try again.',
                );
            }
        } catch (cause) {
            console.error('[RECOVERY_UI][LOCAL_DATA_ADOPTION_FAILED]', cause);

            setMessage(
                'Could not confirm ownership of your local ledger. Your financial records have not been overwritten.',
            );
        } finally {
            setIsAdoptingLegacyData(false);
        }
    }, [
        isRequestingDriveAccess,
        isRetrying,
        isAdoptingLegacyData,
        adoptLegacyLocalDataUseCase,
    ]);

    return {
        readiness,
        isDrivePermissionRequired,
        isChecking,
        isRestoring,
        isBusy:
            isChecking ||
            isRestoring ||
            isRequestingDriveAccess ||
            isRetrying ||
            isAdoptingLegacyData,
        isRequestingDriveAccess,
        isRetrying,
        isAdoptingLegacyData,
        message,
        requestDrivePermission,
        retryRecovery,
        adoptLocalData,
    };
}
