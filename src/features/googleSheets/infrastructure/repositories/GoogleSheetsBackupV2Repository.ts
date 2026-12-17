import {
  BACKUP_FORMAT_VERSION,
  BACKUP_TABLES,
  assertBackupSnapshot,
  type BackupRow,
  type BackupSnapshot,
  type BackupTableName,
  type BackupTableSnapshot,
} from '../../domain/entities/BackupSnapshot';
import type {
  BackupSnapshotLookup,
  BackupSnapshotRepository,
} from '../../domain/repositories/BackupSnapshotRepository';
import type {
  GoogleSheetsCellValue,
  GoogleSheetsDataSource,
} from '../datasources/GoogleSheetsDataSource';

interface SpreadsheetReference {
  id: string;
  ownerGoogleAccountId: string;
}

interface GoogleSpreadsheetRepository {
  findSpreadsheet(): Promise<SpreadsheetReference | null>;
}

interface GoogleAccountSession {
  id: string;
}

interface GoogleAuthDataSource {
  restoreSession(): Promise<GoogleAccountSession | null>;
}

export interface GoogleSheetsBackupV2RepositoryDependencies {
  googleSheetsDataSource: GoogleSheetsDataSource;
  googleSpreadsheetRepository: GoogleSpreadsheetRepository;
  googleAuthDataSource: GoogleAuthDataSource;
}

interface DatasetCatalogEntry {
  sheetTitle: string;
  columns: string[];
  rowCount: number;
}

type DatasetCatalog = Record<BackupTableName, DatasetCatalogEntry>;

const MANIFEST_SHEET_TITLE = 'BackupManifest';
const RECORD_SHEET_HEADER = 'Record JSON';
const WRITE_BATCH_SIZE = 50;

const MANIFEST_HEADERS = [
  'Snapshot ID',
  'Format Version',
  'Database Version',
  'Ledger ID',
  'Owner Google Account ID',
  'Created At',
  'Dataset Catalog JSON',
  'Row Counts JSON',
  'Status',
] as const;

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value: GoogleSheetsCellValue | undefined, code: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(code);
  }
  return value;
}

function requireNumber(value: GoogleSheetsCellValue | undefined, code: string): number {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim()
      ? Number(value)
      : Number.NaN;

  if (!Number.isSafeInteger(parsed)) {
    throw new Error(code);
  }
  return parsed;
}

function getSnapshotSheetTitle(
  snapshotId: string,
  tableName: BackupTableName,
): string {
  const safeId = snapshotId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
  if (!safeId) {
    throw new Error('BACKUP_SNAPSHOT_ID_INVALID');
  }

  const suffixByTable: Record<BackupTableName, string> = {
    accounts: 'Accounts',
    ledger_entries: 'LedgerEntries',
    money_accounts: 'MoneyAccounts',
    income_entries: 'IncomeEntries',
    expense_categories: 'ExpenseCategories',
    expenses: 'Expenses',
    money_transfers: 'MoneyTransfers',
  };

  return `B2_${safeId}_${suffixByTable[tableName]}`;
}

function parseDatasetCatalog(value: string): DatasetCatalog {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('BACKUP_DATASET_CATALOG_JSON_INVALID');
  }

  if (!isRecord(parsed)) {
    throw new Error('BACKUP_DATASET_CATALOG_INVALID');
  }

  const catalog = {} as DatasetCatalog;
  for (const tableName of BACKUP_TABLES) {
    const entry = parsed[tableName];
    if (!isRecord(entry)) {
      throw new Error(`BACKUP_DATASET_CATALOG_ENTRY_INVALID:${tableName}`);
    }

    if (
      typeof entry.sheetTitle !== 'string' ||
      !entry.sheetTitle.trim() ||
      !Array.isArray(entry.columns) ||
      entry.columns.some((column) => typeof column !== 'string') ||
      typeof entry.rowCount !== 'number' ||
      !Number.isSafeInteger(entry.rowCount) ||
      entry.rowCount < 0
    ) {
      throw new Error(`BACKUP_DATASET_CATALOG_ENTRY_INVALID:${tableName}`);
    }

    catalog[tableName] = {
      sheetTitle: entry.sheetTitle,
      columns: entry.columns as string[],
      rowCount: entry.rowCount,
    };
  }

  return catalog;
}

function assertCatalogMatchesSnapshotId(
  catalog: DatasetCatalog,
  snapshotId: string,
): void {
  for (const tableName of BACKUP_TABLES) {
    const expectedTitle = getSnapshotSheetTitle(snapshotId, tableName);
    if (catalog[tableName].sheetTitle !== expectedTitle) {
      throw new Error(`BACKUP_DATASET_SHEET_TITLE_MISMATCH:${tableName}`);
    }

    const columns = catalog[tableName].columns;
    if (
      columns.length === 0 ||
      columns.some((column) => !column.trim()) ||
      new Set(columns).size !== columns.length ||
      !columns.includes('ledger_id')
    ) {
      throw new Error(`BACKUP_DATASET_COLUMNS_INVALID:${tableName}`);
    }
  }
}

function parseRowCounts(value: string): Record<BackupTableName, number> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('BACKUP_ROW_COUNTS_JSON_INVALID');
  }

  if (!isRecord(parsed)) {
    throw new Error('BACKUP_ROW_COUNTS_INVALID');
  }

  const expectedKeys = [...BACKUP_TABLES].sort();
  const actualKeys = Object.keys(parsed).sort();
  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new Error('BACKUP_ROW_COUNTS_TABLE_SET_MISMATCH');
  }

  const counts = {} as Record<BackupTableName, number>;
  for (const tableName of BACKUP_TABLES) {
    const count = parsed[tableName];
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
      throw new Error(`BACKUP_ROW_COUNT_INVALID:${tableName}`);
    }
    counts[tableName] = count;
  }

  return counts;
}

function parseJsonRow(
  raw: GoogleSheetsCellValue | undefined,
  tableName: BackupTableName,
  columns: string[],
): BackupRow {
  if (typeof raw !== 'string') {
    throw new Error(`BACKUP_ROW_JSON_MISSING:${tableName}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`BACKUP_ROW_JSON_INVALID:${tableName}`);
  }

  if (!isRecord(parsed)) {
    throw new Error(`BACKUP_ROW_INVALID:${tableName}`);
  }

  const keys = Object.keys(parsed).sort();
  const expected = [...columns].sort();
  if (
    keys.length !== expected.length ||
    keys.some((key, index) => key !== expected[index])
  ) {
    throw new Error(`BACKUP_ROW_COLUMNS_MISMATCH:${tableName}`);
  }

  return parsed as BackupRow;
}

export class GoogleSheetsBackupV2Repository implements BackupSnapshotRepository {
  private operationQueue: Promise<void> = Promise.resolve();

  constructor(
    private readonly dependencies: GoogleSheetsBackupV2RepositoryDependencies,
  ) {}

  async save(snapshot: BackupSnapshot): Promise<void> {
    assertBackupSnapshot(snapshot);

    await this.runSerialized(async () => {
      const account = await this.requireGoogleAccount();
      if (account.id !== snapshot.ownerGoogleAccountId) {
        throw new Error('BACKUP_OWNER_ACCOUNT_MISMATCH');
      }

      const spreadsheet = await this.requireSpreadsheet(account.id);
      const catalog = {} as DatasetCatalog;
      for (const tableName of BACKUP_TABLES) {
        catalog[tableName] = {
          sheetTitle: getSnapshotSheetTitle(snapshot.snapshotId, tableName),
          columns: snapshot.tables[tableName].columns,
          rowCount: snapshot.tables[tableName].rows.length,
        };
      }

      const dataSheetTitles = BACKUP_TABLES.map(
        (tableName) => catalog[tableName].sheetTitle,
      );
      const spreadsheetBeforeWrite = await this.dependencies.googleSheetsDataSource
        .getSpreadsheet(spreadsheet.id);
      const existingTitles = new Set(
        spreadsheetBeforeWrite.sheets.map((sheet) => sheet.properties.title),
      );
      if (dataSheetTitles.some((title) => existingTitles.has(title))) {
        throw new Error('BACKUP_SNAPSHOT_ID_ALREADY_USED');
      }

      const requiredTitles = [MANIFEST_SHEET_TITLE, ...dataSheetTitles];
      const rowCountByTitle = new Map<string, number>([
        [MANIFEST_SHEET_TITLE, 1000],
        ...BACKUP_TABLES.map((tableName) => [
          catalog[tableName].sheetTitle,
          Math.max(2, catalog[tableName].rowCount + 2),
        ] as [string, number]),
      ]);
      await this.ensureSheets(spreadsheet.id, requiredTitles, rowCountByTitle);
      await this.ensureManifestHeader(spreadsheet.id);

      for (const tableName of BACKUP_TABLES) {
        const dataset = catalog[tableName];
        await this.writeDataset(
          spreadsheet.id,
          dataset.sheetTitle,
          snapshot.tables[tableName],
        );
      }

      const rowCounts = Object.fromEntries(
        BACKUP_TABLES.map((tableName) => [
          tableName,
          snapshot.tables[tableName].rows.length,
        ]),
      );

      // The manifest row is written last. A partial upload therefore never
      // becomes a discoverable completed V2 backup.
      const manifestRow: GoogleSheetsCellValue[] = [
        snapshot.snapshotId,
        BACKUP_FORMAT_VERSION,
        snapshot.databaseVersion,
        snapshot.ledgerId,
        snapshot.ownerGoogleAccountId,
        snapshot.createdAt,
        JSON.stringify(catalog),
        JSON.stringify(rowCounts),
        'COMPLETE',
      ];

      await this.dependencies.googleSheetsDataSource.appendValues(
        spreadsheet.id,
        `${quoteSheetTitle(MANIFEST_SHEET_TITLE)}!A:I`,
        [manifestRow],
      );
    });
  }

  async findLatest(input: BackupSnapshotLookup): Promise<BackupSnapshot | null> {
    return this.runSerialized(async () => {
      const account = await this.requireGoogleAccount();
      if (account.id !== input.ownerGoogleAccountId) {
        throw new Error('BACKUP_OWNER_ACCOUNT_MISMATCH');
      }

      const spreadsheet = await this.dependencies.googleSpreadsheetRepository
        .findSpreadsheet();

      if (!spreadsheet) {
        return null;
      }
      if (spreadsheet.ownerGoogleAccountId !== account.id) {
        throw new Error('GOOGLE_SPREADSHEET_ACCOUNT_MISMATCH');
      }

      const spreadsheetResource = await this.dependencies.googleSheetsDataSource
        .getSpreadsheet(spreadsheet.id);
      const hasManifest = spreadsheetResource.sheets.some(
        (sheet) => sheet.properties.title === MANIFEST_SHEET_TITLE,
      );
      if (!hasManifest) {
        return null;
      }

      const manifestRows = await this.dependencies.googleSheetsDataSource.readValues(
        spreadsheet.id,
        `${quoteSheetTitle(MANIFEST_SHEET_TITLE)}!A:I`,
      );

      if (manifestRows.length === 0) {
        return null;
      }

      const header = manifestRows[0] ?? [];
      if (!MANIFEST_HEADERS.every((value, index) => header[index] === value)) {
        throw new Error('BACKUP_MANIFEST_HEADER_MISMATCH');
      }

      const candidates = manifestRows
        .slice(1)
        .map((row) => ({ row }))
        .filter(({ row }) =>
          row[8] === 'COMPLETE' &&
          row[3] === input.ledgerId &&
          row[4] === input.ownerGoogleAccountId &&
          Number(row[1]) === BACKUP_FORMAT_VERSION,
        )
        .sort((left, right) => Number(right.row[5]) - Number(left.row[5]));

      const latest = candidates[0];
      if (!latest) {
        return null;
      }

      const row = latest.row;
      const snapshotId = requireString(row[0], 'BACKUP_SNAPSHOT_ID_INVALID');
      const databaseVersion = requireNumber(row[2], 'BACKUP_DATABASE_VERSION_INVALID');
      const ledgerId = requireString(row[3], 'BACKUP_LEDGER_ID_INVALID');
      const ownerGoogleAccountId = requireString(row[4], 'BACKUP_OWNER_ID_INVALID');
      const createdAt = requireNumber(row[5], 'BACKUP_CREATED_AT_INVALID');
      const catalogJson = requireString(row[6], 'BACKUP_DATASET_CATALOG_MISSING');
      const catalog = parseDatasetCatalog(catalogJson);
      assertCatalogMatchesSnapshotId(catalog, snapshotId);
      const rowCountsJson = requireString(row[7], 'BACKUP_ROW_COUNTS_MISSING');
      const manifestRowCounts = parseRowCounts(rowCountsJson);

      const tables = {} as Record<BackupTableName, BackupTableSnapshot>;
      for (const tableName of BACKUP_TABLES) {
        const dataset = catalog[tableName];
        const values = await this.dependencies.googleSheetsDataSource.readValues(
          spreadsheet.id,
          `${quoteSheetTitle(dataset.sheetTitle)}!A:A`,
        );

        if (values.length === 0 || values[0]?.[0] !== RECORD_SHEET_HEADER) {
          throw new Error(`BACKUP_DATASET_HEADER_MISMATCH:${tableName}`);
        }

        const rows = values.slice(1).map((valueRow) =>
          parseJsonRow(valueRow[0], tableName, dataset.columns),
        );

        if (
          rows.length !== dataset.rowCount ||
          rows.length !== manifestRowCounts[tableName]
        ) {
          throw new Error(`BACKUP_DATASET_ROW_COUNT_MISMATCH:${tableName}`);
        }

        tables[tableName] = {
          columns: dataset.columns,
          rows,
        };
      }

      const snapshot: BackupSnapshot = {
        formatVersion: BACKUP_FORMAT_VERSION,
        databaseVersion,
        snapshotId,
        ledgerId,
        ownerGoogleAccountId,
        createdAt,
        tables,
      };

      assertBackupSnapshot(snapshot);
      return snapshot;
    });
  }

  private async requireGoogleAccount(): Promise<GoogleAccountSession> {
    const account = await this.dependencies.googleAuthDataSource.restoreSession();
    if (!account) {
      throw new Error('GOOGLE_SIGN_IN_REQUIRED');
    }
    return account;
  }

  private async requireSpreadsheet(ownerGoogleAccountId: string): Promise<SpreadsheetReference> {
    const spreadsheet = await this.dependencies.googleSpreadsheetRepository
      .findSpreadsheet();

    if (!spreadsheet) {
      throw new Error('GOOGLE_SPREADSHEET_NOT_FOUND');
    }
    if (spreadsheet.ownerGoogleAccountId !== ownerGoogleAccountId) {
      throw new Error('GOOGLE_SPREADSHEET_ACCOUNT_MISMATCH');
    }
    return spreadsheet;
  }

  private async ensureSheets(
    spreadsheetId: string,
    requiredTitles: string[],
    rowCountByTitle: Map<string, number>,
  ): Promise<void> {
    const resource = await this.dependencies.googleSheetsDataSource
      .getSpreadsheet(spreadsheetId);
    const existingTitles = new Set(
      resource.sheets.map((sheet) => sheet.properties.title),
    );
    const missingTitles = requiredTitles.filter((title) => !existingTitles.has(title));

    if (missingTitles.length === 0) {
      return;
    }

    await this.dependencies.googleSheetsDataSource.batchUpdateSpreadsheet(
      spreadsheetId,
      missingTitles.map((title) => ({
        addSheet: {
          properties: {
            title,
            gridProperties: {
              rowCount: rowCountByTitle.get(title) ?? 1000,
              columnCount: title === MANIFEST_SHEET_TITLE ? 9 : 1,
            },
          },
        },
      })),
    );
  }

  private async ensureManifestHeader(spreadsheetId: string): Promise<void> {
    const headerRows = await this.dependencies.googleSheetsDataSource.readValues(
      spreadsheetId,
      `${quoteSheetTitle(MANIFEST_SHEET_TITLE)}!A1:I1`,
    );

    if (headerRows.length === 0 || (headerRows[0]?.length ?? 0) === 0) {
      await this.dependencies.googleSheetsDataSource.updateValues(
        spreadsheetId,
        `${quoteSheetTitle(MANIFEST_SHEET_TITLE)}!A1:I1`,
        [[...MANIFEST_HEADERS]],
      );
      return;
    }

    const actual = headerRows[0] ?? [];
    if (!MANIFEST_HEADERS.every((value, index) => actual[index] === value)) {
      throw new Error('BACKUP_MANIFEST_HEADER_MISMATCH');
    }
  }

  private async writeDataset(
    spreadsheetId: string,
    sheetTitle: string,
    dataset: BackupTableSnapshot,
  ): Promise<void> {
    const headerRange = `${quoteSheetTitle(sheetTitle)}!A1:A1`;
    await this.dependencies.googleSheetsDataSource.updateValues(
      spreadsheetId,
      headerRange,
      [[RECORD_SHEET_HEADER]],
    );

    for (let start = 0; start < dataset.rows.length; start += WRITE_BATCH_SIZE) {
      const batch = dataset.rows
        .slice(start, start + WRITE_BATCH_SIZE)
        .map((row) => [JSON.stringify(row)]);

      await this.dependencies.googleSheetsDataSource.appendValues(
        spreadsheetId,
        `${quoteSheetTitle(sheetTitle)}!A:A`,
        batch,
      );
    }
  }

  private async runSerialized<T>(operation: () => Promise<T>): Promise<T> {
    const previous = this.operationQueue;
    let release!: () => void;

    this.operationQueue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}
