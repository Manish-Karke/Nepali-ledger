
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SyncLedgerToSpreadsheet } from './SyncLedgerToSpreadsheet';

import type { SpreadsheetSyncRepository } from '../../domain/repositories/SpreadsheetSyncRepository';

describe('SyncLedgerToSpreadsheet', () => {
    let useCase: SyncLedgerToSpreadsheet;
    let syncRepository: jest.Mocked<SpreadsheetSyncRepository>;

    beforeEach(() => {
        syncRepository = {
            exportHistoricalEntries: jest.fn(),
            syncPendingEntries: jest.fn(),
            getSyncState: jest.fn(),
            markSyncPending: jest.fn(),
        };

        useCase = new SyncLedgerToSpreadsheet(syncRepository);
    });

    it('should process pending entries', async () => {
        const syncResult = {
            processedCount: 5,
            syncedCount: 4,
            failedCount: 1,
        };

        syncRepository.syncPendingEntries.mockResolvedValue(syncResult);

        const result = await useCase.execute();

        expect(result).toEqual(syncResult);

        expect(
            syncRepository.syncPendingEntries,
        ).toHaveBeenCalledTimes(1);

        expect(
            syncRepository.markSyncPending,
        ).not.toHaveBeenCalled();
    });

    it('should propagate synchronization errors', async () => {
        syncRepository.syncPendingEntries.mockRejectedValue(
            new Error('SYNC_FAILED'),
        );

        await expect(useCase.execute()).rejects.toThrow('SYNC_FAILED');
    });

    it('should return an empty result when no entries are pending', async () => {
        const emptyResult = {
            processedCount: 0,
            syncedCount: 0,
            failedCount: 0,
        };

        syncRepository.syncPendingEntries.mockResolvedValue(emptyResult);

        const result = await useCase.execute();

        expect(result).toEqual(emptyResult);
    });
});
