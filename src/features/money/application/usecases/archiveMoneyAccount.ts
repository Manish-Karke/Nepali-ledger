import type { MoneyAccountRepository } from '../../domain/repositories/MoneyAccountRepository';

type Dependencies = {
  moneyAccountRepository: MoneyAccountRepository;
};

export function createArchiveMoneyAccountUseCase(
  dependencies: Dependencies,
) {
  return async (accountId: string, ledgerId: string): Promise<void> => {
    await dependencies.moneyAccountRepository.archive(accountId, ledgerId);
  };
}
