export interface SpreadsheetBackupSettings {
  googleAccountId: string;
  enabled: boolean;
  consentedAt: number | null;
  updatedAt: number;
}

export interface SpreadsheetBackupSettingsRepository {
  findByGoogleAccountId(
    googleAccountId: string,
  ): Promise<SpreadsheetBackupSettings | null>;

  save(
    settings: SpreadsheetBackupSettings,
  ): Promise<void>;
}