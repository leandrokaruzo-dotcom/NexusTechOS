import { GlobalKnowledgeDocument, GlobalUserRef } from './globalKnowledge';

export type SpecialistConfidenceLevel = 'Alta' | 'Média' | 'Baixa';

export interface CitedDocumentRef {
  id: string;
  nome: string;
  categoria?: string;
  fabricante?: string;
  modelo?: string;
  pageNumber?: number;
  snippet?: string;
  url?: string;
  fileType?: string;
}

export interface LinkedDiagramRef {
  id: string;
  title: string;
  code?: string;
  type: 'electrical' | 'boardview' | 'layout' | 'exploded_view' | 'schematic';
  description?: string;
  pageNumber?: number;
}

export interface LinkedBulletinRef {
  id: string;
  title: string;
  code?: string;
  date?: string;
  summary?: string;
}

export interface LinkedFirmwareRef {
  id: string;
  model: string;
  boardCode?: string;
  version: string;
  filename?: string;
  releaseNotes?: string;
}

export interface LinkedComponentRef {
  id: string;
  name: string;
  code?: string;
  type?: string;
  location?: string;
  nominalValue?: string;
}

export interface SpecialistResponseSuggestions {
  relatedDocs?: string[];
  relatedModels?: string[];
  compatibleBoards?: string[];
  bulletins?: string[];
  diagrams?: string[];
  firmware?: string[];
  parts?: string[];
}

export interface SpecialistAiMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: string;
  text: string;
  
  // Structured AI Technical Response properties
  technicalAnswer?: string;
  summary?: string;
  explanation?: string;
  
  confidence?: SpecialistConfidenceLevel;
  confidenceReason?: string;
  documentsCount?: number;
  sourcesCount?: number;
  
  insufficientData?: boolean;
  
  citedDocuments?: CitedDocumentRef[];
  linkedDiagrams?: LinkedDiagramRef[];
  linkedBulletins?: LinkedBulletinRef[];
  linkedFirmware?: LinkedFirmwareRef[];
  linkedComponents?: LinkedComponentRef[];
  
  suggestions?: SpecialistResponseSuggestions;
  
  // FASE 1.5: Query Understanding & Entity Resolution Data
  queryUnderstanding?: QueryUnderstandingData;
  
  // FASE 2: Pesquisa Web Controlada e Grounding Externo
  evidenceDecision?: EvidenceDecision;
  externalSourcesValidated?: ExternalValidatedSource[];
  technicalClaims?: TechnicalClaimEvidence[];
  externalSearchTriggered?: boolean;
  evidenceStatus?: 'CONFIRMED' | 'PARCIALMENTE CONFIRMADO' | 'NÃO CONFIRMADO';
  externalSearchNotice?: string;
  
  // FASE 2.5: Validação Cruzada de Fontes & Curadoria Assistida
  crossSourceValidation?: CrossSourceValidationResult;
  evidenceConsensus?: EvidenceConsensus[];
  knowledgeCandidate?: KnowledgeCandidate;
  confirmationLevel?: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO';
  
  // FASE 3: Memória Técnica Estruturada & Grafo de Conhecimento
  graphResult?: GraphQueryResult;
  technicalPatterns?: TechnicalPattern[];
  graphTriplesFormatted?: string[];
  
  // FASE 3.5: Verificador Técnico Determinístico
  technicalVerification?: TechnicalVerificationResult;
  
  // FASE 4: Diagnóstico Guiado por Evidência
  guidedSession?: GuidedDiagnosticSession;
  currentDiagnosticStep?: DiagnosticStep;
  diagnosticConclusion?: DiagnosticConclusion;

  // FASE 4.5: Aprendizado Operacional Controlado
  operationalHistory?: OperationalHistorySummary;
  operationalPatternsMatched?: OperationalTechnicalPattern[];
  operationalCasesCount?: number;

  // FASE 5: Inteligência Preventiva e Qualidade Técnica
  qualitySummary?: TechnicalQualitySummary;
  qualitySignals?: TechnicalQualitySignal[];
  
  // RAG & Knowledge Graph Metadata
  ragQueryTimeMs?: number;
  knowledgeGraphNodesVisited?: number;
  
  // Diagnostic Wizard Step (if part of assisted diagnosis)
  diagnosticStep?: {
    symptomOrFault: string;
    suggestedQuestions?: string[];
    suggestedTests?: {
      testName: string;
      component: string;
      multimeterSetting: string;
      expectedValue: string;
    }[];
    status: 'investigating' | 'diagnosed' | 'inconclusive';
  };

  // BUILD F-01 — Memória Técnica Conversacional por Atendimento
  sessionMemory?: TechnicalSessionMemory;

  // BUILD F-02 — Base de Casos Reais (Apoio e Complementação ao Raciocínio)
  fonteConclusao?: 'documentacao_oficial' | 'caso_semelhante' | 'ambas_as_fontes';
  realCasesConsulted?: {
    id: string;
    equipment: string;
    brand: string;
    model: string;
    errorCode?: string;
    symptom: string;
    rootCause: string;
    partReplaced: string;
    solutionApplied?: string;
    similarityScore?: number;
    matchReason?: string;
  }[];

  // BUILD F-03 — Motor de Raciocínio Diagnóstico
  diagnosticEngine?: DiagnosticEngineData;

  // BUILD F-04 — Inteligência Visual & Grounding de Imagem
  visualAnalysis?: VisualAnalysisData;
  attachedImage?: string;
  pcbOcrExtraction?: PcbOcrExtractionData;

  // Component vs Equipment Identity Separation
  component?: ComponentDetails;
  componentIdentificationStatus?: 'CONFIRMED' | 'PARTIAL' | 'NOT_CONFIRMED';
  equipmentModelStatus?: 'CONFIRMED' | 'NOT_CONFIRMED';

  // Generic Evidence-Based Entity Classification
  primaryEntity?: PrimaryEntityData;
  entityCandidates?: TechnicalEntityCandidate[];
}

export type EntityKind = 'EQUIPMENT' | 'COMPONENT' | 'LABEL' | 'DOCUMENT_MARKING' | 'UNKNOWN';

export type ComponentSubtype =
  | 'COMPRESSOR'
  | 'PCB_CONTROL_BOARD'
  | 'MOTOR'
  | 'FAN_MOTOR'
  | 'PUMP'
  | 'DRAIN_PUMP'
  | 'SENSOR'
  | 'THERMOSTAT'
  | 'VALVE'
  | 'SOLENOID_VALVE'
  | 'WATER_VALVE'
  | 'HEATER'
  | 'DEFROST_HEATER'
  | 'CAPACITOR'
  | 'RELAY'
  | 'OVERLOAD_PROTECTOR'
  | 'INVERTER_MODULE'
  | 'POWER_MODULE'
  | 'DISPLAY_BOARD'
  | 'INTERFACE_BOARD'
  | 'HARNESS'
  | 'CONNECTOR'
  | 'SWITCH'
  | 'PRESSURE_SWITCH'
  | 'DAMPER'
  | 'EVAPORATOR'
  | 'CONDENSER'
  | 'FILTER_DRIER'
  | 'TUBING'
  | 'OTHER_COMPONENT';

export type EquipmentSubtype =
  | 'REFRIGERATOR'
  | 'FREEZER'
  | 'WASHING_MACHINE'
  | 'WASHER_DRYER'
  | 'AIR_CONDITIONER'
  | 'MICROWAVE'
  | 'DISHWASHER'
  | 'DRYER'
  | 'OTHER_EQUIPMENT';

export type CanonicalEntitySubtype =
  | ComponentSubtype
  | EquipmentSubtype
  | 'LABEL'
  | 'DOCUMENT_MARKING'
  | 'UNKNOWN';

export type TechnicalMarkingClassification =
  | 'BRAND'
  | 'MANUFACTURER'
  | 'MODEL_CODE'
  | 'PART_NUMBER'
  | 'SERIAL_NUMBER'
  | 'SERIAL'
  | 'GTIN_EAN'
  | 'VOLTAGE'
  | 'VOLTAGE_MARKING'
  | 'CURRENT'
  | 'FREQUENCY'
  | 'POWER'
  | 'RESISTANCE'
  | 'CAPACITANCE'
  | 'PRESSURE'
  | 'REFRIGERANT'
  | 'REFRIGERANT_CHARGE'
  | 'TEMPERATURE'
  | 'DATE'
  | 'DATE_CODE'
  | 'PRODUCTION_CODE'
  | 'CERTIFICATION'
  | 'PCB_CODE'
  | 'OEM_CODE'
  | 'REVISION'
  | 'COMPONENT_MARKING'
  | 'UNKNOWN_CODE'
  | 'UNKNOWN';

export interface PrimaryEntityData {
  kind: EntityKind;
  subtype: CanonicalEntitySubtype | string;
  manufacturer?: string | null;
  model?: string | null;
  partNumber?: string | null;
  type?: string | null;
  confidence: SpecialistConfidenceLevel;
  score?: number;
  evidence?: string[];
  conflictingEvidence?: string[];
  description?: string;
}

export interface TechnicalEntityCandidate {
  kind: EntityKind;
  subtype: CanonicalEntitySubtype | string;
  score: number;
  confidence: SpecialistConfidenceLevel;
  evidence: string[];
  conflictingEvidence: string[];
  details?: {
    manufacturer?: string | null;
    model?: string | null;
    partNumber?: string | null;
    voltage?: string | null;
    frequency?: string | null;
    power?: string | null;
    capacitance?: string | null;
    resistance?: string | null;
    refrigerant?: string | null;
    matchedApplication?: string | null;
  };
}

export type VisualObjectType =
  | 'PCB_CONTROL_BOARD'
  | 'EVAPORATOR'
  | 'CONDENSER'
  | 'COMPRESSOR'
  | 'FAN'
  | 'MOTOR'
  | 'PUMP'
  | 'SENSOR'
  | 'HARNESS'
  | 'CONNECTOR'
  | 'LABEL'
  | 'DRUM'
  | 'AGITATOR'
  | 'REFRIGERATOR_INTERIOR'
  | 'WASHING_MACHINE_INTERIOR'
  | 'AIR_CONDITIONER_UNIT'
  | 'AIR_CONDITIONER'
  | 'APPLIANCE_UNKNOWN'
  | 'UNKNOWN_COMPONENT'
  | 'OTHER'
  | 'OTHER_COMPONENT';

export type EquipmentCategoryType =
  | 'REFRIGERATOR'
  | 'FREEZER'
  | 'WASHING_MACHINE'
  | 'WASHER_DRYER'
  | 'AIR_CONDITIONER'
  | 'MICROWAVE'
  | 'OTHER'
  | 'UNKNOWN';

export type VisualIdentificationStatus =
  | 'CONFIRMED'
  | 'CONFIRMED_EXTERNAL'
  | 'PARTIAL'
  | 'NOT_CONFIRMED'
  | 'CONFLICTING_EVIDENCE'
  | 'INSUFFICIENT_EVIDENCE';

export interface VisualObjectItem {
  label: VisualObjectType | string;
  confidence: SpecialistConfidenceLevel;
  visibleEvidence: string;
}

export interface VisibleMarkingItem {
  text: string;
  normalizedText?: string;
  type?: TechnicalMarkingClassification;
  classification: TechnicalMarkingClassification;
  confidence: SpecialistConfidenceLevel | number;
  description?: string;
  matchedPartNumber?: string;
  matchedApplication?: string;
  matchedManufacturer?: string;
}

export interface ComponentDetails {
  manufacturer?: string;
  model?: string;
  partNumber?: string;
  type?: string;
  voltage?: string;
  frequency?: string;
}

export interface ConfirmationLevelsData {
  visualObjectConfidence: SpecialistConfidenceLevel;
  ocrConfidence: SpecialistConfidenceLevel;
  componentIdentificationConfidence: SpecialistConfidenceLevel;
  equipmentModelConfidence: SpecialistConfidenceLevel;
}

export interface PartialIdentificationData {
  componentType: string;
  identifiedCodes: string[];
  primaryCode?: string;
  markedVoltage?: string;
  matchedApplication?: string;
  matchedManufacturerGroup?: string;
  sources: string[];
  confirmedFacts: string[];
  unconfirmedFacts: string[];
  recommendedNextAction: string;
  component?: {
    manufacturer?: string;
    model?: string;
  };
}

export interface TechnicalClaimItem {
  claimId: string;
  parameter: string;
  value: string;
  unit?: string;
  evidenceIds: string[];
  claimStatus: 'CONFIRMED' | 'NOT_CONFIRMED';
  categoryCompatibility: boolean;
  source?: 'IMAGE_OCR' | 'INTERNAL_DATABASE' | 'CATALOG_EXACT_MATCH' | 'DOCUMENT' | 'WEB_VALIDATED' | 'MISSING_CABINET_LABEL';
}

export interface VisualObjectClassificationData {
  primaryObjects: VisualObjectType[];
  detectedFeatures: string[];
  equipmentCategory: EquipmentCategoryType;
  categoryConfidence: SpecialistConfidenceLevel;
  confidenceReason: string;
  hardConstraintsApplied: string[];
  incompatibleCategoriesBlocked: EquipmentCategoryType[];
  categoryGateOpen: boolean;
  categoryGateReason?: string;
  allowedSpecificationFields: string[];
  blockedSpecifications: { field: string; value: string; reason: string }[];
  validatedSpecifications: { field: string; value: string; unit?: string; confidence: SpecialistConfidenceLevel }[];
}

export interface PcbOcrIdentifierItem {
  rawText: string;
  normalizedText: string;
  classification: 'PART_NUMBER' | 'PCB_CODE' | 'REVISION' | 'VOLTAGE_MARKING' | 'COMPONENT_MARKING' | 'UNKNOWN';
  confidence: 'Alta' | 'Média' | 'Baixa';
  description?: string;
  matchedPartNumber?: string;
  matchedApplication?: string;
  matchedManufacturer?: string;
}

export interface PcbOcrExtractionData {
  isPcbImage: boolean;
  modelStatus: 'CONFIRMED' | 'NOT_CONFIRMED' | 'UNCONFIRMED_PCB_APPLICATION';
  extractedIdentifiers: PcbOcrIdentifierItem[];
  possibleBoardIdentification?: string;
  possibleApplianceApplication?: string;
  voltageMarkings?: string[];
  visualSimilarityBlocked?: boolean;
  blockedModel?: string;
  blockingReason?: string;
}

export interface VisualAnalysisData {
  componentesIdentificados: string[];
  componentesSuspeitos: string[];
  nivelConfianca: 'Alta' | 'Média' | 'Baixa';
  influenciaHipoteses: string;
  proximoTesteRecomendado: string;
  necessitaNovaFoto?: boolean;
  motivoSolicitacaoNovaFoto?: string;
  pcbOcrExtraction?: PcbOcrExtractionData;
  visualClassification?: VisualObjectClassificationData;
}

export interface DiagnosticHypothesisItem {
  id: string;
  causa: string;
  componente: string;
  probabilidadeInicial: number; // 0 - 100%
  probabilidadeAtual: number; // 0 - 100%
  status: 'ativa' | 'descartada' | 'confirmada';
  justificativa: string;
  motivoDescarte?: string;
  proximoTeste?: string;
}

export interface DiagnosticEngineData {
  causaRaizProvavel?: string;
  percentualConfianca: number; // 0 - 100%
  componenteResponsavel?: string;
  procedimentoRecomendado?: string;
  proximoTesteMaisEficiente?: string;
  hipoteses: DiagnosticHypothesisItem[];
  hipotesesDescartadasList?: {
    causa: string;
    componente: string;
    motivoDescarte: string;
  }[];
}

export interface TechnicalMeasurementRecord {
  parametro: string;
  valor: string;
  unidade?: string;
  statusOk?: boolean;
  observacao?: string;
}

export interface TechnicalSessionMemory {
  equipamento: string | null;
  fabricante: string | null;
  modelo: string | null;
  categoria: string | null;
  tecnologia: string | null;
  codigoErro: string | null;
  sintomas: string[];
  historico: string[];
  hipotesesLevantadas: string[];
  hipotesesDescartadas: string[];
  hipoteseAtual: string | null;
  medicoesRealizadas: TechnicalMeasurementRecord[];
  componentesTestados: string[];
  componentesDescartados: string[];
  componentesSuspeitos: string[];
  documentacaoUtilizada: string[];
  paginaManual: string | number | null;

  // BUILD F-03 — Estado das Hipóteses Estruturadas
  hipotesesEstruturadas?: DiagnosticHypothesisItem[];
  hipotesesDescartadasDetalhadas?: { causa: string; componente: string; motivoDescarte: string }[];

  // BUILD F-04 — Histórico de Análises Visuais do Atendimento
  analiseVisualHistorico?: VisualAnalysisData[];

  // FASE 1.5 — Controle de Raciocínio, Intenção e Entidades
  queryUnderstanding?: QueryUnderstandingData;
}

export interface VisualResultMeta {
  source: 'API' | 'VISUAL_CACHE' | 'OFFLINE_CACHE';
  imageFingerprint: string;
  schemaVersion: string;
  createdAt: number;
}

export interface DiagnosisResult {
  _resultMeta?: VisualResultMeta;
  brand: string | null;
  model: string | null;
  type: string;
  description: string;
  iaSummary?: string;
  commercialName?: string;
  manufacturerCode?: string;
  capacity?: string;
  family?: string;
  evaporatorModel?: string;
  condenserModel?: string;
  voltage?: string;
  refrigerant?: string;
  externalConsensusCount?: number;
  externalConsensusSources?: Array<{
    name: string;
    tier: number;
    url?: string;
    domain?: string;
    matchConfidence?: string;
    evidenceExtracted?: string[];
  }>;
  identificationStatus?: VisualIdentificationStatus;
  missingEvidenceGuidance?: string;
  confirmationLevels?: ConfirmationLevelsData;
  partialIdentification?: PartialIdentificationData;
  visualObjects?: VisualObjectItem[];
  visibleMarkings?: VisibleMarkingItem[];
  technicalClaims?: TechnicalClaimItem[];
  categoryGateOpen?: boolean;
  categoryConfidence?: SpecialistConfidenceLevel;
  generalInfo?: {
    dimensions?: string;
    weight?: string;
    voltage?: string;
    consumption?: string;
    power?: string;
    internalComponents?: string;
    connectors?: string;
    versions?: string;
    compatibilities?: string;
    family?: string;
    refrigerantGas?: string;
    gasCharge?: string;
    compressorType?: string;
    motors?: string;
    resistances?: string;
    fuses?: string;
    sensors?: string;
    toolsNeeded?: string;
    frequency?: string;
    current?: string;
    oilType?: string;
    climaticClass?: string;
    defrostType?: string;
    washCapacityKg?: string;
    spinSpeedRpm?: string;
    waterConsumption?: string;
    capacityLiters?: string;
    capacityBtu?: string;
    [key: string]: any;
  };
  boards?: {
    code: string;
    name: string;
    description: string;
    function: string;
    compatibility: string;
    [key: string]: any;
  }[];
  components?: {
    name: string;
    type?: string;
    description: string;
    function?: string;
    code?: string;
    location?: string;
    nominalValue?: string;
    datasheet?: string;
    equivalents?: string;
    substitutions?: string;
    [key: string]: any;
  }[];
  frequentFaults?: any[];
  commonFaults?: any[];
  errorCodes?: any[];
  videos?: any[];
  manuals?: any[];
  parts?: any[];
  schematics?: any;
  procedures?: any[];
  applianceImageUrl?: string;
  [key: string]: any;
}

// ==========================================
// FASE 1.5 — CONTROLE DE RACIOCÍNIO, ENTIDADES E EVIDÊNCIAS
// ==========================================

export type TechnicalQueryIntent = 
  | 'PART_COMPATIBILITY'
  | 'FAULT_DIAGNOSIS'
  | 'COMPONENT_TEST'
  | 'TECHNICAL_SPECIFICATION'
  | 'ERROR_CODE'
  | 'SCHEMATIC_QUERY'
  | 'GENERAL_TECHNICAL_QUERY'
  | 'QUALITY_ANALYSIS';

export interface ExtractedTechnicalEntity {
  rawText: string;
  brand: string;
  manufacturerGroup: string; // Whirlpool, Electrolux Group, Samsung, LG, etc.
  modelCode: string;
  category: string;
  role: 'primary' | 'source' | 'target' | 'reference';
  confidence: number;
}

export interface QueryUnderstandingData {
  intent: TechnicalQueryIntent;
  intentConfidence: number; // 0 - 1
  entities: ExtractedTechnicalEntity[];
  targetComponent?: string;
  componentCode?: string;
  symptomOrError?: string;
  hasCrossManufacturerConflict: boolean;
  conflictDetails?: string;
  searchDirectives: {
    queries: string[];
    filterBrands: string[];
    filterModels: string[];
  };
}

export interface CompatibilityVerdictData {
  status: 'COMPATIBLE' | 'INCOMPATIBLE' | 'CONDITIONAL' | 'INSUFFICIENT_DATA' | 'NOT_CONFIRMED';
  modelA: { brand: string; model: string; group: string; type: string };
  modelB: { brand: string; model: string; group: string; type: string };
  componentName: string;
  justification: string;
  recommendations: string[];
  requiredPartCodeA?: string;
  requiredPartCodeB?: string;
}

export interface SpecialistChatConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  isFavorite?: boolean;
  messages: SpecialistAiMessage[];
  contextModel?: string;
  contextBrand?: string;
  contextBoard?: string;
  sessionMemory?: TechnicalSessionMemory;
  guidedSessionId?: string;
  guidedSession?: GuidedDiagnosticSession;
  linkedOsId?: string;
}

export interface SpecialistAuditRecord {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  tenantId: string;
  sessionId: string;
  question: string;
  answerSummary: string;
  confidence: SpecialistConfidenceLevel;
  documentsUsed: string[];
  responseTimeMs: number;
}

export interface AssistedDiagnosticSession {
  id: string;
  equipmentType: string;
  brand: string;
  modelCode: string;
  boardCode?: string;
  initialSymptom: string;
  currentStepIndex: number;
  answers: Record<string, string>;
  measurements: Record<string, string>;
  possibleCauses: {
    cause: string;
    component: string;
    probabilityPct: number;
    docCitation?: CitedDocumentRef;
  }[];
  finalDiagnosis?: string;
  status: 'active' | 'completed' | 'abandoned';
}

// ==========================================
// FASE 2 — PESQUISA WEB CONTROLADA E GROUNDING EXTERNO
// ==========================================

export interface EvidenceDecision {
  sufficient: boolean;
  reason: string;
  missingEvidence: string[];
  allowExternalSearch: boolean;
}

export type SourceClassification = 
  | 'OFFICIAL_MANUFACTURER'
  | 'OFFICIAL_DOCUMENT'
  | 'AUTHORIZED_PARTNER'
  | 'TECHNICAL_REFERENCE'
  | 'COMMUNITY'
  | 'MARKETPLACE'
  | 'UNKNOWN';

export type EntityMatchLevel = 
  | 'EXACT_MODEL'
  | 'EXACT_PART_NUMBER'
  | 'VERIFIED_APPLICATION'
  | 'RELATED_FAMILY'
  | 'GENERIC_BRAND'
  | 'ENTITY_MISMATCH'
  | 'UNKNOWN';

export interface ExternalValidatedSource {
  id: string;
  url: string;
  title: string;
  domain: string;
  manufacturer?: string;
  modelMatch?: string;
  partNumberMatch?: string;
  sourceType: SourceClassification;
  entityMatch: EntityMatchLevel;
  extractedSnippet?: string;
  accessDate: string;
  isOfficialOrAuthorized: boolean;
  isMarketplace: boolean;
  relevanceScore: number;
}

export interface TechnicalClaimEvidence {
  claim: string;
  evidenceId?: string;
  sourceType: 'OFFICIAL_NEXUSTECH_DOC' | 'TENANT_PRIVATE_DOC' | 'OFFICIAL_EXTERNAL_DOC' | 'MANUFACTURER_PORTAL' | 'AUTHORIZED_PARTNER' | 'TECHNICAL_REFERENCE' | 'COMPLEMENTARY_SOURCE';
  sourceTitle: string;
  sourceUrl?: string;
  entityMatch: EntityMatchLevel;
  confirmationStatus: 'CONFIRMED' | 'PARTIALLY_CONFIRMED' | 'NOT_CONFIRMED';
  extractedSnippet?: string;
}

// ==========================================
// FASE 2.5 — VALIDAÇÃO CRUZADA DE FONTES & CURADORIA ASSISTIDA
// ==========================================

export interface EvidenceClaim {
  id: string;
  field: string; // 'sensorResistance' | 'refrigerantType' | 'refrigerantCharge' | 'partNumber' | 'voltage' | 'pinout' | 'compatibleModels' | 'errorCodeMeaning' | 'sensorCurve' | 'compressorModel' | 'procedureStep' | 'compatibilityVerdict';
  rawText: string;
  normalizedValue: string | number;
  numericValue?: number;
  unit?: string; // 'ohm' | 'kohm' | 'uF' | 'V' | 'A' | 'g' | 'kg' | 'W' | etc.
  condition?: string; // '25°C', '0°C', '127V', '220V', etc.
  entity: string; // e.g. 'BRE57AB', 'W10531315'
  evidenceId: string;
  sourceType: SourceClassification;
  authorityScore: number;
  url?: string;
  title?: string;
}

export type ConsensusStatus = 
  | 'CONFIRMED'
  | 'SUPPORTED'
  | 'CONFLICTING'
  | 'INSUFFICIENT'
  | 'REJECTED';

export interface EvidenceConsensus {
  id: string;
  claim: string;
  field: string;
  normalizedValue: string | number;
  unit?: string;
  condition?: string;
  entity: string;
  status: ConsensusStatus;
  confirmationLevel: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO';
  supportingEvidenceIds: string[];
  conflictingEvidenceIds: string[];
  bestSourceId?: string;
  bestSourceTitle?: string;
  bestSourceUrl?: string;
  bestSourceAuthority?: SourceClassification;
  entityMatch: EntityMatchLevel;
  divergenceDetails?: string;
}

export type CandidateCuratorStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'NEEDS_MORE_EVIDENCE';

export interface KnowledgeCandidate {
  id: string;
  manufacturer: string;
  model?: string;
  partNumber?: string;
  component?: string;
  category: string;
  title: string;
  summary: string;
  claims: EvidenceConsensus[];
  sourceIds: string[];
  sourceUrls: string[];
  sourceLastVerifiedAt?: string;
  confidenceStatus: 'CONFIRMED' | 'SUPPORTED' | 'CONFLICTING' | 'NEEDS_MORE_EVIDENCE';
  createdAt: number;
  status: CandidateCuratorStatus;
  scope: 'GLOBAL_CANDIDATE' | 'TENANT_CANDIDATE';
  tenantId?: string;
  validatorVersion: string;
}

export interface CrossSourceValidationResult {
  deduplicatedSources: ExternalValidatedSource[];
  rawEvidenceCount: number;
  deduplicatedCount: number;
  rejectedByEntityCount: number;
  extractedClaims: EvidenceClaim[];
  consensusList: EvidenceConsensus[];
  overallConsensusStatus: ConsensusStatus;
  confirmationLevel: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO';
  knowledgeCandidate?: KnowledgeCandidate;
  candidateCreationStatus: 'CREATED' | 'ALREADY_IN_KNOWLEDGE_BASE' | 'SKIPPED_INSUFFICIENT' | 'SKIPPED_CONFLICT' | 'SKIPPED_INTERNAL_EXISTS';
  internalConflictDetected: boolean;
  auditLog: {
    externalEvidenceCount: number;
    deduplicatedCount: number;
    rejectedByEntity: number;
    claimsExtracted: number;
    consensusConfirmed: number;
    consensusConflicting: number;
    knowledgeCandidateCreated: boolean;
    knowledgeCandidateStatus: string;
  };
}

// ==========================================
// FASE 3 — MEMÓRIA TÉCNICA ESTRUTURADA + GRAFO DE CONHECIMENTO
// ==========================================

export type KnowledgeEntityType =
  | 'MANUFACTURER'
  | 'MODEL'
  | 'PRODUCT_FAMILY'
  | 'COMPONENT'
  | 'PART_NUMBER'
  | 'ERROR_CODE'
  | 'SYMPTOM'
  | 'SPECIFICATION'
  | 'PROCEDURE'
  | 'DOCUMENT'
  | 'REAL_CASE';

export type KnowledgeRelationType =
  | 'HAS_MODEL'
  | 'HAS_COMPONENT'
  | 'USES_PART'
  | 'APPLIES_TO'
  | 'HAS_ERROR_CODE'
  | 'INDICATES'
  | 'CHECK_COMPONENT'
  | 'TESTED_BY'
  | 'SUPPORTED_BY'
  | 'DESCRIBES'
  | 'HAS_SPECIFICATION'
  | 'INVOLVES_MODEL'
  | 'REPLACED_PART'
  | 'RESOLVED_SYMPTOM'
  | 'OBSERVED_SYMPTOM'
  | 'HAS_PROCEDURE'
  | 'RELATED_FAMILY'
  | 'BELONGS_TO_GROUP';

export interface KnowledgeEntity {
  id: string; // Deterministic ID, e.g. MODEL:brastemp:bre57ab
  type: KnowledgeEntityType;
  canonicalName: string;
  normalizedKey: string;
  manufacturer?: string;
  model?: string;
  metadata?: Record<string, unknown>;
  scope: 'GLOBAL' | 'TENANT';
  tenantId?: string;
  sourceIds: string[]; // Document or Case IDs
  createdAt: number;
  updatedAt: number;
}

export interface KnowledgeEdge {
  id: string; // Deterministic ID, e.g. EDGE:MODEL:brastemp:bre57ab--HAS_COMPONENT--COMPONENT:sensor_de_degelo
  fromEntityId: string;
  toEntityId: string;
  relationType: KnowledgeRelationType | string;
  evidenceIds: string[]; // MANDATORY — No relationship without verified evidence
  confidenceStatus: 'CONFIRMED' | 'SUPPORTED' | 'CONFLICTING' | 'INSUFFICIENT';
  sourceType: string; // 'OFFICIAL_DOCUMENT' | 'TECHNICAL_DATABASE' | 'APPROVED_CANDIDATE' | 'REAL_CASE'
  scope: 'GLOBAL' | 'TENANT';
  tenantId?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface StructuredSpecification {
  parameter: string; // e.g. 'sensorResistance', 'refrigerantCharge', 'capacitance', 'voltage'
  value: number | string;
  unit?: string; // 'ohm', 'kohm', 'uF', 'V', 'A', 'g', 'kg', 'W'
  condition?: {
    temperatureC?: number;
    voltage?: number;
    testMode?: string;
    [key: string]: unknown;
  };
  rawTextSnippet?: string;
  documentId?: string;
  documentName?: string;
  pageNumber?: number;
  confidenceStatus: 'CONFIRMED' | 'SUPPORTED' | 'CONFLICTING' | 'INSUFFICIENT';
}

export interface TechnicalPattern {
  id: string;
  modelId?: string;
  modelCode?: string;
  familyId?: string;
  symptomId: string;
  symptomName: string;
  associatedComponents: {
    componentId: string;
    componentName: string;
    occurrenceCount: number;
    partNumbers?: string[];
  }[];
  sampleSize: number; // Total observed cases for this model/symptom pair
  sourceCaseIds: string[];
  scope: 'GLOBAL' | 'TENANT';
  tenantId?: string;
  updatedAt: number;
}

export interface GraphQueryResult {
  entities: KnowledgeEntity[];
  edges: KnowledgeEdge[];
  specifications: StructuredSpecification[];
  patterns: TechnicalPattern[];
  directEvidenceCount: number;
  nodesVisited: number;
  depth: number;
  formattedTriples: string[];
  audit: {
    graphEntitiesMatched: number;
    graphEdgesMatched: number;
    graphDepth: number;
    graphEvidenceIds: string[];
    graphLatencyMs: number;
    graphFallback: boolean;
  };
}

// ==========================================
// FASE 3.5 — VERIFICADOR TÉCNICO DETERMINÍSTICO
// ==========================================

export type TechnicalClaimType =
  | 'SPECIFICATION'
  | 'PART_COMPATIBILITY'
  | 'PART_APPLICATION'
  | 'ERROR_CODE_MEANING'
  | 'REFRIGERANT_TYPE'
  | 'REFRIGERANT_CHARGE'
  | 'VOLTAGE'
  | 'RESISTANCE'
  | 'TEMPERATURE_CONDITION'
  | 'PINOUT'
  | 'PROCEDURE'
  | 'MODEL_ASSOCIATION'
  | 'CASE_PATTERN'
  | 'OTHER_TECHNICAL';

export type ClaimVerificationStatus =
  | 'VERIFIED'
  | 'SUPPORTED'
  | 'UNSUPPORTED'
  | 'CONFLICTING'
  | 'ENTITY_MISMATCH'
  | 'VALUE_MISMATCH'
  | 'CONDITION_MISMATCH'
  | 'SOURCE_INVALID';

export type ClaimCriticality = 'CRITICAL' | 'MEDIUM' | 'LOW';

export type ClaimCategory =
  | 'FACTUAL_TECHNICAL_CLAIM'
  | 'SAFE_GUIDANCE'
  | 'HYPOTHESIS'
  | 'USER_OBSERVATION';

export interface ExtractedTechnicalClaim {
  id: string;
  type: TechnicalClaimType;
  category: ClaimCategory;
  criticality: ClaimCriticality;
  rawText: string;
  model?: string;
  brand?: string;
  component?: string;
  parameter?: string;
  value?: string | number;
  normalizedValue?: number;
  unit?: string;
  condition?: {
    temperatureC?: number;
    voltage?: number;
    [key: string]: unknown;
  };
  partNumber?: string;
  targetModel?: string;
  errorCode?: string;
  refrigerant?: string;
  evidenceId?: string;
  status: ClaimVerificationStatus;
  statusReason?: string;
  verifiedSource?: string;
}

export interface VerifiedClaim {
  claimId: string;
  type: TechnicalClaimType;
  statement: string;
  status: 'VERIFIED' | 'SUPPORTED';
  evidenceSource: string;
  evidenceId?: string;
  isOfficial: boolean;
}

export interface RejectedClaim {
  claimId: string;
  type: TechnicalClaimType;
  statement: string;
  status: ClaimVerificationStatus;
  reason: string;
  criticality: ClaimCriticality;
  expectedValue?: string;
}

export interface VerificationWarning {
  code: string;
  message: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  claimId?: string;
}

export interface TechnicalVerificationAudit {
  queryId?: string;
  intent?: string;
  verifiedClaimCount: number;
  supportedClaimCount: number;
  rejectedClaimCount: number;
  warningCount: number;
  finalStatus: 'VERIFIED' | 'VERIFIED_WITH_WARNINGS' | 'INSUFFICIENT_EVIDENCE' | 'CONFLICTING_EVIDENCE' | 'BLOCKED';
  verifierVersion: string;
  durationMs: number;
  offlineFallback: boolean;
}

export interface TechnicalVerificationResult {
  passed: boolean;
  status: 'VERIFIED' | 'VERIFIED_WITH_WARNINGS' | 'INSUFFICIENT_EVIDENCE' | 'CONFLICTING_EVIDENCE' | 'BLOCKED';
  verifiedClaims: VerifiedClaim[];
  rejectedClaims: RejectedClaim[];
  warnings: VerificationWarning[];
  correctedResponse?: string;
  claimsExtracted: ExtractedTechnicalClaim[];
  audit: TechnicalVerificationAudit;
}

// ==========================================
// FASE 4 — DIAGNÓSTICO GUIADO POR EVIDÊNCIA
// ==========================================

export type DiagnosticSessionStatus =
  | 'ACTIVE'
  | 'WAITING_USER'
  | 'CONCLUDED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'CANCELLED';

export type DiagnosticObservationSource = 'USER_OBSERVATION' | 'USER_VISUAL_EVIDENCE';

export interface DiagnosticObservation {
  id: string;
  text: string;
  category?: 'USER_OBSERVATION' | 'USER_VISUAL_EVIDENCE' | 'SYMPTOM';
  timestamp: number;
  source: DiagnosticObservationSource;
  relatedComponent?: string;
  imageUrl?: string;
}

export type DiagnosticMeasurementParameter =
  | 'VOLTAGE'
  | 'RESISTANCE'
  | 'CURRENT'
  | 'CONTINUITY'
  | 'TEMPERATURE'
  | 'PRESSURE'
  | 'FREQUENCY'
  | 'OTHER';

export type DiagnosticMeasurementResult =
  | 'NORMAL'
  | 'OUT_OF_RANGE'
  | 'INCONCLUSIVE'
  | 'NOT_MEASURED';

export interface DiagnosticMeasurementExpected {
  min?: number;
  max?: number;
  nominal?: number;
  unit?: string;
  condition?: string;
  evidenceIds?: string[];
  sourceName?: string;
  isOfficial?: boolean;
}

export interface DiagnosticMeasurement {
  id: string;
  target: string;
  parameter: DiagnosticMeasurementParameter;
  value?: number;
  unit?: string;
  measurementPoints?: string;
  expected?: DiagnosticMeasurementExpected;
  result: DiagnosticMeasurementResult;
  source: 'USER_MEASUREMENT';
  timestamp: number;
}

export type HypothesisStatus =
  | 'POSSIBLE'
  | 'SUPPORTED'
  | 'WEAKENED'
  | 'REJECTED'
  | 'CONFIRMED';

export type HypothesisSource =
  | 'KNOWLEDGE'
  | 'CASE_PATTERN'
  | 'INFERENCE';

export interface DiagnosticHypothesis {
  id: string;
  component?: string;
  cause: string;
  status: HypothesisStatus;
  supportingEvidenceIds: string[];
  contradictingEvidenceIds: string[];
  supportingObservations: string[];
  contradictingObservations: string[];
  source: HypothesisSource;
  discriminatingTest?: string;
  priorityOrder?: number;
}

export interface DiagnosticStep {
  stepNumber: number;
  title: string;
  instruction: string;
  targetComponent: string;
  parameter?: DiagnosticMeasurementParameter;
  testType: 'OBSERVATION' | 'MEASUREMENT' | 'INSPECTION';
  measurementPoints?: string;
  multimeterScale?: string;
  expectedValueDescription?: string;
  expected?: DiagnosticMeasurementExpected;
  optionsToReport: string[];
  safetyNotice?: string;
  technicalRationale?: string;
  evidenceSource?: string;
  evidenceId?: string;
  isOfficialProcedure?: boolean;
}

export type DiagnosticConclusionClassification =
  | 'CONFIRMED'
  | 'STRONGLY_SUPPORTED'
  | 'INCONCLUSIVE'
  | 'CONFLICTING_EVIDENCE';

export interface DiagnosticConclusion {
  classification: DiagnosticConclusionClassification;
  summary: string;
  rootCause: string;
  affectedComponent?: string;
  partNumber?: string;
  partNumberConfirmed: boolean;
  supportingEvidences: string[];
  determiningMeasurements: DiagnosticMeasurement[];
  determiningObservations: DiagnosticObservation[];
  recommendedProcedure: string;
  isOfficialProcedure: boolean;
  procedureSource?: string;
}

export interface GuidedDiagnosticSession {
  id: string;
  tenantId: string;
  equipment: {
    manufacturer?: string;
    model?: string;
    category?: string;
    boardCode?: string;
  };
  initialComplaint: string;
  observations: DiagnosticObservation[];
  measurements: DiagnosticMeasurement[];
  hypotheses: DiagnosticHypothesis[];
  currentStep?: DiagnosticStep;
  stepHistory?: DiagnosticStep[];
  conclusion?: DiagnosticConclusion;
  status: DiagnosticSessionStatus;
  linkedOsId?: string;
  createdAt: number;
  updatedAt: number;
}

// =============================================================================
// FASE 4.5 — APRENDIZADO OPERACIONAL CONTROLADO (MEMÓRIA TÉCNICA ESTRUTURADA)
// =============================================================================

export type OperationalCaseFinalResult =
  | 'RESOLVED'
  | 'PARTIALLY_RESOLVED'
  | 'NOT_RESOLVED'
  | 'RETURN_REQUIRED'
  | 'INCONCLUSIVE';

export type OperationalCaseQuality =
  | 'HIGH_QUALITY'
  | 'MEDIUM_QUALITY'
  | 'LOW_QUALITY';

export type OperationalProcedureType =
  | 'OFFICIAL_PROCEDURE'
  | 'CASE_BASED_PROCEDURE';

export type OperationalPartReplacementResult =
  | 'PART_REPLACED'
  | 'PART_REPLACEMENT_RESOLVED_ISSUE'
  | 'NOT_APPLICABLE';

export type OperationalAnomalyStatus =
  | 'OBSERVED'
  | 'PENDING_REVIEW'
  | 'DISMISSED'
  | 'CONFIRMED_BY_CURATOR';

export interface OperationalTechnicalCase {
  id: string;
  tenantId: string;

  sourceOsId?: string;
  diagnosticSessionId?: string;

  equipment: {
    manufacturer?: string;
    model?: string;
    family?: string;
    category?: string;
  };

  initialSymptoms: string[];
  canonicalSymptom?: string;

  observations: string[];

  measurements: Array<{
    parameter: string;
    value?: number;
    unit?: string;
    result?: string;
    target?: string;
  }>;

  confirmedCause?: string;

  affectedComponents: string[];

  replacedPartNumbers?: string[];
  partReplacementResult?: OperationalPartReplacementResult;

  performedProcedures: string[];
  procedureType?: OperationalProcedureType;

  finalResult: OperationalCaseFinalResult;

  quality: OperationalCaseQuality;
  qualityReasons?: string[];

  evidenceIds: string[];

  createdAt: number;
  updatedAt: number;
}

export interface OperationalTechnicalPattern {
  id: string;
  tenantId: string;

  manufacturer?: string;
  model?: string;
  family?: string;
  category?: string;

  canonicalSymptom: string;

  caseCount: number;

  confirmedCauses: Array<{
    cause: string;
    count: number;
  }>;

  involvedComponents: Array<{
    component: string;
    count: number;
  }>;

  replacedParts: Array<{
    partNumber: string;
    count: number;
  }>;

  resolvedCount: number;
  returnCount: number;
  inconclusiveCount: number;

  sourceCaseIds: string[];

  updatedAt: number;
}

export interface OperationalAnomaly {
  id: string;
  tenantId: string;

  entityId?: string;
  patternId: string;

  description: string;
  divergenceDetails?: string;

  caseCount: number;
  sourceCaseIds: string[];

  status: OperationalAnomalyStatus;

  createdAt: number;
  updatedAt: number;
}

export interface OperationalQueryFilter {
  tenantId: string;
  model?: string;
  family?: string;
  category?: string;
  symptom?: string;
  limit?: number;
}

export interface OperationalHistorySummary {
  model?: string;
  symptom?: string;
  sampleSize: number;
  isSmallSample: boolean; // n < 3
  sampleSizeNotice: string;
  topConfirmedCauses: Array<{
    cause: string;
    frequencyText: string;
    count: number;
  }>;
  topInvolvedComponents: Array<{
    component: string;
    frequencyText: string;
    count: number;
  }>;
  resolvedCount: number;
  returnCount: number;
  returnNotice?: string;
  patterns: OperationalTechnicalPattern[];
  operationalNotice: string;
}

// =============================================================================
// FASE 5 — INTELIGÊNCIA PREVENTIVA E QUALIDADE TÉCNICA
// =============================================================================

export type TechnicalQualitySignalType =
  | 'HIGH_RETURN_PATTERN'
  | 'REWORK_PATTERN'
  | 'RECURRING_COMPONENT'
  | 'RECURRING_SYMPTOM'
  | 'LOW_SUCCESS_PROCEDURE'
  | 'MODEL_RECURRENCE'
  | 'OPERATIONAL_ANOMALY'
  | 'INSUFFICIENT_SAMPLE'
  | 'PART_REPLACED_UNRESOLVED';

export type QualitySampleSizeClassification =
  | 'VERY_SMALL_SAMPLE'  // n < 3
  | 'SMALL_SAMPLE'       // 3 <= n < 6
  | 'MODERATE_SAMPLE'    // 6 <= n < 15
  | 'LARGE_SAMPLE';      // n >= 15

export type QualitySignalLevel =
  | 'INFO'
  | 'ATTENTION'
  | 'REVIEW_RECOMMENDED';

export type QualityEvidenceStatus =
  | 'OBSERVED_IN_FIELD'
  | 'CORRELATED'
  | 'DIVERGENT_FROM_MANUAL'
  | 'INCONCLUSIVE';

export interface TechnicalQualitySignal {
  id: string;
  tenantId: string;

  type: TechnicalQualitySignalType;
  level: QualitySignalLevel;

  title: string;
  description: string;

  manufacturer?: string;
  model?: string;
  component?: string;
  partNumber?: string;
  symptom?: string;
  procedure?: string;

  sampleSize: number;
  sampleClassification: QualitySampleSizeClassification;
  sampleNotice: string;

  observedCount: number;
  returnCount?: number;
  reworkCount?: number;
  resolvedCount?: number;

  frequencyText: string;
  recommendationText?: string;

  sourceCaseIds: string[];

  evidenceStatus: QualityEvidenceStatus;

  status: 'ACTIVE' | 'REVIEWED' | 'DISMISSED';

  createdAt: number;
  updatedAt: number;
}

export interface TechnicalBulletinCandidate {
  id: string;
  tenantId: string;
  signalId?: string;

  title: string;
  manufacturer?: string;
  model?: string;
  affectedComponent?: string;
  canonicalSymptom?: string;

  summary: string;
  observationDetails: string;
  sampleSize: number;
  observedRatioText: string;

  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

  sourceCaseIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface TechnicalQualityFilter {
  tenantId: string;
  model?: string;
  manufacturer?: string;
  component?: string;
  timeRangeDays?: number; // 30, 90, 365, 0 (all time)
  minSampleSize?: number;
}

export interface TechnicalQualitySummary {
  tenantId: string;
  period: {
    from: number;
    to: number;
    label: string;
  };

  completedCases: number;
  resolvedCases: number;
  returnCases: number;
  reworkCases: number;

  firstVisitResolutionCount: number;
  firstVisitResolutionText: string;

  returnRateText: string;
  reworkRateText: string;

  signals: TechnicalQualitySignal[];
  bulletinCandidates: TechnicalBulletinCandidate[];

  topReturningModels: Array<{
    model: string;
    manufacturer?: string;
    totalCases: number;
    returnCount: number;
    ratioText: string;
  }>;

  topRecurringComponents: Array<{
    component: string;
    partNumber?: string;
    totalCases: number;
    occurrenceCount: number;
    returnCount: number;
    ratioText: string;
  }>;

  dataQuality: 'HIGH' | 'MEDIUM' | 'LOW';
  dataQualityNotice: string;
  operationalDisclaimer: string;
}







