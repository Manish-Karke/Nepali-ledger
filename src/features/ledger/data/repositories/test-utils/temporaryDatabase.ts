
import {
    mkdtempSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function createTemporaryDatabasePath(): {
    databasePath: string;
    cleanup: () => void;
} {
    const directory = mkdtempSync(
        join(tmpdir(), 'nepali-ledger-test-'),
    );

    const databasePath = join(
        directory,
        'test.db',
    );

    return {
        databasePath,
        cleanup: () => {
            rmSync(directory, {
                recursive: true,
                force: true,
            });
        },
    };
}
