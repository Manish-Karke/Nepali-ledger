import type { TransactionType } from '../../../ledger/domain/types/TransactionType';
import type { TransactionParseResult } from '../types/TransactionParseResult';

export interface TransactionParserRepository {
    parse(
        utterance: string,
        directionOverride?: TransactionType,
        personNameOverride?: string,
    ): TransactionParseResult;
}
