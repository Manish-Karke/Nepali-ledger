
import { DatabaseSync } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

type SqliteTestValue =
    | string
    | number
    | bigint
    | null
    | Uint8Array;

export function createSqliteTestDatabase(
    databasePath: string = ':memory:',
): {
    database: SQLiteDatabase;
    close: () => void;
} {
    const nativeDatabase = new DatabaseSync(databasePath);

    nativeDatabase.exec('PRAGMA foreign_keys = ON;');

    const adapter = {
        execAsync: async (sql: string): Promise<void> => {
            nativeDatabase.exec(sql);
        },

        runAsync: async (
            sql: string,
            ...params: SqliteTestValue[]
        ) => {
            const result = nativeDatabase
                .prepare(sql)
                .run(...params);

            return {
                lastInsertRowId: Number(result.lastInsertRowid),
                changes: Number(result.changes),
            };
        },

        getFirstAsync: async <T>(
            sql: string,
            ...params: SqliteTestValue[]
        ): Promise<T | null> => {
            const result = nativeDatabase
                .prepare(sql)
                .get(...params);

            return (result as T | undefined) ?? null;
        },

        getAllAsync: async <T>(
            sql: string,
            ...params: SqliteTestValue[]
        ): Promise<T[]> => {
            return nativeDatabase
                .prepare(sql)
                .all(...params) as T[];
        },

        withTransactionAsync: async (
            task: () => Promise<void>,
        ): Promise<void> => {
            nativeDatabase.exec('BEGIN');

            try {
                await task();
                nativeDatabase.exec('COMMIT');
            } catch (error) {
                nativeDatabase.exec('ROLLBACK');
                throw error;
            }
        },

        withExclusiveTransactionAsync: async (
            task: (transaction: SQLiteDatabase) => Promise<void>,
        ): Promise<void> => {
            nativeDatabase.exec('BEGIN IMMEDIATE');

            try {
                await task(adapter as unknown as SQLiteDatabase);
                nativeDatabase.exec('COMMIT');
            } catch (error) {
                nativeDatabase.exec('ROLLBACK');
                throw error;
            }
        },
    };

    return {
        database: adapter as unknown as SQLiteDatabase,
        close: () => nativeDatabase.close(),
    };
}
