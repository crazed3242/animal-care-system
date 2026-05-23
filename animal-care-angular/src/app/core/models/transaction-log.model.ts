export type TransactionType =
  | 'USER_REGISTER'
  | 'USER_ARCHIVE'
  | 'USER_RESTORE'
  | 'POST_CREATE'
  | 'POST_DELETE'
  | 'POST_ARCHIVE'
  | 'POST_RESTORE'
  | 'POST_RESOLVE'
  | 'RESERVATION_CREATE'
  | 'RESERVATION_CANCEL'
  | 'RESERVATION_APPROVE'
  | 'RESERVATION_REJECT'
  | 'CONVERSATION_DELETE'
  | 'MESSAGE_DELETE'
  | 'POST_REPORT'
  | 'POST_REPORT_DISMISS'
  | 'POST_REPORT_ACTION';

export type TransactionOutcome = 'COMMITTED' | 'ROLLED_BACK';

export interface TransactionLog {
  id: string;
  type: TransactionType;
  outcome: TransactionOutcome;
  actorId: string;
  actorName: string;
  entities: { collection: string; docId: string }[];
  message: string;
  errorReason?: string;
  retryCount?: number;
  createdAt: string;
}
