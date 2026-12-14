
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { CheckSpreadsheetIntegrity } from './CheckSpreadsheetIntegrity';
import { SpreadsheetIntegrityService } from '../services/SpreadsheetIntegrityService';

import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';
import type { Spreadsheet } from '../../domain/entities/Spreadsheet';

describe('CheckSpreadsheetIntegrity', () => {
    let useCase: CheckSpreadsheetIntegrity;
    let spreadsheetRepository: jest.Mocked<GoogleSpreadsheetRepository>;

    const spreadsheet: Spreadsheet = {
        id: 'spreadsheet-123',
        name: 'Nepali Ledger Backup',
        url: 'https://docs.google.com/spreadsheets/d/spreadsheet-123',
        ownerGoogleAccountId: 'google-account-123',
        createdAt: 1700000000000,
        updatedAt: 1700000000000,
    };

    beforeEach(() => {
        spreadsheetRepository = {
            findSpreadsheet: jest.fn(),
            createSpreadsheet: jest.fn(),
            initializeSpreadsheet: jest.fn(),
            verifySpreadsheet: jest.fn(),
            disconnect: jest.fn(),
        };

        const integrityService = new SpreadsheetIntegrityService(
            spreadsheetRepository,
        );

        useCase = new CheckSpreadsheetIntegrity(integrityService);
    });

    it('should return HEALTHY when spreadsheet is accessible', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(
            spreadsheet,
        );

        spreadsheetRepository.verifySpreadsheet.mockResolvedValue(true);

        spreadsheetRepository.initializeSpreadsheet.mockResolvedValue(
            undefined,
        );

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'HEALTHY',
            spreadsheet,
        });

        expect(
            spreadsheetRepository.initializeSpreadsheet,
        ).not.toHaveBeenCalled();
    });

    it('should return MISSING when no spreadsheet exists', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(null);

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'MISSING',
            spreadsheet: null,
        });

        expect(
            spreadsheetRepository.verifySpreadsheet,
        ).not.toHaveBeenCalled();
    });

    it('should return MISSING when spreadsheet verification fails', async () => {
        spreadsheetRepository.findSpreadsheet.mockResolvedValue(
            spreadsheet,
        );

        spreadsheetRepository.verifySpreadsheet.mockResolvedValue(false);

        const result = await useCase.execute();

        expect(result).toEqual({
            status: 'MISSING',
            spreadsheet: null,
        });
    });

    it('should propagate repository errors', async () => {
        spreadsheetRepository.findSpreadsheet.mockRejectedValue(
            new Error('GOOGLE_API_ERROR'),
        );

        await expect(useCase.execute()).rejects.toThrow(
            'GOOGLE_API_ERROR',
        );
    });
});
