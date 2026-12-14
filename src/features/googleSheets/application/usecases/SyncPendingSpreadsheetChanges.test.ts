import {
    beforeEach,
    describe,
    expect,
    it,
    jest,
} from '@jest/globals';

import {
    SyncPendingSpreadsheetChanges,
} from './SyncPendingSpreadsheetChanges';

import type {
    SpreadsheetBackupStatusReader,
    PendingSpreadsheetSynchronizer,
} from './SyncPendingSpreadsheetChanges';

import type {
    GoogleAccount,
} from '@/features/google/domain/entities/GoogleAccount';

import type {
    SpreadsheetBackupSettings,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

import type {
    SpreadsheetSyncResult,
} from '../../domain/types/SpreadsheetSyncResult';
import type { ConnectivityRepository } from
    '@/core/network/domain/repositories/ConnectivityRepository';
describe('SyncPendingSpreadsheetChanges', () => {
    let useCase: SyncPendingSpreadsheetChanges;

    let getSpreadsheetBackupStatus:
        jest.Mocked<SpreadsheetBackupStatusReader>;

    let syncLedgerToSpreadsheet:
        jest.Mocked<PendingSpreadsheetSynchronizer>;

    let connectivityRepository: jest.Mocked<ConnectivityRepository>;
    const account: GoogleAccount = {
        id: 'google-account-123',
        email: 'user@example.com',
        name: 'Test User',
        photoUrl: null,
        connectedAt: 1700000000000,
    };

    const enabledSettings: SpreadsheetBackupSettings = {
        googleAccountId: account.id,
        enabled: true,
        consentedAt: 1700000000000,
        updatedAt: 1700000000000,
    };

    const syncResult: SpreadsheetSyncResult = {
        processedCount: 2,
        syncedCount: 2,
        failedCount: 0,
    };

    beforeEach(() => {
        getSpreadsheetBackupStatus = {
            execute: jest.fn(),
        };

        syncLedgerToSpreadsheet = {
            execute: jest.fn(),
        };
        connectivityRepository = {
    getStatus: jest
        .fn<ConnectivityRepository['getStatus']>()
        .mockResolvedValue({
            isConnected: true,
            isInternetReachable: true,
        }),

    subscribe: jest
        .fn<ConnectivityRepository['subscribe']>()
        .mockReturnValue(() => undefined),
};

        useCase = new SyncPendingSpreadsheetChanges({
            getSpreadsheetBackupStatus,
            syncLedgerToSpreadsheet,
            connectivityRepository,
        });
    });

    it('should skip when Google account is disconnected', async () => {
        getSpreadsheetBackupStatus.execute.mockResolvedValue({
            account: null,
            settings: null,
        });

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'SKIPPED',
            reason: 'GOOGLE_ACCOUNT_NOT_CONNECTED',
        });

        expect(
            syncLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });

    it('should skip when spreadsheet backup is disabled', async () => {
        getSpreadsheetBackupStatus.execute.mockResolvedValue({
            account,
            settings: {
                ...enabledSettings,
                enabled: false,
                consentedAt: null,
            },
        });

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'SKIPPED',
            reason: 'SPREADSHEET_BACKUP_DISABLED',
        });

        expect(
            syncLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });

    it('should skip settings belonging to another Google account', async () => {
        getSpreadsheetBackupStatus.execute.mockResolvedValue({
            account,
            settings: {
                ...enabledSettings,
                googleAccountId: 'another-google-account',
            },
        });

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'SKIPPED',
            reason: 'SPREADSHEET_BACKUP_DISABLED',
        });

        expect(
            syncLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });

    it('should synchronize pending changes when backup is enabled', async () => {
        getSpreadsheetBackupStatus.execute.mockResolvedValue({
            account,
            settings: enabledSettings,
        });

        syncLedgerToSpreadsheet.execute.mockResolvedValue(syncResult);

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'COMPLETED',
            result: syncResult,
        });

        expect(
            syncLedgerToSpreadsheet.execute,
        ).toHaveBeenCalledTimes(1);
    });

    it('should return FAILED when synchronization throws', async () => {
        getSpreadsheetBackupStatus.execute.mockResolvedValue({
            account,
            settings: enabledSettings,
        });

        syncLedgerToSpreadsheet.execute.mockRejectedValue(
            new Error('GOOGLE_API_ERROR'),
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'FAILED',
            errorCode: 'GOOGLE_API_ERROR',
        });
    });

    it('should return FAILED when backup status cannot be loaded', async () => {
        getSpreadsheetBackupStatus.execute.mockRejectedValue(
            new Error('BACKUP_SETTINGS_READ_FAILED'),
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'FAILED',
            errorCode: 'BACKUP_SETTINGS_READ_FAILED',
        });

        expect(
            syncLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });
    it('skips synchronization when the device is offline', async () => {
        connectivityRepository.getStatus.mockResolvedValue({
            isConnected: false,
            isInternetReachable: false,
        });

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'SKIPPED',
            reason: 'OFFLINE',
        });

        expect(
            getSpreadsheetBackupStatus.execute,
        ).not.toHaveBeenCalled();

        expect(
            syncLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });
});