import type { TransactionParseResult } from '../types/TransactionParseResult';

export interface TransactionParserRepository {
    parse(utterance: string): TransactionParseResult;
}
