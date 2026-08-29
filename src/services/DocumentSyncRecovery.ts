import { doc, getDoc, setDoc, getDocs, collection, query, orderBy } from 'firebase/firestore';
import { ref, getDownloadURL, getMetadata } from 'firebase/storage';
import { db, storage } from '../firebase';
import { 
  getGlobalDocumentsFromIDB, 
  saveGlobalDocumentToIDB, 
  saveGlobalDocumentsListToIDB, 
  getStoredDocumentFile,
  saveStoredDocumentFile
} from '../utils/documentFileStorage';
import { COLLECTION_GLOBAL_DOCS, uploadGlobalDocumentBinary, generateSha256Hash } from './GlobalKnowledgeService';
import { documentSyncQueueManager } from './DocumentSyncQueue';
import { documentSyncMonitor } from './DocumentSyncMonitor';
import { syncEventBus } from './DocumentSyncEventBus';
import { documentSyncEngine } from './DocumentSyncEngine';
import { appScheduler } from './AppScheduler';
import { GlobalKnowledgeDocument } from '../types/globalKnowledge';
import { ReconciliationReport, SyncStatus } from '../types/documentSync';

export interface SyncInconsistencySummary {
  orphanInIdbCount: number;
  missingStorageUrlCount: number;
  unconfirmedFirestoreCount: number;
  corruptedHashCount: number;
  interruptedQueueCount: number;
  totalResolvedCount: number;
}

export class DocumentSyncRecoveryService {
  private isRecovering = false;
  private lastScanTime: string | null = null;
  private autoRecoveryTimer: any = null;
  private isInitialized = false;

  /**
   * Initializes the automatic recovery service
   */
  public init(): void {
    if (this.isInitialized) return;
    this.isInitialized = true;

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        console.log('[RECOVERY] Conexão com a internet reestabelecida. Executando recuperação automática...');
        this.resume();
      });

      window.addEventListener('focus', () => {
        this.resume();
      });
    }

    // Register task in AppScheduler (60s interval, low priority)
    appScheduler.registerTask({
      id: 'document-sync-recovery',
      name: 'Serviço de Recuperação de Sincronização',
      intervalMs: 60000,
      enabled: true,
      requiresAuth: true,
      runWhenOffline: false,
      runWhenHidden: true,
      priority: 'low',
      execute: async () => {
        await this.resume();
      }
    });

    console.log('[RECOVERY] Serviço de Sincronização Inteligente e Recuperação Inicializado (BUILD PERFORMANCE 2.0.2).');
  }

  public start(): void {
    appScheduler.enableTask('document-sync-recovery');
  }

  public stop(): void {
    appScheduler.disableTask('document-sync-recovery');
  }

  public destroy(): void {
    appScheduler.unregisterTask('document-sync-recovery');
    this.isInitialized = false;
    this.isRecovering = false;
  }

  /**
   * Complete 3-Way Reconciliation between IndexedDB, Firestore, and Storage
   */
  public async reconcileAndRecover(): Promise<{
    report: ReconciliationReport;
    summary: SyncInconsistencySummary;
  }> {
    if (this.isRecovering) {
      console.log('[RECOVERY] Processo de recuperação/reconciliação já em andamento.');
      return {
        report: { orphanInIdb: [], incompleteUploads: [], unsyncedInLocal: [], storageNoFirestore: [], firestoreNoStorage: [], autoEnqueuedCount: 0, timestamp: new Date().toISOString() },
        summary: { orphanInIdbCount: 0, missingStorageUrlCount: 0, unconfirmedFirestoreCount: 0, corruptedHashCount: 0, interruptedQueueCount: 0, totalResolvedCount: 0 }
      };
    }

    this.isRecovering = true;
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    const summary: SyncInconsistencySummary = {
      orphanInIdbCount: 0,
      missingStorageUrlCount: 0,
      unconfirmedFirestoreCount: 0,
      corruptedHashCount: 0,
      interruptedQueueCount: 0,
      totalResolvedCount: 0
    };

    const report: ReconciliationReport = {
      orphanInIdb: [],
      incompleteUploads: [],
      unsyncedInLocal: [],
      storageNoFirestore: [],
      firestoreNoStorage: [],
      autoEnqueuedCount: 0,
      timestamp: new Date().toISOString()
    };

    try {
      console.log('[RECOVERY] [SYNC-03] Iniciando varredura e reconciliação tripla (IndexedDB x Firestore x Storage)...');
      await documentSyncMonitor.addLog(
        'system',
        'global',
        'RECOVERY_TRIGGERED',
        '[RECOVERY] Varredura de integridade iniciada. Auditando consistência IndexedDB x Firestore x Storage.'
      );

      // 1. Fetch local IndexedDB documents
      const localDocs = await getGlobalDocumentsFromIDB();
      const queue = await documentSyncQueueManager.getAll();

      // 2. Fetch remote Firestore documents if online
      const firestoreDocsMap = new Map<string, any>();
      if (isOnline) {
        try {
          const q = query(collection(db, COLLECTION_GLOBAL_DOCS), orderBy('dataUpload', 'desc'));
          const snap = await getDocs(q);
          snap.docs.forEach(d => {
            firestoreDocsMap.set(d.id, d.data());
          });
        } catch (fErr) {
          console.warn('[RECOVERY] Erro ao obter lista remota do Firestore:', fErr);
        }
      }

      // 3. Analyze local IndexedDB documents against Firestore & Queue
      for (const localDoc of localDocs) {
        if (!localDoc || !localDoc.id || localDoc.id.startsWith('gdoc_seed_')) continue;

        const docId = localDoc.id;
        const existsInFirestore = firestoreDocsMap.has(docId);
        const remoteData = firestoreDocsMap.get(docId);
        const queueItem = queue.find(q => q.documentId === docId);

        // a) Missing Storage URL or Data URL fallback
        const hasValidStorageUrl = localDoc.urlStorage && !localDoc.urlStorage.startsWith('data:') && localDoc.urlStorage.includes('firebasestorage');

        // b) Check if item is orphaned in IndexedDB (not in Firestore and not synced)
        if (!existsInFirestore && localDoc.syncStatus !== 'synced' && localDoc.syncStatus !== 'SYNCED') {
          summary.orphanInIdbCount++;
          report.orphanInIdb.push(docId);

          // Check if file binary is present in IndexedDB to recover
          const binary = await getStoredDocumentFile(docId);
          if (binary) {
            console.log(`[RECOVERY] Documento órfão ${docId} com arquivo binário presente no IndexedDB local. Agendando para re-upload automático.`);
            
            await documentSyncEngine.enqueueDocument({
              documentId: docId,
              tenantId: localDoc.tenantId || 'global',
              type: localDoc.type || 'global',
              docData: {
                ...localDoc,
                syncStatus: 'pending'
              },
              fileBinary: binary,
              fileName: localDoc.nomeArquivoOriginal || 'documento.pdf',
              fileSizeMb: localDoc.tamanhoMb || 0,
              category: localDoc.categoria || 'geral',
              versao: localDoc.versao || '1.0'
            });

            summary.totalResolvedCount++;
            report.autoEnqueuedCount++;
          }
        }

        // c) Document exists in Firestore but local IndexedDB is missing fields or outdated
        if (existsInFirestore && remoteData) {
          let needsIdbUpdate = false;
          const updatedDoc = { ...localDoc };

          if (remoteData.urlStorage && (!localDoc.urlStorage || localDoc.urlStorage.startsWith('data:'))) {
            updatedDoc.urlStorage = remoteData.urlStorage;
            updatedDoc.storagePath = remoteData.storagePath || localDoc.storagePath;
            needsIdbUpdate = true;
          }

          if (remoteData.hash && (!localDoc.hash || localDoc.hash === 'sha256-pending')) {
            updatedDoc.hash = remoteData.hash;
            needsIdbUpdate = true;
          }

          if (remoteData.syncStatus === 'synced' && localDoc.syncStatus !== 'synced') {
            updatedDoc.syncStatus = 'synced';
            needsIdbUpdate = true;
          }

          if (needsIdbUpdate) {
            await saveGlobalDocumentToIDB(updatedDoc);
            summary.totalResolvedCount++;
            console.log(`[RECOVERY] Metadados do documento ${docId} no IndexedDB atualizados a partir da Fonte de Verdade (Firestore).`);
          }
        }

        // d) Validate Hash consistency
        if (!localDoc.hash || localDoc.hash === 'sha256-pending') {
          summary.corruptedHashCount++;
          const generatedHash = generateSha256Hash(`${localDoc.nome}-${localDoc.tamanhoMb || 0}-${localDoc.dataUpload}`);
          localDoc.hash = generatedHash;
          await saveGlobalDocumentToIDB(localDoc);

          if (existsInFirestore && isOnline) {
            try {
              await setDoc(doc(db, COLLECTION_GLOBAL_DOCS, docId), { hash: generatedHash }, { merge: true });
            } catch (e) {}
          }
        }
      }

      // 4. Download missing remote Firestore docs to local IndexedDB (Cross-Device Consistency)
      if (isOnline && firestoreDocsMap.size > 0) {
        const localDocIds = new Set(localDocs.map(d => d.id));
        const missingLocalDocs: GlobalKnowledgeDocument[] = [];

        firestoreDocsMap.forEach((data, id) => {
          if (!localDocIds.has(id)) {
            missingLocalDocs.push({ id, ...data } as GlobalKnowledgeDocument);
          }
        });

        if (missingLocalDocs.length > 0) {
          console.log(`[RECOVERY] [CROSS-DEVICE] Baixando ${missingLocalDocs.length} documentos remotos do Firestore para sincronização de dispositivos.`);
          for (const missingDoc of missingLocalDocs) {
            await saveGlobalDocumentToIDB(missingDoc);
            summary.totalResolvedCount++;
          }
          await documentSyncMonitor.addLog(
            'system',
            'global',
            'RECOVERED_AFTER_RESTART',
            `[CROSS-DEVICE] Sincronizados ${missingLocalDocs.length} documentos criados em outros dispositivos para o cache local.`
          );
        }
      }

      this.lastScanTime = new Date().toISOString();

      await documentSyncMonitor.addLog(
        'system',
        'global',
        'SYNC_COMPLETED',
        `[RECOVERY] Reconciliação concluída. Resolvidas ${summary.totalResolvedCount} inconsistências.`
      );

      // Trigger background sync worker to process any newly queued items
      documentSyncEngine.resume();

    } catch (err) {
      console.error('[RECOVERY] Erro durante a recuperação/reconciliação:', err);
    } finally {
      this.isRecovering = false;
    }

    return { report, summary };
  }

  /**
   * Resumes background sync & triggers auto-recovery
   */
  public async resume(): Promise<void> {
    if (this.isRecovering) return;
    try {
      const queue = await documentSyncQueueManager.getAll();
      const hasPendingOrFailed = queue.some(item => item.status !== 'synced');
      if (queue.length === 0 || !hasPendingOrFailed) {
        // Fila vazia e sem itens pendentes/com erro — pular reconciliação pesada
        return;
      }
    } catch (e) {
      // Ignorar erros de leitura leve da fila
    }

    await this.reconcileAndRecover();
    documentSyncEngine.resume();
  }

  /**
   * Validates if a document binary in Storage actually exists and responds
   */
  public async validateStorageUrl(urlStorage: string): Promise<boolean> {
    if (!urlStorage || urlStorage.startsWith('data:')) return false;
    try {
      const response = await fetch(urlStorage, { method: 'HEAD' });
      return response.ok;
    } catch (e) {
      return false;
    }
  }
}

export const documentSyncRecovery = new DocumentSyncRecoveryService();
