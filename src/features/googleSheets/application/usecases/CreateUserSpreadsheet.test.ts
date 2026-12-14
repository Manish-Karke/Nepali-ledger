
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { CreateUserSpreadsheet } from './CreateUserSpreadsheet';

import type { Spreadsheet } from '../../domain/entities/Spreadsheet';
import type { GoogleSpreadsheetRepository } from '../../domain/repositories/GoogleSpreadsheetRepository';
import type { GoogleDriveAuthorizationRepository } from './CreateUserSpreadsheet';

describe('CreateUserSpreadsheet', () => {
  let useCase: CreateUserSpreadsheet;

  let spreadsheetRepository: jest.Mocked<GoogleSpreadsheetRepository>;
  let driveAuthorizationRepository: jest.Mocked<GoogleDriveAuthorizationRepository>;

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

    driveAuthorizationRepository = {
      requestDriveAccess: jest.fn(),
    };

    useCase = new CreateUserSpreadsheet(
      spreadsheetRepository,
      driveAuthorizationRepository,
    );
  });

  it('should reject when backup consent is not provided', async () => {
    await expect(
      useCase.execute({ backupConsent: false }),
    ).rejects.toThrow('SPREADSHEET_BACKUP_CONSENT_REQUIRED');

    expect(
      driveAuthorizationRepository.requestDriveAccess,
    ).not.toHaveBeenCalled();

    expect(
      spreadsheetRepository.createSpreadsheet,
    ).not.toHaveBeenCalled();
  });

  it('should return CANCELLED when Drive authorization is cancelled', async () => {
    driveAuthorizationRepository.requestDriveAccess.mockResolvedValue(null);

    const result = await useCase.execute({
      backupConsent: true,
    });

    expect(result).toEqual({
      status: 'CANCELLED',
      spreadsheet: null,
    });

    expect(
      spreadsheetRepository.findSpreadsheet,
    ).not.toHaveBeenCalled();

    expect(
      spreadsheetRepository.createSpreadsheet,
    ).not.toHaveBeenCalled();
  });

  it('should reuse an existing spreadsheet', async () => {
    driveAuthorizationRepository.requestDriveAccess.mockResolvedValue(
      'mock-access-token',
    );

    spreadsheetRepository.findSpreadsheet.mockResolvedValue(
      spreadsheet,
    );

    const result = await useCase.execute({
      backupConsent: true,
    });

    expect(result).toEqual({
      status: 'EXISTING',
      spreadsheet,
    });

    expect(
      spreadsheetRepository.createSpreadsheet,
    ).not.toHaveBeenCalled();

    expect(
      spreadsheetRepository.initializeSpreadsheet,
    ).toHaveBeenCalledWith(spreadsheet.id);
  });

  it('should create and initialize a spreadsheet when none exists', async () => {
    driveAuthorizationRepository.requestDriveAccess.mockResolvedValue(
      'mock-access-token',
    );

    spreadsheetRepository.findSpreadsheet.mockResolvedValue(null);

    spreadsheetRepository.createSpreadsheet.mockResolvedValue(
      spreadsheet,
    );

    const result = await useCase.execute({
      backupConsent: true,
    });

    expect(result).toEqual({
      status: 'CREATED',
      spreadsheet,
    });

    expect(
      spreadsheetRepository.createSpreadsheet,
    ).toHaveBeenCalledTimes(1);

    expect(
      spreadsheetRepository.initializeSpreadsheet,
    ).toHaveBeenCalledWith(spreadsheet.id);
  });

  it('should propagate spreadsheet creation errors', async () => {
    driveAuthorizationRepository.requestDriveAccess.mockResolvedValue(
      'mock-access-token',
    );

    spreadsheetRepository.findSpreadsheet.mockResolvedValue(null);

    spreadsheetRepository.createSpreadsheet.mockRejectedValue(
      new Error('GOOGLE_API_ERROR'),
    );

    await expect(
      useCase.execute({ backupConsent: true }),
    ).rejects.toThrow('GOOGLE_API_ERROR');
  });
});
