import { useCallback, useEffect, useRef, useState } from 'react';

import { useAppDependencies } from '@/di/AppDependenciesProvider';

import type { SpreadsheetSyncResult } from '../../domain/types/SpreadsheetSyncResult';

export type GoogleSheetsBackupStatus =
    | 'loading'
    | 'disconnected'
    | 'disabled'
    | 'enabled'
    | 'error';

function getErrorMessage(cause: unknown): string {
    if (cause instanceof Error) {
        return cause.message;
    }

    return 'SPREADSHEET_BACKUP_FAILED';
}

export function useGoogleSheetsBackupViewModel() {
    const {
        ledgerId,
        getSpreadsheetBackupStatus,
        enableSpreadsheetBackup,
        disableSpreadsheetBackup,
    } = useAppDependencies();

    const [status, setStatus] =
        useState<GoogleSheetsBackupStatus>('loading');

    const [googleEmail, setGoogleEmail] =
        useState<string | null>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const [spreadsheetUrl, setSpreadsheetUrl] =
        useState<string | null>(null);

    const [lastSyncResult, setLastSyncResult] =
        useState<SpreadsheetSyncResult | null>(null);

    const operationInProgressRef = useRef(false);

    const refreshStatus = useCallback(async () => {
        const result = await getSpreadsheetBackupStatus.execute();
        console.log('[SHEETS][BACKUP_STATUS]', {
            accountId: result.account?.id,
            backupEnabled: result.settings?.enabled,
            settingsAccountId: result.settings?.googleAccountId,
        });
        setGoogleEmail(result.account?.email ?? null);

        if (!result.account) {
            setStatus('disconnected');
            return;
        }

        setStatus(result.settings?.enabled ? 'enabled' : 'disabled');
    }, [getSpreadsheetBackupStatus]);

    const reload = useCallback(async () => {
        setIsRefreshing(true);
        setError(null);

        try {
            await refreshStatus();
        } catch (cause) {
            setStatus('error');
            setError(getErrorMessage(cause));
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [refreshStatus]);

    useEffect(() => {
        void reload();
    }, [reload]);

    const enableBackup = useCallback(async () => {
        console.log('[SHEETS][ENABLE_HANDLER_ENTERED]', {
        ledgerId,
        status,
    });
        if (operationInProgressRef.current) {
            return;
        }

        operationInProgressRef.current = true;
        setIsSubmitting(true);
        setError(null);
        setNotice(null);
        setLastSyncResult(null);

        try {
            console.log('[SHEETS][ENABLE_REQUEST]', {
                ledgerId,
            });

            const result = await enableSpreadsheetBackup.execute({
                ledgerId,
                backupConsent: true,
            });

            if (result.status === 'CANCELLED') {
                setNotice('DRIVE_AUTHORIZATION_CANCELLED');
                await refreshStatus();
                return;
            }

            console.log('[SHEETS][ENABLE_RESULT]', {
                ledgerId,
                spreadsheetId: result.spreadsheet.id,
                initialExport: result.initialExport,
            });

            setSpreadsheetUrl(result.spreadsheet.url);
            setLastSyncResult(result.initialExport);
            setStatus('enabled');

            if (result.initialExport.failedCount > 0) {
                setNotice('SPREADSHEET_BACKUP_ENABLED_WITH_ERRORS');
                setError(
                    `Historical export incomplete: ${result.initialExport.syncedCount}/${result.initialExport.processedCount} entries synced.`,
                );
            } else {
                setNotice('SPREADSHEET_BACKUP_ENABLED');
            }

            await refreshStatus();
        } catch (cause) {
            console.error('[SHEETS][ENABLE_ERROR]', cause);

            setError(getErrorMessage(cause));

            try {
                await refreshStatus();
            } catch {
                setStatus('error');
            }
        } finally {
            operationInProgressRef.current = false;
            setIsSubmitting(false);
        }
    }, [
        enableSpreadsheetBackup,
        ledgerId,
        refreshStatus,
    ]);

    const disableBackup = useCallback(async () => {
        if (operationInProgressRef.current) {
            return;
        }

        operationInProgressRef.current = true;
        setIsSubmitting(true);
        setError(null);
        setNotice(null);

        try {
            // Read the current account at action time. This avoids
            // relying on a potentially stale account from the UI.
            const current = await getSpreadsheetBackupStatus.execute();

            if (!current.account) {
                throw new Error('GOOGLE_SIGN_IN_REQUIRED');
            }

            await disableSpreadsheetBackup.execute(current.account.id);

            setStatus('disabled');
            setLastSyncResult(null);
            setSpreadsheetUrl(null);
            setNotice('SPREADSHEET_BACKUP_DISABLED');

            await refreshStatus();
        } catch (cause) {
            setError(getErrorMessage(cause));
        } finally {
            operationInProgressRef.current = false;
            setIsSubmitting(false);
        }
    }, [
        disableSpreadsheetBackup,
        getSpreadsheetBackupStatus,
        refreshStatus,
    ]);

    return {
        status,
        googleEmail,
        isLoading,
        isRefreshing,
        isSubmitting,
        error,
        notice,
        spreadsheetUrl,
        lastSyncResult,
        reload,
        enableBackup,
        disableBackup,
    };
}