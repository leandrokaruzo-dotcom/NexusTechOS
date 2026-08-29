import { DiagnosisResult, VisualResultMeta } from '../types/nexusAiSpecialist';

export const VISUAL_ANALYSIS_CACHE_SCHEMA_VERSION = 'v5_canonical_visual_result';
export const VISUAL_DIAGNOSIS_RESULT_SCHEMA_VERSION = 'v5_canonical_visual_result';

export interface VisualCacheEntry {
  imageFingerprint?: string;
  companyId: string;
  schemaVersion: string;
  modelCodeNormalized: string;
  result: DiagnosisResult;
  createdAt: number;
}

export type VisualCacheMissReason =
  | 'EXACT_MATCH'
  | 'MISS'
  | 'INVALID_RESULT'
  | 'VERSION_MISMATCH'
  | 'IMAGE_MISMATCH'
  | 'TENANT_MISMATCH'
  | 'EXPIRED';

export interface VisualCacheLookupResult {
  hit: boolean;
  result: DiagnosisResult | null;
  reason: VisualCacheMissReason;
  fingerprint?: string;
}

export class VisualAnalysisCacheService {
  private static memoryCache: Map<string, VisualCacheEntry> = new Map();
  // 24 hours TTL for valid visual cache
  private static readonly TTL_MS = 24 * 60 * 60 * 1000;

  /**
   * Canonical normalizer for Visual Diagnosis Result.
   * Enforces provenance metadata (_resultMeta) and ensures visual objects & markings are structured.
   */
  public static normalizeVisualDiagnosisResult(
    raw: any,
    source: 'API' | 'VISUAL_CACHE' | 'OFFLINE_CACHE',
    imageFingerprint: string = 'no_img'
  ): DiagnosisResult | null {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const safeFingerprint = imageFingerprint || 'no_img';

    // Clone to prevent mutating input objects
    const normalized: DiagnosisResult = {
      ...raw,
      brand: raw.brand ?? null,
      model: raw.model ?? null,
      type: typeof raw.type === 'string' && raw.type.trim() ? raw.type.trim() : 'Equipamento Técnico',
      description: typeof raw.description === 'string' ? raw.description : (raw.iaSummary || ''),
    };

    // Normalize visualObjects array
    if (Array.isArray(raw.visualObjects)) {
      normalized.visualObjects = raw.visualObjects.map((obj: any) => {
        if (typeof obj === 'string') {
          return {
            label: obj.trim().toUpperCase(),
            confidence: 'Média',
            visibleEvidence: `Objeto visual identificado: ${obj}`
          };
        }
        if (obj && typeof obj === 'object') {
          return {
            ...obj,
            label: (obj.label || '').trim().toUpperCase(),
            confidence: obj.confidence || 'Média'
          };
        }
        return null;
      }).filter(Boolean);
    } else {
      normalized.visualObjects = [];
    }

    // Normalize visibleMarkings array
    if (Array.isArray(raw.visibleMarkings)) {
      normalized.visibleMarkings = raw.visibleMarkings.map((m: any) => {
        if (typeof m === 'string') {
          return {
            text: m.trim(),
            normalizedText: m.trim().toUpperCase(),
            classification: 'IDENTIFIER',
            confidence: 'Média'
          };
        }
        if (m && typeof m === 'object' && m.text) {
          return {
            ...m,
            text: String(m.text).trim(),
            normalizedText: (m.normalizedText || m.text).trim().toUpperCase()
          };
        }
        return null;
      }).filter(Boolean);
    } else {
      normalized.visibleMarkings = [];
    }

    // Set canonical provenance metadata
    const meta: VisualResultMeta = {
      source,
      imageFingerprint: safeFingerprint,
      schemaVersion: VISUAL_DIAGNOSIS_RESULT_SCHEMA_VERSION,
      createdAt: Date.now()
    };
    normalized._resultMeta = meta;

    return normalized;
  }

  /**
   * Sanitizes base64 string to normalize headers and whitespaces
   */
  public static sanitizeImageBase64(raw: string): string {
    if (!raw) return '';
    let sanitized = raw.trim();
    if (sanitized.includes(',')) {
      sanitized = sanitized.split(',')[1] || '';
    }
    return sanitized.replace(/\s+/g, '');
  }

  /**
   * Generates a deterministic SHA-256 fingerprint from image data
   */
  public static async computeImageFingerprint(imageDataOrBase64: string): Promise<string> {
    const cleanBase64 = this.sanitizeImageBase64(imageDataOrBase64);
    if (!cleanBase64) return 'no_img';

    try {
      // Browser Web Crypto API or Node 18+ Web Crypto API
      if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
        const encoder = new TextEncoder();
        const data = encoder.encode(cleanBase64);
        const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {
      console.warn('[VISUAL CACHE] SubtleCrypto indisponível, usando fallback determinístico:', e);
    }

    // Deterministic fallback hashing if SubtleCrypto is unavailable
    let h1 = 0xdeadbeef ^ 0;
    let h2 = 0x41c6ce57 ^ 0;
    for (let i = 0; i < cleanBase64.length; i++) {
      const ch = cleanBase64.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return `fb_${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0')}`;
  }

  /**
   * Normalizes search code or model query
   */
  public static normalizeModelCode(code?: string): string {
    if (!code) return 'no_code';
    const trimmed = code.trim().toUpperCase();
    if (trimmed === 'ETIQUETA ESCANEADA' || trimmed === 'ETIQUETA' || !trimmed) {
      return 'no_code';
    }
    return trimmed;
  }

  /**
   * Constructs the structured cache key:
   * visual-analysis:{companyId}:{imageFingerprint}:{normalizedModelCode}:{schemaVersion}
   */
  public static buildCacheKey(
    companyId: string,
    imageFingerprint: string,
    modelCode?: string
  ): string {
    const safeCompany = companyId || 'default';
    const safeFp = imageFingerprint || 'no_img';
    const safeCode = this.normalizeModelCode(modelCode);
    return `visual-analysis:${safeCompany}:${safeFp}:${safeCode}:${VISUAL_ANALYSIS_CACHE_SCHEMA_VERSION}`;
  }

  /**
   * Validates if a cached result contains minimum valid renderable technical structure
   */
  public static validateCachedVisualResult(result: any): boolean {
    if (!result || typeof result !== 'object') {
      return false;
    }

    // Must have a valid type or identificationStatus
    if (typeof result.type !== 'string' || !result.type.trim()) {
      return false;
    }

    // Must have description or summary or guidance
    const hasSummary = (typeof result.description === 'string' && result.description.trim().length > 0) ||
                        (typeof result.iaSummary === 'string' && result.iaSummary.trim().length > 0) ||
                        (typeof result.missingEvidenceGuidance === 'string' && result.missingEvidenceGuidance.trim().length > 0);
    if (!hasSummary) {
      return false;
    }

    // Must have technical data (objects, markings, components, faults or generalInfo)
    const hasTechnicalData = (Array.isArray(result.visualObjects) && result.visualObjects.length > 0) ||
                             (Array.isArray(result.visibleMarkings) && result.visibleMarkings.length > 0) ||
                             Array.isArray(result.components) ||
                             Array.isArray(result.boards) ||
                             Array.isArray(result.frequentFaults) ||
                             Array.isArray(result.commonFaults) ||
                             Array.isArray(result.errorCodes) ||
                             (result.generalInfo && typeof result.generalInfo === 'object') ||
                             !!result.missingEvidenceGuidance;

    return hasTechnicalData;
  }

  /**
   * Looks up the cache with strict multi-factor verification
   */
  public static getCachedResult(
    companyId: string,
    imageFingerprint: string,
    modelCode?: string
  ): VisualCacheLookupResult {
    const key = this.buildCacheKey(companyId, imageFingerprint, modelCode);
    const entry = this.memoryCache.get(key);

    const safeCompany = companyId || 'default';
    const safeFp = imageFingerprint || 'no_img';
    const safeCode = this.normalizeModelCode(modelCode);

    if (!entry) {
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'MISS');
      return { hit: false, result: null, reason: 'MISS', fingerprint: safeFp };
    }

    // 1. Tenant match validation
    if (entry.companyId !== safeCompany) {
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'TENANT_MISMATCH');
      return { hit: false, result: null, reason: 'TENANT_MISMATCH', fingerprint: safeFp };
    }

    // 2. Schema version match validation
    if (entry.schemaVersion !== VISUAL_ANALYSIS_CACHE_SCHEMA_VERSION) {
      this.memoryCache.delete(key);
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'VERSION_MISMATCH');
      return { hit: false, result: null, reason: 'VERSION_MISMATCH', fingerprint: safeFp };
    }

    // 3. Image fingerprint match validation
    if (safeFp !== 'no_img' && entry.imageFingerprint !== safeFp) {
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'IMAGE_MISMATCH');
      return { hit: false, result: null, reason: 'IMAGE_MISMATCH', fingerprint: safeFp };
    }

    // 4. Expiration check
    if (Date.now() - entry.createdAt > this.TTL_MS) {
      this.memoryCache.delete(key);
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'EXPIRED');
      return { hit: false, result: null, reason: 'EXPIRED', fingerprint: safeFp };
    }

    // 5. Technical payload validation
    if (!this.validateCachedVisualResult(entry.result)) {
      this.memoryCache.delete(key);
      this.logRuntimeDiagnostic(safeFp, safeCompany, false, 'INVALID_RESULT');
      return { hit: false, result: null, reason: 'INVALID_RESULT', fingerprint: safeFp };
    }

    this.logRuntimeDiagnostic(safeFp, safeCompany, true, 'EXACT_MATCH');
    return {
      hit: true,
      result: entry.result,
      reason: 'EXACT_MATCH',
      fingerprint: safeFp
    };
  }

  /**
   * Saves a valid visual diagnosis result into the smart cache
   */
  public static setCachedResult(
    companyId: string,
    imageFingerprint: string,
    result: DiagnosisResult,
    modelCode?: string
  ): boolean {
    if (!this.validateCachedVisualResult(result)) {
      console.warn('[VISUAL CACHE] Tentativa de salvar resultado inválido no cache abortada.');
      return false;
    }

    const safeCompany = companyId || 'default';
    const safeFp = imageFingerprint || 'no_img';
    const safeCode = this.normalizeModelCode(modelCode);
    const key = this.buildCacheKey(companyId, imageFingerprint, modelCode);

    const entry: VisualCacheEntry = {
      imageFingerprint: safeFp,
      companyId: safeCompany,
      schemaVersion: VISUAL_ANALYSIS_CACHE_SCHEMA_VERSION,
      modelCodeNormalized: safeCode,
      result,
      createdAt: Date.now()
    };

    this.memoryCache.set(key, entry);
    return true;
  }

  /**
   * Clears in-memory cache for a specific company or clears entirely (for tests)
   */
  public static clearMemoryCache(companyId?: string): void {
    if (!companyId) {
      this.memoryCache.clear();
      return;
    }
    for (const [key, entry] of this.memoryCache.entries()) {
      if (entry.companyId === companyId) {
        this.memoryCache.delete(key);
      }
    }
  }

  /**
   * Runtime diagnostic logger (omits base64 image data)
   */
  private static logRuntimeDiagnostic(
    fingerprint: string,
    companyId: string,
    cacheHit: boolean,
    reason: VisualCacheMissReason
  ): void {
    const shortFp = fingerprint.length > 16 ? `${fingerprint.substring(0, 16)}...` : fingerprint;
    console.log(`[VISUAL CACHE]
fingerprint: ${shortFp}
companyId: ${companyId}
schemaVersion: ${VISUAL_ANALYSIS_CACHE_SCHEMA_VERSION}
cacheHit: ${cacheHit}
reason: ${reason}`);
  }
}
