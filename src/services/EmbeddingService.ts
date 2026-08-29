import { EmbeddingResponse, BatchEmbeddingResponse } from '../types/hybridSearch';

const EMBEDDING_CACHE_KEY = 'nexustech_embeddings_cache_v1';
const EMBEDDING_MODEL_NAME = 'gemini-embedding-2-preview';

// In-memory LRU-like cache
const memoryEmbeddingCache = new Map<string, number[]>();

/**
 * Computes cosine similarity between two numeric vectors.
 * Returns a value between -1.0 and 1.0 (typically 0.0 to 1.0 for normalized embeddings).
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0) return 0;

  // Handle vectors of different lengths safely by comparing up to the minimum length
  const len = Math.min(vecA.length, vecB.length);
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < len; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  // Account for remaining tail if any
  for (let i = len; i < vecA.length; i++) {
    normA += vecA[i] * vecA[i];
  }
  for (let i = len; i < vecB.length; i++) {
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, (similarity + 1) / 2)); // Map to [0, 1] range for unified ranking
}

/**
 * Normalizes a vector to unit length (L2 norm = 1).
 */
export function normalizeVector(vec: number[]): number[] {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;
  return vec.map(v => v / norm);
}

/**
 * Generates a simple hash string from input text for caching purposes.
 */
function hashText(text: string): string {
  let hash = 0;
  const clean = text.trim().toLowerCase();
  for (let i = 0; i < clean.length; i++) {
    const char = clean.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0; // Convert to 32bit integer
  }
  return `emb_${Math.abs(hash).toString(36)}_${clean.length}`;
}

/**
 * Deterministic Semantic Feature Hash Embedding (Offline / Fallback Vector Generator)
 * Produces a normalized 128-dimensional dense vector representing semantic and lexical features
 * of technical line-white maintenance documents and queries.
 */
export function generateDeterministicLocalEmbedding(text: string, dimensions = 128): number[] {
  const vector = new Array(dimensions).fill(0);
  const normalizedText = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // 1. Domain-specific technical dictionary weights
  const domainWeights: Record<string, number> = {
    // Brands
    brastemp: 2.5, consul: 2.5, electrolux: 2.5, samsung: 2.5, lg: 2.5, midea: 2.2, carrier: 2.2, panasonic: 2.2,
    // Equipment
    lavadora: 2.0, refrigerador: 2.0, geladeira: 2.0, freezer: 2.0, inverter: 2.4, 'lava e seca': 2.4, 'ar condicionado': 2.2, microondas: 2.0,
    // Components
    motor: 1.8, compressor: 2.2, bomba: 1.8, eletrobomba: 2.2, valvula: 1.8, pressostato: 2.2, sensor: 2.0, ntc: 2.2,
    placa: 2.0, pcb: 2.0, triac: 2.2, rele: 1.8, capacitor: 1.8, retentor: 2.0, rolamento: 2.0, atuador: 2.0, trava: 2.0,
    resistencia: 2.0, termofusivel: 2.2, evaporador: 2.0, condensador: 2.0, ventoinha: 1.8, ventilador: 1.8,
    // Symptoms & Measurements
    'nao liga': 2.0, 'nao gela': 2.0, 'nao centrifuga': 2.0, vazamento: 1.8, barulho: 1.8, estalo: 1.8,
    tensao: 1.6, resistencia_ohmica: 1.8, continuidade: 1.6, multimetro: 1.6, frequencia: 1.6, vac: 1.6, vdc: 1.6, ohms: 1.6
  };

  // Check domain keywords
  for (const [kw, weight] of Object.entries(domainWeights)) {
    if (normalizedText.includes(kw)) {
      let kwHash = 0;
      for (let i = 0; i < kw.length; i++) {
        kwHash = (kwHash * 31 + kw.charCodeAt(i)) % dimensions;
      }
      vector[kwHash] += weight * 1.5;
      vector[(kwHash + 7) % dimensions] += weight * 0.8;
      vector[(kwHash + 19) % dimensions] += weight * 0.5;
    }
  }

  // 2. Error code and model code boost
  const codes = normalizedText.match(/\b([a-z]{1,3}\d{1,4}[a-z0-9]*|\d{4,5})\b/gi) || [];
  for (const code of codes) {
    let codeHash = 0;
    for (let i = 0; i < code.length; i++) {
      codeHash = (codeHash * 37 + code.charCodeAt(i)) % dimensions;
    }
    vector[codeHash] += 3.0;
    vector[(codeHash + 13) % dimensions] += 2.0;
    vector[(codeHash + 29) % dimensions] += 1.5;
  }

  // 3. Word tokens projection
  const words = normalizedText.split(/[^a-z0-9]+/i).filter(w => w.length >= 2);
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    let wordHash = 0;
    for (let c = 0; c < word.length; c++) {
      wordHash = (wordHash * 33 + word.charCodeAt(c)) % dimensions;
    }
    const idf = Math.log(1 + 100 / (1 + word.length));
    vector[wordHash] += 1.0 * idf;
    vector[(wordHash + 3) % dimensions] += 0.5;
  }

  // 4. Character 3-grams projection for typo resilience and morphological matching
  if (normalizedText.length >= 3) {
    for (let i = 0; i <= normalizedText.length - 3; i++) {
      const trigram = normalizedText.substring(i, i + 3);
      let triHash = (trigram.charCodeAt(0) * 97 + trigram.charCodeAt(1) * 31 + trigram.charCodeAt(2)) % dimensions;
      vector[triHash] += 0.25;
    }
  }

  return normalizeVector(vector);
}

/**
 * Embedding Service singleton class
 */
export class EmbeddingService {
  private static isInitialized = false;

  /**
   * Initializes cache from storage if available.
   */
  public static init(): void {
    if (this.isInitialized) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = localStorage.getItem(EMBEDDING_CACHE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          Object.entries(parsed).forEach(([key, val]) => {
            if (Array.isArray(val)) {
              memoryEmbeddingCache.set(key, val as number[]);
            }
          });
        }
      }
    } catch (e) {
      console.warn('[EmbeddingService] Cache restore warning:', e);
    }
    this.isInitialized = true;
  }

  /**
   * Persists in-memory cache to local storage.
   */
  private static persistCache(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const obj: Record<string, number[]> = {};
        let count = 0;
        // Keep max 500 recent items in storage
        for (const [k, v] of memoryEmbeddingCache.entries()) {
          if (count++ > 500) break;
          obj[k] = v;
        }
        localStorage.setItem(EMBEDDING_CACHE_KEY, JSON.stringify(obj));
      }
    } catch (e) {
      // Storage quota or private mode warning
    }
  }

  public static semanticSearchUnavailable = false;

  /**
   * Generates or retrieves an embedding vector for a single text.
   * Tries server-side Gemini embedding endpoint first with a strict timeout; falls back gracefully to deterministic local vector.
   */
  public static async getEmbedding(text: string, timeoutMs = 2500): Promise<EmbeddingResponse> {
    this.init();
    const cleanText = text.trim();
    if (!cleanText) {
      return {
        embedding: new Array(128).fill(0),
        dimensions: 128,
        model: 'empty'
      };
    }

    const key = hashText(cleanText);
    if (memoryEmbeddingCache.has(key)) {
      const cached = memoryEmbeddingCache.get(key)!;
      return {
        embedding: cached,
        dimensions: cached.length,
        model: EMBEDDING_MODEL_NAME,
        cached: true
      };
    }

    // Try server API first with strict timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch('/api/knowledge-ai/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText.substring(0, 2000) }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        if (data.embedding && Array.isArray(data.embedding)) {
          const norm = normalizeVector(data.embedding);
          memoryEmbeddingCache.set(key, norm);
          this.persistCache();
          this.semanticSearchUnavailable = false;
          return {
            embedding: norm,
            dimensions: norm.length,
            model: data.model || EMBEDDING_MODEL_NAME,
            cached: false
          };
        }
      }
    } catch (err: any) {
      clearTimeout(timer);
      this.semanticSearchUnavailable = true;
      console.log(`[EmbeddingService] Chamada remota excedeu tempo ou indisponível (${err?.message || 'timeout'}). Alternando imediatamente para vetor semântico local determinístico.`);
    }

    // Fallback: Deterministic high-dimensional local semantic embedding
    const localVector = generateDeterministicLocalEmbedding(cleanText);
    memoryEmbeddingCache.set(key, localVector);
    this.persistCache();

    return {
      embedding: localVector,
      dimensions: localVector.length,
      model: 'local-deterministic-semantic-v1',
      cached: false
    };
  }

  /**
   * Generates embeddings for a batch of texts.
   */
  public static async getBatchEmbeddings(texts: string[], timeoutMs = 3000): Promise<BatchEmbeddingResponse> {
    this.init();
    if (!texts || texts.length === 0) {
      return { embeddings: [], dimensions: 128, model: 'empty' };
    }

    const results: number[][] = new Array(texts.length);
    const missingIndices: number[] = [];
    const missingTexts: string[] = [];

    // Check cache first
    texts.forEach((txt, idx) => {
      const key = hashText(txt);
      if (memoryEmbeddingCache.has(key)) {
        results[idx] = memoryEmbeddingCache.get(key)!;
      } else {
        missingIndices.push(idx);
        missingTexts.push(txt.trim().substring(0, 2000));
      }
    });

    if (missingTexts.length === 0) {
      return {
        embeddings: results,
        dimensions: results[0]?.length || 128,
        model: EMBEDDING_MODEL_NAME
      };
    }

    // Try batch API for uncached texts with strict timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch('/api/knowledge-ai/embeddings-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: missingTexts }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        if (data.embeddings && Array.isArray(data.embeddings)) {
          data.embeddings.forEach((emb: number[], i: number) => {
            const originalIndex = missingIndices[i];
            const key = hashText(missingTexts[i]);
            const norm = normalizeVector(emb);
            results[originalIndex] = norm;
            memoryEmbeddingCache.set(key, norm);
          });
          this.persistCache();
          return {
            embeddings: results,
            dimensions: results[0]?.length || 128,
            model: data.model || EMBEDDING_MODEL_NAME
          };
        }
      }
    } catch (err) {
      clearTimeout(timer);
      this.semanticSearchUnavailable = true;
    }

    // Fallback for remaining missing items
    missingIndices.forEach((originalIndex, i) => {
      const txt = missingTexts[i];
      const key = hashText(txt);
      const localVec = generateDeterministicLocalEmbedding(txt);
      results[originalIndex] = localVec;
      memoryEmbeddingCache.set(key, localVec);
    });

    this.persistCache();

    return {
      embeddings: results,
      dimensions: results[0]?.length || 128,
      model: 'local-deterministic-semantic-v1'
    };
  }
}
