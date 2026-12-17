
import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDatabase } from './migrations/migration';

const DATABASE_NAME = 'nepali-ledger.db';

let databasePromise: Promise<SQLiteDatabase> | null = null;

async function openAndInitializeDatabase(): Promise<SQLiteDatabase> {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    // TEMPORARY DIAGNOSTIC: identify the actual SQLite file.
    const databaseLocations = await db.getAllAsync<{
        seq: number;
        name: string;
        file: string;
    }>('PRAGMA database_list;');

    console.log('[DB] REQUESTED DATABASE:', DATABASE_NAME);
    console.log('[DB] ACTUAL DATABASE LOCATION:', databaseLocations);
    try {
        await db.execAsync(`
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;
        `);

        // Always complete migrations before exposing the database.
        await migrateDatabase(db);

        // Verify the actual ledger_entries table.
        const ledgerColumns = await db.getAllAsync<{
            cid: number;
            name: string;
            type: string;
        }>('PRAGMA table_info(ledger_entries);');

        console.log(
            '[DB] LEDGER ENTRIES SCHEMA:',
            ledgerColumns,
        );

        // Verify the database migration version.
        const version = await db.getFirstAsync<{
            user_version: number;
        }>('PRAGMA user_version;');

        console.log('[DB] DATABASE VERSION:', version);

        const columnNames = new Set(
            ledgerColumns.map((column) => column.name),
        );

        if (
            !columnNames.has('reversal_of_entry_id') ||
            !columnNames.has('reversal_reason')
        ) {
            throw new Error(
                'DATABASE_SCHEMA_INVALID: Reversal columns are missing.',
            );
        }

        return db;
    } catch (error) {
        await db.closeAsync();
        throw error;
    }
}

export function getDatabase(): Promise<SQLiteDatabase> {
    if (!databasePromise) {
        databasePromise = openAndInitializeDatabase().catch(
            (error: unknown) => {
                databasePromise = null;
                throw error;
            },
        );
    }

    return databasePromise;
}
