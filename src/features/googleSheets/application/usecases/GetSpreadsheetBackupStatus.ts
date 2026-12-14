import type { GoogleAccount } from '@/features/google/domain/entities/GoogleAccount';

import type {
    SpreadsheetBackupSettings,
    SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

export interface GetSpreadsheetBackupStatusDependencies {
    getConnectedGoogleAccount: () => Promise<GoogleAccount | null>;
    backupSettingsRepository: SpreadsheetBackupSettingsRepository;
}

export interface GetSpreadsheetBackupStatusResult {
    account: GoogleAccount | null;
    settings: SpreadsheetBackupSettings | null;
}

export class GetSpreadsheetBackupStatus {
    constructor(
        private readonly dependencies: GetSpreadsheetBackupStatusDependencies,
    ) {}

    async execute(): Promise<GetSpreadsheetBackupStatusResult> {
        const account =
            await this.dependencies.getConnectedGoogleAccount();

        if (!account) {
            return {
                account: null,
                settings: null,
            };
        }

        const settings =
            await this.dependencies.backupSettingsRepository
                .findByGoogleAccountId(account.id);

        return {
            account,
            settings,
        };
    }
}

export function createGetSpreadsheetBackupStatus(
    dependencies: GetSpreadsheetBackupStatusDependencies,
): GetSpreadsheetBackupStatus {
    return new GetSpreadsheetBackupStatus(dependencies);
}