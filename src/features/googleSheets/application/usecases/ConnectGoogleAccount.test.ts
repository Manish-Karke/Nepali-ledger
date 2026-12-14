
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { ConnectGoogleAccount } from './ConnectGoogleAccount';

import type {
  GoogleAccountConnectionRepository,
} from './ConnectGoogleAccount';

describe('ConnectGoogleAccount', () => {
  let useCase: ConnectGoogleAccount;

  let googleAccountRepository: jest.Mocked<GoogleAccountConnectionRepository>;

  const account = {
    id: 'google-account-123',
    email: 'user@example.com',
    name: 'Test User',
    photoUrl: null,
    connectedAt: 1700000000000,
  };

  beforeEach(() => {
    googleAccountRepository = {
      signIn: jest.fn(),
      restoreSession: jest.fn(),
    };

    useCase = new ConnectGoogleAccount(googleAccountRepository);
  });

  it('should return the account after successful sign-in', async () => {
    googleAccountRepository.signIn.mockResolvedValue(account);

    const result = await useCase.execute();

    expect(result).toEqual(account);
    expect(googleAccountRepository.signIn).toHaveBeenCalledTimes(1);
  });

  it('should return null when sign-in is cancelled', async () => {
    googleAccountRepository.signIn.mockResolvedValue(null);

    const result = await useCase.execute();

    expect(result).toBeNull();
  });

  it('should propagate sign-in errors', async () => {
    googleAccountRepository.signIn.mockRejectedValue(
      new Error('GOOGLE_SIGN_IN_FAILED'),
    );

    await expect(useCase.execute()).rejects.toThrow(
      'GOOGLE_SIGN_IN_FAILED',
    );
  });

  it('should restore an existing Google session', async () => {
    googleAccountRepository.restoreSession.mockResolvedValue(account);

    const result = await useCase.restore();

    expect(result).toEqual(account);
    expect(
      googleAccountRepository.restoreSession,
    ).toHaveBeenCalledTimes(1);
  });

  it('should return null when no existing session is available', async () => {
    googleAccountRepository.restoreSession.mockResolvedValue(null);

    const result = await useCase.restore();

    expect(result).toBeNull();
  });
});
