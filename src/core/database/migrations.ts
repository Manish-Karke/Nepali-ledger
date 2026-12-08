
import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_VERSION = 6;

type ColumnInfo = {
    name: string;
};

type DatabaseVersion = {
    user_version: number;
};

async function getColumnNames(
    db: SQLiteDatabase,
    tableName: string,
): Promise<Set<string>> {
    const columns = await db.getAllAsync<ColumnInfo>(
        `PRAGMA table_info(${tableName});`,
    );

    return new Set(columns.map((column) => column.name));
}

// Ensure reversal columns and index exist.
async function ensureReversalColumns(
    db: SQLiteDatabase,
): Promise<void> {
    const columns = await getColumnNames(
        db,
        'ledger_entries',
    );

    if (!columns.has('reversal_of_entry_id')) {
        console.log(
            '[DB MIGRATION] Adding reversal_of_entry_id',
        );

        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN reversal_of_entry_id TEXT
            REFERENCES ledger_entries(id);
        `);
    }

    if (!columns.has('reversal_reason')) {
        console.log(
            '[DB MIGRATION] Adding reversal_reason',
        );

        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN reversal_reason TEXT;
        `);
    }

    await db.execAsync(`
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_ledger_entries_reversal_of
        ON ledger_entries(reversal_of_entry_id)
        WHERE reversal_of_entry_id IS NOT NULL;
    `);
}

// Ensure replacement column and index exist.
async function ensureReplacementColumn(
    db: SQLiteDatabase,
): Promise<void> {
    const columns = await getColumnNames(
        db,
        'ledger_entries',
    );

    if (!columns.has('replacement_for_entry_id')) {
        console.log(
            '[DB MIGRATION] Adding replacement_for_entry_id',
        );

        await db.execAsync(`
            ALTER TABLE ledger_entries
            ADD COLUMN replacement_for_entry_id TEXT
            REFERENCES ledger_entries(id);
        `);
    }

    await db.execAsync(`
        CREATE UNIQUE INDEX IF NOT EXISTS
        idx_ledger_entries_replacement_for
        ON ledger_entries(replacement_for_entry_id)
        WHERE replacement_for_entry_id IS NOT NULL;
    `);
}

export async function migrateDatabase(
    db: SQLiteDatabase,
): Promise<void> {
    const result = await db.getFirstAsync<DatabaseVersion>(
        'PRAGMA user_version;',
    );

    const currentVersion = result?.user_version ?? 0;

    console.log(
        '[DB MIGRATION] Current version:',
        currentVersion,
    );

    console.log(
        '[DB MIGRATION] Target version:',
        DATABASE_VERSION,
    );

    await db.withTransactionAsync(async () => {
        // V1: Initial database schema
        if (currentVersion < 1) {
            await db.execAsync(`
                CREATE TABLE accounts (
                    id TEXT PRIMARY KEY NOT NULL,
                    ledger_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    normalized_name TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );

                CREATE INDEX idx_accounts_ledger_id
                    ON accounts(ledger_id);

                CREATE TABLE ledger_entries (
                    id TEXT PRIMARY KEY NOT NULL,
                    draft_id TEXT NOT NULL UNIQUE,
                    ledger_id TEXT NOT NULL,
                    account_id TEXT NOT NULL,
                    type TEXT NOT NULL CHECK (
                        type IN (
                            'LENT',
                            'BORROWED',
                            'REPAYMENT_RECEIVED',
                            'REPAYMENT_MADE'
                        )
                    ),
                    amount_paisa INTEGER NOT NULL CHECK (
                        amount_paisa > 0
                    ),
                    note TEXT,
                    occurred_at INTEGER NOT NULL,
                    created_at INTEGER NOT NULL,
                    source TEXT NOT NULL CHECK (
                        source IN ('VOICE', 'MANUAL')
                    ),
                    revision INTEGER NOT NULL DEFAULT 1,
                    updated_at INTEGER NOT NULL,
                    deleted_at INTEGER,
                    FOREIGN KEY (account_id)
                        REFERENCES accounts(id)
                        ON DELETE RESTRICT
                );

                CREATE INDEX idx_entries_ledger_occurred
                    ON ledger_entries(
                        ledger_id,
                        occurred_at DESC
                    );

                CREATE INDEX idx_entries_account
                    ON ledger_entries(account_id);

                CREATE TABLE export_outbox (
                    id TEXT PRIMARY KEY NOT NULL,
                    entity_id TEXT NOT NULL,
                    operation TEXT NOT NULL CHECK (
                        operation IN ('UPSERT', 'DELETE')
                    ),
                    status TEXT NOT NULL CHECK (
                        status IN (
                            'PENDING',
                            'PROCESSING',
                            'SYNCED',
                            'FAILED'
                        )
                    ),
                    attempts INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL,
                    last_error TEXT
                );

                CREATE INDEX idx_outbox_status_created
                    ON export_outbox(status, created_at);

                CREATE TABLE app_metadata (
                    key TEXT PRIMARY KEY NOT NULL,
                    value TEXT NOT NULL
                );
            `);
        }

        // V2: Add phone number to accounts.
        if (currentVersion < 2) {
            await db.execAsync(`
                ALTER TABLE accounts
                ADD COLUMN phone_number TEXT;
            `);
        }

        // V3: Add reversal metadata for older databases.
        if (currentVersion < 3) {
            await db.execAsync(`
                ALTER TABLE ledger_entries
                ADD COLUMN reversal_of_entry_id TEXT
                REFERENCES ledger_entries(id);

                ALTER TABLE ledger_entries
                ADD COLUMN reversal_reason TEXT;
            `);
        }

        // Always reconcile the actual database schema.
        // This also repairs databases whose user_version
        // was advanced without all columns being created.
        await ensureReversalColumns(db);
        await ensureReplacementColumn(db);

        // Update version only after schema changes succeed.
        if (currentVersion < DATABASE_VERSION) {
            await db.execAsync(
                `PRAGMA user_version = ${DATABASE_VERSION};`,
            );
        }
    });

    // Verify schema after the transaction completes.
    const finalVersion = await db.getFirstAsync<DatabaseVersion>(
        'PRAGMA user_version;',
    );

    const finalColumns = await getColumnNames(
        db,
        'ledger_entries',
    );

    const hasReversalId = finalColumns.has(
        'reversal_of_entry_id',
    );

    const hasReversalReason = finalColumns.has(
        'reversal_reason',
    );

    const hasReplacementId = finalColumns.has(
        'replacement_for_entry_id',
    );

    console.log(
        '[DB MIGRATION] Final version:',
        finalVersion?.user_version,
    );

    console.log(
        '[DB MIGRATION] Reversal column exists:',
        hasReversalId,
    );

    console.log(
        '[DB MIGRATION] Reversal reason exists:',
        hasReversalReason,
    );

    console.log(
        '[DB MIGRATION] Replacement column exists:',
        hasReplacementId,
    );

    if (
        !hasReversalId ||
        !hasReversalReason ||
        !hasReplacementId ||
        finalVersion?.user_version !== DATABASE_VERSION
    ) {
        throw new Error(
            'DATABASE_MIGRATION_VERIFICATION_FAILED',
        );
    }

    console.log(
        '[DB MIGRATION] Schema verification successful.',
    );
}
