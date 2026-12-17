import { AccountRepository } from "@/features/ledger/domain/repositories/AccountRepository";
import { LedgerEntryRepository } from "../../../../../eas-archive/src/features/ledger/domain/repositories/LedgerEntryRepository";
import { calculateOutstandingByPerson } from "@/application/services/calculateOutstandingByPerson";

type Dependencies = {
    accountRepository: AccountRepository;
    ledgerEntryRepository: LedgerEntryRepository;
    ledgerId: string;
};

export function createGetOutstandingPeopleUseCase(
    dependencies: Dependencies,
) {
    return async () => {
        const [accounts, entries] = await Promise.all([
            dependencies.accountRepository.findByLedgerId(
                dependencies.ledgerId,
            ),
            dependencies.ledgerEntryRepository.findByLedgerId(
                dependencies.ledgerId,
            ),
        ]);

        const result = calculateOutstandingByPerson(
            accounts,
            entries,
        );

        return result.people
            .filter(
                (person) =>
                    person.receivablePaisa !== 0 ||
                    person.payablePaisa !== 0,
            )
            .sort(
                (a, b) =>
                    Math.abs(b.netBalancePaisa) -
                    Math.abs(a.netBalancePaisa),
            );
    };
}
