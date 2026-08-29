import {
  GlobalKnowledgeDocument,
  GlobalUserRef
} from '../types/globalKnowledge';
import {
  SpecialistAiMessage,
  SpecialistChatConversation,
  SpecialistConfidenceLevel,
  CitedDocumentRef,
  LinkedDiagramRef,
  LinkedBulletinRef,
  LinkedFirmwareRef,
  LinkedComponentRef,
  AssistedDiagnosticSession,
  TechnicalSessionMemory,
  TechnicalMeasurementRecord,
  DiagnosticEngineData,
  DiagnosticHypothesisItem,
  VisualAnalysisData,
  QueryUnderstandingData,
  EvidenceDecision,
  ExternalValidatedSource,
  TechnicalClaimEvidence,
  EvidenceConsensus,
  KnowledgeCandidate,
  CrossSourceValidationResult,
  GraphQueryResult,
  TechnicalPattern,
  GuidedDiagnosticSession,
  DiagnosticStep,
  DiagnosticConclusion
} from '../types/nexusAiSpecialist';
import {
  getGlobalDocuments,
  searchInDocumentText,
  logGlobalAudit
} from './GlobalKnowledgeService';
import { getTenantDocuments } from './TenantKnowledgeService';
import { getAllPipelineJobs } from './DocumentPipelineEngine';
import { getPrepopulatedTechnicalDatabase } from '../data/technicalDatabase';
import { CollaborativeNetworkService } from './CollaborativeNetworkService';
import { RealCaseService } from './RealCaseService';
import { NexusKnowledgeEngine } from '../core/knowledge';
import { HybridSearchEngine } from './HybridSearchEngine';
import { NexusAIReasoningEngine } from './NexusAIReasoningEngine';
import { ControlledWebSearchService } from './ControlledWebSearchService';
import { CrossSourceValidatorService } from './CrossSourceValidatorService';
import { CandidateCuratorService } from './CandidateCuratorService';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';
import { DeterministicTechnicalVerifier } from './DeterministicTechnicalVerifier';
import { PcbDeterministicOcrEngine } from './PcbDeterministicOcrEngine';
import { GuidedDiagnosticService } from './GuidedDiagnosticService';
import { OperationalLearningService } from './OperationalLearningService';
import { TechnicalQualityIntelligenceService } from './TechnicalQualityIntelligenceService';
import {
  OperationalHistorySummary,
  OperationalTechnicalPattern,
  TechnicalQualitySignal,
  TechnicalQualitySummary
} from '../types/nexusAiSpecialist';

const STORAGE_SPECIALIST_CHATS_KEY = 'nexustech_specialist_chats_v1';
const STORAGE_SPECIALIST_FAVORITES_KEY = 'nexustech_specialist_favorites_v1';
const STORAGE_SPECIALIST_RECENT_SEARCHES_KEY = 'nexustech_specialist_recent_searches_v1';

// Generate UUID
function generateId(prefix: string = 'spec'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

export interface RagContextResult {
  documentsFound: CitedDocumentRef[];
  diagramsFound: LinkedDiagramRef[];
  bulletinsFound: LinkedBulletinRef[];
  firmwareFound: LinkedFirmwareRef[];
  componentsFound: LinkedComponentRef[];
  realCasesFound?: {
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
  ocrSnippets: { docName: string; pageNumber: number; text: string }[];
  tablesContext: string[];
  knowledgeGraphTriples: string[];
  dbMatchesCount: number;
  rawTextContext: string;
  queryUnderstanding?: QueryUnderstandingData;
  graphResult?: GraphQueryResult;
  technicalPatterns?: TechnicalPattern[];
  operationalSummary?: OperationalHistorySummary;
  operationalPatterns?: OperationalTechnicalPattern[];
}

/**
 * Executes the RAG Engine: Intelligent Search + Knowledge Graph + Indexing + OCR + Base de Casos Reais + Phase 1.5 Reasoning + Phase 3 Structured Graph
 */
export async function buildRagContextForQuery(
  queryText: string,
  filterBrand?: string,
  filterModel?: string,
  tenantId?: string,
  sessionMemory?: TechnicalSessionMemory
): Promise<RagContextResult> {
  // FASE 1.5: Query Understanding & Entity Resolution
  const intentData = NexusAIReasoningEngine.classifyIntent(queryText);
  const queryUnderstanding = NexusAIReasoningEngine.extractAndValidateEntities(queryText, intentData.intent);

  const effectiveBrand = filterBrand || (queryUnderstanding.searchDirectives.filterBrands.length === 1 ? queryUnderstanding.searchDirectives.filterBrands[0] : undefined);
  const effectiveModel = filterModel || (queryUnderstanding.searchDirectives.filterModels.length === 1 ? queryUnderstanding.searchDirectives.filterModels[0] : undefined);

  // FASE 3: Query Knowledge Graph (Entities, Typed Edges with Evidence, Structured Specifications & Patterns)
  let graphResult: GraphQueryResult | undefined = undefined;
  try {
    const primaryEnt = queryUnderstanding.entities[0];
    graphResult = await NexusTechnicalGraphService.queryKnowledgeGraph({
      model: effectiveModel || primaryEnt?.modelCode,
      brand: effectiveBrand || primaryEnt?.brand,
      component: queryUnderstanding.targetComponent,
      partNumber: queryUnderstanding.componentCode,
      errorCode: sessionMemory?.codigoErro || undefined,
      symptom: sessionMemory?.sintomas?.[0] || queryText,
      intent: intentData.intent,
      tenantId,
      maxDepth: 2
    });
  } catch (graphErr) {
    console.warn('[RAG Engine] Falha na consulta ao Grafo de Conhecimento, fallback RAG puro ativo:', graphErr);
  }

  const qLower = queryText.toLowerCase().trim();
  const stopWords = new Set(['placa', 'uma', 'serve', 'para', 'com', 'onde', 'como', 'qual', 'de', 'do', 'da', 'em', 'no', 'na', 'que', 'dos', 'das', 'por', 'esta', 'este']);
  const tokens = qLower.split(/\s+/).filter(t => t.length > 2 && !stopWords.has(t));
  const targetModels = (queryUnderstanding.searchDirectives.filterModels || []).map(m => m.toUpperCase().trim());
  const isPartCompatIntent = queryUnderstanding.intent === 'PART_COMPATIBILITY';

  // 0. Execute 4-Layer Hybrid Retrieval Engine (Exact + Lexical + Semantic Embeddings + Priority Ranking)
  let hybridContext: any = null;
  try {
    hybridContext = await HybridSearchEngine.search({
      queryText,
      tenantId,
      filterBrand: effectiveBrand,
      filterModel: effectiveModel,
      limit: isPartCompatIntent ? 4 : 8
    });
  } catch (hybridErr) {
    console.warn('[RAG Engine] HybridSearchEngine execution warning, falling back to standard index:', hybridErr);
  }

  // Helper to check if a document is relevant to the queried entities/models
  const isDocRelevant = (docTitle: string, docModel?: string, docBrand?: string, docCategory?: string): boolean => {
    const titleUpper = (docTitle || '').toUpperCase();
    const modelUpper = (docModel || '').toUpperCase();
    const brandUpper = (docBrand || '').toUpperCase();

    if (targetModels.length > 0) {
      const matchesTargetModel = targetModels.some(tm => titleUpper.includes(tm) || modelUpper.includes(tm));
      if (matchesTargetModel) return true;
      if (isPartCompatIntent) {
        // Strict: compatibility queries ONLY accept docs matching model A or model B
        return false;
      }
      // For general queries, accept same brand if brand is unique
      if (effectiveBrand && brandUpper === effectiveBrand.toUpperCase()) {
        return true;
      }
      return false;
    }

    if (effectiveBrand) {
      return brandUpper.includes(effectiveBrand.toUpperCase()) || titleUpper.includes(effectiveBrand.toUpperCase());
    }

    return tokens.some(token => titleUpper.includes(token.toUpperCase()) || modelUpper.includes(token.toUpperCase()));
  };

  // 1. Fetch Global Knowledge Documents (Base Oficial NexusTech)
  const allDocs = await getGlobalDocuments();

  // 1b. Fetch Tenant Private Documents if tenantId is provided
  let tenantDocs: any[] = [];
  if (tenantId) {
    try {
      tenantDocs = getTenantDocuments(tenantId);
    } catch (e) {
      console.warn('[RAG Engine] Tenant docs fetch skipped:', e);
    }
  }
  
  // 2. Fetch Document AI Pipeline Jobs
  const allPipelineJobs = await getAllPipelineJobs();

  // 3. Fetch Prepopulated Technical Database
  const prepopulatedDb = getPrepopulatedTechnicalDatabase();

  const citedDocs: CitedDocumentRef[] = [];
  const linkedDiagrams: LinkedDiagramRef[] = [];
  const linkedBulletins: LinkedBulletinRef[] = [];
  const linkedFirmware: LinkedFirmwareRef[] = [];
  const linkedComponents: LinkedComponentRef[] = [];
  const ocrSnippets: { docName: string; pageNumber: number; text: string }[] = [];
  const tablesContext: string[] = [];
  const knowledgeGraphTriples: string[] = [];

  let dbMatchesCount = 0;

  // Search across Tenant Private Documents first
  for (const tDoc of tenantDocs) {
    if (isDocRelevant(tDoc.title, tDoc.metadata?.model, tDoc.metadata?.manufacturer, tDoc.category)) {
      if (!citedDocs.some(cd => cd.id === tDoc.id)) {
        citedDocs.push({
          id: tDoc.id,
          nome: `[Acervo Privado] ${tDoc.title}`,
          categoria: tDoc.category,
          fabricante: tDoc.metadata?.manufacturer || 'Empresa Local',
          modelo: tDoc.metadata?.model || 'Geral',
          pageNumber: 1,
          snippet: tDoc.extractedText ? tDoc.extractedText.slice(0, 300) : tDoc.title,
          url: tDoc.urlStorage,
          fileType: tDoc.fileType
        });
        dbMatchesCount++;
      }
    }
  }

  // Search across Global Knowledge Documents & OCR Pages
  for (const doc of allDocs) {
    if (isDocRelevant(doc.nome, doc.modelo, doc.fabricante, doc.categoria)) {
      // In-document OCR page search
      const pageMatches = searchInDocumentText(doc, queryText);
      if (pageMatches.length > 0) {
        for (const pm of pageMatches.slice(0, 2)) {
          ocrSnippets.push({
            docName: doc.nome,
            pageNumber: pm.pageNumber,
            text: pm.snippet
          });

          if (!citedDocs.some(cd => cd.id === doc.id && cd.pageNumber === pm.pageNumber)) {
            citedDocs.push({
              id: doc.id,
              nome: doc.nome,
              categoria: doc.categoria,
              fabricante: doc.fabricante,
              modelo: doc.modelo,
              pageNumber: pm.pageNumber,
              snippet: pm.snippet,
              url: doc.urlStorage,
              fileType: doc.tipoArquivo
            });
            dbMatchesCount++;
          }
        }
      }

      if (!citedDocs.some(cd => cd.id === doc.id)) {
        citedDocs.push({
          id: doc.id,
          nome: doc.nome,
          categoria: doc.categoria,
          fabricante: doc.fabricante,
          modelo: doc.modelo,
          pageNumber: 1,
          snippet: doc.resumoTecnico || `Documento da categoria ${doc.categoria}`,
          url: doc.urlStorage,
          fileType: doc.tipoArquivo
        });
        dbMatchesCount++;
      }

      // Extract diagrams, bulletins, firmware from documents
      if (doc.categoria === 'diagrams' || doc.nome.toLowerCase().includes('esquema') || doc.nome.toLowerCase().includes('diagrama')) {
        linkedDiagrams.push({
          id: `diag-${doc.id}`,
          title: doc.nome,
          code: doc.uuid || doc.id,
          type: 'electrical',
          description: doc.resumoTecnico,
          pageNumber: 1
        });
      }

      if (doc.categoria === 'technical_bulletins' || doc.nome.toLowerCase().includes('boletim')) {
        linkedBulletins.push({
          id: `bull-${doc.id}`,
          title: doc.nome,
          code: doc.uuid || doc.id,
          date: doc.dataUpload,
          summary: doc.resumoTecnico
        });
      }

      if (doc.categoria === 'firmware' || doc.nome.toLowerCase().includes('firmware') || doc.nome.toLowerCase().includes('.bin') || doc.nome.toLowerCase().includes('.hex')) {
        linkedFirmware.push({
          id: `fw-${doc.id}`,
          model: doc.modelo || 'Multi-Modelo',
          boardCode: doc.uuid || 'Placa Principal',
          version: doc.versao || 'v1.0.0',
          filename: doc.nome,
          releaseNotes: doc.resumoTecnico
        });
      }
    }
  }

  // Search across Document AI Pipeline Job extractions (tables, components, error codes)
  for (const job of allPipelineJobs) {
    if (job.knowledgeGraphLinksCreated > 0) {
      knowledgeGraphTriples.push(`[Doc Pipeline] ${job.documentTitle} -> ${job.knowledgeGraphLinksCreated} conexões Knowledge Graph`);
    }

    // Extracted components
    for (const comp of job.extractedComponents || []) {
      if (tokens.some(t => comp.name.toLowerCase().includes(t) || comp.code.toLowerCase().includes(t) || comp.type.toLowerCase().includes(t))) {
        if (!linkedComponents.some(c => c.name === comp.name)) {
          linkedComponents.push({
            id: comp.code || `comp-${comp.pageNumber}`,
            name: comp.name,
            code: comp.code,
            type: comp.type,
            location: `Página ${comp.pageNumber}`,
            nominalValue: comp.specifications ? JSON.stringify(comp.specifications) : undefined
          });
        }
      }
    }

    // Extracted tables
    for (const tbl of job.extractedTables || []) {
      if (tokens.some(t => tbl.title.toLowerCase().includes(t) || tbl.headers.join(' ').toLowerCase().includes(t))) {
        tablesContext.push(`Tabela "${tbl.title}" (${tbl.headers.join(' | ')}): ${tbl.rows.slice(0, 3).map(r => r.join(' | ')).join('; ')}`);
      }
    }
  }

  // Search across prepopulated technical database (Models, Boards, Components, Error Codes)
  for (const model of prepopulatedDb.models || []) {
    const modelText = `${model.brand || ''} ${model.model || ''} ${model.type || ''} ${model.description || ''}`.toLowerCase();
    const matchesModelExplicitly = targetModels.length > 0
      ? targetModels.some(tm => (model.model || '').toUpperCase().includes(tm) || (model.brand || '').toUpperCase().includes(tm))
      : tokens.some(t => modelText.includes(t));

    if (matchesModelExplicitly) {
      dbMatchesCount++;
      tablesContext.push(`Modelo Oficial: ${model.brand} ${model.model} (${model.type}) - ${model.description || ''}`);
      knowledgeGraphTriples.push(`[Modelo Equipamento] ${model.brand} ${model.model}`);
    }
  }

  // Error codes are only relevant if NOT in pure PART_COMPATIBILITY mode
  if (!isPartCompatIntent) {
    for (const errCode of prepopulatedDb.errorCodes || []) {
      const errText = `${errCode.code} ${errCode.name || ''} ${errCode.description || ''} ${errCode.probableCause || ''}`.toLowerCase();
      if (tokens.some(t => errText.includes(t))) {
        dbMatchesCount++;
        tablesContext.push(`Código de Erro Oficial [${errCode.code} - ${errCode.name}]: ${errCode.description} (Causa Provável: ${errCode.probableCause || 'N/A'})`);
        knowledgeGraphTriples.push(`[Código Erro] ${errCode.code} -> ${errCode.name} (${errCode.probableCause})`);
      }
    }
  }

  // Search across Published Community Contributions (Rede Técnica Colaborativa Validada)
  const communityContributions = await CollaborativeNetworkService.getPublishedContributions();
  const matchedCommunity: string[] = [];

  for (const contrib of communityContributions) {
    const cText = `${contrib.title} ${contrib.brand} ${contrib.modelCode} ${contrib.errorCode || ''} ${contrib.symptom} ${contrib.solution} ${contrib.tags.join(' ')}`.toLowerCase();
    const isRelevant = targetModels.length > 0
      ? targetModels.some(tm => (contrib.modelCode || '').toUpperCase().includes(tm))
      : tokens.some(t => cText.includes(t));

    if (isRelevant) {
      dbMatchesCount++;
      matchedCommunity.push(
        `[CONTRIBUIÇÃO VALIDADA DA COMUNIDADE] Título: "${contrib.title}" | Autor: ${contrib.authorName} (${contrib.authorCompanyName}) | Equipamento: ${contrib.brand} ${contrib.modelCode} (Erro: ${contrib.errorCode || 'N/A'}) | Solução Validada: "${contrib.solution.substring(0, 300)}..."`
      );
      knowledgeGraphTriples.push(`[Comunidade Validada] "${contrib.title}" por ${contrib.authorCompanyName}`);
    }
  }

  // BUILD F-02 — Search Base de Casos Reais (Prioridade 3 — Apoio ao Raciocínio)
  const matchedRealCasesRaw = isPartCompatIntent
    ? [] // PART_COMPATIBILITY should not inherit unrelated defect cases
    : RealCaseService.searchRealCases(queryText, tenantId, sessionMemory);
  const matchedRealCases = matchedRealCasesRaw.slice(0, 4).map(m => ({
    id: m.realCase.id,
    equipment: m.realCase.equipment,
    brand: m.realCase.brand,
    model: m.realCase.model,
    errorCode: m.realCase.errorCode,
    symptom: m.realCase.symptom,
    rootCause: m.realCase.rootCause,
    partReplaced: m.realCase.partReplaced,
    solutionApplied: m.realCase.solutionApplied || m.realCase.rootCause,
    similarityScore: m.similarityScore,
    matchReason: m.matchReason
  }));

  if (matchedRealCases.length > 0) {
    dbMatchesCount += matchedRealCases.length;
  }

  // Enrich and prioritize with Hybrid Search ranked citations
  if (hybridContext && hybridContext.topCitedDocuments && hybridContext.topCitedDocuments.length > 0) {
    for (const hDoc of hybridContext.topCitedDocuments) {
      if (!citedDocs.some(cd => cd.id === hDoc.id && cd.pageNumber === hDoc.pageNumber)) {
        citedDocs.unshift(hDoc);
        dbMatchesCount++;
      }
    }
  }

  if (hybridContext && hybridContext.topSnippets && hybridContext.topSnippets.length > 0) {
    for (const snip of hybridContext.topSnippets) {
      if (!ocrSnippets.some(s => s.docName === snip.docName && s.pageNumber === snip.pageNumber)) {
        ocrSnippets.unshift({
          docName: snip.docName,
          pageNumber: snip.pageNumber,
          text: snip.text
        });
      }
    }
  }

  // Compose text context for Gemini with BUILD F-02 RAG Priority Order
  let rawTextContext = '=== HIERARQUIA E PRIORIDADE DO CONTEXTO RAG ===\n';
  rawTextContext += '1. BASE PRIVADA DO TENANT (Acervo Privado — PRIORIDADE 1)\n';
  rawTextContext += '2. BASE OFICIAL NEXUSTECH (Biblioteca e Manuais Oficiais — PRIORIDADE 2)\n';
  rawTextContext += '3. BASE DE CASOS REAIS E EXPERIÊNCIAS DE BANCADA (PRIORIDADE 3 — APENAS APOIO E COMPLEMENTAÇÃO AO RACIOCÍNIO)\n\n';

  if (citedDocs.filter(d => d.nome.includes('[Acervo Privado]')).length > 0) {
    rawTextContext += `[PRIORIDADE 1] BASE PRIVADA DO TENANT (${citedDocs.filter(d => d.nome.includes('[Acervo Privado]')).length} documentos):\n`;
    citedDocs.filter(d => d.nome.includes('[Acervo Privado]')).forEach((d, idx) => {
      rawTextContext += `[Privado ${idx + 1}] "${d.nome}" | Pág ${d.pageNumber || 1}: "${d.snippet}"\n`;
    });
    rawTextContext += '\n';
  }

  if (citedDocs.filter(d => !d.nome.includes('[Acervo Privado]')).length > 0) {
    rawTextContext += `[PRIORIDADE 2] BASE OFICIAL NEXUSTECH (${citedDocs.filter(d => !d.nome.includes('[Acervo Privado]')).length} documentos):\n`;
    citedDocs.filter(d => !d.nome.includes('[Acervo Privado]')).slice(0, 6).forEach((d, idx) => {
      rawTextContext += `[Oficial ${idx + 1}] "${d.nome}" | Categoria: ${d.categoria || 'Geral'} | Modelo: ${d.modelo || 'Geral'} | Pág ${d.pageNumber || 1}: "${d.snippet}"\n`;
    });
    rawTextContext += '\n';
  }

  if (ocrSnippets.length > 0) {
    rawTextContext += `TRECHOS DE OCR E PÁGINAS DE MANUAIS OFICIAIS:\n`;
    ocrSnippets.slice(0, 5).forEach((s, idx) => {
      rawTextContext += `[Trecho ${idx + 1}] Documento: "${s.docName}" (Pág ${s.pageNumber}): "${s.text}"\n`;
    });
    rawTextContext += '\n';
  }

  if (matchedRealCases.length > 0) {
    rawTextContext += `[PRIORIDADE 3] BASE DE CASOS REAIS DE BANCADA (${matchedRealCases.length} casos semelhantes encontrados):\n`;
    matchedRealCases.forEach((rc, idx) => {
      rawTextContext += `[Caso Real ${idx + 1}] ${rc.brand} ${rc.model} | Equipamento: ${rc.equipment} | Erro: ${rc.errorCode || 'N/A'} | Sintoma: "${rc.symptom}" | Causa Raiz Confirmada: "${rc.rootCause}" | Peça Substituída: "${rc.partReplaced}" | Similaridade: ${rc.similarityScore}% (${rc.matchReason})\n`;
    });
    rawTextContext += `ATENÇÃO OBRIGATÓRIA: Os casos reais acima devem ser usados APENAS como apoio ao raciocínio. NUNCA substitua os manuais e documentações oficiais por um caso real.\n\n`;
  }

  if (matchedCommunity.length > 0) {
    rawTextContext += `CONTRIBUIÇÕES DE CAMPO DA COMUNIDADE TÉCNICA VALIDADA (${matchedCommunity.length}):\n`;
    matchedCommunity.forEach(mc => {
      rawTextContext += `${mc}\n`;
    });
    rawTextContext += '\n';
  }

  // FASE 3: Directed Retrieval from Graph Evidence Links
  if (graphResult && graphResult.audit.graphEvidenceIds.length > 0) {
    for (const evId of graphResult.audit.graphEvidenceIds) {
      const docMatch = allDocs.find(d => d.id === evId || d.nome.toLowerCase().includes(evId.toLowerCase()));
      if (docMatch && !citedDocs.some(cd => cd.id === docMatch.id)) {
        citedDocs.unshift({
          id: docMatch.id,
          nome: docMatch.nome,
          categoria: docMatch.categoria,
          fabricante: docMatch.fabricante,
          modelo: docMatch.modelo,
          pageNumber: 1,
          snippet: docMatch.resumoTecnico || `Documento referenciado diretamente no Grafo de Conhecimento Estruturado`,
          url: docMatch.urlStorage,
          fileType: docMatch.tipoArquivo
        });
        dbMatchesCount++;
      }
    }
  }

  // FASE 3: Add Graph Formatted Triples
  if (graphResult && graphResult.formattedTriples.length > 0) {
    for (const triple of graphResult.formattedTriples) {
      if (!knowledgeGraphTriples.includes(triple)) {
        knowledgeGraphTriples.push(triple);
      }
    }
  }

  if (knowledgeGraphTriples.length > 0) {
    rawTextContext += `RELACIONAMENTOS DO KNOWLEDGE GRAPH:\n`;
    knowledgeGraphTriples.slice(0, 10).forEach(t => {
      rawTextContext += `- ${t}\n`;
    });
    rawTextContext += '\n';
  }

  // FASE 3: Structured Specifications from Graph
  if (graphResult && graphResult.specifications.length > 0) {
    rawTextContext += `ESPECIFICAÇÕES TÉCNICAS ESTRUTURADAS (GRAFO OFICIAL):\n`;
    graphResult.specifications.slice(0, 8).forEach(spec => {
      const cond = spec.condition?.temperatureC !== undefined ? ` a ${spec.condition.temperatureC}°C` : '';
      rawTextContext += `- Parâmetro: ${spec.parameter} = ${spec.value} ${spec.unit || ''}${cond} (Status: ${spec.confidenceStatus})\n`;
    });
    rawTextContext += '\n';
  }

  // FASE 3: Technical Patterns from Real Cases
  if (graphResult && graphResult.patterns.length > 0) {
    rawTextContext += `PADRÕES TÉCNICOS DERIVADOS DE CASOS REAIS DE BANCADA:\n`;
    graphResult.patterns.slice(0, 5).forEach(pat => {
      const topComp = pat.associatedComponents[0];
      if (topComp) {
        rawTextContext += `- Padrão ${pat.modelCode || 'Geral'}: Em ${topComp.occurrenceCount} de ${pat.sampleSize} casos com sintoma "${pat.symptomName}", a causa/solução envolveu "${topComp.componentName}".\n`;
      }
    });
    rawTextContext += '\n';
  }

  if (tablesContext.length > 0) {
    rawTextContext += `TABELAS E DADOS TÉCNICOS EXTRAÍDOS:\n`;
    tablesContext.slice(0, 5).forEach(t => {
      rawTextContext += `- ${t}\n`;
    });
    rawTextContext += '\n';
  }

  if (linkedComponents.length > 0) {
    rawTextContext += `COMPONENTES IDENTIFICADOS:\n`;
    linkedComponents.slice(0, 5).forEach(c => {
      rawTextContext += `- ${c.name} (${c.code || c.type || 'Comp'}) | Local: ${c.location || 'N/A'} | Nominal: ${c.nominalValue || 'N/A'}\n`;
    });
    rawTextContext += '\n';
  }

  // 6. NEXUS KNOWLEDGE ENGINE — ÁRBORE DIAGNÓSTICA E RACIOCÍNIO ESTRUTURADO AUTOMÁTICO
  try {
    const keInterpretation = NexusKnowledgeEngine.interpretQuery(queryText);
    if (keInterpretation) {
      rawTextContext += `[FONTE 6 — NEXUS KNOWLEDGE ENGINE]:\n`;
      rawTextContext += `Sintoma Primário Identificado: ${keInterpretation.symptom || 'Análise Geral'}\n`;
      rawTextContext += `Sistema Afetado: ${keInterpretation.category}\n`;
      rawTextContext += `Marca/Modelo: ${keInterpretation.brand} ${keInterpretation.model}\n`;
      rawTextContext += `Código Erro: ${keInterpretation.errorCode || 'N/A'}\n\n`;
    }
  } catch (keErr) {
    console.warn('[RAG Engine] Knowledge Engine context skipped:', keErr);
  }

  // FASE 4.5: Memória Técnica Operacional Estruturada do Tenant (Sem PII)
  let opSummary: OperationalHistorySummary | null = null;
  try {
    const primaryEnt = queryUnderstanding.entities[0];
    const targetModel = effectiveModel || primaryEnt?.modelCode;
    opSummary = OperationalLearningService.getOperationalSummary(targetModel, queryText, tenantId);

    if (opSummary && opSummary.sampleSize > 0) {
      rawTextContext += `=== FASE 4.5: MEMÓRIA OPERACIONAL PRIVADA DO TENANT (HISTÓRICO REAL DE ATENDIMENTOS) ===\n`;
      rawTextContext += `Amostra: ${opSummary.sampleSize} atendimentos concluídos registrados no tenant para o modelo ${opSummary.model || 'especificado'}.\n`;
      rawTextContext += `Aviso de Amostra: ${opSummary.sampleSizeNotice}\n`;
      if (opSummary.topConfirmedCauses.length > 0) {
        rawTextContext += `Causas Confirmadas em Campo:\n`;
        opSummary.topConfirmedCauses.forEach(c => {
          rawTextContext += `- ${c.cause}: ${c.frequencyText}\n`;
        });
      }
      if (opSummary.topInvolvedComponents.length > 0) {
        rawTextContext += `Componentes Substituídos/Reparados:\n`;
        opSummary.topInvolvedComponents.forEach(comp => {
          rawTextContext += `- ${comp.component}: ${comp.frequencyText}\n`;
        });
      }
      if (opSummary.returnNotice) {
        rawTextContext += `Histórico de Garantia: ${opSummary.returnNotice}\n`;
      }
      rawTextContext += `REGRA INVIOLÁVEL: A memória operacional acima é complementar. Manuais técnicos oficiais e Knowledge Graph homologado PREVALECEM sobre qualquer caso operacional.\n\n`;
    }
  } catch (opErr) {
    console.warn('[RAG Engine] Falha ao consultar memória operacional do tenant:', opErr);
  }

  return {
    documentsFound: citedDocs,
    diagramsFound: linkedDiagrams,
    bulletinsFound: linkedBulletins,
    firmwareFound: linkedFirmware,
    componentsFound: linkedComponents,
    realCasesFound: matchedRealCases,
    ocrSnippets,
    tablesContext,
    knowledgeGraphTriples,
    dbMatchesCount,
    rawTextContext,
    queryUnderstanding,
    graphResult,
    technicalPatterns: graphResult?.patterns,
    operationalSummary: opSummary || undefined,
    operationalPatterns: opSummary?.patterns
  };
}

// ==========================================
// BUILD F-01 — MEMÓRIA TÉCNICA CONVERSACIONAL (IN-MEMORY)
// ==========================================

export function createEmptySessionMemory(): TechnicalSessionMemory {
  return {
    equipamento: null,
    fabricante: null,
    modelo: null,
    categoria: null,
    tecnologia: null,
    codigoErro: null,
    sintomas: [],
    historico: [],
    hipotesesLevantadas: [],
    hipotesesDescartadas: [],
    hipoteseAtual: null,
    medicoesRealizadas: [],
    componentesTestados: [],
    componentesDescartados: [],
    componentesSuspeitos: [],
    documentacaoUtilizada: [],
    paginaManual: null
  };
}

export function mergeSessionMemory(
  current: TechnicalSessionMemory | undefined,
  incoming: Partial<TechnicalSessionMemory> | undefined
): TechnicalSessionMemory {
  const base = current ? { ...current } : createEmptySessionMemory();
  if (!incoming) return base;

  const mergeUnique = (a: string[] = [], b: string[] = []) => Array.from(new Set([...a, ...b]));

  return {
    equipamento: incoming.equipamento || base.equipamento,
    fabricante: incoming.fabricante || base.fabricante,
    modelo: incoming.modelo || base.modelo,
    categoria: incoming.categoria || base.categoria,
    tecnologia: incoming.tecnologia || base.tecnologia,
    codigoErro: incoming.codigoErro || base.codigoErro,
    sintomas: mergeUnique(base.sintomas, incoming.sintomas),
    historico: mergeUnique(base.historico, incoming.historico),
    hipotesesLevantadas: mergeUnique(base.hipotesesLevantadas, incoming.hipotesesLevantadas),
    hipotesesDescartadas: mergeUnique(base.hipotesesDescartadas, incoming.hipotesesDescartadas),
    hipoteseAtual: incoming.hipoteseAtual !== undefined ? incoming.hipoteseAtual : base.hipoteseAtual,
    medicoesRealizadas: [
      ...base.medicoesRealizadas,
      ...(incoming.medicoesRealizadas || []).filter(
        im => !base.medicoesRealizadas.some(bm => bm.parametro.toLowerCase() === im.parametro.toLowerCase())
      )
    ],
    componentesTestados: mergeUnique(base.componentesTestados, incoming.componentesTestados),
    componentesDescartados: mergeUnique(base.componentesDescartados, incoming.componentesDescartados),
    componentesSuspeitos: mergeUnique(base.componentesSuspeitos, incoming.componentesSuspeitos),
    documentacaoUtilizada: mergeUnique(base.documentacaoUtilizada, incoming.documentacaoUtilizada),
    paginaManual: incoming.paginaManual !== undefined ? incoming.paginaManual : base.paginaManual
  };
}

/**
 * Extracts and updates session memory heuristically when running local synthesis
 */
function updateMemoryFromLocalQuery(
  currentMemory: TechnicalSessionMemory | undefined,
  queryText: string,
  rag: RagContextResult
): TechnicalSessionMemory {
  const mem = currentMemory ? { ...currentMemory } : createEmptySessionMemory();
  const qLower = queryText.toLowerCase();

  // 1. Equipamento / Fabricante / Modelo
  if (!mem.fabricante) {
    if (qLower.includes('brastemp')) mem.fabricante = 'Brastemp';
    else if (qLower.includes('consul')) mem.fabricante = 'Consul';
    else if (qLower.includes('electrolux')) mem.fabricante = 'Electrolux';
    else if (qLower.includes('samsung')) mem.fabricante = 'Samsung';
    else if (qLower.includes('lg')) mem.fabricante = 'LG';
  }

  if (!mem.equipamento) {
    if (qLower.includes('lavadora')) mem.equipamento = 'Lavadora de Roupas';
    else if (qLower.includes('lava e seca')) mem.equipamento = 'Lava e Seca';
    else if (qLower.includes('refrigerador') || qLower.includes('geladeira')) mem.equipamento = 'Refrigerador';
    else if (qLower.includes('ar condicionado')) mem.equipamento = 'Ar Condicionado Inverter';
    else if (qLower.includes('micro-ondas')) mem.equipamento = 'Micro-ondas';
  }

  // 2. Erros
  const errMatch = queryText.match(/\b(e\d|le|de|3e|4e|d1|d2|dh|e22|e1)\b/i);
  if (errMatch && !mem.codigoErro) {
    mem.codigoErro = errMatch[1].toUpperCase();
  }

  // 3. Documentação utilizada
  if (rag.documentsFound.length > 0) {
    rag.documentsFound.forEach(doc => {
      if (!mem.documentacaoUtilizada.includes(doc.nome)) {
        mem.documentacaoUtilizada.push(doc.nome);
      }
      if (doc.pageNumber && !mem.paginaManual) {
        mem.paginaManual = doc.pageNumber;
      }
    });
  }

  return mem;
}

/**
 * Primary Technical Specialist Query Dispatcher
 * Calls Express backend /api/appliance/nexus-ai-specialist or falls back to local RAG synthesis
 */
export async function queryNexusAITechnicalSpecialist(
  queryText: string,
  conversationHistory: SpecialistAiMessage[],
  currentUser: GlobalUserRef,
  tenantId: string = 'tenant-default',
  currentSessionMemory?: TechnicalSessionMemory,
  imageData?: string,
  activeGuidedSession?: GuidedDiagnosticSession | null,
  linkedOsId?: string
): Promise<SpecialistAiMessage> {
  const startTime = Date.now();

  // Step 1: Build RAG Context across Tenant Base + Official NexusTech Base + Base de Casos Reais
  const rag = await buildRagContextForQuery(queryText, undefined, undefined, tenantId, currentSessionMemory);

  // Step 2: Evidence Gate & Grounding Evaluation (FASE 2)
  const understanding: QueryUnderstandingData = rag.queryUnderstanding || 
    NexusAIReasoningEngine.extractAndValidateEntities(
      queryText,
      NexusAIReasoningEngine.classifyIntent(queryText).intent
    );
  const evidenceDecision = NexusAIReasoningEngine.evaluateEvidenceGate(understanding, rag.documentsFound);

  let externalSearchPayload: {
    sources: ExternalValidatedSource[];
    claims: TechnicalClaimEvidence[];
    externalSearchTriggered: boolean;
    externalSearchNotice?: string;
  } | undefined = undefined;

  // Trigger Controlled External Web Search only when internal evidence is insufficient AND allowed by gate
  let crossValResult: CrossSourceValidationResult | undefined = undefined;
  if (!evidenceDecision.sufficient && evidenceDecision.allowExternalSearch) {
    try {
      const searchRes = await ControlledWebSearchService.executeControlledSearch(understanding);
      if (searchRes.searchTriggered) {
        externalSearchPayload = {
          sources: searchRes.sources,
          claims: searchRes.claims,
          externalSearchTriggered: true,
          externalSearchNotice: searchRes.searchNotice
        };

        // FASE 2.5: Run Cross-Source Validation Engine & Assisted Curation Pipeline
        if (searchRes.sources.length > 0) {
          crossValResult = await CrossSourceValidatorService.validate(
            searchRes.sources,
            understanding,
            tenantId
          );
        }
      }
    } catch (searchErr) {
      console.warn('[SpecialistService] Pesquisa web externa falhou com segurança:', searchErr);
    }
  }

  const hasDocumentEvidence = rag.documentsFound.length > 0 || 
    rag.ocrSnippets.length > 0 || 
    rag.dbMatchesCount > 0 || 
    rag.knowledgeGraphTriples.length > 0 || 
    (rag.realCasesFound && rag.realCasesFound.length > 0) || 
    !!imageData ||
    (externalSearchPayload && externalSearchPayload.sources.length > 0);

  // Step 2b: BUILD G-06B — Check if a document matching the query is currently being indexed in background
  const allGlobalDocs = await getGlobalDocuments();
  const qTokens = queryText.toLowerCase().trim().split(/\s+/).filter(t => t.length > 2);
  const matchingIndexingDoc = allGlobalDocs.find(doc => {
    const isIndexing = doc.indexingStatus === 'Processando' || doc.indexingStatus === 'Indexando' || doc.pipelineStatus === 'queued' || doc.pipelineStatus === 'running';
    if (!isIndexing) return false;
    const docText = `${doc.nome} ${doc.fabricante || ''} ${doc.modelo || ''} ${doc.categoria}`.toLowerCase();
    return qTokens.length === 0 || qTokens.some(t => docText.includes(t));
  });

  if (matchingIndexingDoc && !hasDocumentEvidence) {
    return {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: `O documento "${matchingIndexingDoc.nome}" está sendo indexado no momento e estará disponível em instantes para consultas avançadas.`,
      technicalAnswer: `O documento "${matchingIndexingDoc.nome}" está sendo indexado no momento e estará disponível em instantes para consultas avançadas.`,
      summary: `Indexação em andamento em segundo plano.`,
      explanation: `O arquivo foi salvo e está passando pelas etapas de extração e vetorização RAG em segundo plano sem bloquear a interface.`,
      confidence: 'Média',
      confidenceReason: 'Documento localizado em segundo plano, aguardando conclusão da indexação.',
      documentsCount: 1,
      sourcesCount: 1,
      insufficientData: false,
      citedDocuments: [{
        id: matchingIndexingDoc.id,
        nome: matchingIndexingDoc.nome,
        categoria: matchingIndexingDoc.categoria,
        fabricante: matchingIndexingDoc.fabricante,
        modelo: matchingIndexingDoc.modelo,
        pageNumber: 1,
        snippet: 'Documento em processamento de indexação assíncrona.',
        url: matchingIndexingDoc.urlStorage,
        fileType: matchingIndexingDoc.tipoArquivo
      }],
      linkedDiagrams: [],
      linkedBulletins: [],
      linkedFirmware: [],
      linkedComponents: [],
      suggestions: {
        relatedDocs: [matchingIndexingDoc.nome],
        relatedModels: [matchingIndexingDoc.modelo].filter(Boolean) as string[]
      },
      ragQueryTimeMs: Date.now() - startTime,
      sessionMemory: currentSessionMemory || createEmptySessionMemory()
    };
  }

  // FASE 5 — INTELIGÊNCIA PREVENTIVA E QUALIDADE TÉCNICA
  if (understanding.intent === 'QUALITY_ANALYSIS') {
    const qaResult = TechnicalQualityIntelligenceService.queryQualityAnalysis(queryText, tenantId);
    const qualityMsg: SpecialistAiMessage = {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: qaResult.text,
      technicalAnswer: qaResult.text,
      summary: `Análise de qualidade técnica e sinais operacionais (${qaResult.summary.period.label}).`,
      explanation: `Painel consolidado de retornos em garantia, retrabalho, resolução de primeira visita e sinais preventivos calculados sobre a base de atendimentos do tenant.`,
      confidence: qaResult.summary.completedCases >= 5 ? 'Alta' : 'Média',
      confidenceReason: `Baseado em ${qaResult.summary.completedCases} atendimentos concluídos registrados no tenant.`,
      documentsCount: 0,
      sourcesCount: qaResult.summary.completedCases,
      insufficientData: qaResult.summary.completedCases === 0,
      qualitySummary: qaResult.summary,
      qualitySignals: qaResult.matchedSignals,
      citedDocuments: [],
      linkedDiagrams: [],
      linkedBulletins: [],
      linkedFirmware: [],
      linkedComponents: [],
      suggestions: {
        relatedDocs: ['Consultar painel completo de Qualidade Técnica'],
        relatedModels: qaResult.summary.topReturningModels.map(m => m.model)
      },
      ragQueryTimeMs: Date.now() - startTime,
      sessionMemory: currentSessionMemory || createEmptySessionMemory()
    };

    logGlobalAudit(
      'SEARCH',
      'rag-quality-analysis',
      `Análise de Qualidade: "${queryText.substring(0, 40)}..." (${qaResult.summary.completedCases} casos)`,
      '5.0',
      currentUser,
      undefined,
      {
        question: queryText,
        completedCases: qaResult.summary.completedCases,
        returnCount: qaResult.summary.returnCases,
        responseTimeMs: Date.now() - startTime
      }
    );

    return qualityMsg;
  }

  // FASE 4 — DIAGNÓSTICO GUIADO POR EVIDÊNCIA
  // Check if there is an active guided diagnostic session OR if intent is FAULT_DIAGNOSIS
  const effectiveActiveSession = activeGuidedSession || 
    conversationHistory.slice().reverse().find(m => m.guidedSession && m.guidedSession.status === 'ACTIVE')?.guidedSession;

  const isFaultDiagnosisIntent = understanding.intent === 'FAULT_DIAGNOSIS';

  if (effectiveActiveSession || (isFaultDiagnosisIntent && hasDocumentEvidence)) {
    try {
      const guidedResult = await GuidedDiagnosticService.processDiagnosticStep({
        queryText,
        currentUser,
        tenantId,
        activeSession: effectiveActiveSession,
        ragContext: rag,
        imageData,
        linkedOsId
      });

      let guidedMsg = guidedResult.message;

      // Update session memory
      if (currentSessionMemory) {
        currentSessionMemory.equipamento = guidedResult.session.equipment.category || currentSessionMemory.equipamento;
        currentSessionMemory.fabricante = guidedResult.session.equipment.manufacturer || currentSessionMemory.fabricante;
        currentSessionMemory.modelo = guidedResult.session.equipment.model || currentSessionMemory.modelo;
        guidedMsg.sessionMemory = currentSessionMemory;
      }

      // FASE 3.5: Run Deterministic Technical Verifier
      try {
        const technicalVerification = DeterministicTechnicalVerifier.verifySpecialistResponse({
          response: guidedMsg,
          understanding: rag.queryUnderstanding,
          ragContext: rag,
          tenantId
        });
        guidedMsg.technicalVerification = technicalVerification;

        if (technicalVerification.correctedResponse) {
          guidedMsg.text = technicalVerification.correctedResponse;
          guidedMsg.technicalAnswer = technicalVerification.correctedResponse;
        }
      } catch (verifErr) {
        console.warn('[SpecialistService] Verificador Técnico pós-diagnóstico guiado:', verifErr);
      }

      // Audit log
      logGlobalAudit(
        'SEARCH',
        'rag-guided-diagnosis',
        `Diagnóstico Guiado: "${queryText.substring(0, 40)}..." (Etapa ${guidedResult.session.stepHistory?.length || 1})`,
        '4.0',
        currentUser,
        undefined,
        {
          question: queryText,
          confidence: guidedMsg.confidence,
          documentsCount: rag.documentsFound.length,
          responseTimeMs: Date.now() - startTime
        }
      );

      return guidedMsg;
    } catch (guidedErr) {
      console.warn('[SpecialistService] Guided Diagnostic flow error, falling back to standard RAG pipeline:', guidedErr);
    }
  }

  // If no documentation found at all and no external search was triggered/successful and not a technical spec/compatibility
  if (!hasDocumentEvidence && understanding.intent === 'FAULT_DIAGNOSIS') {
    const insufficientMessage: SpecialistAiMessage = {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: 'Não encontrei documentação técnica suficiente para responder com segurança.',
      technicalAnswer: 'Não encontrei documentação técnica suficiente na Biblioteca Técnica Global para responder com segurança sobre este item.',
      summary: 'Ausência de documentação homologada na biblioteca.',
      explanation: 'O Especialista Técnico opera sob protocolo estrito de Grounding e RAG. Respostas só são geradas quando fundamentadas em manuais, esquemas, firmware ou boletins homologados.',
      confidence: 'Baixa',
      confidenceReason: 'Nenhum documento, página OCR, tabela ou relacionamento do Knowledge Graph foi localizado para o termo pesquisado.',
      documentsCount: 0,
      sourcesCount: 0,
      insufficientData: true,
      citedDocuments: [],
      linkedDiagrams: [],
      linkedBulletins: [],
      linkedFirmware: [],
      linkedComponents: [],
      evidenceDecision,
      evidenceStatus: 'NÃO CONFIRMADO',
      suggestions: {
        relatedDocs: ['Consultar índice geral da Biblioteca Técnica', 'Fazer upload do manual ou esquema oficial'],
        relatedModels: ['Verificar modelo ou código OEM informado']
      },
      ragQueryTimeMs: Date.now() - startTime,
      sessionMemory: currentSessionMemory || createEmptySessionMemory()
    };

    // Log Audit
    logGlobalAudit(
      'SEARCH',
      'rag-specialist-query',
      `Consulta RAG: "${queryText.substring(0, 40)}..." - Insuficiente`,
      '1.0',
      currentUser,
      undefined,
      {
        question: queryText,
        confidence: 'Baixa',
        documentsCount: 0,
        responseTimeMs: Date.now() - startTime
      }
    );

    return insufficientMessage;
  }

  // Step 3: Call Server API or generate local RAG synthesis
  let responseMessage: SpecialistAiMessage;

  try {
    const res = await fetch('/api/appliance/nexus-ai-specialist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: queryText,
        conversationHistory: conversationHistory.map(m => ({ role: m.role, text: m.text || m.technicalAnswer })),
        ragContext: rag.rawTextContext,
        citedDocuments: rag.documentsFound,
        linkedDiagrams: rag.diagramsFound,
        linkedBulletins: rag.bulletinsFound,
        linkedFirmware: rag.firmwareFound,
        linkedComponents: rag.componentsFound,
        realCasesFound: rag.realCasesFound,
        sessionMemory: currentSessionMemory,
        imageData,
        queryUnderstanding: understanding,
        evidenceDecision,
        externalSources: externalSearchPayload?.sources || []
      })
    });

    if (res.ok) {
      const data = await res.json();
      const mergedMem = data.sessionMemory
        ? mergeSessionMemory(currentSessionMemory, data.sessionMemory)
        : updateMemoryFromLocalQuery(currentSessionMemory, queryText, rag);

      const visAnalysis: VisualAnalysisData | undefined = data.visualAnalysis;
      if (visAnalysis) {
        if (!mergedMem.analiseVisualHistorico) mergedMem.analiseVisualHistorico = [];
        mergedMem.analiseVisualHistorico.push(visAnalysis);
      }

      // PCB OCR Priority & Anti-Hallucination Guard
      const pcbOcrResult = data.pcbOcrExtraction || (imageData ? PcbDeterministicOcrEngine.analyzePcbOcrTokens([
        ...(queryText ? queryText.split(/[\s,;]+/) : []),
        ...(visAnalysis?.componentesIdentificados || [])
      ]) : undefined);

      const diagEngine: DiagnosticEngineData = data.diagnosticEngine || buildLocalDiagnosticEngine(queryText, rag, mergedMem, visAnalysis);
      mergedMem.hipotesesEstruturadas = diagEngine.hipoteses;
      mergedMem.hipotesesDescartadasDetalhadas = diagEngine.hipotesesDescartadasList;

      responseMessage = {
        id: generateId('msg'),
        role: 'assistant',
        timestamp: new Date().toISOString(),
        text: data.technicalAnswer || data.explanation || 'Resposta do Especialista Técnico',
        technicalAnswer: data.technicalAnswer,
        summary: data.summary,
        explanation: data.explanation,
        confidence: data.confidence || (rag.documentsFound.length >= 2 ? 'Alta' : 'Média'),
        confidenceReason: data.confidenceReason || `Análise fundamentada em ${rag.documentsFound.length} documentos e ${rag.realCasesFound?.length || 0} caso(s) real(is).`,
        documentsCount: rag.documentsFound.length,
        sourcesCount: rag.documentsFound.length + rag.ocrSnippets.length + rag.dbMatchesCount + (externalSearchPayload?.sources.length || 0),
        insufficientData: data.insufficientData || false,
        citedDocuments: data.citedDocuments || rag.documentsFound,
        linkedDiagrams: data.linkedDiagrams || rag.diagramsFound,
        linkedBulletins: data.linkedBulletins || rag.bulletinsFound,
        linkedFirmware: data.linkedFirmware || rag.firmwareFound,
        linkedComponents: data.linkedComponents || rag.componentsFound,
        fonteConclusao: data.fonteConclusao || (rag.documentsFound.length > 0 && rag.realCasesFound?.length ? 'ambas_as_fontes' : (rag.realCasesFound?.length ? 'caso_semelhante' : 'documentacao_oficial')),
        realCasesConsulted: data.realCasesConsulted || rag.realCasesFound || [],
        diagnosticEngine: diagEngine,
        visualAnalysis: visAnalysis,
        pcbOcrExtraction: pcbOcrResult,
        attachedImage: imageData,
        evidenceDecision,
        externalSourcesValidated: externalSearchPayload?.sources || [],
        technicalClaims: externalSearchPayload?.claims || [],
        externalSearchTriggered: externalSearchPayload?.externalSearchTriggered || false,
        externalSearchNotice: externalSearchPayload?.externalSearchNotice,
        // FASE 2.5: Validação Cruzada de Fontes & Curadoria Assistida
        crossSourceValidation: crossValResult,
        evidenceConsensus: crossValResult?.consensusList,
        knowledgeCandidate: crossValResult?.knowledgeCandidate,
        confirmationLevel: crossValResult?.confirmationLevel,
        // FASE 3: Grafo de Conhecimento Estruturado
        graphResult: data.graphResult || rag.graphResult,
        technicalPatterns: data.technicalPatterns || rag.technicalPatterns,
        graphTriplesFormatted: rag.graphResult?.formattedTriples || [],
        knowledgeGraphNodesVisited: rag.graphResult?.nodesVisited || 0,
        // FASE 4.5: Memória Operacional Estruturada
        operationalHistory: rag.operationalSummary,
        operationalPatternsMatched: rag.operationalPatterns,
        operationalCasesCount: rag.operationalSummary?.sampleSize,
        suggestions: data.suggestions || {
          relatedDocs: rag.documentsFound.map(d => d.nome),
          relatedModels: rag.documentsFound.map(d => d.modelo).filter(Boolean) as string[],
          compatibleBoards: rag.knowledgeGraphTriples.filter(t => t.includes('Placa')).map(t => t.replace('- ', '')),
          bulletins: rag.bulletinsFound.map(b => b.title),
          diagrams: rag.diagramsFound.map(d => d.title),
          firmware: rag.firmwareFound.map(f => `${f.model} (${f.version})`)
        },
        ragQueryTimeMs: Date.now() - startTime,
        sessionMemory: mergedMem
      };
    } else {
      throw new Error(`Server status ${res.status}`);
    }
  } catch (err) {
    console.warn('[SpecialistService] Server API unavailable, generating local RAG response:', err);
    responseMessage = synthesizeLocalRagResponse(queryText, rag, startTime, currentSessionMemory, imageData, externalSearchPayload, evidenceDecision, crossValResult);
  }

  // FASE 1.5: Pre-Response Verifier & Sanitizer
  if (rag.queryUnderstanding) {
    responseMessage = NexusAIReasoningEngine.verifyAndSanitizeResponse(responseMessage, rag.queryUnderstanding);
  }

  // FASE 3.5: Verificador Técnico Determinístico (Camada Final Determinística de Validação)
  try {
    const technicalVerification = DeterministicTechnicalVerifier.verifySpecialistResponse({
      response: responseMessage,
      understanding: rag.queryUnderstanding,
      ragContext: rag,
      tenantId
    });

    responseMessage.technicalVerification = technicalVerification;

    // Apply deterministic controlled correction if response was blocked or sanitized
    if (technicalVerification.correctedResponse) {
      responseMessage.text = technicalVerification.correctedResponse;
      responseMessage.technicalAnswer = technicalVerification.correctedResponse;
    }
  } catch (verifErr) {
    console.warn('[SpecialistService] Erro não impeditivo no Verificador Técnico:', verifErr);
  }

  // Step 4: Audit Logging
  logGlobalAudit(
    'SEARCH',
    'rag-specialist-query',
    `Consulta Especialista: "${queryText.substring(0, 50)}..."`,
    '1.0',
    currentUser,
    undefined,
    {
      question: queryText,
      confidence: responseMessage.confidence,
      documentsCount: responseMessage.documentsCount,
      sourcesCount: responseMessage.sourcesCount,
      responseTimeMs: responseMessage.ragQueryTimeMs,
      citedDocs: responseMessage.citedDocuments?.map(d => d.nome)
    }
  );

  return responseMessage;
}

/**
 * Local Fallback RAG Synthesizer if offline or backend error occurs
 */
function synthesizeLocalRagResponse(
  queryText: string,
  rag: RagContextResult,
  startTime: number,
  currentSessionMemory?: TechnicalSessionMemory,
  imageData?: string,
  externalSearchPayload?: {
    sources: ExternalValidatedSource[];
    claims: TechnicalClaimEvidence[];
    externalSearchTriggered: boolean;
    externalSearchNotice?: string;
  },
  evidenceDecision?: EvidenceDecision,
  crossValResult?: CrossSourceValidationResult
): SpecialistAiMessage {
  const updatedMemory = updateMemoryFromLocalQuery(currentSessionMemory, queryText, rag);

  // FASE 1.5: Special Handling for Compatibility Queries in Local Synthesis
  if (rag.queryUnderstanding?.intent === 'PART_COMPATIBILITY') {
    const verdict = NexusAIReasoningEngine.evaluateCompatibility(rag.queryUnderstanding, rag.documentsFound);
    const structured = NexusAIReasoningEngine.buildIntentSpecificResponse(rag.queryUnderstanding, verdict, rag.documentsFound);

    return {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: structured.technicalAnswer,
      technicalAnswer: structured.technicalAnswer,
      summary: structured.summary,
      explanation: structured.explanation,
      confidence: structured.confidence,
      confidenceReason: structured.confidenceReason,
      documentsCount: rag.documentsFound.length,
      sourcesCount: rag.documentsFound.length + rag.ocrSnippets.length + rag.dbMatchesCount + (externalSearchPayload?.sources.length || 0),
      insufficientData: false,
      citedDocuments: rag.documentsFound,
      linkedDiagrams: rag.diagramsFound,
      linkedBulletins: rag.bulletinsFound,
      linkedFirmware: rag.firmwareFound,
      linkedComponents: rag.componentsFound,
      fonteConclusao: 'documentacao_oficial',
      realCasesConsulted: [],
      evidenceDecision,
      externalSourcesValidated: externalSearchPayload?.sources || [],
      technicalClaims: externalSearchPayload?.claims || [],
      externalSearchTriggered: externalSearchPayload?.externalSearchTriggered || false,
      externalSearchNotice: externalSearchPayload?.externalSearchNotice,
      crossSourceValidation: crossValResult,
      evidenceConsensus: crossValResult?.consensusList,
      knowledgeCandidate: crossValResult?.knowledgeCandidate,
      confirmationLevel: crossValResult?.confirmationLevel,
      // FASE 3: Grafo de Conhecimento Estruturado
      graphResult: rag.graphResult,
      technicalPatterns: rag.technicalPatterns,
      graphTriplesFormatted: rag.graphResult?.formattedTriples || [],
      knowledgeGraphNodesVisited: rag.graphResult?.nodesVisited || 0,
      // FASE 4.5: Memória Operacional Estruturada
      operationalHistory: rag.operationalSummary,
      operationalPatternsMatched: rag.operationalPatterns,
      operationalCasesCount: rag.operationalSummary?.sampleSize,
      suggestions: {
        relatedDocs: rag.documentsFound.map(d => d.nome),
        relatedModels: [verdict.modelA.model, verdict.modelB.model].filter(Boolean),
        compatibleBoards: []
      },
      ragQueryTimeMs: Date.now() - startTime,
      sessionMemory: updatedMemory
    };
  }

  // FASE 2.5: Special Handling for Technical Specification Queries in Local Synthesis
  if (rag.queryUnderstanding?.intent === 'TECHNICAL_SPECIFICATION') {
    const spec = NexusAIReasoningEngine.evaluateTechnicalSpecification(
      rag.queryUnderstanding,
      rag.documentsFound,
      queryText,
      crossValResult,
      crossValResult?.consensusList,
      rag.graphResult
    );

    return {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: spec.technicalAnswer,
      technicalAnswer: spec.technicalAnswer,
      summary: spec.summary,
      explanation: spec.explanation,
      confidence: spec.confidence,
      confidenceReason: spec.confidenceReason,
      documentsCount: rag.documentsFound.length,
      sourcesCount: rag.documentsFound.length + rag.ocrSnippets.length + rag.dbMatchesCount + (externalSearchPayload?.sources.length || 0),
      insufficientData: spec.insufficientData,
      citedDocuments: rag.documentsFound,
      linkedDiagrams: rag.diagramsFound,
      linkedBulletins: rag.bulletinsFound,
      linkedFirmware: rag.firmwareFound,
      linkedComponents: rag.componentsFound,
      fonteConclusao: 'documentacao_oficial',
      realCasesConsulted: [],
      evidenceDecision,
      externalSourcesValidated: externalSearchPayload?.sources || [],
      technicalClaims: externalSearchPayload?.claims || [],
      externalSearchTriggered: externalSearchPayload?.externalSearchTriggered || false,
      externalSearchNotice: externalSearchPayload?.externalSearchNotice,
      crossSourceValidation: crossValResult,
      evidenceConsensus: crossValResult?.consensusList,
      knowledgeCandidate: crossValResult?.knowledgeCandidate,
      confirmationLevel: crossValResult?.confirmationLevel || spec.confirmationLevel,
      // FASE 3: Grafo de Conhecimento Estruturado
      graphResult: rag.graphResult,
      technicalPatterns: rag.technicalPatterns,
      graphTriplesFormatted: rag.graphResult?.formattedTriples || [],
      knowledgeGraphNodesVisited: rag.graphResult?.nodesVisited || 0,
      // FASE 4.5: Memória Operacional Estruturada
      operationalHistory: rag.operationalSummary,
      operationalPatternsMatched: rag.operationalPatterns,
      operationalCasesCount: rag.operationalSummary?.sampleSize,
      suggestions: {
        relatedDocs: rag.documentsFound.map(d => d.nome),
        relatedModels: rag.documentsFound.map(d => d.modelo).filter(Boolean) as string[],
        compatibleBoards: []
      },
      ragQueryTimeMs: Date.now() - startTime,
      sessionMemory: updatedMemory
    };
  }

  const engineResponse = NexusKnowledgeEngine.constructResponse(queryText, rag.documentsFound);

  let localVisual: VisualAnalysisData | undefined = undefined;
  if (imageData) {
    localVisual = {
      componentesIdentificados: ['Placa Eletrônica / Componentes Visíveis', 'Conector Principal / Chicote'],
      componentesSuspeitos: ['Verificação de pontos com possíveis sinais de oxidação ou carbonização'],
      nivelConfianca: 'Média',
      influenciaHipoteses: 'Análise visual processada em modo local. As probabilidades do motor diagnóstico foram correlacionadas às inspeções físicas.',
      proximoTesteRecomendado: 'Medir continuidade e tensões nominais nos terminais identificados na imagem utilizando o multímetro.',
      necessitaNovaFoto: false
    };
    if (!updatedMemory.analiseVisualHistorico) updatedMemory.analiseVisualHistorico = [];
    updatedMemory.analiseVisualHistorico.push(localVisual);
  }

  const diagEngine = buildLocalDiagnosticEngine(queryText, rag, updatedMemory, localVisual);
  updatedMemory.hipotesesEstruturadas = diagEngine.hipoteses;
  updatedMemory.hipotesesDescartadasDetalhadas = diagEngine.hipotesesDescartadasList;

  const hasDocs = rag.documentsFound.length > 0;
  const hasCases = !!(rag.realCasesFound && rag.realCasesFound.length > 0);
  const fonteConclusao: 'documentacao_oficial' | 'caso_semelhante' | 'ambas_as_fontes' =
    hasDocs && hasCases ? 'ambas_as_fontes' : (hasCases ? 'caso_semelhante' : 'documentacao_oficial');

  return {
    id: generateId('msg'),
    role: 'assistant',
    timestamp: new Date().toISOString(),
    text: engineResponse.fieldModeText,
    technicalAnswer: engineResponse.fieldModeText,
    summary: engineResponse.problemIdentified,
    explanation: engineResponse.diagnosis,
    confidence: engineResponse.confidenceLevel,
    confidenceReason: engineReasonWithCases(engineResponse.confidenceReason, rag.realCasesFound),
    documentsCount: rag.documentsFound.length,
    sourcesCount: rag.documentsFound.length + rag.ocrSnippets.length + rag.dbMatchesCount + (externalSearchPayload?.sources.length || 0),
    insufficientData: !engineResponse.hasSufficientData,
    citedDocuments: rag.documentsFound,
    linkedDiagrams: rag.diagramsFound,
    linkedBulletins: rag.bulletinsFound,
    linkedFirmware: rag.firmwareFound,
    linkedComponents: rag.componentsFound,
    fonteConclusao,
    realCasesConsulted: rag.realCasesFound || [],
    diagnosticEngine: diagEngine,
    visualAnalysis: localVisual,
    attachedImage: imageData,
    evidenceDecision,
    externalSourcesValidated: externalSearchPayload?.sources || [],
    technicalClaims: externalSearchPayload?.claims || [],
    externalSearchTriggered: externalSearchPayload?.externalSearchTriggered || false,
    externalSearchNotice: externalSearchPayload?.externalSearchNotice,
    crossSourceValidation: crossValResult,
    evidenceConsensus: crossValResult?.consensusList,
    knowledgeCandidate: crossValResult?.knowledgeCandidate,
    confirmationLevel: crossValResult?.confirmationLevel,
    // FASE 3: Grafo de Conhecimento Estruturado
    graphResult: rag.graphResult,
    technicalPatterns: rag.technicalPatterns,
    graphTriplesFormatted: rag.graphResult?.formattedTriples || [],
    knowledgeGraphNodesVisited: rag.graphResult?.nodesVisited || 0,
    // FASE 4.5: Memória Operacional Estruturada
    operationalHistory: rag.operationalSummary,
    operationalPatternsMatched: rag.operationalPatterns,
    operationalCasesCount: rag.operationalSummary?.sampleSize,
    suggestions: {
      relatedDocs: rag.documentsFound.map(d => d.nome),
      relatedModels: rag.documentsFound.map(d => d.modelo).filter(Boolean) as string[],
      compatibleBoards: rag.knowledgeGraphTriples.filter(t => t.includes('Placa')),
      bulletins: rag.bulletinsFound.map(b => b.title),
      diagrams: rag.diagramsFound.map(d => d.title),
      firmware: rag.firmwareFound.map(f => `${f.model} (${f.version})`)
    },
    ragQueryTimeMs: Date.now() - startTime,
    sessionMemory: updatedMemory
  };
}

/**
 * BUILD F-03 & F-04 — Motor de Raciocínio Diagnóstico e Integração de Inteligência Visual
 */
export function buildLocalDiagnosticEngine(
  queryText: string,
  rag: RagContextResult,
  sessionMemory?: TechnicalSessionMemory,
  visualAnalysis?: VisualAnalysisData
): DiagnosticEngineData {
  const qLower = queryText.toLowerCase();
  
  let rawHypotheses: DiagnosticHypothesisItem[] = [];

  if (sessionMemory?.hipotesesEstruturadas && sessionMemory.hipotesesEstruturadas.length > 0) {
    rawHypotheses = sessionMemory.hipotesesEstruturadas.map(h => ({ ...h }));
  } else {
    const docs = rag.documentsFound;

    if (qLower.includes('sensor') || qLower.includes('degelo') || qLower.includes('ntc') || qLower.includes('temperatura') || qLower.includes('erro e1') || qLower.includes('erro e2')) {
      rawHypotheses.push({
        id: 'H1',
        causa: 'Sensor NTC de Degelo / Temperatura com alteração de resistência ômica',
        componente: 'Sensor NTC Degelo',
        probabilidadeInicial: 60,
        probabilidadeAtual: 60,
        status: 'ativa',
        justificativa: 'Interpretação do sintoma e código de erro aponta diretamente para desvio na curva R/T do sensor NTC.',
        proximoTeste: 'Medir resistência ômica do NTC a 25°C na escala de 200kΩ do multímetro e comparar com o manual oficial.'
      });
      rawHypotheses.push({
        id: 'H2',
        causa: 'Resistência de degelo interrompida ou fusível térmico aberto',
        componente: 'Resistência / Fusível Térmico',
        probabilidadeInicial: 25,
        probabilidadeAtual: 25,
        status: 'ativa',
        justificativa: 'Bloqueio de gelo e acúmulo de escarpa provocam alarme de temperatura no evaporador.',
        proximoTeste: 'Medir continuidade em Ohms (Ω) do fusível térmico e a resistência ôhmica do elemento de degelo.'
      });
      rawHypotheses.push({
        id: 'H3',
        causa: 'Placa eletrônica principal com falha no circuito comparador ADC',
        componente: 'Placa Principal (PCB)',
        probabilidadeInicial: 15,
        probabilidadeAtual: 15,
        status: 'ativa',
        justificativa: 'Resistor de pull-up alterado no canal do sensor na PCB gera leitura incorreta do sinal.',
        proximoTeste: 'Verificar tensão de 5.0 VDC constante nos terminais da placa para o sensor.'
      });
    } else if (qLower.includes('compressor') || qLower.includes('inverter') || qLower.includes('ipm') || qLower.includes('uvw') || qLower.includes('erro e4')) {
      rawHypotheses.push({
        id: 'H1',
        causa: 'Módulo de potência IPM / Placa Inverter com falha de disparo das fases U-V-W',
        componente: 'Placa Inverter / IPM',
        probabilidadeInicial: 55,
        probabilidadeAtual: 55,
        status: 'ativa',
        justificativa: 'Ausência de impulso nas 3 fases aciona o circuito de proteção de sobrecorrente do Inverter.',
        proximoTeste: 'Medir simetria de tensão AC nos terminais U-V, V-W, U-W com testador de sinal PWM Inverter.'
      });
      rawHypotheses.push({
        id: 'H2',
        causa: 'Compressor DC Inverter com desequilíbrio na resistência dos enrolamentos',
        componente: 'Compressor Inverter DC',
        probabilidadeInicial: 30,
        probabilidadeAtual: 30,
        status: 'ativa',
        justificativa: 'Desvio ôhmico nas bobinas estatóricas ou fuga para a massa impede a rotação do rotor magnético.',
        proximoTeste: 'Medir resistência ômica (escala 200Ω) entre U-V, V-W e U-W (deve ser idêntica ±0.2Ω) e isolamento para carcaça.'
      });
      rawHypotheses.push({
        id: 'H3',
        causa: 'Subtensão no barramento DC de alta tensão (Capacitores de Filtro)',
        componente: 'Fonte DC / Capacitores de Filtro',
        probabilidadeInicial: 15,
        probabilidadeAtual: 15,
        status: 'ativa',
        justificativa: 'Ripple excessivo na tensão do barramento faz o Inverter desarmar por sub-voltage.',
        proximoTeste: 'Medir tensão contínua (VDC) sobre os capacitores eletrolíticos de filtro principal (deve indicar ~310VDC em 220V).'
      });
    } else {
      rawHypotheses.push({
        id: 'H1',
        causa: 'Atuador ou Sensor principal do sistema fora dos parâmetros nominais',
        componente: docs[0]?.categoria || 'Sensor / Atuador Principal',
        probabilidadeInicial: 50,
        probabilidadeAtual: 50,
        status: 'ativa',
        justificativa: 'Identificada incoerência na resposta do componente sob carga inicial de trabalho.',
        proximoTeste: 'Efetuar medição de parâmetro elétrico (resistência / tensão / sinal) no componente suspeito.'
      });
      rawHypotheses.push({
        id: 'H2',
        causa: 'Circuito de acionamento / Relé da Placa Eletrônica com desgaste de contato',
        componente: 'Placa Principal (PCB)',
        probabilidadeInicial: 30,
        probabilidadeAtual: 30,
        status: 'ativa',
        justificativa: 'Falta de fechamento do contato do relé impede o envio de potência ao atuador.',
        proximoTeste: 'Verificar se há tensão de saída nominal (127V/220VAC) nos bornes de carga da placa.'
      });
      rawHypotheses.push({
        id: 'H3',
        causa: 'Cabeamento / Chicote Elétrico com interrupção ou alta resistência de contato',
        componente: 'Chicote Elétrico',
        probabilidadeInicial: 20,
        probabilidadeAtual: 20,
        status: 'ativa',
        justificativa: 'Oxidação em terminais de engate rápido gera queda de tensão localizada.',
        proximoTeste: 'Medir continuidade em Ohms (Ω) entre a extremidade do chicote na placa e o conector final.'
      });
    }
  }

  // 2. Atualizar e Eliminar Hipóteses a partir das medições e histórico registrado em sessionMemory
  const medicoes = sessionMemory?.medicoesRealizadas || [];
  const testadosOk = sessionMemory?.componentesTestados || [];
  const descartados = sessionMemory?.componentesDescartados || [];

  medicoes.forEach(m => {
    const pLower = m.parametro.toLowerCase();
    const isOk = m.statusOk === true || m.valor.toLowerCase().includes('ok') || m.valor.toLowerCase().includes('normal') || m.valor.toLowerCase().includes('5k') || m.valor.toLowerCase().includes('10k');
    const isNotOk = m.statusOk === false || m.valor.toLowerCase().includes('curto') || m.valor.toLowerCase().includes('aberto') || m.valor.toLowerCase().includes('defeito') || m.valor.toLowerCase().includes('ol');

    rawHypotheses.forEach(h => {
      const hCompLower = h.componente.toLowerCase();

      if (pLower.includes(hCompLower) || hCompLower.includes(pLower)) {
        if (isOk && h.status !== 'descartada') {
          h.status = 'descartada';
          h.probabilidadeAtual = 0;
          h.motivoDescarte = `Medição de bancada (${m.parametro}: ${m.valor} ${m.unidade || ''}) atestou pleno funcionamento e conformidade com a especificação oficial.`;
        } else if (isNotOk) {
          h.status = 'confirmada';
          h.probabilidadeAtual = 98;
          h.justificativa += ` [CONFIRMAÇÃO DIRETA: Medição de ${m.parametro} retornou ${m.valor} ${m.unidade || ''} - fora do parâmetro]`;
        }
      }
    });
  });

  descartados.forEach(comp => {
    rawHypotheses.forEach(h => {
      if (h.componente.toLowerCase().includes(comp.toLowerCase()) || comp.toLowerCase().includes(h.componente.toLowerCase())) {
        h.status = 'descartada';
        h.probabilidadeAtual = 0;
        if (!h.motivoDescarte) {
          h.motivoDescarte = `Componente ${comp} foi testado e descartado por medição e verificação física de bancada.`;
        }
      }
    });
  });

  // 3. Casos Reais de bancada influenciam as probabilidades
  if (rag.realCasesFound && rag.realCasesFound.length > 0) {
    rag.realCasesFound.forEach(rc => {
      rawHypotheses.forEach(h => {
        if (h.status === 'ativa') {
          if (rc.rootCause.toLowerCase().includes(h.componente.toLowerCase()) || rc.partReplaced.toLowerCase().includes(h.componente.toLowerCase())) {
            h.probabilidadeAtual = Math.min(90, h.probabilidadeAtual + 15);
            h.justificativa += ` (Probabilidade reforçada por caso semelhante ${rc.brand} ${rc.model} da Base de Casos Reais).`;
          }
        }
      });
    });
  }

  // 4. Análise Visual (BUILD F-04) influencia as probabilidades do Motor de Raciocínio
  if (visualAnalysis && visualAnalysis.componentesSuspeitos && visualAnalysis.componentesSuspeitos.length > 0) {
    visualAnalysis.componentesSuspeitos.forEach(suspect => {
      const sLower = suspect.toLowerCase();
      rawHypotheses.forEach(h => {
        if (h.status === 'ativa') {
          const hCompLower = h.componente.toLowerCase();
          if (sLower.includes(hCompLower) || (hCompLower.includes('placa') && (sLower.includes('carboniza') || sLower.includes('queimad') || sLower.includes('trilha') || sLower.includes('capacito') || sLower.includes('oxida')))) {
            h.probabilidadeAtual = Math.min(95, h.probabilidadeAtual + 25);
            if (!h.justificativa.includes('[EVIDÊNCIA VISUAL:')) {
              h.justificativa += ` [EVIDÊNCIA VISUAL: ${suspect}]`;
            }
          }
        }
      });
    });
  }

  // Ordenar: Confirmadas primeiro, depois Ativas por maior probabilidadeAtual, e Descartadas ao final
  rawHypotheses.sort((a, b) => {
    if (a.status === 'confirmada' && b.status !== 'confirmada') return -1;
    if (b.status === 'confirmada' && a.status !== 'confirmada') return 1;
    if (a.status === 'descartada' && b.status !== 'descartada') return 1;
    if (b.status === 'descartada' && a.status !== 'descartada') return -1;
    return b.probabilidadeAtual - a.probabilidadeAtual;
  });

  const ativas = rawHypotheses.filter(h => h.status !== 'descartada');
  const descartadasList = rawHypotheses
    .filter(h => h.status === 'descartada')
    .map(h => ({
      causa: h.causa,
      componente: h.componente,
      motivoDescarte: h.motivoDescarte || 'Descartada após testes de medição técnica dentro da faixa nominal especificada no manual.'
    }));

  const topHypothesis = ativas[0] || rawHypotheses[0];
  const causaRaizProvavel = topHypothesis ? topHypothesis.causa : 'Pendente de medições de isolamento';
  const componenteResponsavel = topHypothesis ? topHypothesis.componente : 'Componente em verificação';
  const percentualConfianca = topHypothesis ? (topHypothesis.status === 'confirmada' ? 98 : Math.max(65, topHypothesis.probabilidadeAtual)) : 50;
  const proximoTesteMaisEficiente = topHypothesis?.proximoTeste || 'Efetuar teste de tensão e resistência nos bornes principais do componente de maior probabilidade.';

  return {
    causaRaizProvavel,
    percentualConfianca,
    componenteResponsavel,
    procedimentoRecomendado: `Executar o teste: ${proximoTesteMaisEficiente}. Se os valores medidos forem normais, eliminar a hipótese e avançar para o próximo componente.`,
    proximoTesteMaisEficiente,
    hipoteses: rawHypotheses,
    hipotesesDescartadasList: descartadasList
  };
}

function engineReasonWithCases(baseReason: string, realCases?: any[]): string {
  if (realCases && realCases.length > 0) {
    return `${baseReason} Diagnóstico complementado por ${realCases.length} caso(s) real(is) de bancada semelhante(s).`;
  }
  return baseReason;
}

// ==========================================
// CHAT CONVERSATION HISTORY & FAVORITES MANAGEMENT
// ==========================================

export function getSpecialistConversations(): SpecialistChatConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_SPECIALIST_CHATS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

export function saveSpecialistConversations(chats: SpecialistChatConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_SPECIALIST_CHATS_KEY, JSON.stringify(chats));
  } catch (e) {}
}

export function createNewSpecialistConversation(title: string = 'Nova Consulta Técnica'): SpecialistChatConversation {
  const newChat: SpecialistChatConversation = {
    id: generateId('chat'),
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: []
  };
  const chats = getSpecialistConversations();
  chats.unshift(newChat);
  saveSpecialistConversations(chats);
  return newChat;
}

export function addMessageToConversation(
  chatId: string,
  userMessage: SpecialistAiMessage,
  assistantMessage: SpecialistAiMessage
): SpecialistChatConversation[] {
  const chats = getSpecialistConversations();
  const chatIndex = chats.findIndex(c => c.id === chatId);

  if (chatIndex >= 0) {
    chats[chatIndex].messages.push(userMessage, assistantMessage);
    chats[chatIndex].updatedAt = new Date().toISOString();
    if (chats[chatIndex].messages.length <= 2 && userMessage.text) {
      chats[chatIndex].title = userMessage.text.substring(0, 32) + (userMessage.text.length > 32 ? '...' : '');
    }
  } else {
    const newChat: SpecialistChatConversation = {
      id: chatId,
      title: userMessage.text.substring(0, 32) || 'Consulta Técnica',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [userMessage, assistantMessage]
    };
    chats.unshift(newChat);
  }

  saveSpecialistConversations(chats);
  return chats;
}

export function deleteSpecialistConversation(chatId: string): SpecialistChatConversation[] {
  const chats = getSpecialistConversations().filter(c => c.id !== chatId);
  saveSpecialistConversations(chats);
  return chats;
}

export function toggleFavoriteConversation(chatId: string): SpecialistChatConversation[] {
  const chats = getSpecialistConversations();
  const chat = chats.find(c => c.id === chatId);
  if (chat) {
    chat.isFavorite = !chat.isFavorite;
    saveSpecialistConversations(chats);
  }
  return chats;
}

// ==========================================
// ASSISTED DIAGNOSIS ENGINE
// ==========================================

export function startAssistedDiagnosis(
  equipmentType: string,
  brand: string,
  modelCode: string,
  initialSymptom: string
): AssistedDiagnosticSession {
  return {
    id: generateId('diag-sess'),
    equipmentType,
    brand,
    modelCode,
    initialSymptom,
    currentStepIndex: 0,
    answers: {},
    measurements: {},
    possibleCauses: [
      {
        cause: 'Alimentação elétrica deficiente ou fusível queimado',
        component: 'Fusível de Proteção da Placa',
        probabilityPct: 85
      },
      {
        cause: 'Falha no pressostato ou sensor de nível de água',
        component: 'Pressostato Linear / Indutivo',
        probabilityPct: 65
      },
      {
        cause: 'Defeito na chave de segurança da tampa',
        component: 'Microchave do Lock de Tampa',
        probabilityPct: 45
      }
    ],
    status: 'active'
  };
}
