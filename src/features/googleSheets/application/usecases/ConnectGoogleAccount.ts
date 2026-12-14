import type { GoogleAccount } from '../../../google/domain/entities/GoogleAccount';

export interface GoogleAccountConnectionRepository {
  signIn(): Promise<GoogleAccount | null>;
  restoreSession(): Promise<GoogleAccount | null>;
}

export class ConnectGoogleAccount {
  constructor(
    private readonly googleAccountRepository:
      GoogleAccountConnectionRepository,
  ) {}

  async execute(): Promise<GoogleAccount | null> {
    return this.googleAccountRepository.signIn();
  }

  async restore(): Promise<GoogleAccount | null> {
    return this.googleAccountRepository.restoreSession();
  }
}

export function createConnectGoogleAccount(
  googleAccountRepository: GoogleAccountConnectionRepository,
): ConnectGoogleAccount {
  return new ConnectGoogleAccount(googleAccountRepository);
}