import type { GoogleAccount } from '../../domain/entities/GoogleAccount';
import type { GoogleAuthRepository } from '../../domain/repositories/GoogleAuthRepository';
import type { GoogleAuthDataSource } from '../datasources/GoogleAuthDataSource';

export class GoogleAuthRepositoryImpl implements GoogleAuthRepository {
  constructor(private readonly dataSource: GoogleAuthDataSource) {}

  getConnectedAccount(): Promise<GoogleAccount | null> {
    return this.dataSource.restoreSession();
  }

  connect(): Promise<GoogleAccount | null> {
    return this.dataSource.signIn();
  }

  disconnect(): Promise<void> {
    return this.dataSource.signOut();
  }
}
