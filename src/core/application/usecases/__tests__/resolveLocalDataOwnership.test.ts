import { createResolveLocalDataOwnershipUseCase } from '../resolveLocalDataOwnership';
import type { LocalDataInspection } from '../../../database/datasources/SqliteLocalDataInspector';

const EMPTY_INSPECTION: LocalDataInspection = {
    ledgerId: 'default-ledger',
    counts: {
        accounts: 0,
        ledgerEntries: 0,
        moneyAccounts: 0,
        incomeEntries: 0,
        expenseCategories: 0,
        expenses: 0,
        moneyTransfers: 0,
    },
    hasUserData: false,
};

const POPULATED_INSPECTION: LocalDataInspection = {
    ...EMPTY_INSPECTION,
    counts: {
        ...EMPTY_INSPECTION.counts,
        accounts: 1,
    },
    hasUserData: true,
};

function createDependencies(
    inspection: LocalDataInspection,
    ownerGoogleAccountId: string | null,
) {
    return {
        localDataInspector: {
            inspect: jest.fn().mockResolvedValue(inspection),
        },
        localDataOwnershipRepository: {
            findOwnerGoogleAccountId: jest.fn()
                .mockResolvedValue(ownerGoogleAccountId),
        },
    };
}

describe('resolveLocalDataOwnership', () => {
    it('rejects mismatched Firebase and Google session identities before inspecting local data', async () => {
        const dependencies = createDependencies(
            POPULATED_INSPECTION,
            'google-account-1',
        );
        const resolve = createResolveLocalDataOwnershipUseCase(dependencies);

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: 'google-account-1',
            googleSessionAccountId: 'google-account-2',
        });

        expect(result.status).toBe('IDENTITY_MISMATCH');
        expect(dependencies.localDataInspector.inspect).not.toHaveBeenCalled();
        expect(
            dependencies.localDataOwnershipRepository.findOwnerGoogleAccountId,
        ).not.toHaveBeenCalled();
    });

    it('returns nullable identity values when either identity is unavailable', async () => {
        const dependencies = createDependencies(
            POPULATED_INSPECTION,
            null,
        );
        const resolve = createResolveLocalDataOwnershipUseCase(dependencies);

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: null,
            googleSessionAccountId: 'google-account-1',
        });

        expect(result).toEqual({
            status: 'IDENTITY_MISMATCH',
            authenticatedGoogleAccountId: null,
            googleSessionAccountId: 'google-account-1',
        });
        expect(dependencies.localDataInspector.inspect).not.toHaveBeenCalled();
        expect(
            dependencies.localDataOwnershipRepository.findOwnerGoogleAccountId,
        ).not.toHaveBeenCalled();
    });

    it('classifies an empty database without an owner', async () => {
        const resolve = createResolveLocalDataOwnershipUseCase(
            createDependencies(EMPTY_INSPECTION, null),
        );

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: 'google-account-1',
            googleSessionAccountId: 'google-account-1',
        });

        expect(result).toEqual({
            status: 'EMPTY_UNCLAIMED',
            inspection: EMPTY_INSPECTION,
        });
    });

    it('does not silently claim existing legacy local data', async () => {
        const resolve = createResolveLocalDataOwnershipUseCase(
            createDependencies(POPULATED_INSPECTION, null),
        );

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: 'google-account-1',
            googleSessionAccountId: 'google-account-1',
        });

        expect(result).toEqual({
            status: 'LEGACY_UNCLAIMED_DATA',
            inspection: POPULATED_INSPECTION,
        });
    });

    it('recognizes data owned by the authenticated Google account', async () => {
        const resolve = createResolveLocalDataOwnershipUseCase(
            createDependencies(POPULATED_INSPECTION, 'google-account-1'),
        );

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: 'google-account-1',
            googleSessionAccountId: 'google-account-1',
        });

        expect(result.status).toBe('OWNED_BY_CURRENT_ACCOUNT');
    });

    it('blocks use of local data owned by another Google account', async () => {
        const resolve = createResolveLocalDataOwnershipUseCase(
            createDependencies(POPULATED_INSPECTION, 'google-account-2'),
        );

        const result = await resolve({
            ledgerId: 'default-ledger',
            authenticatedGoogleAccountId: 'google-account-1',
            googleSessionAccountId: 'google-account-1',
        });

        expect(result).toEqual({
            status: 'OWNED_BY_DIFFERENT_ACCOUNT',
            ownerGoogleAccountId: 'google-account-2',
            inspection: POPULATED_INSPECTION,
        });
    });
});
