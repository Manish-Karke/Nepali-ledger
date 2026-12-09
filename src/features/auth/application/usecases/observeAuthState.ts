import type { AuthUser } from '../../domain/entities/AuthUser';
import type { AuthRepository } from '../../domain/repositories/AuthRepository';

export function createObserveAuthStateUseCase({
  authRepository,
}: {
  authRepository: AuthRepository;
}) {
  return (
    listener: (user: AuthUser | null) => void,
  ): (() => void) => authRepository.observeAuthState(listener);
}
