
import type { Account } from '../entities/Account';

export interface AccountRepository {
  findById(accountId: string): Promise<Account | null>;
}
