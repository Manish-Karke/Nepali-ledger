
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ExportLedgerToSpreadsheet } from './ExportLedgerToSpreadsheet';

import type {
  SpreadsheetSyncRepository,
} from '../../domain/repositories/SpreadsheetSyncRepository';

describe('ExportLedgerToSpreadsheet', () => {
  let useCase: ExportLedgerToSpreadsheet;

  let syncRepository: jest.Mocked<SpreadsheetSyncRepository>;

  const result = {
    processedCount: 5,
    syncedCount: 5,
    failedCount: 0,
  };

  beforeEach(() => {
    syncRepository = {
      exportHistoricalEntries: jest.fn(),
      syncPendingEntries: jest.fn(),
      getSyncState: jest.fn(),
      markSyncPending: jest.fn(),
    };

    useCase = new ExportLedgerToSpreadsheet(syncRepository);
  });

  it('should export historical entries for the given ledger', async () => {
    syncRepository.exportHistoricalEntries.mockResolvedValue(result);

    const response = await useCase.execute('ledger-123');

    expect(response).toEqual(result);

    expect(
      syncRepository.exportHistoricalEntries,
    ).toHaveBeenCalledWith('ledger-123');

    expect(
      syncRepository.exportHistoricalEntries,
    ).toHaveBeenCalledTimes(1);

    expect(
      syncRepository.syncPendingEntries,
    ).not.toHaveBeenCalled();
  });

  it('should reject when ledger ID is empty', async () => {
    await expect(useCase.execute('')).rejects.toThrow(
      'LEDGER_ID_REQUIRED',
    );

    expect(
      syncRepository.exportHistoricalEntries,
    ).not.toHaveBeenCalled();
  });

  it('should propagate historical export errors', async () => {
    syncRepository.exportHistoricalEntries.mockRejectedValue(
      new Error('HISTORICAL_EXPORT_FAILED'),
    );

    await expect(
      useCase.execute('ledger-123'),
    ).rejects.toThrow('HISTORICAL_EXPORT_FAILED');
  });

  it('should return an empty result when the ledger has no entries', async () => {
    const emptyResult = {
      processedCount: 0,
      syncedCount: 0,
      failedCount: 0,
    };

    syncRepository.exportHistoricalEntries.mockResolvedValue(
      emptyResult,
    );

    const response = await useCase.execute('ledger-123');

    expect(response).toEqual(emptyResult);
  });
});
