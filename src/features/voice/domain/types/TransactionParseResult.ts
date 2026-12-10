import type { ParsedTransactionIntent } from '../entities/ParsedTransactionIntent';

export type TransactionParseClarification =
    | 'person'
    | 'amount'
    | 'direction';

export type TransactionParseResult =
    | {
          status: 'success';
          intent: ParsedTransactionIntent;
      }
    | {
          status: 'clarification';
          fields: TransactionParseClarification[];
      }
    | {
          status: 'unrecognized';
          reason: 'EMPTY_UTTERANCE' | 'UNKNOWN_PATTERN';
      };
