
import type { Account } from '../../domain/entities/Account';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';

type Dependencies = {
  accountRepository: AccountRepository;
  generateId: () => string;
  getCurrentTime: () => number;
  ledgerId: string;
};

type CreateAccountInput = {
  name: string;
  phoneNumber?: string | null;
};

export type CreateAccountResult =
  | { success: true; account: Account }
  | { success: false; error: 'INVALID_NAME' };

export function createCreateAccountUseCase(
  dependencies: Dependencies,
) {
  return async (
    input: CreateAccountInput,
  ): Promise<CreateAccountResult> => {
    const name = input.name
      .trim()
      .normalize('NFC')
      .replace(/\s+/g, ' ');

    if (!name) {
      return { success: false, error: 'INVALID_NAME' };
    }

    const account: Account = {
      id: dependencies.generateId(),
      ledgerId: dependencies.ledgerId,
      name,
      normalizedName: name.toLocaleLowerCase(),
      createdAt: dependencies.getCurrentTime(),
      phoneNumber: input.phoneNumber?.trim() || null,
    };

    await dependencies.accountRepository.create(account);

    return { success: true, account };
  };
}
