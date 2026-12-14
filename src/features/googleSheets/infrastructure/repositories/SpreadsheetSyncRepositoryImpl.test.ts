
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { SpreadsheetSyncRepositoryImpl } from './SpreadsheetSyncRepositoryImpl';

import {
  SpreadsheetRowMapper,
} from '../../application/services/SpreadsheetRowMapper';



import type {
  Spreadsheet,
} from '../../domain/entities/Spreadsheet';

import type {
  LedgerEntry,
} from '@/features/ledger/domain/entities/LedgerEntry';

import type {
  Account,
} from '@/features/ledger/domain/entities/Account';

import type {
  GoogleSpreadsheetRepository,
} from '../../domain/repositories/GoogleSpreadsheetRepository';

import type {
  ExportOutboxRepository,
  ExportOutboxEvent,
} from '../../domain/repositories/ExportOutboxRepository';

import type {
  SpreadsheetSyncStateRepository,
} from '../../domain/repositories/SpreadsheetSyncStateRepository';

import type {
  LedgerEntryRepository,
} from '@/features/ledger/domain/repositories/LedgerEntryRepository';

import type {
  AccountRepository,
} from '@/features/ledger/domain/repositories/AccountRepository';

;

import type {
  GoogleSheetsDataSource,
  GoogleSpreadsheetResource,
} from '../datasources/GoogleSheetsDataSource';
import { GoogleAuthDataSource } from '@/features/google/data/datasources/GoogleAuthDataSource';
import { GoogleAccount } from '@/features/google/domain/entities/GoogleAccount';
import { SpreadsheetBackupSettingsRepository } from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

describe('SpreadsheetSyncRepositoryImpl', () => {
  let repository: SpreadsheetSyncRepositoryImpl;

  let googleSpreadsheetRepository:
    jest.Mocked<GoogleSpreadsheetRepository>;

  let googleSheetsDataSource:
    jest.Mocked<GoogleSheetsDataSource>;

  let googleAuthDataSource:
    jest.Mocked<GoogleAuthDataSource>;

  let exportOutboxRepository:
    jest.Mocked<ExportOutboxRepository>;

  let syncStateRepository:
    jest.Mocked<SpreadsheetSyncStateRepository>;

  let ledgerEntryRepository:
    jest.Mocked<LedgerEntryRepository>;

  let accountRepository:
    jest.Mocked<AccountRepository>;
    let backupSettingsRepository:
  jest.Mocked<SpreadsheetBackupSettingsRepository>;

  let rowMapper: SpreadsheetRowMapper;

  let spreadsheetResource: GoogleSpreadsheetResource;

  const googleAccount: GoogleAccount = {
    id: 'google-account-123',
    email: 'user@example.com',
    name: 'Test User',
    photoUrl: null,
    connectedAt: 1700000000000,
  };

  const spreadsheet: Spreadsheet = {
    id: 'spreadsheet-123',
    name: 'Nepali Ledger Backup',
    url: 'https://docs.google.com/spreadsheets/d/spreadsheet-123',
    ownerGoogleAccountId: googleAccount.id,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  };

  const account: Account = {
    id: 'account-123',
    ledgerId: 'ledger-123',
    name: 'Ram',
    normalizedName: 'ram',
    phoneNumber: null,
    createdAt: 1700000000000,
  };

  const entry: LedgerEntry = {
    id: 'entry-123',
    ledgerId: 'ledger-123',
    accountId: account.id,
    moneyAccountId: null,
    type: 'LENT',
    amountPaisa: 50000,
    note: 'Test transaction',
    occurredAt: 1700000000000,
    createdAt: 1700000000000,
    source: 'MANUAL',
    reversalOfEntryId: null,
    reversalReason: null,
    replacementForEntryId: null,
  };

  const secondEntry: LedgerEntry = {
    ...entry,
    id: 'entry-456',
    amountPaisa: 75000,
    note: 'Second transaction',
  };

  const outboxEvent: ExportOutboxEvent = {
    id: 'outbox-123',
    entityId: entry.id,
    operation: 'UPSERT',
    status: 'PROCESSING',
    attempts: 1,
    createdAt: 1700000000000,
    lastError: null,
  };

  /**
   * Mirrors the deterministic ledger-tab naming algorithm
   * used by SpreadsheetSyncRepositoryImpl.
   */
  function getLedgerSheetTitle(ledgerId: string): string {
    const safeId = ledgerId
      .trim()
      .replace(/\\/g, '_')
      .replace(/\//g, '_')
      .replace(/\?/g, '_')
      .replace(/\*/g, '_')
      .replace(/\[/g, '_')
      .replace(/\]/g, '_')
      .replace(/:/g, '_')
      .replace(/'/g, '_');

    let hash = 2166136261;

    for (let index = 0; index < ledgerId.length; index += 1) {
      hash = Math.imul(
        hash ^ ledgerId.charCodeAt(index),
        16777619,
      );
    }

    return `Ledger_${safeId.slice(0, 70)}_${(hash >>> 0).toString(16)}`;
  }

  beforeEach(() => {
    googleSpreadsheetRepository = {
      findSpreadsheet: jest.fn(),
      createSpreadsheet: jest.fn(),
      initializeSpreadsheet: jest.fn(),
      verifySpreadsheet: jest.fn(),
      disconnect: jest.fn(),
    };

    googleSheetsDataSource = {
      findBackupSpreadsheet: jest.fn(),
      createBackupSpreadsheet: jest.fn(),
      getSpreadsheet: jest.fn(),
      verifySpreadsheet: jest.fn(),
      batchUpdateSpreadsheet: jest.fn(),
      readValues: jest.fn(),
      updateValues: jest.fn(),
      appendValues: jest.fn(),
    };

    googleAuthDataSource = {
      restoreSession: jest.fn(),
      signIn: jest.fn(),
      signOut: jest.fn(),
    };

    exportOutboxRepository = {
      claimPendingEvents: jest.fn(),
      markAsSynced: jest.fn(),
      markAsFailed: jest.fn(),
      releaseStaleProcessingEvents: jest.fn(),
      retryFailedEvents: jest.fn(),
      countPendingEvents: jest.fn(),
    };

    syncStateRepository = {
      findByGoogleAccountId: jest.fn(),
      save: jest.fn(),
    };

    ledgerEntryRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      correctTransaction: jest.fn(),
      findByDraftId: jest.fn(),
      findByAccountId: jest.fn(),
      findByLedgerId: jest.fn(),
      findPageByLedgerId: jest.fn(),
      findCorrectionHistory: jest.fn(),
      findReversedEntryIds: jest.fn(),
    };

    accountRepository = {
      create: jest.fn(),
      update: jest.fn(),
      findById: jest.fn(),
      findByLedgerId: jest.fn(),
    };

    rowMapper = new SpreadsheetRowMapper();

    spreadsheetResource = {
      spreadsheetId: spreadsheet.id,
      spreadsheetUrl: spreadsheet.url,
      properties: {
        title: spreadsheet.name,
      },
      sheets: [],
    };

    googleAuthDataSource.restoreSession.mockResolvedValue(
  googleAccount,
);

    googleSpreadsheetRepository.findSpreadsheet.mockResolvedValue(
      spreadsheet,
    );

    googleSheetsDataSource.getSpreadsheet.mockImplementation(
      async () => spreadsheetResource,
    );

    googleSheetsDataSource.readValues.mockResolvedValue([]);

    googleSheetsDataSource.updateValues.mockResolvedValue(undefined);
backupSettingsRepository = {
  findByGoogleAccountId: jest.fn(),
  save: jest.fn(),
};

backupSettingsRepository.findByGoogleAccountId.mockResolvedValue({
  googleAccountId: googleAccount.id,
  enabled: true,
  consentedAt: 1700000000000,
  updatedAt: 1700000000000,
});
    googleSheetsDataSource.appendValues.mockResolvedValue(undefined);

    googleSheetsDataSource.batchUpdateSpreadsheet.mockImplementation(
      async (_spreadsheetId, requests) => {
        for (const request of requests) {
          if ('addSheet' in request) {
            const properties = request.addSheet.properties;

            spreadsheetResource.sheets.push({
              properties: {
                sheetId: spreadsheetResource.sheets.length + 1,
                title: properties.title,
                index: properties.index ??
                  spreadsheetResource.sheets.length,
              },
            });
          }
        }

        return {
          replies: [],
        };
      },
    );

    syncStateRepository.findByGoogleAccountId.mockResolvedValue(null);

    syncStateRepository.save.mockResolvedValue(undefined);

    exportOutboxRepository.countPendingEvents.mockResolvedValue(0);

    exportOutboxRepository.releaseStaleProcessingEvents.mockResolvedValue(
      0,
    );

    exportOutboxRepository.retryFailedEvents.mockResolvedValue(0);

    exportOutboxRepository.markAsSynced.mockResolvedValue(undefined);

    exportOutboxRepository.markAsFailed.mockResolvedValue(undefined);

    exportOutboxRepository.claimPendingEvents
      .mockResolvedValue([]);

    ledgerEntryRepository.findByLedgerId.mockResolvedValue([]);

    ledgerEntryRepository.findById.mockResolvedValue(entry);

    accountRepository.findById.mockResolvedValue(account);

    accountRepository.findByLedgerId.mockResolvedValue([account]);

    repository = new SpreadsheetSyncRepositoryImpl({
      googleSpreadsheetRepository,
      googleSheetsDataSource,
      googleAuthDataSource,
      exportOutboxRepository,
      syncStateRepository,
      ledgerEntryRepository,
      accountRepository,
      rowMapper,
      maxAttempts: 5,
      batchSize: 50,
      processingLeaseMs: 120000,
      getCurrentTime: () => 1700001000000,
      backupSettingsRepository,
    });
  });

  /* ------------------------------------------------------------------------ */
  /* Historical export                                                       */
  /* ------------------------------------------------------------------------ */

  describe('exportHistoricalEntries', () => {
    it('should export all historical entries for a ledger', async () => {
      ledgerEntryRepository.findByLedgerId.mockResolvedValue([
        entry,
        secondEntry,
      ]);

      accountRepository.findByLedgerId.mockResolvedValue([account]);

      exportOutboxRepository.countPendingEvents.mockResolvedValue(0);

      const result =
        await repository.exportHistoricalEntries('ledger-123');

      expect(result).toEqual({
        processedCount: 2,
        syncedCount: 2,
        failedCount: 0,
      });

      expect(
        ledgerEntryRepository.findByLedgerId,
      ).toHaveBeenCalledWith('ledger-123');

      expect(
        googleSheetsDataSource.batchUpdateSpreadsheet,
      ).toHaveBeenCalledTimes(1);

      // Header plus two transactions.
      expect(
        googleSheetsDataSource.updateValues,
      ).toHaveBeenCalledTimes(1);

      expect(
        googleSheetsDataSource.appendValues,
      ).toHaveBeenCalledTimes(2);

      expect(
        syncStateRepository.save,
      ).toHaveBeenCalledWith(
        googleAccount.id,
        expect.objectContaining({
          spreadsheetId: spreadsheet.id,
          syncStatus: 'synced',
        }),
      );
    });

    it('should reject an empty ledger ID', async () => {
      await expect(
        repository.exportHistoricalEntries(''),
      ).rejects.toThrow('LEDGER_ID_REQUIRED');

      expect(
        ledgerEntryRepository.findByLedgerId,
      ).not.toHaveBeenCalled();
    });

    it('should report entries whose accounts cannot be found', async () => {
      ledgerEntryRepository.findByLedgerId.mockResolvedValue([entry]);

      accountRepository.findByLedgerId.mockResolvedValue([]);

      const result =
        await repository.exportHistoricalEntries('ledger-123');

      expect(result).toEqual({
        processedCount: 1,
        syncedCount: 0,
        failedCount: 1,
      });
    });

    it('should reject when no backup spreadsheet exists', async () => {
      googleSpreadsheetRepository.findSpreadsheet.mockResolvedValue(
        null,
      );

      await expect(
        repository.exportHistoricalEntries('ledger-123'),
      ).rejects.toThrow('GOOGLE_SPREADSHEET_NOT_FOUND');
    });
  });

  /* ------------------------------------------------------------------------ */
  /* Ledger sheet                                                             */
  /* ------------------------------------------------------------------------ */

  describe('ledger sheet management', () => {
    it('should create a separate sheet for a ledger', async () => {
      ledgerEntryRepository.findByLedgerId.mockResolvedValue([]);

      const result =
        await repository.exportHistoricalEntries('ledger-123');

      const title = getLedgerSheetTitle('ledger-123');

      expect(
        googleSheetsDataSource.batchUpdateSpreadsheet,
      ).toHaveBeenCalledWith(
        spreadsheet.id,
        [
          {
            addSheet: {
              properties: {
                title,
                gridProperties: {
                  rowCount: 1000,
                  columnCount: 12,
                },
              },
            },
          },
        ],
      );

      expect(
        googleSheetsDataSource.updateValues,
      ).toHaveBeenCalledWith(
        spreadsheet.id,
        expect.stringContaining('!A1:L1'),
        [rowMapper.getHeaders()],
      );

      expect(result.syncedCount).toBe(0);
    });

    it('should not create another sheet when the ledger sheet exists', async () => {
      const title = getLedgerSheetTitle('ledger-123');

      spreadsheetResource.sheets = [
        {
          properties: {
            sheetId: 1,
            title,
            index: 0,
          },
        },
      ];

      ledgerEntryRepository.findByLedgerId.mockResolvedValue([]);

      await repository.exportHistoricalEntries('ledger-123');

      expect(
        googleSheetsDataSource.batchUpdateSpreadsheet,
      ).not.toHaveBeenCalled();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* Idempotent row writing                                                   */
  /* ------------------------------------------------------------------------ */

  describe('row upsert', () => {
    it('should update an existing row rather than append a duplicate', async () => {
      const title = getLedgerSheetTitle('ledger-123');

      spreadsheetResource.sheets = [
        {
          properties: {
            sheetId: 1,
            title,
            index: 0,
          },
        },
      ];

      const existingRow = rowMapper.mapEntry({
        id: entry.id,
        accountId: entry.accountId,
        accountName: account.name,
        type: entry.type,
        amountPaisa: entry.amountPaisa,
        note: entry.note,
        occurredAt: entry.occurredAt,
        createdAt: entry.createdAt,
        source: entry.source,
        reversalOfEntryId: entry.reversalOfEntryId,
        reversalReason: entry.reversalReason,
        replacementForEntryId: entry.replacementForEntryId,
      });

      googleSheetsDataSource.readValues.mockResolvedValue([
        rowMapper.getHeaders(),
        existingRow,
      ]);

      ledgerEntryRepository.findByLedgerId.mockResolvedValue([entry]);

      accountRepository.findByLedgerId.mockResolvedValue([account]);

      const result =
        await repository.exportHistoricalEntries('ledger-123');

      expect(result.syncedCount).toBe(1);

      expect(
        googleSheetsDataSource.appendValues,
      ).not.toHaveBeenCalled();

      expect(
        googleSheetsDataSource.updateValues,
      ).toHaveBeenCalledWith(
        spreadsheet.id,
        expect.stringMatching(/!A2:L2$/),
        [existingRow],
      );
    });
  });

  /* ------------------------------------------------------------------------ */
  /* Incremental synchronization                                              */
  /* ------------------------------------------------------------------------ */

  describe('syncPendingEntries', () => {
    it('should export pending UPSERT events and mark them synced', async () => {
      exportOutboxRepository.claimPendingEvents
        .mockResolvedValueOnce([outboxEvent])
        .mockResolvedValueOnce([]);

      const result = await repository.syncPendingEntries();

      expect(result).toEqual({
        processedCount: 1,
        syncedCount: 1,
        failedCount: 0,
      });

      expect(
        ledgerEntryRepository.findById,
      ).toHaveBeenCalledWith(entry.id);

      expect(
        accountRepository.findById,
      ).toHaveBeenCalledWith(account.id);

      expect(
        googleSheetsDataSource.appendValues,
      ).toHaveBeenCalledTimes(1);

      expect(
        exportOutboxRepository.markAsSynced,
      ).toHaveBeenCalledWith(outboxEvent.id);

      expect(
        exportOutboxRepository.markAsFailed,
      ).not.toHaveBeenCalled();
    });

    it('should mark an event failed when its ledger entry cannot be found', async () => {
      ledgerEntryRepository.findById.mockResolvedValue(null);

      exportOutboxRepository.claimPendingEvents
        .mockResolvedValueOnce([outboxEvent])
        .mockResolvedValueOnce([]);

      const result = await repository.syncPendingEntries();

      expect(result).toEqual({
        processedCount: 1,
        syncedCount: 0,
        failedCount: 1,
      });

      expect(
        exportOutboxRepository.markAsFailed,
      ).toHaveBeenCalledWith(
        outboxEvent.id,
        'LEDGER_ENTRY_NOT_FOUND',
      );

      expect(
        exportOutboxRepository.markAsSynced,
      ).not.toHaveBeenCalled();
    });

    it('should mark an event failed when its Google Sheets write fails', async () => {
      googleSheetsDataSource.appendValues.mockRejectedValue(
        new Error('GOOGLE_API_ERROR'),
      );

      exportOutboxRepository.claimPendingEvents
        .mockResolvedValueOnce([outboxEvent])
        .mockResolvedValueOnce([]);

      const result = await repository.syncPendingEntries();

      expect(result.failedCount).toBe(1);

      expect(
        exportOutboxRepository.markAsFailed,
      ).toHaveBeenCalledWith(
        outboxEvent.id,
        'GOOGLE_API_ERROR',
      );

      expect(
        exportOutboxRepository.markAsSynced,
      ).not.toHaveBeenCalled();
    });

    it('should recover stale events before claiming pending events', async () => {
      await repository.syncPendingEntries();

      expect(
        exportOutboxRepository.releaseStaleProcessingEvents,
      ).toHaveBeenCalledWith(
        1700000880000,
        5,
      );

      expect(
        exportOutboxRepository.retryFailedEvents,
      ).toHaveBeenCalledWith(5);
    });

    it('should reject when no Google account is connected', async () => {
      googleAuthDataSource.restoreSession.mockResolvedValue(null);

      await expect(
        repository.syncPendingEntries(),
      ).rejects.toThrow('GOOGLE_SIGN_IN_REQUIRED');

      expect(
        exportOutboxRepository.claimPendingEvents,
      ).not.toHaveBeenCalled();
    });
    it('should reject synchronization when backup is disabled', async () => {
  backupSettingsRepository.findByGoogleAccountId.mockResolvedValue({
    googleAccountId: googleAccount.id,
    enabled: false,
    consentedAt: null,
    updatedAt: 1700000000000,
  });

  await expect(
    repository.syncPendingEntries(),
  ).rejects.toThrow('SPREADSHEET_BACKUP_DISABLED');

  expect(
    exportOutboxRepository.claimPendingEvents,
  ).not.toHaveBeenCalled();

  expect(
    googleSpreadsheetRepository.findSpreadsheet,
  ).not.toHaveBeenCalled();
});
  });
});
