import type { AuthUser } from '../../domain/entities/AuthUser';
import type { AuthRepository } from '../../domain/repositories/AuthRepository';

export function createSignInWithGoogleUseCase({
  authRepository,
}: {
  authRepository: AuthRepository;
}) {
  return async (): Promise<AuthUser> => authRepository.signInWithGoogle();
}
