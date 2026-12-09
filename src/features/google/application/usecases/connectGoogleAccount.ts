import type { GoogleAccount } from '../../domain/entities/GoogleAccount';
import type { GoogleAuthRepository } from '../../domain/repositories/GoogleAuthRepository';

type Dependencies = {
  googleAuthRepository: GoogleAuthRepository;
};

/**
 * Starts Google account selection and returns null when the user cancels.
 * The UI does not construct or pass an already-authenticated account.
 */
export function createConnectGoogleAccountUseCase({
  googleAuthRepository,
}: Dependencies) {
  return async (): Promise<GoogleAccount | null> => {
    return googleAuthRepository.connect();
  };
}
