import {
  SemanticChunk,
  HybridSearchQueryOptions,
  HybridSearchResult,
  HybridRetrievalContext,
  ChunkSourcePriority
} from '../types/hybridSearch';
import { CitedDocumentRef } from '../types/nexusAiSpecialist';
import { GlobalKnowledgeDocument } from '../types/globalKnowledge';
import { KnowledgeDocument } from '../types/knowledge';
import { getGlobalDocuments } from './GlobalKnowledgeService';
import { getTenantDocuments } from './TenantKnowledgeService';
import { RealCaseService } from './RealCaseService';
import { DocumentChunkingService, extractErrorCodes, extractModelCodes } from './DocumentChunkingService';
import { EmbeddingService, cosineSimilarity, generateDeterministicLocalEmbedding } from './EmbeddingService';

/**
 * In-memory index of vectorized semantic chunks
 */
class SemanticChunkIndex {
  private chunks: Map<string, SemanticChunk> = new Map();
  private isIndexed = false;
  private lastIndexedTime = 0;

  public getAllChunks(tenantId?: string): SemanticChunk[] {
    const list: SemanticChunk[] = [];
    for (const chunk of this.chunks.values()) {
      // Strict multi-tenant filtering
      if (chunk.tenantId === 'global' || (tenantId && chunk.tenantId === tenantId)) {
        list.push(chunk);
      }
    }
    return list;
  }

  public addChunk(chunk: SemanticChunk): void {
    this.chunks.set(chunk.id, chunk);
  }

  public addChunks(chunks: SemanticChunk[]): void {
    for (const c of chunks) {
      this.chunks.set(c.id, c);
    }
  }

  public clear(): void {
    this.chunks.clear();
    this.isIndexed = false;
  }

  public isReady(): boolean {
    return this.isIndexed && this.chunks.size > 0;
  }

  public setReady(ready: boolean): void {
    this.isIndexed = ready;
    this.lastIndexedTime = Date.now();
  }

  public get size(): number {
    return this.chunks.size;
  }
}

const globalChunkIndex = new SemanticChunkIndex();

/**
 * Normalizes text for lexical search (removes accents, lowercase, removes punctuation).
 */
function normalizeForSearch(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
}

/**
 * Tokenizes text into distinct words of minimum length.
 */
function tokenizeText(text: string, minLength = 2): string[] {
  const norm = normalizeForSearch(text);
  return Array.from(new Set(norm.split(/\s+/).filter(t => t.length >= minLength)));
}

/**
 * Hybrid Search Engine: Combining Exact Match + Lexical/BM25 + Semantic Embeddings + Priority Ranking
 */
export class HybridSearchEngine {
  /**
   * Builds or updates the semantic chunk index across Global documents, Tenant documents, and Real Cases.
   */
  public static async buildIndex(tenantId?: string, forceRefresh = false): Promise<number> {
    if (globalChunkIndex.isReady() && !forceRefresh) {
      return globalChunkIndex.size;
    }

    const allChunks: SemanticChunk[] = [];

    // 1. Index Global Knowledge Documents
    try {
      const globalDocs = await getGlobalDocuments();
      for (const doc of globalDocs) {
        const docChunks = DocumentChunkingService.chunkGlobalDocument(doc);
        allChunks.push(...docChunks);
      }
    } catch (e) {
      console.warn('[HybridSearchEngine] Global docs indexing warning:', e);
    }

    // 2. Index Tenant Private Documents if tenantId provided
    if (tenantId) {
      try {
        const tenantDocs = getTenantDocuments(tenantId);
        for (const tDoc of tenantDocs) {
          const tChunks = DocumentChunkingService.chunkTenantDocument(tDoc, tenantId);
          allChunks.push(...tChunks);
        }
      } catch (e) {
        console.warn('[HybridSearchEngine] Tenant docs indexing warning:', e);
      }
    }

    // 3. Index Real Cases
    try {
      const realCases = RealCaseService.getAllRealCases(tenantId);
      for (const rc of realCases) {
        allChunks.push(DocumentChunkingService.chunkRealCase(rc));
      }
    } catch (e) {
      console.warn('[HybridSearchEngine] Real cases indexing warning:', e);
    }

    // 4. Batch vectorize chunks for high semantic precision
    // Only vectorize top representative texts if chunk embeddings are missing
    const chunksNeedingEmbeddings = allChunks.filter(c => !c.embedding || c.embedding.length === 0);
    if (chunksNeedingEmbeddings.length > 0) {
      // Chunk contents for embedding (cap at 500 chars to optimize throughput)
      const textsToEmbed = chunksNeedingEmbeddings.map(c => `${c.sectionTitle || ''}: ${c.content.substring(0, 500)}`);
      
      try {
        const batchResponse = await EmbeddingService.getBatchEmbeddings(textsToEmbed);
        if (batchResponse.embeddings && batchResponse.embeddings.length === chunksNeedingEmbeddings.length) {
          chunksNeedingEmbeddings.forEach((chunk, i) => {
            chunk.embedding = batchResponse.embeddings[i];
          });
        }
      } catch (embErr) {
        console.warn('[HybridSearchEngine] Batch embedding fallback:', embErr);
      }
    }

    globalChunkIndex.clear();
    globalChunkIndex.addChunks(allChunks);
    globalChunkIndex.setReady(true);

    return globalChunkIndex.size;
  }

  /**
   * Executes the 4-layer Hybrid Retrieval: Exact + Lexical + Semantic + Hybrid Ranking
   */
  public static async search(options: HybridSearchQueryOptions): Promise<HybridRetrievalContext> {
    const startTime = Date.now();
    const {
      queryText,
      tenantId,
      filterBrand,
      filterModel,
      limit = 8,
      minScoreThreshold = 0.15
    } = options;

    // Ensure index is populated
    if (!globalChunkIndex.isReady()) {
      await this.buildIndex(tenantId);
    }

    const chunks = globalChunkIndex.getAllChunks(tenantId);

    const queryTokens = tokenizeText(queryText);
    const queryModels = extractModelCodes(queryText);
    const queryErrors = extractErrorCodes(queryText);
    const normQuery = normalizeForSearch(queryText);

    // ==========================================
    // LAYER 1: EXACT MATCH SEARCH
    // ==========================================
    const exactStart = Date.now();
    const exactScores = new Map<string, { score: number; terms: string[] }>();

    for (const chunk of chunks) {
      let score = 0;
      const matchedTerms: string[] = [];

      // Check exact error codes
      for (const qErr of queryErrors) {
        if (chunk.errorCodes.some(ec => ec.toUpperCase() === qErr.toUpperCase())) {
          score = Math.max(score, 1.0);
          matchedTerms.push(`Código Erro: ${qErr}`);
        } else if (chunk.content.toUpperCase().includes(`ERRO ${qErr}`) || chunk.content.toUpperCase().includes(` ${qErr} `)) {
          score = Math.max(score, 0.9);
          matchedTerms.push(`Erro: ${qErr}`);
        }
      }

      // Check exact model codes
      for (const qModel of queryModels) {
        if (chunk.modelCodes.some(mc => mc.toUpperCase() === qModel.toUpperCase())) {
          score = Math.max(score, 0.95);
          matchedTerms.push(`Modelo: ${qModel}`);
        } else if (chunk.content.toUpperCase().includes(qModel.toUpperCase())) {
          score = Math.max(score, 0.85);
          matchedTerms.push(`Modelo citado: ${qModel}`);
        }
      }

      // Check exact phrase matching (for 3+ word queries)
      if (normQuery.length > 10) {
        const normContent = normalizeForSearch(chunk.content);
        if (normContent.includes(normQuery)) {
          score = Math.max(score, 0.9);
          matchedTerms.push('Frase exata encontrada');
        }
      }

      exactScores.set(chunk.id, { score, terms: matchedTerms });
    }
    const exactTimeMs = Date.now() - exactStart;

    // ==========================================
    // LAYER 2: LEXICAL / KEYWORD BM25 SEARCH
    // ==========================================
    const lexicalStart = Date.now();
    const lexicalScores = new Map<string, { score: number; matchedWords: string[] }>();

    for (const chunk of chunks) {
      const normContent = normalizeForSearch(chunk.content);
      const normTitle = normalizeForSearch(chunk.documentTitle);
      const normTags = normalizeForSearch(chunk.tags.join(' '));

      let tokenMatches = 0;
      const matchedWords: string[] = [];

      for (const token of queryTokens) {
        let matched = false;
        if (normTitle.includes(token)) {
          tokenMatches += 2.0; // Higher weight for title match
          matched = true;
        } else if (normTags.includes(token)) {
          tokenMatches += 1.5; // Higher weight for tag match
          matched = true;
        } else if (normContent.includes(token)) {
          tokenMatches += 1.0;
          matched = true;
        }

        if (matched) {
          matchedWords.push(token);
        }
      }

      const coverageRatio = queryTokens.length > 0 ? tokenMatches / (queryTokens.length * 1.5) : 0;
      const lexicalScore = Math.min(1.0, coverageRatio);
      lexicalScores.set(chunk.id, { score: lexicalScore, matchedWords });
    }
    const lexicalTimeMs = Date.now() - lexicalStart;

    // ==========================================
    // LAYER 3: SEMANTIC EMBEDDINGS SEARCH
    // ==========================================
    const semanticStart = Date.now();
    let queryEmbedding: number[] | null = null;
    let embeddingsUsed = false;

    try {
      const embRes = await EmbeddingService.getEmbedding(queryText);
      if (embRes && embRes.embedding && embRes.embedding.length > 0) {
        queryEmbedding = embRes.embedding;
        embeddingsUsed = true;
      }
    } catch (e) {
      console.warn('[HybridSearchEngine] Query embedding skipped:', e);
    }

    const semanticScores = new Map<string, number>();

    for (const chunk of chunks) {
      let sim = 0;
      if (queryEmbedding && chunk.embedding && chunk.embedding.length > 0) {
        sim = cosineSimilarity(queryEmbedding, chunk.embedding);
      } else if (queryEmbedding) {
        // Instantaneous synchronous local vector without blocking network calls
        const localVec = generateDeterministicLocalEmbedding(chunk.content.substring(0, 300));
        sim = cosineSimilarity(queryEmbedding, localVec);
      }
      semanticScores.set(chunk.id, sim);
    }
    const semanticTimeMs = Date.now() - semanticStart;

    // ==========================================
    // LAYER 4: HYBRID RANKING & FUSION
    // ==========================================
    const rankingStart = Date.now();

    // Dynamic weights determination
    const hasTechnicalCode = queryModels.length > 0 || queryErrors.length > 0;
    const isDescriptiveQuery = queryTokens.length >= 4 && !hasTechnicalCode;

    let wExact = options.weights?.exact ?? 0.35;
    let wLexical = options.weights?.lexical ?? 0.30;
    let wSemantic = options.weights?.semantic ?? 0.35;

    if (hasTechnicalCode) {
      wExact = 0.50;
      wLexical = 0.25;
      wSemantic = 0.25;
    } else if (isDescriptiveQuery) {
      wExact = 0.15;
      wLexical = 0.35;
      wSemantic = 0.50;
    }

    const rankedResults: HybridSearchResult[] = [];

    for (const chunk of chunks) {
      // Optional brand/model filtering
      if (filterBrand && chunk.brand && !chunk.brand.toLowerCase().includes(filterBrand.toLowerCase())) {
        continue;
      }
      if (filterModel && !chunk.modelCodes.some(mc => mc.toLowerCase().includes(filterModel.toLowerCase()))) {
        continue;
      }

      const exact = exactScores.get(chunk.id) || { score: 0, terms: [] };
      const lexical = lexicalScores.get(chunk.id) || { score: 0, matchedWords: [] };
      const semantic = semanticScores.get(chunk.id) || 0;

      // Priority boost based on architecture hierarchy
      let priorityBoost = 0;
      if (chunk.sourcePriority === 'tenant_private') {
        priorityBoost = 0.15; // Prioridade 1: Acervo Privado do Tenant
      } else if (chunk.sourcePriority === 'official_global') {
        priorityBoost = 0.10; // Prioridade 2: Manuais e Documentos Oficiais NexusTech
      } else if (chunk.sourcePriority === 'real_case') {
        priorityBoost = 0.05; // Prioridade 3: Casos Reais de Apoio
      }

      const combinedBaseScore = (wExact * exact.score) + (wLexical * lexical.score) + (wSemantic * semantic);
      const finalScore = Math.min(1.0, combinedBaseScore + priorityBoost);

      if (finalScore >= minScoreThreshold) {
        const highlights: string[] = [];
        if (exact.score > 0.5) highlights.push(`Correspondência Exata (${exact.terms.join(', ')})`);
        if (lexical.score > 0.5) highlights.push(`Termos-chave (${lexical.matchedWords.slice(0, 3).join(', ')})`);
        if (semantic > 0.65) highlights.push(`Similaridade Semântica (${Math.round(semantic * 100)}%)`);

        rankedResults.push({
          chunk,
          exactScore: exact.score,
          lexicalScore: lexical.score,
          semanticScore: semantic,
          priorityBoost,
          finalScore,
          matchHighlights: highlights,
          matchedTerms: Array.from(new Set([...exact.terms, ...lexical.matchedWords])),
          sourcePriority: chunk.sourcePriority
        });
      }
    }

    // Sort descending by finalScore
    rankedResults.sort((a, b) => b.finalScore - a.finalScore);

    const topResults = rankedResults.slice(0, limit);
    const rankingTimeMs = Date.now() - rankingStart;

    // ==========================================
    // BUILD STRUCTURED CITATIONS & RAG PROMPT CONTEXT
    // ==========================================
    const citedDocsMap = new Map<string, CitedDocumentRef>();
    const topSnippets: { docName: string; pageNumber: number; text: string; score: number }[] = [];

    for (const res of topResults) {
      const c = res.chunk;
      const docKey = `${c.documentId}-${c.pageNumber}`;

      if (!citedDocsMap.has(docKey)) {
        citedDocsMap.set(docKey, {
          id: c.documentId,
          nome: c.documentTitle,
          categoria: c.chunkType,
          fabricante: c.brand || 'NexusTech',
          modelo: c.modelCodes[0] || 'Geral',
          pageNumber: c.pageNumber,
          snippet: c.content.substring(0, 300),
          url: '',
          fileType: 'pdf'
        });
      }

      topSnippets.push({
        docName: c.documentTitle,
        pageNumber: c.pageNumber,
        text: c.content,
        score: Math.round(res.finalScore * 100)
      });
    }

    // Compose Prompt Context for Gemini with strict 3-tier hierarchy
    let rawPromptContext = '=== CONTEXTO TÉCNICO RAG HÍBRIDO (BUSCA EXATA + LEXICAL + EMBEDDINGS) ===\n';
    rawPromptContext += 'HIERARQUIA OBRIGATÓRIA DE FONTES:\n';
    rawPromptContext += '1. Base Privada do Tenant (Acervo Privado — Prioridade 1)\n';
    rawPromptContext += '2. Base Oficial NexusTech (Manuais de Serviço e Esquemas Oficiais — Prioridade 2)\n';
    rawPromptContext += '3. Base de Casos Reais de Bancada (Prioridade 3 — Apenas Apoio e Complementação)\n\n';

    const tenantChunks = topResults.filter(r => r.sourcePriority === 'tenant_private');
    const officialChunks = topResults.filter(r => r.sourcePriority === 'official_global');
    const caseChunks = topResults.filter(r => r.sourcePriority === 'real_case');

    if (tenantChunks.length > 0) {
      rawPromptContext += `[PRIORIDADE 1] DOCUMENTOS PRIVADOS DO TENANT (${tenantChunks.length} trechos):\n`;
      tenantChunks.forEach((r, idx) => {
        rawPromptContext += `[Privado ${idx + 1}] "${r.chunk.documentTitle}" (Pág ${r.chunk.pageNumber} | Relevância: ${Math.round(r.finalScore * 100)}%):\n${r.chunk.content}\n\n`;
      });
    }

    if (officialChunks.length > 0) {
      rawPromptContext += `[PRIORIDADE 2] DOCUMENTAÇÃO TÉCNICA OFICIAL NEXUSTECH (${officialChunks.length} trechos):\n`;
      officialChunks.forEach((r, idx) => {
        rawPromptContext += `[Oficial ${idx + 1}] "${r.chunk.documentTitle}" (Pág ${r.chunk.pageNumber} | Relevância: ${Math.round(r.finalScore * 100)}%):\n${r.chunk.content}\n\n`;
      });
    }

    if (caseChunks.length > 0) {
      rawPromptContext += `[PRIORIDADE 3] CASOS REAIS DE BANCADA (APENAS APOIO AO RACIOCÍNIO - ${caseChunks.length} casos):\n`;
      caseChunks.forEach((r, idx) => {
        rawPromptContext += `[Caso Real ${idx + 1}] ${r.chunk.content} (Relevância: ${Math.round(r.finalScore * 100)}%)\n\n`;
      });
      rawPromptContext += 'ATENÇÃO: Nunca substitua procedimentos do manual por um caso real. Use o caso real como verificação complementar.\n\n';
    }

    const totalTimeMs = Date.now() - startTime;

    return {
      rankedResults: topResults,
      topCitedDocuments: Array.from(citedDocsMap.values()),
      topSnippets,
      rawPromptContext,
      executionMetrics: {
        exactTimeMs,
        lexicalTimeMs,
        semanticTimeMs,
        rankingTimeMs,
        totalTimeMs,
        totalChunksScanned: chunks.length,
        embeddingsUsed,
        fallbackMode: !embeddingsUsed
      }
    };
  }
}
