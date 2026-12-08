import type { LedgerEntry } from '../entities/LedgerEntry';

type CorrectionBase = {
    originalEntryId: string;
    ledgerId: string;
    reason: string;
    draftId: string;
};

export type TransactionCorrectionInput =
    | (CorrectionBase & {
          mode: 'REVERSE_ONLY';
      })
    | (CorrectionBase & {
          mode: 'REVERSE_AND_REPLACE';
          replacement: {
              type: LedgerEntry['type'];
              amountPaisa: number;
              note: string | null;
              occurredAt: number;
              source: LedgerEntry['source'];
          };
      });

export type TransactionCorrectionResult = {
    reversal: LedgerEntry;
    replacement: LedgerEntry | null;
};