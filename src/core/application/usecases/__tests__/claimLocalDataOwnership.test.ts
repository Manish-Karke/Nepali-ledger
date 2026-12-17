import { createClaimLocalDataOwnershipUseCase } from '../claimLocalDataOwnership';

describe('claimLocalDataOwnership', () => {
    it('delegates the account ID to the ownership repository', async () => {
        const repository = {
            claimOwnerGoogleAccountId: jest.fn()
                .mockResolvedValue('CLAIMED' as const),
        };
        const claim = createClaimLocalDataOwnershipUseCase({
            localDataOwnershipRepository: repository as never,
        });

        await expect(claim('google-account-1')).resolves.toBe('CLAIMED');
        expect(repository.claimOwnerGoogleAccountId)
            .toHaveBeenCalledWith('google-account-1');
    });
});
