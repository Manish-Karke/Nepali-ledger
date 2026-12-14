import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { createGetSpreadsheetBackupStatus } from './GetSpreadsheetBackupStatus';

import type { GoogleAccount } from '@/features/google/domain/entities/GoogleAccount';
import type { SpreadsheetBackupSettingsRepository } from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

describe('GetSpreadsheetBackupStatus', () => {
    let getConnectedGoogleAccount: jest.MockedFunction<
        () => Promise<GoogleAccount | null>
    >;

    let backupSettingsRepository: jest.Mocked<SpreadsheetBackupSettingsRepository>;

    const account: GoogleAccount = {
        id: 'google-123',
        email: 'user@example.com',
        name: 'Test User',
        photoUrl: null,
        connectedAt: 1700000000000,
    };

    beforeEach(() => {
        getConnectedGoogleAccount = jest.fn();

        backupSettingsRepository = {
            findByGoogleAccountId: jest.fn(),
            save: jest.fn(),
        };
    });

    it('returns disconnected when no Google account is connected', async () => {
        getConnectedGoogleAccount.mockResolvedValue(null);

        const useCase = createGetSpreadsheetBackupStatus({
            getConnectedGoogleAccount,
            backupSettingsRepository,
        });

        await expect(useCase.execute()).resolves.toEqual({
            account: null,
            settings: null,
        });

        expect(
            backupSettingsRepository.findByGoogleAccountId,
        ).not.toHaveBeenCalled();
    });

    it('returns disabled when no backup settings exist', async () => {
        getConnectedGoogleAccount.mockResolvedValue(account);

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue(null);

        const useCase = createGetSpreadsheetBackupStatus({
            getConnectedGoogleAccount,
            backupSettingsRepository,
        });

        const result = await useCase.execute();

        expect(result.account).toEqual(account);
        expect(result.settings).toBeNull();

        expect(
            backupSettingsRepository.findByGoogleAccountId,
        ).toHaveBeenCalledWith(account.id);
    });

    it('returns enabled when backup is enabled', async () => {
        getConnectedGoogleAccount.mockResolvedValue(account);

        const settings = {
            googleAccountId: account.id,
            enabled: true,
            consentedAt: 1700000000000,
            updatedAt: 1700000000000,
        };

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue(settings);

        const useCase = createGetSpreadsheetBackupStatus({
            getConnectedGoogleAccount,
            backupSettingsRepository,
        });

        const result = await useCase.execute();

        expect(result).toEqual({
            account,
            settings,
        });
    });
});