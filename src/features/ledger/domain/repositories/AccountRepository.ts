
import type { Account } from '../entities/Account';

export interface AccountRepository {
  create(account: Account): Promise<void>;
  findById(accountId: string): Promise<Account | null>;
  findByLedgerId(ledgerId: string): Promise<Account[]>;
}
