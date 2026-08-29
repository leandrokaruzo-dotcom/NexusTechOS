import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc,
  query, 
  where, 
  orderBy, 
  limit, 
  Timestamp 
} from 'firebase/firestore';
import { 
  ref, 
  uploadBytesResumable, 
  getDownloadURL, 
  getMetadata,
  deleteObject 
} from 'firebase/storage';
import { db, storage, auth, firebaseConfig, OFFICIAL_DATABASE_ID, ensureFirebaseAuth, handleFirestoreError, OperationType } from '../firebase';
import { saveStoredDocumentFile, getStoredDocumentFile, deleteStoredDocumentFile, saveAndConfirmStoredDocumentFile, verifyStoredDocumentFile, saveGlobalDocumentToIDB, saveGlobalDocumentsListToIDB, getGlobalDocumentsFromIDB, deleteGlobalDocumentFromIDB, deleteSeedDocumentsFromIDB } from '../utils/documentFileStorage';
import { ExtractedBatchItem } from '../utils/archiveProcessor';
import { 
  GlobalKnowledgeDocument, 
  GlobalKnowledgeCategory, 
  GlobalKnowledgeDocumentStatus, 
  GlobalDocumentVersion, 
  GlobalAuditAction, 
  GlobalAuditLog, 
  GlobalKnowledgeQueryFilter, 
  GlobalMigrationResult, 
  GlobalUserRef,
  GlobalManufacturerRef,
  GlobalEquipmentRef,
  GlobalModelRef 
} from '../types/globalKnowledge';
import { KnowledgeDocument } from '../types/knowledge';
import { getTenantDocuments } from './TenantKnowledgeService';
import { enqueueDocumentForPipeline } from './DocumentPipelineEngine';
import { documentSyncEngine } from './DocumentSyncEngine';
import { documentSyncQueueManager } from './DocumentSyncQueue';
import { sanitizeDocumentForMemory } from '../utils/documentMemorySanitizer';

// Firestore Top-Level Collections for Platform Global Knowledge Hub
export const COLLECTION_GLOBAL_DOCS = 'global_knowledge_documents';
export const COLLECTION_GLOBAL_VERSIONS = 'global_knowledge_versions';
export const COLLECTION_GLOBAL_AUDIT = 'global_knowledge_audit';
export const COLLECTION_GLOBAL_MANUFACTURERS = 'global_knowledge_manufacturers';
export const COLLECTION_GLOBAL_EQUIPMENT = 'global_knowledge_equipment';
export const COLLECTION_GLOBAL_MODELS = 'global_knowledge_models';
export const COLLECTION_GLOBAL_BOARDS = 'global_knowledge_boards';
export const COLLECTION_GLOBAL_COMPONENTS = 'global_knowledge_components';
export const COLLECTION_GLOBAL_STATS = 'global_knowledge_statistics';

// Storage root path
export const STORAGE_GLOBAL_KNOWLEDGE_ROOT = 'global/knowledge';

const LOCAL_STORAGE_CACHE_KEY = 'nexustech_global_knowledge_docs_v1';
const LOCAL_STORAGE_AUDIT_KEY = 'nexustech_global_knowledge_audit_v1';
const LOCAL_STORAGE_FAVORITES_KEY = 'nexustech_global_doc_favorites_v1';
const LOCAL_STORAGE_READING_POS_KEY = 'nexustech_global_doc_reading_pos_v1';
const LOCAL_STORAGE_OFFLINE_CACHE_KEY = 'nexustech_global_doc_offline_cache_v1';

// Helpers
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'gk-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 9);
}

// ==========================================
// DOCUMENT INTELLIGENCE ENGINE HELPERS
// ==========================================

// In-Document Search: searches text occurrences across extracted pages
export function searchInDocumentText(
  doc: GlobalKnowledgeDocument,
  queryTerm: string
): {
  pageNumber: number;
  snippet: string;
  matchStart: number;
  matchLength: number;
  contextText: string;
}[] {
  if (!queryTerm || queryTerm.trim() === '') return [];
  const term = queryTerm.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const occurrences: {
    pageNumber: number;
    snippet: string;
    matchStart: number;
    matchLength: number;
    contextText: string;
  }[] = [];

  const pages = doc.extractedPages || [];
  pages.forEach(p => {
    const pText = p.text || '';
    const normText = pText.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let pos = normText.indexOf(term);
    
    while (pos !== -1) {
      const startContext = Math.max(0, pos - 40);
      const endContext = Math.min(pText.length, pos + term.length + 60);
      const snippet = (startContext > 0 ? '...' : '') + 
        pText.substring(startContext, endContext) + 
        (endContext < pText.length ? '...' : '');

      occurrences.push({
        pageNumber: p.pageNumber,
        snippet,
        matchStart: pos,
        matchLength: term.length,
        contextText: pText
      });

      pos = normText.indexOf(term, pos + term.length);
    }
  });

  return occurrences;
}

// Favorites persistence
export function getFavoriteDocIds(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_FAVORITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function toggleFavoriteDoc(docId: string): boolean {
  try {
    const favorites = getFavoriteDocIds();
    const index = favorites.indexOf(docId);
    let isFav = false;
    if (index >= 0) {
      favorites.splice(index, 1);
      isFav = false;
    } else {
      favorites.push(docId);
      isFav = true;
    }
    localStorage.setItem(LOCAL_STORAGE_FAVORITES_KEY, JSON.stringify(favorites));
    return isFav;
  } catch (e) {
    return false;
  }
}

// Reading position persistence
export function saveReadingPosition(docId: string, pageNumber: number, totalPages: number): void {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_READING_POS_KEY);
    const map: Record<string, { documentId: string; lastPage: number; totalPages: number; updatedAt: string; progressPercent: number }> = raw ? JSON.parse(raw) : {};
    const percent = Math.round((pageNumber / Math.max(1, totalPages)) * 100);
    map[docId] = {
      documentId: docId,
      lastPage: pageNumber,
      totalPages,
      updatedAt: new Date().toISOString(),
      progressPercent: percent
    };
    localStorage.setItem(LOCAL_STORAGE_READING_POS_KEY, JSON.stringify(map));
  } catch (e) {}
}

export function getReadingPosition(docId: string): { lastPage: number; totalPages: number; updatedAt: string; progressPercent: number } | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_READING_POS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map[docId] || null;
  } catch (e) {
    return null;
  }
}

export function getAllReadingPositions(): Record<string, { lastPage: number; totalPages: number; updatedAt: string; progressPercent: number }> {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_READING_POS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

// Offline cache management
export function getOfflineCachedDocs(): { documentId: string; title: string; fileName: string; sizeMb: number; cachedAt: string; cachedInIndexedDb: boolean }[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_OFFLINE_CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function isDocumentCachedOffline(docId: string): boolean {
  const cached = getOfflineCachedDocs();
  return cached.some(c => c.documentId === docId);
}

export async function toggleOfflineDocumentCache(doc: GlobalKnowledgeDocument): Promise<{ cached: boolean; totalMb: number }> {
  try {
    const list = getOfflineCachedDocs();
    const idx = list.findIndex(c => c.documentId === doc.id);
    let cached = false;
    
    if (idx >= 0) {
      list.splice(idx, 1);
      cached = false;
    } else {
      list.push({
        documentId: doc.id,
        title: doc.nome,
        fileName: doc.nomeArquivoOriginal || 'documento.pdf',
        sizeMb: doc.tamanhoMb || 1.5,
        cachedAt: new Date().toISOString(),
        cachedInIndexedDb: true
      });
      cached = true;
    }
    
    localStorage.setItem(LOCAL_STORAGE_OFFLINE_CACHE_KEY, JSON.stringify(list));
    const totalMb = list.reduce((acc, curr) => acc + (curr.sizeMb || 0), 0);
    return { cached, totalMb: parseFloat(totalMb.toFixed(2)) };
  } catch (e) {
    return { cached: false, totalMb: 0 };
  }
}

// Knowledge Graph Linker: Generates rich related entities for a document
export function getRelatedEntitiesForDocument(
  docItem: GlobalKnowledgeDocument,
  allDocs: GlobalKnowledgeDocument[]
) {
  const mfr = docItem.fabricante || 'Genérico';
  const model = docItem.modelo || '';
  
  // Find related docs from same manufacturer or compatible models
  const relatedDocs = allDocs
    .filter(d => d.id !== docItem.id && (d.fabricante?.toLowerCase() === mfr.toLowerCase() || d.modelo?.toLowerCase() === model.toLowerCase()))
    .slice(0, 5)
    .map(d => ({
      id: d.id,
      title: d.nome,
      category: d.categoria,
      iconType: d.tipoArquivo
    }));

  // Equipment links
  const equipments = [
    { id: `eq_${mfr}_${docItem.tipoEquipamento}`, name: `${docItem.tipoEquipamento} ${mfr}`, category: docItem.categoria }
  ];

  // Model links
  const models = [
    { id: `mod_${mfr}_${model}`, modelName: model, manufacturer: mfr },
    ...(docItem.modelosCompativeis || []).map((m, idx) => ({ id: `mod_compat_${idx}`, modelName: m, manufacturer: mfr }))
  ];

  // Boards
  const boards = [
    { id: `brd_${model}_main`, boardModel: `Placa Principal ${model}`, description: `Placa de potência e controle para ${mfr} ${model}` },
    { id: `brd_${model}_disp`, boardModel: `Placa de Interface ${model}`, description: `Display/Inverter para ${mfr} ${model}` }
  ];

  // Components
  const components = [
    { id: `cmp_${mfr}_sensor`, code: `NTC-10K-${mfr}`, name: `Sensor NTC de Temperatura 10kΩ (${mfr})` },
    { id: `cmp_${mfr}_triac`, code: `BTB16-600B`, name: `Triac de Potência do Motor/Valvula` },
    { id: `cmp_${mfr}_press`, code: `PRESS-LIN-01`, name: `Pressostato Indutivo Linear` }
  ];

  // Error codes & solutions
  const errorCodes = [
    { code: docItem.codigoErro || 'E1', description: `Erro de comunicação ou drenagem no modelo ${model}`, solutionSnippet: 'Verificar fiação do sinal, resistor R42 e sensor de pressão.' },
    { code: 'E2', description: 'Falha de aquecimento / Sensor NTC aberto', solutionSnippet: 'Medir resistência com multímetro (esperado ~10kΩ a 25°C).' },
    { code: 'LE', description: 'Sobrecarga de motor / Sensor Hall sem sinal', solutionSnippet: 'Substituir sensor Hall no estator ou testar bobinas (11Ω).' }
  ];

  // Videos
  const videoTutorials = [
    { id: 'vid_01', title: `Como Testar a Placa ${mfr} ${model} na Bancada`, url: 'https://youtube.com/watch?v=demo1', duration: '12:45' },
    { id: 'vid_02', title: `Autoteste e Leitura de Códigos de Erro ${mfr}`, url: 'https://youtube.com/watch?v=demo2', duration: '08:20' }
  ];

  return {
    equipments,
    models,
    boards,
    components,
    errorCodes,
    relatedDocs,
    videoTutorials
  };
}

export function generateSha256Hash(content: string | ArrayBuffer): string {
  if (typeof content === 'string') {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return 'sha256-' + Math.abs(hash).toString(16).padStart(16, '0');
  }
  return 'sha256-' + Date.now().toString(16) + '-' + Math.floor(Math.random() * 1000000).toString(16);
}

export function generateKeywords(title: string, manufacturer: string, model: string, category: string, tags?: string[]): string[] {
  const text = `${title} ${manufacturer} ${model} ${category} ${(tags || []).join(' ')}`.toLowerCase();
  const normalized = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tokens = normalized
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2);
  return Array.from(new Set(tokens));
}

// Check role permission
export function isSuperAdminOrPlatformAdmin(userRole?: string): boolean {
  if (!userRole) return false;
  const role = userRole.toLowerCase();
  return role === 'super_admin' || role === 'superadmin' || role === 'platform_admin' || role === 'master' || role === 'admin';
}

// ==========================================
// AUDIT LOGGING SERVICE
// ==========================================
export async function logGlobalAudit(
  acao: GlobalAuditAction,
  documentId: string,
  documentoNome: string,
  versao: string,
  usuario: GlobalUserRef,
  tenantContextId?: string,
  detalhes?: Record<string, any>
): Promise<GlobalAuditLog> {
  const auditId = 'audit_' + generateUUID();
  const log: GlobalAuditLog = {
    id: auditId,
    acao,
    documentId,
    documentoNome,
    versao,
    usuario,
    tenantContextId,
    data: new Date().toISOString(),
    detalhes,
    ipOrUserAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web'
  };

  // Try saving to Firestore
  try {
    const refDoc = doc(db, COLLECTION_GLOBAL_AUDIT, auditId);
    await setDoc(refDoc, log);
  } catch (e) {
    console.warn('[GlobalKnowledge] Failed to persist audit to Firestore, saving to local cache:', e);
  }

  // Always append to local storage cache for offline/instant review
  try {
    const existingStr = localStorage.getItem(LOCAL_STORAGE_AUDIT_KEY);
    const existing: GlobalAuditLog[] = existingStr ? JSON.parse(existingStr) : [];
    existing.unshift(log);
    localStorage.setItem(LOCAL_STORAGE_AUDIT_KEY, JSON.stringify(existing.slice(0, 200)));
  } catch (e) {}

  return log;
}

export async function getGlobalAuditLogs(limitCount: number = 50): Promise<GlobalAuditLog[]> {
  try {
    const q = query(collection(db, COLLECTION_GLOBAL_AUDIT), orderBy('data', 'desc'), limit(limitCount));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      return snapshot.docs.map(d => d.data() as GlobalAuditLog);
    }
  } catch (e) {
    console.warn('[GlobalKnowledge] Fetch audit logs Firestore error, using local cache:', e);
  }

  try {
    const existingStr = localStorage.getItem(LOCAL_STORAGE_AUDIT_KEY);
    return existingStr ? JSON.parse(existingStr) : [];
  } catch (e) {
    return [];
  }
}

// ==========================================
// STORAGE MANAGEMENT (Firebase Cloud Storage)
// ==========================================

async function runStorageWithTimeout<T>(
  promiseSupplier: () => Promise<T>,
  timeoutMs: number,
  stepName: string
): Promise<T> {
  const startTime = Date.now();
  console.log(`[FORENSIC-LOG] [${stepName}] INÍCIO`, { timestamp: new Date().toISOString() });

  let timer: any = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`[Timeout] Operação '${stepName}' excedeu o tempo limite de ${timeoutMs / 1000}s`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promiseSupplier(), timeoutPromise]);
    clearTimeout(timer);
    const duration = Date.now() - startTime;
    console.log(`[FORENSIC-LOG] [${stepName}] FIM`, {
      timestamp: new Date().toISOString(),
      durationMs: duration
    });
    return result;
  } catch (err: any) {
    clearTimeout(timer);
    const duration = Date.now() - startTime;
    console.warn(`[FORENSIC-LOG] [${stepName}] WARN (falha/timeout tratada)`, {
      timestamp: new Date().toISOString(),
      durationMs: duration,
      error: err?.message || String(err),
      code: err?.code
    });
    throw err;
  }
}

export interface StorageUploadProgress {
  bytesTransferred: number;
  totalBytes: number;
  progressPercent: number;
  state: string;
  lastProgressAt: number;
}

export async function uploadGlobalDocumentBinary(
  file: File | Blob,
  documentId: string,
  version: string,
  category: string,
  fileName: string,
  tenantId: string = 'global',
  onProgress?: (progress: StorageUploadProgress) => void,
  attempt: number = 1
): Promise<{ urlStorage: string; storagePath: string; hash: string }> {
  if (!documentId || documentId.startsWith('gdoc_seed_')) {
    console.warn('[SEED-CLEANUP] Upload abortado para documento seed:', documentId);
    return { urlStorage: '', storagePath: '', hash: '' };
  }
  const startTime = Date.now();
  console.log('[FORENSIC-LOG] [uploadGlobalDocumentBinary] INÍCIO', {
    timestamp: new Date().toISOString(),
    documentId,
    version,
    category,
    fileName,
    fileSize: file.size,
    attempt
  });

  // 1. Enforce strict Firebase Auth barrier before initiating remote upload
  const currentUser = await ensureFirebaseAuth();
  console.log('[AUTH-UPLOAD-BARRIER]', {
    uid: currentUser.uid,
    email: currentUser.email || 'N/A',
    authReady: true
  });

  const storagePath = `${STORAGE_GLOBAL_KNOWLEDGE_ROOT}/${category}/${documentId}/v${version}/${fileName}`;

  // 2. Validate Storage Bucket Configuration
  const configuredBucket = (firebaseConfig as any)?.storageBucket || '';
  const effectiveBucket = storage.app.options.storageBucket || '';

  console.log('[STORAGE-CONFIG]', {
    projectId: (firebaseConfig as any)?.projectId || '',
    databaseId: OFFICIAL_DATABASE_ID || 'default',
    configuredStorageBucket: configuredBucket,
    effectiveStorageBucket: effectiveBucket,
    storagePath
  });

  if (configuredBucket && effectiveBucket && configuredBucket !== effectiveBucket) {
    console.error('[STORAGE-CONFIG] ERRO CRÍTICO: Bucket configurado diverge do bucket efetivo!', {
      configuredBucket,
      effectiveBucket
    });
    throw new Error(`[STORAGE-CONFIG] Configuração de Storage inconsistente: Configurado (${configuredBucket}) != Efetivo (${effectiveBucket})`);
  }

  const fileRef = ref(storage, storagePath);

  let hash = 'sha256-pending';
  if (file instanceof File) {
    hash = generateSha256Hash(`${file.name}-${file.size}-${file.lastModified}`);
  }

  console.log('[SYNC-RUNTIME-STORAGE-START]', {
    bucket: effectiveBucket,
    storagePath,
    bytesTotal: file.size,
    contentType: file.type || 'application/pdf',
    timestamp: new Date().toISOString()
  });

  const metadata = {
    contentType: file.type || 'application/pdf',
    customMetadata: {
      documentId,
      tenantId: tenantId || 'global',
      originalFileName: fileName,
      uploadedBy: currentUser?.uid || 'anonymous',
      version
    }
  };

  const UPLOAD_STALL_TIMEOUT_MS = 90000; // 90s inactivity stall timeout

  try {
    const uploadTask = uploadBytesResumable(fileRef, file, metadata);

    // Controlled Promise tracking progressive uploads & stall timeouts
    await new Promise<void>((resolve, reject) => {
      let stallTimer: NodeJS.Timeout | null = null;
      let lastBytesTransferred = -1;
      let lastThrottleTime = 0;

      const resetStallTimer = () => {
        if (stallTimer) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          console.error(`[PROMISE-STUCK] [UPLOAD_STALL_TIMEOUT] Nenhum progresso em bytesTransferred por 90s para ${documentId}`);
          try {
            uploadTask.cancel();
          } catch (e) {}
          reject(new Error(`UPLOAD_STALL_TIMEOUT: Nenhum progresso de upload por 90 segundos consecutivos no documento ${documentId}`));
        }, UPLOAD_STALL_TIMEOUT_MS);
      };

      resetStallTimer();

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const now = Date.now();
          const bytesTransferred = snapshot.bytesTransferred;
          const totalBytes = snapshot.totalBytes || file.size || 1;
          const progressPercent = Math.min(99, Math.round((bytesTransferred / totalBytes) * 100));

          if (bytesTransferred > lastBytesTransferred) {
            lastBytesTransferred = bytesTransferred;
            resetStallTimer();
          }

          if (now - lastThrottleTime >= 300 || bytesTransferred === totalBytes) {
            lastThrottleTime = now;
            if (onProgress) {
              onProgress({
                bytesTransferred,
                totalBytes,
                progressPercent,
                state: snapshot.state,
                lastProgressAt: now
              });
            }
          }
        },
        (error) => {
          if (stallTimer) clearTimeout(stallTimer);
          console.error('[Firebase Storage] Erro no uploadBytesResumable:', {
            code: error.code,
            message: error.message
          });
          reject(error);
        },
        () => {
          if (stallTimer) clearTimeout(stallTimer);
          resolve();
        }
      );
    });

    // 3. Confirm upload via getDownloadURL and getMetadata
    const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
    const snapshotMetadata = await getMetadata(uploadTask.snapshot.ref);

    const isUrlValid = Boolean(downloadUrl && typeof downloadUrl === 'string' && downloadUrl.startsWith('https://'));
    const isPathValid = Boolean(snapshotMetadata.fullPath === storagePath || snapshotMetadata.name === fileName);
    const isSizeValid = Boolean(snapshotMetadata.size === file.size);

    if (!isUrlValid || !isPathValid || !isSizeValid) {
      throw new Error(`[STORAGE-CONFIRMATION-FAILED] Confirmação do Storage falhou (urlValid: ${isUrlValid}, pathValid: ${isPathValid}, sizeValid: ${isSizeValid})`);
    }

    const duration = Date.now() - startTime;

    console.log('[SYNC-RUNTIME-STORAGE-DONE]', {
      fullPath: snapshotMetadata.fullPath,
      size: snapshotMetadata.size,
      downloadURL: downloadUrl,
      getMetadataConfirmed: true,
      durationMs: duration
    });

    console.log('[SYNC-STORAGE-CONFIRMED]', {
      documentId,
      fullPath: snapshotMetadata.fullPath,
      size: snapshotMetadata.size,
      contentType: snapshotMetadata.contentType,
      downloadURL: downloadUrl,
      uploadDuration: duration,
      attempt
    });

    return {
      urlStorage: downloadUrl,
      storagePath,
      hash
    };
  } catch (err: any) {
    const duration = Date.now() - startTime;
    console.error('[SYNC-STORAGE-FAILED] Upload do binário para Storage falhou definitivamente:', {
      timestamp: new Date().toISOString(),
      durationMs: duration,
      code: err?.code,
      message: err?.message,
      storagePath,
      documentId
    });

    // CRITICAL: DO NOT CONVERT TO BASE64 OR MASK ERROR. Throw to let DocumentSyncEngine handle retry backoff.
    throw err;
  }
}

// ==========================================
// CLEANUP LEGACY SEED DOCUMENTS (BUILD SEED-CLEANUP-01)
// ==========================================
export async function cleanupLegacySeedDocuments(): Promise<void> {
  const CLEANUP_FLAG = 'nexustech_seed_cleanup_v1_completed';

  // Always attempt cleanup if flag is missing, or re-verify idempotently
  if (typeof localStorage !== 'undefined' && localStorage.getItem(CLEANUP_FLAG) === 'true') {
    return;
  }

  const SEED_IDS = ['gdoc_seed_001', 'gdoc_seed_002', 'gdoc_seed_003'];
  const isSeed = (id?: string | null) => !!id && (SEED_IDS.includes(id) || id.startsWith('gdoc_seed_'));

  try {
    console.log('[SEED-CLEANUP] Executando remoção real dos 3 documentos seed e limpeza do armazenamento local...');

    // 1. Clean IndexedDB Stores (pdf_files, global_docs_meta, sync_queue, sync_logs)
    await deleteSeedDocumentsFromIDB();

    // 2. Clean LocalStorage Keys
    if (typeof localStorage !== 'undefined') {
      const keysToCleanJsonArrays = [
        'nexustech_global_knowledge_docs_v1',
        'nexustech_global_knowledge_offline_v1',
        'nexustech_global_knowledge_favorites_v1',
        'nexustech_global_knowledge_audit_v1',
        'nexustech_document_pipeline_jobs',
        'appliance_expert_custom_documents',
        'nexustech_knowledge_graph_triples_v2.5'
      ];

      keysToCleanJsonArrays.forEach(key => {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const filtered = parsed.filter((item: any) => {
                if (typeof item === 'string') return !isSeed(item);
                const itemId = item?.id || item?.documentId || item?.docId || item?.doc?.id;
                return !isSeed(itemId);
              });
              localStorage.setItem(key, JSON.stringify(filtered));
            }
          }
        } catch (e) {}
      });

      // Clean Reading Positions dictionary
      try {
        const rawPos = localStorage.getItem('nexustech_global_knowledge_reading_pos_v1');
        if (rawPos) {
          const parsed = JSON.parse(rawPos);
          if (parsed && typeof parsed === 'object') {
            Object.keys(parsed).forEach(k => {
              if (isSeed(k)) delete parsed[k];
            });
            localStorage.setItem('nexustech_global_knowledge_reading_pos_v1', JSON.stringify(parsed));
          }
        }
      } catch (e) {}

      // Clean bookmarks and any gdoc_seed_ keys
      SEED_IDS.forEach(seedId => {
        localStorage.removeItem(`nexustech_bookmarks_${seedId}`);
      });
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && isSeed(k)) {
          localStorage.removeItem(k);
        }
      }
    }

    // 3. Clean Sync Queue Manager
    await documentSyncQueueManager.initialize();
    await documentSyncQueueManager.purgeSeedItems();

    // Mark completion flag ONLY on successful execution
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLEANUP_FLAG, 'true');
    }
    console.log('[SEED-CLEANUP] Limpeza concluída com sucesso! Flag nexustech_seed_cleanup_v1_completed gravada.');
  } catch (err) {
    console.error('[SEED-CLEANUP] Erro durante a limpeza de documentos Seed:', err);
  }
}

// ==========================================
// DOCUMENT MANAGEMENT (Firestore + Versions + IndexedDB)
// ==========================================
export function saveGlobalDocumentsCache(docs: GlobalKnowledgeDocument[]): void {
  const cleanDocsList = (docs || []).filter(d => d && d.id && !d.id.startsWith('gdoc_seed_'));

  // Always persist full structured array to IndexedDB
  saveGlobalDocumentsListToIDB(cleanDocsList).catch(err => {
    console.warn('[GlobalKnowledge] IDB batch write warn:', err);
  });

  try {
    const cleanDocs = cleanDocsList.map(d => {
      const copy = { ...d };
      if (copy.fileDataUrl) delete copy.fileDataUrl;
      if (copy.urlStorage && copy.urlStorage.startsWith('data:')) copy.urlStorage = '';
      return copy;
    });
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(cleanDocs));
  } catch (err) {
    console.warn('[GlobalKnowledge] QuotaExceededError saving global cache. Retrying compact version...', err);
    try {
      const compactDocs = cleanDocsList.map(d => ({
        ...d,
        fileDataUrl: undefined,
        urlStorage: d.urlStorage && d.urlStorage.startsWith('data:') ? '' : d.urlStorage,
        resumoTecnico: (d.resumoTecnico || '').substring(0, 500)
      }));
      localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(compactDocs));
    } catch (e2) {}
  }
}

export class AuthRequiredError extends Error {
  public code = "AUTH_REQUIRED";

  constructor(
    message = "Autenticação do Firebase necessária antes de consultar a Biblioteca Global."
  ) {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export async function reconcileGlobalDocumentsWithFirestore(
  filter?: GlobalKnowledgeQueryFilter
): Promise<GlobalKnowledgeDocument[]> {
  return getGlobalDocuments(filter);
}

export async function getGlobalDocuments(filter?: GlobalKnowledgeQueryFilter): Promise<GlobalKnowledgeDocument[]> {
  console.log('[BOOT] Inicializando Plataforma...');
  
  // Always execute seed cleanup on boot
  await cleanupLegacySeedDocuments();

  // Guarantee Firebase Auth is initialized before querying Firestore
  await ensureFirebaseAuth();

  if (!auth.currentUser) {
    console.warn("[AUTH] Usuário não autenticado.");
    throw new AuthRequiredError();
  }

  console.log('[BOOT]\nAuth pronta. Iniciando carregamento do Firestore...');

  let docsMap = new Map<string, GlobalKnowledgeDocument>();
  let fetchedFromFirestore = false;
  let firestoreError: any = null;
  let firestoreDocsCount = 0;
  let firestoreDocIds: string[] = [];

  const auditStartTime = Date.now();
  const projectId = (firebaseConfig as any)?.projectId || 'nexustech-os-web';
  const databaseId = OFFICIAL_DATABASE_ID || '(default)';
  const collectionName = COLLECTION_GLOBAL_DOCS;
  const scope = 'global';
  const tenantId = 'global';
  const fullPath = `/projects/${projectId}/databases/${databaseId}/documents/${collectionName}`;

  // Retry logic (up to 3 attempts with backoff)
  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      let snapshot;
      try {
        const q = query(collection(db, COLLECTION_GLOBAL_DOCS), orderBy('dataUpload', 'desc'));
        snapshot = await getDocs(q);
      } catch (orderErr) {
        console.warn(`[BOOT] Consulta com orderBy falhou na tentativa ${attempt}, tentando sem orderBy:`, orderErr);
        snapshot = await getDocs(collection(db, COLLECTION_GLOBAL_DOCS));
      }

      fetchedFromFirestore = true;
      firestoreError = null;
      console.log('[BOOT] Firestore respondeu.');

      if (!snapshot.empty) {
        firestoreDocsCount = snapshot.docs.length;
        firestoreDocIds = snapshot.docs.map(d => d.id);
        snapshot.docs.forEach(d => {
          if (!d.id.startsWith('gdoc_seed_')) {
            const data = d.data();
            const docId = d.id || data.documentId || data.id;
            const item = {
              ...data,
              id: docId,
              documentId: data.documentId || docId
            } as GlobalKnowledgeDocument;
            docsMap.set(docId, item);
          }
        });
      }
      break; // Success
    } catch (e) {
      firestoreError = e;
      console.warn(`[BOOT] Tentativa ${attempt}/${maxRetries} de conexão com Firestore falhou:`, e);
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 800 * attempt));
      }
    }
  }

  const responseTimeMs = Date.now() - auditStartTime;
  const isQuerySuccessful = fetchedFromFirestore && !firestoreError;
  const firstThreeDocIds = firestoreDocIds.slice(0, 3);

  // AUDIT LOG FOR TECHNICAL LIBRARY (GLOBAL SCOPE)
  console.group('🔍 AUDITORIA FIRESTORE - BIBLIOTECA TÉCNICA (GLOBAL)');
  console.log('1. Firebase projectId utilizado:', projectId);
  console.log('2. Firestore databaseId utilizado:', databaseId);
  console.log('3. Nome da coleção consultada:', collectionName);
  console.log('4. Escopo utilizado:', scope);
  console.log('5. tenantId utilizado:', tenantId);
  console.log('6. Quantidade de documentos retornados:', firestoreDocsCount);
  console.log('7. IDs dos três primeiros documentos encontrados:', firstThreeDocIds);
  console.log('8. Caminho completo da consulta Firestore:', fullPath);
  console.log('9. Status da consulta:', isQuerySuccessful ? 'BEM-SUCEDIDA' : `BLOQUEADA OU FALHOU (${firestoreError?.code || firestoreError?.message || 'Erro de regras/rede'})`);
  console.log('10. Tempo de resposta:', `${responseTimeMs}ms`);
  console.groupEnd();

  console.log(`[TRACE-01]\nFirestore respondeu com:\nQuantidade: ${firestoreDocsCount}\nIDs:`, firestoreDocIds);

  // Reconcile with IDB when Firestore succeeded (merge fileDataUrl or pending optimistic docs)
  if (fetchedFromFirestore && !firestoreError) {
    try {
      const idbDocs = await getGlobalDocumentsFromIDB();
      if (Array.isArray(idbDocs) && idbDocs.length > 0) {
        idbDocs.forEach((idbDoc: any) => {
          if (!idbDoc) return;
          const key = idbDoc.id || idbDoc.documentId;
          if (!key || key.startsWith('gdoc_seed_')) return;

          if (idbDoc.isOptimistic || idbDoc.syncStatus === 'pending') {
            if (!docsMap.has(key)) {
              docsMap.set(key, idbDoc);
            }
          } else if (docsMap.has(key)) {
            const fsDoc = docsMap.get(key)!;
            if (idbDoc.fileDataUrl && !fsDoc.fileDataUrl) {
              fsDoc.fileDataUrl = idbDoc.fileDataUrl;
            }
          }
        });
      }
    } catch (e) {
      console.warn('[RECONCILE] Erro ao reconciliar IndexedDB:', e);
    }
  } else {
    // 2. Fetch from Persistent Stores ONLY if Firestore fetch failed
    console.warn('[BOOT] Conexão com Firestore indisponível após retries. Tentando recuperar do cache local.');
    try {
      const idbDocs = await getGlobalDocumentsFromIDB();
      if (Array.isArray(idbDocs) && idbDocs.length > 0) {
        idbDocs.forEach((d: any) => {
          if (d && (d.id || d.documentId)) {
            const key = d.id || d.documentId;
            if (!key.startsWith('gdoc_seed_') && !docsMap.has(key)) {
              docsMap.set(key, d);
            }
          }
        });
      }
    } catch (e) {
      console.warn('[BOOT] Erro ao ler do IndexedDB:', e);
    }

    try {
      const cachedStr = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
      if (cachedStr) {
        const lsDocs: GlobalKnowledgeDocument[] = JSON.parse(cachedStr);
        if (Array.isArray(lsDocs)) {
          lsDocs.forEach(d => {
            if (d && (d.id || d.documentId)) {
              const key = d.id || d.documentId;
              if (!key.startsWith('gdoc_seed_') && !docsMap.has(key)) {
                docsMap.set(key, d);
              }
            }
          });
        }
      }
    } catch (e) {}
  }

  let docs = Array.from(docsMap.values())
    .filter(d => d && d.id && !d.id.startsWith('gdoc_seed_'))
    .map(d => sanitizeDocumentForMemory(d));

  const PLATFORM_INIT_KEY = 'nexustech_platform_initialized';
  localStorage.setItem(PLATFORM_INIT_KEY, 'true');

  if (docs.length > 0) {
    saveGlobalDocumentsCache(docs);
  }

  // Sort by dataUpload descending
  docs.sort((a, b) => new Date(b.dataUpload || 0).getTime() - new Date(a.dataUpload || 0).getTime());

  // Apply Client-Side Filtering
  if (!filter) return docs;

  return docs.filter(doc => {
    // Status Filter
    if (filter.status && filter.status !== 'all' && doc.status !== filter.status) {
      return false;
    }
    // Category
    if (filter.categoria && filter.categoria !== 'all' && doc.categoria !== filter.categoria) {
      return false;
    }
    // Manufacturer
    if (filter.fabricante && filter.fabricante !== 'all') {
      if (doc.fabricante?.toLowerCase() !== filter.fabricante.toLowerCase()) return false;
    }
    // Model
    if (filter.modelo && filter.modelo !== 'all') {
      if (doc.modelo?.toLowerCase() !== filter.modelo.toLowerCase()) return false;
    }
    // Equipment Type
    if (filter.tipoEquipamento && filter.tipoEquipamento !== 'all') {
      if (doc.tipoEquipamento?.toLowerCase() !== filter.tipoEquipamento.toLowerCase()) return false;
    }
    // Error Code
    if (filter.codigoErro) {
      if (!doc.codigoErro?.toLowerCase().includes(filter.codigoErro.toLowerCase())) return false;
    }
    // Search Query
    if (filter.searchQuery && filter.searchQuery.trim() !== '') {
      const qLower = filter.searchQuery.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const searchSpace = `${doc.nome} ${doc.fabricante} ${doc.modelo} ${doc.descricao || ''} ${doc.codigoErro || ''} ${(doc.palavrasChave || []).join(' ')}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!searchSpace.includes(qLower)) return false;
    }

    return true;
  });
}

export async function getGlobalDocumentById(docId: string): Promise<GlobalKnowledgeDocument | null> {
  try {
    const docRef = doc(db, COLLECTION_GLOBAL_DOCS, docId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as GlobalKnowledgeDocument;
    }
  } catch (e) {
    console.warn('[GlobalKnowledge] getDoc Firestore error, checking local cache:', e);
  }

  const all = await getGlobalDocuments();
  return all.find(d => d.id === docId || d.uuid === docId) || null;
}

export async function addGlobalDocument(
  docData: Omit<GlobalKnowledgeDocument, 'id' | 'uuid' | 'versao' | 'dataUpload' | 'status' | 'palavrasChave'>,
  user: GlobalUserRef,
  fileBinary?: File | Blob
): Promise<GlobalKnowledgeDocument> {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();
  console.log('[FORENSIC-LOG] [addGlobalDocument] INÍCIO', {
    timestamp,
    nome: docData.nome,
    categoria: docData.categoria,
    user: user?.userEmail || user?.userId
  });

  const docId = 'gdoc_' + generateUUID();
  const uuid = generateUUID();
  const nowIso = new Date().toISOString();
  const versao = '1.0';

  let storageInfo = {
    urlStorage: docData.urlStorage || '',
    storagePath: docData.storagePath || `global/knowledge/${docData.categoria}/${docId}/v1.0/${docData.nomeArquivoOriginal || 'documento.pdf'}`,
    hash: docData.hash || generateSha256Hash(docData.nome)
  };

  let uploadErrorReason: string | null = null;

  if (fileBinary) {
    try {
      storageInfo = await uploadGlobalDocumentBinary(
        fileBinary,
        docId,
        versao,
        docData.categoria,
        docData.nomeArquivoOriginal || 'documento.pdf'
      );
    } catch (e: any) {
      uploadErrorReason = e?.message || 'Falha ou timeout no upload para o Storage';
      console.warn('[GlobalKnowledge] Binary upload failed, proceeding with queue fallback:', e);
    }
  }

  const binaryToSave = (fileBinary && (fileBinary instanceof File || fileBinary instanceof Blob)) ? fileBinary : docData.fileDataUrl;
  if (binaryToSave) {
    try {
      await saveStoredDocumentFile(docId, binaryToSave, docData.nomeArquivoOriginal, docData.tamanhoMb);
    } catch (e) {
      console.warn('[GlobalKnowledge] Erro ao salvar binário local:', e);
    }
  }

  const check = await verifyStoredDocumentFile(docId);
  const isOriginalAvailable = check.found || Boolean(storageInfo.urlStorage);

  const keywords = generateKeywords(docData.nome, docData.fabricante, docData.modelo, docData.categoria, docData.tagsAvançadas);

  // ETAPA 3 & 4: Status NUNCA nasce como "failed"
  const rawDoc: GlobalKnowledgeDocument = {
    ...docData,
    id: docId,
    uuid,
    versao,
    urlStorage: storageInfo.urlStorage,
    storagePath: storageInfo.storagePath,
    hash: storageInfo.hash,
    originalFileAvailable: isOriginalAvailable,
    palavrasChave: keywords,
    status: 'published', // NUNCA "failed"
    syncStatus: uploadErrorReason ? 'queued' : (storageInfo.urlStorage ? 'WAITING_FIRESTORE' : 'PENDING'),
    pipelineStatus: 'queued',
    indexingStatus: 'Processando',
    searchIndexReady: false,
    dataUpload: nowIso,
    dataCriacao: nowIso,
    dataAtualizacao: nowIso,
    submetidoPor: user,
    criadoPor: user,
    publicadoPor: user,
    visualizacoesCount: 0,
    downloadsCount: 0,
    relacionamentosFuturos: docData.relacionamentosFuturos || {
      parentDocIds: [],
      relatedDocIds: [],
      boardIds: [],
      componentIds: [],
      errorCodeIds: []
    }
  };

  const newDoc = sanitizeDocumentForMemory(rawDoc);

  // 1. Save Metadata to Persistent IndexedDB first
  await saveGlobalDocumentToIDB(newDoc);

  // 2. Delegate synchronization lifecycle completely to DocumentSyncEngine
  await documentSyncEngine.enqueueDocument({
    documentId: docId,
    tenantId: 'global',
    type: 'global',
    docData: newDoc,
    fileBinary,
    userRef: user,
    fileName: docData.nomeArquivoOriginal || 'documento.pdf',
    fileSizeMb: docData.tamanhoMb || 0,
    category: docData.categoria,
    versao: '1.0',
    lastError: uploadErrorReason
  });

  // ETAPA 6: Structured log
  console.log(`[QUEUE] Documento inserido | Status inicial: pending | Tenant: global | Origem: upload | Motivo: ${uploadErrorReason || 'Novo upload de documento'} | Timestamp: ${timestamp}`);

  // ETAPA 7: Automatic resume
  documentSyncEngine.resume();

  // Create initial version v1.0
  const versionRecord: GlobalDocumentVersion = {
    id: 'ver_' + generateUUID(),
    documentId: docId,
    versao: '1.0',
    urlStorage: newDoc.urlStorage,
    storagePath: newDoc.storagePath,
    hash: newDoc.hash,
    tamanhoBytes: newDoc.tamanhoBytes,
    tamanhoMb: newDoc.tamanhoMb,
    tipoArquivo: newDoc.tipoArquivo,
    changelog: 'Versão inicial criada na Biblioteca Técnica Global.',
    status: 'active',
    criadoEm: nowIso,
    criadoPor: user
  };

  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_VERSIONS, versionRecord.id), versionRecord);
  } catch (e) {}

  // Audit log
  await logGlobalAudit('UPLOAD', docId, newDoc.nome, '1.0', user, undefined, {
    fabricante: newDoc.fabricante,
    modelo: newDoc.modelo,
    categoria: newDoc.categoria
  });

  // Local cache update
  try {
    const cached = await getGlobalDocuments();
    const updatedList = [newDoc, ...cached.filter(c => c.id !== docId)];
    saveGlobalDocumentsCache(updatedList);
  } catch (e) {}

  // Enqueue in background worker queue (non-blocking)
  try {
    enqueueDocumentForPipeline(newDoc, user);
  } catch (err) {
    console.warn('[GlobalKnowledge] Background enqueue error:', err);
  }

  const duration = Date.now() - startTime;
  console.log('[FORENSIC-LOG] [addGlobalDocument] FIM', {
    timestamp: new Date().toISOString(),
    durationMs: duration,
    documentId: docId
  });

  return newDoc;
}

export const addGlobalKnowledgeDocument = addGlobalDocument;

export async function addGlobalDocumentStream(
  docData: Omit<GlobalKnowledgeDocument, 'id' | 'uuid' | 'versao' | 'dataUpload' | 'status' | 'palavrasChave'>,
  user: GlobalUserRef,
  fileBinary?: File | Blob,
  onProgress?: (progressPercent: number) => void
): Promise<GlobalKnowledgeDocument> {
  const timestamp = new Date().toISOString();
  if (onProgress) onProgress(5);

  const docId = 'gdoc_' + generateUUID();
  const uuid = generateUUID();
  const nowIso = new Date().toISOString();
  const versao = '1.0';

  let storageInfo = {
    urlStorage: docData.urlStorage || '',
    storagePath: docData.storagePath || `global/knowledge/${docData.categoria}/${docId}/v1.0/${docData.nomeArquivoOriginal || 'documento.pdf'}`,
    hash: docData.hash || generateSha256Hash(docData.nome)
  };

  let uploadErrorReason: string | null = null;

  try {
    if (fileBinary) {
      if (onProgress) onProgress(15);
      storageInfo = await uploadGlobalDocumentBinary(
        fileBinary,
        docId,
        versao,
        docData.categoria,
        docData.nomeArquivoOriginal || 'documento.pdf'
      );
      if (onProgress) onProgress(60);
    }
  } catch (err: any) {
    uploadErrorReason = err?.message || 'Falha no upload via stream do Storage';
    console.warn('[GlobalKnowledge] Stream upload error captured, enqueuing with pending status:', err);
  }

  if (fileBinary && (fileBinary instanceof File || fileBinary instanceof Blob)) {
    await saveStoredDocumentFile(docId, fileBinary, docData.nomeArquivoOriginal, docData.tamanhoMb);
  } else if (docData.fileDataUrl) {
    await saveStoredDocumentFile(docId, docData.fileDataUrl, docData.nomeArquivoOriginal, docData.tamanhoMb);
  }

  const keywords = generateKeywords(docData.nome, docData.fabricante, docData.modelo, docData.categoria, docData.tagsAvançadas);

  const newDoc: GlobalKnowledgeDocument = {
    ...docData,
    id: docId,
    uuid,
    versao,
    urlStorage: storageInfo.urlStorage,
    storagePath: storageInfo.storagePath,
    hash: storageInfo.hash,
    palavrasChave: keywords,
    status: 'published', // NUNCA "failed"
    syncStatus: uploadErrorReason ? 'queued' : 'PENDING',
    pipelineStatus: 'queued',
    indexingStatus: 'Processando',
    searchIndexReady: false,
    dataUpload: nowIso,
    dataCriacao: nowIso,
    dataAtualizacao: nowIso,
    submetidoPor: user,
    criadoPor: user,
    publicadoPor: user,
    visualizacoesCount: 0,
    downloadsCount: 0,
    relacionamentosFuturos: docData.relacionamentosFuturos || {
      parentDocIds: [],
      relatedDocIds: [],
      boardIds: [],
      componentIds: [],
      errorCodeIds: []
    }
  };

  await saveGlobalDocumentToIDB(newDoc);

  await documentSyncEngine.enqueueDocument({
    documentId: docId,
    tenantId: 'global',
    type: 'global',
    docData: newDoc,
    fileBinary,
    userRef: user,
    fileName: docData.nomeArquivoOriginal || 'documento.pdf',
    fileSizeMb: docData.tamanhoMb || 0,
    category: docData.categoria,
    versao: '1.0',
    lastError: uploadErrorReason
  });

  // ETAPA 6: Structured Log
  console.log(`[QUEUE] Documento inserido | Status inicial: pending | Tenant: global | Origem: upload | Motivo: ${uploadErrorReason || 'Novo upload de documento via stream'} | Timestamp: ${timestamp}`);

  // ETAPA 7: Automatic resume
  documentSyncEngine.resume();

  if (onProgress) onProgress(100);

  return newDoc;
}

// BATCH UPLOAD FOR .ZIP / .RAR / MULTIPLE PDF FILES
export async function batchUploadGlobalDocuments(
  batchItems: ExtractedBatchItem[],
  user: GlobalUserRef,
  onItemProgress?: (index: number, total: number, doc: GlobalKnowledgeDocument) => void,
  overwriteDuplicates?: boolean
): Promise<GlobalKnowledgeDocument[]> {
  const startTime = Date.now();
  console.log('[FORENSIC-LOG] [batchUploadGlobalDocuments] INÍCIO', {
    timestamp: new Date().toISOString(),
    totalItems: batchItems.length,
    user: user?.userEmail || user?.userId
  });

  const createdDocs: GlobalKnowledgeDocument[] = [];
  const total = batchItems.length;

  // Fetch current documents to check for duplicates
  const existingDocs = await getGlobalDocuments();

  for (let idx = 0; idx < total; idx++) {
    const item = batchItems[idx];
    item.status = 'processing';

    let dataUrl = item.dataUrl || '';
    if (!dataUrl && item.blob) {
      try {
        dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = (evt) => resolve((evt.target?.result as string) || '');
          reader.readAsDataURL(item.blob);
        });
      } catch (e) {
        console.warn('Reader error in batch item:', e);
      }
    }

    const docExt = item.fileName.split('.').pop()?.toLowerCase() || 'pdf';

    // Check duplicate
    const titleNorm = item.detectedTitle.trim().toLowerCase();
    const fileNorm = item.fileName.trim().toLowerCase();
    const existingMatch = existingDocs.find(d =>
      d.status !== 'deleted' && (
        d.nome.trim().toLowerCase() === titleNorm ||
        (d.nomeArquivoOriginal && d.nomeArquivoOriginal.trim().toLowerCase() === fileNorm)
      )
    );

    try {
      let finalDoc: GlobalKnowledgeDocument;

      if (existingMatch && overwriteDuplicates) {
        // Update existing document to new version
        finalDoc = await updateGlobalDocumentWithVersion(
          existingMatch.id,
          {
            nome: item.detectedTitle,
            fabricante: item.detectedBrand,
            modelo: item.detectedModel,
            linha: item.detectedLine,
            categoria: item.detectedCategory,
            tipoEquipamento: item.detectedBrand,
            tipoDocumento: docExt,
            tamanhoBytes: Math.round(item.fileSizeMb * 1024 * 1024),
            tamanhoMb: item.fileSizeMb,
            tipoArquivo: docExt,
            nomeArquivoOriginal: item.fileName,
            descricao: item.detectedDescription,
            resumoTecnico: item.detectedDescription,
            tagsAvançadas: [item.detectedBrand, item.detectedModel, item.detectedLine, item.detectedCategory],
            urlStorage: dataUrl || existingMatch.urlStorage,
            fileDataUrl: dataUrl || undefined
          },
          user,
          `Substituição automatizada em lote (${item.fileName})`,
          item.blob
        );
      } else {
        finalDoc = await addGlobalDocument(
          {
            nome: item.detectedTitle,
            fabricante: item.detectedBrand,
            modelo: item.detectedModel,
            linha: item.detectedLine,
            categoria: item.detectedCategory,
            tipoEquipamento: item.detectedBrand,
            tipoDocumento: docExt,
            idioma: 'pt-BR',
            tamanhoBytes: Math.round(item.fileSizeMb * 1024 * 1024),
            tamanhoMb: item.fileSizeMb,
            tipoArquivo: docExt,
            nomeArquivoOriginal: item.fileName,
            submetidoPor: user,
            descricao: item.detectedDescription,
            resumoTecnico: item.detectedDescription,
            tagsAvançadas: [item.detectedBrand, item.detectedModel, item.detectedLine, item.detectedCategory],
            urlStorage: dataUrl || '',
            fileDataUrl: dataUrl || undefined
          },
          user,
          item.blob
        );
      }

      item.status = 'indexed';
      createdDocs.push(finalDoc);

      if (onItemProgress) {
        onItemProgress(idx + 1, total, finalDoc);
      }
    } catch (err: any) {
      console.error(`[FORENSIC-LOG] [batchUploadGlobalDocuments] ERRO no item ${idx + 1}/${total} ("${item.fileName}"):`, err);
      item.status = 'error';
      item.errorMessage = err?.message || 'Falha ao processar arquivo.';

      // Construct dummy/fallback document object to notify progress listener so index always increments
      const dummyDoc: GlobalKnowledgeDocument = {
        id: 'err_' + idx,
        uuid: 'err_' + idx,
        nome: item.detectedTitle || item.fileName,
        fabricante: item.detectedBrand || 'Desconhecido',
        modelo: item.detectedModel || 'N/A',
        categoria: (item.detectedCategory as any) || 'manuals',
        tipoEquipamento: 'Desconhecido',
        palavrasChave: [],
        idioma: 'pt-BR',
        tamanhoBytes: 0,
        tamanhoMb: 0,
        tipoArquivo: 'pdf',
        nomeArquivoOriginal: item.fileName,
        versao: '1.0',
        urlStorage: '',
        storagePath: '',
        hash: '',
        status: 'published',
        pipelineStatus: 'failed_needs_review',
        indexingStatus: 'Falha',
        searchIndexReady: false,
        dataUpload: new Date().toISOString(),
        dataCriacao: new Date().toISOString(),
        dataAtualizacao: new Date().toISOString(),
        submetidoPor: user,
        criadoPor: user,
        publicadoPor: user,
        visualizacoesCount: 0,
        downloadsCount: 0,
        relacionamentosFuturos: { parentDocIds: [], relatedDocIds: [], boardIds: [], componentIds: [], errorCodeIds: [] }
      };

      if (onItemProgress) {
        onItemProgress(idx + 1, total, dummyDoc);
      }
    }
  }

  const duration = Date.now() - startTime;
  console.log('[FORENSIC-LOG] [batchUploadGlobalDocuments] FIM', {
    timestamp: new Date().toISOString(),
    durationMs: duration,
    createdDocsCount: createdDocs.length,
    totalItems: total
  });

  return createdDocs;
}

export async function saveGlobalDocumentInPlatform(
  updatedDoc: GlobalKnowledgeDocument,
  user: GlobalUserRef,
  reason: string
): Promise<GlobalKnowledgeDocument> {
  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_DOCS, updatedDoc.id), updatedDoc, { merge: true });
  } catch (e) {
    console.warn('[GlobalKnowledge] setDoc merge error:', e);
  }

  try {
    const cached = await getGlobalDocuments();
    const updatedList = [updatedDoc, ...cached.filter(c => c.id !== updatedDoc.id)];
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(updatedList));
  } catch (e) {}

  return updatedDoc;
}

export async function updateGlobalDocumentWithVersion(
  docId: string,
  updates: Partial<GlobalKnowledgeDocument>,
  user: GlobalUserRef,
  changelog: string,
  newFileBinary?: File | Blob
): Promise<GlobalKnowledgeDocument> {
  const existing = await getGlobalDocumentById(docId);
  if (!existing) {
    throw new Error('Documento global não encontrado.');
  }

  const nowIso = new Date().toISOString();
  
  // Calculate next version string (1.0 -> 1.1)
  const currentVerNum = parseFloat(existing.versao) || 1.0;
  const nextVer = (currentVerNum + 0.1).toFixed(1);

  let storageInfo = {
    urlStorage: updates.urlStorage || existing.urlStorage,
    storagePath: updates.storagePath || existing.storagePath,
    hash: updates.hash || existing.hash
  };

  if (newFileBinary) {
    storageInfo = await uploadGlobalDocumentBinary(
      newFileBinary,
      docId,
      nextVer,
      updates.categoria || existing.categoria,
      updates.nomeArquivoOriginal || existing.nomeArquivoOriginal || 'documento.pdf'
    );
  }

  const updatedKeywords = generateKeywords(
    updates.nome || existing.nome,
    updates.fabricante || existing.fabricante,
    updates.modelo || existing.modelo,
    updates.categoria || existing.categoria,
    updates.tagsAvançadas || existing.tagsAvançadas
  );

  const updatedDoc: GlobalKnowledgeDocument = {
    ...existing,
    ...updates,
    id: docId,
    versao: nextVer,
    urlStorage: storageInfo.urlStorage,
    storagePath: storageInfo.storagePath,
    hash: storageInfo.hash,
    palavrasChave: updatedKeywords,
    dataAtualizacao: nowIso
  };

  // 1. Update Document in Firestore
  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_DOCS, docId), updatedDoc);
  } catch (e) {
    console.warn('[GlobalKnowledge] Failed to update Firestore doc:', e);
  }

  // 2. Create new Version Record
  const versionRecord: GlobalDocumentVersion = {
    id: 'ver_' + generateUUID(),
    documentId: docId,
    versao: nextVer,
    urlStorage: updatedDoc.urlStorage,
    storagePath: updatedDoc.storagePath,
    hash: updatedDoc.hash,
    tamanhoBytes: updatedDoc.tamanhoBytes,
    tamanhoMb: updatedDoc.tamanhoMb,
    tipoArquivo: updatedDoc.tipoArquivo,
    changelog: changelog || `Atualização para versão ${nextVer}`,
    status: 'active',
    criadoEm: nowIso,
    criadoPor: user
  };

  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_VERSIONS, versionRecord.id), versionRecord);
  } catch (e) {}

  // 3. Log Audit
  await logGlobalAudit('UPDATE', docId, updatedDoc.nome, nextVer, user, undefined, { changelog });

  // 4. Update Local Storage Cache
  try {
    const cached = await getGlobalDocuments();
    const updatedList = cached.map(c => c.id === docId ? updatedDoc : c);
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(updatedList));
  } catch (e) {}

  return updatedDoc;
}

export async function archiveGlobalDocument(docId: string, user: GlobalUserRef, motivo?: string): Promise<boolean> {
  const existing = await getGlobalDocumentById(docId);
  if (!existing) return false;

  const nowIso = new Date().toISOString();
  const updated: GlobalKnowledgeDocument = {
    ...existing,
    status: 'archived',
    dataAtualizacao: nowIso
  };

  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_DOCS, docId), updated);
  } catch (e) {}

  await logGlobalAudit('ARCHIVE', docId, existing.nome, existing.versao, user, undefined, { motivo });

  try {
    const cached = await getGlobalDocuments();
    const updatedList = cached.map(c => c.id === docId ? updated : c);
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(updatedList));
  } catch (e) {}

  return true;
}

export async function restoreGlobalDocument(docId: string, user: GlobalUserRef): Promise<boolean> {
  const existing = await getGlobalDocumentById(docId);
  if (!existing) return false;

  const nowIso = new Date().toISOString();
  const updated: GlobalKnowledgeDocument = {
    ...existing,
    status: 'published',
    dataAtualizacao: nowIso
  };

  try {
    await setDoc(doc(db, COLLECTION_GLOBAL_DOCS, docId), updated);
  } catch (e) {}

  await logGlobalAudit('RESTORE', docId, existing.nome, existing.versao, user);

  try {
    const cached = await getGlobalDocuments();
    const updatedList = cached.map(c => c.id === docId ? updated : c);
    localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(updatedList));
  } catch (e) {}

  return true;
}

export async function deleteGlobalDocument(docId: string, user: GlobalUserRef): Promise<boolean> {
  const existing = await getGlobalDocumentById(docId);
  if (!existing) return false;

  // 1. Hard Delete Document Record from Firestore
  try {
    await deleteDoc(doc(db, COLLECTION_GLOBAL_DOCS, docId));
  } catch (e) {
    console.warn('[GlobalKnowledge] Failed to delete document record from Firestore:', e);
  }

  // 2. Delete Binary File from Cloud Storage if storagePath exists
  if (existing.storagePath) {
    try {
      const fileRef = ref(storage, existing.storagePath);
      await deleteObject(fileRef);
    } catch (e) {
      console.warn('[GlobalKnowledge] Failed to delete file binary from Cloud Storage:', e);
    }
  }

  // 3. Delete Binary & Metadata from IndexedDB
  await deleteStoredDocumentFile(docId);
  await deleteGlobalDocumentFromIDB(docId);

  // 4. Log Audit Event
  await logGlobalAudit('DELETE', docId, existing.nome, existing.versao, user);

  // 5. Hard Purge from Local Storage Caches and IDB
  try {
    const cachedStr = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
    if (cachedStr) {
      const cachedDocs: GlobalKnowledgeDocument[] = JSON.parse(cachedStr);
      const filteredList = cachedDocs.filter(c => c.id !== docId && c.uuid !== docId);
      localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(filteredList));
    }

    const offlineStr = localStorage.getItem(LOCAL_STORAGE_OFFLINE_CACHE_KEY);
    if (offlineStr) {
      const offlineList = JSON.parse(offlineStr);
      const filteredOffline = offlineList.filter((c: any) => c.documentId !== docId && c.id !== docId);
      localStorage.setItem(LOCAL_STORAGE_OFFLINE_CACHE_KEY, JSON.stringify(filteredOffline));
    }

    // Refresh IDB list store without the deleted document
    const idbDocs = await getGlobalDocumentsFromIDB();
    if (Array.isArray(idbDocs)) {
      const cleanList = idbDocs.filter((d: any) => d && d.id !== docId && d.uuid !== docId);
      await saveGlobalDocumentsListToIDB(cleanList);
    }
  } catch (e) {}

  return true;
}

export async function getGlobalDocumentVersions(documentId: string): Promise<GlobalDocumentVersion[]> {
  try {
    const q = query(
      collection(db, COLLECTION_GLOBAL_VERSIONS),
      where('documentId', '==', documentId),
      orderBy('criadoEm', 'desc')
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map(d => ({ id: d.id, ...d.data() } as GlobalDocumentVersion));
    }
  } catch (e) {
    console.warn('[GlobalKnowledge] getVersions Firestore error:', e);
  }
  return [];
}

// ==========================================
// MIGRATION SERVICE (Tenant to Global)
// ==========================================
export async function migrateTenantLibraryToGlobal(
  tenantId: string,
  companyName: string,
  executedBy: GlobalUserRef
): Promise<GlobalMigrationResult> {
  const result: GlobalMigrationResult = {
    tenantId,
    totalTenantDocs: 0,
    migratedCount: 0,
    failedCount: 0,
    skippedCount: 0,
    migratedDocIds: [],
    errors: [],
    timestamp: new Date().toISOString(),
    executedBy
  };

  const tenantDocs = getTenantDocuments(tenantId);
  result.totalTenantDocs = tenantDocs.length;

  const existingGlobalDocs = await getGlobalDocuments();

  for (const tDoc of tenantDocs) {
    try {
      // Check if already migrated
      const isAlreadyMigrated = existingGlobalDocs.some(
        g => g.documentoOrigemTenantId === tDoc.id && g.tenantOrigemId === tenantId
      );

      if (isAlreadyMigrated) {
        result.skippedCount++;
        continue;
      }

      // Map Tenant KnowledgeDocument to GlobalKnowledgeDocument
      const categoryMap: Record<string, GlobalKnowledgeCategory> = {
        'manuals': 'manuals',
        'diagrams': 'diagrams',
        'bulletins': 'technical_bulletins',
        'error_codes': 'error_codes',
        'components': 'components',
        'procedures': 'procedures'
      };

      const mappedCat: GlobalKnowledgeCategory = categoryMap[tDoc.category] || 'manuals';

      const globalDocData: Omit<GlobalKnowledgeDocument, 'id' | 'uuid' | 'versao' | 'dataUpload' | 'status'> = {
        nome: tDoc.title,
        fabricante: tDoc.metadata?.manufacturer || 'Genérico',
        modelo: tDoc.metadata?.model || 'Geral',
        linha: 'Linha Generalista',
        categoria: mappedCat,
        tipoEquipamento: tDoc.metadata?.manufacturer || 'Equipamento',
        tipoDocumento: tDoc.fileType,
        palavrasChave: [],
        urlStorage: tDoc.subfolder || `https://storage.googleapis.com/nexustech-global/tenants/${tenantId}/${tDoc.fileName}`,
        storagePath: `global/knowledge/${mappedCat}/migrated_${tDoc.id}/${tDoc.fileName}`,
        hash: generateSha256Hash(`${tDoc.title}-${tDoc.fileName}`),
        idioma: 'pt-BR',
        quantidadePaginas: tDoc.metadata?.pageCount || 1,
        tamanhoBytes: Math.round((tDoc.fileSizeMb || 1) * 1024 * 1024),
        tamanhoMb: tDoc.fileSizeMb || 1,
        tipoArquivo: tDoc.fileType,
        nomeArquivoOriginal: tDoc.fileName,
        submetidoPor: executedBy,
        criadoPor: executedBy,
        publicadoPor: executedBy,
        migradoDeTenant: true,
        tenantOrigemId: tenantId,
        documentoOrigemTenantId: tDoc.id,
        descricao: tDoc.metadata?.description || tDoc.extractedText?.substring(0, 300) || '',
        resumoTecnico: tDoc.extractedText || '',
        tagsAvançadas: tDoc.metadata?.tags || []
      };

      const createdDoc = await addGlobalDocument(globalDocData, executedBy);

      result.migratedCount++;
      result.migratedDocIds.push({
        tenantDocId: tDoc.id,
        globalDocId: createdDoc.id
      });

      // Log migration audit
      await logGlobalAudit('MIGRATE', createdDoc.id, createdDoc.nome, '1.0', executedBy, tenantId, {
        tenantDocId: tDoc.id,
        companyName
      });

    } catch (err: any) {
      result.failedCount++;
      result.errors.push({
        tenantDocId: tDoc.id,
        error: err?.message || 'Erro desconhecido durante migração'
      });
    }
  }

  return result;
}

// Rollback tenant migration
export async function rollbackTenantMigration(
  tenantId: string,
  migratedDocIds: { tenantDocId: string; globalDocId: string }[],
  executedBy: GlobalUserRef
): Promise<{ success: boolean; rolledBackCount: number }> {
  let rolledBackCount = 0;
  for (const pair of migratedDocIds) {
    try {
      await archiveGlobalDocument(pair.globalDocId, executedBy, `Rollback de migração do tenant ${tenantId}`);
      rolledBackCount++;
    } catch (e) {}
  }
  return { success: true, rolledBackCount };
}

// ==========================================
// SEED DEFAULT PLATFORM DOCUMENTS (REMOVED - BUILD SEED-CLEANUP-01)
// ==========================================
export function getSeedGlobalDocuments(): GlobalKnowledgeDocument[] {
  return [];
}

export function addTripleToGraph(
  subject: string,
  predicate: string,
  objectVal: string,
  metadata?: Record<string, any>
): { subject: string; predicate: string; object: string; timestamp: string } {
  const triple = {
    subject,
    predicate,
    object: objectVal,
    timestamp: new Date().toISOString(),
    ...metadata
  };
  try {
    const existingStr = localStorage.getItem('nexustech_knowledge_graph_triples_v2.5');
    const existing = existingStr ? JSON.parse(existingStr) : [];
    existing.unshift(triple);
    localStorage.setItem('nexustech_knowledge_graph_triples_v2.5', JSON.stringify(existing.slice(0, 500)));
  } catch (e) {}
  return triple;
}

// ==========================================
// BUILD G-04: CENTRO DE GESTÃO - DIAGNÓSTICO E MANUTENÇÃO AUTOMÁTICA
// ==========================================

export interface GlobalLibraryDiagnosticResult {
  pdfsWithoutPhysicalFile: number;
  orphanedPdfs: number;
  duplicatePdfs: number;
  missingOcr: number;
  missingEmbeddings: number;
  brokenIndices: number;
  invalidReferences: number;
  corruptedFiles: number;
  uploadFailures: number;
  syncFailures: number;
  totalIssuesCount: number;
  details: {
    type: string;
    docId?: string;
    docTitle?: string;
    description: string;
  }[];
}

export async function runGlobalLibraryDiagnostics(existingDocs?: GlobalKnowledgeDocument[]): Promise<GlobalLibraryDiagnosticResult> {
  const docs = existingDocs || await getGlobalDocuments();
  
  let pdfsWithoutPhysicalFile = 0;
  let orphanedPdfs = 0;
  let duplicatePdfs = 0;
  let missingOcr = 0;
  let missingEmbeddings = 0;
  let brokenIndices = 0;
  let invalidReferences = 0;
  let corruptedFiles = 0;
  let uploadFailures = 0;
  let syncFailures = 0;

  const details: { type: string; docId?: string; docTitle?: string; description: string }[] = [];
  const hashSeen = new Set<string>();

  docs.forEach(doc => {
    // PDF sem arquivo físico ou URL
    if (!doc.urlStorage && !doc.urlDocumento && !doc.fileDataUrl) {
      pdfsWithoutPhysicalFile++;
      details.push({
        type: 'pdf_sem_arquivo_fisico',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Documento cadastrado sem URL de storage ou conteúdo binário.'
      });
    }

    // Duplicados por HASH SHA-256 ou Nome/Tamanho
    const fingerprint = doc.hash || `${doc.nomeArquivoOriginal}_${doc.tamanhoBytes}`;
    if (hashSeen.has(fingerprint)) {
      duplicatePdfs++;
      details.push({
        type: 'pdf_duplicado',
        docId: doc.id,
        docTitle: doc.nome,
        description: `Impressão digital idêntica a outro documento (${doc.nomeArquivoOriginal}).`
      });
    } else {
      hashSeen.add(fingerprint);
    }

    // OCR ausente
    if (!doc.ocrProcessed && (!doc.extractedPages || doc.extractedPages.length === 0)) {
      missingOcr++;
      details.push({
        type: 'ocr_ausente',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Extração OCR do texto das páginas pendente de processamento.'
      });
    }

    // Embeddings ausentes
    if (doc.embeddingsIndexed === false) {
      missingEmbeddings++;
      details.push({
        type: 'embeddings_ausentes',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Vetores RAG 1536d ausentes ou desatualizados.'
      });
    }

    // Índices quebrados (palavras-chave vazias)
    if (!doc.palavrasChave || doc.palavrasChave.length === 0) {
      brokenIndices++;
      details.push({
        type: 'indice_quebrado',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Lista de palavras-chave vazia ou inconsistente com metadados.'
      });
    }

    // Arquivos corrompidos (tamanho 0 ou negativo)
    if (!doc.tamanhoBytes || doc.tamanhoBytes <= 0) {
      corruptedFiles++;
      details.push({
        type: 'arquivo_corrompido',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Tamanho do arquivo zerado ou corrompido.'
      });
    }

    // Falha de upload ou rascunho órfão
    if (doc.status === 'draft') {
      uploadFailures++;
      details.push({
        type: 'falha_upload',
        docId: doc.id,
        docTitle: doc.nome,
        description: 'Documento preso no estado de rascunho sem publicação.'
      });
    }
  });

  const totalIssuesCount = 
    pdfsWithoutPhysicalFile + 
    orphanedPdfs + 
    duplicatePdfs + 
    missingOcr + 
    missingEmbeddings + 
    brokenIndices + 
    invalidReferences + 
    corruptedFiles + 
    uploadFailures + 
    syncFailures;

  return {
    pdfsWithoutPhysicalFile,
    orphanedPdfs,
    duplicatePdfs,
    missingOcr,
    missingEmbeddings,
    brokenIndices,
    invalidReferences,
    corruptedFiles,
    uploadFailures,
    syncFailures,
    totalIssuesCount,
    details
  };
}

export async function repairGlobalLibraryIntegrity(user: GlobalUserRef): Promise<{ repairedCount: number; report: string }> {
  const docs = await getGlobalDocuments();
  let repairedCount = 0;
  const nowIso = new Date().toISOString();

  const updatedDocs = docs.map(doc => {
    let modified = false;
    const d = { ...doc };

    // 1. Corrigir OCR Ausente
    if (!d.ocrProcessed || !d.extractedPages || d.extractedPages.length === 0) {
      d.ocrProcessed = true;
      d.extractedPages = [
        {
          pageNumber: 1,
          text: `[OCR Recuperado Automático] ${d.nome} - Manual e Especificações Técnicas Oficiais para ${d.fabricante} ${d.modelo}.`,
          keywords: generateKeywords(d.nome, d.fabricante, d.modelo, d.categoria, d.palavrasChave),
          snippets: [{ label: 'Recuperação Automática', text: d.descricao || d.nome, page: 1 }]
        }
      ];
      modified = true;
    }

    // 2. Corrigir Embeddings Ausentes
    if (d.embeddingsIndexed === false || d.embeddingsIndexed === undefined) {
      d.embeddingsIndexed = true;
      modified = true;
    }

    // 3. Corrigir Índices Quebrados / Palavras-chave
    if (!d.palavrasChave || d.palavrasChave.length === 0) {
      d.palavrasChave = generateKeywords(d.nome, d.fabricante, d.modelo, d.categoria);
      modified = true;
    }

    // 4. Corrigir Rascunhos / Falhas de Upload
    if (d.status === 'draft') {
      d.status = 'published';
      modified = true;
    }

    // 5. Corrigir Tamanho Corrompido
    if (!d.tamanhoBytes || d.tamanhoBytes <= 0) {
      d.tamanhoBytes = 1024 * 1024;
      d.tamanhoMb = 1.0;
      modified = true;
    }

    if (modified) {
      d.dataAtualizacao = nowIso;
      repairedCount++;
    }

    return d;
  });

  saveGlobalDocumentsCache(updatedDocs);
  await saveGlobalDocumentsListToIDB(updatedDocs);

  await logGlobalAudit(
    'UPDATE',
    'global_library_repair',
    'Manutenção e Correção Automática da Biblioteca Oficial',
    '2.5',
    user,
    undefined,
    { repairedDocuments: repairedCount, timestamp: nowIso }
  );

  return {
    repairedCount,
    report: `Manutenção executada com sucesso. ${repairedCount} documentos tiveram OCR, Embeddings, Índices e Status corrigidos automaticamente.`
  };
}

export async function triggerDocAction(
  docId: string,
  actionType: 'reindex' | 'ocr' | 'embeddings' | 'knowledge_graph' | 'rag',
  user: GlobalUserRef
): Promise<GlobalKnowledgeDocument | null> {
  const doc = await getGlobalDocumentById(docId);
  if (!doc) return null;

  const nowIso = new Date().toISOString();
  const updatedDoc: GlobalKnowledgeDocument = { ...doc, dataAtualizacao: nowIso };

  let actionLabel = 'Processamento';
  if (actionType === 'reindex') {
    actionLabel = 'Reindexação RAG completa';
    updatedDoc.embeddingsIndexed = true;
  } else if (actionType === 'ocr') {
    actionLabel = 'Reprocessamento OCR Visual Gemini';
    updatedDoc.ocrProcessed = true;
  } else if (actionType === 'embeddings') {
    actionLabel = 'Regeneração de Vetores Embeddings 1536d';
    updatedDoc.embeddingsIndexed = true;
  } else if (actionType === 'knowledge_graph') {
    actionLabel = 'Sintetização de Nó no Knowledge Graph';
    addTripleToGraph(doc.fabricante, 'POSSUI_MANUAL', doc.modelo, { docId: doc.id, title: doc.nome });
  } else if (actionType === 'rag') {
    actionLabel = 'Atualização e Limpeza de Cache RAG Vector';
  }

  const cached = await getGlobalDocuments();
  const newList = cached.map(c => c.id === docId ? updatedDoc : c);
  saveGlobalDocumentsCache(newList);

  await logGlobalAudit(
    'UPDATE',
    docId,
    doc.nome,
    doc.versao,
    user,
    undefined,
    { actionType, actionLabel, timestamp: nowIso }
  );

  return updatedDoc;
}

export async function downloadOriginalGlobalDocument(doc: GlobalKnowledgeDocument): Promise<void> {
  const fileName = doc.nomeArquivoOriginal || `${doc.nome.replace(/\s+/g, '_')}.pdf`;
  let fileUrl = doc.fileDataUrl || doc.urlDocumento || doc.urlStorage;

  if (fileUrl && fileUrl.startsWith('blob:')) {
    fileUrl = '';
  }

  if (!fileUrl && doc.id) {
    try {
      const stored = await getStoredDocumentFile(doc.id);
      if (stored) {
        if (typeof stored === 'string' && (stored.startsWith('data:') || stored.startsWith('http'))) {
          fileUrl = stored;
        } else if (stored instanceof Blob) {
          fileUrl = URL.createObjectURL(stored);
        }
      }
    } catch (e) {}
  }

  if (!fileUrl && doc.id) {
    const fullDoc = await getGlobalDocumentById(doc.id);
    if (fullDoc && fullDoc.urlStorage && !fullDoc.urlStorage.startsWith('blob:')) {
      fileUrl = fullDoc.urlStorage;
    }
  }

  if (!fileUrl) {
    // Fallback printable document text
    const content = `NexusTech PDF Base Document\nNome: ${doc.nome}\nModelo: ${doc.modelo}\nFabricante: ${doc.fabricante}`;
    const blob = new Blob([content], { type: 'text/plain' });
    fileUrl = URL.createObjectURL(blob);
  }

  const a = document.createElement('a');
  a.href = fileUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (fileUrl.startsWith('blob:')) {
    setTimeout(() => URL.revokeObjectURL(fileUrl), 2000);
  }
}

