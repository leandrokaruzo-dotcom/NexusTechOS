import {
  VisualObjectType,
  EquipmentCategoryType,
  SpecialistConfidenceLevel,
  VisualObjectItem,
  VisibleMarkingItem,
  VisualIdentificationStatus,
  TechnicalClaimItem,
  DiagnosisResult,
  PrimaryEntityData,
  TechnicalEntityCandidate,
  EntityKind,
  CanonicalEntitySubtype,
  ComponentSubtype,
  EquipmentSubtype,
  TechnicalMarkingClassification
} from '../types/nexusAiSpecialist';
import { PcbDeterministicOcrEngine } from './PcbDeterministicOcrEngine';
import { ExternalConsensusIdentifierService, ExternalConsensusResult } from './ExternalConsensusIdentifierService';

export interface EvidencePipelineInput {
  rawImageBase64?: string;
  modelCodeQuery?: string;
  aiDetectedObjects?: string[];
  aiVisibleCodes?: string[];
  aiCategory?: string;
  aiBrand?: string | null;
  aiModel?: string | null;
  aiDescription?: string;
  aiSummary?: string;
  aiGeneralInfo?: Record<string, any>;
  aiComponents?: any[];
  aiBoards?: any[];
  aiErrorCodes?: any[];
  aiFrequentFaults?: any[];
  aiCommonFaults?: any[];
  aiProcedures?: any[];
  aiSources?: any[];
  isImageUpload: boolean;
}

interface EntityPatternDefinition {
  kind: EntityKind;
  subtype: CanonicalEntitySubtype;
  defaultTitle: string;
  badgeLabel: string;
  defaultApplication: string;
  // Sinais visuais e palavras-chave de geometria física
  visualLabels: string[];
  visualKeywords: string[];
  // Grandezas físicas e marcações características
  characteristicMarkings: TechnicalMarkingClassification[];
  codeRegexPatterns?: RegExp[];
  // Fabricantes de domínio (apenas como evidência de bônus, nunca exclusivo)
  domainManufacturers?: string[];
  // Incompatibilidades / Categorias conflitantes
  incompatibleVisualLabels: string[];
  incompatibleKeywords?: string[];
}

export class EvidenceBasedIdentificationEngine {
  /**
   * CANONICAL ENTITY PATTERNS & EVIDENCE WEIGHTS REGISTRY
   */
  private static readonly ENTITY_DEFINITIONS: EntityPatternDefinition[] = [
    // 1. COMPRESSOR
    {
      kind: 'COMPONENT',
      subtype: 'COMPRESSOR',
      defaultTitle: 'Compressor Identificado',
      badgeLabel: 'Compressor Hermético',
      defaultApplication: 'Refrigeração Doméstica e Comercial (Refrigeradores e Freezers)',
      visualLabels: ['COMPRESSOR'],
      visualKeywords: ['compressor', 'motocompressor', 'bojo', 'carcaça hermética', 'sucção', 'descarga', 'tubo de processo', 'refrigerant compressor'],
      characteristicMarkings: ['VOLTAGE_MARKING', 'VOLTAGE', 'FREQUENCY', 'REFRIGERANT', 'POWER', 'CURRENT', 'PRESSURE'],
      codeRegexPatterns: [
        /^(EGAS|EM2U|EMYE|EMYS|EMIS|FFI|FFU|NB|TP|THB|TSA|AE|AK|AJ|FH|QD|GL|TPA|TW|EMT|VEM|FGS|FMX)[-_ ]+[0-9]+/i,
        /^[A-Z]{3,4}\s+[0-9]{2,4}[A-Z0-9-]*/i
      ],
      domainManufacturers: ['EMBRACO', 'TECUMSEH', 'COPELAND', 'SECOP', 'JIAXIPERA', 'GMCC', 'DANFOSS', 'BITZER', 'BRISTOL', 'KULTHORN', 'WANBAO', 'SANYO', 'MATSUSHITA', 'HITACHI', 'LG', 'SAMSUNG'],
      incompatibleVisualLabels: ['PCB_CONTROL_BOARD', 'DRUM', 'AGITATOR', 'WASHING_MACHINE_INTERIOR', 'AIR_CONDITIONER_UNIT']
    },
    // 2. PCB CONTROL BOARD
    {
      kind: 'COMPONENT',
      subtype: 'PCB_CONTROL_BOARD',
      defaultTitle: 'Placa Eletrônica Identificada',
      badgeLabel: 'Módulo Eletrônico / PCB',
      defaultApplication: 'Controle Eletrônico e Potência de Eletrodomésticos',
      visualLabels: ['PCB_CONTROL_BOARD', 'DISPLAY_BOARD', 'INTERFACE_BOARD'],
      visualKeywords: ['placa', 'pcb', 'circuito impresso', 'módulo eletrônico', 'modulo eletronico', 'placa de potência', 'placa de controle', 'placa interface', 'inverter board', 'trilhas', 'relé'],
      characteristicMarkings: ['PCB_CODE', 'PART_NUMBER', 'OEM_CODE', 'REVISION', 'COMPONENT_MARKING', 'VOLTAGE_MARKING'],
      codeRegexPatterns: [
        /^[0-9]{4,6}[-_][0-9]{2,4}$/i,
        /^[WA][0-9]{7,9}$/i,
        /^(EBR|EAX)[0-9]{6,10}$/i,
        /^(DC|DA)[0-9]{2}[-_][0-9A-Z]{5,7}$/i,
        /^MHC[0-9]+-V[0-9]+/i
      ],
      domainManufacturers: ['WHIRLPOOL', 'DIEHL', 'BITRON', 'INVENYS', 'EMERSON', 'SAMSUNG', 'LG', 'ELECTROLUX', 'MIDEA', 'HISENSE', 'PANASONIC', 'CP PLACAS'],
      incompatibleVisualLabels: ['COMPRESSOR', 'DRUM', 'AGITATOR', 'EVAPORATOR', 'CONDENSER']
    },
    // 3. MOTOR / FAN MOTOR
    {
      kind: 'COMPONENT',
      subtype: 'MOTOR',
      defaultTitle: 'Motor Elétrico Identificado',
      badgeLabel: 'Motor Elétrico / Indução / BLDC',
      defaultApplication: 'Acionamento Mecânico e Tração',
      visualLabels: ['MOTOR', 'FAN'],
      visualKeywords: ['motor', 'estator', 'rotor', 'eixo do motor', 'polia do motor', 'micromotor', 'motor bldc', 'motor de indução', 'motor ventilador'],
      characteristicMarkings: ['POWER', 'CURRENT', 'VOLTAGE_MARKING', 'VOLTAGE', 'FREQUENCY', 'CAPACITANCE'],
      codeRegexPatterns: [
        /^[0-9]+\s*RPM/i,
        /^[0-9]+\s*W\b/i,
        /^(WEG|EBERLE|EMERSON|NIDEC|WELLING|SPG)[-_ ]?[A-Z0-9]+/i
      ],
      domainManufacturers: ['WEG', 'EBERLE', 'WELLING', 'SPG', 'NIDEC', 'EMERSON', 'LG', 'SAMSUNG', 'PANASONIC'],
      incompatibleVisualLabels: ['COMPRESSOR', 'PCB_CONTROL_BOARD', 'EVAPORATOR', 'CONDENSER']
    },
    // 4. PUMP / DRAIN PUMP
    {
      kind: 'COMPONENT',
      subtype: 'PUMP',
      defaultTitle: 'Bomba de Drenagem Identificada',
      badgeLabel: 'Eletrobomba / Drenagem',
      defaultApplication: 'Drenagem de Água e Recirculação Hidráulica',
      visualLabels: ['PUMP'],
      visualKeywords: ['eletrobomba', 'bomba de drenagem', 'bomba dreno', 'water pump', 'drain pump', 'corpo da bomba', 'bocal da bomba'],
      characteristicMarkings: ['VOLTAGE_MARKING', 'VOLTAGE', 'FREQUENCY', 'POWER', 'CURRENT', 'PART_NUMBER'],
      codeRegexPatterns: [
        /^(ASKOL|HANNING|PLASET|GRE|SYNC|DRAIN)[-_ ]?[0-9A-Z]+/i,
        /^[0-9]{2,3}\s*W\b/i
      ],
      domainManufacturers: ['ASKOL', 'HANNING', 'PLASET', 'GRE', 'EMERSON', 'WHIRLPOOL', 'ELECTROLUX'],
      incompatibleVisualLabels: ['COMPRESSOR', 'PCB_CONTROL_BOARD', 'DRUM', 'EVAPORATOR']
    },
    // 5. SENSOR
    {
      kind: 'COMPONENT',
      subtype: 'SENSOR',
      defaultTitle: 'Sensor de Temperatura Identificado',
      badgeLabel: 'Sensor Térmico / NTC',
      defaultApplication: 'Sensoriamento e Monitoramento Térmico / Degelo',
      visualLabels: ['SENSOR'],
      visualKeywords: ['sensor', 'termistor', 'sensor ntc', 'sensor ptc', 'sensor de temperatura', 'sensor de degelo', 'bulbo sensor', 'sensor hall', 'sonda'],
      characteristicMarkings: ['RESISTANCE', 'TEMPERATURE', 'PART_NUMBER'],
      codeRegexPatterns: [
        /^\d+(\.\d+)?\s*(KΩ|KOHM|K)\b/i,
        /^NTC[-_ ]?[0-9A-Z]+/i
      ],
      domainManufacturers: ['SENSATA', 'EPCOS', 'TDK', 'DANFOSS', 'HONEYWELL', 'EMBRACO'],
      incompatibleVisualLabels: ['COMPRESSOR', 'DRUM', 'AGITATOR', 'CONDENSER', 'MOTOR']
    },
    // 6. CAPACITOR
    {
      kind: 'COMPONENT',
      subtype: 'CAPACITOR',
      defaultTitle: 'Capacitor Identificado',
      badgeLabel: 'Capacitor de Partida / Permanente',
      defaultApplication: 'Auxílio de Partida e Correção do Fator de Potência',
      visualLabels: [],
      visualKeywords: ['capacitor', 'capacitância', 'capacitor de partida', 'capacitor permanente', 'eletrolítico', 'polipropileno'],
      characteristicMarkings: ['CAPACITANCE', 'VOLTAGE_MARKING', 'VOLTAGE', 'FREQUENCY', 'TEMPERATURE'],
      codeRegexPatterns: [
        /^\d+(\.\d+)?\s*(UF|µF|MFD)/i,
        /^\d+\+\d+\s*(UF|µF)/i,
        /^CBB[0-9]+/i
      ],
      domainManufacturers: ['EPCOS', 'TDK', 'DUCATI', 'WEG', 'ICAF', 'JIANGHAI', 'NICHICON'],
      incompatibleVisualLabels: ['COMPRESSOR', 'PCB_CONTROL_BOARD', 'DRUM', 'AGITATOR', 'EVAPORATOR']
    },
    // 7. VALVE / SOLENOID VALVE / WATER VALVE
    {
      kind: 'COMPONENT',
      subtype: 'VALVE',
      defaultTitle: 'Válvula Solenoide Identificada',
      badgeLabel: 'Válvula Solenoide / Entrada de Água',
      defaultApplication: 'Controle de Admissão de Água / Fluxo Frigorífico',
      visualLabels: [],
      visualKeywords: ['válvula', 'valvula', 'válvula de entrada', 'solenoide', 'eletroválvula', 'válvula inversora', 'valvula expansao', 'solenoid valve'],
      characteristicMarkings: ['VOLTAGE_MARKING', 'VOLTAGE', 'FREQUENCY', 'PRESSURE', 'PART_NUMBER'],
      codeRegexPatterns: [
        /^(BITRON|ELBI|CEME|SANHUA|DANFOSS|PARKER)[-_ ]?[0-9A-Z]+/i
      ],
      domainManufacturers: ['BITRON', 'ELBI', 'CEME', 'SANHUA', 'DANFOSS', 'PARKER', 'EMERSON'],
      incompatibleVisualLabels: ['COMPRESSOR', 'DRUM', 'AGITATOR', 'EVAPORATOR']
    },
    // 8. HEATER / DEFROST HEATER
    {
      kind: 'COMPONENT',
      subtype: 'HEATER',
      defaultTitle: 'Resistência de Degelo Identificada',
      badgeLabel: 'Resistência Elétrica / Aquecedor',
      defaultApplication: 'Sistema de Degelo e Aquecimento',
      visualLabels: [],
      visualKeywords: ['resistência', 'resistencia', 'resistência de degelo', 'resistencia degelo', 'aquecedor', 'defrost heater', 'tubo de vidro aquecedor', 'calefator'],
      characteristicMarkings: ['POWER', 'VOLTAGE_MARKING', 'VOLTAGE', 'RESISTANCE', 'PART_NUMBER'],
      codeRegexPatterns: [
        /^[0-9]{2,4}\s*W\b/i,
        /^[0-9]{2,4}\s*Ω\b/i
      ],
      domainManufacturers: ['THERMOWATT', 'RESISTENCIAS ILPE', 'HEATCRAFT', 'WHIRLPOOL', 'ELECTROLUX'],
      incompatibleVisualLabels: ['DRUM', 'AGITATOR', 'PUMP']
    },
    // 9. EVAPORATOR / REFRIGERATION ASSEMBLY
    {
      kind: 'COMPONENT',
      subtype: 'EVAPORATOR',
      defaultTitle: 'Conjunto de Refrigeração Identificado',
      badgeLabel: 'Componente visual confirmado',
      defaultApplication: 'Troca Térmica Frigorífica e Degelo (Conjunto Evaporador)',
      visualLabels: ['EVAPORATOR', 'EVAPORATOR_FAN', 'REFRIGERATION_TUBING', 'COIL', 'FAN'],
      visualKeywords: ['evaporador', 'evaporator', 'serpentina', 'aletas', 'aleta', 'tubo aletado', 'bloco evaporador', 'ventilador evaporador', 'ventilador de refrigeração', 'tubulação de refrigeração', 'tubulacao', 'tubulação frigorífica', 'conjunto de refrigeração', 'frost free'],
      characteristicMarkings: ['REFRIGERANT', 'PRESSURE', 'PART_NUMBER'],
      codeRegexPatterns: [],
      domainManufacturers: ['HEATCRAFT', 'FRIGORÍFICO', 'WHIRLPOOL', 'ELECTROLUX', 'MIDEA', 'HISENSE', 'EMBRACO'],
      incompatibleVisualLabels: ['DRUM', 'AGITATOR', 'WASHING_MACHINE_INTERIOR']
    },
    // 10. CONDENSER
    {
      kind: 'COMPONENT',
      subtype: 'CONDENSER',
      defaultTitle: 'Condensador Identificado',
      badgeLabel: 'Condensador Frigorífico',
      defaultApplication: 'Troca Térmica Frigorífica (Condensação e Rejeição Térmica)',
      visualLabels: ['CONDENSER'],
      visualKeywords: ['condensador', 'condenser', 'grade condensadora', 'serpentina condensadora', 'microcanal'],
      characteristicMarkings: ['REFRIGERANT', 'PRESSURE', 'PART_NUMBER'],
      codeRegexPatterns: [],
      domainManufacturers: ['HEATCRAFT', 'DANFOSS', 'SANHUA', 'MIDEA'],
      incompatibleVisualLabels: ['DRUM', 'AGITATOR', 'WASHING_MACHINE_INTERIOR']
    },
    // 11. WIRING HARNESS
    {
      kind: 'COMPONENT',
      subtype: 'HARNESS',
      defaultTitle: 'Chicote Elétrico Identificado',
      badgeLabel: 'Chicote / Fiação',
      defaultApplication: 'Condução Elétrica e Sinal de Controle',
      visualLabels: ['WIRING_HARNESS', 'HARNESS', 'CABLE_ASSEMBLY'],
      visualKeywords: ['chicote', 'fiação', 'cabo elétrico', 'chicote elétrico', 'fios', 'wiring harness', 'conector'],
      characteristicMarkings: ['PART_NUMBER', 'VOLTAGE_MARKING'],
      codeRegexPatterns: [],
      domainManufacturers: [],
      incompatibleVisualLabels: ['COMPRESSOR', 'EVAPORATOR']
    },
    // 12. LABEL (Technical Nameplate / Barcode)
    {
      kind: 'LABEL',
      subtype: 'LABEL',
      defaultTitle: 'Etiqueta Técnica Identificada',
      badgeLabel: 'Etiqueta Técnica de Identificação',
      defaultApplication: 'Identificação Documental do Equipamento / Módulo',
      visualLabels: ['LABEL', 'TECHNICAL_LABEL', 'NAMEPLATE', 'RATING_PLATE'],
      visualKeywords: ['etiqueta', 'etiqueta gabinete', 'etiqueta identificação', 'etiqueta técnica', 'etiqueta adesiva', 'rating plate', 'nameplate', 'placa de dados', 'barcode'],
      characteristicMarkings: ['MODEL_CODE', 'PART_NUMBER', 'SERIAL_NUMBER', 'GTIN_EAN', 'VOLTAGE_MARKING', 'BRAND'],
      codeRegexPatterns: [
        /^[0-9]{12,14}$/i, // EAN-13 / GTIN
        /^[A-Z]{2,4}[0-9]{2}[A-Z0-9]*/i // Model Code
      ],
      domainManufacturers: [],
      incompatibleVisualLabels: []
    },
    // 12. EQUIPMENT: REFRIGERATOR / FREEZER
    {
      kind: 'EQUIPMENT',
      subtype: 'REFRIGERATOR',
      defaultTitle: 'Refrigerador / Geladeira',
      badgeLabel: 'Refrigeração / Frost Free',
      defaultApplication: 'Conservação e Armazenamento Refrigerado de Alimentos',
      visualLabels: ['REFRIGERATOR_INTERIOR'],
      visualKeywords: ['refrigerador', 'geladeira', 'compartimento freezer', 'gaveta legumes', 'prateleira geladeira', 'gabinete refrigerador'],
      characteristicMarkings: ['MODEL_CODE', 'VOLTAGE_MARKING', 'REFRIGERANT', 'REFRIGERANT_CHARGE'],
      codeRegexPatterns: [/^(BRM|CRM|BRE|BRY|DFN|TF|DB|IB|RT|RB|RS)[0-9]{2}[A-Z0-9]*/i],
      domainManufacturers: ['BRASTEMP', 'CONSUL', 'ELECTROLUX', 'SAMSUNG', 'LG', 'PANASONIC', 'MIDEA'],
      incompatibleVisualLabels: ['WASHING_MACHINE_INTERIOR', 'DRUM', 'AGITATOR', 'AIR_CONDITIONER_UNIT']
    },
    // 13. EQUIPMENT: WASHING MACHINE
    {
      kind: 'EQUIPMENT',
      subtype: 'WASHING_MACHINE',
      defaultTitle: 'Lavadora de Roupas',
      badgeLabel: 'Lavadora de Roupas / Lavagem Mecânica',
      defaultApplication: 'Higienização e Lavagem Mecânica de Tecidos',
      visualLabels: ['WASHING_MACHINE_INTERIOR', 'DRUM', 'AGITATOR'],
      visualKeywords: ['lavadora', 'máquina de lavar', 'maquina de lavar', 'tanque plástico', 'suspensão lavadora', 'tirante', 'painel lavadora'],
      characteristicMarkings: ['MODEL_CODE', 'VOLTAGE_MARKING', 'POWER'],
      codeRegexPatterns: [/^(BWK|BWB|BWH|BWT|CWE|CWL|CWK|LAC|LES|LUC|WW|WD)[0-9]{2}[A-Z0-9]*/i],
      domainManufacturers: ['BRASTEMP', 'CONSUL', 'ELECTROLUX', 'SAMSUNG', 'LG', 'PANASONIC', 'MIDEA', 'MUELLER', 'COLORMAQ'],
      incompatibleVisualLabels: ['REFRIGERATOR_INTERIOR', 'COMPRESSOR', 'EVAPORATOR', 'AIR_CONDITIONER_UNIT']
    },
    // 14. EQUIPMENT: AIR CONDITIONER
    {
      kind: 'EQUIPMENT',
      subtype: 'AIR_CONDITIONER',
      defaultTitle: 'Ar-Condicionado Split / Inverter',
      badgeLabel: 'Climatização Residencial / Comercial',
      defaultApplication: 'Condicionamento de Ar e Climatização Térmica',
      visualLabels: ['AIR_CONDITIONER_UNIT', 'AIR_CONDITIONER'],
      visualKeywords: ['ar condicionado', 'split', 'evaporadora split', 'condensadora split', 'turbina ar', 'aletas split', 'hi wall'],
      characteristicMarkings: ['MODEL_CODE', 'VOLTAGE_MARKING', 'POWER', 'REFRIGERANT', 'PRESSURE'],
      codeRegexPatterns: [/^(TW|AR|AS|HW|AM|AC)[0-9]{2}[A-Z0-9]*/i],
      domainManufacturers: ['HISENSE', 'MIDEA', 'CARRIER', 'SPRINGER', 'DAIKIN', 'GREE', 'LG', 'SAMSUNG', 'FUJITSU', 'TCL', 'PHILCO'],
      incompatibleVisualLabels: ['WASHING_MACHINE_INTERIOR', 'DRUM', 'AGITATOR']
    }
  ];

  /**
   * Evaluates all entity candidates using multi-signal evidence weighting.
   */
  public static scoreEntityCandidates(params: {
    visualObjectLabels: string[];
    visibleMarkings: VisibleMarkingItem[];
    textCorpus: string;
    detectedBrand: string | null;
    rawTokens: string[];
    exactMatchCatalog?: any;
  }): {
    candidates: TechnicalEntityCandidate[];
    winningCandidate: TechnicalEntityCandidate;
  } {
    const { visualObjectLabels, visibleMarkings, textCorpus, detectedBrand, rawTokens, exactMatchCatalog } = params;
    const corpusUpper = textCorpus.toUpperCase();
    const brandUpper = (detectedBrand || '').toUpperCase();

    const candidates: TechnicalEntityCandidate[] = [];

    for (const def of this.ENTITY_DEFINITIONS) {
      let score = 0;
      const evidence: string[] = [];
      const conflictingEvidence: string[] = [];

      // SINAL 1 — EVIDÊNCIA VISUAL / GEOMÉTRICA (+0.35 para objeto direto, +0.25 para geometria)
      const directVisualMatch = def.visualLabels.some(l => visualObjectLabels.includes(l));
      if (directVisualMatch) {
        score += 0.35;
        evidence.push(`Objeto visual correspondente identificado na imagem: [${def.visualLabels.filter(l => visualObjectLabels.includes(l)).join(', ')}]`);
      } else {
        const keywordMatch = def.visualKeywords.find(kw => textCorpus.includes(kw));
        if (keywordMatch) {
          score += 0.25;
          evidence.push(`Padrão geométrico/visual de ${def.subtype} detectado no contexto: "${keywordMatch}"`);
        }
      }

      // SINAL 2 — MARCAÇÕES TÉCNICAS & GRANDEZAS FÍSICAS CARACTERÍSTICAS (+0.20)
      const matchedCharMarkings = visibleMarkings.filter(m => def.characteristicMarkings.includes(m.classification));
      if (matchedCharMarkings.length > 0) {
        score += 0.20;
        const markingDetails = matchedCharMarkings.map(m => `${m.classification}: ${m.text}`).join(', ');
        evidence.push(`Grandezas técnicas compatíveis com ${def.subtype}: [${markingDetails}]`);
      }

      // SINAL 3 — FORMATO DE CÓDIGO / PART NUMBER PATTERN (+0.15)
      let matchedCodePattern = false;
      if (def.codeRegexPatterns && def.codeRegexPatterns.length > 0) {
        for (const regex of def.codeRegexPatterns) {
          const matchingToken = rawTokens.find(t => regex.test(t.trim()));
          if (matchingToken) {
            score += 0.15;
            evidence.push(`Formato do código compatível com part number/modelo de ${def.subtype}: "${matchingToken}"`);
            matchedCodePattern = true;
            break;
          }
        }
      }
      if (!matchedCodePattern && def.kind === 'COMPONENT') {
        const genericPartNumber = visibleMarkings.find(m => m.classification === 'PART_NUMBER' || m.classification === 'PCB_CODE');
        if (genericPartNumber) {
          score += 0.10;
          evidence.push(`Part number alfanumérico detectado no componente: "${genericPartNumber.text}"`);
        }
      }

      // SINAL 4 — FABRICANTE / DOMÍNIO (Bônus não-exclusivo de +0.15)
      if (def.domainManufacturers && def.domainManufacturers.length > 0) {
        const brandMatch = def.domainManufacturers.find(m => brandUpper.includes(m) || corpusUpper.includes(m));
        if (brandMatch) {
          score += 0.15;
          evidence.push(`Fabricante / marca com atuação conhecida no segmento de ${def.subtype}: "${brandMatch}"`);
        }
      }

      // SINAL 5 — EXACT MATCH EM CATÁLOGO / BASE DE CONHECIMENTO (+0.30)
      if (exactMatchCatalog && exactMatchCatalog.isPcbImage && def.subtype === 'PCB_CONTROL_BOARD') {
        score += 0.30;
        evidence.push(`Correspondência determinística exata em catálogo de placas eletrônicas: "${exactMatchCatalog.possibleBoardIdentification || 'Módulo Confirmado'}"`);
      }

      // SINAL 6 — PENALIDADE DE CATEGORIAS CONFLITANTES (-0.40)
      for (const incomp of def.incompatibleVisualLabels) {
        if (visualObjectLabels.includes(incomp)) {
          score -= 0.40;
          conflictingEvidence.push(`Objeto visual conflitante presente na cena: "${incomp}"`);
        }
      }
      if (def.incompatibleKeywords) {
        for (const kw of def.incompatibleKeywords) {
          if (textCorpus.includes(kw)) {
            score -= 0.25;
            conflictingEvidence.push(`Contexto textual conflitante: "${kw}"`);
          }
        }
      }

      // Normaliza score entre 0 e 1
      const normalizedScore = Math.max(0, Math.min(1, Math.round(score * 100) / 100));
      const confidence: SpecialistConfidenceLevel = normalizedScore >= 0.70 ? 'Alta' : normalizedScore >= 0.45 ? 'Média' : 'Baixa';

      candidates.push({
        kind: def.kind,
        subtype: def.subtype,
        score: normalizedScore,
        confidence,
        evidence,
        conflictingEvidence
      });
    }

    // Ordena por score decrescente
    candidates.sort((a, b) => b.score - a.score);

    const topCandidate = candidates[0];
    let winningCandidate: TechnicalEntityCandidate;

    // Se o melhor candidato tiver score >= 0.45, ele vence. Caso contrário, UNKNOWN.
    if (topCandidate && topCandidate.score >= 0.45) {
      winningCandidate = topCandidate;
    } else {
      winningCandidate = {
        kind: 'UNKNOWN',
        subtype: 'UNKNOWN',
        score: topCandidate ? topCandidate.score : 0,
        confidence: 'Baixa',
        evidence: topCandidate && topCandidate.evidence.length > 0 ? topCandidate.evidence : [],
        conflictingEvidence: [
          'Evidências técnicas visuais e marcações insuficientes ou conflitantes para classificar a entidade com segurança.',
          ...(topCandidate ? topCandidate.conflictingEvidence : [])
        ]
      };
    }

    return { candidates, winningCandidate };
  }

  /**
   * Complete Technical Identification by Evidence Pipeline
   */
  public static executePipeline(input: EvidencePipelineInput): DiagnosisResult {
    const textCorpus = [
      input.modelCodeQuery || '',
      input.aiDescription || '',
      input.aiSummary || '',
      input.aiCategory || '',
      ...(input.aiDetectedObjects || []),
      ...(input.aiVisibleCodes || []),
      ...(input.aiComponents || []).map(c => `${c.name || ''} ${c.description || ''} ${c.function || ''}`),
      ...(input.aiBoards || []).map(b => `${b.code || ''} ${b.name || ''} ${b.description || ''}`)
    ].join(' ').toLowerCase();

    // ==========================================
    // STEP 1 — VISUAL OBJECT EXTRACTION
    // ==========================================
    const visualObjects: VisualObjectItem[] = [];
    const detectedObjectTypes = new Set<string>();

    if (input.aiDetectedObjects && Array.isArray(input.aiDetectedObjects)) {
      for (const obj of input.aiDetectedObjects) {
        const normObj = obj.toUpperCase().trim();
        if (!detectedObjectTypes.has(normObj)) {
          detectedObjectTypes.add(normObj);
          visualObjects.push({
            label: normObj,
            confidence: 'Alta',
            visibleEvidence: `Objeto técnico identificado diretamente na imagem: ${normObj}`
          });
        }
      }
    }

    // Keyword detection
    for (const def of this.ENTITY_DEFINITIONS) {
      for (const kw of def.visualKeywords) {
        if (textCorpus.includes(kw) && def.visualLabels[0] && !detectedObjectTypes.has(def.visualLabels[0])) {
          detectedObjectTypes.add(def.visualLabels[0]);
          visualObjects.push({
            label: def.visualLabels[0],
            confidence: 'Alta',
            visibleEvidence: `Evidência visual detectada: "${kw}"`
          });
          break;
        }
      }
    }

    if (visualObjects.length === 0) {
      visualObjects.push({
        label: 'UNKNOWN_COMPONENT',
        confidence: 'Baixa',
        visibleEvidence: 'Nenhum padrão visual característico isolado na imagem.'
      });
      detectedObjectTypes.add('UNKNOWN_COMPONENT');
    }

    // ==========================================
    // STEP 2 — OCR / VISIBLE MARKINGS CLASSIFICATION
    // ==========================================
    const rawTokens: string[] = [];
    if (input.aiVisibleCodes && Array.isArray(input.aiVisibleCodes)) {
      rawTokens.push(...input.aiVisibleCodes);
    }
    if (input.modelCodeQuery && input.modelCodeQuery !== 'Etiqueta Escaneada') {
      rawTokens.push(input.modelCodeQuery);
    }

    // Extração de padrões no texto livre
    const regexCodes = /\b([0-9]{5,8}-[0-9]{2,4}|[A-Z0-9]{3,}-[A-Z0-9]{2,}|W[0-9]{8}|[0-9]{9}|MHC[0-9]+-V[0-9]+|REV[-._\s]?[0-9A-Z]+|240V|220V|127V|15µF|15uF|45uF|10kΩ|R134a|R600a|60Hz|50Hz)\b/gi;
    const matches = textCorpus.match(regexCodes);
    if (matches) {
      matches.forEach(m => rawTokens.push(m));
    }

    const uniqueRawTokens = Array.from(new Set(rawTokens.map(t => t.trim()))).filter(t => t.length >= 2);
    const visibleMarkings: VisibleMarkingItem[] = uniqueRawTokens.map(t => {
      const classified = PcbDeterministicOcrEngine.classifyToken(t);
      return {
        text: t,
        normalizedText: classified.normalizedText,
        classification: classified.classification,
        type: classified.type,
        confidence: classified.confidence,
        description: classified.description
      };
    });

    // Detecção de Marca
    const brandMarking = visibleMarkings.find(m => m.classification === 'BRAND');
    let detectedBrand: string | null = null;
    if (input.aiBrand && !input.aiBrand.toLowerCase().includes('não') && !input.aiBrand.toLowerCase().includes('desconhecid')) {
      detectedBrand = input.aiBrand;
    } else if (brandMarking) {
      detectedBrand = brandMarking.normalizedText || brandMarking.text;
    }

    // Deterministic PCB catalog lookup
    const pcbAnalysis = PcbDeterministicOcrEngine.analyzePcbOcrTokens(uniqueRawTokens);

    // ==========================================
    // STEP 3 — GENERIC EVIDENCE-BASED SCORING
    // ==========================================
    const visualLabelsArray = Array.from(detectedObjectTypes);
    const { candidates, winningCandidate } = this.scoreEntityCandidates({
      visualObjectLabels: visualLabelsArray,
      visibleMarkings,
      textCorpus,
      detectedBrand,
      rawTokens: uniqueRawTokens,
      exactMatchCatalog: pcbAnalysis
    });

    // ==========================================
    // STEP 4 — ENTITY RESOLUTION (Component vs Equipment Identity)
    // ==========================================
    const isEquipment = winningCandidate.kind === 'EQUIPMENT';
    const isComponent = winningCandidate.kind === 'COMPONENT';
    const isLabel = winningCandidate.kind === 'LABEL';
    const isUnknown = winningCandidate.kind === 'UNKNOWN';

    // Extracao de códigos de peça / modelo
    const partNumberMarkings = visibleMarkings.filter(m =>
      m.classification === 'PART_NUMBER' ||
      m.classification === 'PCB_CODE' ||
      m.classification === 'OEM_CODE'
    );
    const primaryPartNumber = partNumberMarkings[0]?.text ||
      visibleMarkings.find(m => m.classification === 'MODEL_CODE')?.text ||
      (uniqueRawTokens.length > 0 ? uniqueRawTokens[0] : undefined);

    const voltageMarking = visibleMarkings.find(m => m.classification === 'VOLTAGE_MARKING' || m.classification === 'VOLTAGE')?.text ||
      (pcbAnalysis.voltageMarkings && pcbAnalysis.voltageMarkings.length > 0 ? pcbAnalysis.voltageMarkings[0] : undefined);

    const frequencyMarking = visibleMarkings.find(m => m.classification === 'FREQUENCY')?.text;
    const refrigerantMarking = visibleMarkings.find(m => m.classification === 'REFRIGERANT')?.text;
    const capacitanceMarking = visibleMarkings.find(m => m.classification === 'CAPACITANCE')?.text;
    const resistanceMarking = visibleMarkings.find(m => m.classification === 'RESISTANCE')?.text;
    const powerMarking = visibleMarkings.find(m => m.classification === 'POWER')?.text;

    // Decisão de modelo de equipamento (SE E SOMENTE SE houver etiqueta de gabinete / identificação confirmada de equipamento)
    let equipmentModelCode: string | null = null;
    let equipmentBrand: string | null = null;
    let identificationStatus: VisualIdentificationStatus = 'NOT_CONFIRMED';
    let missingEvidenceGuidance: string | undefined = undefined;

    const hasCabinetLabelModel = isLabel && input.aiModel && input.aiModel !== 'NOT_CONFIRMED' && input.aiModel !== 'UNKNOWN' && input.aiModel !== 'Etiqueta Escaneada';

    if (hasCabinetLabelModel) {
      equipmentBrand = detectedBrand || input.aiBrand || 'Fabricante Confirmado';
      equipmentModelCode = input.aiModel;
      identificationStatus = 'CONFIRMED';
    } else if (isEquipment && input.aiModel && input.aiModel !== 'NOT_CONFIRMED' && input.aiModel !== 'UNKNOWN') {
      equipmentBrand = detectedBrand || input.aiBrand || 'Fabricante Identificado';
      equipmentModelCode = input.aiModel;
      identificationStatus = 'CONFIRMED';
    } else if (isComponent || isLabel || isEquipment) {
      identificationStatus = 'PARTIAL';
      equipmentBrand = detectedBrand || null;
      equipmentModelCode = null; // NEVER invent equipment model from a component or generic photo!
      
      const entityLabel = winningCandidate.subtype;
      missingEvidenceGuidance = `${entityLabel} identificado por evidência técnica. O modelo exato do equipamento hospedeiro permanece NÃO CONFIRMADO. Para identificar o modelo comercial do equipamento, envie a foto da etiqueta técnica do gabinete.`;
    } else {
      identificationStatus = 'INSUFFICIENT_EVIDENCE';
      equipmentBrand = null;
      equipmentModelCode = null;
      missingEvidenceGuidance = 'Evidências insuficientes na imagem para confirmação segura de tipo de componente ou modelo de equipamento.';
    }

    // ==========================================
    // STEP 5 — PRIMARY ENTITY ASSEMBLY
    // ==========================================
    const primaryEntity: PrimaryEntityData = {
      kind: winningCandidate.kind,
      subtype: winningCandidate.subtype,
      manufacturer: detectedBrand || (isComponent ? (pcbAnalysis.manufacturerGroup || null) : null),
      model: isComponent ? primaryPartNumber : equipmentModelCode,
      partNumber: isComponent ? primaryPartNumber : undefined,
      type: winningCandidate.subtype,
      confidence: winningCandidate.confidence,
      score: winningCandidate.score,
      evidence: winningCandidate.evidence,
      conflictingEvidence: winningCandidate.conflictingEvidence,
      description: `${winningCandidate.subtype} identificado com score ${winningCandidate.score} (${winningCandidate.confidence} confiança).`
    };

    // Component details structure
    const componentDetails = isComponent ? {
      manufacturer: detectedBrand || pcbAnalysis.manufacturerGroup || undefined,
      model: primaryPartNumber,
      partNumber: primaryPartNumber,
      type: winningCandidate.subtype,
      voltage: voltageMarking,
      frequency: frequencyMarking
    } : undefined;

    // Equipment Category mapping
    let equipmentCategory: EquipmentCategoryType = 'UNKNOWN';
    if (
      winningCandidate.subtype === 'REFRIGERATOR' ||
      winningCandidate.subtype === 'FREEZER' ||
      winningCandidate.subtype === 'COMPRESSOR' ||
      winningCandidate.subtype === 'EVAPORATOR' ||
      winningCandidate.subtype === 'CONDENSER' ||
      winningCandidate.subtype === 'DEFROST_HEATER' ||
      winningCandidate.subtype === 'DAMPER' ||
      winningCandidate.subtype === 'FILTER_DRIER' ||
      winningCandidate.subtype === 'TUBING'
    ) {
      equipmentCategory = 'REFRIGERATOR';
    } else if (
      winningCandidate.subtype === 'WASHING_MACHINE' ||
      winningCandidate.subtype === 'WASHER_DRYER' ||
      winningCandidate.subtype === 'PUMP' ||
      winningCandidate.subtype === 'DRAIN_PUMP' ||
      winningCandidate.subtype === 'PRESSURE_SWITCH'
    ) {
      equipmentCategory = 'WASHING_MACHINE';
    } else if (winningCandidate.subtype === 'AIR_CONDITIONER') {
      equipmentCategory = 'AIR_CONDITIONER';
    }

    // Partial Identification Details for UI consumers
    const partialIdentificationData = identificationStatus === 'PARTIAL' ? {
      componentType: winningCandidate.subtype,
      identifiedCodes: visibleMarkings.map(m => m.text),
      primaryCode: primaryPartNumber,
      markedVoltage: voltageMarking ? `${voltageMarking}${frequencyMarking ? ` / ${frequencyMarking}` : ''}` : undefined,
      matchedApplication: winningCandidate.subtype === 'COMPRESSOR' ? 'Refrigeração Doméstica e Comercial (Refrigeradores e Freezers)' : (pcbAnalysis.possibleApplianceApplication || 'Eletrodomésticos de Linha Branca'),
      matchedManufacturerGroup: detectedBrand || pcbAnalysis.manufacturerGroup || 'Fabricante Técnico',
      sources: ['IMAGE_OCR', 'VISUAL_OBJECT_RECOGNITION', 'EVIDENCE_SCORE_ENGINE'],
      confirmedFacts: [
        `Entidade técnica identificada: ${winningCandidate.kind} / ${winningCandidate.subtype}`,
        ...(primaryPartNumber ? [`Part Number / Código: ${primaryPartNumber}`] : []),
        ...(detectedBrand ? [`Fabricante identificado: ${detectedBrand}`] : []),
        ...(voltageMarking ? [`Tensão elétrica: ${voltageMarking}`] : []),
        ...(frequencyMarking ? [`Frequência de rede: ${frequencyMarking}`] : []),
        ...(capacitanceMarking ? [`Capacitância nominal: ${capacitanceMarking}`] : []),
        ...(resistanceMarking ? [`Resistência ôhmica: ${resistanceMarking}`] : []),
        ...(refrigerantMarking ? [`Fluido refrigerante: ${refrigerantMarking}`] : []),
        ...(powerMarking ? [`Potência nominal: ${powerMarking}`] : [])
      ],
      unconfirmedFacts: [
        'Modelo comercial do gabinete do equipamento hospedeiro',
        'Versão de engenharia e litragem exata do gabinete'
      ],
      recommendedNextAction: 'Envie uma foto da etiqueta técnica do gabinete (geralmente afixada na lateral interna, traseira ou tampa do equipamento) para confirmar o modelo comercial.',
      component: {
        manufacturer: detectedBrand || undefined,
        model: primaryPartNumber
      }
    } : undefined;

    // ==========================================
    // STEP 6 — EXTERNAL MULTI-SOURCE CONSENSUS PROMOTION
    // ==========================================
    let externalConsensusResult: ExternalConsensusResult | null = null;
    if (identificationStatus !== 'CONFIRMED') {
      const candidateCodes = [
        primaryPartNumber,
        ...uniqueRawTokens,
        input.modelCodeQuery
      ].filter((c): c is string => !!c && typeof c === 'string' && c.trim().length >= 6);

      for (const cand of Array.from(new Set(candidateCodes))) {
        const extMatch = ExternalConsensusIdentifierService.evaluateCodeForExternalConsensus(
          cand,
          visibleMarkings,
          detectedBrand || input.aiBrand || undefined
        );
        if (extMatch && extMatch.isPromoted && extMatch.status === 'CONFIRMED_EXTERNAL') {
          externalConsensusResult = extMatch;
          break;
        }
      }

      if (externalConsensusResult && externalConsensusResult.isPromoted) {
        identificationStatus = 'CONFIRMED_EXTERNAL';
        equipmentBrand = externalConsensusResult.brand;
        equipmentModelCode = externalConsensusResult.model;
        equipmentCategory = externalConsensusResult.equipmentCategory;
        missingEvidenceGuidance = undefined;
      }
    }

    // ==========================================
    // STEP 7 — TECHNICAL CLAIMS
    // ==========================================
    const technicalClaims: TechnicalClaimItem[] = [];
    if (primaryPartNumber) {
      technicalClaims.push({
        claimId: 'claim-part-number',
        parameter: isComponent ? 'Código do Componente / Part Number' : 'Código Identificado',
        value: primaryPartNumber,
        evidenceIds: ['IMAGE_OCR', 'EVIDENCE_SCORE_ENGINE'],
        source: 'IMAGE_OCR',
        claimStatus: 'CONFIRMED',
        categoryCompatibility: true
      });
    }

    if (voltageMarking) {
      technicalClaims.push({
        claimId: 'claim-voltage',
        parameter: 'Tensão Elétrica Marcada',
        value: voltageMarking,
        evidenceIds: ['IMAGE_OCR'],
        source: 'IMAGE_OCR',
        claimStatus: 'CONFIRMED',
        categoryCompatibility: true
      });
    }

    technicalClaims.push({
      claimId: 'claim-cabinet-model',
      parameter: 'Modelo do Gabinete do Equipamento',
      value: equipmentModelCode || 'Não Confirmado (Pendente de Etiqueta)',
      evidenceIds: isLabel ? ['LABEL_OCR'] : ['MISSING_CABINET_LABEL'],
      source: isLabel ? 'IMAGE_OCR' : 'MISSING_CABINET_LABEL',
      claimStatus: identificationStatus === 'CONFIRMED' || identificationStatus === 'CONFIRMED_EXTERNAL' ? 'CONFIRMED' : 'NOT_CONFIRMED',
      categoryCompatibility: true
    });

    // ==========================================
    // STEP 8 — CONFIRMATION LEVELS & FINAL RETURN
    // ==========================================
    const confirmationLevels = {
      visualObjectConfidence: winningCandidate.confidence,
      ocrConfidence: (visibleMarkings.some(m => m.confidence === 'Alta') ? 'Alta' : (visibleMarkings.length > 0 ? 'Média' : 'Baixa')) as SpecialistConfidenceLevel,
      componentIdentificationConfidence: (isComponent && winningCandidate.score >= 0.60) ? 'Alta' : (isComponent ? 'Média' : 'Baixa') as SpecialistConfidenceLevel,
      equipmentModelConfidence: (identificationStatus === 'CONFIRMED' || identificationStatus === 'CONFIRMED_EXTERNAL' ? 'Alta' : 'Baixa') as SpecialistConfidenceLevel
    };

    let displayType = 'Componente Técnico';
    if (externalConsensusResult && externalConsensusResult.isPromoted) {
      displayType = externalConsensusResult.productType || 'Ar Condicionado Split Inverter';
    } else if (winningCandidate.subtype === 'COMPRESSOR') {
      displayType = 'Compressor Hermético / Sistema Frigorífico';
    } else if (winningCandidate.subtype === 'PCB_CONTROL_BOARD') {
      displayType = 'Placa Eletrônica / Módulo de Controle';
    } else if (winningCandidate.subtype === 'MOTOR') {
      displayType = 'Motor Elétrico / Ventilação';
    } else if (winningCandidate.subtype === 'PUMP') {
      displayType = 'Bomba de Drenagem / Eletrobomba';
    } else if (winningCandidate.subtype === 'SENSOR') {
      displayType = 'Sensor de Temperatura / NTC';
    } else if (winningCandidate.subtype === 'CAPACITOR') {
      displayType = 'Capacitor Elétrico';
    } else if (winningCandidate.subtype === 'VALVE') {
      displayType = 'Válvula Solenoide / Entrada de Água';
    } else if (winningCandidate.subtype === 'HEATER') {
      displayType = 'Resistência de Degelo / Aquecedor';
    } else if (winningCandidate.subtype === 'EVAPORATOR') {
      displayType = 'Evaporador / Serpentina Frigorífica';
    } else if (winningCandidate.subtype === 'CONDENSER') {
      displayType = 'Condensador Frigorífico';
    } else if (winningCandidate.subtype === 'LABEL') {
      displayType = 'Etiqueta Técnica de Identificação';
    } else if (winningCandidate.subtype === 'REFRIGERATOR') {
      displayType = 'Refrigerador / Geladeira';
    } else if (winningCandidate.subtype === 'WASHING_MACHINE') {
      displayType = 'Lavadora de Roupas';
    } else if (winningCandidate.subtype === 'AIR_CONDITIONER') {
      displayType = 'Ar-Condicionado';
    }

    return {
      brand: equipmentBrand || detectedBrand,
      model: equipmentModelCode,
      component: componentDetails,
      componentIdentificationStatus: (isComponent && winningCandidate.score >= 0.60) ? 'CONFIRMED' : (isComponent ? 'PARTIAL' : 'NOT_CONFIRMED'),
      equipmentModelStatus: (identificationStatus === 'CONFIRMED' || identificationStatus === 'CONFIRMED_EXTERNAL') ? 'CONFIRMED' : 'NOT_CONFIRMED',
      primaryEntity,
      entityCandidates: candidates,
      type: displayType,
      description: missingEvidenceGuidance || input.aiDescription || 'Análise visual técnica concluída.',
      iaSummary: input.aiSummary || missingEvidenceGuidance || 'Identificação por evidências técnicas concluída.',
      family: externalConsensusResult?.family,
      evaporatorModel: externalConsensusResult?.evaporatorModel,
      condenserModel: externalConsensusResult?.condenserModel,
      capacity: externalConsensusResult?.capacity,
      voltage: voltageMarking || input.aiGeneralInfo?.voltage,
      refrigerant: refrigerantMarking || input.aiGeneralInfo?.refrigerantGas,
      externalConsensusCount: externalConsensusResult?.sources.length,
      externalConsensusSources: externalConsensusResult?.sources,
      identificationStatus,
      missingEvidenceGuidance,
      confirmationLevels,
      partialIdentification: partialIdentificationData,
      visualObjects,
      visibleMarkings,
      technicalClaims,
      categoryGateOpen: equipmentCategory !== 'UNKNOWN',
      categoryConfidence: winningCandidate.confidence,
      generalInfo: input.aiGeneralInfo,
      boards: input.aiBoards,
      components: input.aiComponents,
      procedures: input.aiProcedures,
      sources: input.aiSources || []
    };
  }
}
