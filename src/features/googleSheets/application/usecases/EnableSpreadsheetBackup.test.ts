import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
    EnableSpreadsheetBackup,
} from './EnableSpreadsheetBackup';


import type {
    CreateUserSpreadsheet,
} from './CreateUserSpreadsheet';

import type {
    ExportLedgerToSpreadsheet,
} from './ExportLedgerToSpreadsheet';

import type {
    SpreadsheetBackupSettingsRepository,
} from '../../domain/repositories/SpreadsheetBackupSettingsRepository';
import { GoogleAuthRepository } from '@/features/google/domain/repositories/GoogleAuthRepository';

describe('EnableSpreadsheetBackup', () => {
    let useCase: EnableSpreadsheetBackup;

    let googleAuthRepository: jest.Mocked<
        Pick<GoogleAuthRepository, 'getConnectedAccount'>
    >;

    let backupSettingsRepository:
        jest.Mocked<SpreadsheetBackupSettingsRepository>;

    let createUserSpreadsheet:
        jest.Mocked<Pick<CreateUserSpreadsheet, 'execute'>>;

    let exportLedgerToSpreadsheet:
        jest.Mocked<Pick<ExportLedgerToSpreadsheet, 'execute'>>;

    const account = {
        id: 'google-account-123',
        email: 'user@example.com',
        name: 'Test User',
        photoUrl: null,
        connectedAt: 1700000000000,
    };

    const spreadsheet = {
        id: 'spreadsheet-123',
        name: 'Nepali Ledger Backup',
        url: 'https://docs.google.com/spreadsheets/d/spreadsheet-123',
        ownerGoogleAccountId: account.id,
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
    };

    const exportResult = {
        processedCount: 5,
        syncedCount: 5,
        failedCount: 0,
    };

    beforeEach(() => {
        googleAuthRepository = {
            getConnectedAccount: jest.fn(),
        };

        backupSettingsRepository = {
            findByGoogleAccountId: jest.fn(),
            save: jest.fn(),
        };

        createUserSpreadsheet = {
            execute: jest.fn(),
        };

        exportLedgerToSpreadsheet = {
            execute: jest.fn(),
        };

        useCase = new EnableSpreadsheetBackup({
            googleAuthRepository,
            backupSettingsRepository,
            createUserSpreadsheet,
            exportLedgerToSpreadsheet,
            getCurrentTime: () => 1700002000000,
        });
    });

    it('should reject when consent is not provided', async () => {
        await expect(
            useCase.execute({
                ledgerId: 'ledger-123',
                backupConsent: false,
            }),
        ).rejects.toThrow(
            'SPREADSHEET_BACKUP_CONSENT_REQUIRED',
        );

        expect(
            googleAuthRepository.getConnectedAccount,
        ).not.toHaveBeenCalled();

        expect(
            createUserSpreadsheet.execute,
        ).not.toHaveBeenCalled();

        expect(
            backupSettingsRepository.save,
        ).not.toHaveBeenCalled();
    });

    it('should reject when ledger ID is empty', async () => {
        await expect(
            useCase.execute({
                ledgerId: '',
                backupConsent: true,
            }),
        ).rejects.toThrow('LEDGER_ID_REQUIRED');

        expect(
            googleAuthRepository.getConnectedAccount,
        ).not.toHaveBeenCalled();
    });

    it('should reject when no Google account is connected', async () => {
        googleAuthRepository.getConnectedAccount.mockResolvedValue(
            null,
        );

        await expect(
            useCase.execute({
                ledgerId: 'ledger-123',
                backupConsent: true,
            }),
        ).rejects.toThrow('GOOGLE_SIGN_IN_REQUIRED');

        expect(
            createUserSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });

    it('should return CANCELLED when Drive authorization is cancelled', async () => {
        googleAuthRepository.getConnectedAccount.mockResolvedValue(
            account,
        );

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue(
            null,
        );

        createUserSpreadsheet.execute.mockResolvedValue({
            status: 'CANCELLED',
            spreadsheet: null,
        });

        const result = await useCase.execute({
            ledgerId: 'ledger-123',
            backupConsent: true,
        });

        expect(result).toEqual({
            status: 'CANCELLED',
        });

        expect(
            backupSettingsRepository.save,
        ).not.toHaveBeenCalled();

        expect(
            exportLedgerToSpreadsheet.execute,
        ).not.toHaveBeenCalled();
    });

    it('should enable backup and export historical entries', async () => {
        googleAuthRepository.getConnectedAccount.mockResolvedValue(
            account,
        );

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue(
            null,
        );

        backupSettingsRepository.save.mockResolvedValue(undefined);

        createUserSpreadsheet.execute.mockResolvedValue({
            status: 'CREATED',
            spreadsheet,
        });

        exportLedgerToSpreadsheet.execute.mockResolvedValue(
            exportResult,
        );

        const result = await useCase.execute({
            ledgerId: 'ledger-123',
            backupConsent: true,
        });

        expect(result).toEqual({
            status: 'ENABLED',
            spreadsheet,
            settings: {
                googleAccountId: account.id,
                enabled: true,
                consentedAt: 1700002000000,
                updatedAt: 1700002000000,
            },
            initialExport: exportResult,
        });

        expect(
            backupSettingsRepository.save,
        ).toHaveBeenCalledTimes(1);

        expect(
            exportLedgerToSpreadsheet.execute,
        ).toHaveBeenCalledWith('ledger-123');

        expect(
            backupSettingsRepository.save.mock.invocationCallOrder[0],
        ).toBeLessThan(
            exportLedgerToSpreadsheet.execute.mock.invocationCallOrder[0],
        );
    });

    it('should preserve consent time when backup is already enabled', async () => {
        googleAuthRepository.getConnectedAccount.mockResolvedValue(
            account,
        );

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue({
            googleAccountId: account.id,
            enabled: true,
            consentedAt: 1700000000000,
            updatedAt: 1700000000000,
        });

        backupSettingsRepository.save.mockResolvedValue(undefined);

        createUserSpreadsheet.execute.mockResolvedValue({
            status: 'EXISTING',
            spreadsheet,
        });

        exportLedgerToSpreadsheet.execute.mockResolvedValue(
            exportResult,
        );

        const result = await useCase.execute({
            ledgerId: 'ledger-123',
            backupConsent: true,
        });

        expect(result.status).toBe('ENABLED');

        if (result.status === 'ENABLED') {
            expect(result.settings.consentedAt).toBe(
                1700000000000,
            );
        }
    });

    it('should keep backup enabled if historical export fails', async () => {
        googleAuthRepository.getConnectedAccount.mockResolvedValue(
            account,
        );

        backupSettingsRepository.findByGoogleAccountId.mockResolvedValue(
            null,
        );

        backupSettingsRepository.save.mockResolvedValue(undefined);

        createUserSpreadsheet.execute.mockResolvedValue({
            status: 'CREATED',
            spreadsheet,
        });

        exportLedgerToSpreadsheet.execute.mockRejectedValue(
            new Error('HISTORICAL_EXPORT_FAILED'),
        );

        await expect(
            useCase.execute({
                ledgerId: 'ledger-123',
                backupConsent: true,
            }),
        ).rejects.toThrow('HISTORICAL_EXPORT_FAILED');

        expect(
            backupSettingsRepository.save,
        ).toHaveBeenCalledWith(
            expect.objectContaining({
                enabled: true,
            }),
        );
    });
});