export interface SpreadsheetSyncExecutor<TResult> {
    execute(): Promise<TResult>;
}

export interface RunLedgerMutationWithSpreadsheetSyncDependencies<
    TInput,
    TResult,
    TSyncResult,
> {
    executeMutation: (input: TInput) => Promise<TResult>;

    /**
     * Determines whether the local operation was committed.
     */
    isCommitted: (result: TResult) => boolean;

    syncPendingSpreadsheetChanges:
        SpreadsheetSyncExecutor<TSyncResult>;

    onSyncResult?: (result: TSyncResult) => void;

    onUnexpectedSyncError?: (error: unknown) => void;
}

export function createRunLedgerMutationWithSpreadsheetSync<
    TInput,
    TResult,
    TSyncResult,
>(
    dependencies: RunLedgerMutationWithSpreadsheetSyncDependencies<
        TInput,
        TResult,
        TSyncResult
    >,
): (input: TInput) => Promise<TResult> {
    return async (input: TInput): Promise<TResult> => {
        // 1. Commit the local mutation first.
        const result = await dependencies.executeMutation(input);

        // 2. Do not trigger cloud sync after a failed mutation.
        if (!dependencies.isCommitted(result)) {
            return result;
        }

        // 3. Trigger sync without blocking the local transaction result.
        void Promise.resolve()
            .then(() =>
                dependencies.syncPendingSpreadsheetChanges.execute(),
            )
            .then((syncResult) => {
                dependencies.onSyncResult?.(syncResult);
            })
            .catch((error: unknown) => {
                dependencies.onUnexpectedSyncError?.(error);
            });

        // 4. Return the original local result immediately.
        return result;
    };
}