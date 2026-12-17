
export type PersonLedgerTotals = {
    lentPaisa: number;
    borrowedPaisa: number;
    repaymentReceivedPaisa: number;
    repaymentMadePaisa: number;
};

export type PersonOutstanding = {
    receivablePaisa: number;
    payablePaisa: number;
    netBalancePaisa: number;
    position: 'RECEIVABLE' | 'PAYABLE' | 'SETTLED';
};

export function calculatePersonOutstanding(
    totals: PersonLedgerTotals,
): PersonOutstanding {
    const receivablePaisa =
        totals.lentPaisa - totals.repaymentReceivedPaisa;

    const payablePaisa =
        totals.borrowedPaisa - totals.repaymentMadePaisa;

    const netBalancePaisa =
        receivablePaisa - payablePaisa;

    return {
        receivablePaisa,
        payablePaisa,
        netBalancePaisa,
        position:
            netBalancePaisa > 0
                ? 'RECEIVABLE'
                : netBalancePaisa < 0
                  ? 'PAYABLE'
                  : 'SETTLED',
    };
}
