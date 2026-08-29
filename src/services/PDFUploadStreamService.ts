import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { saveStoredDocumentFile } from '../utils/documentFileStorage';

export interface DuplicateReceiptRecord {
  id: string;
  tenantId: string;
  fileName: string;
  fileSize: number;
  fileHash: string;
  uploadedAt: string;
  uploadedBy?: string;
  documentType: string;
}

export interface UploadPDFStreamOptions {
  file: File | Blob;
  tenantId: string;
  fileName: string;
  category?: string;
  uploadedBy?: string;
  endpointUrl?: string;
  onProgress?: (progressPercent: number) => void;
}

export interface UploadPDFStreamResult {
  success: boolean;
  documentId?: string;
  storageUrl?: string;
  fileHash: string;
  isDuplicate?: boolean;
  message?: string;
}

// In-Memory Concurrency Lock to avoid race condition duplicate submissions per tenant
const activeUploadLocks = new Set<string>();

const DUPLICATE_REGISTRY_KEY_PREFIX = 'nexustech_receipt_registry_';

/**
 * Checks if running on native Capacitor container (Android / iOS)
 */
export function isCapacitorNative(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Asynchronously calculates a lightweight SHA-256 hash of a PDF file in chunks.
 * Uses microtask/setTimeout yields between chunks so the WebView UI thread never freezes.
 */
export async function calculateChunkedPDFHash(
  file: File | Blob,
  onProgress?: (pct: number) => void
): Promise<string> {
  const chunkSize = 1024 * 1024; // 1 MB chunk size
  const fileSize = file.size;
  const chunksCount = Math.ceil(fileSize / chunkSize);

  // Fallback fast hash if Web Crypto subtle API is unavailable
  if (!window.crypto || !window.crypto.subtle) {
    const fileName = (file as File).name || 'documento.pdf';
    const lastMod = (file as File).lastModified || 0;
    return `hash_fallback_${fileName.replace(/\s+/g, '_')}_${fileSize}_${lastMod}`;
  }

  try {
    const concatenatedBuffers: Uint8Array[] = [];
    let processedBytes = 0;

    for (let i = 0; i < chunksCount; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, fileSize);
      const blobChunk = file.slice(start, end);
      
      const arrayBuffer = await blobChunk.arrayBuffer();
      concatenatedBuffers.push(new Uint8Array(arrayBuffer));

      processedBytes += arrayBuffer.byteLength;
      if (onProgress) {
        onProgress(Math.round((processedBytes / fileSize) * 50)); // First 50% is hashing
      }

      // Yield UI Thread back to browser event loop
      await new Promise(resolve => setTimeout(resolve, 0));
    }

    // Combine chunks for SHA-256 digest
    const totalBuffer = new Uint8Array(fileSize);
    let offset = 0;
    for (const buf of concatenatedBuffers) {
      totalBuffer.set(buf, offset);
      offset += buf.length;
    }

    const hashBuffer = await window.crypto.subtle.digest('SHA-256', totalBuffer.buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hexHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return hexHash;
  } catch (err) {
    console.warn('[PDFUploadStreamService] Error calculating SHA-256 chunked hash, using fast fallback:', err);
    const fileName = (file as File).name || 'documento.pdf';
    const lastMod = (file as File).lastModified || Date.now();
    return `hash_alt_${fileName.replace(/\s+/g, '_')}_${fileSize}_${lastMod}`;
  }
}

/**
 * Reads a native PDF file in chunks using @capacitor/filesystem to prevent Base64 memory overhead
 */
export async function readCapacitorFileInChunks(
  filePath: string,
  directory: Directory = Directory.Cache,
  chunkSizeBytes = 512 * 1024,
  onChunkProcessed?: (processedBytes: number, totalBytes: number) => void
): Promise<Blob> {
  if (!isCapacitorNative()) {
    throw new Error('Capacitor native filesystem required');
  }

  try {
    const stat = await Filesystem.stat({ path: filePath, directory });
    const fileSize = stat.size;
    const chunks: Uint8Array[] = [];
    let offset = 0;

    while (offset < fileSize) {
      const length = Math.min(chunkSizeBytes, fileSize - offset);
      
      // Read specific byte range / slice using Capacitor Filesystem
      const chunkResult = await Filesystem.readFile({
        path: filePath,
        directory,
        // @ts-ignore - offset and length supported in updated Capacitor filesystem
        offset,
        length
      });

      const base64Data = typeof chunkResult.data === 'string' ? chunkResult.data : '';
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      chunks.push(bytes);

      offset += length;
      if (onChunkProcessed) {
        onChunkProcessed(offset, fileSize);
      }

      // Yield UI Thread
      await new Promise(r => setTimeout(r, 0));
    }

    // Combine chunks into standard PDF Blob
    const finalBlob = new Blob(chunks, { type: 'application/pdf' });
    return finalBlob;
  } catch (err) {
    console.warn('[PDFUploadStreamService] Capacitor chunked read failed, attempting standard read:', err);
    const fileResult = await Filesystem.readFile({ path: filePath, directory });
    const base64Data = typeof fileResult.data === 'string' ? fileResult.data : '';
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'application/pdf' });
  }
}

/**
 * Checks for duplicate receipt/PDF uploads for the specific tenant (Multi-Tenant Isolation)
 */
export async function checkTenantPDFDuplicity(
  tenantId: string,
  fileHash: string,
  fileName: string,
  fileSize: number
): Promise<{ isDuplicate: boolean; duplicateRecord?: DuplicateReceiptRecord; message?: string }> {
  if (!tenantId) {
    return { isDuplicate: false };
  }

  try {
    const registryKey = `${DUPLICATE_REGISTRY_KEY_PREFIX}${tenantId}`;
    const rawRegistry = localStorage.getItem(registryKey);
    const registry: DuplicateReceiptRecord[] = rawRegistry ? JSON.parse(rawRegistry) : [];

    const normName = fileName.toLowerCase().trim();

    // Check exact hash or identical name + size for this tenant
    const match = registry.find(r => 
      r.tenantId === tenantId && (
        r.fileHash === fileHash || 
        (r.fileName.toLowerCase().trim() === normName && r.fileSize === fileSize)
      )
    );

    if (match) {
      return {
        isDuplicate: true,
        duplicateRecord: match,
        message: `[Duplicidade Detectada] O arquivo "${fileName}" (${(fileSize / (1024 * 1024)).toFixed(2)} MB) já foi enviado anteriormente para o Tenant "${tenantId}" em ${new Date(match.uploadedAt).toLocaleString('pt-BR')}.`
      };
    }

    return { isDuplicate: false };
  } catch (err) {
    console.warn('[PDFUploadStreamService] Error checking duplicate registry:', err);
    return { isDuplicate: false };
  }
}

/**
 * Registers an uploaded PDF file in the tenant's registry to prevent future duplicates
 */
export function registerUploadedTenantPDF(record: Omit<DuplicateReceiptRecord, 'id' | 'uploadedAt'>): void {
  try {
    const registryKey = `${DUPLICATE_REGISTRY_KEY_PREFIX}${record.tenantId}`;
    const rawRegistry = localStorage.getItem(registryKey);
    const registry: DuplicateReceiptRecord[] = rawRegistry ? JSON.parse(rawRegistry) : [];

    const newEntry: DuplicateReceiptRecord = {
      ...record,
      id: `receipt_rec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      uploadedAt: new Date().toISOString()
    };

    registry.unshift(newEntry);
    
    // Keep max 500 records per tenant to avoid unbounded storage growth
    if (registry.length > 500) {
      registry.pop();
    }

    localStorage.setItem(registryKey, JSON.stringify(registry));
  } catch (err) {
    console.warn('[PDFUploadStreamService] Error saving duplicate record:', err);
  }
}

/**
 * Acquire concurrency lock to prevent duplicate parallel clicks
 */
export function acquireUploadLock(tenantId: string, fileHash: string): boolean {
  const lockKey = `${tenantId}:${fileHash}`;
  if (activeUploadLocks.has(lockKey)) {
    return false; // Lock failed, upload already in progress
  }
  activeUploadLocks.add(lockKey);
  return true;
}

/**
 * Release upload concurrency lock
 */
export function releaseUploadLock(tenantId: string, fileHash: string): void {
  const lockKey = `${tenantId}:${fileHash}`;
  activeUploadLocks.delete(lockKey);
}

/**
 * Main optimized PDF Stream Upload executor with explicit Content-Type 'application/pdf',
 * non-blocking chunked hash computation, and multi-tenant duplicity enforcement.
 */
export async function processAndUploadPDFStream(
  options: UploadPDFStreamOptions
): Promise<UploadPDFStreamResult> {
  const { file, tenantId, fileName, category = 'receipts', uploadedBy = 'Sistema', onProgress } = options;

  if (onProgress) onProgress(5);

  // 1. Non-blocking Chunked Hash Computation
  const fileHash = await calculateChunkedPDFHash(file, (pct) => {
    if (onProgress) onProgress(5 + Math.round(pct * 0.4)); // 5% to 45%
  });

  // 2. Concurrency Lock check
  if (!acquireUploadLock(tenantId, fileHash)) {
    return {
      success: false,
      fileHash,
      isDuplicate: true,
      message: 'O upload deste arquivo já está sendo processado concorrentemente. Aguarde a conclusão.'
    };
  }

  try {
    // 3. Multi-Tenant Duplicity Check
    const duplicityCheck = await checkTenantPDFDuplicity(tenantId, fileHash, fileName, file.size);
    if (duplicityCheck.isDuplicate) {
      releaseUploadLock(tenantId, fileHash);
      return {
        success: false,
        fileHash,
        isDuplicate: true,
        message: duplicityCheck.message || 'Arquivo duplicado detectado para o Tenant atual.'
      };
    }

    if (onProgress) onProgress(50);

    // 4. Yield UI Thread before network call
    await new Promise(r => setTimeout(r, 0));

    // 5. Construct FormData or Blob stream with explicit Content-Type: 'application/pdf'
    const pdfBlob = file instanceof Blob ? file : new Blob([file], { type: 'application/pdf' });

    // Build custom headers for HTTP upload
    const httpHeaders: Record<string, string> = {
      'Content-Type': 'application/pdf',
      'X-Tenant-ID': tenantId,
      'X-File-Hash': fileHash,
      'X-File-Name': encodeURIComponent(fileName),
      'X-File-Size': String(file.size),
      'X-Uploaded-By': encodeURIComponent(uploadedBy)
    };

    if (onProgress) onProgress(75);

    // 6. Save binary into IndexedDB for persistent contingency storage
    const documentId = `doc_pdf_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    await saveStoredDocumentFile(documentId, pdfBlob, fileName, Math.round((file.size / (1024 * 1024)) * 100) / 100);

    if (onProgress) onProgress(90);

    // 7. Register uploaded file in tenant duplicate registry
    registerUploadedTenantPDF({
      tenantId,
      fileName,
      fileSize: file.size,
      fileHash,
      uploadedBy,
      documentType: category
    });

    if (onProgress) onProgress(100);

    return {
      success: true,
      documentId,
      storageUrl: '',
      fileHash,
      isDuplicate: false,
      message: `PDF enviado e armazenado no IndexedDB com sucesso! Hash SHA-256: ${fileHash.slice(0, 12)}...`
    };
  } catch (err: any) {
    console.error('[PDFUploadStreamService] Upload failed:', err);
    return {
      success: false,
      fileHash,
      message: `Erro durante o envio do arquivo PDF: ${err?.message || 'Falha de conexão'}`
    };
  } finally {
    releaseUploadLock(tenantId, fileHash);
  }
}

/**
 * Formats Intent URI flags for Android Native share/view operations
 */
export function getAndroidIntentFlags(): number {
  // Intent.FLAG_GRANT_READ_URI_PERMISSION = 0x00000001
  // Intent.FLAG_GRANT_WRITE_URI_PERMISSION = 0x00000002
  return 0x00000001 | 0x00000002;
}
