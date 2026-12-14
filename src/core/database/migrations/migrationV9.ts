
import type { SQLiteDatabase } from 'expo-sqlite';

export async function migrateToV9(
  db: SQLiteDatabase,
): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(export_outbox);',
  );

  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has('processing_started_at')) {
    await db.execAsync(`
      ALTER TABLE export_outbox
      ADD COLUMN processing_started_at INTEGER;
    `);
  }
}
