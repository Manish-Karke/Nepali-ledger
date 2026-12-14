
import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  ExportOutboxEvent,
  ExportOperation,
  ExportOutboxStatus,
} from '../../domain/repositories/ExportOutboxRepository';

/* -------------------------------------------------------------------------- */
/* Database row                                                               */
/* -------------------------------------------------------------------------- */

interface ExportOutboxRow {
  id: string;
  entity_id: string;
  operation: ExportOperation;
  status: ExportOutboxStatus;
  attempts: number;
  created_at: number;
  last_error: string | null;
}

/* -------------------------------------------------------------------------- */
/* Data source contract                                                       */
/* -------------------------------------------------------------------------- */

export interface SqliteExportOutboxDataSource {
  claimPendingEvents(
    limit: number,
  ): Promise<ExportOutboxEvent[]>;

  markAsSynced(eventId: string): Promise<void>;

  markAsFailed(eventId: string, error: string): Promise<void>;

  releaseStaleProcessingEvents(
    cutoffTimestamp: number,
    maxAttempts: number,
  ): Promise<number>;

  retryFailedEvents(maxAttempts: number): Promise<number>;

  countPendingEvents(): Promise<number>;
}

/* -------------------------------------------------------------------------- */
/* Implementation                                                             */
/* -------------------------------------------------------------------------- */

export class SqliteExportOutboxDataSourceImpl
  implements SqliteExportOutboxDataSource
{
  constructor(
    private readonly database: SQLiteDatabase,
    private readonly getCurrentTime: () => number = Date.now,
  ) {}

  /**
   * Atomically claims pending events.
   *
   * Each claimed event:
   * - changes from PENDING to PROCESSING
   * - increments attempts
   * - receives a processing_started_at timestamp
   */
  async claimPendingEvents(
    limit: number,
  ): Promise<ExportOutboxEvent[]> {
    this.assertPositiveInteger(limit, 'INVALID_OUTBOX_CLAIM_LIMIT');

    const claimedEvents: ExportOutboxEvent[] = [];
    const processingStartedAt = this.getCurrentTime();

    await this.database.withExclusiveTransactionAsync(
      async (transaction) => {
        const rows = await transaction.getAllAsync<ExportOutboxRow>(
          `
            SELECT
              id,
              entity_id,
              operation,
              status,
              attempts,
              created_at,
              last_error
            FROM export_outbox
            WHERE status = 'PENDING'
            ORDER BY created_at ASC, id ASC
            LIMIT ?;
          `,
          limit,
        );

        for (const row of rows) {
          const updateResult = await transaction.runAsync(
            `
              UPDATE export_outbox
              SET
                status = 'PROCESSING',
                attempts = attempts + 1,
                processing_started_at = ?
              WHERE id = ?
                AND status = 'PENDING';
            `,
            processingStartedAt,
            row.id,
          );

          // Defensive check: never return an event that was not claimed.
          if (updateResult.changes !== 1) {
            continue;
          }

          claimedEvents.push({
            id: row.id,
            entityId: row.entity_id,
            operation: row.operation,
            status: 'PROCESSING',
            attempts: row.attempts + 1,
            createdAt: row.created_at,
            lastError: row.last_error,
          });
        }
      },
    );

    return claimedEvents;
  }

  /**
   * Marks an actively processing event as successfully exported.
   */
  async markAsSynced(eventId: string): Promise<void> {
    this.assertEventId(eventId);

    const result = await this.database.runAsync(
      `
        UPDATE export_outbox
        SET
          status = 'SYNCED',
          last_error = NULL,
          processing_started_at = NULL
        WHERE id = ?
          AND status = 'PROCESSING';
      `,
      eventId,
    );

    if (result.changes === 0) {
      await this.assertEventCanBeMarked(
        eventId,
        'SYNCED',
      );
    }
  }

  /**
   * Marks an actively processing event as failed.
   *
   * It remains in the outbox and can be retried later.
   */
  async markAsFailed(
    eventId: string,
    error: string,
  ): Promise<void> {
    this.assertEventId(eventId);

    const normalizedError = error.trim() || 'UNKNOWN_EXPORT_ERROR';

    const result = await this.database.runAsync(
      `
        UPDATE export_outbox
        SET
          status = 'FAILED',
          last_error = ?,
          processing_started_at = NULL
        WHERE id = ?
          AND status = 'PROCESSING';
      `,
      normalizedError,
      eventId,
    );

    if (result.changes === 0) {
      await this.assertEventCanBeMarked(
        eventId,
        'FAILED',
      );
    }
  }

  /**
   * Returns abandoned PROCESSING events to PENDING.
   *
   * cutoffTimestamp means: processing_started_at <= cutoffTimestamp.
   */
 async releaseStaleProcessingEvents(
  cutoffTimestamp: number,
  maxAttempts: number,
): Promise<number> {
  this.assertTimestamp(cutoffTimestamp);

  this.assertPositiveInteger(
    maxAttempts,
    'INVALID_MAX_EXPORT_ATTEMPTS',
  );

  const result = await this.database.runAsync(
    `
      UPDATE export_outbox
      SET
        status = CASE
          WHEN attempts < ? THEN 'PENDING'
          ELSE 'FAILED'
        END,
        last_error = CASE
          WHEN attempts >= ?
            THEN COALESCE(last_error, 'MAX_ATTEMPTS_REACHED')
          ELSE last_error
        END,
        processing_started_at = NULL
      WHERE status = 'PROCESSING'
        AND processing_started_at <= ?;
    `,
    maxAttempts,
    maxAttempts,
    cutoffTimestamp,
  );

  return result.changes;
}
  /**
   * Makes failed events eligible for retry.
   *
   * Only events below maxAttempts are returned to PENDING.
   */
  async retryFailedEvents(
    maxAttempts: number,
  ): Promise<number> {
    this.assertPositiveInteger(
      maxAttempts,
      'INVALID_MAX_EXPORT_ATTEMPTS',
    );

    const result = await this.database.runAsync(
      `
        UPDATE export_outbox
        SET
          status = 'PENDING',
          processing_started_at = NULL
        WHERE status = 'FAILED'
          AND attempts < ?;
      `,
      maxAttempts,
    );

    return result.changes;
  }

  /**
   * Counts events currently waiting to be processed.
   *
   * FAILED events are excluded until they are explicitly made retryable.
   */
  async countPendingEvents(): Promise<number> {
    const result = await this.database.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM export_outbox
        WHERE status = 'PENDING';
      `,
    );

    return result?.count ?? 0;
  }

  /* ------------------------------------------------------------------------ */
  /* Private helpers                                                          */
  /* ------------------------------------------------------------------------ */

  private assertEventId(eventId: string): void {
    if (!eventId.trim()) {
      throw new Error('OUTBOX_EVENT_ID_REQUIRED');
    }
  }

  private assertPositiveInteger(
    value: number,
    errorCode: string,
  ): void {
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(errorCode);
    }
  }

  private assertTimestamp(timestamp: number): void {
    if (!Number.isFinite(timestamp) || timestamp < 0) {
      throw new Error('INVALID_OUTBOX_TIMESTAMP');
    }
  }

  private async assertEventCanBeMarked(
    eventId: string,
    targetStatus: 'SYNCED' | 'FAILED',
  ): Promise<void> {
    const row = await this.database.getFirstAsync<{
      status: ExportOutboxStatus;
    }>(
      `
        SELECT status
        FROM export_outbox
        WHERE id = ?;
      `,
      eventId,
    );

    if (!row) {
      throw new Error('OUTBOX_EVENT_NOT_FOUND');
    }

    // Repeated successful completion is safe and idempotent.
    if (targetStatus === 'SYNCED' && row.status === 'SYNCED') {
      return;
    }

    // Repeated failure marking is also safe.
    if (targetStatus === 'FAILED' && row.status === 'FAILED') {
      return;
    }

    throw new Error('OUTBOX_EVENT_NOT_PROCESSING');
  }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createSqliteExportOutboxDataSource(
  database: SQLiteDatabase,
  getCurrentTime: () => number = Date.now,
): SqliteExportOutboxDataSource {
  return new SqliteExportOutboxDataSourceImpl(
    database,
    getCurrentTime,
  );
}
