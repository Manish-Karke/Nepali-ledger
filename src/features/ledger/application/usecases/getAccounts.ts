
import type { AccountRepository } from '../../domain/repositories/AccountRepository';

type Dependencies = {
  accountRepository: AccountRepository;
  ledgerId: string;
};

export function createGetAccountsUseCase(
  dependencies: Dependencies,
) {
  return async () => {
    return dependencies.accountRepository.findByLedgerId(
      dependencies.ledgerId,
    );
  };
}
