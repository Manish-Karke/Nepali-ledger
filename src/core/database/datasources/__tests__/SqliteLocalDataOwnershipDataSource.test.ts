import type { SQLiteDatabase } from 'expo-sqlite';

import { SqliteLocalDataOwnershipDataSource } from '../SqliteLocalDataOwnershipDataSource';

type MetadataRow = { value: string };
type FakeTransaction = {
    runAsync: (
        sql: string,
        key: string,
        value: string,
    ) => Promise<{ changes: number }>;
};

describe('SqliteLocalDataOwnershipDataSource', () => {
    it('returns null when no owner metadata exists', async () => {
        const database = {
            getFirstAsync: jest.fn().mockResolvedValue(null),
            withExclusiveTransactionAsync: jest.fn(),
        } as unknown as SQLiteDatabase;

        const dataSource = new SqliteLocalDataOwnershipDataSource(database);

        await expect(dataSource.findOwnerGoogleAccountId()).resolves.toBeNull();
    });

    it('reads the previously stored owner ID', async () => {
        const database = {
            getFirstAsync: jest.fn().mockResolvedValue({
                value: 'google-account-1',
            } satisfies MetadataRow),
            withExclusiveTransactionAsync: jest.fn(),
        } as unknown as SQLiteDatabase;

        const dataSource = new SqliteLocalDataOwnershipDataSource(database);

        await expect(dataSource.findOwnerGoogleAccountId())
            .resolves.toBe('google-account-1');
    });

    it('fails closed when owner metadata is corrupt', async () => {
        const database = {
            getFirstAsync: jest.fn().mockResolvedValue({ value: '   ' }),
            withExclusiveTransactionAsync: jest.fn(),
        } as unknown as SQLiteDatabase;

        const dataSource = new SqliteLocalDataOwnershipDataSource(database);

        await expect(dataSource.findOwnerGoogleAccountId())
            .rejects.toThrow('LOCAL_DATA_OWNER_METADATA_INVALID');
    });

    it('inserts owner metadata in an exclusive transaction only once', async () => {
        const rows = new Map<string, string>();
        const transaction: FakeTransaction = {
            runAsync: jest.fn(async (_sql, key, value) => {
                if (rows.has(key)) {
                    return { changes: 0 };
                }

                rows.set(key, value);
                return { changes: 1 };
            }),
        };

        const database = {
            withExclusiveTransactionAsync: jest.fn(
                async (callback: (tx: FakeTransaction) => Promise<void>) => {
                    await callback(transaction);
                },
            ),
        } as unknown as SQLiteDatabase;

        const dataSource = new SqliteLocalDataOwnershipDataSource(database);

        await expect(
            dataSource.insertOwnerIfAbsent('google-account-1'),
        ).resolves.toBe(true);
        await expect(
            dataSource.insertOwnerIfAbsent('google-account-2'),
        ).resolves.toBe(false);

        expect(rows.size).toBe(1);
        expect([...rows.values()]).toEqual(['google-account-1']);
        expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(2);
    });
});
