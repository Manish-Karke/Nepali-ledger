
import type { Account } from '../../../ledger/domain/entities/Account';
import type { ParsedTransactionIntent } from '../../domain/entities/ParsedTransactionIntent';
import { resolveAccountByName } from '../../../accounts/application/usecases/resolveAccountByName';

export type VoiceAccountResolution =
    | { status: 'exact'; account: Account }
    | { status: 'similar'; candidates: Account[] }
    | { status: 'new'; personName: string };

export function resolveVoiceTransactionAccount(
    intent: ParsedTransactionIntent,
    accounts: Account[],
): VoiceAccountResolution {
    const resolution = resolveAccountByName({
        personName: intent.personName,
        accounts,
    });

    switch (resolution.status) {
        case 'exact':
            return {
                status: 'exact',
                account: resolution.account,
            };

        case 'similar':
            return {
                status: 'similar',
                candidates: resolution.candidates.map(
                    (candidate) => candidate.account,
                ),
            };

        case 'ambiguous':
            return {
                status: 'similar',
                candidates: resolution.candidates,
            };

        case 'not_found':
            return {
                status: 'new',
                personName: resolution.personName,
            };
    }
}
