import { migrateDatabase } from '../../../../../core/database/migrations';
import { createSqliteTestDatabase } from '../../../../ledger/data/repositories/test-utils/sqliteTestDatabase';
import type { VoiceTransactionDraft } from '../../../domain/entities/VoiceTransactionDraft';
import { VoiceTransactionCommitRepositoryImpl } from '../VoiceTransactionCommitRepositoryImpl';

const NOW = 1_700_000_000_000;

function draft(overrides: Partial<VoiceTransactionDraft> = {}): VoiceTransactionDraft {
  return {
    draftId: 'voice-draft-1',
    existingAccountId: null,
    personName: 'राम कुमार',
    newAccountPhoneNumber: null,
    amountPaisa: 500_000,
    type: 'LENT',
    note: 'loan',
    occurredAt: NOW,
    ...overrides,
  };
}

describe('VoiceTransactionCommitRepositoryImpl', () => {
  let database: ReturnType<typeof createSqliteTestDatabase>;
  let id = 0;
  let repository: VoiceTransactionCommitRepositoryImpl;

  beforeEach(async () => {
    database = createSqliteTestDatabase();
    await migrateDatabase(database.database);
    id = 0;
    repository = new VoiceTransactionCommitRepositoryImpl({
      database: database.database,
      generateId: () => `id-${++id}`,
      getCurrentTime: () => NOW,
    });
  });

  afterEach(() => database.close());

  it('creates a new account and transaction successfully', async () => {
    const result = await repository.commit(draft(), 'default-ledger');
    expect(result.success).toBe(true);

    const accounts = await database.database.getAllAsync<{ name: string }>(
      'SELECT name FROM accounts',
    );
    expect(accounts).toEqual([{ name: 'राम कुमार' }]);
  });

  it('creates a new account with a phone number', async () => {
    const result = await repository.commit(
      draft({ newAccountPhoneNumber: '9800000000' }),
      'default-ledger',
    );
    expect(result.success).toBe(true);
    const accounts = await database.database.getAllAsync<{ phone_number: string }>(
      'SELECT phone_number FROM accounts',
    );
    expect(accounts[0].phone_number).toBe('9800000000');
  });

  it('rolls back account creation failure', async () => {
    const failingDatabase = createSqliteTestDatabase();
    await migrateDatabase(failingDatabase.database);
    await failingDatabase.database.runAsync(
      `INSERT INTO accounts (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'duplicate-id',
      'default-ledger',
      'Existing',
      'existing',
      NOW,
    );
    const failingRepository = new VoiceTransactionCommitRepositoryImpl({
      database: failingDatabase.database,
      generateId: () => 'duplicate-id',
      getCurrentTime: () => NOW,
    });

    const result = await failingRepository.commit(draft(), 'default-ledger');
    expect(result.success).toBe(false);
    const entries = await failingDatabase.database.getAllAsync<{ id: string }>(
      'SELECT id FROM ledger_entries',
    );
    expect(entries).toHaveLength(0);
    failingDatabase.close();
  });

  it('rolls back transaction failure and leaves no orphan account', async () => {
    await database.database.runAsync(
      `INSERT INTO accounts (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'existing-account',
      'default-ledger',
      'Existing',
      'existing',
      NOW,
    );
    await database.database.runAsync(
      `INSERT INTO ledger_entries (
        id, draft_id, ledger_id, account_id, type, amount_paisa,
        occurred_at, created_at, source, revision, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      'existing-entry',
      'voice-draft-1',
      'default-ledger',
      'existing-account',
      'LENT',
      100,
      NOW,
      NOW,
      'VOICE',
      NOW,
    );

    const result = await repository.commit(draft(), 'default-ledger');
    expect(result.success).toBe(false);
    const accounts = await database.database.getAllAsync<{ id: string }>(
      'SELECT id FROM accounts WHERE id LIKE \'id-%\'',
    );
    expect(accounts).toHaveLength(0);
  });

  it('creates only the transaction for an existing account', async () => {
    await database.database.runAsync(
      `INSERT INTO accounts (
        id, ledger_id, name, normalized_name, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
      'existing-account',
      'default-ledger',
      'राम कुमार',
      'राम कुमार',
      NOW,
    );
    const result = await repository.commit(
      draft({ existingAccountId: 'existing-account' }),
      'default-ledger',
    );
    expect(result.success).toBe(true);
    const accounts = await database.database.getAllAsync<{ id: string }>(
      'SELECT id FROM accounts',
    );
    expect(accounts).toHaveLength(1);
  });
});
