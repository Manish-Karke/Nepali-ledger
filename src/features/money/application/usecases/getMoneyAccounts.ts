import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
  ledgerId: string;
};

export function createGetMoneyAccountsUseCase(
  dependencies: Dependencies,
) {
  return async () =>
    dependencies.moneyAccountRepository.findByLedgerId(
      dependencies.ledgerId,
    );
}
