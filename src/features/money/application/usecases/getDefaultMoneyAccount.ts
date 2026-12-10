import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
  ledgerId: string;
};

export function createGetDefaultMoneyAccountUseCase(
  dependencies: Dependencies,
) {
  return async () =>
    dependencies.moneyAccountRepository.findDefaultByLedgerId(
      dependencies.ledgerId,
    );
}
