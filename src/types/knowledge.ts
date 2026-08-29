export type KnowledgeCategory =
  | 'manuals'
  | 'procedures'
  | 'bulletins'
  | 'images'
  | 'training'
  | 'documents';

export interface ExtractedSection {
  title: string;
  level: number;
  pageNumber?: number;
  content: string;
  type?: 'text' | 'table' | 'procedure' | 'error_codes' | 'specifications';
}

export interface ExtractedErrorCode {
  code: string;
  symptom: string;
  cause: string;
  procedure: string;
  pageNumber?: number;
}

export interface ExtractedPart {
  partNumber: string;
  partName: string;
  model?: string;
  pageNumber?: number;
}

export interface ExtractedTable {
  title: string;
  headers: string[];
  rows: string[][];
  pageNumber?: number;
}

export interface ExtractedImageDiagram {
  id: string;
  type: 'electrical_diagram' | 'electronic_board' | 'harness' | 'sensor' | 'connector' | 'component' | 'exploded_view' | 'flowchart' | 'technical_schematic' | 'photo';
  title: string;
  description: string;
  pageNumber?: number;
  associatedTextSnippet?: string;
  imageUrl?: string;
}

export interface DocumentIndexKeyword {
  term: string;
  category: 'model' | 'code' | 'part' | 'manufacturer' | 'defect' | 'symptom' | 'component' | 'table' | 'diagram' | 'procedure';
  occurrences: number;
  pages: number[];
}

export interface StructuredKnowledgeContent {
  sections?: ExtractedSection[];
  errorCodes?: ExtractedErrorCode[];
  partsList?: ExtractedPart[];
  tables?: ExtractedTable[];
  imagesAndDiagrams?: ExtractedImageDiagram[];
  indexKeywords?: DocumentIndexKeyword[];
  ocrApplied?: boolean;
  processedAt?: string;
}

export interface KnowledgeDocumentMetadata {
  manufacturer: string;
  model: string;
  tags: string[];
  uploadedBy: string;
  uploadedAt?: string;
  version?: string;
  pageCount?: number;
  description?: string;
}

export interface KnowledgeDocument {
  id: string;
  tenantId: string;
  title: string;
  category: KnowledgeCategory;
  subfolder: string;
  fileType: 'pdf' | 'docx' | 'xlsx' | 'txt' | 'png' | 'jpg' | 'zip';
  fileName: string;
  fileSizeMb: number;
  fileDataUrl?: string;
  urlStorage?: string;
  urlDocumento?: string;
  extractedText: string;
  searchTokens: string[];
  uploadedAt: string;
  status?: 'Processando' | 'Disponível' | 'Falha' | 'Atualizando';
  originalFileAvailable?: boolean;
  metadata: KnowledgeDocumentMetadata;
  structuredContent?: StructuredKnowledgeContent;
}

export interface KnowledgeQueryFilter {
  category?: string;
  manufacturer?: string;
  model?: string;
  tag?: string;
  fileType?: string;
  searchQuery?: string;
}

export interface NexusTechAiQueryResult {
  answer: string;
  sourceDocuments: KnowledgeDocument[];
  usedPrivateKnowledge: boolean;
  fallbackUsed: boolean;
  query: string;
  searchedAt: string;
}

export const KNOWLEDGE_CATEGORIES_CONFIG: Record<KnowledgeCategory, { label: string; iconName: string; description: string; folder: string; color: string }> = {
  manuals: {
    label: 'Manuais de Serviço',
    iconName: 'BookOpen',
    description: 'Manuais oficiais de serviço, vista explodida e esquemas elétricos de fábrica.',
    folder: 'manuals/',
    color: 'indigo'
  },
  procedures: {
    label: 'Procedimentos & POPs',
    iconName: 'ClipboardCheck',
    description: 'Procedimentos operacionais padrão (SOPs) e rotinas internas de teste.',
    folder: 'procedures/',
    color: 'emerald'
  },
  bulletins: {
    label: 'Boletins Técnicos',
    iconName: 'AlertTriangle',
    description: 'Alertas de falhas recorrentes, modificações de engenharia e recall de peças.',
    folder: 'bulletins/',
    color: 'amber'
  },
  images: {
    label: 'Fotos & Diagramas',
    iconName: 'Image',
    description: 'Diagramas de pinagem, fotos de placas reparadas e mapas de conectores.',
    folder: 'images/',
    color: 'sky'
  },
  training: {
    label: 'Treinamentos Internos',
    iconName: 'GraduationCap',
    description: 'Apostilas, cursos de capacitação e guias de novos técnicos.',
    folder: 'training/',
    color: 'purple'
  },
  documents: {
    label: 'Outros Documentos',
    iconName: 'FileText',
    description: 'Tabelas de gás, laudos, ordens técnicas e documentações gerais.',
    folder: 'documents/',
    color: 'zinc'
  }
};
