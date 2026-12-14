
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { RecoverSpreadsheet } from './RecoverSpreadsheet';
import { SpreadsheetIntegrityService } from '../services/SpreadsheetIntegrityService';

import type { Spreadsheet } from '../../domain/entities/Spreadsheet';
import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';
import type { SpreadsheetSyncRepository } from '../../domain/repositories/SpreadsheetSyncRepository';

describe('RecoverSpreadsheet', () => {
    let useCase: RecoverSpreadsheet;

    let spreadsheetRepository: jest.Mocked<GoogleSpreadsheetRepository>;
    let spreadsheetSyncRepository: jest.Mocked<SpreadsheetSyncRepository>;

    const spreadsheet: Spreadsheet = {
        id: 'spreadsheet-123',
        name: 'Nepali Ledger Backup',
        url: 'https://docs.google.com/spreadsheets/d/spreadsheet-123',
        ownerGoogleAccountId: 'google-account-123',
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
    };

    const replacementSpreadsheet: Spreadsheet = {
        ...spreadsheet,
        id: 'spreadsheet-456',
        url: 'https://docs.google.com/spreadsheets/d/spreadsheet-456',
    };

    beforeEach(() => {
        spreadsheetRepository = {
            findSpreadsheet: jest.fn(),
            createSpreadsheet: jest.fn(),
            initializeSpreadsheet: jest.fn(),
            verifySpreadsheet: jest.fn(),
            disconnect: jest.fn(),
        };

        spreadsheetSyncRepository = {
            exportHistoricalEntries: jest.fn(),
            syncPendingEntries: jest.fn(),
            getSyncState: jest.fn(),
            markSyncPending: jest.fn(),
        };

        useCase = new RecoverSpreadsheet(
            spreadsheetRepository,
            spreadsheetSyncRepository,
        );
    });

    it('should reuse an existing healthy spreadsheet', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(
            spreadsheet,
        );

        spreadsheetRepository.verifySpreadsheet.mockResolvedValue(true);

        spreadsheetRepository.initializeSpreadsheet.mockResolvedValue(
            undefined,
        );

        spreadsheetSyncRepository.markSyncPending.mockResolvedValue(
            undefined,
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            spreadsheet,
            created: false,
        });

        expect(
            spreadsheetRepository.createSpreadsheet,
        ).not.toHaveBeenCalled();

        expect(
            spreadsheetSyncRepository.markSyncPending,
        ).toHaveBeenCalledTimes(1);
    });

    it('should create a spreadsheet when none exists', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(null);

        spreadsheetRepository.createSpreadsheet.mockResolvedValue(
            replacementSpreadsheet,
        );

        spreadsheetRepository.initializeSpreadsheet.mockResolvedValue(
            undefined,
        );

        spreadsheetSyncRepository.markSyncPending.mockResolvedValue(
            undefined,
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            spreadsheet: replacementSpreadsheet,
            created: true,
        });

        expect(
            spreadsheetRepository.createSpreadsheet,
        ).toHaveBeenCalledTimes(1);

        expect(
            spreadsheetRepository.initializeSpreadsheet,
        ).toHaveBeenCalledWith(replacementSpreadsheet.id);

        expect(
            spreadsheetSyncRepository.markSyncPending,
        ).toHaveBeenCalledTimes(1);
    });

    it('should replace an existing spreadsheet that is missing', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(
            spreadsheet,
        );

        spreadsheetRepository.verifySpreadsheet.mockResolvedValue(false);

        spreadsheetRepository.createSpreadsheet.mockResolvedValue(
            replacementSpreadsheet,
        );

        spreadsheetRepository.initializeSpreadsheet.mockResolvedValue(
            undefined,
        );

        spreadsheetSyncRepository.markSyncPending.mockResolvedValue(
            undefined,
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            spreadsheet: replacementSpreadsheet,
            created: true,
        });

        expect(
            spreadsheetRepository.createSpreadsheet,
        ).toHaveBeenCalledTimes(1);

        expect(
            spreadsheetSyncRepository.markSyncPending,
        ).toHaveBeenCalledTimes(1);
    });

    it('should propagate spreadsheet verification errors', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(
            spreadsheet,
        );

        spreadsheetRepository.verifySpreadsheet.mockRejectedValue(
            new Error('GOOGLE_API_ERROR'),
        );

        await expect(useCase.execute()).rejects.toThrow(
            'GOOGLE_API_ERROR',
        );

        expect(
            spreadsheetRepository.createSpreadsheet,
        ).not.toHaveBeenCalled();

        expect(
            spreadsheetSyncRepository.markSyncPending,
        ).not.toHaveBeenCalled();
    });
});
