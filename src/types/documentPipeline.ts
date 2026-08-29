export type PipelineStepId =
  | '1_UPLOAD'
  | '2_VALIDATION'
  | '3_ANTIVIRUS'
  | '4_HASH_SHA256'
  | '5_VERSIONING'
  | '6_CONVERSION'
  | '7_OCR'
  | '8_TEXT_EXTRACTION'
  | '9_IMAGE_EXTRACTION'
  | '10_DIAGRAM_EXTRACTION'
  | '11_TABLE_EXTRACTION'
  | '12_COMPONENT_EXTRACTION'
  | '13_METADATA_EXTRACTION'
  | '14_CLASSIFICATION'
  | '15_KNOWLEDGE_GRAPH_LINKING'
  | '16_INDEXING'
  | '17_PUBLICATION';

export interface PipelineStepDefinition {
  stepId: PipelineStepId;
  label: string;
  description: string;
}

export const PIPELINE_STEPS_CATALOG: PipelineStepDefinition[] = [
  { stepId: '1_UPLOAD', label: 'Upload do Documento', description: 'Recebimento seguro do arquivo no Cloud Storage' },
  { stepId: '2_VALIDATION', label: 'Validação de Mime & Tamanho', description: 'Verificação do formato PDF/imagem e limites' },
  { stepId: '3_ANTIVIRUS', label: 'Antivírus & Integridade', description: 'Varredura de código malicioso e corrupção' },
  { stepId: '4_HASH_SHA256', label: 'Assinatura HASH SHA-256', description: 'Geração do identificador criptográfico único' },
  { stepId: '5_VERSIONING', label: 'Controle de Versão Imutável', description: 'Checagem de histórico e duplicidade de versão' },
  { stepId: '6_CONVERSION', label: 'Conversão em Múltiplas Resoluções', description: 'Geração de páginas em alta definição e miniaturas' },
  { stepId: '7_OCR', label: 'Reconhecimento Óptico de Caracteres (OCR)', description: 'Extração de texto de PDFs vetorizados e escaneados' },
  { stepId: '8_TEXT_EXTRACTION', label: 'Estruturação de Texto & Parágrafos', description: 'Divisão em capítulos, títulos, índices e observações' },
  { stepId: '9_IMAGE_EXTRACTION', label: 'Extração de Imagens & Fotos', description: 'Isolamento de fotos e recortes técnicos com miniaturas' },
  { stepId: '10_DIAGRAM_EXTRACTION', label: 'Detecção de Diagramas & Esquemas', description: 'Identificação de circuitos eletrônicos e pinagens' },
  { stepId: '11_TABLE_EXTRACTION', label: 'Conversão de Tabelas em JSON', description: 'Extração de matrizes de dados e tabelas de sensores' },
  { stepId: '12_COMPONENT_EXTRACTION', label: 'Reconhecimento de Componentes OEM', description: 'Mapeamento de Triacs, Relés, Microcontroladores e NTCs' },
  { stepId: '13_METADATA_EXTRACTION', label: 'Extração de Metadados Técnicos', description: 'Classificação de Fabricante, Modelo, Tensão e Pressão' },
  { stepId: '14_CLASSIFICATION', label: 'Classificação & Codificação', description: 'Categorização automática em manuais, boletins e firmware' },
  { stepId: '15_KNOWLEDGE_GRAPH_LINKING', label: 'Mapeamento Knowledge Graph', description: 'Criação de triplas (Sujeito - Relacionamento - Objeto)' },
  { stepId: '16_INDEXING', label: 'Indexação Vetorial & Palavras-Chave', description: 'Criação de índices para busca instantânea por página' },
  { stepId: '17_PUBLICATION', label: 'Publicação & Sincronização Global', description: 'Disponibilização oficial na plataforma NexusTech OS' }
];

export interface PipelineStepStatus {
  stepId: PipelineStepId;
  label: string;
  status: 'pending' | 'processing' | 'completed' | 'warning' | 'failed';
  durationMs?: number;
  details?: string;
  timestamp: string;
}

export interface ExtractedTableData {
  id: string;
  title: string;
  pageNumber: number;
  headers: string[];
  rows: string[][];
  rawJson: string;
}

export interface ExtractedTechnicalComponent {
  code: string;
  type: 'sensor' | 'motor' | 'compressor' | 'pump' | 'relay' | 'triac' | 'capacitor' | 'resistor' | 'eeprom' | 'mcu' | 'display' | 'connector' | 'valve' | 'other';
  name: string;
  pageNumber: number;
  specifications?: Record<string, string>;
}

export interface ExtractedErrorCode {
  code: string;
  description: string;
  symptomText?: string;
  solutionText?: string;
  pageNumber: number;
}

export interface ExtractedSymptom {
  phrase: string;
  category: string;
  possibleCauses: string[];
  pageNumber: number;
}

export interface DocumentPipelineJob {
  id: string;
  documentId: string;
  documentTitle: string;
  fileName: string;
  fileSizeMb: number;
  mimeType: string;
  startedAt: string;
  completedAt?: string;
  currentStepIndex: number; // 0 to 16
  status: 'queued' | 'running' | 'completed' | 'failed_needs_review';
  confidenceScore: number; // 0 to 100%
  steps: PipelineStepStatus[];
  ocrConfidencePercent: number;
  extractedTablesCount: number;
  extractedDiagramsCount: number;
  extractedComponentsCount: number;
  extractedErrorCodesCount: number;
  extractedSymptomsCount: number;
  extractedTables: ExtractedTableData[];
  extractedComponents: ExtractedTechnicalComponent[];
  extractedErrorCodes: ExtractedErrorCode[];
  extractedSymptoms: ExtractedSymptom[];
  knowledgeGraphLinksCreated: number;
  errorMessage?: string;
  tenantId?: string;
  userEmail: string;
  userName: string;
}
