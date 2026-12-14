
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  DisableSpreadsheetBackup,
} from './DisableSpreadsheetBackup';

import type {
  SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

describe('DisableSpreadsheetBackup', () => {
  let useCase: DisableSpreadsheetBackup;

  let settingsRepository:
    jest.Mocked<SpreadsheetBackupSettingsRepository>;

  beforeEach(() => {
    settingsRepository = {
      findByGoogleAccountId: jest.fn(),
      save: jest.fn(),
    };

    settingsRepository.save.mockResolvedValue(undefined);

    useCase = new DisableSpreadsheetBackup({
      backupSettingsRepository: settingsRepository,
      getCurrentTime: () => 1700003000000,
    });
  });

  it('should disable backup for the Google account', async () => {
    const result = await useCase.execute('google-account-123');

    expect(result).toEqual({
      googleAccountId: 'google-account-123',
      enabled: false,
      consentedAt: null,
      updatedAt: 1700003000000,
    });

    expect(settingsRepository.save).toHaveBeenCalledWith(result);
  });

  it('should reject when Google account ID is empty', async () => {
    await expect(
      useCase.execute(''),
    ).rejects.toThrow('GOOGLE_ACCOUNT_ID_REQUIRED');

    expect(settingsRepository.save).not.toHaveBeenCalled();
  });

  it('should propagate persistence errors', async () => {
    settingsRepository.save.mockRejectedValue(
      new Error('BACKUP_SETTINGS_SAVE_FAILED'),
    );

    await expect(
      useCase.execute('google-account-123'),
    ).rejects.toThrow('BACKUP_SETTINGS_SAVE_FAILED');
  });

  it('should not read or modify Google authentication', async () => {
    await useCase.execute('google-account-123');

    expect(settingsRepository.findByGoogleAccountId).not.toHaveBeenCalled();
  });
});
