import {
  DocumentSyncQueueItem,
  ReconciliationReport,
  SyncStatus,
  SyncStageText
} from '../types/documentSync';
import { documentSyncQueueManager } from './DocumentSyncQueue';
import { documentSyncMonitor } from './DocumentSyncMonitor';
import { syncEventBus } from './DocumentSyncEventBus';
import {
  getStoredDocumentFile,
  saveGlobalDocumentToIDB,
  getGlobalDocumentsFromIDB,
  saveStoredDocumentFile
} from '../utils/documentFileStorage';
import {
  uploadGlobalDocumentBinary,
  COLLECTION_GLOBAL_DOCS
} from './GlobalKnowledgeService';
import { getTenantDocRef } from './TenantKnowledgeService';
import { appScheduler } from './AppScheduler';
import { enqueueDocumentForPipeline } from './DocumentPipelineEngine';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { db, auth, ensureFirebaseAuth } from '../firebase';

// Exponential backoff retry intervals in milliseconds: 1ª: 5s, 2ª: 15s, 3ª: 30s, 4ª: 1min, 5ª: 2min, 6ª+: 5min
const RETRY_BACKOFF_INTERVALS_MS = [
  5000,
  15000,
  30000,
  60000,
  120000,
  300000
];

const MAX_RETRY_ATTEMPTS = 10;

function getBackoffDelay(attempt: number): number {
  const index = Math.min(Math.max(0, attempt - 1), RETRY_BACKOFF_INTERVALS_MS.length - 1);
  const baseDelay = RETRY_BACKOFF_INTERVALS_MS[index];
  const jitter = Math.floor(Math.random() * 0.2 * baseDelay);
  return baseDelay + jitter;
}

export class DocumentSyncEngine {
  private isProcessing = false;
  private autoSyncTimer: any = null;
  private isInitialized = false;
  private activeDocumentLocks: Set<string> = new Set();

  /**
   * Aguarda a restauração completa da sessão Firebase Auth
   */
  public async waitForAuthenticatedUser(): Promise<User | null> {
    if (auth.currentUser) {
      return auth.currentUser;
    }

    return new Promise<User | null>((resolve) => {
      let unsub: (() => void) | null = null;
      let isDone = false;

      const timer = setTimeout(() => {
        if (isDone) return;
        isDone = true;
        if (unsub) unsub();
        if (!auth.currentUser) {
          console.log('[AUTH] Sessão inexistente. Aguardando autenticação...');
        }
        resolve(auth.currentUser);
      }, 3000);

      unsub = onAuthStateChanged(auth, (user) => {
        if (isDone) return;
        if (user) {
          isDone = true;
          clearTimeout(timer);
          if (unsub) unsub();
          console.log(`[AUTH] Sessão restaurada. UID: ${user.uid} Email: ${user.email || 'n/a'} Tenant: ${user.tenantId || 'global'} Iniciando sincronização...`);
          resolve(user);
        }
      });
    });
  }

  public async init(): Promise<void> {
    if (this.isInitialized) return;

    // 1. Ouvinte oficial do Firebase Auth para retomada automática de sincronização
    onAuthStateChanged(auth, (user) => {
      if (user) {
        console.log(`[AUTH] Sessão restaurada. UID: ${user.uid} Email: ${user.email || 'n/a'} Tenant: ${user.tenantId || 'global'} Iniciando sincronização...`);
        this.resume();
      } else {
        console.log('[AUTH] Sessão inexistente. Aguardando autenticação...');
      }
    });

    // 2. Aguarda autenticação antes de inicializar serviços e filas
    const currentUser = await this.waitForAuthenticatedUser();

    await documentSyncQueueManager.initialize();
    await documentSyncQueueManager.purgeSeedItems();
    await documentSyncMonitor.initialize();

    // Check for interrupted or stuck items on boot (Recovery after restart)
    const queue = await documentSyncQueueManager.getAll();
    const interruptedItems = queue.filter(
      item => item.status !== 'synced' && item.status !== 'SYNCED'
    );

    if (interruptedItems.length > 0) {
      console.log(`[RECOVERY] [RESTART] Localizados ${interruptedItems.length} documentos interrompidos em sessões anteriores.`);
      for (const item of interruptedItems) {
        this.activeDocumentLocks.delete(item.documentId);
        
        // Reset nextAttemptTime to Date.now() so stuck items are immediately ready for retry
        const newStatus = !item.storageUploaded ? 'pending_retry' : item.status;
        await documentSyncQueueManager.updateSyncItemState(item.documentId, {
          recovered: true,
          status: newStatus,
          syncStatus: 'retrying',
          nextAttemptTime: Date.now(),
          currentStage: 'Aguardando nova tentativa'
        });

        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          'RECOVERED_AFTER_RESTART',
          `[RECOVERY] [RESTART] Documento ${item.documentId} (${item.fileName || 'arquivo'}) recuperado para tentativa imediata.`
        );
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        console.log('[ONLINE] [BACKGROUND] Conexão com internet restaurada. Retomando automaticamente a sincronização em segundo plano.');
        documentSyncMonitor.addLog(
          'system',
          'global',
          'RECOVERED_AFTER_OFFLINE',
          '[ONLINE] [RECOVERY] Conexão restaurada. Retomando sincronização automática da fila.'
        );
        this.resume();
      });

      window.addEventListener('offline', () => {
        console.warn('[OFFLINE] Conexão com internet perdida. Pausando uploads e mantendo fila local em IndexedDB.');
      });

      window.addEventListener('focus', () => {
        this.resume();
      });

      window.addEventListener('popstate', () => {
        this.resume();
      });
    }

    // Register background sync task in AppScheduler (runs every 10s, high priority)
    appScheduler.registerTask({
      id: 'document-sync-engine',
      name: 'Engine de Sincronização de Documentos',
      intervalMs: 10000,
      enabled: true,
      requiresAuth: true,
      runWhenOffline: false,
      runWhenHidden: true,
      priority: 'high',
      execute: async () => {
        await this.resume();
      }
    });

    this.isInitialized = true;
    console.log('[DocumentSyncEngine] Engine de sincronização automática inteligente inicializado (BUILD PERFORMANCE 2.0.2).');
    
    // Auto-reconcile & auto-resume on boot se autenticado
    if (currentUser) {
      await this.reconcile();
      this.resume();
    } else {
      console.log('[SYNC] Auth ainda não restaurada. Sincronização adiada.');
    }
  }

  public start(): void {
    appScheduler.enableTask('document-sync-engine');
  }

  public stop(): void {
    appScheduler.disableTask('document-sync-engine');
  }

  public destroy(): void {
    appScheduler.unregisterTask('document-sync-engine');
    this.isInitialized = false;
    this.isProcessing = false;
    this.activeDocumentLocks.clear();
  }

  public async resume(): Promise<void> {
    const tStart = performance.now();
    console.log(`[TRACE-ETAPA-5] [resume] [INÍCIO] timestamp: ${new Date().toISOString()}`);

    if (this.isProcessing) {
      console.log(`[TRACE-ETAPA-5] [resume] [ABORTADO] Motivo: Já em processamento (isProcessing = true)`);
      return;
    }

    // Valida autenticação antes de qualquer sincronização
    if (!auth.currentUser) {
      console.log(`[TRACE-ETAPA-5] [resume] [ABORTADO] [SYNC] Auth ainda não restaurada. Sincronização adiada.`);
      return;
    }

    this.isProcessing = true;

    try {
      console.log(`[TRACE-ETAPA-6] [processQueue] [INÍCIO] Obter itens da fila`);
      const queue = await documentSyncQueueManager.getAll();
      const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

      const now = Date.now();
      let ignoredCount = 0;
      const ignoreReasons: string[] = [];

      const pendingItems = queue.filter(item => {
        const st = String(item.status || item.syncStatus).toLowerCase();
        if (st === 'synced') {
          ignoredCount++;
          ignoreReasons.push(`${item.documentId}: já sincronizado`);
          return false;
        }
        if (!isOnline) {
          ignoredCount++;
          ignoreReasons.push(`${item.documentId}: dispositivo offline`);
          return false;
        }
        
        // Pick items ready for attempt or pending
        const isReady = item.nextAttemptTime <= now || st === 'pending' || st === 'queued' || st === 'pending_retry' || st === 'retrying' || st === 'uploading' || st === 'processing' || st === 'waiting_auth' || st === 'auth_required';
        if (!isReady) {
          ignoredCount++;
          ignoreReasons.push(`${item.documentId}: próximo retry em ${Math.round((item.nextAttemptTime - now)/1000)}s`);
        }
        return isReady;
      });

      console.log(`[TRACE-ETAPA-6] [processQueue] Resumo da Fila:`, {
        totalNaFila: queue.length,
        quantidadeEncontrada: queue.length,
        quantidadeProcessada: pendingItems.length,
        quantidadeIgnorada: ignoredCount,
        motivosIgnorados: ignoreReasons
      });

      if (pendingItems.length > 0) {
        console.log(`[SYNC] [BACKGROUND] Processando ${pendingItems.length} itens da fila de sincronização...`);
        for (const item of pendingItems) {
          console.log(`[TRACE-ETAPA-7] [processQueueItem-CHAMADA] documentId: ${item.documentId}`);
          await this.processQueueItem(item);
        }
      }

      const metrics = await documentSyncMonitor.getMetrics();
      const updatedQueue = await documentSyncQueueManager.getAll();
      console.log(`[TRACE-ETAPA-12] [BROADCAST] [QueueUpdated] totalNaFila: ${updatedQueue.length}`);
      syncEventBus.emit('QueueUpdated', { queue: updatedQueue, metrics });
    } catch (err: any) {
      console.error(`[TRACE-EXCECAO] [resume] [processQueue] Erro ao executar resume():`, err);
    } finally {
      this.isProcessing = false;
      const duration = Math.round(performance.now() - tStart);
      console.log(`[TRACE-ETAPA-5] [resume] [FIM] Tempo total: ${duration}ms`);
    }
  }

  public async enqueueDocument(params: {
    documentId: string;
    tenantId?: string;
    type: 'global' | 'tenant';
    docData: any;
    fileBinary?: File | Blob | string;
    userRef?: any;
    fileName?: string;
    fileSizeMb?: number;
    category?: string;
    versao?: string;
    lastError?: string | null;
  }): Promise<DocumentSyncQueueItem> {
    if (!params || !params.documentId || params.documentId.startsWith('gdoc_seed_')) {
      console.warn('[SEED-CLEANUP] Seed bloqueado no enqueueDocument:', params?.documentId);
      return null as any;
    }
    const tStart = performance.now();
    const documentId = params.documentId;
    const tenantId = params.tenantId || 'global';
    const nowIso = new Date().toISOString();
    const errorMsg = params.lastError || params.docData?.lastError || null;

    console.log(`[TRACE-001] [TRACE-ETAPA-1] [TRACE-ETAPA-2] [enqueueDocument] [INÍCIO] documentId: ${documentId}`, {
      documentId,
      tenantId,
      uid: params.userRef?.userId || auth.currentUser?.uid || 'guest',
      timestamp: nowIso,
      arquivo: params.fileName || params.docData?.nomeArquivoOriginal || 'documento.pdf',
      tamanho: params.fileSizeMb || params.docData?.tamanhoMb || 0
    });

    try {
      console.log(`[TRACE-MONITOR-AWAIT] [enqueueDocument -> this.init()] INÍCIO`);
      const tAwait1 = performance.now();
      await this.init();
      console.log(`[TRACE-MONITOR-AWAIT] [enqueueDocument -> this.init()] CONCLUÍDO em ${Math.round(performance.now() - tAwait1)}ms`);

      // 1. Ensure file is persisted in IndexedDB local cache first (ETAPA 3 & 4)
      if (params.fileBinary) {
        console.log(`[TRACE-ETAPA-3] [TRACE-ETAPA-4] [saveStoredDocumentFile] [INÍCIO] documentId: ${documentId}`);
        const tSave = performance.now();
        await saveStoredDocumentFile(
          documentId,
          params.fileBinary,
          params.fileName || params.docData.nomeArquivoOriginal || 'documento.pdf',
          params.fileSizeMb || params.docData.tamanhoMb || 0
        );
        console.log(`[TRACE-ETAPA-3] [TRACE-ETAPA-4] [saveStoredDocumentFile] [FIM] documentId: ${documentId} | Tempo: ${Math.round(performance.now() - tSave)}ms`);
      }

      // Mark doc as queued in local metadata
      const docDataWithStatus = {
        ...params.docData,
        syncStatus: 'queued'
      };
      console.log(`[TRACE-ETAPA-4] [saveGlobalDocumentToIDB] [INÍCIO] documentId: ${documentId}`);
      const tIdbDoc = performance.now();
      await saveGlobalDocumentToIDB(docDataWithStatus);
      console.log(`[TRACE-ETAPA-4] [saveGlobalDocumentToIDB] [FIM] documentId: ${documentId} | Tempo: ${Math.round(performance.now() - tIdbDoc)}ms`);

      // 2. Add item to central SyncQueue (ETAPA 2 & 13)
      console.log(`[TRACE-ETAPA-2] [documentSyncQueueManager.enqueue] [INÍCIO] documentId: ${documentId}`);
      const tEnq = performance.now();
      const queueItem = await documentSyncQueueManager.enqueue({
        documentId,
        tenantId,
        userId: params.userRef?.userId || params.userRef?.email || 'system',
        type: params.type,
        docData: docDataWithStatus,
        status: 'pending',
        syncStatus: 'queued',
        attempts: 0,
        retryCount: 0,
        createdAt: nowIso,
        lastAttempt: null,
        nextAttemptTime: Date.now(),
        error: errorMsg,
        lastError: errorMsg,
        storageUploaded: false,
        firestoreUploaded: false,
        firestoreSaved: false,
        pipelineFinished: false,
        progressPercent: 5,
        currentStage: 'Preparando...',
        fileName: params.fileName || params.docData.nomeArquivoOriginal || 'documento.pdf',
        fileSizeMb: params.fileSizeMb || params.docData.tamanhoMb || 0,
        versao: params.versao || params.docData.versao || '1.0',
        userRef: params.userRef,
        origin: 'upload',
        destination: 'Firebase Storage → Firestore → IA'
      });
      console.log(`[TRACE-ETAPA-2] [documentSyncQueueManager.enqueue] [FIM] documentId: ${documentId} | Tempo: ${Math.round(performance.now() - tEnq)}ms`);

      // ETAPA 12: Broadcast/EventBus
      console.log(`[TRACE-ETAPA-12] [BROADCAST] [DocumentQueued] documentId: ${documentId}`);
      syncEventBus.emit('DocumentQueued', { item: queueItem });
      console.log(`[TRACE-ETAPA-12] [BROADCAST] [SyncStarted] documentId: ${documentId}`);
      syncEventBus.emit('SyncStarted', { item: queueItem });

      // Structured Log
      const timestamp = new Date().toISOString();
      console.log(`[QUEUE] Documento inserido | Status inicial: pending | Tenant: ${tenantId} | Origem: upload | Motivo: ${errorMsg || 'Novo upload de documento'} | Timestamp: ${timestamp}`);

      await documentSyncMonitor.addLog(
        documentId,
        tenantId,
        'UPLOAD_STARTED',
        `[QUEUE] Documento ${documentId} inserido na fila central de sincronização (Status=pending, SyncStatus=queued, Origem=upload).`
      );

      // Trigger resume automatically
      console.log(`[TRACE-ETAPA-5] [enqueueDocument -> this.resume()] Disparando resume() automaticamente`);
      this.resume();

      const totalDuration = Math.round(performance.now() - tStart);
      console.log(`[TRACE-001] [TRACE-ETAPA-1] [TRACE-ETAPA-2] [enqueueDocument] [FIM] documentId: ${documentId} | Tempo gasto: ${totalDuration}ms | Resultado: Sucesso`);

      return queueItem;
    } catch (err: any) {
      const totalDuration = Math.round(performance.now() - tStart);
      console.error(`[TRACE-EXCECAO] [enqueueDocument] ERRO em documentId: ${documentId} após ${totalDuration}ms:`, {
        error: err?.message,
        stack: err?.stack,
        arquivo: 'DocumentSyncEngine.ts',
        funcao: 'enqueueDocument',
        linha: 209
      });
      throw err;
    }
  }

  private async processQueueItem(item: DocumentSyncQueueItem): Promise<void> {
    if (!item || !item.documentId || item.documentId.startsWith('gdoc_seed_') || (item as any).id?.startsWith('gdoc_seed_')) {
      if (item?.documentId) {
        await documentSyncQueueManager.removeItem(item.documentId);
      }
      return;
    }
    const tItemStart = performance.now();
    const startTime = Date.now();
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    console.log(`[TRACE-ETAPA-7] [processQueueItem] [INÍCIO] documentId: ${item.documentId} | Tentativa: ${item.attempts || 0} | Status anterior: ${item.status || item.syncStatus}`);

    let authenticatedUser: User | null = null;
    try {
      authenticatedUser = await ensureFirebaseAuth();
    } catch (authErr) {
      console.log(`[TRACE-ETAPA-7] [processQueueItem] [ADIADO] Auth ainda não restaurada para ${item.documentId}`);
      await documentSyncQueueManager.updateSyncItemState(item.documentId, {
        status: 'waiting_auth',
        syncStatus: 'waiting_auth',
        currentStage: 'Aguardando Autenticação',
        error: 'Aguardando autenticação no Firebase (Sessão não iniciada)'
      });
      return;
    }

    if (!authenticatedUser) {
      console.log(`[TRACE-ETAPA-7] [processQueueItem] [ADIADO] Nenhum usuário autenticado para ${item.documentId}`);
      await documentSyncQueueManager.updateSyncItemState(item.documentId, {
        status: 'auth_required',
        syncStatus: 'auth_required',
        currentStage: 'Autenticação Necessária',
        error: 'Autenticação do Firebase necessária'
      });
      return;
    }

    // Concurrency Lock Protection (Garantia de Ordem)
    if (this.activeDocumentLocks.has(item.documentId)) {
      console.log(`[TRACE-ETAPA-7] [processQueueItem] [BLOQUEADO] Documento ${item.documentId} já possui lock ativo.`);
      return;
    }

    this.activeDocumentLocks.add(item.documentId);

    try {
      if (!isOnline) {
        console.log(`[TRACE-ETAPA-7] [processQueueItem] [OFFLINE] Dispositivo sem internet. documentId: ${item.documentId}`);
        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'offline',
          syncStatus: 'offline',
          error: 'Sem conexão com a internet.',
          lastError: 'Sem conexão com a internet.',
          currentStage: 'Falha / Erro'
        });
        syncEventBus.emit('SyncOffline', { item });
        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          'SYNC_ABORTED',
          '[OFFLINE] Sincronização interrompida: Dispositivo sem conexão de internet.'
        );
        return;
      }

      // Check if item has exceeded max retry limit
      if (item.attempts >= MAX_RETRY_ATTEMPTS) {
        console.log(`[TRACE-ETAPA-7] [processQueueItem] [MAX_RETRY] Limite ${MAX_RETRY_ATTEMPTS} excedido para ${item.documentId}`);
        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'failed',
          syncStatus: 'failed',
          error: `Limite máximo de ${MAX_RETRY_ATTEMPTS} retentativas excedido.`,
          currentStage: 'Falha / Erro'
        });
        return;
      }

      // Seed documents are local contingencies; mark as synced without remote Firestore write
      if (item.documentId.startsWith('gdoc_seed_')) {
        console.log(`[SYNC] Documento seed ${item.documentId} tratado como contingência local.`);
        item.status = 'synced';
        item.syncStatus = 'synced';
        item.progressPercent = 100;
        item.currentStage = 'Concluído';
        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'synced',
          syncStatus: 'synced',
          progressPercent: 100,
          currentStage: 'Concluído'
        });
        return;
      }

      // ==========================================
      // DUPLICITY CHECK (Evitar Duplicidade) - ETAPA 9: Firestore getDoc
      // ==========================================
      const tGetDocStart = performance.now();
      console.log(`[TRACE-ETAPA-9] [FIRESTORE-GETDOC-CHECK] [INÍCIO] documentId: ${item.documentId} | Collection: ${item.type === 'global' ? COLLECTION_GLOBAL_DOCS : 'tenants/' + item.tenantId}`);
      try {
        const docRef = item.type === 'global' ? doc(db, COLLECTION_GLOBAL_DOCS, item.documentId) : getTenantDocRef(item.tenantId, item.documentId);
        const docSnap = await getDoc(docRef);
        const tGetDocDuration = Math.round(performance.now() - tGetDocStart);
        console.log(`[TRACE-ETAPA-9] [FIRESTORE-GETDOC-CHECK] [FIM] documentId: ${item.documentId} | Existe: ${docSnap.exists()} | Tempo: ${tGetDocDuration}ms`);

        if (docSnap.exists()) {
          console.log(`[SYNC] [BACKGROUND] [DUPLICATE_CHECK] Documento ${item.documentId} já existe no Firestore. Concluindo sem re-upload.`);
          await documentSyncMonitor.addLog(
            item.documentId,
            item.tenantId,
            'FIRESTORE_OK',
            `[SYNC] [DUPLICATE_CHECK] Documento ${item.documentId} já confirmado no Firestore. Sincronização finalizada sem duplicar dados.`
          );
          
          item.storageUploaded = true;
          item.firestoreUploaded = true;
          item.firestoreSaved = true;
          item.status = 'synced';
          item.syncStatus = 'synced';
          item.progressPercent = 100;
          item.currentStage = 'Concluído';

          const cleanDocData = { ...item.docData, ...docSnap.data(), syncStatus: 'synced' };
          
          console.log(`[TRACE-ETAPA-11] [saveGlobalDocumentCache] [INÍCIO] documentId: ${item.documentId}`);
          const tCacheStart = performance.now();
          await saveGlobalDocumentToIDB(cleanDocData);
          console.log(`[TRACE-ETAPA-11] [saveGlobalDocumentCache] [FIM] documentId: ${item.documentId} | Tempo: ${Math.round(performance.now() - tCacheStart)}ms`);

          await documentSyncQueueManager.updateItem(item.documentId, {
            status: 'synced',
            syncStatus: 'synced',
            storageUploaded: true,
            firestoreUploaded: true,
            firestoreSaved: true,
            progressPercent: 100,
            currentStage: 'Concluído',
            error: null,
            lastError: null,
            docData: cleanDocData
          });

          console.log(`[TRACE-ETAPA-12] [BROADCAST] [DocumentSynced / SyncCompleted] documentId: ${item.documentId}`);
          syncEventBus.emit('DocumentSynced', { item });
          syncEventBus.emit('SyncCompleted', { item });

          setTimeout(() => {
            console.log(`[TRACE-ETAPA-13] [removeQueue] [INÍCIO] Agendado remoção da fila para ${item.documentId}`);
            documentSyncQueueManager.removeItem(item.documentId);
          }, 3000);
          return;
        }
      } catch (dupErr: any) {
        const tGetDocDuration = Math.round(performance.now() - tGetDocStart);
        console.warn(`[TRACE-EXCECAO] [FIRESTORE-GETDOC-CHECK] Aviso ao verificar Firestore para ${item.documentId} após ${tGetDocDuration}ms:`, dupErr);
      }

      // ==========================================
      // ETAPA 8: STORAGE UPLOAD
      // ==========================================
      if (!item.storageUploaded) {
        const tStorageStart = performance.now();
        console.log(`[TRACE-ETAPA-8] [STORAGE-UPLOAD] [INÍCIO] documentId: ${item.documentId} | Arquivo: ${item.fileName}`);

        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'uploading',
          syncStatus: 'uploading',
          currentStage: 'Enviando Storage...',
          progressPercent: 20,
          lastAttempt: new Date().toISOString()
        });

        syncEventBus.emit('DocumentUploading', { item, step: 'storage' });
        syncEventBus.emit('SyncProgress', { item, progressPercent: 20, stage: 'Enviando Storage...' });
        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          'UPLOAD_STARTED',
          `[SYNC] [STORAGE] Iniciando upload de binário para o Firebase Storage.`
        );

        try {
          console.log(`[TRACE-ETAPA-4] [getStoredDocumentFile] [INÍCIO] Lendo binário do IDB para ${item.documentId}`);
          let binary = await getStoredDocumentFile(item.documentId);
          
          // Recovery attempt: check inline base64/dataUrl/fileUrl on docData if IDB binary is missing
          if (!binary && item.docData) {
            const inlineUrl = item.docData.fileDataUrl || item.docData.fileUrl || item.docData.pdfUrl || item.docData.dataUrl;
            if (inlineUrl && typeof inlineUrl === 'string' && (inlineUrl.startsWith('data:') || inlineUrl.startsWith('blob:'))) {
              try {
                const response = await fetch(inlineUrl);
                const blob = await response.blob();
                if (blob && blob.size > 0) {
                  binary = blob;
                  await saveStoredDocumentFile(item.documentId, blob);
                  console.log(`[DocumentSyncEngine] Binário recuperado de inlineDataUrl para ${item.documentId} (${blob.size} bytes)`);
                }
              } catch (e) {
                console.warn(`[DocumentSyncEngine] Falha ao converter inlineUrl em Blob para ${item.documentId}:`, e);
              }
            }
          }

          if (binary) {
            let fileToUpload: Blob;
            if (typeof binary === 'string') {
              const response = await fetch(binary);
              fileToUpload = await response.blob();
            } else {
              fileToUpload = binary;
            }

            const category = item.docData.categoria || item.docData.category || 'geral';
            const fileName = item.fileName || item.docData.nomeArquivoOriginal || 'documento.pdf';
            const version = item.versao || '1.0';

            const onProgressCallback = (p: any) => {
              const mappedPercent = Math.min(60, Math.round(10 + (p.progressPercent * 0.5)));
              const timeSec = (performance.now() - tStorageStart) / 1000;
              const isSlow = timeSec > 30;
              const stage = isSlow
                ? `Enviando Storage (${p.progressPercent}%) — Conexão lenta — mantendo o envio`
                : `Enviando Storage (${p.progressPercent}%)`;

              item.progressPercent = mappedPercent;
              item.currentStage = stage;

              documentSyncQueueManager.updateSyncItemState(item.documentId, {
                status: 'uploading',
                syncStatus: 'uploading',
                progressPercent: mappedPercent,
                currentStage: stage
              });

              syncEventBus.emit('SyncProgress', {
                item,
                progressPercent: mappedPercent,
                stage,
                bytesTransferred: p.bytesTransferred,
                totalBytes: p.totalBytes
              });
            };

            const uploadRes = await uploadGlobalDocumentBinary(
              fileToUpload,
              item.documentId,
              version,
              category,
              fileName,
              item.tenantId || 'global',
              onProgressCallback,
              (item.attempts || 0) + 1
            );

            const tStorageDuration = Math.round(performance.now() - tStorageStart);
            console.log(`[TRACE-ETAPA-8] [STORAGE-UPLOAD] [FIM] documentId: ${item.documentId} | Tempo: ${tStorageDuration}ms | storagePath: ${uploadRes.storagePath} | downloadURL: ${uploadRes.urlStorage}`);

            item.storageUploaded = true;
            item.urlStorage = uploadRes.urlStorage;
            item.storagePath = uploadRes.storagePath;
            item.docData.urlStorage = uploadRes.urlStorage;
            item.docData.storagePath = uploadRes.storagePath;
            item.docData.hash = uploadRes.hash;

            await documentSyncQueueManager.updateSyncItemState(item.documentId, {
              storageUploaded: true,
              urlStorage: uploadRes.urlStorage,
              storagePath: uploadRes.storagePath,
              progressPercent: 60,
              currentStage: 'Storage Concluído',
              docData: item.docData
            });

            await documentSyncMonitor.addLog(
              item.documentId,
              item.tenantId,
              'UPLOAD_STORAGE_OK',
              `[SYNC] [STORAGE_OK] Binário enviado ao Storage com sucesso: ${uploadRes.storagePath}`
            );
          } else {
            const existingRemoteUrl = item.docData?.urlStorage || item.docData?.url || item.urlStorage;
            if (existingRemoteUrl && typeof existingRemoteUrl === 'string' && (existingRemoteUrl.startsWith('http') || existingRemoteUrl.startsWith('gs://'))) {
              item.storageUploaded = true;
              await documentSyncQueueManager.updateSyncItemState(item.documentId, {
                storageUploaded: true,
                progressPercent: 60
              });
            } else {
              throw new Error(`Arquivo binário ausente no IndexedDB para ${item.documentId} e sem URL remota prévia.`);
            }
          }
        } catch (err: any) {
          const tStorageDuration = Math.round(performance.now() - tStorageStart);
          const errorMsg = err?.message || 'Falha no upload para o Firebase Storage';
          console.error(`[TRACE-EXCECAO] [TRACE-ETAPA-8] [STORAGE-UPLOAD-ERRO] documentId: ${item.documentId} | Tempo: ${tStorageDuration}ms | Erro: ${errorMsg}`);

          const nextAttempt = (item.attempts || 0) + 1;

          if (nextAttempt > MAX_RETRY_ATTEMPTS) {
            console.error(`[RETRY] [FAILED] Documento ${item.documentId} atingiu o limite máximo de ${MAX_RETRY_ATTEMPTS} tentativas.`);
            await documentSyncQueueManager.updateSyncItemState(item.documentId, {
              status: 'failed',
              syncStatus: 'failed',
              attempts: nextAttempt,
              retryCount: nextAttempt,
              error: `Limite máximo de ${MAX_RETRY_ATTEMPTS} tentativas excedido: ${errorMsg}`,
              lastError: errorMsg,
              retryReason: errorMsg,
              lastRetryAt: new Date().toISOString(),
              currentStage: 'Falha / Erro'
            });

            await documentSyncMonitor.addLog(
              item.documentId,
              item.tenantId,
              'RETRY_FAILED',
              `[RETRY] [FAILED] Excedido limite máximo de ${MAX_RETRY_ATTEMPTS} retentativas para ${item.documentId}: ${errorMsg}`
            );

            syncEventBus.emit('DocumentFailed', { item, error: errorMsg });
            syncEventBus.emit('SyncFailed', { item, error: errorMsg });
            return;
          }

          const delayMs = getBackoffDelay(nextAttempt);
          const nextAttemptTime = Date.now() + delayMs;

          console.warn(`[RETRY] [SCHEDULE] Tentativa ${nextAttempt}/${MAX_RETRY_ATTEMPTS} para ${item.documentId} agendada em ${Math.round(delayMs / 1000)}s devido a: ${errorMsg}`);

          await documentSyncQueueManager.updateSyncItemState(item.documentId, {
            status: 'pending_retry',
            syncStatus: 'retrying',
            attempts: nextAttempt,
            retryCount: nextAttempt,
            error: errorMsg,
            lastError: errorMsg,
            retryReason: errorMsg,
            lastRetryAt: new Date().toISOString(),
            currentStage: `Aguardando nova tentativa (${Math.round(delayMs / 1000)}s)`,
            nextAttemptTime,
            storageUploaded: false,
            firestoreSaved: false
          });

          await documentSyncMonitor.addLog(
            item.documentId,
            item.tenantId,
            'SYNC_RETRY',
            `[RETRY] [SCHEDULE] Tentativa ${nextAttempt}/${MAX_RETRY_ATTEMPTS} agendada em ${Math.round(delayMs / 1000)}s para ${item.documentId}: ${errorMsg}`
          );

          syncEventBus.emit('DocumentFailed', { item, error: errorMsg });
          syncEventBus.emit('SyncFailed', { item, error: errorMsg });
          syncEventBus.emit('SyncRetry', { item, attempt: nextAttempt, delayMs });
          return;
        }
      }

      // ==========================================
      // ETAPA 9: FIRESTORE PERSISTENCE
      // ==========================================
      if (!item.firestoreUploaded || !item.firestoreSaved) {
        const tFirestoreStart = performance.now();
        console.log(`[TRACE-ETAPA-9] [FIRESTORE-SETDOC] [INÍCIO] documentId: ${item.documentId} | Collection: ${item.type === 'global' ? COLLECTION_GLOBAL_DOCS : 'tenants/' + item.tenantId}`);

        await documentSyncQueueManager.updateSyncItemState(item.documentId, {
          status: 'uploading',
          syncStatus: 'uploading',
          currentStage: 'Gravando Firestore...',
          progressPercent: 75,
          lastAttempt: new Date().toISOString()
        });

        syncEventBus.emit('DocumentUploading', { item, step: 'firestore' });
        syncEventBus.emit('SyncProgress', { item, progressPercent: 75, stage: 'Gravando Firestore...' });
        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          'FIRESTORE_STARTED',
          `[SYNC] [FIRESTORE] Iniciando persistência dos metadados no Firestore.`
        );

        try {
          const cleanDocData = { ...item.docData };
          delete cleanDocData.fileDataUrl;
          cleanDocData.syncStatus = 'synced';

          if (item.type === 'global') {
            const docRef = doc(db, COLLECTION_GLOBAL_DOCS, item.documentId);
            await setDoc(docRef, cleanDocData);
            const verifySnap = await getDoc(docRef);
            if (!verifySnap.exists() || verifySnap.data()?.urlStorage !== item.urlStorage) {
              throw new Error('Falha de verificação no Firestore: Documento não encontrado ou urlStorage divergente.');
            }
          } else {
            const docRef = getTenantDocRef(item.tenantId, item.documentId);
            await setDoc(docRef, cleanDocData);
            const verifySnap = await getDoc(docRef);
            if (!verifySnap.exists() || verifySnap.data()?.urlStorage !== item.urlStorage) {
              throw new Error('Falha de verificação no Firestore Tenant: Documento não encontrado ou urlStorage divergente.');
            }
          }

          console.log('[SYNC-FIRESTORE-CONFIRMED]', {
            documentId: item.documentId,
            collection: item.type === 'global' ? COLLECTION_GLOBAL_DOCS : `tenants/${item.tenantId}`,
            urlStorage: item.urlStorage,
            timestamp: new Date().toISOString()
          });

          const tFirestoreDuration = Math.round(performance.now() - tFirestoreStart);
          console.log(`[TRACE-ETAPA-9] [FIRESTORE-SETDOC] [FIM] documentId: ${item.documentId} | Tempo: ${tFirestoreDuration}ms | Resultado: Gravado e verificado com sucesso`);

          await documentSyncMonitor.addLog(
            item.documentId,
            item.tenantId,
            'FIRESTORE_OK',
            `[SYNC] [FIRESTORE_OK] Metadados confirmados com sucesso no Firestore.`
          );

          item.firestoreUploaded = true;
          item.firestoreSaved = true;

          await documentSyncQueueManager.updateItem(item.documentId, {
            firestoreUploaded: true,
            firestoreSaved: true,
            progressPercent: 80,
            docData: cleanDocData
          });
        } catch (err: any) {
          const tFirestoreDuration = Math.round(performance.now() - tFirestoreStart);
          const errorMsg = err?.message || 'Falha ao gravar no Firestore';
          console.error(`[TRACE-EXCECAO] [TRACE-ETAPA-9] [FIRESTORE-SETDOC-ERRO] documentId: ${item.documentId} | Tempo: ${tFirestoreDuration}ms | Erro: ${errorMsg}`);

          const nextAttempt = (item.attempts || 0) + 1;

          if (nextAttempt > MAX_RETRY_ATTEMPTS) {
            console.error(`[RETRY] [FAILED] Documento ${item.documentId} atingiu limite máximo de ${MAX_RETRY_ATTEMPTS} tentativas ao gravar no Firestore.`);
            await documentSyncQueueManager.updateItem(item.documentId, {
              status: 'failed',
              syncStatus: 'failed',
              attempts: nextAttempt,
              retryCount: nextAttempt,
              error: `Limite máximo de ${MAX_RETRY_ATTEMPTS} tentativas excedido: ${errorMsg}`,
              lastError: errorMsg,
              retryReason: errorMsg,
              lastRetryAt: new Date().toISOString(),
              currentStage: 'Falha / Erro'
            });

            await documentSyncMonitor.addLog(
              item.documentId,
              item.tenantId,
              'RETRY_FAILED',
              `[RETRY] [FAILED] Excedido limite máximo de ${MAX_RETRY_ATTEMPTS} retentativas para ${item.documentId}: ${errorMsg}`
            );

            syncEventBus.emit('DocumentFailed', { item, error: errorMsg });
            syncEventBus.emit('SyncFailed', { item, error: errorMsg });
            return;
          }

          const delayMs = getBackoffDelay(nextAttempt);
          const nextAttemptTime = Date.now() + delayMs;

          console.warn(`[RETRY] [SCHEDULE] Tentativa ${nextAttempt}/${MAX_RETRY_ATTEMPTS} no Firestore para ${item.documentId} agendada em ${Math.round(delayMs / 1000)}s.`);

          await documentSyncQueueManager.updateItem(item.documentId, {
            status: 'retrying',
            syncStatus: 'retrying',
            attempts: nextAttempt,
            retryCount: nextAttempt,
            error: errorMsg,
            lastError: errorMsg,
            retryReason: errorMsg,
            lastRetryAt: new Date().toISOString(),
            currentStage: 'Reagendando...',
            nextAttemptTime
          });

          await documentSyncMonitor.addLog(
            item.documentId,
            item.tenantId,
            'SYNC_RETRY',
            `[RETRY] [SCHEDULE] Tentativa ${nextAttempt}/${MAX_RETRY_ATTEMPTS} agendada em ${Math.round(delayMs / 1000)}s para ${item.documentId}: ${errorMsg}`
          );

          syncEventBus.emit('DocumentFailed', { item, error: errorMsg });
          syncEventBus.emit('SyncFailed', { item, error: errorMsg });
          syncEventBus.emit('SyncRetry', { item, attempt: nextAttempt, delayMs });
          return;
        }
      }

      // ==========================================
      // ETAPA 10: PIPELINE PROCESSING (IA & Indexação)
      // ==========================================
      if (!item.pipelineFinished) {
        const tPipelineStart = performance.now();
        console.log(`[TRACE-ETAPA-10] [PIPELINE-IA] [INÍCIO] documentId: ${item.documentId}`);

        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'processing',
          syncStatus: 'processing',
          currentStage: 'Processando IA...',
          progressPercent: 90
        });

        syncEventBus.emit('DocumentUploading', { item, step: 'pipeline' });
        syncEventBus.emit('SyncProgress', { item, progressPercent: 90, stage: 'Processando IA...' });
        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          'PIPELINE_STARTED',
          `[SYNC] [IA] Acionando pipeline de inteligência e indexação no documento.`
        );

        try {
          if (item.type === 'global' && item.docData) {
            const userRef = item.userRef || { userId: item.userId || 'system', userEmail: 'system@nexustech.app', nome: 'Sistema' };
            enqueueDocumentForPipeline(item.docData, userRef);
          }

          item.pipelineFinished = true;
          const tPipelineDuration = Math.round(performance.now() - tPipelineStart);
          console.log(`[TRACE-ETAPA-10] [PIPELINE-IA] [FIM] documentId: ${item.documentId} | Tempo: ${tPipelineDuration}ms | Resultado: Sucesso`);

          await documentSyncQueueManager.updateItem(item.documentId, {
            pipelineFinished: true,
            progressPercent: 98
          });

          await documentSyncMonitor.addLog(
            item.documentId,
            item.tenantId,
            'PIPELINE_OK',
            `[SYNC] [IA_OK] Pipeline de indexação acionado com sucesso.`
          );
        } catch (err: any) {
          const tPipelineDuration = Math.round(performance.now() - tPipelineStart);
          console.warn(`[TRACE-EXCECAO] [TRACE-ETAPA-10] [PIPELINE-IA-ERRO] Notice para ${item.documentId} após ${tPipelineDuration}ms:`, err);
          item.pipelineFinished = true;
        }
      }

      // ==========================================
      // CONCLUSÃO DEFINITIVA DA SINCRONIZAÇÃO - ETAPA 11, 12, 13
      // ==========================================
      if (item.storageUploaded && (item.firestoreUploaded || item.firestoreSaved)) {
        item.status = 'synced';
        item.syncStatus = 'synced';
        item.progressPercent = 100;
        item.currentStage = 'Concluído';

        const cleanDocData = { ...item.docData, syncStatus: 'synced' };

        console.log(`[TRACE-ETAPA-11] [saveGlobalDocumentCache] [INÍCIO] Salvando cache local final para ${item.documentId}`);
        const tCacheFinalStart = performance.now();
        await saveGlobalDocumentToIDB(cleanDocData);
        console.log(`[TRACE-ETAPA-11] [saveGlobalDocumentCache] [FIM] Tempo: ${Math.round(performance.now() - tCacheFinalStart)}ms`);

        await documentSyncQueueManager.updateItem(item.documentId, {
          status: 'synced',
          syncStatus: 'synced',
          progressPercent: 100,
          currentStage: 'Concluído',
          error: null,
          lastError: null,
          docData: cleanDocData
        });

        const syncDuration = Date.now() - startTime;
        documentSyncMonitor.recordSyncDuration(syncDuration);

        const isRetrySuccess = item.attempts > 1;
        await documentSyncMonitor.addLog(
          item.documentId,
          item.tenantId,
          isRetrySuccess ? 'RETRY_SUCCESS' : 'SYNC_COMPLETED',
          isRetrySuccess
            ? `[RETRY] [SUCCESS] Sincronização concluída com sucesso na tentativa ${item.attempts} em ${syncDuration}ms.`
            : `[SYNC] Sincronização 100% concluída e confirmada pelo Firestore em ${syncDuration}ms.`
        );

        console.log(`[TRACE-ETAPA-12] [BROADCAST] [DocumentSynced / SyncCompleted] documentId: ${item.documentId}`);
        syncEventBus.emit('DocumentSynced', { item });
        syncEventBus.emit('SyncCompleted', { item });

        setTimeout(() => {
          console.log(`[TRACE-ETAPA-13] [removeQueue] [INÍCIO] Removendo item ${item.documentId} da fila central`);
          const tRemStart = performance.now();
          documentSyncQueueManager.removeItem(item.documentId).then(() => {
            console.log(`[TRACE-ETAPA-13] [removeQueue] [FIM] Item ${item.documentId} removido | Tempo: ${Math.round(performance.now() - tRemStart)}ms`);
          });
        }, 3000);
      }
    } finally {
      this.activeDocumentLocks.delete(item.documentId);
      const tItemDuration = Math.round(performance.now() - tItemStart);
      console.log(`[TRACE-ETAPA-7] [processQueueItem] [FIM] documentId: ${item.documentId} | Tempo total: ${tItemDuration}ms`);
    }
  }

  // Auto-healing reconciliation for stuck documents
  public async reconcile(): Promise<ReconciliationReport> {
    console.log('[RECOVERY] Executando detecção de documentos presos e reconciliação auto-healing...');
    const report: ReconciliationReport = {
      orphanInIdb: [],
      incompleteUploads: [],
      storageNoFirestore: [],
      firestoreNoStorage: [],
      unsyncedInLocal: [],
      autoEnqueuedCount: 0,
      timestamp: new Date().toISOString()
    };

    try {
      const idbDocs = await getGlobalDocumentsFromIDB();
      const queue = await documentSyncQueueManager.getAll();

      for (const docObj of idbDocs) {
        if (!docObj || !docObj.id) continue;
        const queueItem = queue.find(q => q.documentId === docObj.id);

        const isSynced = docObj.syncStatus === 'synced' || docObj.syncStatus === 'SYNCED';

        if (!isSynced && !queueItem) {
          report.unsyncedInLocal.push(docObj.id);
          report.autoEnqueuedCount++;
          console.log(`[RECOVERY] Documento preso detectado localmente em IndexedDB: ${docObj.id}. Inserindo na fila automaticamente.`);

          await this.enqueueDocument({
            documentId: docObj.id,
            tenantId: docObj.tenantId || 'global',
            type: docObj.tenantId ? 'tenant' : 'global',
            docData: docObj,
            fileName: docObj.nomeArquivoOriginal || docObj.nome || 'documento.pdf',
            fileSizeMb: docObj.tamanhoMb || 0
          });
        }

        if (queueItem && (!queueItem.storageUploaded || !queueItem.firestoreSaved)) {
          report.incompleteUploads.push(docObj.id);
        }
      }

      console.log('[RECOVERY] Reconciliação concluída:', report);
    } catch (err) {
      console.error('[RECOVERY] Erro durante a reconciliação:', err);
    }

    return report;
  }

  public async forceSyncNow(): Promise<void> {
    if (!auth.currentUser) {
      console.warn('[SYNC] Não é possível sincronizar: usuário não autenticado.');
      return;
    }
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (!isOnline) {
      console.warn('[SYNC] Não é possível sincronizar: dispositivo offline.');
      return;
    }

    console.log('[SYNC] Executando sincronização imediata solicitada pelo usuário...');
    this.activeDocumentLocks.clear();

    const queue = await documentSyncQueueManager.getAll();
    for (const item of queue) {
      if (item.status !== 'synced' && item.status !== 'SYNCED') {
        await documentSyncQueueManager.updateSyncItemState(item.documentId, {
          nextAttemptTime: Date.now(),
          status: item.status === 'failed' ? 'pending_retry' : item.status,
          syncStatus: 'retrying',
          currentStage: 'Aguardando nova tentativa'
        });
      }
    }

    await this.resume();
  }

  public async retrySingleItem(documentId: string): Promise<void> {
    const item = await documentSyncQueueManager.getItem(documentId);
    if (!item) return;

    this.activeDocumentLocks.delete(documentId);
    await documentSyncQueueManager.updateSyncItemState(documentId, {
      status: 'pending_retry',
      syncStatus: 'retrying',
      nextAttemptTime: Date.now(),
      currentStage: 'Aguardando nova tentativa',
      error: null,
      lastError: null
    });

    await this.resume();
  }

  public async getSyncState(documentId: string): Promise<SyncStatus> {
    const item = await documentSyncQueueManager.getItem(documentId);
    if (item) return item.status;

    const idbDocs = await getGlobalDocumentsFromIDB();
    const docObj = idbDocs.find(d => d.id === documentId || d.uuid === documentId);
    if (docObj) {
      return (docObj.syncStatus as SyncStatus) || 'synced';
    }

    return 'synced';
  }
}

export const documentSyncEngine = new DocumentSyncEngine();

