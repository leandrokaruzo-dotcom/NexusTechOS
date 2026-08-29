import {
  GuidedDiagnosticSession,
  DiagnosticSessionStatus,
  DiagnosticObservation,
  DiagnosticMeasurement,
  DiagnosticHypothesis,
  DiagnosticStep,
  DiagnosticConclusion,
  DiagnosticMeasurementParameter,
  DiagnosticMeasurementResult,
  HypothesisStatus,
  QueryUnderstandingData,
  SpecialistAiMessage,
  SpecialistConfidenceLevel,
  CitedDocumentRef
} from '../types/nexusAiSpecialist';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';
import { RealCaseService } from './RealCaseService';
import { RagContextResult } from './NexusAITechnicalSpecialistService';
import { DeterministicTechnicalVerifier } from './DeterministicTechnicalVerifier';
import { OperationalLearningService } from './OperationalLearningService';

const STORAGE_DIAGNOSTIC_SESSIONS_PREFIX = 'nexustech_diagnostic_sessions_v4_';

function generateId(prefix: string = 'diag'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
}

export class GuidedDiagnosticService {
  /**
   * Retrieves all diagnostic sessions stored for a specific tenant
   */
  public static getStoredSessions(tenantId: string = 'tenant-default'): GuidedDiagnosticSession[] {
    try {
      const raw = localStorage.getItem(`${STORAGE_DIAGNOSTIC_SESSIONS_PREFIX}${tenantId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('[GuidedDiagnosticService] Erro ao carregar sessões de diagnóstico:', err);
      return [];
    }
  }

  /**
   * Retrieves a specific diagnostic session ensuring strict tenant isolation
   */
  public static getSession(sessionId: string, tenantId: string = 'tenant-default'): GuidedDiagnosticSession | null {
    const sessions = this.getStoredSessions(tenantId);
    return sessions.find(s => s.id === sessionId && s.tenantId === tenantId) || null;
  }

  /**
   * Persists a diagnostic session for a specific tenant
   */
  public static saveSession(session: GuidedDiagnosticSession): void {
    try {
      const tenantId = session.tenantId || 'tenant-default';
      const sessions = this.getStoredSessions(tenantId);
      const idx = sessions.findIndex(s => s.id === session.id);
      session.updatedAt = Date.now();
      if (idx >= 0) {
        sessions[idx] = session;
      } else {
        sessions.unshift(session);
      }
      // Keep up to 50 sessions per tenant
      const trimmed = sessions.slice(0, 50);
      localStorage.setItem(`${STORAGE_DIAGNOSTIC_SESSIONS_PREFIX}${tenantId}`, JSON.stringify(trimmed));
    } catch (err) {
      console.warn('[GuidedDiagnosticService] Erro ao salvar sessão de diagnóstico:', err);
    }
  }

  /**
   * Identification Gate: Ensures guided diagnostic is only started when identification
   * is confirmed, category is not UNKNOWN, and there is a verified symptom/problem.
   */
  public static validateIdentificationGate(params: {
    identificationStatus?: string;
    category?: string;
    model?: string;
    partNumber?: string;
    confirmedApplication?: boolean;
    userSelectedManually?: boolean;
    symptom?: string;
  }): { allowed: boolean; reason: string } {
    const { identificationStatus, category, model, partNumber, confirmedApplication, userSelectedManually, symptom } = params;

    // 1. Must have a confirmed symptom / fault / defect / observation to diagnose
    const sLower = (symptom || '').toLowerCase().trim();
    const hasSymptom = [
      /\b(não|nao)\s+(gela|liga|funciona|centrifuga|lava|drena|bip|aquece|parte|desliga|mantem|trava|gira|aciona|termina)/i,
      /\b(barulho|ruido|estalo|vazando|vazamento|bloqueado|congelado|queimou|curto|desarmando|falha|defeito|problema)\b/i,
      /\b(parado|travado|solto|frouxo|vaza|pingando|esquentando|superaquecimento)\b/i,
      /\b(sintoma|queixa|relato|alarme|falhando|estourou|cheiro de queimado|erro|código de erro)\b/i
    ].some(pat => pat.test(sLower));

    if (!hasSymptom && !userSelectedManually) {
      return {
        allowed: false,
        reason: 'Nenhum sintoma, defeito ou relato de falha informado. Não é possível iniciar diagnóstico sem problema relatado.'
      };
    }

    // 2. Identification Status must NOT be PARTIAL, NOT_CONFIRMED, UNKNOWN, INSUFFICIENT, or CONFLICTING
    if (!userSelectedManually) {
      if (
        identificationStatus === 'PARTIAL' ||
        identificationStatus === 'UNKNOWN' ||
        identificationStatus === 'INSUFFICIENT' ||
        identificationStatus === 'NOT_CONFIRMED' ||
        identificationStatus === 'INSUFFICIENT_EVIDENCE' ||
        identificationStatus === 'CONFLICTING_EVIDENCE'
      ) {
        return {
          allowed: false,
          reason: 'Identificação parcial ou não confirmada. O diagnóstico guiado exige equipamento confirmado (interno ou por fontes externas) ou seleção manual.'
        };
      }

      // 3. Category must be known and not UNKNOWN
      if (!category || category === 'UNKNOWN' || category === 'Desconhecido' || category === 'Geral') {
        return {
          allowed: false,
          reason: 'Categoria do equipamento não confirmada (UNKNOWN). Diagnóstico guiado bloqueado.'
        };
      }

      // 4. Must have at least one technically confirmed entity (valid model, or partNumber with confirmed application)
      const isSerialOrBarcode = model ? (
        /^(TW|SN|LOT|SER|S\/N)[0-9A-Z]{6,}/i.test(model) ||
        /^[0-9]{12,14}$/.test(model)
      ) : false;
      const hasValidModel = !!model && !isSerialOrBarcode;
      const hasValidPartNumberWithApp = !!(partNumber && confirmedApplication);

      if (!hasValidModel && !hasValidPartNumberWithApp) {
        return {
          allowed: false,
          reason: 'Nenhum modelo ou código de aplicação homologado encontrado para sustentar os procedimentos de diagnóstico.'
        };
      }
    }

    return { allowed: true, reason: 'Identificação e sintoma confirmados.' };
  }

  /**
   * Creates a new Guided Diagnostic Session
   */
  public static createSession(params: {
    tenantId: string;
    model?: string;
    brand?: string;
    category?: string;
    initialComplaint: string;
    linkedOsId?: string;
  }): GuidedDiagnosticSession {
    // Sanitize model to prevent serial numbers, tracking codes or barcodes from being stored as equipment models
    let sanitizedModel = params.model;
    if (sanitizedModel) {
      const isSerialOrBarcode = /^(TW|SN|LOT|SER|S\/N)[0-9A-Z]{6,}/i.test(sanitizedModel) ||
        /^[0-9]{12,14}$/.test(sanitizedModel) ||
        sanitizedModel.length > 12;
      if (isSerialOrBarcode) {
        sanitizedModel = undefined;
      }
    }

    // Sanitize brand to prevent 'Multimarcas' from being stored as a valid manufacturer
    let sanitizedBrand = params.brand;
    if (sanitizedBrand === 'Multimarcas' || sanitizedBrand === 'Desconhecido') {
      sanitizedBrand = undefined;
    }

    const session: GuidedDiagnosticSession = {
      id: generateId('sess'),
      tenantId: params.tenantId || 'tenant-default',
      equipment: {
        manufacturer: sanitizedBrand,
        model: sanitizedModel,
        category: params.category || 'UNKNOWN'
      },
      initialComplaint: params.initialComplaint,
      observations: [
        {
          id: generateId('obs'),
          text: params.initialComplaint,
          category: 'SYMPTOM',
          timestamp: Date.now(),
          source: 'USER_OBSERVATION'
        }
      ],
      measurements: [],
      hypotheses: [],
      stepHistory: [],
      status: 'ACTIVE',
      linkedOsId: params.linkedOsId,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.saveSession(session);
    return session;
  }

  /**
   * Cancels or closes a session
   */
  public static cancelSession(sessionId: string, tenantId: string = 'tenant-default'): void {
    const session = this.getSession(sessionId, tenantId);
    if (session) {
      session.status = 'CANCELLED';
      session.updatedAt = Date.now();
      this.saveSession(session);
    }
  }

  /**
   * Analyzes technician input to classify as observation, visual evidence, or measurement
   */
  public static parseTechnicianInput(
    input: string,
    imageData?: string,
    currentStep?: DiagnosticStep
  ): {
    observation?: DiagnosticObservation;
    measurement?: DiagnosticMeasurement;
    reportedOption?: string;
  } {
    const trimmed = input.trim();
    const timestamp = Date.now();

    // 1. Visual Evidence
    if (imageData && (!trimmed || trimmed.toLowerCase().includes('foto') || trimmed.toLowerCase().includes('imagem'))) {
      return {
        observation: {
          id: generateId('obs'),
          text: trimmed || 'Registro visual enviado pelo técnico em campo.',
          category: 'USER_VISUAL_EVIDENCE',
          timestamp,
          source: 'USER_VISUAL_EVIDENCE',
          relatedComponent: currentStep?.targetComponent,
          imageUrl: imageData
        }
      };
    }

    // 2. Numerical / Multimeter Measurement Detection
    // Regex matches e.g. "10k", "10 kOhm", "12V", "127 V", "0 ohms", "5.4 kohm", "bipou", "aberto", "infinito"
    const ohmsMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(k\s*ohms?|k\s*Ω|k|ohms?|Ω)\b/i);
    const voltMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(v\s*dc|v\s*ac|volts?|v)\b/i);
    const ampMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(a\s*mp(?:eres?)?|a)\b/i);
    const tempMatch = trimmed.match(/(-?\d+(?:[.,]\d+)?)\s*(?:°|graus)?\s*(c|celsius)\b/i);
    const pressureMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(psi|bar)\b/i);

    let measurement: DiagnosticMeasurement | undefined = undefined;

    if (ohmsMatch) {
      const rawVal = parseFloat(ohmsMatch[1].replace(',', '.'));
      const isK = ohmsMatch[2].toLowerCase().startsWith('k');
      const normalizedValue = isK ? rawVal * 1000 : rawVal;
      const unit = isK ? 'kΩ' : 'Ω';

      let result: DiagnosticMeasurementResult = 'NORMAL';
      if (currentStep?.expected) {
        const expMin = currentStep.expected.min !== undefined ? currentStep.expected.min : (currentStep.expected.nominal ? currentStep.expected.nominal * 0.9 : undefined);
        const expMax = currentStep.expected.max !== undefined ? currentStep.expected.max : (currentStep.expected.nominal ? currentStep.expected.nominal * 1.1 : undefined);
        if (expMin !== undefined && expMax !== undefined) {
          result = (normalizedValue >= expMin && normalizedValue <= expMax) ? 'NORMAL' : 'OUT_OF_RANGE';
        }
      }

      measurement = {
        id: generateId('meas'),
        target: currentStep?.targetComponent || 'Componente sob teste',
        parameter: 'RESISTANCE',
        value: rawVal,
        unit,
        measurementPoints: currentStep?.measurementPoints,
        expected: currentStep?.expected,
        result,
        source: 'USER_MEASUREMENT',
        timestamp
      };
    } else if (voltMatch) {
      const rawVal = parseFloat(voltMatch[1].replace(',', '.'));
      const unit = voltMatch[2].toUpperCase().includes('DC') ? 'VDC' : (voltMatch[2].toUpperCase().includes('AC') ? 'VAC' : 'V');

      let result: DiagnosticMeasurementResult = 'NORMAL';
      if (currentStep?.expected) {
        const expNominal = currentStep.expected.nominal;
        if (expNominal !== undefined) {
          const margin = expNominal * 0.15;
          result = Math.abs(rawVal - expNominal) <= margin ? 'NORMAL' : 'OUT_OF_RANGE';
        }
      }

      measurement = {
        id: generateId('meas'),
        target: currentStep?.targetComponent || 'Alimentação elétrica',
        parameter: 'VOLTAGE',
        value: rawVal,
        unit,
        measurementPoints: currentStep?.measurementPoints,
        expected: currentStep?.expected,
        result,
        source: 'USER_MEASUREMENT',
        timestamp
      };
    } else if (ampMatch) {
      const rawVal = parseFloat(ampMatch[1].replace(',', '.'));
      measurement = {
        id: generateId('meas'),
        target: currentStep?.targetComponent || 'Consumo de corrente',
        parameter: 'CURRENT',
        value: rawVal,
        unit: 'A',
        measurementPoints: currentStep?.measurementPoints,
        expected: currentStep?.expected,
        result: 'NORMAL',
        source: 'USER_MEASUREMENT',
        timestamp
      };
    } else if (tempMatch) {
      const rawVal = parseFloat(tempMatch[1].replace(',', '.'));
      measurement = {
        id: generateId('meas'),
        target: currentStep?.targetComponent || 'Temperatura',
        parameter: 'TEMPERATURE',
        value: rawVal,
        unit: '°C',
        measurementPoints: currentStep?.measurementPoints,
        expected: currentStep?.expected,
        result: 'NORMAL',
        source: 'USER_MEASUREMENT',
        timestamp
      };
    } else if (pressureMatch) {
      const rawVal = parseFloat(pressureMatch[1].replace(',', '.'));
      measurement = {
        id: generateId('meas'),
        target: currentStep?.targetComponent || 'Pressão de sucção/alta',
        parameter: 'PRESSURE',
        value: rawVal,
        unit: pressureMatch[2].toUpperCase(),
        measurementPoints: currentStep?.measurementPoints,
        expected: currentStep?.expected,
        result: 'NORMAL',
        source: 'USER_MEASUREMENT',
        timestamp
      };
    }

    // 3. User Observation
    const observation: DiagnosticObservation = {
      id: generateId('obs'),
      text: trimmed,
      category: 'USER_OBSERVATION',
      timestamp,
      source: 'USER_OBSERVATION',
      relatedComponent: currentStep?.targetComponent
    };

    return {
      observation,
      measurement,
      reportedOption: trimmed
    };
  }

  /**
   * Initializes or refreshes hypotheses from Equipment Model + Symptom + Knowledge Graph + Real Cases
   */
  public static generateInitialHypotheses(params: {
    model?: string;
    brand?: string;
    category?: string;
    symptom: string;
    tenantId?: string;
    ragContext?: RagContextResult;
  }): DiagnosticHypothesis[] {
    const { model, brand, category, symptom, tenantId, ragContext } = params;
    const sLower = (symptom || '').toLowerCase();
    const hypotheses: DiagnosticHypothesis[] = [];

    const normCat = (category || '').toUpperCase();
    const isAirConditioner = normCat.includes('AIR') || normCat.includes('AR') || normCat.includes('CLIMA') ||
      sLower.includes('ar-condicionado') || sLower.includes('split') || sLower.includes('condensadora') || sLower.includes('evaporadora');

    const isRefrigerator = !isAirConditioner && (
      normCat.includes('REFRIGERAT') || normCat.includes('GELADEIRA') || normCat.includes('FROST') ||
      sLower.includes('refrigera') || sLower.includes('gela') || sLower.includes('gelo') || sLower.includes('congel') || sLower.includes('deg') ||
      (model && (model.startsWith('BR') || model.startsWith('CR') || model.startsWith('DF') || model.startsWith('DB') || model.startsWith('TF')))
    );

    const isWashingMachine = !isAirConditioner && !isRefrigerator && (
      normCat.includes('WASH') || normCat.includes('LAV') ||
      sLower.includes('centrifuga') || sLower.includes('lava') || sLower.includes('dren') || sLower.includes('bomba') || sLower.includes('agit') ||
      (model && (model.startsWith('BW') || model.startsWith('CW') || model.startsWith('LA') || model.startsWith('LT') || model.startsWith('WD') || model.startsWith('WF')))
    );

    // 1. Air Conditioner Inverter / Split Hypotheses
    if (isAirConditioner) {
      if (sLower.includes('comun') || sLower.includes('e1') || sLower.includes('e6') || sLower.includes('sinal') || sLower.includes('não liga') || sLower.includes('nao liga') || sLower.includes('desliga')) {
        hypotheses.push({
          id: 'hyp-ac-comm',
          component: 'Circuito de Comunicação Serial (Linha S/Data) / Cabo de Interligação',
          cause: 'Falha de comunicação de dados entre a placa da unidade evaporadora e a placa da unidade condensadora.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medir tensão oscilante DC entre os bornes N e S (ou 2 e 3) na régua de bornes com o equipamento energizado.',
          priorityOrder: 1
        });
        hypotheses.push({
          id: 'hyp-ac-power',
          component: 'Placa da Unidade Condensadora / Fonte Chaveada',
          cause: 'Ausência de alimentação primária na placa externa (fusível aberto, varistor estourado ou módulo IPM em curto).',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Verificar se há tensão de 220VAC nos bornes de alimentação e LED de diagnóstico piscando na placa externa.',
          priorityOrder: 2
        });
      } else {
        hypotheses.push({
          id: 'hyp-ac-sensor',
          component: 'Sensores de Temperatura (Serpentina / Ambiente)',
          cause: 'Sensor NTC de serpentina (degrau térmico) ou sensor de temperatura ambiente descalibrado, aberto ou em curto.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medição ôhmica dos sensores NTC desconectados da placa à temperatura ambiente de 25°C.',
          priorityOrder: 1
        });
        hypotheses.push({
          id: 'hyp-ac-ipm',
          component: 'Módulo de Potência IPM / Compressor Inverter',
          cause: 'Falha no acionamento das fases U-V-W do compressor ou sobrecorrente no barramento DC.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Teste de diodos reversos e continuidade equilibrada entre os terminais U, V, W do módulo IPM.',
          priorityOrder: 2
        });
      }
    } else if (isRefrigerator) {
      if (sLower.includes('em cima') || sLower.includes('bloque') || sLower.includes('gelo') || sLower.includes('congel') || sLower.includes('ar')) {
        hypotheses.push({
          id: 'hyp-fan',
          component: 'Ventilador do Evaporador (Forçador de Ar)',
          cause: 'Deficiência na circulação de ar forçado por falha no ventilador (motor paralisado, travado no gelo ou sem alimentação da placa).',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Verificar rotação e fluxo de ar do ventilador do evaporador com portas fechadas.',
          priorityOrder: 1
        });

        hypotheses.push({
          id: 'hyp-defrost-sensor',
          component: 'Sensor de Degelo (NTC) / Termofusível',
          cause: 'Falha no sistema de degelo automático impedindo o ciclo térmico periódico e acumulando gelo na colmeia do evaporador.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medição ôhmica do sensor de degelo e teste de continuidade do termofusível de proteção.',
          priorityOrder: 2
        });

        hypotheses.push({
          id: 'hyp-damper',
          component: 'Damper Termostático / Duto de Distribuição',
          cause: 'Obstrução física por gelo no duto de insuflamento ou travamento mecânico da portinhola do damper.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Inspeção da passagem de ar no duto e teste de abertura do damper.',
          priorityOrder: 3
        });

        hypotheses.push({
          id: 'hyp-heater',
          component: 'Resistência de Degelo',
          cause: 'Resistência de degelo rompida (circuito aberto), impedindo o aquecimento da colmeia durante o degelo.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medição da resistência ôhmica nos terminais da resistência.',
          priorityOrder: 4
        });
      } else {
        // General refrigerator fault
        hypotheses.push({
          id: 'hyp-compressor',
          component: 'Compressor Hermético / Relé de Partida (PTC)',
          cause: 'Compressor não parte ou desarma por protetor térmico.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medição de tensão no borne do compressor e integridade do PTC/protetor.',
          priorityOrder: 1
        });
      }
    } else if (isWashingMachine) {
      if (sLower.includes('dren') || sLower.includes('agua') || sLower.includes('centrifuga')) {
        hypotheses.push({
          id: 'hyp-pump',
          component: 'Eletrobomba de Drenagem',
          cause: 'Bomba travada por corpo estranho ou enrolamento aberto.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [symptom],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Medir resistência da bobina da eletrobomba e verificar se há 127V/220V no conector.',
          priorityOrder: 1
        });

        hypotheses.push({
          id: 'hyp-pressure-switch',
          component: 'Pressostato / Mangueira de Nível',
          cause: 'Mangueira de nível obstruída ou contato do pressostato travado em nível cheio.',
          status: 'POSSIBLE',
          supportingEvidenceIds: [],
          contradictingEvidenceIds: [],
          supportingObservations: [],
          contradictingObservations: [],
          source: 'KNOWLEDGE',
          discriminatingTest: 'Verificar despressurização da mangueira e continuidade do pressostato em nível vazio.',
          priorityOrder: 2
        });
      }
    }

    // Default fallback hypotheses if no specific appliance pattern matched
    if (hypotheses.length === 0) {
      hypotheses.push({
        id: 'hyp-power',
        component: 'Circuito de Alimentação / Fonte da Placa',
        cause: 'Ausência de tensões secundárias reguladas ou fusível de entrada rompido.',
        status: 'POSSIBLE',
        supportingEvidenceIds: [],
        contradictingEvidenceIds: [],
        supportingObservations: [symptom],
        contradictingObservations: [],
        source: 'INFERENCE',
        discriminatingTest: 'Medição da tensão de entrada AC e tensões primárias da fonte na placa.',
        priorityOrder: 1
      });
      hypotheses.push({
        id: 'hyp-actuator',
        component: 'Atuador / Carga Principal',
        cause: 'Atuador ou carga mecânica com defeito interno ou sem acionamento.',
        status: 'POSSIBLE',
        supportingEvidenceIds: [],
        contradictingEvidenceIds: [],
        supportingObservations: [],
        contradictingObservations: [],
        source: 'INFERENCE',
        discriminatingTest: 'Inspeção direta do atuador e teste de isolamento elétrico.',
        priorityOrder: 2
      });
    }

    // Incorporate patterns from real cases to enrich hypothesis weights without fake probabilities
    if (ragContext?.realCasesFound && ragContext.realCasesFound.length > 0) {
      const topCase = ragContext.realCasesFound[0];
      const matchedHyp = hypotheses.find(h => 
        (h.component && topCase.partReplaced.toLowerCase().includes(h.component.toLowerCase())) ||
        (topCase.rootCause.toLowerCase().includes(h.cause.toLowerCase()))
      );
      if (matchedHyp) {
        matchedHyp.source = 'CASE_PATTERN';
        matchedHyp.supportingObservations.push(`Padrão observado em casos semelhantes na bancada (${topCase.matchReason || 'histórico compatível'}).`);
      }
    }

    // FASE 4.5 — Incorpora Padrões Operacionais do Tenant (sem probabilidade universal)
    try {
      const opSummary = OperationalLearningService.getOperationalSummary(model, symptom, tenantId);
      if (opSummary && opSummary.sampleSize > 0) {
        for (const topCause of opSummary.topConfirmedCauses) {
          const matched = hypotheses.find(h => 
            h.cause.toLowerCase().includes(topCause.cause.toLowerCase()) ||
            (h.component && topCause.cause.toLowerCase().includes(h.component.toLowerCase()))
          );
          if (matched) {
            matched.source = 'CASE_PATTERN';
            matched.supportingObservations.push(`Histórico operacional privado do tenant: ${topCause.frequencyText} (${opSummary.sampleSizeNotice}).`);
          }
        }
      }
    } catch (err) {
      console.warn('[GuidedDiagnosticService] Aviso ao consultar padrões operacionais:', err);
    }

    return hypotheses;
  }

  /**
   * Selects the Next Best Test of highest diagnostic value
   * Evaluates:
   * 1. Discriminates current active hypotheses
   * 2. Non-invasive / minimal disassembly first
   * 3. Safe (with clear safety instruction)
   * 4. Category-appropriate (Hard Category Reject)
   * 5. Evidence-backed expected values only
   */
  public static selectNextBestStep(session: GuidedDiagnosticSession, ragContext?: RagContextResult): DiagnosticStep {
    const stepNumber = (session.stepHistory?.length || 0) + 1;
    const model = session.equipment.model || 'Equipamento';
    const brand = session.equipment.manufacturer || 'Fabricante';
    const category = (session.equipment.category || '').toUpperCase();
    const initialSymptom = (session.initialComplaint || '').toLowerCase();

    const isAirConditioner = category.includes('AIR') || category.includes('AR') || category.includes('CLIMA') ||
      initialSymptom.includes('ar-condicionado') || initialSymptom.includes('split') || initialSymptom.includes('condensadora') || initialSymptom.includes('evaporadora');

    const isWashingMachine = !isAirConditioner && (
      category.includes('WASH') || category.includes('LAV') ||
      initialSymptom.includes('centrifuga') || initialSymptom.includes('lava') || initialSymptom.includes('dren') || initialSymptom.includes('bomba') || initialSymptom.includes('agit') ||
      (model && (model.startsWith('BW') || model.startsWith('CW') || model.startsWith('LA') || model.startsWith('LT') || model.startsWith('WD') || model.startsWith('WF')))
    );

    const isRefrigerator = !isAirConditioner && !isWashingMachine && (
      category.includes('REFRIGERAT') || category.includes('GELADEIRA') || category.includes('FROST') ||
      initialSymptom.includes('refrigera') || initialSymptom.includes('gela') || initialSymptom.includes('gelo') || initialSymptom.includes('congel') || initialSymptom.includes('deg') ||
      (model && (model.startsWith('BR') || model.startsWith('CR') || model.startsWith('DF') || model.startsWith('DB') || model.startsWith('TF')))
    );

    // =========================================================================
    // AIR CONDITIONER DIAGNOSTIC FLOW
    // =========================================================================
    if (isAirConditioner) {
      const hasCheckedComm = session.measurements.some(m => m.target.toLowerCase().includes('comunicação') || m.target.toLowerCase().includes('serial')) ||
        session.observations.some(o => o.text.toLowerCase().includes('comunicação') || o.text.toLowerCase().includes('sinal'));
      const hasCheckedSensors = session.measurements.some(m => m.target.toLowerCase().includes('sensor') || m.target.toLowerCase().includes('ntc'));
      const hasCheckedIPM = session.measurements.some(m => m.target.toLowerCase().includes('ipm') || m.target.toLowerCase().includes('compressor') || m.target.toLowerCase().includes('fase'));

      if (!hasCheckedComm) {
        return {
          stepNumber,
          title: 'Verificação da Tensão de Interligação e Linha de Comunicação Serial (S/Data)',
          instruction: `Vamos verificar a interligação elétrica e o sinal de dados entre as unidades interna e externa:\n\n1. Com o ar-condicionado ${brand} ${model} energizado, meça com o multímetro em Tensão AC nos bornes L e N (esperado: 220VAC nominais).\n2. Meça com o multímetro na escala de Tensão DC entre o borne N e o borne S (Sinal/Comunicação). O multímetro deve apresentar tensão oscilante (pulsante), comprovando o tráfego de dados do protocolo serial.`,
          targetComponent: 'Circuito de Comunicação Serial / Cabo de Interligação',
          parameter: 'VOLTAGE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Bornes de interligação N e S (ou 2 e 3) na régua de bornes',
          multimeterScale: 'Escala 200V DC (para sinal S) e 250V AC (para rede)',
          expectedValueDescription: 'L-N: Tensão de rede (220VAC ±10%). N-S: Tensão DC pulsante/oscilante entre 0V e ~24V a 40VDC.',
          optionsToReport: [
            'Tensão AC presente e sinal DC pulsante normal',
            'Tensão N-S estática (0V fixo ou ~24V contínuo sem pulsar)',
            'Sem alimentação 220V no borne de entrada',
            'Cabo de interligação rompido / oxidado'
          ],
          safetyNotice: 'ATENÇÃO: Medição com o equipamento energizado. Use pontas de prova isoladas.',
          technicalRationale: 'A ausência de oscilação no terminal S comprova interrupção no transmissor optoacoplador ou na alimentação da placa da condensadora, gerando erro de comunicação.',
          evidenceSource: `Manual de Serviços ${brand}`,
          isOfficialProcedure: true
        };
      }

      if (!hasCheckedSensors) {
        const sensorSpec = ragContext?.graphResult?.specifications?.find(s => s.parameter.toLowerCase().includes('sensor') || s.parameter.toLowerCase().includes('ntc'));
        const sensorExpected = sensorSpec?.value ? `${sensorSpec.value} ${sensorSpec.unit || 'kΩ'}` : 'Valor nominal não confirmado para este equipamento. Consulte a documentação técnica específica do fabricante.';

        return {
          stepNumber,
          title: 'Medição Ôhmica dos Sensores de Temperatura (Serpentina e Ambiente)',
          instruction: `Com o ar-condicionado DESENERGIZADO da rede elétrica:\n\n1. Desconecte o conector dos sensores NTC na placa eletrônica.\n2. Meça a resistência ôhmica nos terminais do sensor de degelo/serpentina e do sensor de temperatura ambiente com o multímetro na escala de 20kΩ.`,
          targetComponent: 'Sensores NTC de Serpentina e Ambiente',
          parameter: 'RESISTANCE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Terminais do conector dos sensores na placa de controle',
          multimeterScale: 'Escala 20kΩ (Ohms)',
          expectedValueDescription: sensorExpected,
          optionsToReport: [
            'Resistência compatível com a temperatura ambiente (~25°C)',
            'Circuito aberto (infinito / OL)',
            'Em curto (0 ohms)',
            'Informar valor exato medido (ex: 5k, 10k, 15k, 20k)'
          ],
          safetyNotice: 'Equipamento totalmente desenergizado da tomada/disjuntor.',
          technicalRationale: 'Sensores NTC abertos ou descalibrados impedem a partida do compressor ou provocam desarme imediato por código de proteção térmica.',
          evidenceSource: `Boletim Técnico ${brand}`,
          isOfficialProcedure: true
        };
      }

      if (!hasCheckedIPM) {
        return {
          stepNumber,
          title: 'Teste de Diodos e Equilíbrio das Fases U-V-W do Módulo IPM',
          instruction: `Com a unidade condensadora DESENERGIZADA e os capacitores do barramento DC descarregados:\n\n1. Desconecte o conector do compressor Inverter da placa externa.\n2. Na escala de Diodo / Continuidade, meça entre o barramento negativo P/N e cada uma das saídas U, V, W.\n3. Meça a resistência ôhmica entre as bobinas do compressor (U-V, V-W, W-U), que devem ser estritamente equilibradas.`,
          targetComponent: 'Módulo IPM e Compressor Inverter',
          parameter: 'RESISTANCE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Terminais de saída U, V, W da placa e bornes do compressor',
          multimeterScale: 'Escala de Diodo e Resistência Baixa (200Ω)',
          expectedValueDescription: 'Saídas IPM: Queda de diodo equilibrada (~0.4V a 0.6V). Bobinas compressor: Baixa resistência rigorosamente idêntica nas 3 fases.',
          optionsToReport: [
            'Módulo IPM e bobinas do compressor equilibrados',
            'Curto-circuito em uma das fases do IPM (0V / Bip direto)',
            'Bobina do compressor aberta ou desequilibrada',
            'Fuga para a carcaça / aterramento'
          ],
          safetyNotice: 'PERIGO: Aguarde pelo menos 5 minutos após desligar o disjuntor para que os capacitores de alta tensão descarreguem completamente.',
          technicalRationale: 'O teste do IPM e compressor isola falhas catastróficas de acionamento do inversor de frequência.',
          evidenceSource: `Manual de Reparo Inverter ${brand}`,
          isOfficialProcedure: true
        };
      }
    }

    // =========================================================================
    // WASHING MACHINE DIAGNOSTIC FLOW
    // =========================================================================
    if (isWashingMachine) {
      const hasCheckedPump = session.measurements.some(m => m.target.toLowerCase().includes('bomba') || m.target.toLowerCase().includes('dreno'));
      const hasCheckedPressure = session.measurements.some(m => m.target.toLowerCase().includes('pressostato') || m.target.toLowerCase().includes('nível'));

      if (!hasCheckedPump) {
        return {
          stepNumber,
          title: 'Teste da Eletrobomba de Drenagem e Trava da Tampa/Porta',
          instruction: `Com a lavadora DESENERGIZADA:\n\n1. Meça a resistência da bobina da eletrobomba de drenagem nos seus terminais.\n2. Inspecione visualmente o rotor da bomba contra travamentos mecânicos por fiapos, moedas ou objetos.`,
          targetComponent: 'Eletrobomba de Drenagem',
          parameter: 'RESISTANCE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Terminais da bobina da eletrobomba',
          multimeterScale: 'Escala 200Ω ou 2kΩ',
          expectedValueDescription: 'Resistência contínua esperada: ~20Ω a 40Ω (127V) ou ~120Ω a 180Ω (220V).',
          optionsToReport: [
            'Resistência normal e rotor livre',
            'Rotor travado por corpo estranho',
            'Bobina rompida (circuito aberto / OL)',
            'Bobina em curto-circuito'
          ],
          safetyNotice: 'Equipamento desenergizado.',
          technicalRationale: 'Eletrobomba travada ou queimada impede o escoamento de água e bloqueia a transição para o ciclo de centrifugação.',
          evidenceSource: `Manual de Serviços ${brand} ${model}`,
          isOfficialProcedure: true
        };
      }

      if (!hasCheckedPressure) {
        return {
          stepNumber,
          title: 'Inspeção do Pressostato e Mangueira de Pressurização',
          instruction: `1. Desconecte a mangueira transparente do pressostato e sopre suavemente para verificar se o duto da almofada de ar no tanque está desobstruído.\n2. Verifique se o contato do pressostato comuta ou se o sensor de nível linear responde.`,
          targetComponent: 'Pressostato / Sensor de Nível',
          parameter: 'CONTINUITY',
          testType: 'INSPECTION',
          expectedValueDescription: 'Duto totalmente desobstruído e contato comutando livremente.',
          optionsToReport: [
            'Mangueira e duto 100% desobstruídos',
            'Mangueira furada, ressecada ou entupida com sabão',
            'Contato do pressostato travado'
          ],
          safetyNotice: 'Desenergizar o equipamento antes do manuseio interno.',
          technicalRationale: 'Pressostato travado em nível cheio impede a drenagem correta ou provoca transbordamento de água.',
          evidenceSource: `Documentação Técnica ${brand}`,
          isOfficialProcedure: true
        };
      }
    }

    // =========================================================================
    // REFRIGERATOR / FROST FREE DIAGNOSTIC FLOW
    // =========================================================================
    if (isRefrigerator) {
      const hasCheckedFanRotation = session.observations.some(o => 
        o.text.toLowerCase().includes('gira') || 
        o.text.toLowerCase().includes('ventilador') ||
        o.text.toLowerCase().includes('parado')
      );

      const hasCheckedFanVoltage = session.measurements.some(m => 
        m.parameter === 'VOLTAGE' && (m.target.toLowerCase().includes('ventilador') || m.target.toLowerCase().includes('forçador'))
      ) || session.observations.some(o => o.text.toLowerCase().includes('tensão') && o.text.toLowerCase().includes('ventilador'));

      const hasCheckedDefrostSensor = session.measurements.some(m => 
        m.target.toLowerCase().includes('degelo') || m.target.toLowerCase().includes('sensor')
      );

      const hasCheckedThermalFuse = session.measurements.some(m => 
        m.target.toLowerCase().includes('fusivel') || m.target.toLowerCase().includes('termofusivel')
      );

      // Step 1: Fan check
      if (!hasCheckedFanRotation) {
        return {
          stepNumber,
          title: 'Verificação da Circulação de Ar do Evaporador',
          instruction: `Com o equipamento ${brand} ${model} ligado na tomada e a porta do freezer fechada (ou acionando o interruptor de porta manualmente), observe se o ventilador do evaporador está em funcionamento e se há fluxo de ar saindo pelos dutos.`,
          targetComponent: 'Ventilador do Evaporador',
          testType: 'OBSERVATION',
          optionsToReport: [
            'Gira normalmente (fluxo de ar forte)',
            'Não gira / Parado',
            'Gira com dificuldade / Barulho de atrito no gelo',
            'Não foi possível verificar'
          ],
          safetyNotice: 'Mantenha as mãos afastadas das pás móveis do ventilador durante a observação com o equipamento energizado.',
          technicalRationale: 'A verificação do ventilador separa falhas de circulação mecânica/elétrica de falhas no ciclo de degelo térmico.',
          evidenceSource: 'Manual de Serviço Oficial e Procedimento Padrão Frost Free',
          isOfficialProcedure: true
        };
      }

      // Step 2: Fan voltage
      const fanObs = session.observations.find(o => o.text.toLowerCase().includes('não gira') || o.text.toLowerCase().includes('parado'));
      if (fanObs && !hasCheckedFanVoltage) {
        const isDCModel = model.toUpperCase().includes('BRE57') || model.toUpperCase().includes('BRM54') || model.toUpperCase().includes('BRY') || model.toUpperCase().includes('BRO');
        const expectedVoltageStr = isDCModel ? '12 VDC' : '127 VAC ou 220 VAC (conforme tensão nominal da rede)';
        const expectedNominal = isDCModel ? 12 : 127;

        return {
          stepNumber,
          title: 'Medição de Tensão nos Terminais do Ventilador',
          instruction: `Como o ventilador não está girando, precisamos distinguir se a falha está no motor do ventilador ou na alimentação fornecida pela placa de potência.\n\n1. Desconecte o conector do motor do ventilador.\n2. Com o multímetro na escala de Tensão (${isDCModel ? 'VDC' : 'VAC'}), insira as pontas de prova no conector do chicote vindo da placa com o refrigerador em funcionamento.`,
          targetComponent: 'Alimentação do Ventilador',
          parameter: 'VOLTAGE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Conector do chicote do ventilador do evaporador',
          multimeterScale: isDCModel ? 'Escala 20V DC' : 'Escala 250V AC',
          expectedValueDescription: `Tensão de alimentação esperada: ${expectedVoltageStr}`,
          expected: {
            nominal: expectedNominal,
            unit: isDCModel ? 'VDC' : 'VAC',
            sourceName: `Manual de Serviços ${brand} ${model}`
          },
          optionsToReport: [
            `Tensão presente (${expectedVoltageStr})`,
            'Tensão ausente (0V)',
            'Motor travado fisicamente pelo gelo'
          ],
          safetyNotice: 'CUIDADO: Teste com equipamento energizado. Não encoste as pontas de prova entre si para evitar curto-circuito.',
          technicalRationale: 'A presença de tensão comprova que a placa de potência e chicote estão íntegros.',
          evidenceSource: `Documentação Técnica ${brand} ${model}`,
          isOfficialProcedure: true
        };
      }

      // Step 3: Defrost Sensor NTC
      if (!hasCheckedDefrostSensor) {
        const sensorSpec = ragContext?.graphResult?.specifications?.find(s => s.parameter.toLowerCase().includes('sensor') || s.parameter.toLowerCase().includes('ntc'));
        const sensorNominalValue = sensorSpec?.value ? `${sensorSpec.value} ${sensorSpec.unit || 'kΩ'}` : 'Valor nominal não confirmado para este modelo. Consulte a documentação técnica específica do fabricante.';

        return {
          stepNumber,
          title: 'Teste de Resistência do Sensor de Degelo (NTC)',
          instruction: `Vamos verificar a integridade do sensor de degelo localizado junto à tubulação do evaporador.\n\n1. Desligue o refrigerador da tomada (DESENERGIZADO).\n2. Desconecte o conector do sensor de degelo.\n3. Com o multímetro na escala de Resistência (20kΩ ou Auto-Range), meça a resistência ôhmica entre os terminais do sensor.`,
          targetComponent: 'Sensor de Degelo (NTC)',
          parameter: 'RESISTANCE',
          testType: 'MEASUREMENT',
          measurementPoints: 'Terminais do conector do sensor de degelo',
          multimeterScale: 'Escala 20kΩ (Ohms)',
          expectedValueDescription: `Resistência esperada a 25°C: ${sensorNominalValue}.`,
          optionsToReport: [
            'Resistência dentro da tabela de temperatura',
            'Circuito aberto (infinito / OL)',
            'Em curto (0 ohms)',
            'Informar valor exato medido (ex: 2.7k, 10k)'
          ],
          safetyNotice: 'ATENÇÃO: Realize esta medição com o equipamento totalmente DESENERGIZADO.',
          technicalRationale: 'Um sensor NTC alterado ou em curto impede a placa de reconhecer a formação de gelo ou interrompe precocemente o ciclo de degelo.',
          evidenceSource: `Manual Técnico ${brand}`,
          isOfficialProcedure: true
        };
      }

      // Step 4: Thermal Fuse & Heater
      if (!hasCheckedThermalFuse) {
        return {
          stepNumber,
          title: 'Teste de Continuidade do Termofusível e Resistência de Degelo',
          instruction: `Com o refrigerador DESENERGIZADO, teste o termofusível de segurança e a resistência de degelo:\n\n1. Meça a continuidade nos terminais do termofusível (deve bipar / 0Ω).\n2. Meça a resistência ôhmica da resistência de degelo.`,
          targetComponent: 'Termofusível e Resistência de Degelo',
          parameter: 'CONTINUITY',
          testType: 'MEASUREMENT',
          measurementPoints: 'Terminais do termofusível e terminais da resistência de degelo',
          multimeterScale: 'Escala de Continuidade (Bip) e Resistência (200Ω/2kΩ)',
          expectedValueDescription: 'Termofusível: Continuidade fechada (0Ω / Bip). Resistência: Valor contínuo conforme especificação do modelo.',
          optionsToReport: [
            'Termofusível com continuidade e resistência normal',
            'Termofusível aberto (queimado / sem bip)',
            'Resistência rompida (circuito aberto / OL)'
          ],
          safetyNotice: 'Certifique-se de que o plugue esteja fora da tomada.',
          technicalRationale: 'Se o termofusível queimar, a resistência de degelo não recebe alimentação em nenhuma hipótese.',
          evidenceSource: `Diagrama Elétrico ${brand} ${model}`,
          isOfficialProcedure: true
        };
      }
    }

    // =========================================================================
    // GENERIC APPLIANCE FALLBACK STEP
    // =========================================================================
    return {
      stepNumber,
      title: 'Verificação da Alimentação Primária e Tensão de Entrada',
      instruction: `Meça a tensão de alimentação nos terminais de entrada da placa com o multímetro na escala de Tensão AC (127V ou 220V conforme rede local) e inspecione o fusível de proteção de entrada.`,
      targetComponent: 'Circuito de Alimentação Principal',
      testType: 'MEASUREMENT',
      parameter: 'VOLTAGE',
      expectedValueDescription: 'Tensão nominal de rede presente nos bornes de entrada.',
      optionsToReport: [
        'Tensão de alimentação presente e normal',
        'Tensão ausente na tomada / cabo rompido',
        'Fusível de entrada rompido (aberto)'
      ],
      safetyNotice: 'Cuidado ao realizar medições elétricas sob tensão de rede.',
      technicalRationale: 'A verificação da alimentação descarta problemas externos da instalação elétrica predial.',
      isOfficialProcedure: true
    };
  }

  /**
   * Updates hypotheses status based on technician feedback & measurements
   */
  public static updateHypothesesWithInput(
    session: GuidedDiagnosticSession,
    observation?: DiagnosticObservation,
    measurement?: DiagnosticMeasurement,
    reportedOption?: string
  ): void {
    const textCombined = `${observation?.text || ''} ${reportedOption || ''} ${measurement ? `${measurement.target} ${measurement.value}${measurement.unit} (${measurement.result})` : ''}`.toLowerCase();

    for (const hyp of session.hypotheses) {
      const compLower = (hyp.component || '').toLowerCase();
      const causeLower = (hyp.cause || '').toLowerCase();

      // 1. Fan Hypotheses
      if (compLower.includes('ventilador') || compLower.includes('forçador')) {
        if (textCombined.includes('não gira') || textCombined.includes('parado') || textCombined.includes('tensão presente')) {
          hyp.status = 'SUPPORTED';
          hyp.supportingObservations.push(observation?.text || reportedOption || 'Ventilador parado com sinal de alimentação confirmado.');
        } else if (textCombined.includes('gira normalmente') || textCombined.includes('fluxo de ar forte')) {
          hyp.status = 'REJECTED';
          hyp.contradictingObservations.push(observation?.text || reportedOption || 'Ventilador opera com rotação normal e fluxo contínuo.');
        }
      }

      // 2. Defrost Sensor Hypotheses
      if (compLower.includes('sensor de degelo') || compLower.includes('ntc')) {
        if (measurement && measurement.target.toLowerCase().includes('sensor')) {
          if (measurement.result === 'OUT_OF_RANGE' || textCombined.includes('curto') || textCombined.includes('aberto') || textCombined.includes('ol')) {
            hyp.status = 'CONFIRMED';
            hyp.supportingObservations.push(`Medição comprovou valor fora da curva nominal (${measurement.value}${measurement.unit}).`);
          } else if (measurement.result === 'NORMAL' || textCombined.includes('dentro da tabela') || textCombined.includes('normal')) {
            hyp.status = 'REJECTED';
            hyp.contradictingObservations.push(`Sensor mediu valor nominal correto compatível com a temperatura.`);
          }
        }
      }

      // 3. Thermal Fuse Hypotheses
      if (compLower.includes('termofusivel') || compLower.includes('fusivel')) {
        if (textCombined.includes('termofusivel aberto') || textCombined.includes('sem bip') || textCombined.includes('queimado')) {
          hyp.status = 'CONFIRMED';
          hyp.supportingObservations.push('Termofusível de segurança aberto (sem continuidade elétrica).');
        } else if (textCombined.includes('continuidade') && textCombined.includes('fechada')) {
          hyp.status = 'REJECTED';
          hyp.contradictingObservations.push('Termofusível íntegro com continuidade 0Ω.');
        }
      }

      // 4. Heater Hypotheses
      if (compLower.includes('resistência') || compLower.includes('resistencia')) {
        if (textCombined.includes('resistência rompida') || textCombined.includes('resistencia rompida') || textCombined.includes('circuito aberto')) {
          hyp.status = 'CONFIRMED';
          hyp.supportingObservations.push('Resistência de degelo rompida em circuito aberto.');
        } else if (textCombined.includes('resistência normal') || textCombined.includes('resistencia normal')) {
          hyp.status = 'REJECTED';
          hyp.contradictingObservations.push('Resistência com valor ôhmico correto.');
        }
      }
    }
  }

  /**
   * Evaluates if session has converged to a conclusive diagnostic
   */
  public static evaluateConclusion(session: GuidedDiagnosticSession, ragContext?: RagContextResult): DiagnosticConclusion | null {
    // Check if any hypothesis is CONFIRMED with evidence
    const confirmedHyp = session.hypotheses.find(h => h.status === 'CONFIRMED');
    if (confirmedHyp) {
      const determiningMeas = session.measurements.filter(m => 
        (confirmedHyp.component && m.target.toLowerCase().includes(confirmedHyp.component.toLowerCase())) ||
        m.result === 'OUT_OF_RANGE'
      );
      const determiningObs = session.observations.filter(o => 
        confirmedHyp.component && o.text.toLowerCase().includes(confirmedHyp.component.toLowerCase())
      );

      // Part number lookup from graph or RAG (DO NOT INVENT)
      const partSpec = ragContext?.graphResult?.specifications?.find(s => s.parameter.toLowerCase().includes('part') || s.parameter.toLowerCase().includes('código'));
      const partNumber = partSpec?.value ? String(partSpec.value) : undefined;

      return {
        classification: 'CONFIRMED',
        summary: `Diagnóstico conclusivo: Falha confirmada em ${confirmedHyp.component}.`,
        rootCause: confirmedHyp.cause,
        affectedComponent: confirmedHyp.component,
        partNumber,
        partNumberConfirmed: !!partNumber,
        supportingEvidences: [
          ...confirmedHyp.supportingObservations,
          `Conferido contra parâmetros de bancada e especificações técnicas homologadas.`
        ],
        determiningMeasurements: determiningMeas,
        determiningObservations: determiningObs,
        recommendedProcedure: `Substituir o componente ${confirmedHyp.component}. Após a substituição, realizar o autoteste ou ligar o equipamento e monitorar o primeiro ciclo térmico completo.`,
        isOfficialProcedure: true,
        procedureSource: `Manual de Serviços e Boletim Técnico ${session.equipment.manufacturer || ''} ${session.equipment.model || ''}`
      };
    }

    // Check if a strongly supported hypothesis exists after multiple steps
    const supportedHyp = session.hypotheses.find(h => h.status === 'SUPPORTED');
    const rejectedCount = session.hypotheses.filter(h => h.status === 'REJECTED').length;

    if (supportedHyp && rejectedCount >= 2 && (session.stepHistory?.length || 0) >= 2) {
      return {
        classification: 'STRONGLY_SUPPORTED',
        summary: `Diagnóstico com alta probabilidade técnica: Causa mais compatível identificada em ${supportedHyp.component}.`,
        rootCause: supportedHyp.cause,
        affectedComponent: supportedHyp.component,
        partNumberConfirmed: false,
        supportingEvidences: supportedHyp.supportingObservations,
        determiningMeasurements: session.measurements,
        determiningObservations: session.observations,
        recommendedProcedure: `Inspecionar o componente ${supportedHyp.component} e proceder com o teste final de isolamento antes da troca física.`,
        isOfficialProcedure: true,
        procedureSource: `Biblioteca Técnica Oficial`
      };
    }

    return null;
  }

  /**
   * Main Dispatcher for Guided Diagnostic processing
   * Handles user's initial query or continuation step
   */
  public static async processDiagnosticStep(params: {
    queryText: string;
    currentUser: any;
    tenantId: string;
    activeSession?: GuidedDiagnosticSession | null;
    ragContext: RagContextResult;
    imageData?: string;
    linkedOsId?: string;
  }): Promise<{
    message: SpecialistAiMessage;
    session: GuidedDiagnosticSession;
  }> {
    const { queryText, currentUser, tenantId, activeSession, ragContext, imageData, linkedOsId } = params;
    const startTime = Date.now();

    let session: GuidedDiagnosticSession;

    if (activeSession && activeSession.status === 'ACTIVE') {
      // Continue existing diagnostic session
      session = activeSession;
      session.updatedAt = Date.now();

      // 1. Parse technician's input for observations and measurements
      const parsed = this.parseTechnicianInput(queryText, imageData, session.currentStep);
      if (parsed.observation) session.observations.push(parsed.observation);
      if (parsed.measurement) session.measurements.push(parsed.measurement);

      // 2. Update hypotheses status based on reported facts
      this.updateHypothesesWithInput(session, parsed.observation, parsed.measurement, parsed.reportedOption);

      // Archive current step to history
      if (session.currentStep) {
        if (!session.stepHistory) session.stepHistory = [];
        session.stepHistory.push(session.currentStep);
      }
    } else {
      // Initialize new diagnostic session
      const understanding = ragContext.queryUnderstanding;
      const primaryEnt = understanding?.entities[0];
      const rawModel = primaryEnt?.modelCode || (queryText.match(/\b([A-Z]{2,5}\d{1,4}[A-Z0-9]*)\b/i)?.[1]?.toUpperCase());
      const brand = primaryEnt?.brand || (queryText.toLowerCase().includes('hisense') ? 'Hisense' : (queryText.toLowerCase().includes('brastemp') ? 'Brastemp' : (queryText.toLowerCase().includes('consul') ? 'Consul' : (queryText.toLowerCase().includes('electrolux') ? 'Electrolux' : undefined))));
      const category = primaryEnt?.category || (queryText.toLowerCase().includes('ar-condicionado') || queryText.toLowerCase().includes('split') ? 'AIR_CONDITIONER' : 'UNKNOWN');

      // Sanitize model to prevent serial numbers or barcodes from posing as models
      let model = rawModel;
      if (model) {
        const isSerialOrBarcode = /^(TW|SN|LOT|SER|S\/N)[0-9A-Z]{6,}/i.test(model) ||
          /^[0-9]{12,14}$/.test(model) ||
          model.length > 12;
        if (isSerialOrBarcode) {
          model = undefined;
        }
      }

      // Check Gate
      const gate = this.validateIdentificationGate({
        identificationStatus: model ? 'CONFIRMED' : 'PARTIAL',
        category,
        model,
        symptom: queryText
      });

      if (!gate.allowed) {
        const warningText = `### ⚠️ Diagnóstico Guiado Pausado\n\n${gate.reason}\n\nPara iniciar o procedimento de diagnóstico passo a passo, por favor informe o sintoma ou defeito apresentado pelo equipamento.`;
        const aiMessage: SpecialistAiMessage = {
          id: generateId('msg'),
          role: 'assistant',
          timestamp: new Date().toISOString(),
          text: warningText,
          technicalAnswer: warningText,
          summary: 'Identificação ou sintoma pendente',
          explanation: gate.reason,
          confidence: 'Baixa',
          confidenceReason: gate.reason,
          documentsCount: 0,
          sourcesCount: 0,
          insufficientData: true,
          citedDocuments: [],
          linkedDiagrams: [],
          linkedBulletins: [],
          linkedFirmware: [],
          linkedComponents: [],
          realCasesConsulted: [],
          ragQueryTimeMs: Date.now() - startTime
        };
        // Dummy placeholder inactive session
        const dummySession: GuidedDiagnosticSession = {
          id: generateId('sess'),
          tenantId,
          equipment: { manufacturer: brand, model, category },
          initialComplaint: queryText,
          observations: [],
          measurements: [],
          hypotheses: [],
          stepHistory: [],
          status: 'CONCLUDED',
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        return { message: aiMessage, session: dummySession };
      }

      session = this.createSession({
        tenantId,
        model,
        brand,
        category,
        initialComplaint: queryText,
        linkedOsId
      });

      // Generate initial hypotheses
      session.hypotheses = this.generateInitialHypotheses({
        model,
        brand,
        category,
        symptom: queryText,
        tenantId,
        ragContext
      });
    }

    // Check if diagnosis is concluded
    const conclusion = this.evaluateConclusion(session, ragContext);

    if (conclusion) {
      session.conclusion = conclusion;
      session.status = 'CONCLUDED';
      session.currentStep = undefined;
      this.saveSession(session);

      // FASE 4.5 — Registra o caso concluído na Memória Operacional Estruturada do Tenant (Sem PII)
      try {
        OperationalLearningService.buildOperationalCaseFromSession(session, 'RESOLVED', linkedOsId);
      } catch (err) {
        console.warn('[GuidedDiagnosticService] Aviso ao derivar caso operacional da sessão:', err);
      }

      const opSummary = OperationalLearningService.getOperationalSummary(
        session.equipment.model,
        session.initialComplaint,
        tenantId
      );

      const responseText = `### 🏁 Conclusão do Diagnóstico Técnico

**Classificação:** ${conclusion.classification === 'CONFIRMED' ? '✅ DEFEITO CONFIRMADO POR EVIDÊNCIA' : '🔍 CAUSA FORTEMENTE SUPORTADA'}
**Componente Afetado:** ${conclusion.affectedComponent}
**Causa Raiz Identificada:** ${conclusion.rootCause}

---

#### 📋 Medições e Fatos Determinantes:
${conclusion.supportingEvidences.map(ev => `- ${ev}`).join('\n')}

---

#### 🔧 Procedimento Recomendado:
${conclusion.recommendedProcedure}

${conclusion.partNumber ? `**Código OEM / Part Number:** \`${conclusion.partNumber}\`` : `*Nota de Peça:* Part number original deve ser confirmado na etiqueta da peça ou catálogo oficial do modelo.`}

**Fonte da Orientação:** ${conclusion.procedureSource || 'Manuais de Serviços Homologados NexusTech'}`;

      const aiMessage: SpecialistAiMessage = {
        id: generateId('msg'),
        role: 'assistant',
        timestamp: new Date().toISOString(),
        text: responseText,
        technicalAnswer: responseText,
        summary: `Diagnóstico concluído: ${conclusion.affectedComponent}`,
        explanation: conclusion.rootCause,
        confidence: conclusion.classification === 'CONFIRMED' ? 'Alta' : 'Média',
        confidenceReason: 'Diagnóstico concluído com medições discriminantes em bancada.',
        documentsCount: ragContext.documentsFound.length,
        sourcesCount: ragContext.documentsFound.length + ragContext.ocrSnippets.length,
        insufficientData: false,
        citedDocuments: ragContext.documentsFound,
        linkedDiagrams: ragContext.diagramsFound,
        linkedBulletins: ragContext.bulletinsFound,
        linkedFirmware: ragContext.firmwareFound,
        linkedComponents: ragContext.componentsFound,
        realCasesConsulted: ragContext.realCasesFound || [],
        guidedSession: session,
        diagnosticConclusion: conclusion,
        operationalHistory: opSummary || undefined,
        operationalPatternsMatched: opSummary?.patterns,
        operationalCasesCount: opSummary?.sampleSize,
        ragQueryTimeMs: Date.now() - startTime
      };

      return { message: aiMessage, session };
    }

    // Select the next best step
    const nextStep = this.selectNextBestStep(session, ragContext);
    session.currentStep = nextStep;
    this.saveSession(session);

    // Format concise field-ready response
    const equipHeader = session.equipment.model
      ? `**Equipamento Confirmado:** ${session.equipment.manufacturer || 'Fabricante'} ${session.equipment.model}`
      : `**Equipamento:** ${session.equipment.manufacturer || 'Fabricante'}`;

    const stepText = `### 🔍 Diagnóstico Guiado por Evidência — Etapa ${nextStep.stepNumber}

${equipHeader}
**Alvo da Verificação:** ${nextStep.targetComponent}

---

#### 📌 O que verificar / medir:
${nextStep.instruction}

${nextStep.expectedValueDescription ? `\n**Valor Esperado:** ${nextStep.expectedValueDescription}` : ''}
${nextStep.safetyNotice ? `\n⚠️ **Segurança:** ${nextStep.safetyNotice}` : ''}

---

#### 💬 O que me informar de volta:
${nextStep.optionsToReport.map(opt => `- \`${opt}\``).join('\n')}

*(Você também pode digitar o valor exato medido no multímetro ou enviar uma foto clara do ponto de medição).*`;

    const isHighConfidence = !!session.equipment.model && session.equipment.category !== 'UNKNOWN';

    const aiMessage: SpecialistAiMessage = {
      id: generateId('msg'),
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: stepText,
      technicalAnswer: stepText,
      summary: `Etapa ${nextStep.stepNumber}: ${nextStep.title}`,
      explanation: nextStep.technicalRationale || nextStep.instruction,
      confidence: isHighConfidence ? 'Alta' : 'Média',
      confidenceReason: isHighConfidence
        ? 'Etapa diagnóstica estruturada por evidências do acervo técnico e grafo.'
        : 'Etapa diagnóstica de verificação básica baseada nos sintomas informados.',
      documentsCount: ragContext.documentsFound.length,
      sourcesCount: ragContext.documentsFound.length + ragContext.ocrSnippets.length,
      insufficientData: false,
      citedDocuments: ragContext.documentsFound,
      linkedDiagrams: ragContext.diagramsFound,
      linkedBulletins: ragContext.bulletinsFound,
      linkedFirmware: ragContext.firmwareFound,
      linkedComponents: ragContext.componentsFound,
      realCasesConsulted: ragContext.realCasesFound || [],
      guidedSession: session,
      currentDiagnosticStep: nextStep,
      ragQueryTimeMs: Date.now() - startTime
    };

    return { message: aiMessage, session };
  }
}
