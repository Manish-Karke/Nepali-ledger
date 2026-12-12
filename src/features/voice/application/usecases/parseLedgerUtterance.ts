// import {
//     createTransactionDraftUseCase,
//     type CreateTransactionDraftResult,
// } from '../../../ledger/application/usecases/createTransactionDraft';
// import type { TransactionDraft } from '../../../ledger/application/drafts/TransactionDraft';
// import type { Account } from '../../../ledger/domain/entities/Account';

// import type { ParsedTransactionIntent } from '../../domain/entities/ParsedTransactionIntent';
// import type { TransactionParserRepository } from '../../domain/repositories/TransactionParserRepository';
// import type { TransactionParseResult } from '../../domain/types/TransactionParseResult';

// type Dependencies = {
//     transactionParserRepository: TransactionParserRepository;
//     generateId: () => string;
//     getCurrentTime: () => number;
// };

// export type ParseLedgerUtteranceResult =
//     | Exclude<TransactionParseResult, { status: 'success' }>
//     | {
//           status: 'clarification';
//           fields: ['person'] | ['direction'] | ['amount'];
//           reason:
//               | 'PERSON_NOT_FOUND'
//               | 'AMBIGUOUS_PERSON'
//               | 'INVALID_TRANSACTION_TYPE'
//               | 'INVALID_AMOUNT';
//           intent: ParsedTransactionIntent;
//           candidates: Account[];
//       }
//     | {
//           status: 'ready_for_confirmation';
//           intent: ParsedTransactionIntent;
//           draft: TransactionDraft;
//       };

// export type ParseLedgerUtteranceInput = {
//     utterance: string;
//     accounts: Account[];
//     selectedAccountId?: string | null;
//     directionOverride?: ParsedTransactionIntent['type'];
//     personNameOverride?: string;
// };

// export type PersonAccountResolution =
//     | { status: 'matched'; account: Account }
//     | { status: 'not_found'; candidates: [] }
//     | { status: 'ambiguous'; candidates: Account[] };

// function normalizePersonName(name: string): string {
//     return name
//         .normalize('NFKC')
//         .toLocaleLowerCase()
//         .trim()
//         .replace(/\s+/g, ' ');
// }

// export function resolvePersonAccount(
//     personName: string,
//     accounts: Account[],
// ): PersonAccountResolution {
//     const normalizedPerson = normalizePersonName(personName);
//     const exactMatches = accounts.filter((account) =>
//         [
//             normalizePersonName(account.name),
//             normalizePersonName(account.normalizedName),
//         ].includes(normalizedPerson),
//     );

//     if (exactMatches.length === 1) {
//         return { status: 'matched', account: exactMatches[0] };
//     }

//     if (exactMatches.length > 1) {
//         return { status: 'ambiguous', candidates: exactMatches };
//     }

//     const prefixMatches = accounts.filter((account) => {
//         const names = [
//             normalizePersonName(account.name),
//             normalizePersonName(account.normalizedName),
//         ];
//         return names.some(
//             (name) =>
//                 name.startsWith(`${normalizedPerson} `) ||
//                 normalizedPerson.startsWith(`${name} `),
//         );
//     });

//     if (prefixMatches.length === 1) {
//         return { status: 'matched', account: prefixMatches[0] };
//     }
//     if (prefixMatches.length > 1) {
//         return { status: 'ambiguous', candidates: prefixMatches };
//     }

//     return { status: 'not_found', candidates: [] };
// }

// export function parseLedgerUtterance(dependencies: Dependencies) {
//     const createDraft = createTransactionDraftUseCase({
//         generateId: dependencies.generateId,
//         getCurrentTime: dependencies.getCurrentTime,
//     });

//     return (
//         input: ParseLedgerUtteranceInput,
//     ): ParseLedgerUtteranceResult => {
//         const parseResult =
//             dependencies.transactionParserRepository.parse(
//                 input.utterance,
//                 input.directionOverride,
//                 input.personNameOverride,
//             );

//         if (parseResult.status !== 'success') {
//             return parseResult;
//         }

//         const personResolution = resolvePersonAccount(
//             parseResult.intent.personName,
//             input.accounts,
//         );
//         const selectedAccount = input.selectedAccountId
//             ? input.accounts.find(
//                   (account) => account.id === input.selectedAccountId,
//               )
//             : null;
//         const account = input.selectedAccountId
//             ? selectedAccount
//             : personResolution.status === 'matched'
//               ? personResolution.account
//               : null;

//         if (!account) {
//             return {
//                 status: 'clarification',
//                 fields: ['person'],
//                 reason:
//                     !input.selectedAccountId &&
//                     personResolution.status === 'ambiguous'
//                         ? 'AMBIGUOUS_PERSON'
//                         : 'PERSON_NOT_FOUND',
//                 intent: parseResult.intent,
//                 candidates:
//                     personResolution.status === 'ambiguous'
//                         ? personResolution.candidates
//                         : [],
//             };
//         }

//         const draftResult: CreateTransactionDraftResult = createDraft({
//             account,
//             amount: parseResult.intent.amountRupees,
//             type: parseResult.intent.type,
//             note: parseResult.intent.note ?? '',
//         });

//         if (!draftResult.success) {
//             return {
//                 status: 'clarification',
//                 fields:
//                     draftResult.error === 'INVALID_AMOUNT'
//                         ? ['amount']
//                         : draftResult.error === 'INVALID_TRANSACTION_TYPE'
//                           ? ['direction']
//                           : ['person'],
//                 reason:
//                     draftResult.error === 'INVALID_AMOUNT' ||
//                     draftResult.error === 'INVALID_TRANSACTION_TYPE'
//                         ? draftResult.error
//                         : 'PERSON_NOT_FOUND',
//                 intent: parseResult.intent,
//                 candidates: [],
//             };
//         }

//         return {
//             status: 'ready_for_confirmation',
//             intent: parseResult.intent,
//             draft: draftResult.draft,
//         };
//     };
// }

import type { ParsedTransactionIntent } from '../../domain/entities/ParsedTransactionIntent';
import type { TransactionParserRepository } from '../../domain/repositories/TransactionParserRepository';
import type { TransactionParseResult } from '../../domain/types/TransactionParseResult';

type Dependencies = {
  transactionParserRepository: TransactionParserRepository;
};

export type ParseLedgerUtteranceInput = {
  utterance: string;
  directionOverride?: ParsedTransactionIntent['type'];
  personNameOverride?: string;
};

export type ParseLedgerUtteranceResult = TransactionParseResult;

export function parseLedgerUtterance(
  dependencies: Dependencies,
) {
  return (
    input: ParseLedgerUtteranceInput,
  ): ParseLedgerUtteranceResult => {
    return dependencies.transactionParserRepository.parse(
      input.utterance,
      input.directionOverride,
      input.personNameOverride,
    );
  };
}
