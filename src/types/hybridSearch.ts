import { CitedDocumentRef } from './nexusAiSpecialist';

export type ChunkType =
  | 'text'
  | 'table'
  | 'error_code'
  | 'diagram_desc'
  | 'bulletin'
  | 'component_spec'
  | 'case_study';

export type ChunkSourcePriority = 'tenant_private' | 'official_global' | 'real_case';

export interface SemanticChunk {
  id: string;
  documentId: string;
  documentTitle: string;
  tenantId: string; // 'global' or specific tenant ID
  pageNumber: number;
  sectionTitle?: string;
  chunkType: ChunkType;
  content: string;
  characterCount: number;
  tokenEstimate: number;
  tags: string[];
  modelCodes: string[];
  errorCodes: string[];
  brand?: string;
  embedding?: number[];
  createdAt: string;
  sourcePriority: ChunkSourcePriority;
}

export interface HybridSearchQueryOptions {
  queryText: string;
  tenantId?: string;
  filterBrand?: string;
  filterModel?: string;
  filterCategory?: string;
  limit?: number;
  minScoreThreshold?: number;
  weights?: {
    exact?: number;
    lexical?: number;
    semantic?: number;
  };
}

export interface HybridSearchResult {
  chunk: SemanticChunk;
  exactScore: number;     // 0 to 1
  lexicalScore: number;   // 0 to 1
  semanticScore: number;  // 0 to 1
  priorityBoost: number;  // Priority boost value
  finalScore: number;     // Combined weighted score
  matchHighlights: string[];
  matchedTerms: string[];
  sourcePriority: ChunkSourcePriority;
}

export interface HybridRetrievalContext {
  rankedResults: HybridSearchResult[];
  topCitedDocuments: CitedDocumentRef[];
  topSnippets: { docName: string; pageNumber: number; text: string; score: number }[];
  rawPromptContext: string;
  executionMetrics: {
    exactTimeMs: number;
    lexicalTimeMs: number;
    semanticTimeMs: number;
    rankingTimeMs: number;
    totalTimeMs: number;
    totalChunksScanned: number;
    embeddingsUsed: boolean;
    fallbackMode: boolean;
  };
}

export interface EmbeddingResponse {
  embedding: number[];
  dimensions: number;
  model: string;
  cached?: boolean;
}

export interface BatchEmbeddingResponse {
  embeddings: number[][];
  dimensions: number;
  model: string;
}
