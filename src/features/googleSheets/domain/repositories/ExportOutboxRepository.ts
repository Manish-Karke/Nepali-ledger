
export type ExportOperation = 'UPSERT' | 'DELETE';

export type ExportOutboxStatus =
    | 'PENDING'
    | 'PROCESSING'
    | 'SYNCED'
    | 'FAILED';

export interface ExportOutboxEvent {
    id: string;
    entityId: string;
    operation: ExportOperation;
    status: ExportOutboxStatus;
    attempts: number;
    createdAt: number;
    lastError: string | null;
}

/**
 * Repository contract for managing the SQLite export outbox.
 *
 * The outbox tracks changes that must be exported to Google Sheets.
 */
export interface ExportOutboxRepository {
    /**
     * Atomically claims pending events for processing.
     * Claimed events should transition from PENDING to PROCESSING.
     */
    claimPendingEvents(
        limit: number,
    ): Promise<ExportOutboxEvent[]>;

    /**
     * Marks an actively processing event as successfully exported.
     */
    markAsSynced(eventId: string): Promise<void>;

    /**
     * Marks an actively processing event as failed.
     */
    markAsFailed(
        eventId: string,
        error: string,
    ): Promise<void>;

    /**
     * Releases events whose processing lease has expired.
     * cutoffTimestamp is expressed in milliseconds.
     */
    releaseStaleProcessingEvents(
        cutoffTimestamp: number,
        maxAttempts: number,
    ): Promise<number>;

    /**
     * Makes eligible failed events available for another attempt.
     */
    retryFailedEvents(
        maxAttempts: number,
    ): Promise<number>;

    /**
     * Returns the number of events currently waiting for processing.
     */
    countPendingEvents(): Promise<number>;
}
