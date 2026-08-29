export type SyncStatus =
  | 'pending'
  | 'queued'
  | 'preparing'
  | 'uploading'
  | 'processing'
  | 'synced'
  | 'failed'
  | 'retrying'
  | 'pending_retry'
  | 'waiting_auth'
  | 'auth_required'
  | 'offline'
  | 'PENDING'
  | 'QUEUED'
  | 'PREPARING'
  | 'UPLOADING_STORAGE'
  | 'WAITING_FIRESTORE'
  | 'PROCESSING_PIPELINE'
  | 'SYNCED'
  | 'FAILED'
  | 'RETRYING'
  | 'OFFLINE'
  | 'ERROR';

export type SyncLogEventType =
  | 'UPLOAD_STARTED'
  | 'UPLOAD_STORAGE_OK'
  | 'UPLOAD_STORAGE_SKIP'
  | 'UPLOAD_STORAGE_FAIL'
  | 'FIRESTORE_STARTED'
  | 'FIRESTORE_OK'
  | 'FIRESTORE_FAIL'
  | 'PIPELINE_STARTED'
  | 'PIPELINE_OK'
  | 'PIPELINE_FAIL'
  | 'SYNC_COMPLETED'
  | 'SYNC_RETRY'
  | 'RETRY_SUCCESS'
  | 'RETRY_FAILED'
  | 'SYNC_ABORTED'
  | 'RECOVERY_TRIGGERED'
  | 'RECOVERED_AFTER_RESTART'
  | 'RECOVERED_AFTER_OFFLINE';

export type SyncStageText = string;

export interface DocumentSyncQueueItem {
  documentId: string;
  tenantId: string;
  userId?: string;
  type: 'global' | 'tenant';
  timestamp: string;
  createdAt: string;
  attempts: number;
  retryCount: number;
  lastAttempt: string | null;
  lastRetryAt?: string | null;
  retryReason?: string | null;
  nextAttemptTime: number;
  status: SyncStatus;
  syncStatus: SyncStatus;
  error: string | null;
  lastError: string | null;
  storageUploaded: boolean;
  firestoreUploaded: boolean;
  firestoreSaved: boolean;
  pipelineFinished: boolean;
  progressPercent: number;
  currentStage: SyncStageText;
  uploadSpeedBytesPerSec?: number;
  estimatedTimeRemainingSec?: number;
  docData: any;
  fileName?: string;
  fileSizeMb?: number;
  storagePath?: string;
  urlStorage?: string;
  versao?: string;
  userRef?: any;
  origin?: string;
  destination?: string;
  recovered?: boolean;
}

export interface SyncLogEntry {
  id: string;
  documentId: string;
  tenantId: string;
  userId?: string;
  eventType: SyncLogEventType;
  details: string;
  timestamp: string;
  storageState?: boolean;
  firestoreState?: boolean;
  pipelineState?: boolean;
  attempts?: number;
  result?: string;
}

export interface SyncMetrics {
  totalDocuments?: number;
  pendingCount: number;
  syncedCount: number;
  syncingCount?: number;
  errorCount: number;
  retryingCount: number;
  activeUploads?: number;
  totalQueue: number;
  lastSyncTime: string | null;
  avgSyncDurationMs: number;
  isOnline?: boolean;
  recoveredCount?: number;
  waitingRetryCount?: number;
}

export interface ReconciliationReport {
  orphanInIdb: string[];
  incompleteUploads: string[];
  storageNoFirestore: string[];
  firestoreNoStorage: string[];
  unsyncedInLocal: string[];
  autoEnqueuedCount: number;
  timestamp: string;
}

export interface DocumentSyncEvents {
  DocumentQueued: { item: DocumentSyncQueueItem };
  DocumentUploading: { item: DocumentSyncQueueItem; step: 'storage' | 'firestore' | 'pipeline' };
  DocumentSynced: { item: DocumentSyncQueueItem };
  DocumentFailed: { item: DocumentSyncQueueItem; error: string };
  QueueUpdated: { queue: DocumentSyncQueueItem[]; metrics: SyncMetrics };
  SyncLogAdded: { log: SyncLogEntry };
  SyncStarted: { item: DocumentSyncQueueItem };
  SyncProgress: { item: DocumentSyncQueueItem; progressPercent: number; stage: string; bytesTransferred?: number; totalBytes?: number };
  SyncCompleted: { item: DocumentSyncQueueItem };
  SyncRetry: { item: DocumentSyncQueueItem; attempt: number; delayMs: number };
  SyncFailed: { item: DocumentSyncQueueItem; error: string };
  SyncOffline: { item: DocumentSyncQueueItem };
}


