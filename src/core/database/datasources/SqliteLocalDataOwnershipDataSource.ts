import type { SQLiteDatabase } from 'expo-sqlite';

import type { LocalDataOwnershipDataSource } from '../../data/datasources/LocalDataOwnershipDataSource';

const OWNER_METADATA_KEY =
    'nepali-ledger.local-data-owner.google-account-id.v1';

type MetadataRow = {
    value: string;
};

/** SQLite implementation backed by the existing app_metadata table. */
export class SqliteLocalDataOwnershipDataSource
implements LocalDataOwnershipDataSource {
    constructor(private readonly database: SQLiteDatabase) {}

    async findOwnerGoogleAccountId(): Promise<string | null> {
        const row = await this.database.getFirstAsync<MetadataRow>(
            `SELECT value
             FROM app_metadata
             WHERE key = ?
             LIMIT 1`,
            OWNER_METADATA_KEY,
        );

        if (row === null) {
            return null;
        }

        if (
            typeof row.value !== 'string' ||
            row.value.trim().length === 0
        ) {
            // Treat corrupt metadata as a hard failure. Never interpret it as
            // an unowned database that another Google account may claim.
            throw new Error('LOCAL_DATA_OWNER_METADATA_INVALID');
        }

        return row.value;
    }

    async insertOwnerIfAbsent(
        googleAccountId: string,
    ): Promise<boolean> {
        let inserted = false;

        await this.database.withExclusiveTransactionAsync(
            async (transaction) => {
                const result = await transaction.runAsync(
                    `INSERT OR IGNORE INTO app_metadata (key, value)
                     VALUES (?, ?)`,
                    OWNER_METADATA_KEY,
                    googleAccountId,
                );

                inserted = result.changes === 1;
            },
        );

        return inserted;
    }
}
