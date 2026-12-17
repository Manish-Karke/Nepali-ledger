import { useCallback, useRef, useState, useSyncExternalStore } from 'react';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

export function useCreateBackupV2ViewModel() {
    const {
        appReadinessGate,
        createBackupV2,
        ledgerId,
    } = useAppDependencies();

    const readiness = useSyncExternalStore(
        appReadinessGate.subscribe,
        appReadinessGate.getSnapshot,
        appReadinessGate.getSnapshot,
    );

    const [isCreating, setIsCreating] = useState(false);
    const [hasCompleted, setHasCompleted] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const inFlightRef = useRef(false);

    const canCreate = readiness.phase === 'READY' && !isCreating;

    const createFullRecoveryBackup = useCallback(async (): Promise<void> => {
        if (inFlightRef.current) {
            return;
        }

        // Read the current value at click time as well. A stale rendered
        // readiness value must never bypass the dependency-level guard.
        const currentReadiness = appReadinessGate.getSnapshot();
        if (currentReadiness.phase !== 'READY') {
            setError('APP_NOT_READY: startup recovery must finish first.');
            return;
        }

        if (!ledgerId.trim()) {
            setError('LEDGER_ID_REQUIRED');
            return;
        }

        inFlightRef.current = true;
        setIsCreating(true);
        setHasCompleted(false);
        setError(null);

        try {
            console.log('[BACKUP_V2][CREATE_STARTED]', { ledgerId });

            const result = await createBackupV2({ ledgerId });

            console.log('[BACKUP_V2][CREATE_SUCCEEDED]', result);
            setHasCompleted(true);
        } catch (cause: unknown) {
            const message = cause instanceof Error
                ? cause.message
                : 'BACKUP_V2_CREATE_FAILED';

            console.error('[BACKUP_V2][CREATE_FAILED]', cause);
            setError(message);
        } finally {
            inFlightRef.current = false;
            setIsCreating(false);
        }
    }, [appReadinessGate, createBackupV2, ledgerId]);

    return {
        readiness,
        canCreate,
        isCreating,
        hasCompleted,
        error,
        createFullRecoveryBackup,
    };
}
