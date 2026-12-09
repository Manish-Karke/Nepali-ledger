import type { AuthRepository } from '../../domain/repositories/AuthRepository';

export function createSignOutUseCase({
  authRepository,
}: {
  authRepository: AuthRepository;
}) {
  return async (): Promise<void> => authRepository.signOut();
}
