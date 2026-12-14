import type {
  SpreadsheetBackupSettings,
  SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

export interface DisableSpreadsheetBackupDependencies {
  backupSettingsRepository: SpreadsheetBackupSettingsRepository;
  getCurrentTime: () => number;
}

export class DisableSpreadsheetBackup {
  constructor(
    private readonly dependencies: DisableSpreadsheetBackupDependencies,
  ) {}

  async execute(
    googleAccountId: string,
  ): Promise<SpreadsheetBackupSettings> {
    if (!googleAccountId.trim()) {
      throw new Error('GOOGLE_ACCOUNT_ID_REQUIRED');
    }

    const settings: SpreadsheetBackupSettings = {
      googleAccountId,
      enabled: false,
      consentedAt: null,
      updatedAt: this.dependencies.getCurrentTime(),
    };

    await this.dependencies.backupSettingsRepository.save(settings);

    return settings;
  }
}

export function createDisableSpreadsheetBackup(
  dependencies: DisableSpreadsheetBackupDependencies,
): DisableSpreadsheetBackup {
  return new DisableSpreadsheetBackup(dependencies);
}