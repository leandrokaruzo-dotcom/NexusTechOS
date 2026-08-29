import {
  OperationalTechnicalCase,
  OperationalTechnicalPattern,
  OperationalAnomaly,
  OperationalHistorySummary,
  OperationalQueryFilter,
  OperationalCaseQuality,
  OperationalCaseFinalResult,
  GuidedDiagnosticSession,
  KnowledgeCandidate
} from '../types/nexusAiSpecialist';
import { CandidateCuratorService } from './CandidateCuratorService';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';

const STORAGE_CASES_PREFIX = 'nexustech_op_cases_v1_';
const STORAGE_PATTERNS_PREFIX = 'nexustech_op_patterns_v1_';
const STORAGE_ANOMALIES_PREFIX = 'nexustech_op_anomalies_v1_';

function generateId(prefix: string = 'op'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

export class OperationalLearningService {
  // ===========================================================================
  // 1. CANONICAL SYMPTOM NORMALIZATION
  // ===========================================================================
  /**
   * Normalizes equivalent symptoms conservatively without collapsing distinct defects
   */
  public static normalizeSymptom(rawSymptom: string): string {
    if (!rawSymptom) return 'sintoma_nao_especificado';
    const s = rawSymptom.toLowerCase().trim();

    // Refrigerador / Freezer
    if (
      (s.includes('não gela') && (s.includes('cima') || s.includes('refrigerador') || s.includes('parte de cima'))) ||
      (s.includes('parte superior') && (s.includes('quente') || s.includes('não refrigera') || s.includes('fraco'))) ||
      (s.includes('em cima não gela') || s.includes('geladeira quente em cima') || s.includes('bloco de gelo no freezer'))
    ) {
      return 'refrigerador_superior_nao_refrigera_bloqueio_degelo';
    }

    if (
      s.includes('não gela nada') ||
      s.includes('motor não parte') ||
      s.includes('compressor não liga') ||
      s.includes('compressor parado') ||
      s.includes('refrigerador totalmente inoperante')
    ) {
      return 'compressor_nao_parte_inoperante';
    }

    if (
      s.includes('vazamento de água') ||
      s.includes('acumulando água embaixo da gaveta') ||
      s.includes('dreno entupido') ||
      s.includes('pingando dentro')
    ) {
      return 'vazamento_agua_dreno_obstruido';
    }

    // Lavadora / Lava e Seca
    if (
      s.includes('não centrifuga') ||
      s.includes('não gira na centrifugação') ||
      s.includes('roupa sai encharcada') ||
      s.includes('trava na centrifugação')
    ) {
      return 'lavadora_nao_centrifuga';
    }

    if (
      s.includes('não drena') ||
      s.includes('não solta água') ||
      s.includes('água parada no cesto') ||
      s.includes('bomba de drenagem travada')
    ) {
      return 'lavadora_nao_drena_agua';
    }

    if (
      s.includes('não liga') ||
      s.includes('painel apagado') ||
      s.includes('sem sinal no display') ||
      s.includes('morto')
    ) {
      return 'equipamento_completamente_desligado_painel_apagado';
    }

    if (
      s.includes('liga e desliga') ||
      s.includes('reiniciando') ||
      s.includes('desliga sozinho')
    ) {
      return 'desligamento_intermitente_reinicio';
    }

    // Fallback: clean token-based canonical representation
    return s
      .replace(/[^\w\s]/gi, '')
      .replace(/\s+/g, '_')
      .substring(0, 60);
  }

  // ===========================================================================
  // 2. QUALITY CLASSIFICATION
  // ===========================================================================
  /**
   * Classifies case quality algorithmically based on objective technical completeness
   */
  public static evaluateCaseQuality(opCase: Partial<OperationalTechnicalCase>): {
    quality: OperationalCaseQuality;
    reasons: string[];
  } {
    const reasons: string[] = [];
    let score = 0;

    if (opCase.equipment?.model && opCase.equipment.model.length >= 3) {
      score += 25;
      reasons.push('Modelo do equipamento identificado');
    } else {
      reasons.push('Modelo ausente ou incompleto');
    }

    if (opCase.initialSymptoms && opCase.initialSymptoms.length > 0) {
      score += 20;
      reasons.push('Sintoma inicial detalhado');
    }

    if (opCase.measurements && opCase.measurements.length > 0) {
      score += 25;
      reasons.push(`${opCase.measurements.length} medição(ões) técnica(s) documentada(s)`);
    }

    if (opCase.confirmedCause && opCase.confirmedCause.trim().length > 3) {
      score += 20;
      reasons.push('Causa raiz confirmada por teste/reparo');
    }

    if (opCase.finalResult && opCase.finalResult !== 'INCONCLUSIVE') {
      score += 10;
      reasons.push(`Resultado pós-reparo registrado (${opCase.finalResult})`);
    }

    let quality: OperationalCaseQuality = 'LOW_QUALITY';
    if (score >= 70) {
      quality = 'HIGH_QUALITY';
    } else if (score >= 40) {
      quality = 'MEDIUM_QUALITY';
    }

    return { quality, reasons };
  }

  // ===========================================================================
  // 3. PERSISTENCE & MULTI-TENANT STORAGE
  // ===========================================================================
  public static getStoredCases(tenantId: string = 'comp-1'): OperationalTechnicalCase[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_CASES_PREFIX}${tenantId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao carregar casos operacionais:', err);
      return [];
    }
  }

  public static saveCase(opCase: OperationalTechnicalCase): void {
    try {
      const tenantId = opCase.tenantId || 'comp-1';
      const cases = this.getStoredCases(tenantId);
      const existingIdx = cases.findIndex(
        c => c.id === opCase.id || (opCase.sourceOsId && c.sourceOsId === opCase.sourceOsId)
      );

      opCase.updatedAt = Date.now();

      if (existingIdx >= 0) {
        cases[existingIdx] = { ...cases[existingIdx], ...opCase };
      } else {
        cases.unshift(opCase);
      }

      // Limit to 200 recent cases per tenant
      const trimmed = cases.slice(0, 200);
      localStorage.setItem(`${STORAGE_CASES_PREFIX}${tenantId}`, JSON.stringify(trimmed));

      // Re-aggregate and update pattern
      this.updatePatternsForCase(opCase);
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao salvar caso operacional:', err);
    }
  }

  public static getStoredPatterns(tenantId: string = 'comp-1'): OperationalTechnicalPattern[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_PATTERNS_PREFIX}${tenantId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao carregar padrões operacionais:', err);
      return [];
    }
  }

  public static savePattern(pattern: OperationalTechnicalPattern): void {
    try {
      const tenantId = pattern.tenantId || 'comp-1';
      const patterns = this.getStoredPatterns(tenantId);
      const idx = patterns.findIndex(p => p.id === pattern.id);

      pattern.updatedAt = Date.now();

      if (idx >= 0) {
        patterns[idx] = pattern;
      } else {
        patterns.unshift(pattern);
      }

      localStorage.setItem(`${STORAGE_PATTERNS_PREFIX}${tenantId}`, JSON.stringify(patterns.slice(0, 100)));

      // Check for operational anomalies
      this.detectAnomalies(pattern, tenantId);
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao salvar padrão operacional:', err);
    }
  }

  public static getStoredAnomalies(tenantId: string = 'comp-1'): OperationalAnomaly[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_ANOMALIES_PREFIX}${tenantId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao carregar anomalias:', err);
      return [];
    }
  }

  public static saveAnomaly(anomaly: OperationalAnomaly): void {
    try {
      const tenantId = anomaly.tenantId || 'comp-1';
      const list = this.getStoredAnomalies(tenantId);
      const idx = list.findIndex(a => a.id === anomaly.id || a.patternId === anomaly.patternId);
      anomaly.updatedAt = Date.now();
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...anomaly };
      } else {
        list.unshift(anomaly);
      }
      localStorage.setItem(`${STORAGE_ANOMALIES_PREFIX}${tenantId}`, JSON.stringify(list.slice(0, 50)));
    } catch (err) {
      console.warn('[OperationalLearningService] Erro ao salvar anomalia:', err);
    }
  }

  // ===========================================================================
  // 4. PATTERN AGGREGATION & DERIVATION
  // ===========================================================================
  /**
   * Updates pattern aggregates for a given case adhering strictly to Model -> Family -> Category hierarchy
   */
  public static updatePatternsForCase(opCase: OperationalTechnicalCase): OperationalTechnicalPattern {
    const tenantId = opCase.tenantId || 'comp-1';
    const allCases = this.getStoredCases(tenantId);

    const modelUpper = opCase.equipment.model?.toUpperCase().trim();
    const canonicalSym = opCase.canonicalSymptom || this.normalizeSymptom(opCase.initialSymptoms[0] || '');

    // Filter relevant cases for this exact model and canonical symptom
    const matchingCases = allCases.filter(c => {
      const cModel = c.equipment.model?.toUpperCase().trim();
      const cSym = c.canonicalSymptom || this.normalizeSymptom(c.initialSymptoms[0] || '');
      return (modelUpper && cModel === modelUpper) && cSym === canonicalSym;
    });

    const patternId = `pat-${tenantId}-${modelUpper || 'generic'}-${canonicalSym}`;
    const patterns = this.getStoredPatterns(tenantId);
    let pattern = patterns.find(p => p.id === patternId);

    const causeMap = new Map<string, number>();
    const compMap = new Map<string, number>();
    const partMap = new Map<string, number>();
    let resolvedCount = 0;
    let returnCount = 0;
    let inconclusiveCount = 0;

    for (const c of matchingCases) {
      if (c.finalResult === 'RESOLVED') resolvedCount++;
      else if (c.finalResult === 'RETURN_REQUIRED') returnCount++;
      else if (c.finalResult === 'INCONCLUSIVE') inconclusiveCount++;

      if (c.confirmedCause && c.finalResult !== 'INCONCLUSIVE') {
        const current = causeMap.get(c.confirmedCause) || 0;
        causeMap.set(c.confirmedCause, current + 1);
      }

      for (const comp of c.affectedComponents || []) {
        if (comp) {
          const current = compMap.get(comp) || 0;
          compMap.set(comp, current + 1);
        }
      }

      for (const pn of c.replacedPartNumbers || []) {
        if (pn) {
          const current = partMap.get(pn) || 0;
          partMap.set(pn, current + 1);
        }
      }
    }

    const confirmedCauses = Array.from(causeMap.entries())
      .map(([cause, count]) => ({ cause, count }))
      .sort((a, b) => b.count - a.count);

    const involvedComponents = Array.from(compMap.entries())
      .map(([component, count]) => ({ component, count }))
      .sort((a, b) => b.count - a.count);

    const replacedParts = Array.from(partMap.entries())
      .map(([partNumber, count]) => ({ partNumber, count }))
      .sort((a, b) => b.count - a.count);

    pattern = {
      id: patternId,
      tenantId,
      manufacturer: opCase.equipment.manufacturer,
      model: opCase.equipment.model,
      family: opCase.equipment.family,
      category: opCase.equipment.category,
      canonicalSymptom: canonicalSym,
      caseCount: matchingCases.length,
      confirmedCauses,
      involvedComponents,
      replacedParts,
      resolvedCount,
      returnCount,
      inconclusiveCount,
      sourceCaseIds: matchingCases.map(c => c.id),
      updatedAt: Date.now()
    };

    this.savePattern(pattern);
    return pattern;
  }

  // ===========================================================================
  // 5. ANOMALY DETECTION (CASE CONTRADICTION ≠ AUTO GRAPH MODIFICATION)
  // ===========================================================================
  /**
   * Identifies operational divergence from official knowledge when >= 3 cases consistently show an unexpected result
   */
  public static detectAnomalies(pattern: OperationalTechnicalPattern, tenantId: string): void {
    if (pattern.caseCount < 3) return;

    // Check if top cause or component conflicts with knowledge graph
    const topCause = pattern.confirmedCauses[0];
    if (!topCause || topCause.count < 3) return;

    const brand = pattern.manufacturer || '';
    const model = pattern.model || '';

    // Check entities in Knowledge Graph for known specs or causes
    const entities = NexusTechnicalGraphService.getEntities(tenantId);
    const isOfficiallyDocumented = entities.some(
      n => (n.canonicalName || '').toLowerCase().includes(topCause.cause.toLowerCase())
    );

    // If 3+ real cases in tenant consistently identify a cause NOT documented in official manuals:
    if (!isOfficiallyDocumented && topCause.count >= 3) {
      const anomalyId = `anom-${pattern.id}`;
      const anomaly: OperationalAnomaly = {
        id: anomalyId,
        tenantId,
        patternId: pattern.id,
        description: `Divergência Operacional Observada: ${topCause.cause} confirmada em ${topCause.count} de ${pattern.caseCount} casos para o modelo ${model || 'não especificado'}, divergindo da documentação padrão.`,
        divergenceDetails: `Causa observada: "${topCause.cause}". Casos envolvidos: ${pattern.caseCount}. Documentação oficial não referencia explicitamente este modo de falha.`,
        caseCount: pattern.caseCount,
        sourceCaseIds: pattern.sourceCaseIds,
        status: 'PENDING_REVIEW',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      this.saveAnomaly(anomaly);

      // Register as KnowledgeCandidate in CandidateCuratorService with status PENDING_REVIEW (Human-in-the-loop)
      CandidateCuratorService.saveCandidate({
        id: `cand-op-${pattern.id}`,
        tenantId,
        scope: 'TENANT_CANDIDATE',
        status: 'PENDING_REVIEW',
        manufacturer: brand,
        model,
        category: 'refrigeracao',
        title: `Padrão de Falha Operacional: ${model || brand} - ${topCause.cause}`,
        summary: `Padrão observado em campo pelo tenant (${topCause.count}/${pattern.caseCount} casos).`,
        claims: [
          {
            id: `claim-op-${pattern.id}`,
            claim: `Causa frequente em bancada: ${topCause.cause}`,
            field: 'operational_defect_pattern',
            normalizedValue: topCause.cause,
            entity: model || brand || 'Aparelho',
            status: 'SUPPORTED',
            confirmationLevel: 'PARCIALMENTE CONFIRMADO',
            supportingEvidenceIds: pattern.sourceCaseIds,
            conflictingEvidenceIds: [],
            entityMatch: 'EXACT_MODEL',
            bestSourceAuthority: 'COMMUNITY'
          }
        ],
        sourceIds: pattern.sourceCaseIds,
        sourceUrls: [],
        confidenceStatus: 'SUPPORTED',
        validatorVersion: '4.5.0-operational-learning',
        createdAt: Date.now()
      });
    }
  }

  // ===========================================================================
  // 6. BUILD CASE FROM WORK ORDER (OS) — NO PII, IDEMPOTENT, STATUS CHECK
  // ===========================================================================
  /**
   * Transforms a completed Work Order (OS) into an OperationalTechnicalCase.
   * Strips all PII and validates status.
   */
  public static buildOperationalCaseFromOs(
    os: any,
    tenantId: string = 'comp-1',
    options?: {
      isReturn?: boolean;
      previousCaseId?: string;
    }
  ): OperationalTechnicalCase | null {
    if (!os) return null;

    // 1. Status Check: Must be completed / concluded / finalized
    const status = (os.budgetStatus || os.status || '').toLowerCase();
    const isConcluded =
      status === 'concluded' ||
      status === 'paid' ||
      status === 'completed' ||
      (status === 'approved' && Boolean(os.deliveryDate || os.deliveryNotified));

    if (!isConcluded && !options?.isReturn) {
      // Cannot learn from open, draft, canceled, or pending OS
      return null;
    }

    // 2. Deterministic Idempotent ID
    const caseId = `opcase-os-${os.id || os.receiptNumber || generateId()}`;

    // 3. Extract Equipment Info
    const rawEquipment = os.equipment || '';
    let brand: string | undefined;
    let model: string | undefined;
    let category: string | undefined;

    const brandMatch = rawEquipment.match(/\b(Brastemp|Consul|Electrolux|Samsung|LG|Midea|Panasonic|Philco|Carrier)\b/i);
    if (brandMatch) brand = brandMatch[1];

    const modelMatch = rawEquipment.match(/\b([A-Z]{2,5}\d{1,4}[A-Z0-9]*)\b/i);
    if (modelMatch) model = modelMatch[1].toUpperCase();

    if (rawEquipment.toLowerCase().includes('refrigerador') || rawEquipment.toLowerCase().includes('geladeira')) {
      category = 'Refrigerador';
    } else if (rawEquipment.toLowerCase().includes('lavadora') || rawEquipment.toLowerCase().includes('lava')) {
      category = 'Lavadora';
    } else if (rawEquipment.toLowerCase().includes('ar condicionado') || rawEquipment.toLowerCase().includes('split')) {
      category = 'Ar Condicionado';
    }

    // 4. Initial Symptoms (Strictly technical)
    const initialSymptoms: string[] = [];
    if (os.defect && typeof os.defect === 'string') {
      initialSymptoms.push(os.defect.trim());
    }
    if (os.rootCauseSymptom && typeof os.rootCauseSymptom === 'string') {
      initialSymptoms.push(os.rootCauseSymptom.trim());
    }

    // 5. Observations & Measurements
    const observations: string[] = [];
    if (os.diagnosis && typeof os.diagnosis === 'string') {
      observations.push(os.diagnosis.trim());
    }
    if (os.observations && typeof os.observations === 'string') {
      // Filter out customer personal notes if any, retain technical observations
      const techObs = os.observations.replace(/cliente\s+[^.]+/gi, '').trim();
      if (techObs) observations.push(techObs);
    }

    const measurements: Array<{
      parameter: string;
      value?: number;
      unit?: string;
      result?: string;
      target?: string;
    }> = [];

    if (Array.isArray(os.measurements)) {
      for (const m of os.measurements) {
        const valNum = parseFloat(String(m.value));
        measurements.push({
          parameter: m.parameter || 'Medição',
          value: isNaN(valNum) ? undefined : valNum,
          unit: m.unit,
          result: m.ok ? 'NORMAL' : 'FORA_DA_FAIXA',
          target: m.parameter
        });
      }
    }

    // 6. Confirmed Cause & Affected Components
    let confirmedCause: string | undefined = os.rootCauseReason || os.rootCauseDefect;
    const affectedComponents: string[] = [];
    if (os.rootCauseDefectiveComp) {
      affectedComponents.push(os.rootCauseDefectiveComp);
    }

    const replacedPartNumbers: string[] = [];
    if (Array.isArray(os.budgetItems)) {
      for (const item of os.budgetItems) {
        if (item.sparePartId) {
          replacedPartNumbers.push(item.sparePartId);
        }
      }
    }

    // 7. Procedures
    const performedProcedures: string[] = [];
    if (os.rootCauseProcedure) {
      performedProcedures.push(os.rootCauseProcedure);
    }

    // 8. Final Result Determination
    let finalResult: OperationalCaseFinalResult = 'RESOLVED';
    if (options?.isReturn) {
      finalResult = 'RETURN_REQUIRED';
    } else if (!confirmedCause && measurements.length === 0) {
      finalResult = 'INCONCLUSIVE';
    }

    // Evaluate Quality
    const { quality, reasons: qualityReasons } = this.evaluateCaseQuality({
      equipment: { manufacturer: brand, model, category },
      initialSymptoms,
      measurements,
      confirmedCause,
      finalResult
    });

    const opCase: OperationalTechnicalCase = {
      id: caseId,
      tenantId,
      sourceOsId: os.id || os.receiptNumber,
      equipment: {
        manufacturer: brand,
        model,
        category
      },
      initialSymptoms,
      canonicalSymptom: initialSymptoms[0] ? this.normalizeSymptom(initialSymptoms[0]) : undefined,
      observations,
      measurements,
      confirmedCause: finalResult === 'INCONCLUSIVE' ? undefined : confirmedCause,
      affectedComponents,
      replacedPartNumbers,
      partReplacementResult: replacedPartNumbers.length > 0 ? 'PART_REPLACEMENT_RESOLVED_ISSUE' : 'NOT_APPLICABLE',
      performedProcedures,
      procedureType: 'CASE_BASED_PROCEDURE',
      finalResult,
      quality,
      qualityReasons,
      evidenceIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.saveCase(opCase);
    return opCase;
  }

  // ===========================================================================
  // 7. BUILD CASE FROM GUIDED DIAGNOSTIC SESSION (FASE 4 INTEGRATION)
  // ===========================================================================
  /**
   * Transforms a completed Guided Diagnostic Session into an OperationalTechnicalCase
   */
  public static buildOperationalCaseFromSession(
    session: GuidedDiagnosticSession,
    finalResult: OperationalCaseFinalResult = 'RESOLVED',
    sourceOsId?: string
  ): OperationalTechnicalCase | null {
    if (!session || session.status !== 'CONCLUDED') {
      return null;
    }

    const tenantId = session.tenantId || 'comp-1';
    const caseId = `opcase-sess-${session.id}`;

    const initialSymptoms = [session.initialComplaint].filter(Boolean);
    const observations = (session.observations || []).map(o => o.text);

    const measurements: Array<{
      parameter: string;
      value?: number;
      unit?: string;
      result?: string;
      target?: string;
    }> = (session.measurements || []).map(m => ({
      parameter: m.parameter || 'Medição',
      value: m.value,
      unit: m.unit,
      result: m.result,
      target: m.target
    }));

    const affectedComponents: string[] = [];
    if (session.conclusion?.affectedComponent) {
      affectedComponents.push(session.conclusion.affectedComponent);
    }

    const replacedPartNumbers: string[] = [];
    if (session.conclusion?.partNumber && session.conclusion.partNumberConfirmed) {
      replacedPartNumbers.push(session.conclusion.partNumber);
    }

    const performedProcedures: string[] = [];
    if (session.conclusion?.recommendedProcedure) {
      performedProcedures.push(session.conclusion.recommendedProcedure);
    }

    const confirmedCause = session.conclusion?.rootCause;

    const { quality, reasons: qualityReasons } = this.evaluateCaseQuality({
      equipment: session.equipment,
      initialSymptoms,
      measurements,
      confirmedCause,
      finalResult
    });

    const opCase: OperationalTechnicalCase = {
      id: caseId,
      tenantId,
      sourceOsId: sourceOsId || session.linkedOsId,
      diagnosticSessionId: session.id,
      equipment: session.equipment,
      initialSymptoms,
      canonicalSymptom: this.normalizeSymptom(session.initialComplaint),
      observations,
      measurements,
      confirmedCause,
      affectedComponents,
      replacedPartNumbers,
      partReplacementResult: replacedPartNumbers.length > 0 ? 'PART_REPLACEMENT_RESOLVED_ISSUE' : 'NOT_APPLICABLE',
      performedProcedures,
      procedureType: session.conclusion?.isOfficialProcedure ? 'OFFICIAL_PROCEDURE' : 'CASE_BASED_PROCEDURE',
      finalResult,
      quality,
      qualityReasons,
      evidenceIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.saveCase(opCase);
    return opCase;
  }

  // ===========================================================================
  // 8. QUERY OPERATIONAL PATTERNS & CASE HISTORY
  // ===========================================================================
  /**
   * Fast lookup of operational patterns for a specific model and symptom
   */
  public static queryOperationalPatterns(filter: OperationalQueryFilter): OperationalTechnicalPattern[] {
    const tenantId = filter.tenantId || 'comp-1';
    const allPatterns = this.getStoredPatterns(tenantId);

    const modelUpper = filter.model?.toUpperCase().trim();
    const canonicalSym = filter.symptom ? this.normalizeSymptom(filter.symptom) : undefined;

    const results = allPatterns.filter(p => {
      if (p.tenantId !== tenantId) return false;

      let match = true;
      if (modelUpper && p.model) {
        match = match && (p.model.toUpperCase() === modelUpper || modelUpper.includes(p.model.toUpperCase()));
      }
      if (canonicalSym && p.canonicalSymptom) {
        match = match && (p.canonicalSymptom === canonicalSym || p.canonicalSymptom.includes(canonicalSym));
      }
      return match;
    });

    const limit = filter.limit || 5;
    return results.slice(0, limit);
  }

  /**
   * Generates a comprehensive, human-readable Operational History Summary
   * Enforces strictly: "Observado em X de N casos" — NEVER "Y% de chance/probabilidade"
   */
  public static getOperationalSummary(
    model?: string,
    symptom?: string,
    tenantId: string = 'comp-1'
  ): OperationalHistorySummary | null {
    const patterns = this.queryOperationalPatterns({
      tenantId,
      model,
      symptom,
      limit: 3
    });

    if (patterns.length === 0) {
      return null;
    }

    const primaryPattern = patterns[0];
    const N = primaryPattern.caseCount;

    if (N === 0) return null;

    const isSmallSample = N < 3;
    const sampleSizeNotice = isSmallSample
      ? `Amostra pequena (${N} caso${N > 1 ? 's' : ''} registrado${N > 1 ? 's' : ''}) — use apenas como referência operacional complementar, sem substituir a documentação técnica oficial.`
      : `Histórico consolidado com ${N} atendimentos registrados neste tenant.`;

    const topConfirmedCauses = (primaryPattern.confirmedCauses || []).slice(0, 3).map(c => ({
      cause: c.cause,
      count: c.count,
      frequencyText: `Confirmado em ${c.count} de ${N} caso${N > 1 ? 's' : ''} registrado${N > 1 ? 's' : ''}`
    }));

    const topInvolvedComponents = (primaryPattern.involvedComponents || []).slice(0, 3).map(comp => ({
      component: comp.component,
      count: comp.count,
      frequencyText: `Presente em ${comp.count} de ${N} atendimento${N > 1 ? 's' : ''}`
    }));

    let returnNotice: string | undefined;
    if (primaryPattern.returnCount > 0) {
      returnNotice = `${primaryPattern.returnCount} de ${N} atendimento${N > 1 ? 's' : ''} gerou retorno técnico / reabertura em garantia.`;
    }

    return {
      model: primaryPattern.model || model,
      symptom: primaryPattern.canonicalSymptom,
      sampleSize: N,
      isSmallSample,
      sampleSizeNotice,
      topConfirmedCauses,
      topInvolvedComponents,
      resolvedCount: primaryPattern.resolvedCount,
      returnCount: primaryPattern.returnCount,
      returnNotice,
      patterns,
      operationalNotice: 'MEMÓRIA OPERACIONAL PRIVADA: Dados empíricos extraídos de atendimentos reais deste tenant. Documentação técnica homologada e especificações do fabricante permanecem prioritárias.'
    };
  }
}
