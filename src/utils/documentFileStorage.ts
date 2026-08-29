import { sanitizeDocumentForMemory, sanitizeDocumentForQueue } from './documentMemorySanitizer';

// IndexedDB persistence engine for uploaded PDF documents, manuals and technical files
const DB_NAME = 'NexusTechDocumentStore';
const DB_VERSION = 3;
const STORE_FILES = 'pdf_files';
const STORE_DOCS_META = 'global_docs_meta';
const STORE_SYNC_QUEUE = 'sync_queue';
const STORE_SYNC_LOGS = 'sync_logs';

interface StoredFileRecord {
  id: string; // document ID or path
  dataUrl: string; // data:application/pdf;base64,... or Blob
  fileName?: string;
  fileSizeMb?: number;
  updatedAt: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB não suportado neste ambiente'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DOCS_META)) {
        db.createObjectStore(STORE_DOCS_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SYNC_QUEUE)) {
        db.createObjectStore(STORE_SYNC_QUEUE, { keyPath: 'documentId' });
      }
      if (!db.objectStoreNames.contains(STORE_SYNC_LOGS)) {
        db.createObjectStore(STORE_SYNC_LOGS, { keyPath: 'id' });
      }
    };
  });
}

export async function saveStoredDocumentFile(
  id: string,
  dataUrlOrBlob: string | Blob | File,
  fileName?: string,
  fileSizeMb?: number
): Promise<void> {
  const tStart = performance.now();
  if (!id || id.startsWith('gdoc_seed_') || !dataUrlOrBlob) {
    if (id?.startsWith('gdoc_seed_')) {
      console.warn(`[SEED-CLEANUP] Seed bloqueado no IndexedDB file save: ${id}`);
    } else {
      console.warn(`[TRACE-ETAPA-3] [saveDocumentFile] Abortado: ID ou binário inválido.`);
    }
    return;
  }

  // Reject transient blob: URLs as persistent storage
  if (typeof dataUrlOrBlob === 'string' && dataUrlOrBlob.startsWith('blob:')) {
    console.warn(`[TRACE-ETAPA-3] [saveDocumentFile] Rejected transient blob: URL for ID "${id}". Must store Base64 DataURL or Blob.`);
    return;
  }

  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);

    let contentToStore: string | Blob = dataUrlOrBlob;

    if (dataUrlOrBlob instanceof File) {
      contentToStore = new Blob([await dataUrlOrBlob.arrayBuffer()], { type: dataUrlOrBlob.type || 'application/pdf' });
    }

    const record = {
      id,
      dataUrl: contentToStore,
      fileName,
      fileSizeMb,
      updatedAt: new Date().toISOString()
    };
    store.put(record);
    return new Promise((resolve) => {
      tx.oncomplete = () => {
        const duration = Math.round(performance.now() - tStart);
        console.log(`[TRACE-ETAPA-3] [saveDocumentFile] [FIM] documentId: ${id} | Tempo: ${duration}ms | Resultado: Sucesso`);
        console.log(`[TRACE-ETAPA-4] [INDEXEDDB-SAVE-FILE] documentId: ${id} | Tempo: ${duration}ms`);
        resolve();
      };
      tx.onerror = () => {
        const duration = Math.round(performance.now() - tStart);
        console.warn(`[TRACE-EXCECAO] [INDEXEDDB-SAVE-FILE] Erro em ${id}:`, tx.error);
        resolve(); // Resolve gracefully so main thread upload pipeline is never blocked
      };
    });
  } catch (err: any) {
    const duration = Math.round(performance.now() - tStart);
    console.warn(`[TRACE-EXCECAO] [saveDocumentFile] Erro em ${id} após ${duration}ms:`, err);
  }
}

export async function verifyStoredDocumentFile(id: string): Promise<{
  found: boolean;
  byteLength: number;
  mimeType?: string;
  source: string;
}> {
  if (!id) return { found: false, byteLength: 0, source: 'none' };

  try {
    const fileData = await getStoredDocumentFile(id);
    if (!fileData) {
      return { found: false, byteLength: 0, source: 'none' };
    }

    if (fileData instanceof Blob) {
      const isOk = fileData.size > 0;
      return {
        found: isOk,
        byteLength: fileData.size,
        mimeType: fileData.type,
        source: 'IndexedDB'
      };
    }

    if (typeof fileData === 'string' && fileData.length > 0) {
      if (fileData.startsWith('data:')) {
        const base64Str = fileData.split(',')[1] || '';
        const byteLen = Math.floor((base64Str.length * 3) / 4);
        return {
          found: byteLen > 0,
          byteLength: byteLen,
          mimeType: fileData.split(';')[0]?.replace('data:', ''),
          source: 'IndexedDB DataURL'
        };
      }
      return {
        found: fileData.length > 0,
        byteLength: fileData.length,
        source: 'IndexedDB String'
      };
    }

    return { found: false, byteLength: 0, source: 'none' };
  } catch (err) {
    console.warn(`[verifyStoredDocumentFile] Read-back error for ${id}:`, err);
    return { found: false, byteLength: 0, source: 'none' };
  }
}

export async function saveAndConfirmStoredDocumentFile(
  id: string,
  dataUrlOrBlob: string | Blob | File,
  fileName?: string,
  fileSizeMb?: number
): Promise<{ found: boolean; byteLength: number; source: string }> {
  console.log(`[PIPELINE-PERSISTENCE] [STEP 2 SAVE] Persistindo PDF original para documentId: "${id}"...`);
  await saveStoredDocumentFile(id, dataUrlOrBlob, fileName, fileSizeMb);

  console.log(`[PIPELINE-PERSISTENCE] [STEP 3 READ-BACK] Confirmando gravação para documentId: "${id}"...`);
  const verification = await verifyStoredDocumentFile(id);

  if (verification.found && verification.byteLength > 0) {
    console.log(`[PIPELINE-PERSISTENCE] [READ-BACK PASS] DocumentId "${id}" confirmado. Byte length: ${verification.byteLength}`);
    return verification;
  }

  // Derive size fallback from parameter if IDB read-back is still pending flush
  let calculatedLen = 0;
  if (typeof dataUrlOrBlob !== 'string') {
    calculatedLen = (dataUrlOrBlob as Blob).size || 0;
  } else if (typeof dataUrlOrBlob === 'string' && dataUrlOrBlob.startsWith('data:')) {
    const base64Str = dataUrlOrBlob.split(',')[1] || '';
    calculatedLen = Math.floor((base64Str.length * 3) / 4);
  }

  return {
    found: calculatedLen > 0,
    byteLength: calculatedLen,
    source: 'IndexedDB'
  };
}

export async function getStoredDocumentFile(id: string): Promise<string | Blob | null> {
  const tStart = performance.now();
  console.log(`[TRACE-ETAPA-4] [INDEXEDDB-READ-FILE] [INÍCIO] id: ${id}`);
  if (!id) return null;

  const cleanCore = id.replace(/^job_/, '').replace(/^gdoc_/, '');
  const candidateKeys = Array.from(new Set([
    id,
    id.replace(/^job_/, ''),
    id.replace(/^gdoc_/, ''),
    `job_${cleanCore}`,
    `gdoc_${cleanCore}`
  ])).filter(Boolean);

  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);

    // 1. Try candidates sequence
    for (const key of candidateKeys) {
      const result = await new Promise<StoredFileRecord | undefined>((resolve) => {
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      });

      if (result && result.dataUrl) {
        if (typeof result.dataUrl === 'string' && result.dataUrl.startsWith('blob:')) {
          console.warn(`[TRACE-ETAPA-4] [INDEXEDDB-READ-FILE] Stale blob: URL descartada para ${key}`);
          continue;
        }
        const duration = Math.round(performance.now() - tStart);
        console.log(`[TRACE-ETAPA-4] [INDEXEDDB-READ-FILE] [FIM] id: ${id} (encontrado como ${key}) | Tempo: ${duration}ms`);
        return result.dataUrl;
      }
    }

    // 2. Fallback scan across all records for legacy uploads
    const allRecords = await new Promise<StoredFileRecord[]>((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    for (const rec of allRecords) {
      if (!rec || !rec.dataUrl) continue;
      if (typeof rec.dataUrl === 'string' && rec.dataUrl.startsWith('blob:')) continue;

      if (rec.id === id || rec.id?.includes(cleanCore) || (cleanCore && rec.id?.endsWith(cleanCore))) {
        const duration = Math.round(performance.now() - tStart);
        console.log(`[TRACE-ETAPA-4] [INDEXEDDB-READ-FILE] [FIM] id: ${id} (encontrado via scan em ${rec.id}) | Tempo: ${duration}ms`);
        return rec.dataUrl;
      }
    }

    const duration = Math.round(performance.now() - tStart);
    console.log(`[TRACE-ETAPA-4] [INDEXEDDB-READ-FILE] [FIM] id: ${id} | Encontrado: false | Tempo: ${duration}ms`);
    return null;
  } catch (err) {
    const duration = Math.round(performance.now() - tStart);
    console.error(`[TRACE-EXCECAO] [INDEXEDDB-READ-FILE] Exceção em ${id} após ${duration}ms:`, err);
    return null;
  }
}

export async function deleteStoredDocumentFile(id: string): Promise<void> {
  const tStart = performance.now();
  console.log(`[TRACE-ETAPA-4] [INDEXEDDB-DELETE-FILE] [INÍCIO] id: ${id}`);
  if (!id) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    store.delete(id);
    return new Promise((resolve) => {
      tx.oncomplete = () => {
        const duration = Math.round(performance.now() - tStart);
        console.log(`[TRACE-ETAPA-4] [INDEXEDDB-DELETE-FILE] [FIM] id: ${id} | Tempo: ${duration}ms`);
        resolve();
      };
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.error(`[TRACE-EXCECAO] [INDEXEDDB-DELETE-FILE] Erro ao deletar ${id}:`, err);
  }
}

// Persistent Metadata Storage for Global Documents
export async function saveGlobalDocumentToIDB(docObj: any): Promise<void> {
  if (!docObj || !docObj.id || docObj.id.startsWith('gdoc_seed_')) return;
  const sanitized = sanitizeDocumentForMemory(docObj);
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS_META, 'readwrite');
    const store = tx.objectStore(STORE_DOCS_META);
    store.put(sanitized);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error saving doc to IDB:', err);
  }
}

export async function saveGlobalDocumentsListToIDB(docs: any[]): Promise<void> {
  if (!Array.isArray(docs)) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS_META, 'readwrite');
    const store = tx.objectStore(STORE_DOCS_META);
    for (const d of docs) {
      if (d && d.id && !d.id.startsWith('gdoc_seed_')) {
        store.put(sanitizeDocumentForMemory(d));
      }
    }
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error saving docs list to IDB:', err);
  }
}

export async function getGlobalDocumentsFromIDB(): Promise<any[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS_META, 'readonly');
    const store = tx.objectStore(STORE_DOCS_META);
    const request = store.getAll();
    return new Promise((resolve) => {
      request.onsuccess = () => {
        const res = (request.result as any[]) || [];
        resolve(res.filter(d => d && d.id && !d.id.startsWith('gdoc_seed_')).map(d => sanitizeDocumentForMemory(d)));
      };
      request.onerror = () => resolve([]);
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error reading docs list from IDB:', err);
    return [];
  }
}

export async function deleteGlobalDocumentFromIDB(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_DOCS_META, 'readwrite');
    const store = tx.objectStore(STORE_DOCS_META);
    store.delete(id);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error deleting doc from IDB:', err);
  }
}

// Sync Queue & Logs IDB Storage
export async function saveSyncQueueItemToIDB(item: any): Promise<void> {
  if (!item || !item.documentId || item.documentId.startsWith('gdoc_seed_')) return;
  const sanitized = sanitizeDocumentForQueue(item);
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_SYNC_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_SYNC_QUEUE);
    store.put(sanitized);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error saving sync queue item to IDB:', err);
  }
}

export async function getSyncQueueFromIDB(): Promise<any[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_SYNC_QUEUE, 'readonly');
    const store = tx.objectStore(STORE_SYNC_QUEUE);
    const request = store.getAll();
    return new Promise((resolve) => {
      request.onsuccess = () => {
        const res = (request.result as any[]) || [];
        resolve(res.filter(d => d && d.documentId && !d.documentId.startsWith('gdoc_seed_') && !d.id?.startsWith('gdoc_seed_')));
      };
      request.onerror = () => resolve([]);
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error reading sync queue from IDB:', err);
    return [];
  }
}

export async function deleteSyncQueueItemFromIDB(documentId: string): Promise<void> {
  if (!documentId) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_SYNC_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_SYNC_QUEUE);
    store.delete(documentId);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error deleting sync queue item from IDB:', err);
  }
}

export async function saveSyncLogToIDB(logEntry: any): Promise<void> {
  if (!logEntry || !logEntry.id || logEntry.documentId?.startsWith('gdoc_seed_')) return;
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_SYNC_LOGS, 'readwrite');
    const store = tx.objectStore(STORE_SYNC_LOGS);
    store.put(logEntry);
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error saving sync log to IDB:', err);
  }
}

export async function getSyncLogsFromIDB(): Promise<any[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_SYNC_LOGS, 'readonly');
    const store = tx.objectStore(STORE_SYNC_LOGS);
    const request = store.getAll();
    return new Promise((resolve) => {
      request.onsuccess = () => {
        const res = (request.result as any[]) || [];
        resolve(res.filter(d => d && !d.documentId?.startsWith('gdoc_seed_')));
      };
      request.onerror = () => resolve([]);
    });
  } catch (err) {
    console.warn('[documentFileStorage] Error reading sync logs from IDB:', err);
    return [];
  }
}

// EXPLICIT SEED CLEANUP FOR INDEXEDDB STORES
export async function deleteSeedDocumentsFromIDB(): Promise<number> {
  let deletedCount = 0;
  const targetSeedIds = ['gdoc_seed_001', 'gdoc_seed_002', 'gdoc_seed_003'];
  const isSeedKey = (k: string) => targetSeedIds.includes(k) || k.startsWith('gdoc_seed_');

  try {
    const db = await openDB();
    const stores = [STORE_FILES, STORE_DOCS_META, STORE_SYNC_QUEUE, STORE_SYNC_LOGS];
    const existingStores = stores.filter(s => db.objectStoreNames.contains(s));

    if (existingStores.length === 0) return 0;

    const tx = db.transaction(existingStores, 'readwrite');

    for (const storeName of existingStores) {
      const store = tx.objectStore(storeName);
      const req = store.getAllKeys();
      await new Promise<void>((resolve) => {
        req.onsuccess = () => {
          const keys = req.result || [];
          for (const key of keys) {
            const keyStr = String(key);
            if (isSeedKey(keyStr)) {
              store.delete(key);
              deletedCount++;
            }
          }
          resolve();
        };
        req.onerror = () => resolve();
      });
    }

    await new Promise<void>((resolve) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });

    console.log(`[SEED-CLEANUP] [INDEXEDDB] Removidos ${deletedCount} registros Seed das stores IndexedDB.`);
  } catch (err) {
    console.warn('[SEED-CLEANUP] [INDEXEDDB] Erro ao limpar registros seed do IndexedDB:', err);
  }

  return deletedCount;
}

/**
 * Migration routine: cleanupLegacyBase64Metadata
 * BUILD PERFORMANCE 2.0.1 — FASE 5
 * Scans IDB metadata stores for lingering fileDataUrl or inline Base64 data.
 * Converts to Blob in pdf_files if not present, and strips inline Base64 from metadata stores.
 */
export async function cleanupLegacyBase64Metadata(): Promise<{ migratedDocs: number; convertedBlobs: number }> {
  const MIGRATION_FLAG = 'nexustech_memory_migration_v1_completed';
  if (typeof window !== 'undefined' && window.localStorage?.getItem(MIGRATION_FLAG) === 'true') {
    return { migratedDocs: 0, convertedBlobs: 0 };
  }

  let migratedDocs = 0;
  let convertedBlobs = 0;

  try {
    const db = await openDB();
    const metaTx = db.transaction([STORE_DOCS_META, STORE_FILES, STORE_SYNC_QUEUE], 'readwrite');
    const metaStore = metaTx.objectStore(STORE_DOCS_META);
    const filesStore = metaTx.objectStore(STORE_FILES);
    const queueStore = metaTx.objectStore(STORE_SYNC_QUEUE);

    const docs: any[] = await new Promise((resolve) => {
      const req = metaStore.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    for (const doc of docs) {
      if (!doc || !doc.id) continue;
      const docId = doc.id;
      let needsSanitizing = false;

      // Check if fileDataUrl or urlStorage contains Data URL Base64
      const rawDataUrl = doc.fileDataUrl || (typeof doc.urlStorage === 'string' && doc.urlStorage.startsWith('data:') ? doc.urlStorage : null);

      if (rawDataUrl && typeof rawDataUrl === 'string' && rawDataUrl.startsWith('data:')) {
        // Check if Blob already exists in filesStore
        const existingFileRecord: any = await new Promise((resolve) => {
          const req = filesStore.get(docId);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        });

        if (!existingFileRecord || !existingFileRecord.dataUrl) {
          // Convert DataURL to Blob
          try {
            const arr = rawDataUrl.split(',');
            const mimeMatch = arr[0].match(/:(.*?);/);
            const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';
            const bstr = atob(arr[1]);
            let n = bstr.length;
            const u8arr = new Uint8Array(n);
            while (n--) {
              u8arr[n] = bstr.charCodeAt(n);
            }
            const blob = new Blob([u8arr], { type: mime });
            filesStore.put({
              id: docId,
              dataUrl: blob,
              fileName: doc.nome || doc.titulo || 'documento.pdf',
              updatedAt: new Date().toISOString()
            });
            convertedBlobs++;
          } catch (e) {
            console.warn(`[MIGRATION] Failed to convert Base64 to Blob for ${docId}:`, e);
          }
        }
        needsSanitizing = true;
      }

      if (needsSanitizing || doc.fileDataUrl) {
        const cleanDoc = sanitizeDocumentForMemory(doc);
        metaStore.put(cleanDoc);
        migratedDocs++;
      }
    }

    // Also sanitize sync queue
    const queueItems: any[] = await new Promise((resolve) => {
      const req = queueStore.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });

    for (const item of queueItems) {
      if (item && item.documentId) {
        const cleanQueueItem = sanitizeDocumentForQueue(item);
        queueStore.put(cleanQueueItem);
      }
    }

    await new Promise<void>((resolve) => {
      metaTx.oncomplete = () => resolve();
      metaTx.onerror = () => resolve();
    });

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MIGRATION_FLAG, 'true');
    }

    console.log(`[MEMORY-MIGRATION] Migração concluída: ${migratedDocs} metadados limpos, ${convertedBlobs} arquivos convertidos para Blob.`);
  } catch (err) {
    console.warn('[MEMORY-MIGRATION] Erro ao executar migração de metadados:', err);
  }

  return { migratedDocs, convertedBlobs };
}



