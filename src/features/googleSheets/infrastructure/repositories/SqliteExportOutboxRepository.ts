
import type {
    ExportOutboxEvent,
    ExportOutboxRepository,
} from '../../domain/repositories/ExportOutboxRepository';

import type {
    SqliteExportOutboxDataSource,
} from '../datasources/SqliteExportOutboxDataSource';

export class SqliteExportOutboxRepository
    implements ExportOutboxRepository {
    constructor(
        private readonly dataSource: SqliteExportOutboxDataSource,
    ) { }

    async claimPendingEvents(
        limit: number,
    ): Promise<ExportOutboxEvent[]> {
        return this.dataSource.claimPendingEvents(limit);
    }

    async markAsSynced(eventId: string): Promise<void> {
        await this.dataSource.markAsSynced(eventId);
    }

    async markAsFailed(
        eventId: string,
        error: string,
    ): Promise<void> {
        await this.dataSource.markAsFailed(eventId, error);
    }

   async releaseStaleProcessingEvents(
  cutoffTimestamp: number,
  maxAttempts: number,
): Promise<number> {
  return this.dataSource.releaseStaleProcessingEvents(
    cutoffTimestamp,
    maxAttempts,
  );
}
    async retryFailedEvents(
        maxAttempts: number,
    ): Promise<number> {
        return this.dataSource.retryFailedEvents(maxAttempts);
    }

    async countPendingEvents(): Promise<number> {
        return this.dataSource.countPendingEvents();
    }
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createSqliteExportOutboxRepository(
    dataSource: SqliteExportOutboxDataSource,
): ExportOutboxRepository {
    return new SqliteExportOutboxRepository(dataSource);
}
