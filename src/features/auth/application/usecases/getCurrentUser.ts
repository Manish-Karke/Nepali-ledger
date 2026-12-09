import type { AuthUser } from '../../domain/entities/AuthUser';
import type { AuthRepository } from '../../domain/repositories/AuthRepository';

export function createGetCurrentUserUseCase({
  authRepository,
}: {
  authRepository: AuthRepository;
}) {
  return (): AuthUser | null => authRepository.getCurrentUser();
}
