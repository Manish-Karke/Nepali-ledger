import type { Account } from '../../domain/entities/Account';
import type { TransactionType } from '../../domain/types/TransactionType';
import { parseAmountToPaisa } from '../../domain/utils/parseAmountToPaisa';
import type { TransactionDraft } from '../drafts/TransactionDraft';

export type CreateTransactionDraftInput = {
    account: Account | null;
    moneyAccountId?: string | null;
    moneyAccountName?: string | null;
    amount: string;
    type: TransactionType;
    note: string;
};

export type CreateTransactionDraftResult =
    | { success: true; draft: TransactionDraft }
    | {
        success: false;
        error:
        | 'ACCOUNT_REQUIRED'
        | 'INVALID_AMOUNT'
        | 'INVALID_TRANSACTION_TYPE';
    };

type Dependencies = {
    generateId: () => string;
    getCurrentTime: () => number;
};

const VALID_TRANSACTION_TYPES: readonly TransactionType[] = [
    'LENT',
    'BORROWED',
    'REPAYMENT_RECEIVED',
    'REPAYMENT_MADE',
];

export function createTransactionDraftUseCase(
    dependencies: Dependencies,
) {
    return (
        input: CreateTransactionDraftInput,
    ): CreateTransactionDraftResult => {
        if (!input.account) {
            return { success: false, error: 'ACCOUNT_REQUIRED' };
        }

        if (!VALID_TRANSACTION_TYPES.includes(input.type)) {
            return {
                success: false,
                error: 'INVALID_TRANSACTION_TYPE',
            };
        }

        const amountResult = parseAmountToPaisa(input.amount);

        if (!amountResult.success) {
            return { success: false, error: 'INVALID_AMOUNT' };
        }

        const draft: TransactionDraft = {
            draftId: dependencies.generateId(),
            accountId: input.account.id,
            ...(input.moneyAccountId !== undefined
                ? { moneyAccountId: input.moneyAccountId }
                : {}),
            ...(input.moneyAccountName !== undefined
                ? { moneyAccountName: input.moneyAccountName }
                : {}),
            personName: input.account.name,
            amountPaisa: amountResult.amountPaisa,
            type: input.type,
            note: input.note.trim() || null,
            occurredAt: dependencies.getCurrentTime(),
        };

        return { success: true, draft };
    };
}
