import type {
  BackupRestoreResult,
  BackupSnapshot,
  CreateBackupSnapshotInput,
} from '../entities/BackupSnapshot';

/** Local SQLite boundary for taking and restoring a complete ledger snapshot. */
export interface BackupSnapshotDataSource {
  create(input: CreateBackupSnapshotInput): Promise<BackupSnapshot>;
  restore(snapshot: BackupSnapshot): Promise<BackupRestoreResult>;
}
