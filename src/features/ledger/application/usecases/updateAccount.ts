import type { AccountRepository } from '../../domain/repositories/AccountRepository';

type Dependencies = {
  accountRepository: AccountRepository;
};

export type UpdateAccountResult =
  | { success: true }
  | {
      success: false;
      error: 'INVALID_NAME' | 'ACCOUNT_NOT_FOUND';
    };

type UpdateAccountInput = {
  accountId: string;
  name: string;
  phoneNumber: string | null;
};

export function createUpdateAccountUseCase(
  dependencies: Dependencies,
) {
  return async (
    input: UpdateAccountInput,
  ): Promise<UpdateAccountResult> => {
    const name = input.name
      .trim()
      .normalize('NFC')
      .replace(/\s+/g, ' ');

    if (!name) {
      return { success: false, error: 'INVALID_NAME' };
    }

    const existing = await dependencies.accountRepository.findById(
      input.accountId,
    );

    if (!existing) {
      return { success: false, error: 'ACCOUNT_NOT_FOUND' };
    }

    const phoneNumber = input.phoneNumber?.trim() || null;

    await dependencies.accountRepository.update({
      ...existing,
      name,
      normalizedName: name.toLocaleLowerCase(),
      phoneNumber,
    });

    return { success: true };
  };
}