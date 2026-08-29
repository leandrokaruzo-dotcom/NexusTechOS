export type GlobalKnowledgeCategory =
  | 'manuals'
  | 'diagrams'
  | 'exploded_views'
  | 'firmware'
  | 'technical_bulletins'
  | 'troubleshooting'
  | 'error_codes'
  | 'boards'
  | 'components'
  | 'equipment'
  | 'procedures';

export type GlobalKnowledgeDocumentStatus = 'draft' | 'published' | 'archived' | 'deleted';

export interface GlobalUserRef {
  userId: string;
  userEmail: string;
  userName: string;
  userRole: string;
}

export interface GlobalKnowledgeDocument {
  id: string;
  documentId?: string; // Compatible legacy document ID field
  isOptimistic?: boolean; // Optimistic local upload flag
  createdAt?: string;
  updatedAt?: string;
  uuid: string; // Permanently unique UUID for cross-system indexing
  nome: string; // Título/Nome do documento
  fabricante: string; // Brastemp, Electrolux, Consul, Samsung, LG, Midea, Carrier, Panasonic, etc.
  modelo: string; // BWK12, LFE11, CRM54B, etc.
  linha?: string; // Linha do equipamento (ex: Lavadoras, Refrigeração, Inverter)
  categoria: GlobalKnowledgeCategory;
  tipoEquipamento: string; // Lavadora, Refrigerador, Lava e Seca, Ar Condicionado, Micro-ondas, etc.
  tipoDocumento?: string; // manual, service_manual, diagram, schematic, exploded_view, firmware, technical_bulletin, error_code, symptom_solution
  modeloPlaca?: string; // Modelo da placa eletrônica (se aplicável)
  codigoErro?: string; // Código de erro específico (se aplicável)
  palavrasChave: string[]; // Keywords indexadas para busca rápida
  urlStorage: string; // URL do Firebase Cloud Storage
  urlDocumento?: string; // URL direta do documento PDF
  fileDataUrl?: string; // Data URL Base64/Blob do PDF para visualização nativa
  storagePath?: string; // Caminho interno no Firebase Cloud Storage (ex: global/knowledge/manuals/doc123/v1.0/manual.pdf)
  thumbnailUrl?: string; // Miniatura otimizada para carregamento rápido
  hash?: string; // Checksum / hash do arquivo binário (SHA-256)
  versao: string; // Versão atual (ex: '1.0', '1.1', '2.0')
  idioma: string; // 'pt-BR', 'en-US', 'es', etc.
  quantidadePaginas?: number;
  tamanhoBytes: number;
  tamanhoMb: number;
  tipoArquivo: 'pdf' | 'docx' | 'xlsx' | 'png' | 'jpg' | 'zip' | 'bin' | 'txt' | string;
  nomeArquivoOriginal: string;
  originalFileAvailable?: boolean;
  dataUpload: string; // ISO Date String
  dataCriacao?: string; // ISO Date String
  dataAtualizacao?: string; // ISO Date String
  status: GlobalKnowledgeDocumentStatus;
  syncStatus?: string;
  submetidoPor: GlobalUserRef;
  criadoPor?: GlobalUserRef;
  publicadoPor?: GlobalUserRef | null;
  
  // Metadados de migração de tenant
  migradoDeTenant?: boolean;
  tenantOrigemId?: string;
  documentoOrigemTenantId?: string;

  // Atributos adicionais e estruturas extra
  descricao?: string;
  resumoTecnico?: string;
  extractedText?: string;
  structuredContent?: {
    sections?: Array<{ title: string; pageNumber: number }>;
    errorCodes?: Array<{ code: string; description: string; cause?: string; solution: string; pageNumber?: number }>;
    tables?: Array<{ id: string; title: string; pageNumber: number; headers: string[]; rows: string[][] }>;
    imagesAndDiagrams?: Array<{ type: string; pageNumber: number; title: string; description: string; associatedTextSnippet?: string }>;
    partsList?: Array<{ partName: string; partNumber: string; model: string; pageNumber?: number }>;
  };
  modelosCompativeis?: string[];
  tagsAvançadas?: string[];
  visualizacoesCount?: number;
  downloadsCount?: number;
  criadoEm?: string;

  // Preparação estrutural para Knowledge Graph (Build 2.1), OCR (Build 2.3), RAG (Build 2.4)
  relacionamentosFuturos?: {
    parentDocIds?: string[];
    relatedDocIds?: string[];
    boardIds?: string[];
    componentIds?: string[];
    errorCodeIds?: string[];
  };

  // Estrutura do Document Intelligence Engine (Build 2.2)
  extractedPages?: DocumentPageText[];
  ocrProcessed?: boolean;
  ocrLanguage?: string;
  embeddingsIndexed?: boolean;
  aiSummary?: string;
  aiKeyTakeaways?: string[];
  origemDoc?: string; // Ex: 'Manual Oficial', 'Boletim do Fabricante', 'Acervo Nexus'
  revisaoData?: string;

  // Pipeline Inteligente de Processamento de Documentos (Build 2.3 & BUILD G-06B Indexação Assíncrona)
  pipelineJobId?: string;
  pipelineStatus?: 'queued' | 'running' | 'completed' | 'failed_needs_review';
  indexingStatus?: 'Processando' | 'Indexando' | 'Disponível' | 'Falha' | 'Atualizando';
  isUpdating?: boolean;
  pipelineCompletedAt?: string;
  ocrConfidencePercent?: number;
  extractedTables?: {
    id: string;
    title: string;
    pageNumber: number;
    headers: string[];
    rows: string[][];
    rawJson: string;
  }[];
  extractedComponents?: {
    code: string;
    type: 'sensor' | 'motor' | 'compressor' | 'pump' | 'relay' | 'triac' | 'capacitor' | 'resistor' | 'eeprom' | 'mcu' | 'display' | 'connector' | 'valve' | 'other';
    name: string;
    pageNumber: number;
    specifications?: Record<string, string>;
  }[];
  extractedErrorCodes?: {
    code: string;
    description: string;
    symptomText?: string;
    solutionText?: string;
    pageNumber: number;
  }[];
  extractedSymptoms?: {
    phrase: string;
    category: string;
    possibleCauses: string[];
    pageNumber: number;
  }[];
  knowledgeGraphTriples?: {
    subject: string;
    predicate: string;
    object: string;
    pageNumber?: number;
  }[];
  searchIndexReady?: boolean;
}

export interface DocumentPageText {
  pageNumber: number;
  text: string;
  keywords?: string[];
  snippets?: {
    label: string;
    text: string;
    page: number;
  }[];
  hasDiagram?: boolean;
  hasSchematic?: boolean;
}

export interface DocumentBookmark {
  id: string;
  documentId: string;
  pageNumber: number;
  label: string;
  createdAt: string;
}

export interface DocumentReadingPosition {
  documentId: string;
  lastPage: number;
  totalPages: number;
  updatedAt: string;
  progressPercent: number;
}

export interface DocumentOfflineCacheInfo {
  documentId: string;
  title: string;
  fileName: string;
  sizeMb: number;
  cachedAt: string;
  blobUrl?: string;
  cachedInIndexedDb: boolean;
}

export interface DocumentSearchResultOccurrence {
  pageNumber: number;
  snippet: string;
  matchStart: number;
  matchLength: number;
  contextText: string;
}

export interface KnowledgeGraphEntities {
  equipments: { id: string; name: string; category: string }[];
  models: { id: string; modelName: string; manufacturer: string }[];
  boards: { id: string; boardModel: string; description: string }[];
  components: { id: string; code: string; name: string }[];
  errorCodes: { code: string; description: string; solutionSnippet?: string }[];
  relatedDocs: { id: string; title: string; category: string; iconType?: string }[];
  videoTutorials?: { id: string; title: string; url: string; duration?: string }[];
}

export interface GlobalDocumentVersion {
  id: string;
  documentId: string;
  versao: string;
  urlStorage: string;
  storagePath?: string;
  hash?: string;
  tamanhoBytes: number;
  tamanhoMb: number;
  tipoArquivo: string;
  changelog: string;
  status: 'active' | 'archived' | 'restored';
  criadoEm: string;
  criadoPor: GlobalUserRef;
}

export type GlobalAuditAction =
  | 'UPLOAD'
  | 'UPDATE'
  | 'PUBLISH'
  | 'VIEW'
  | 'PAGE_VIEW'
  | 'READ_TIME'
  | 'SEARCH'
  | 'FAVORITE'
  | 'OFFLINE_CACHE'
  | 'DOWNLOAD'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'MIGRATE'
  | 'DELETE';

export interface GlobalAuditLog {
  id: string;
  acao: GlobalAuditAction;
  documentId: string;
  documentoNome: string;
  versao: string;
  usuario: GlobalUserRef;
  tenantContextId?: string;
  data: string; // ISO
  detalhes?: Record<string, any>;
  ipOrUserAgent?: string;
}

export interface GlobalKnowledgeQueryFilter {
  categoria?: string;
  fabricante?: string;
  modelo?: string;
  tipoEquipamento?: string;
  modeloPlaca?: string;
  codigoErro?: string;
  status?: GlobalKnowledgeDocumentStatus | 'all';
  searchQuery?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'dataUpload' | 'nome' | 'fabricante' | 'downloadsCount';
  sortDirection?: 'asc' | 'desc';
}

export interface GlobalMigrationResult {
  tenantId: string;
  totalTenantDocs: number;
  migratedCount: number;
  failedCount: number;
  skippedCount: number;
  migratedDocIds: { tenantDocId: string; globalDocId: string }[];
  errors: { tenantDocId: string; error: string }[];
  timestamp: string;
  executedBy: GlobalUserRef;
}

export interface GlobalManufacturerRef {
  id: string;
  nome: string;
  codigo: string;
  logoUrl?: string;
  totalDocumentos: number;
}

export interface GlobalEquipmentRef {
  id: string;
  nome: string;
  categoria: string;
  totalDocumentos: number;
}

export interface GlobalModelRef {
  id: string;
  fabricanteId: string;
  fabricanteNome: string;
  modelo: string;
  tipoEquipamento: string;
  totalDocumentos: number;
}
