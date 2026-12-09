import type { GoogleAuthRepository } from '../../domain/repositories/GoogleAuthRepository';

type Dependencies = {
  googleAuthRepository: GoogleAuthRepository;
};

export function createDisconnectGoogleAccountUseCase({
  googleAuthRepository,
}: Dependencies) {
  return async (): Promise<void> => {
    await googleAuthRepository.disconnect();
  };
}
