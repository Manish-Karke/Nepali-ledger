
import type { Account } from '../../domain/entities/Account';
import type { AccountRepository } from '../../domain/repositories/AccountRepository';

export class InMemoryAccountRepository implements AccountRepository {
    private readonly accounts: Map<string, Account>;

    constructor(initialAccounts: Account[] = []) {
        this.accounts = new Map(
            initialAccounts.map((account) => [account.id, account]),
        );
    }

    async create(account: Account): Promise<void> {
        if (this.accounts.has(account.id)) {
            throw new Error('ACCOUNT_ALREADY_EXISTS');
        }

        this.accounts.set(account.id, account);
    }

    async findById(accountId: string): Promise<Account | null> {
        return this.accounts.get(accountId) ?? null;
    }

    async findByLedgerId(ledgerId: string): Promise<Account[]> {
        return Array.from(this.accounts.values()).filter(
            (account) => account.ledgerId === ledgerId,
        );
    }
    async update(account: Account): Promise<void> {
        const existing = this.accounts.get(account.id);

        if (!existing) {
            throw new Error('ACCOUNT_NOT_FOUND');
        }

        this.accounts.set(account.id, account);
    }
}
