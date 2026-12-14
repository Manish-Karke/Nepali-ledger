
export type ExportOperation = 'UPSERT' | 'DELETE';

export type ExportOutboxStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'SYNCED'
  | 'FAILED';

export interface ExportOutboxEvent {
  id: string;
  entityId: string;
  operation: ExportOperation;
  status: ExportOutboxStatus;
  attempts: number;
  createdAt: number;
  lastError: string | null;
}
