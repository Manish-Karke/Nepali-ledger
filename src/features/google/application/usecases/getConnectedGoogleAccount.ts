// import type { GoogleAccount } from '../../domain/entities/GoogleAccount';
// import type { GoogleAuthRepository } from '../../domain/repositories/GoogleAuthRepository';

// type Dependencies = {
//   googleAuthRepository: GoogleAuthRepository;
// };

// export function createGetConnectedGoogleAccountUseCase({
//   googleAuthRepository,
// }: Dependencies) {
//   return async (): Promise<GoogleAccount | null> => {
//     return googleAuthRepository.getConnectedAccount();
//   };
// }
import type { GoogleAccount } from '../../domain/entities/GoogleAccount';
import type { GoogleAuthRepository } from '../../domain/repositories/GoogleAuthRepository';

type Dependencies = {
    googleAuthRepository: GoogleAuthRepository;
};

export function createGetConnectedGoogleAccountUseCase({
    googleAuthRepository,
}: Dependencies) {
    return async (): Promise<GoogleAccount | null> => {
        return googleAuthRepository.getConnectedAccount();
    };
}