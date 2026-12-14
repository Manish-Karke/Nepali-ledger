export type SpreadsheetCellValue =
  | string
  | number
  | boolean
  | null;

export interface LedgerExportEntry {
  id: string;
  accountId: string;
  accountName: string;
  type: string;
  amountPaisa: number;
  note: string | null;
  occurredAt: number;
  createdAt: number;
  source: 'VOICE' | 'MANUAL';
  reversalOfEntryId: string | null;
  reversalReason: string | null;
  replacementForEntryId: string | null;
}

export class SpreadsheetRowMapper {
  getHeaders(): string[] {
    return [
      'Entry ID',
      'Account ID',
      'Person',
      'Transaction Type',
      'Amount (NPR)',
      'Note',
      'Transaction Date',
      'Created Date',
      'Source',
      'Reversal Of',
      'Reversal Reason',
      'Replacement For',
    ];
  }

  mapEntry(entry: LedgerExportEntry): SpreadsheetCellValue[] {
    if (!Number.isFinite(entry.amountPaisa)) {
      throw new Error('INVALID_LEDGER_ENTRY_AMOUNT');
    }

    return [
      entry.id,
      entry.accountId,
      entry.accountName,
      entry.type,
      entry.amountPaisa / 100,
      entry.note ?? '',
      new Date(entry.occurredAt).toISOString(),
      new Date(entry.createdAt).toISOString(),
      entry.source,
      entry.reversalOfEntryId ?? '',
      entry.reversalReason ?? '',
      entry.replacementForEntryId ?? '',
    ];
  }

  mapEntries(
    entries: LedgerExportEntry[],
  ): SpreadsheetCellValue[][] {
    return entries.map((entry) => this.mapEntry(entry));
  }

  mapExport(
    entries: LedgerExportEntry[],
  ): SpreadsheetCellValue[][] {
    return [
      this.getHeaders(),
      ...this.mapEntries(entries),
    ];
  }
}