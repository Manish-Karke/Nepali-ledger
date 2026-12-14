
import type {
    SpreadsheetSyncState,
} from '../../domain/entities/SpreadsheetSyncState';

import type {
    SpreadsheetSyncResult,
} from '../../domain/types/SpreadsheetSyncResult';

import type {
    SpreadsheetSyncRepository,
} from '../../domain/repositories/SpreadsheetSyncRepository';

import type {
    GoogleSpreadsheetRepository,
} from '../../domain/repositories/GoogleSpreadsheetRepository';

import type {
    ExportOutboxEvent,
    ExportOutboxRepository,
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

import type {
    LedgerEntry,
} from '@/features/ledger/domain/entities/LedgerEntry';

import type {
    Account,
} from '@/features/ledger/domain/entities/Account';

import {
    GoogleSheetsApiError,
    type GoogleSheetsCellValue,
    type GoogleSheetsDataSource,
} from '../datasources/GoogleSheetsDataSource';


import {
    SpreadsheetRowMapper,
    type LedgerExportEntry,
} from '../../application/services/SpreadsheetRowMapper';
import { GoogleAuthDataSource } from '@/features/google/data/datasources/GoogleAuthDataSource';
import { SpreadsheetBackupSettingsRepository } from '../../domain/repositories/SpreadsheetBackupSettingsRepository';

/* -------------------------------------------------------------------------- */
/* Dependencies                                                               */
/* -------------------------------------------------------------------------- */

export interface SpreadsheetSyncRepositoryDependencies {
    googleSpreadsheetRepository: GoogleSpreadsheetRepository;
    googleSheetsDataSource: GoogleSheetsDataSource;
    googleAuthDataSource: GoogleAuthDataSource;
    backupSettingsRepository: SpreadsheetBackupSettingsRepository;
    exportOutboxRepository: ExportOutboxRepository;
    syncStateRepository: SpreadsheetSyncStateRepository;

    ledgerEntryRepository: LedgerEntryRepository;
    accountRepository: AccountRepository;

    rowMapper: SpreadsheetRowMapper;

    maxAttempts: number;
    batchSize: number;
    processingLeaseMs: number;

    getCurrentTime: () => number;
}

/* -------------------------------------------------------------------------- */
/* Internal types                                                             */
/* -------------------------------------------------------------------------- */

interface LedgerSheetContext {
    title: string;
    range: string;
    rowIndexByEntryId: Map<string, number>;
    nextRow: number;
}

type SyncOperationResult = {
    processedCount: number;
    syncedCount: number;
    failedCount: number;
    lastErrorCode: string | null;
};

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const DEFAULT_SYNC_STATE: SpreadsheetSyncState = {
    connectionStatus: 'disconnected',
    syncStatus: 'idle',
    spreadsheetId: null,
    lastSyncedAt: null,
    pendingChanges: 0,
    lastErrorCode: null,
};

/* -------------------------------------------------------------------------- */
/* Implementation                                                             */
/* -------------------------------------------------------------------------- */

export class SpreadsheetSyncRepositoryImpl
    implements SpreadsheetSyncRepository {
    private operationQueue: Promise<void> = Promise.resolve();

    constructor(
        private readonly dependencies:
            SpreadsheetSyncRepositoryDependencies,
    ) {
        this.validateConfiguration();
    }

    /* ------------------------------------------------------------------------ */
    /* Historical export                                                       */
    /* ------------------------------------------------------------------------ */

    /**
     * Exports every existing ledger entry.
     *
     * This is used for the initial backup after the user enables backup.
     * Repeated exports update existing rows using Entry ID.
     */
    async exportHistoricalEntries(
        ledgerId: string,
    ): Promise<SpreadsheetSyncResult> {
        return this.runSerialized(async () => {
            if (!ledgerId.trim()) {
                throw new Error('LEDGER_ID_REQUIRED');
            }

            const account = await this.requireGoogleAccount();

            const existingState = await this.loadState(account.id);
            await this.requireBackupEnabled(account.id);

            try {
                const spreadsheet = await this.requireSpreadsheet(account.id);

                await this.saveState(account.id, {
                    ...existingState,
                    connectionStatus: 'connected',
                    syncStatus: 'syncing',
                    spreadsheetId: spreadsheet.id,
                    lastErrorCode: null,
                });

                const entries =
                    await this.dependencies.ledgerEntryRepository.findByLedgerId(
                        ledgerId,
                    );

                const accounts =
                    await this.dependencies.accountRepository.findByLedgerId(
                        ledgerId,
                    );

                console.log('[SHEETS][HISTORY_DATABASE]', {
                    ledgerId,
                    entriesCount: entries.length,
                    accountsCount: accounts.length,
                });
                const accountById = new Map<string, Account>(
                    accounts.map((item) => [item.id, item]),
                );

                const sheetContext = await this.getOrCreateLedgerSheet(
                    spreadsheet.id,
                    ledgerId,
                );

                let syncedCount = 0;
                let failedCount = 0;
                let lastErrorCode: string | null = null;

                for (const entry of entries) {
                    try {
                        const ledgerAccount = accountById.get(entry.accountId);

                        if (!ledgerAccount) {
                            throw new Error('LEDGER_ACCOUNT_NOT_FOUND');
                        }

                        if (ledgerAccount.ledgerId !== entry.ledgerId) {
                            throw new Error('LEDGER_ACCOUNT_MISMATCH');
                        }

                        await this.upsertLedgerEntry(
                            spreadsheet.id,
                            sheetContext,
                            entry,
                            ledgerAccount,
                        );

                        syncedCount += 1;
                    } catch (cause) {
                        failedCount += 1;
                        lastErrorCode = this.getErrorCode(cause);
                    }
                }

                const pendingChanges =
                    await this.dependencies.exportOutboxRepository.countPendingEvents();

                const completedAt = this.dependencies.getCurrentTime();

                const syncState: SpreadsheetSyncState = {
                    connectionStatus: failedCount > 0
                        ? this.getConnectionStatusFromErrorCode(lastErrorCode)
                        : 'connected',
                    syncStatus: failedCount > 0 ? 'failed' : 'synced',
                    spreadsheetId: spreadsheet.id,
                    lastSyncedAt: syncedCount > 0
                        ? completedAt
                        : existingState.lastSyncedAt,
                    pendingChanges,
                    lastErrorCode,
                };

                await this.dependencies.syncStateRepository.save(
                    account.id,
                    syncState,
                );
console.log('[SHEETS][HISTORY_COMPLETE]', {
    ledgerId,
    processedCount: entries.length,
    syncedCount,
    failedCount,
    lastErrorCode,
});
                return {
                    processedCount: entries.length,
                    syncedCount,
                    failedCount,
                };
            } catch (cause) {
                await this.persistTopLevelError(
                    account.id,
                    existingState,
                    cause,
                );

                throw cause;
            }
        });
    }

    /* ------------------------------------------------------------------------ */
    /* Incremental synchronization                                              */
    /* ------------------------------------------------------------------------ */

    /**
     * Processes events from the local export outbox.
     *
     * Each event is marked SYNCED only after its spreadsheet operation succeeds.
     */
    async syncPendingEntries(): Promise<SpreadsheetSyncResult> {
        return this.runSerialized(async () => {
            const account = await this.requireGoogleAccount();

            // IMPORTANT: Verify backup consent before doing anything else.
            await this.requireBackupEnabled(account.id);

            const existingState = await this.loadState(account.id);

            try {
                const spreadsheet = await this.requireSpreadsheet(account.id);

                await this.saveState(account.id, {
                    ...existingState,
                    connectionStatus: 'connected',
                    syncStatus: 'syncing',
                    spreadsheetId: spreadsheet.id,
                    lastErrorCode: null,
                });

                const now = this.dependencies.getCurrentTime();

                // Recover events abandoned by a previous interrupted sync.
                await this.dependencies.exportOutboxRepository
                    .releaseStaleProcessingEvents(
                        now - this.dependencies.processingLeaseMs,
                        this.dependencies.maxAttempts,
                    );

                // Make eligible failed events available for another attempt.
                await this.dependencies.exportOutboxRepository
                    .retryFailedEvents(this.dependencies.maxAttempts);

                const result: SyncOperationResult = {
                    processedCount: 0,
                    syncedCount: 0,
                    failedCount: 0,
                    lastErrorCode: null,
                };

                const sheetContexts = new Map<string, LedgerSheetContext>();
                const accountCache = new Map<string, Account | null>();

                while (true) {
                    const events =
                        await this.dependencies.exportOutboxRepository
                            .claimPendingEvents(this.dependencies.batchSize);

                    if (events.length === 0) {
                        break;
                    }

                    for (const event of events) {
                        result.processedCount += 1;

                        const error = await this.processOutboxEvent(
                            spreadsheet.id,
                            event,
                            sheetContexts,
                            accountCache,
                        );

                        if (error) {
                            result.failedCount += 1;
                            result.lastErrorCode = error;
                            continue;
                        }

                        result.syncedCount += 1;
                    }
                }

                const pendingChanges =
                    await this.dependencies.exportOutboxRepository.countPendingEvents();

                const completedAt = this.dependencies.getCurrentTime();

                const finalState: SpreadsheetSyncState = {
                    connectionStatus: result.lastErrorCode
                        ? this.getConnectionStatusFromErrorCode(
                            result.lastErrorCode,
                        )
                        : 'connected',
                    syncStatus: result.failedCount > 0
                        ? 'failed'
                        : pendingChanges > 0
                            ? 'pending'
                            : 'synced',
                    spreadsheetId: spreadsheet.id,
                    lastSyncedAt: result.syncedCount > 0
                        ? completedAt
                        : existingState.lastSyncedAt,
                    pendingChanges,
                    lastErrorCode: result.lastErrorCode,
                };

                await this.dependencies.syncStateRepository.save(
                    account.id,
                    finalState,
                );

                return {
                    processedCount: result.processedCount,
                    syncedCount: result.syncedCount,
                    failedCount: result.failedCount,
                };
            } catch (cause) {
                await this.persistTopLevelError(
                    account.id,
                    existingState,
                    cause,
                );

                throw cause;
            }
        });
    }

    /* ------------------------------------------------------------------------ */
    /* Sync state                                                               */
    /* ------------------------------------------------------------------------ */

    async getSyncState(): Promise<SpreadsheetSyncState> {
        const account =
            await this.dependencies.googleAuthDataSource.restoreSession();

        if (!account) {
            return { ...DEFAULT_SYNC_STATE };
        }

        return this.loadState(account.id);
    }

    async markSyncPending(): Promise<void> {
        const account = await this.requireGoogleAccount();

        const currentState = await this.loadState(account.id);

        const pendingChanges =
            await this.dependencies.exportOutboxRepository.countPendingEvents();

        await this.dependencies.syncStateRepository.save(
            account.id,
            {
                ...currentState,
                syncStatus: 'pending',
                pendingChanges,
                lastErrorCode: null,
            },
        );
    }

    /* ------------------------------------------------------------------------ */
    /* Outbox event processing                                                  */
    /* ------------------------------------------------------------------------ */

    private async processOutboxEvent(
        spreadsheetId: string,
        event: ExportOutboxEvent,
        sheetContexts: Map<string, LedgerSheetContext>,
        accountCache: Map<string, Account | null>,
    ): Promise<string | null> {
        try {
            if (event.operation === 'DELETE') {
                /*
                 * The ledger repository currently exposes no delete/tombstone
                 * contract, and its shown writers only produce UPSERT events.
                 *
                 * Do not silently mark DELETE events as synced or erase audit history.
                 */
                throw new Error('OUTBOX_DELETE_OPERATION_NOT_SUPPORTED');
            }

            const entry =
                await this.dependencies.ledgerEntryRepository.findById(
                    event.entityId,
                );

            if (!entry) {
                throw new Error('LEDGER_ENTRY_NOT_FOUND');
            }

            let ledgerAccount = accountCache.get(entry.accountId);

            if (ledgerAccount === undefined) {
                ledgerAccount =
                    await this.dependencies.accountRepository.findById(
                        entry.accountId,
                    );

                accountCache.set(entry.accountId, ledgerAccount);
            }

            if (!ledgerAccount) {
                throw new Error('LEDGER_ACCOUNT_NOT_FOUND');
            }

            if (ledgerAccount.ledgerId !== entry.ledgerId) {
                throw new Error('LEDGER_ACCOUNT_MISMATCH');
            }

            let sheetContext = sheetContexts.get(entry.ledgerId);

            if (!sheetContext) {
                sheetContext = await this.getOrCreateLedgerSheet(
                    spreadsheetId,
                    entry.ledgerId,
                );

                sheetContexts.set(entry.ledgerId, sheetContext);
            }

            await this.upsertLedgerEntry(
                spreadsheetId,
                sheetContext,
                entry,
                ledgerAccount,
            );
        } catch (cause) {
            const errorCode = this.getErrorCode(cause);

            await this.dependencies.exportOutboxRepository.markAsFailed(
                event.id,
                errorCode,
            );

            return errorCode;
        }

        // If marking synced fails, leave the error visible.
        // The processing lease will recover the event later.
        await this.dependencies.exportOutboxRepository.markAsSynced(
            event.id,
        );

        return null;
    }

    /* ------------------------------------------------------------------------ */
    /* Spreadsheet and ledger tabs                                             */
    /* ------------------------------------------------------------------------ */

    private async requireSpreadsheet(
        googleAccountId: string,
    ) {
        const spreadsheet =
            await this.dependencies.googleSpreadsheetRepository
                .findSpreadsheet();

        if (!spreadsheet) {
            throw new Error('GOOGLE_SPREADSHEET_NOT_FOUND');
        }

        if (spreadsheet.ownerGoogleAccountId !== googleAccountId) {
            throw new Error('GOOGLE_SPREADSHEET_ACCOUNT_MISMATCH');
        }

        return spreadsheet;
    }

    private async getOrCreateLedgerSheet(
        spreadsheetId: string,
        ledgerId: string,
    ): Promise<LedgerSheetContext> {
        const title = this.getLedgerSheetTitle(ledgerId);

        let spreadsheet =
            await this.dependencies.googleSheetsDataSource
                .getSpreadsheet(spreadsheetId);

        const sheetExists = spreadsheet.sheets.some(
            (sheet) => sheet.properties.title === title,
        );

        if (!sheetExists) {
            await this.dependencies.googleSheetsDataSource
                .batchUpdateSpreadsheet(spreadsheetId, [
                    {
                        addSheet: {
                            properties: {
                                title,
                                gridProperties: {
                                    rowCount: 1000,
                                    columnCount: this.dependencies.rowMapper
                                        .getHeaders().length,
                                },
                            },
                        },
                    },
                ]);

            spreadsheet =
                await this.dependencies.googleSheetsDataSource
                    .getSpreadsheet(spreadsheetId);

            if (
                !spreadsheet.sheets.some(
                    (sheet) => sheet.properties.title === title,
                )
            ) {
                throw new Error('GOOGLE_LEDGER_SHEET_CREATION_FAILED');
            }
        }

        const range = this.getSheetRange(title);

        const values =
            await this.dependencies.googleSheetsDataSource.readValues(
                spreadsheetId,
                range,
            );

        const headers = this.dependencies.rowMapper.getHeaders();

        if (values.length === 0) {
            await this.dependencies.googleSheetsDataSource.updateValues(
                spreadsheetId,
                this.getSheetHeaderRange(title),
                [headers],
            );
        } else {
            const actualHeaders = values[0] ?? [];

            const headersMatch = headers.every(
                (header, index) => actualHeaders[index] === header,
            );

            if (!headersMatch) {
                throw new Error('GOOGLE_LEDGER_SHEET_HEADER_MISMATCH');
            }
        }

        const rowIndexByEntryId = new Map<string, number>();

        for (let index = 1; index < values.length; index += 1) {
            const entryId = values[index]?.[0];

            if (typeof entryId !== 'string' || !entryId) {
                continue;
            }

            if (rowIndexByEntryId.has(entryId)) {
                throw new Error('DUPLICATE_SPREADSHEET_ENTRY_ID');
            }

            // Spreadsheet rows are one-based. Row 1 contains the headers.
            rowIndexByEntryId.set(entryId, index + 1);
        }

        return {
            title,
            range,
            rowIndexByEntryId,
            nextRow: Math.max(2, values.length + 1),
        };
    }
    private async requireBackupEnabled(
        googleAccountId: string,
    ): Promise<void> {
        const settings =
            await this.dependencies.backupSettingsRepository
                .findByGoogleAccountId(googleAccountId);

        if (!settings?.enabled) {
            throw new Error('SPREADSHEET_BACKUP_DISABLED');
        }
    }

    /**
     * Deterministic, valid tab title.
     *
     * The hash helps prevent collisions after sanitizing ledger IDs.
     */
    private getLedgerSheetTitle(ledgerId: string): string {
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

        if (!safeId) {
            throw new Error('LEDGER_ID_REQUIRED');
        }

        let hash = 2166136261;

        for (let index = 0; index < ledgerId.length; index += 1) {
            hash = Math.imul(
                hash ^ ledgerId.charCodeAt(index),
                16777619,
            );
        }

        const hashSuffix = (hash >>> 0).toString(16);

        return `Ledger_${safeId.slice(0, 70)}_${hashSuffix}`;
    }

    private getSheetRange(title: string): string {
        return `${this.quoteSheetTitle(title)}!A:L`;
    }

    private getSheetHeaderRange(title: string): string {
        return `${this.quoteSheetTitle(title)}!A1:L1`;
    }

    private getSheetRowRange(
        title: string,
        rowNumber: number,
    ): string {
        return `${this.quoteSheetTitle(title)}!A${rowNumber}:L${rowNumber}`;
    }

    private quoteSheetTitle(title: string): string {
        return `'${title.replace(/'/g, "''")}'`;
    }

    /* ------------------------------------------------------------------------ */
    /* Ledger row mapping and idempotent writes                                 */
    /* ------------------------------------------------------------------------ */

    private toExportEntry(
        entry: LedgerEntry,
        account: Account,
    ): LedgerExportEntry {
        return {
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
        };
    }

    private async upsertLedgerEntry(
        spreadsheetId: string,
        context: LedgerSheetContext,
        entry: LedgerEntry,
        account: Account,
    ): Promise<void> {
        const values: GoogleSheetsCellValue[] =
            this.dependencies.rowMapper.mapEntry(
                this.toExportEntry(entry, account),
            );

        const existingRow =
            context.rowIndexByEntryId.get(entry.id);

        if (existingRow !== undefined) {
            await this.dependencies.googleSheetsDataSource.updateValues(
                spreadsheetId,
                this.getSheetRowRange(context.title, existingRow),
                [values],
            );

            return;
        }

        await this.dependencies.googleSheetsDataSource.appendValues(
            spreadsheetId,
            context.range,
            [values],
        );

        context.rowIndexByEntryId.set(entry.id, context.nextRow);

        context.nextRow += 1;
    }

    /* ------------------------------------------------------------------------ */
    /* Account and state helpers                                                */
    /* ------------------------------------------------------------------------ */

    private async requireGoogleAccount() {
        const account =
            await this.dependencies.googleAuthDataSource.restoreSession();

        if (!account) {
            throw new Error('GOOGLE_SIGN_IN_REQUIRED');
        }

        return account;
    }

    private async loadState(
        googleAccountId: string,
    ): Promise<SpreadsheetSyncState> {
        const stored =
            await this.dependencies.syncStateRepository
                .findByGoogleAccountId(googleAccountId);

        return stored ?? { ...DEFAULT_SYNC_STATE };
    }

    private async saveState(
        googleAccountId: string,
        state: SpreadsheetSyncState,
    ): Promise<void> {
        await this.dependencies.syncStateRepository.save(
            googleAccountId,
            state,
        );
    }

    private async persistTopLevelError(
        googleAccountId: string,
        previousState: SpreadsheetSyncState,
        cause: unknown,
    ): Promise<void> {
        const errorCode = this.getErrorCode(cause);

        const pendingChanges =
            await this.dependencies.exportOutboxRepository
                .countPendingEvents()
                .catch(() => previousState.pendingChanges);

        const state: SpreadsheetSyncState = {
            ...previousState,
            connectionStatus:
                this.getConnectionStatusFromErrorCode(errorCode),
            syncStatus: 'failed',
            pendingChanges,
            lastErrorCode: errorCode,
        };

        await this.saveState(googleAccountId, state);
    }

    private getErrorCode(cause: unknown): string {
        if (cause instanceof GoogleSheetsApiError) {
            return `GOOGLE_SHEETS_HTTP_${cause.statusCode}`;
        }

        if (cause instanceof Error && cause.message.trim()) {
            return cause.message;
        }

        return 'UNKNOWN_SPREADSHEET_SYNC_ERROR';
    }

    private getConnectionStatusFromErrorCode(
        errorCode: string | null,
    ): SpreadsheetSyncState['connectionStatus'] {
        if (!errorCode) {
            return 'connected';
        }

        if (
            errorCode === 'GOOGLE_SPREADSHEET_NOT_FOUND'
        ) {
            return 'spreadsheet_missing';
        }

        if (
            errorCode === 'GOOGLE_SPREADSHEET_ACCOUNT_MISMATCH' ||
            errorCode === 'GOOGLE_SIGN_IN_REQUIRED'
        ) {
            return 'disconnected';
        }

        if (
            errorCode === 'GOOGLE_SHEETS_HTTP_401' ||
            errorCode === 'GOOGLE_SHEETS_HTTP_403' ||
            errorCode === 'GOOGLE_DRIVE_SCOPE_NOT_GRANTED'
        ) {
            return 'reauthorization_required';
        }

        return 'error';
    }

    /* ------------------------------------------------------------------------ */
    /* Serialization                                                            */
    /* ------------------------------------------------------------------------ */

    /**
     * Prevents simultaneous operations in this repository instance from
     * racing during read-then-update/append operations.
     */
    private async runSerialized<T>(
        operation: () => Promise<T>,
    ): Promise<T> {
        const previous = this.operationQueue;

        let release!: () => void;

        this.operationQueue = new Promise<void>((resolve) => {
            release = resolve;
        });

        await previous;

        try {
            return await operation();
        } finally {
            release();
        }
    }

    /* ------------------------------------------------------------------------ */
    /* Configuration validation                                                */
    /* ------------------------------------------------------------------------ */

    private validateConfiguration(): void {
        if (
            !Number.isSafeInteger(this.dependencies.batchSize) ||
            this.dependencies.batchSize <= 0
        ) {
            throw new Error('INVALID_SPREADSHEET_SYNC_BATCH_SIZE');
        }

        if (
            !Number.isSafeInteger(this.dependencies.maxAttempts) ||
            this.dependencies.maxAttempts <= 0
        ) {
            throw new Error('INVALID_SPREADSHEET_SYNC_MAX_ATTEMPTS');
        }

        if (
            !Number.isFinite(this.dependencies.processingLeaseMs) ||
            this.dependencies.processingLeaseMs <= 0
        ) {
            throw new Error('INVALID_SPREADSHEET_PROCESSING_LEASE');
        }
    }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createSpreadsheetSyncRepository(
    dependencies: SpreadsheetSyncRepositoryDependencies,
): SpreadsheetSyncRepository {
    return new SpreadsheetSyncRepositoryImpl(dependencies);
}
