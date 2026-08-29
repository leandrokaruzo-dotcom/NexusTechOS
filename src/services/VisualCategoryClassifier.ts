import {
  VisualObjectType,
  EquipmentCategoryType,
  VisualObjectClassificationData,
  SpecialistConfidenceLevel
} from '../types/nexusAiSpecialist';

export interface VisualEvidenceInput {
  detectedTokens?: string[];
  identifiedComponents?: string[];
  rawOcrText?: string[];
  isPcb?: boolean;
  pcbIdentifiers?: any[];
  aiCategorySuggestion?: string;
  aiObjects?: string[];
  rawAnalysisText?: string;
  userQuery?: string;
}

export class VisualCategoryClassifier {
  /**
   * Keywords mapped to Visual Object Types
   */
  private static readonly OBJECT_KEYWORD_MAP: { type: VisualObjectType; keywords: string[] }[] = [
    {
      type: 'EVAPORATOR',
      keywords: [
        'evaporador',
        'evaporator',
        'aletas',
        'serpentina',
        'tubulação frigorífica',
        'tubulacao frigorifica',
        'tubo de cobre de refrigeração',
        'conjunto de refrigeração',
        'conjunto de refrigeracao',
        'bloco aletado',
        'resistência de degelo',
        'bimetal'
      ]
    },
    {
      type: 'FAN',
      keywords: [
        'ventilador',
        'ventilador de freezer',
        'micromotor do evaporador',
        'cooler',
        'hélice',
        'helice',
        'fan motor'
      ]
    },
    {
      type: 'COMPRESSOR',
      keywords: [
        'compressor',
        'motocompressor',
        'bojo',
        'r134a',
        'r600a',
        'inverter embraco',
        'refrigerant compressor'
      ]
    },
    {
      type: 'CONDENSER',
      keywords: [
        'condensador',
        'grade condensadora',
        'microcanal',
        'serpentina condensadora'
      ]
    },
    {
      type: 'REFRIGERATOR_INTERIOR',
      keywords: [
        'freezer',
        'refrigerador',
        'geladeira',
        'compartimento freezer',
        'duto de ar',
        'damper',
        'gaveta de legumes',
        'prateleira'
      ]
    },
    {
      type: 'PCB_CONTROL_BOARD',
      keywords: [
        'placa',
        'pcb',
        'circuito impresso',
        'módulo eletrônico',
        'modulo eletronico',
        'placa de potência',
        'placa de potencia',
        'placa de interface',
        'placa inverter',
        'revestimento de resina',
        'silkscreen'
      ]
    },
    {
      type: 'WASHING_MACHINE_INTERIOR',
      keywords: [
        'agitador',
        'cesto de inox',
        'tanque plástico',
        'tanque plastico',
        'eletrobomba de drenagem',
        'pressostato',
        'atuador de acoplamento',
        'atuador de freio',
        'suspensão',
        'tirante',
        'anel do tanque',
        'mecanismo de transmissão'
      ]
    },
    {
      type: 'LABEL',
      keywords: [
        'etiqueta',
        'etiqueta de identificação',
        'etiqueta do gabinete',
        'etiqueta técnica',
        'cnpj',
        'whirlpool s.a.',
        'electrolux do brasil'
      ]
    },
    {
      type: 'AIR_CONDITIONER',
      keywords: [
        'evaporadora split',
        'condensadora split',
        'aletas horizontais split',
        'turbina de ar condicionado'
      ]
    }
  ];

  /**
   * Incompatibility Matrix: If visual object is X, which equipment categories MUST be rejected?
   */
  private static readonly INCOMPATIBILITY_RULES: {
    triggerObjects: VisualObjectType[];
    blockedCategories: EquipmentCategoryType[];
    reason: string;
  }[] = [
    {
      triggerObjects: ['EVAPORATOR', 'CONDENSER', 'COMPRESSOR', 'REFRIGERATOR_INTERIOR'],
      blockedCategories: ['WASHING_MACHINE', 'WASHER_DRYER', 'MICROWAVE'],
      reason: 'Evaporador, condensador, compressor ou tubulação frigorífica são componentes exclusivos do ciclo termodinâmico de refrigeração e são incompatíveis com lavadoras de roupa.'
    },
    {
      triggerObjects: ['WASHING_MACHINE_INTERIOR'],
      blockedCategories: ['REFRIGERATOR', 'FREEZER', 'AIR_CONDITIONER', 'MICROWAVE'],
      reason: 'Cesto, agitador, cuba plástica ou transmissão mecânica de lavagem são exclusivos de lavadoras de roupa.'
    }
  ];

  /**
   * Main pipeline to classify visual objects, infer equipment category, and apply strict gates
   */
  public static classifyVisualEvidence(input: VisualEvidenceInput): VisualObjectClassificationData {
    const textCorpus = [
      ...(input.detectedTokens || []),
      ...(input.identifiedComponents || []),
      ...(input.rawOcrText || []),
      ...(input.aiObjects || []),
      input.rawAnalysisText || '',
      input.userQuery || ''
    ].join(' ').toLowerCase();

    // 1. Detect Primary Visual Objects
    const detectedObjects: Set<VisualObjectType> = new Set();
    const detectedFeatures: string[] = [];

    // Check keyword matches
    for (const rule of this.OBJECT_KEYWORD_MAP) {
      for (const kw of rule.keywords) {
        if (textCorpus.includes(kw)) {
          detectedObjects.add(rule.type);
          if (!detectedFeatures.includes(kw)) {
            detectedFeatures.push(kw);
          }
        }
      }
    }

    if (input.isPcb || (input.pcbIdentifiers && input.pcbIdentifiers.length > 0)) {
      detectedObjects.add('PCB_CONTROL_BOARD');
    }

    if (detectedObjects.size === 0) {
      detectedObjects.add('APPLIANCE_UNKNOWN');
    }

    const primaryObjects = Array.from(detectedObjects);

    // 2. Evaluate Incompatibilities and Hard Constraints
    const hardConstraintsApplied: string[] = [];
    const incompatibleCategoriesBlocked: Set<EquipmentCategoryType> = new Set();

    for (const rule of this.INCOMPATIBILITY_RULES) {
      const hasTrigger = rule.triggerObjects.some(obj => primaryObjects.includes(obj));
      if (hasTrigger) {
        rule.blockedCategories.forEach(cat => incompatibleCategoriesBlocked.add(cat));
        hardConstraintsApplied.push(rule.reason);
      }
    }

    // 3. Infer Equipment Category
    let equipmentCategory: EquipmentCategoryType = 'UNKNOWN';
    let categoryConfidence: SpecialistConfidenceLevel = 'Baixa';
    let confidenceReason = 'Evidência visual preliminar.';
    let categoryGateOpen = false;
    let categoryGateReason = '';

    const hasRefrigerationEvidence = primaryObjects.includes('EVAPORATOR') ||
      primaryObjects.includes('COMPRESSOR') ||
      primaryObjects.includes('CONDENSER') ||
      primaryObjects.includes('REFRIGERATOR_INTERIOR');

    const hasWashingEvidence = primaryObjects.includes('WASHING_MACHINE_INTERIOR');
    const hasAirConditionerEvidence = primaryObjects.includes('AIR_CONDITIONER');
    const hasOnlyPcb = primaryObjects.length === 1 && primaryObjects.includes('PCB_CONTROL_BOARD');

    if (hasRefrigerationEvidence && !hasWashingEvidence) {
      equipmentCategory = 'REFRIGERATOR';
      categoryConfidence = 'Alta';
      confidenceReason = 'Identificados evaporador aletado, tubulação frigorífica e/ou ventilador de freezer característicos de refrigeração Frost Free.';
      categoryGateOpen = true;
      categoryGateReason = 'Categoria REFRIGERADOR confirmada visualmente. Bloqueadas quaisquer especificações de lavadora.';
    } else if (hasWashingEvidence && !hasRefrigerationEvidence) {
      equipmentCategory = 'WASHING_MACHINE';
      categoryConfidence = 'Alta';
      confidenceReason = 'Identificados componentes de lavagem mecânica (agitador, cesto ou bomba).';
      categoryGateOpen = true;
      categoryGateReason = 'Categoria LAVADORA DE ROUPAS confirmada visualmente.';
    } else if (hasAirConditionerEvidence) {
      equipmentCategory = 'AIR_CONDITIONER';
      categoryConfidence = 'Alta';
      confidenceReason = 'Identificados componentes de climatização (split).';
      categoryGateOpen = true;
    } else if (hasOnlyPcb) {
      equipmentCategory = 'UNKNOWN';
      categoryConfidence = 'Baixa';
      confidenceReason = 'A imagem contém apenas placa eletrônica/circuito impresso isolado. O modelo e a categoria do eletrodoméstico não podem ser presumidos sem a etiqueta do gabinete.';
      categoryGateOpen = false;
      categoryGateReason = 'GATE FECHADO: Placa isolada. Exibindo apenas identificadores de PCB e possíveis aplicações compatíveis.';
    } else {
      // Respect AI suggestion if not blocked
      const aiCatNorm = (input.aiCategorySuggestion || '').toUpperCase();
      if (aiCatNorm.includes('FREEZER')) {
        if (!incompatibleCategoriesBlocked.has('FREEZER')) {
          equipmentCategory = 'FREEZER';
          categoryConfidence = 'Média';
          confidenceReason = 'Inferência baseada em contexto de freezer.';
          categoryGateOpen = true;
        }
      } else if (aiCatNorm.includes('REFRIGERADOR') || aiCatNorm.includes('GELADEIRA')) {
        if (!incompatibleCategoriesBlocked.has('REFRIGERATOR')) {
          equipmentCategory = 'REFRIGERATOR';
          categoryConfidence = 'Média';
          confidenceReason = 'Inferência baseada em contexto de refrigeração.';
          categoryGateOpen = true;
        }
      } else if (aiCatNorm.includes('LAVA E SECA') || aiCatNorm.includes('WASHER_DRYER')) {
        if (!incompatibleCategoriesBlocked.has('WASHER_DRYER')) {
          equipmentCategory = 'WASHER_DRYER';
          categoryConfidence = 'Média';
          confidenceReason = 'Inferência baseada em contexto de lava e seca.';
          categoryGateOpen = true;
        }
      } else if (aiCatNorm.includes('LAVADORA') || aiCatNorm.includes('LAVA')) {
        if (!incompatibleCategoriesBlocked.has('WASHING_MACHINE')) {
          equipmentCategory = 'WASHING_MACHINE';
          categoryConfidence = 'Média';
          confidenceReason = 'Inferência baseada em contexto de lavagem.';
          categoryGateOpen = true;
        }
      }
    }

    // 4. Allowed Specification Fields per Category
    let allowedSpecificationFields: string[] = [];
    const catCheck: EquipmentCategoryType = equipmentCategory;
    if (catCheck === 'REFRIGERATOR' || catCheck === 'FREEZER') {
      allowedSpecificationFields = [
        'Tensão Nominal (V)',
        'Frequência (Hz)',
        'Gás Refrigerante',
        'Carga de Gás (g)',
        'Volume / Capacidade Total (Litros)',
        'Degelo (Frost Free / Cycle Defrost)',
        'Compressor (Fixo / Inverter)',
        'Resistência de Degelo (Ohms)',
        'Sensores NTC (kOhms)'
      ];
    } else if (catCheck === 'WASHING_MACHINE' || catCheck === 'WASHER_DRYER') {
      allowedSpecificationFields = [
        'Tensão Nominal (V)',
        'Frequência (Hz)',
        'Capacidade de Lavagem (kg)',
        'Velocidade de Centrifugação (RPM)',
        'Potência do Motor (W)',
        'Eletrobomba de Drenagem',
        'Válvula de Entrada de Água',
        'Pressostato Linear / Mecânico'
      ];
    } else if (equipmentCategory === 'UNKNOWN') {
      allowedSpecificationFields = [
        'Part Number / Código da Peça',
        'Código Silkscreen / Layout PCB',
        'Tensão Marcada na Placa (V)',
        'Fabricante da Placa / Substrato',
        'Aplicações Compatíveis Homologadas'
      ];
    }

    return {
      primaryObjects,
      detectedFeatures,
      equipmentCategory,
      categoryConfidence,
      confidenceReason,
      hardConstraintsApplied,
      incompatibleCategoriesBlocked: Array.from(incompatibleCategoriesBlocked),
      categoryGateOpen,
      categoryGateReason,
      allowedSpecificationFields,
      blockedSpecifications: [],
      validatedSpecifications: []
    };
  }

  /**
   * Validate and sanitize specifications according to category
   */
  public static validateAndFilterSpecifications(
    category: EquipmentCategoryType,
    specs: { field: string; value: string }[]
  ): {
    validated: { field: string; value: string; confidence: SpecialistConfidenceLevel }[];
    blocked: { field: string; value: string; reason: string }[];
  } {
    const validated: { field: string; value: string; confidence: SpecialistConfidenceLevel }[] = [];
    const blocked: { field: string; value: string; reason: string }[] = [];

    for (const spec of specs) {
      const fieldLower = spec.field.toLowerCase();
      const valLower = spec.value.toLowerCase();

      // Check washing specs on refrigerators or unknown
      const isWashingSpec = fieldLower.includes('capacidade') && (valLower.includes('kg') || fieldLower.includes('lavagem')) ||
        fieldLower.includes('centrifugação') ||
        fieldLower.includes('rpm') ||
        valLower.includes('11 kg') ||
        valLower.includes('12 kg') ||
        valLower.includes('15 kg');

      // Check refrigeration specs on washing machines
      const isRefrigerationSpec = fieldLower.includes('refrigerante') ||
        valLower.includes('r134a') ||
        valLower.includes('r600a') ||
        fieldLower.includes('litros') ||
        fieldLower.includes('volume total');

      if ((category === 'REFRIGERATOR' || category === 'FREEZER' || category === 'UNKNOWN') && isWashingSpec) {
        blocked.push({
          field: spec.field,
          value: spec.value,
          reason: `A especificação "${spec.field}: ${spec.value}" é exclusiva de lavadoras e foi rejeitada por incompatibilidade com a categoria ${category}.`
        });
      } else if ((category === 'WASHING_MACHINE' || category === 'WASHER_DRYER') && isRefrigerationSpec) {
        blocked.push({
          field: spec.field,
          value: spec.value,
          reason: `A especificação "${spec.field}: ${spec.value}" é exclusiva de refrigeração e foi rejeitada para lavadoras.`
        });
      } else {
        validated.push({
          field: spec.field,
          value: spec.value,
          confidence: 'Alta'
        });
      }
    }

    return { validated, blocked };
  }

  /**
   * Reset session memory to prevent state contamination on new consultation / new image
   */
  public static purgeContaminatedStateOnNewImage(previousMemory: any): any {
    if (!previousMemory) return null;
    return {
      activeManufacturer: null,
      activeBrand: null,
      activeModel: null,
      activeEquipmentType: null,
      activeDefectSymptom: null,
      activeBoardCode: null,
      isBoardOnlySession: true,
      modelStatus: 'NOT_CONFIRMED',
      pendingMeasurements: [],
      eliminatedHypotheses: [],
      confirmedFaults: []
    };
  }
}
