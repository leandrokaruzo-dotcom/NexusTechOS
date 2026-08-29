import { DocumentSyncQueueItem, SyncStatus, SyncMetrics } from '../types/documentSync';
import {
  saveSyncQueueItemToIDB,
  getSyncQueueFromIDB,
  deleteSyncQueueItemFromIDB
} from '../utils/documentFileStorage';
import { sanitizeDocumentForMemory } from '../utils/documentMemorySanitizer';
import { syncEventBus } from './DocumentSyncEventBus';

export class DocumentSyncQueueManager {
  private inMemoryQueue: Map<string, DocumentSyncQueueItem> = new Map();
  private initialized = false;

  public async initialize(): Promise<DocumentSyncQueueItem[]> {
    if (this.initialized) {
      await this.purgeSeedItems();
      return Array.from(this.inMemoryQueue.values());
    }

    try {
      const items = await getSyncQueueFromIDB();
      this.inMemoryQueue.clear();
      for (const item of items) {
        if (item && item.documentId) {
          if (item.documentId.startsWith('gdoc_seed_') || item.id?.startsWith('gdoc_seed_')) {
            await deleteSyncQueueItemFromIDB(item.documentId);
          } else {
            this.inMemoryQueue.set(item.documentId, item);
          }
        }
      }
      this.initialized = true;
      console.log(`[DocumentSyncQueue] Queue initialized with ${this.inMemoryQueue.size} items from IDB.`);
    } catch (err) {
      console.error('[DocumentSyncQueue] Failed to load queue from IDB:', err);
    }

    return Array.from(this.inMemoryQueue.values());
  }

  public async purgeSeedItems(): Promise<number> {
    let removed = 0;
    for (const [id, item] of Array.from(this.inMemoryQueue.entries())) {
      if (id.startsWith('gdoc_seed_') || item.documentId?.startsWith('gdoc_seed_')) {
        this.inMemoryQueue.delete(id);
        await deleteSyncQueueItemFromIDB(id);
        removed++;
      }
    }
    return removed;
  }

  public async enqueue(
    rawItem: Partial<DocumentSyncQueueItem> & { documentId: string; type: 'global' | 'tenant'; docData: any }
  ): Promise<DocumentSyncQueueItem> {
    if (!rawItem || !rawItem.documentId || rawItem.documentId.startsWith('gdoc_seed_') || (rawItem as any).id?.startsWith('gdoc_seed_')) {
      console.warn('[SEED-CLEANUP] Seed bloqueado no enqueue:', rawItem?.documentId);
      return null as any;
    }
    await this.initialize();

    const now = new Date().toISOString();
    const existing = this.inMemoryQueue.get(rawItem.documentId);

    const attempts = rawItem.attempts ?? rawItem.retryCount ?? (existing ? existing.attempts : 0);
    const status = rawItem.status || (existing ? existing.status : 'pending');
    const syncStatus = rawItem.syncStatus || 'queued';
    const errorMsg = rawItem.error ?? rawItem.lastError ?? (existing ? existing.error : null);
    const storageUp = rawItem.storageUploaded ?? (existing ? existing.storageUploaded : false);
    const firestoreUp = rawItem.firestoreUploaded ?? rawItem.firestoreSaved ?? (existing ? existing.firestoreSaved : false);
    const pipeDone = rawItem.pipelineFinished ?? (existing ? existing.pipelineFinished : false);

    const item: DocumentSyncQueueItem = {
      documentId: rawItem.documentId,
      tenantId: rawItem.tenantId || 'global',
      userId: rawItem.userId || rawItem.userRef?.userId || rawItem.userRef?.email || 'system',
      type: rawItem.type,
      timestamp: existing ? existing.timestamp : now,
      createdAt: rawItem.createdAt || (existing ? existing.createdAt : now),
      attempts: attempts,
      retryCount: attempts,
      lastAttempt: rawItem.lastAttempt !== undefined ? rawItem.lastAttempt : (existing ? existing.lastAttempt : null),
      nextAttemptTime: rawItem.nextAttemptTime ?? Date.now(),
      status: status,
      syncStatus: syncStatus,
      origin: rawItem.origin || 'upload',
      error: errorMsg,
      lastError: errorMsg,
      storageUploaded: storageUp,
      firestoreUploaded: firestoreUp,
      firestoreSaved: firestoreUp,
      pipelineFinished: pipeDone,
      progressPercent: rawItem.progressPercent ?? (existing ? existing.progressPercent : 0),
      currentStage: rawItem.currentStage || (existing ? existing.currentStage : 'Preparando...'),
      uploadSpeedBytesPerSec: rawItem.uploadSpeedBytesPerSec ?? existing?.uploadSpeedBytesPerSec,
      estimatedTimeRemainingSec: rawItem.estimatedTimeRemainingSec ?? existing?.estimatedTimeRemainingSec,
      docData: sanitizeDocumentForMemory(rawItem.docData),
      fileName: rawItem.fileName || rawItem.docData?.nomeArquivoOriginal || 'documento.pdf',
      fileSizeMb: rawItem.fileSizeMb || rawItem.docData?.tamanhoMb || 0,
      storagePath: rawItem.storagePath || rawItem.docData?.storagePath,
      urlStorage: rawItem.urlStorage || rawItem.docData?.urlStorage,
      versao: rawItem.versao || rawItem.docData?.versao || '1.0',
      userRef: rawItem.userRef
    };

    this.inMemoryQueue.set(item.documentId, item);
    await saveSyncQueueItemToIDB(item);

    syncEventBus.emit('DocumentQueued', { item });
    return item;
  }

  public async getItem(documentId: string): Promise<DocumentSyncQueueItem | null> {
    await this.initialize();
    return this.inMemoryQueue.get(documentId) || null;
  }

  public async getAll(): Promise<DocumentSyncQueueItem[]> {
    await this.initialize();
    return Array.from(this.inMemoryQueue.values());
  }

  public async updateItem(
    documentId: string,
    updates: Partial<DocumentSyncQueueItem>
  ): Promise<DocumentSyncQueueItem | null> {
    return this.updateSyncItemState(documentId, updates);
  }

  public async updateSyncItemState(
    documentId: string,
    updates: Partial<DocumentSyncQueueItem>
  ): Promise<DocumentSyncQueueItem | null> {
    await this.initialize();
    const current = this.inMemoryQueue.get(documentId);
    if (!current) return null;

    const attempts = updates.attempts ?? updates.retryCount ?? current.attempts;
    const status = updates.status || updates.syncStatus || current.status;
    const errorMsg = updates.error !== undefined ? updates.error : (updates.lastError !== undefined ? updates.lastError : current.error);
    const storageUp = updates.storageUploaded ?? current.storageUploaded;
    const firestoreUp = updates.firestoreUploaded ?? updates.firestoreSaved ?? current.firestoreSaved;
    const pipeDone = updates.pipelineFinished ?? current.pipelineFinished;

    const updated: DocumentSyncQueueItem = {
      ...current,
      ...updates,
      attempts,
      retryCount: attempts,
      status,
      syncStatus: status,
      error: errorMsg,
      lastError: errorMsg,
      storageUploaded: storageUp,
      firestoreUploaded: firestoreUp,
      firestoreSaved: firestoreUp,
      pipelineFinished: pipeDone
    };

    this.inMemoryQueue.set(documentId, updated);
    await saveSyncQueueItemToIDB(updated);

    const queueList = Array.from(this.inMemoryQueue.values());
    const metrics: SyncMetrics = {
      totalQueue: queueList.length,
      pendingCount: queueList.filter(i => i.status === 'pending' || i.status === 'queued').length,
      syncedCount: queueList.filter(i => i.status === 'synced' || i.status === 'SYNCED').length,
      errorCount: queueList.filter(i => i.status === 'failed' || i.status === 'FAILED' || i.status === 'ERROR').length,
      retryingCount: queueList.filter(i => i.status === 'retrying' || i.status === 'RETRYING' || i.status === 'pending_retry').length,
      lastSyncTime: new Date().toISOString(),
      avgSyncDurationMs: 0
    };
    syncEventBus.emit('QueueUpdated', { queue: queueList, metrics });
    return updated;
  }

  public async removeItem(documentId: string): Promise<void> {
    const tStart = performance.now();
    await this.initialize();
    const beforeCount = this.inMemoryQueue.size;
    console.log(`[TRACE-ETAPA-13] [removeQueue] [INÍCIO] documentId: ${documentId} | Quantidade anterior: ${beforeCount}`);
    
    this.inMemoryQueue.delete(documentId);
    await deleteSyncQueueItemFromIDB(documentId);
    
    const afterCount = this.inMemoryQueue.size;
    const duration = Math.round(performance.now() - tStart);
    console.log(`[TRACE-ETAPA-13] [removeQueue] [FIM] documentId: ${documentId} | Quantidade restante: ${afterCount} | Tempo: ${duration}ms`);
  }

  public async clearSynced(): Promise<void> {
    await this.initialize();
    for (const [id, item] of this.inMemoryQueue.entries()) {
      if (item.status === 'SYNCED') {
        this.inMemoryQueue.delete(id);
        await deleteSyncQueueItemFromIDB(id);
      }
    }
  }

  public getPendingCount(): number {
    let count = 0;
    this.inMemoryQueue.forEach(item => {
      if (item.status !== 'SYNCED') count++;
    });
    return count;
  }
}

export const documentSyncQueueManager = new DocumentSyncQueueManager();
