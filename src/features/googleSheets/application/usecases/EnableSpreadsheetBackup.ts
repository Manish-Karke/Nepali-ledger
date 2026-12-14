
import type { Spreadsheet } from '../../domain/entities/Spreadsheet';

import type {
    SpreadsheetBackupSettings,
    SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

import type {
    SpreadsheetSyncResult,
} from '../../domain/types/SpreadsheetSyncResult';

import type {
    GoogleAuthRepository,
} from '@/features/google/domain/repositories/GoogleAuthRepository';

import type {
    CreateUserSpreadsheet,
} from './CreateUserSpreadsheet';

import type {
    ExportLedgerToSpreadsheet,
} from './ExportLedgerToSpreadsheet';

/* -------------------------------------------------------------------------- */
/* Input                                                                      */
/* -------------------------------------------------------------------------- */

export interface EnableSpreadsheetBackupInput {
    ledgerId: string;
    backupConsent: boolean;
}

/* -------------------------------------------------------------------------- */
/* Result                                                                     */
/* -------------------------------------------------------------------------- */

export type EnableSpreadsheetBackupResult =
    | {
        status: 'CANCELLED';
    }
    | {
        status: 'ENABLED';
        spreadsheet: Spreadsheet;
        settings: SpreadsheetBackupSettings;
        initialExport: SpreadsheetSyncResult;
    };

/* -------------------------------------------------------------------------- */
/* Dependencies                                                               */
/* -------------------------------------------------------------------------- */

export interface EnableSpreadsheetBackupDependencies {
    googleAuthRepository: Pick<
        GoogleAuthRepository,
        'getConnectedAccount'
    >;

    backupSettingsRepository: SpreadsheetBackupSettingsRepository;

    createUserSpreadsheet: Pick<
        CreateUserSpreadsheet,
        'execute'
    >;

    exportLedgerToSpreadsheet: Pick<
        ExportLedgerToSpreadsheet,
        'execute'
    >;

    getCurrentTime: () => number;
}

/* -------------------------------------------------------------------------- */
/* Use case                                                                   */
/* -------------------------------------------------------------------------- */

export class EnableSpreadsheetBackup {
    constructor(
        private readonly dependencies: EnableSpreadsheetBackupDependencies,
    ) { }

    async execute(
        input: EnableSpreadsheetBackupInput,
    ): Promise<EnableSpreadsheetBackupResult> {
        const { ledgerId, backupConsent } = input;

        if (!ledgerId.trim()) {
            throw new Error('LEDGER_ID_REQUIRED');
        }
console.log('[SHEETS][ENABLE_BACKUP]', {
    ledgerId,
    backupConsent,
});
        if (!backupConsent) {
            throw new Error('SPREADSHEET_BACKUP_CONSENT_REQUIRED');
        }

        // 1. Ensure a Google account is connected.
        const account =
            await this.dependencies.googleAuthRepository.getConnectedAccount();

        if (!account) {
            throw new Error('GOOGLE_SIGN_IN_REQUIRED');
        }

        // 2. Read previous backup settings for this Google account.
        const existingSettings =
            await this.dependencies.backupSettingsRepository
                .findByGoogleAccountId(account.id);

        // 3. Request Drive permission and find/create the spreadsheet.
        const spreadsheetResult =
            await this.dependencies.createUserSpreadsheet.execute({
                backupConsent: true,
            });

        if (spreadsheetResult.status === 'CANCELLED') {
            return {
                status: 'CANCELLED',
            };
        }

        // 4. Persist backup consent only after authorization and
        // spreadsheet initialization have succeeded.
        const now = this.dependencies.getCurrentTime();

        const settings: SpreadsheetBackupSettings = {
            googleAccountId: account.id,
            enabled: true,

            // Re-enabling backup records fresh consent.
            consentedAt:
                existingSettings?.enabled
                    ? existingSettings.consentedAt ?? now
                    : now,

            updatedAt: now,
        };

        await this.dependencies.backupSettingsRepository.save(
            settings,
        );

        // 5. Export historical entries for the initial backup.
        // Backup remains enabled even if this export partially fails.
        // The ViewModel can expose its sync result and allow retry.
        const initialExport =
            await this.dependencies.exportLedgerToSpreadsheet.execute(
                ledgerId,
            );
console.log('[SHEETS][HISTORY_RESULT]', initialExport);
        return {
            status: 'ENABLED',
            spreadsheet: spreadsheetResult.spreadsheet,
            settings,
            initialExport,
        };
    }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createEnableSpreadsheetBackup(
    dependencies: EnableSpreadsheetBackupDependencies,
): EnableSpreadsheetBackup {
    return new EnableSpreadsheetBackup(dependencies);
}
