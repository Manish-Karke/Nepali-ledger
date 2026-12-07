import type { Account } from '../entities/Account';

export interface AccountRepository {
  findById(accountId: string): Promise<Account | null>;

  findByLedgerId(ledgerId: string): Promise<Account[]>;
}