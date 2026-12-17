/**
 * Coordinates whether financial writes and cloud synchronization are safe
 * while the app classifies local data and optionally restores a remote backup.
 *
 * Reads are intentionally not gated here. The UI may continue rendering the
 * app shell while recovery is pending; callers use this gate only to protect
 * financial mutations and cloud synchronization.
 */

export type AppReadinessSource =
    | 'LOCAL_DATA'
    | 'BACKUP_RESTORED'
    | 'NO_REMOTE_BACKUP';

export type AppReadinessSnapshot =
    | {
          phase: 'CHECKING_LOCAL_DATA';
          canWrite: false;
          canSynchronize: false;
      }
    | {
          phase: 'RESTORE_PENDING';
          canWrite: false;
          canSynchronize: false;
          reason: string;
      }
    | {
          phase: 'RESTORING';
          canWrite: false;
          canSynchronize: false;
      }
    | {
          phase: 'READY';
          canWrite: true;
          canSynchronize: true;
          source: AppReadinessSource;
      };

export interface AppReadinessGate {
    /** Stable snapshot getter, suitable for useSyncExternalStore. */
    getSnapshot(): AppReadinessSnapshot;

    /** Subscribe to state changes. Returns an unsubscribe callback. */
    subscribe(listener: () => void): () => void;

    /** Move into a retryable, write-locked recovery state. */
    markRestorePending(reason: string): void;

    /** Indicate that a validated backup is currently being imported. */
    markRestoring(): void;

    /** Unlock writes and synchronization after recovery classification succeeds. */
    markReady(source: AppReadinessSource): void;

    /** Returns whether cloud synchronization is currently permitted. */
    canSynchronize(): boolean;

    /** Throws when a financial mutation must not be started. */
    assertCanWrite(): void;
}

export class AppWritesBlockedError extends Error {
    readonly code = 'APP_WRITES_BLOCKED_DURING_RECOVERY';

    constructor(readonly phase: AppReadinessSnapshot['phase']) {
        super(`Financial writes are blocked while app readiness is ${phase}.`);
        this.name = 'AppWritesBlockedError';
    }
}

const INITIAL_SNAPSHOT: AppReadinessSnapshot = {
    phase: 'CHECKING_LOCAL_DATA',
    canWrite: false,
    canSynchronize: false,
};

/**
 * Factory keeps the gate framework-agnostic and easy to inject into use cases,
 * repositories' orchestration, and presentation-level startup coordination.
 */
export function createAppReadinessGate(): AppReadinessGate {
    let snapshot: AppReadinessSnapshot = INITIAL_SNAPSHOT;
    const listeners = new Set<() => void>();

    const publish = (nextSnapshot: AppReadinessSnapshot): void => {
        snapshot = nextSnapshot;

        // Iterate over a copy so listeners may safely unsubscribe while notified.
        for (const listener of [...listeners]) {
            listener();
        }
    };

    return {
        getSnapshot: () => snapshot,

        subscribe: (listener) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },

        markRestorePending: (reason) => {
            publish({
                phase: 'RESTORE_PENDING',
                canWrite: false,
                canSynchronize: false,
                reason,
            });
        },

        markRestoring: () => {
            publish({
                phase: 'RESTORING',
                canWrite: false,
                canSynchronize: false,
            });
        },

        markReady: (source) => {
            publish({
                phase: 'READY',
                canWrite: true,
                canSynchronize: true,
                source,
            });
        },

        canSynchronize: () => snapshot.canSynchronize,

        assertCanWrite: () => {
            if (!snapshot.canWrite) {
                throw new AppWritesBlockedError(snapshot.phase);
            }
        },
    };
}
