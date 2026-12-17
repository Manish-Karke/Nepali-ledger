import type { BackupSnapshot } from '../entities/BackupSnapshot';

export interface BackupSnapshotLookup {
  ledgerId: string;
  ownerGoogleAccountId: string;
}

export interface BackupSnapshotRepository {
  save(snapshot: BackupSnapshot): Promise<void>;
  findLatest(input: BackupSnapshotLookup): Promise<BackupSnapshot | null>;
}
