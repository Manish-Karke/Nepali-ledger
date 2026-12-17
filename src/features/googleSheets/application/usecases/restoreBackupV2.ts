import type {
  BackupRestoreResult,
} from '../../domain/entities/BackupSnapshot';
import type {
  BackupSnapshotDataSource,
} from '../../domain/repositories/BackupSnapshotDataSource';
import type {
  BackupSnapshotRepository,
} from '../../domain/repositories/BackupSnapshotRepository';

interface GoogleAccountSession {
  id: string;
}

interface GoogleAuthDataSource {
  restoreSession(): Promise<GoogleAccountSession | null>;
}

interface Dependencies {
  googleAuthDataSource: GoogleAuthDataSource;
  backupSnapshotRepository: BackupSnapshotRepository;
  snapshotDataSource: BackupSnapshotDataSource;
}

export type RestoreBackupV2Result =
  | { status: 'NO_V2_BACKUP' }
  | { status: 'RESTORED'; result: BackupRestoreResult };

export interface RestoreBackupV2Input {
  ledgerId: string;
  /** Called after a valid snapshot is found and immediately before SQLite import. */
  onRestoreStarting?: () => void;
}

export function createRestoreBackupV2UseCase(dependencies: Dependencies) {
  return async (input: RestoreBackupV2Input): Promise<RestoreBackupV2Result> => {
    if (!input.ledgerId.trim()) {
      throw new Error('RESTORE_LEDGER_ID_REQUIRED');
    }

    const account = await dependencies.googleAuthDataSource.restoreSession();
    if (!account) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }

    const snapshot = await dependencies.backupSnapshotRepository.findLatest({
      ledgerId: input.ledgerId,
      ownerGoogleAccountId: account.id,
    });

    if (!snapshot) {
      // This means no V2 manifest exists. It does NOT prove that a V1 backup exists or not.
      return { status: 'NO_V2_BACKUP' };
    }

    if (snapshot.ownerGoogleAccountId !== account.id) {
      throw new Error('BACKUP_OWNER_ACCOUNT_MISMATCH');
    }

    if (snapshot.ledgerId !== input.ledgerId) {
      throw new Error('BACKUP_LEDGER_ID_MISMATCH');
    }

    // The caller can now validate the active identity and move readiness into
    // RESTORING because all remote checks have passed and SQLite import is next.
    input.onRestoreStarting?.();

    const result = await dependencies.snapshotDataSource.restore(snapshot);
    return { status: 'RESTORED', result };
  };
}
