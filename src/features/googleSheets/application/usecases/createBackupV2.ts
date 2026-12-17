import type {
  BackupSnapshot,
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

interface BackupSettingsRepository {
  findByGoogleAccountId(
    googleAccountId: string,
  ): Promise<{ enabled: boolean } | null>;
}

interface Dependencies {
  googleAuthDataSource: GoogleAuthDataSource;
  backupSettingsRepository: BackupSettingsRepository;
  snapshotDataSource: BackupSnapshotDataSource;
  backupSnapshotRepository: BackupSnapshotRepository;
  generateId: () => string;
  getCurrentTime: () => number;
}

export interface CreateBackupV2Input {
  ledgerId: string;
}

export interface CreateBackupV2Result {
  snapshotId: string;
  createdAt: number;
  rowCounts: Record<keyof BackupSnapshot['tables'], number>;
}

export function createCreateBackupV2UseCase(dependencies: Dependencies) {
  return async (input: CreateBackupV2Input): Promise<CreateBackupV2Result> => {
    if (!input.ledgerId.trim()) {
      throw new Error('BACKUP_LEDGER_ID_REQUIRED');
    }

    const account = await dependencies.googleAuthDataSource.restoreSession();
    if (!account) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }

    const settings = await dependencies.backupSettingsRepository
      .findByGoogleAccountId(account.id);

    if (!settings?.enabled) {
      throw new Error('SPREADSHEET_BACKUP_DISABLED');
    }

    const createdAt = dependencies.getCurrentTime();
    const snapshot = await dependencies.snapshotDataSource.create({
      snapshotId: dependencies.generateId(),
      ledgerId: input.ledgerId,
      ownerGoogleAccountId: account.id,
      createdAt,
    });

    await dependencies.backupSnapshotRepository.save(snapshot);

    return {
      snapshotId: snapshot.snapshotId,
      createdAt: snapshot.createdAt,
      rowCounts: {
        accounts: snapshot.tables.accounts.rows.length,
        ledger_entries: snapshot.tables.ledger_entries.rows.length,
        money_accounts: snapshot.tables.money_accounts.rows.length,
        income_entries: snapshot.tables.income_entries.rows.length,
        expense_categories: snapshot.tables.expense_categories.rows.length,
        expenses: snapshot.tables.expenses.rows.length,
        money_transfers: snapshot.tables.money_transfers.rows.length,
      },
    };
  };
}
