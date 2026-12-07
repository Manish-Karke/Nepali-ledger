
import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDatabase } from './migrations';

const DATABASE_NAME = 'nepali-ledger.db';

let databasePromise: Promise<SQLiteDatabase> | null = null;

async function openAndInitializeDatabase(): Promise<SQLiteDatabase> {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

    try {
        await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
    `);

        await migrateDatabase(db);
        const columns = await db.getAllAsync(
            'PRAGMA table_info(accounts);'
        );

        console.log('ACCOUNTS TABLE SCHEMA:', columns);
        return db;
    } catch (error) {
        await db.closeAsync();
        throw error;
    }
}

export function getDatabase(): Promise<SQLiteDatabase> {
    if (!databasePromise) {
        databasePromise = openAndInitializeDatabase().catch((error: unknown) => {
            databasePromise = null;
            throw error;
        });
    }

    return databasePromise;
}