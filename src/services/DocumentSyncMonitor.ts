import {
  SyncLogEntry,
  SyncLogEventType,
  SyncMetrics
} from '../types/documentSync';
import { saveSyncLogToIDB, getSyncLogsFromIDB } from '../utils/documentFileStorage';
import { syncEventBus } from './DocumentSyncEventBus';
import { documentSyncQueueManager } from './DocumentSyncQueue';

export class DocumentSyncMonitor {
  private logs: SyncLogEntry[] = [];
  private syncDurations: number[] = [];
  private lastSyncTime: string | null = null;
  private initialized = false;

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const storedLogs = await getSyncLogsFromIDB();
      this.logs = Array.isArray(storedLogs) ? storedLogs : [];
      this.initialized = true;
    } catch (err) {
      console.error('[DocumentSyncMonitor] Error reading logs from IDB:', err);
    }
  }

  public async addLog(
    documentId: string,
    tenantId: string,
    eventType: SyncLogEventType,
    details: string
  ): Promise<SyncLogEntry> {
    if (documentId?.startsWith('gdoc_seed_')) {
      return null as any;
    }
    await this.initialize();

    const logEntry: SyncLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      documentId,
      tenantId: tenantId || 'global',
      eventType,
      details,
      timestamp: new Date().toISOString()
    };

    this.logs.unshift(logEntry);
    if (this.logs.length > 300) {
      this.logs = this.logs.slice(0, 300);
    }

    if (eventType === 'SYNC_COMPLETED') {
      this.lastSyncTime = new Date().toISOString();
    }

    await saveSyncLogToIDB(logEntry);
    syncEventBus.emit('SyncLogAdded', { log: logEntry });
    return logEntry;
  }

  public recordSyncDuration(durationMs: number): void {
    if (durationMs > 0) {
      this.syncDurations.push(durationMs);
      if (this.syncDurations.length > 50) {
        this.syncDurations.shift();
      }
    }
  }

  public async getMetrics(): Promise<SyncMetrics> {
    await this.initialize();
    const rawQueue = await documentSyncQueueManager.getAll();
    const queue = rawQueue.filter(item => !item.documentId?.startsWith('gdoc_seed_') && !(item as any).id?.startsWith('gdoc_seed_'));

    let pendingCount = 0;
    let syncedCount = 0;
    let syncingCount = 0;
    let errorCount = 0;
    let retryingCount = 0;
    let activeUploads = 0;
    let recoveredCount = 0;
    let waitingRetryCount = 0;

    queue.forEach(item => {
      const st = String(item.status || item.syncStatus).toLowerCase();
      if (item.recovered) {
        recoveredCount++;
      }
      if (st === 'synced') {
        syncedCount++;
      } else if (st === 'failed' || st === 'error') {
        errorCount++;
      } else if (st === 'retrying' || st === 'pending_retry') {
        retryingCount++;
        waitingRetryCount++;
      } else if (st === 'uploading' || st === 'uploading_storage' || st === 'processing' || st === 'processing_pipeline' || st === 'preparing') {
        syncingCount++;
        activeUploads++;
      } else if (st === 'pending' || st === 'waiting_firestore' || st === 'offline') {
        pendingCount++;
      } else {
        pendingCount++;
      }
    });

    const totalSyncs = this.syncDurations.length;
    const avgDuration =
      totalSyncs > 0
        ? Math.round(this.syncDurations.reduce((a, b) => a + b, 0) / totalSyncs)
        : 0;

    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    return {
      totalDocuments: queue.length + syncedCount,
      pendingCount,
      syncedCount,
      syncingCount,
      errorCount,
      retryingCount,
      activeUploads,
      totalQueue: queue.length,
      lastSyncTime: this.lastSyncTime,
      avgSyncDurationMs: avgDuration,
      isOnline,
      recoveredCount,
      waitingRetryCount
    };
  }

  public async getLogs(limit = 100): Promise<SyncLogEntry[]> {
    await this.initialize();
    return this.logs.filter(l => !l.documentId?.startsWith('gdoc_seed_')).slice(0, limit);
  }
}

export const documentSyncMonitor = new DocumentSyncMonitor();

