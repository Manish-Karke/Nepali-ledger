
import type { GoogleAccount } from
    '@/features/google/domain/entities/GoogleAccount';

import type { ConnectivityRepository } from
    '@/core/network/domain/repositories/ConnectivityRepository';

import type {
    SpreadsheetBackupSettings,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

import type {
    SpreadsheetSyncResult,
} from '../../domain/types/SpreadsheetSyncResult';

/* -------------------------------------------------------------------------- */
/* Dependencies                                                               */
/* -------------------------------------------------------------------------- */

export interface SpreadsheetBackupStatusSnapshot {
    account: GoogleAccount | null;
    settings: SpreadsheetBackupSettings | null;
}

export interface SpreadsheetBackupStatusReader {
    execute(): Promise<SpreadsheetBackupStatusSnapshot>;
}

export interface PendingSpreadsheetSynchronizer {
    execute(): Promise<SpreadsheetSyncResult>;
}

export interface SyncPendingSpreadsheetChangesDependencies {
    getSpreadsheetBackupStatus: SpreadsheetBackupStatusReader;

    syncLedgerToSpreadsheet: PendingSpreadsheetSynchronizer;

    connectivityRepository: ConnectivityRepository;
}

/* -------------------------------------------------------------------------- */
/* Result                                                                     */
/* -------------------------------------------------------------------------- */

export type SyncPendingSpreadsheetChangesResult =
    | {
        status: 'SKIPPED';
        reason:
            | 'OFFLINE'
            | 'GOOGLE_ACCOUNT_NOT_CONNECTED'
            | 'SPREADSHEET_BACKUP_DISABLED';
    }
    | {
        status: 'COMPLETED';
        result: SpreadsheetSyncResult;
    }
    | {
        status: 'FAILED';
        errorCode: string;
    };

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getErrorCode(cause: unknown): string {
    if (cause instanceof Error && cause.message.trim()) {
        return cause.message;
    }

    return 'SPREADSHEET_SYNC_FAILED';
}

/* -------------------------------------------------------------------------- */
/* Use Case                                                                   */
/* -------------------------------------------------------------------------- */

export class SyncPendingSpreadsheetChanges {
    private inFlight:
        Promise<SyncPendingSpreadsheetChangesResult> | null = null;

    private rerunRequested = false;

    constructor(
        private readonly dependencies:
            SyncPendingSpreadsheetChangesDependencies,
    ) {}

    /**
     * Prevents overlapping sync operations.
     *
     * If another transaction requests sync while a sync is active,
     * request another pass after the current pass finishes.
     */
    execute(): Promise<SyncPendingSpreadsheetChangesResult> {
        if (this.inFlight) {
            this.rerunRequested = true;
            return this.inFlight;
        }

        this.inFlight = this.executeUntilIdle();

        return this.inFlight;
    }

    private async executeUntilIdle():
        Promise<SyncPendingSpreadsheetChangesResult> {
        let result: SyncPendingSpreadsheetChangesResult = {
            status: 'SKIPPED',
            reason: 'OFFLINE',
        };

        try {
            do {
                this.rerunRequested = false;

                result = await this.executeOnce();

            } while (this.rerunRequested);

            return result;
        } finally {
            this.inFlight = null;
        }
    }

    private async executeOnce():
        Promise<SyncPendingSpreadsheetChangesResult> {
        try {
            // 1. Check current internet connectivity.
            const network =
                await this.dependencies.connectivityRepository.getStatus();

            if (
                !network.isConnected ||
                network.isInternetReachable === false
            ) {
                console.log('[SHEETS][SYNC_SKIPPED_OFFLINE]');

                return {
                    status: 'SKIPPED',
                    reason: 'OFFLINE',
                };
            }

            // 2. Read the current Google account and backup settings.
            const backupStatus =
                await this.dependencies.getSpreadsheetBackupStatus.execute();

            // 3. Verify Google account connection.
            if (!backupStatus.account) {
                return {
                    status: 'SKIPPED',
                    reason: 'GOOGLE_ACCOUNT_NOT_CONNECTED',
                };
            }

            // 4. Verify explicit backup consent and account ownership.
            if (
                !backupStatus.settings?.enabled ||
                backupStatus.settings.googleAccountId !==
                    backupStatus.account.id
            ) {
                return {
                    status: 'SKIPPED',
                    reason: 'SPREADSHEET_BACKUP_DISABLED',
                };
            }

            // 5. Process the persistent export outbox.
            const result =
                await this.dependencies.syncLedgerToSpreadsheet.execute();

            console.log('[SHEETS][SYNC_RESULT]', result);

            return {
                status: 'COMPLETED',
                result,
            };
        } catch (cause) {
            const errorCode = getErrorCode(cause);

            console.error(
                '[SHEETS][SYNC_FAILED]',
                errorCode,
            );

            return {
                status: 'FAILED',
                errorCode,
            };
        }
    }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createSyncPendingSpreadsheetChanges(
    dependencies: SyncPendingSpreadsheetChangesDependencies,
): SyncPendingSpreadsheetChanges {
    return new SyncPendingSpreadsheetChanges(dependencies);
}
