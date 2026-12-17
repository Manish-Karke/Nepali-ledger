

import { Account } from '../../../eas-archive/src/features/ledger/domain/entities/Account';
import { LedgerEntry } from '../../../eas-archive/src/features/ledger/domain/entities/LedgerEntry';
import {
    calculatePersonOutstanding,
    type PersonLedgerTotals,
    type PersonOutstanding,
} from '../utils/calculatePersonOutstanding';

export type OutstandingPerson = PersonOutstanding & {
    personId: string;
    name: string;
};

export type OutstandingTotals = {
    totalReceivablePaisa: number;
    totalPayablePaisa: number;
    netOutstandingPaisa: number;
};

export type OutstandingByPersonResult = {
    people: OutstandingPerson[];
    totals: OutstandingTotals;
};

export function calculateOutstandingByPerson(
    accounts: Account[],
    entries: LedgerEntry[],
): OutstandingByPersonResult {
    const totalsByPerson = new Map<string, PersonLedgerTotals>();

    for (const account of accounts) {
        totalsByPerson.set(account.id, {
            lentPaisa: 0,
            borrowedPaisa: 0,
            repaymentReceivedPaisa: 0,
            repaymentMadePaisa: 0,
        });
    }

    for (const entry of entries) {
        const personTotals = totalsByPerson.get(entry.accountId);

        if (!personTotals) {
            continue;
        }

        switch (entry.type) {
            case 'LENT':
                personTotals.lentPaisa += entry.amountPaisa;
                break;

            case 'BORROWED':
                personTotals.borrowedPaisa += entry.amountPaisa;
                break;

            case 'REPAYMENT_RECEIVED':
                personTotals.repaymentReceivedPaisa += entry.amountPaisa;
                break;

            case 'REPAYMENT_MADE':
                personTotals.repaymentMadePaisa += entry.amountPaisa;
                break;
        }
    }

    const people: OutstandingPerson[] = accounts.map((account) => {
        const personTotals = totalsByPerson.get(account.id)!;

        return {
            personId: account.id,
            name: account.name,
            ...calculatePersonOutstanding(personTotals),
        };
    });

    const totalReceivablePaisa = people.reduce(
        (total, person) => total + person.receivablePaisa,
        0,
    );

    const totalPayablePaisa = people.reduce(
        (total, person) => total + person.payablePaisa,
        0,
    );

    const totals: OutstandingTotals = {
        totalReceivablePaisa,
        totalPayablePaisa,
        netOutstandingPaisa:
            totalReceivablePaisa - totalPayablePaisa,
    };

    return {
        people,
        totals,
    };
}
