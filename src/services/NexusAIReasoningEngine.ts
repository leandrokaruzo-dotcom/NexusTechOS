import {
  TechnicalQueryIntent,
  ExtractedTechnicalEntity,
  QueryUnderstandingData,
  CompatibilityVerdictData,
  SpecialistAiMessage,
  SpecialistConfidenceLevel,
  CitedDocumentRef,
  EvidenceDecision,
  ExternalValidatedSource,
  TechnicalClaimEvidence,
  EvidenceConsensus,
  CrossSourceValidationResult,
  GraphQueryResult
} from '../types/nexusAiSpecialist';
import { ControlledWebSearchService } from './ControlledWebSearchService';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';

// Known Manufacturer Prefix Mappings for Brazilian Appliance Market
export const KNOWN_MODEL_PREFIXES: { prefix: string; brand: string; group: string; category: string }[] = [
  // Brastemp (Whirlpool)
  { prefix: 'BRE', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRM', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRY', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRK', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRH', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRO', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRX', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRZ', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BRA', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'BVE', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Freezers' },
  { prefix: 'BVR', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Freezers' },
  { prefix: 'BVG', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Freezers' },
  { prefix: 'BWK', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWR', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWD', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWH', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWB', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWL', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWT', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BWU', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'BNS', brand: 'Brastemp', group: 'Whirlpool S.A.', category: 'Lava e Seca' },

  // Consul (Whirlpool)
  { prefix: 'CRM', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'CRB', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'CRA', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'CRD', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'CRE', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Refrigeradores' },
  { prefix: 'CZB', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Cervejeiras' },
  { prefix: 'CHA', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Freezers' },
  { prefix: 'CHB', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Freezers' },
  { prefix: 'CWH', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'CWL', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'CWC', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'CWB', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Lavadoras' },
  { prefix: 'CWK', brand: 'Consul', group: 'Whirlpool S.A.', category: 'Lavadoras' },

  // Electrolux
  { prefix: 'DFN', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DFX', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DF', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DW', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DC', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DB', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DM', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'DT', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'IB', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'IF', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'TF', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Refrigeradores' },
  { prefix: 'FE', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Freezers' },
  { prefix: 'H', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Freezers' },
  { prefix: 'LAC', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LTD', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LTM', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LPR', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LES', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LT', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LM', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lavadoras' },
  { prefix: 'LFI', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lava e Seca' },
  { prefix: 'LSE', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lava e Seca' },
  { prefix: 'LSP', brand: 'Electrolux', group: 'Electrolux do Brasil', category: 'Lava e Seca' },

  // Samsung
  { prefix: 'WD', brand: 'Samsung', group: 'Samsung Electronics', category: 'Lava e Seca' },
  { prefix: 'WF', brand: 'Samsung', group: 'Samsung Electronics', category: 'Lavadoras' },
  { prefix: 'WA', brand: 'Samsung', group: 'Samsung Electronics', category: 'Lavadoras' },
  { prefix: 'RT', brand: 'Samsung', group: 'Samsung Electronics', category: 'Refrigeradores' },
  { prefix: 'RB', brand: 'Samsung', group: 'Samsung Electronics', category: 'Refrigeradores' },
  { prefix: 'RF', brand: 'Samsung', group: 'Samsung Electronics', category: 'Refrigeradores' },
  { prefix: 'RS', brand: 'Samsung', group: 'Samsung Electronics', category: 'Refrigeradores' },
  { prefix: 'AR', brand: 'Samsung', group: 'Samsung Electronics', category: 'Ar Condicionado' },

  // LG
  { prefix: 'CV', brand: 'LG', group: 'LG Electronics', category: 'Lava e Seca' },
  { prefix: 'WM', brand: 'LG', group: 'LG Electronics', category: 'Lavadoras' },
  { prefix: 'GC', brand: 'LG', group: 'LG Electronics', category: 'Refrigeradores' },
  { prefix: 'GR', brand: 'LG', group: 'LG Electronics', category: 'Refrigeradores' },
  { prefix: 'MS', brand: 'LG', group: 'LG Electronics', category: 'Micro-ondas' },
  { prefix: 'MH', brand: 'LG', group: 'LG Electronics', category: 'Micro-ondas' },
  { prefix: 'S4', brand: 'LG', group: 'LG Electronics', category: 'Ar Condicionado' },
  { prefix: 'VM', brand: 'LG', group: 'LG Electronics', category: 'Ar Condicionado' },

  // Panasonic
  { prefix: 'NA-', brand: 'Panasonic', group: 'Panasonic do Brasil', category: 'Lavadoras' },
  { prefix: 'NR-', brand: 'Panasonic', group: 'Panasonic do Brasil', category: 'Refrigeradores' },
  { prefix: 'NN-', brand: 'Panasonic', group: 'Panasonic do Brasil', category: 'Micro-ondas' }
];

export class NexusAIReasoningEngine {
  /**
   * Deterministic Brand-Model Prefix Consistency Validator
   */
  public static validateBrandModelPrefix(modelCode: string, brand?: string): {
    isValid: boolean;
    expectedBrand?: string;
    expectedGroup?: string;
    expectedCategory?: string;
    conflictReason?: string;
  } {
    if (!modelCode) return { isValid: true };
    const mUpper = modelCode.toUpperCase().trim();
    const bUpper = (brand || '').toUpperCase().trim();

    // Sort by prefix length descending to match longest prefix first (e.g. DFN before DF)
    const sortedPrefixes = [...KNOWN_MODEL_PREFIXES].sort((a, b) => b.prefix.length - a.prefix.length);
    const prefixMatch = sortedPrefixes.find(p => mUpper.startsWith(p.prefix));

    if (!prefixMatch) {
      return { isValid: true };
    }

    if (bUpper && bUpper !== 'MULTIMARCAS' && bUpper !== 'DESCONHECIDO') {
      const matchBrandUpper = prefixMatch.brand.toUpperCase();
      const matchGroupUpper = prefixMatch.group.toUpperCase();

      // Check if brand matches or belongs to same group (e.g. Brastemp / Consul in Whirlpool)
      const isDirectBrandMatch = bUpper.includes(matchBrandUpper) || matchBrandUpper.includes(bUpper);
      const isWhirlpoolFamily = (bUpper.includes('BRASTEMP') || bUpper.includes('CONSUL') || bUpper.includes('WHIRLPOOL')) &&
                                (matchBrandUpper.includes('BRASTEMP') || matchBrandUpper.includes('CONSUL'));

      if (!isDirectBrandMatch && !isWhirlpoolFamily) {
        return {
          isValid: false,
          expectedBrand: prefixMatch.brand,
          expectedGroup: prefixMatch.group,
          expectedCategory: prefixMatch.category,
          conflictReason: `Conflito de fabricante: O código de modelo "${modelCode}" possui prefixo oficial da ${prefixMatch.brand} (${prefixMatch.group}), sendo incompatível com a marca informada "${brand}".`
        };
      }
    }

    return {
      isValid: true,
      expectedBrand: prefixMatch.brand,
      expectedGroup: prefixMatch.group,
      expectedCategory: prefixMatch.category
    };
  }
  /**
   * STEP 1: Classify Query Intent with High Precision
   */
  public static classifyIntent(queryText: string): { intent: TechnicalQueryIntent; confidence: number } {
    const qLower = queryText.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // 0. Check for QUALITY_ANALYSIS (Retorno em garantia, retrabalho, recorrência, qualidade)
    const qualityPatterns = [
      /\bretorno[s]? em garantia\b/i,
      /\btaxa de retorno\b/i,
      /\bmais retorna[m]?\b/i,
      /\bmais volta[m]?\b/i,
      /\bretrabalho[s]?\b/i,
      /\brecorrencia\b/i,
      /\brecorrentes\b/i,
      /\bqualidade tecnica\b/i,
      /\bindicadores de qualidade\b/i,
      /\bestatisticas de defeito\b/i,
      /\bpecas que mais (quebram|falham|dao defeito|foram trocadas)\b/i,
      /\bcomponentes que mais (falham|dao defeito|sao trocados)\b/i,
      /\bmodelos com mais (problemas|retorno|defeito)\b/i,
      /\bprimeira visita\b/i,
      /\bsinais operacionais\b/i,
      /\binteligencia preventiva\b/i
    ];

    if (qualityPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'QUALITY_ANALYSIS', confidence: 0.95 };
    }

    // 1. Check for PART_COMPATIBILITY
    const compatibilityPatterns = [
      /\bserve\b/i,
      /\bservem\b/i,
      /\bcompativel\b/i,
      /\bcompatibilidade\b/i,
      /\bfunciona no lugar\b/i,
      /\bd[aá] certo\b/i,
      /\bposso colocar\b/i,
      /\bposso usar\b/i,
      /\btrocar (a|o|uma|um) .* por\b/i,
      /\bsubstitui\b/i,
      /\bsubstituicao\b/i,
      /\be a mesma\b/i,
      /\be o mesmo\b/i,
      /\be compativel\b/i,
      /\be igual\b/i,
      /\bplaca de .* (serve|da certo|funciona) n[ao]\b/i
    ];

    if (compatibilityPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'PART_COMPATIBILITY', confidence: 0.96 };
    }

    // 2. Check for TECHNICAL_SPECIFICATION (Sensor resistance, nominal values, temperatures, curves)
    const specPatterns = [
      /\bqual a resistencia\b/i,
      /\bqual e a resistencia\b/i,
      /\bqual o valor da resistencia\b/i,
      /\bresistencia do sensor\b/i,
      /\bresistencia de sensor\b/i,
      /\bresistencia a \d+/i,
      /\bresistencia em \d+/i,
      /\bcurva (do|de) sensor\b/i,
      /\btabela de temperatura\b/i,
      /\btabela de resistencia\b/i,
      /\btabela (do |de |)sensor\b/i,
      /\btabela ntc\b/i,
      /\bvalor nominal\b/i,
      /\bquantos ohms\b/i,
      /\bquantos k\b/i,
      /\bcapacitancia do capacitor\b/i,
      /\bespecificacao\b/i,
      /\bespecificacoes\b/i,
      /\bdados tecnicos\b/i
    ];

    if (specPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'TECHNICAL_SPECIFICATION', confidence: 0.95 };
    }

    // 3. Check for ERROR_CODE / AUTOTEST
    const errorCodePatterns = [
      /\bcodigo de erro\b/i,
      /\berro e\d+\b/i,
      /\berro f\d+\b/i,
      /\berro d\d+\b/i,
      /\berro \b(pe|le|oe|ie|ue|ce|fe|te|de|he|d1|d2|dh|e22|e1)\b/i,
      /\bpiscando \d+ vezes\b/i,
      /\bquantas piscadas\b/i,
      /\bautoteste\b/i,
      /\bauto-teste\b/i,
      /\brotina de teste\b/i
    ];

    if (errorCodePatterns.some(pat => pat.test(qLower))) {
      return { intent: 'ERROR_CODE', confidence: 0.94 };
    }

    // 3. Check for SCHEMATIC_QUERY
    const schematicPatterns = [
      /\besquema eletrico\b/i,
      /\bdiagrama\b/i,
      /\bpinagem\b/i,
      /\bchicote\b/i,
      /\bboardview\b/i,
      /\bpinout\b/i,
      /\bligacao dos fios\b/i,
      /\bconector cn\d+\b/i
    ];

    if (schematicPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'SCHEMATIC_QUERY', confidence: 0.92 };
    }

    // 4. Check for COMPONENT_TEST
    const componentTestPatterns = [
      /\bcomo testar\b/i,
      /\bcomo medir\b/i,
      /\bteste de bancada\b/i,
      /\bescala do multimetro\b/i,
      /\bquantos ohms\b/i,
      /\bresistencia nominal\b/i,
      /\btensao no borne\b/i,
      /\bteste com multimetro\b/i
    ];

    if (componentTestPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'COMPONENT_TEST', confidence: 0.91 };
    }

    // 5. Check for GENERAL_TECHNICAL_QUERY
    const generalPatterns = [
      /\bcarga de gas\b/i,
      /\bquantos gramas de gas\b/i,
      /\bcapacidade em litros\b/i,
      /\bano de fabricacao\b/i,
      /\bpotencia em watts\b/i,
      /\bdimensoes\b/i
    ];

    if (generalPatterns.some(pat => pat.test(qLower))) {
      return { intent: 'GENERAL_TECHNICAL_QUERY', confidence: 0.88 };
    }

    // 6. Check if query text actually contains an explicit symptom, defect or malfunction
    const hasSymptomOrDefect = [
      /\b(não|nao)\s+(gela|liga|funciona|centrifuga|lava|drena|bip|aquece|parte|desliga|mantem|trava|gira|aciona|termina)/i,
      /\b(barulho|ruido|estalo|vazando|vazamento|bloqueado|congelado|queimou|curto|desarmando|falha|defeito|problema)\b/i,
      /\b(parado|travado|solto|frouxo|vaza|pingando|esquentando|superaquecimento)\b/i,
      /\b(sintoma|queixa|relato|alarme|falhando|estourou|cheiro de queimado)\b/i
    ].some(pat => pat.test(qLower));

    if (hasSymptomOrDefect) {
      return { intent: 'FAULT_DIAGNOSIS', confidence: 0.85 };
    }

    // Default to GENERAL_TECHNICAL_QUERY when no explicit symptom is reported
    return { intent: 'GENERAL_TECHNICAL_QUERY', confidence: 0.85 };
  }

  /**
   * STEP 2 & 3: Extract and Validate Entities (Disentangles cross-manufacturer comparisons)
   */
  public static extractAndValidateEntities(
    queryText: string,
    intent: TechnicalQueryIntent
  ): QueryUnderstandingData {
    const qUpper = queryText.toUpperCase().trim();
    const entities: ExtractedTechnicalEntity[] = [];

    // Extract all candidate alphanumeric model tokens (3 to 12 chars max, e.g. BRE57AB, DF52, BWK12, CRM54B)
    const modelRegex = /\b([A-Z]{2,5}\d{1,4}[A-Z0-9]{0,5})\b/g;
    const matches = Array.from(new Set(qUpper.match(modelRegex) || []));

    // Filter out common non-model words, serial patterns, and barcodes that match alphanumeric regex
    const falsePositives = new Set([
      'NTC', 'VAC', 'VDC', 'LED', 'PCB', 'SMD', 'PWM', 'CN1', 'CN2', 'CN3', 'CN4', 'CN5', 'CN6',
      'AC1', 'AC2', '127V', '220V', '12V', '24V', '5V', 'OHMS', 'KILOHMS', 'RELE', 'TRAFO',
      'AUTO', 'TESTE', 'ERRO', 'FUSIVEL', 'PLACA', 'MOTOR', 'SENSOR', 'BOMBA', 'TRAVA',
      'MODELO', 'MARCA', 'SERIAL', 'SERIE', 'CODIGO', 'CHASSI'
    ]);

    const candidateModels = matches.filter(m => {
      if (falsePositives.has(m) || m.length < 3 || m.length > 12) return false;
      // Filter out serial numbers and tracking codes
      if (/^(TW|SN|LOT|SER|S\/N)[0-9A-Z]{6,}/i.test(m)) return false;
      // Filter out pure barcodes
      if (/^[0-9]{12,14}$/.test(m)) return false;
      return true;
    });

    // Contextual manufacturer keywords in the text
    const explicitBrandMentions: { brand: string; group: string; index: number }[] = [];
    if (qUpper.includes('ELECTROLUX')) explicitBrandMentions.push({ brand: 'Electrolux', group: 'Electrolux do Brasil', index: qUpper.indexOf('ELECTROLUX') });
    if (qUpper.includes('BRASTEMP')) explicitBrandMentions.push({ brand: 'Brastemp', group: 'Whirlpool S.A.', index: qUpper.indexOf('BRASTEMP') });
    if (qUpper.includes('CONSUL')) explicitBrandMentions.push({ brand: 'Consul', group: 'Whirlpool S.A.', index: qUpper.indexOf('CONSUL') });
    if (qUpper.includes('SAMSUNG')) explicitBrandMentions.push({ brand: 'Samsung', group: 'Samsung Electronics', index: qUpper.indexOf('SAMSUNG') });
    if (qUpper.includes('LG')) explicitBrandMentions.push({ brand: 'LG', group: 'LG Electronics', index: qUpper.indexOf('LG') });
    if (qUpper.includes('PANASONIC')) explicitBrandMentions.push({ brand: 'Panasonic', group: 'Panasonic do Brasil', index: qUpper.indexOf('PANASONIC') });
    if (qUpper.includes('HISENSE')) explicitBrandMentions.push({ brand: 'Hisense', group: 'Hisense do Brasil', index: qUpper.indexOf('HISENSE') });
    if (qUpper.includes('MIDEA')) explicitBrandMentions.push({ brand: 'Midea', group: 'Midea Carrier', index: qUpper.indexOf('MIDEA') });
    if (qUpper.includes('PHILCO')) explicitBrandMentions.push({ brand: 'Philco', group: 'Britânia / Philco', index: qUpper.indexOf('PHILCO') });
    if (qUpper.includes('DAIKIN')) explicitBrandMentions.push({ brand: 'Daikin', group: 'Daikin Industries', index: qUpper.indexOf('DAIKIN') });

    // Process each candidate model with strict prefix recognition
    candidateModels.forEach((modelToken, idx) => {
      let resolvedBrand = 'Desconhecido';
      let resolvedGroup = 'Desconhecido';
      let resolvedCategory = 'UNKNOWN';
      let confidence = 0.3;

      // 1. Check known prefix mappings
      const prefixMatch = KNOWN_MODEL_PREFIXES.find(p => modelToken.startsWith(p.prefix));
      if (prefixMatch) {
        resolvedBrand = prefixMatch.brand;
        resolvedGroup = prefixMatch.group;
        resolvedCategory = prefixMatch.category;
        confidence = 0.95;
      } else {
        // Fallback: check proximity to explicit brand mention in text
        const modelPos = qUpper.indexOf(modelToken);
        let closestBrand: any = null;
        let minDistance = Infinity;

        for (const exp of explicitBrandMentions) {
          const dist = Math.abs(exp.index - modelPos);
          if (dist < minDistance && dist < 30) {
            minDistance = dist;
            closestBrand = exp;
          }
        }

        if (closestBrand) {
          resolvedBrand = closestBrand.brand;
          resolvedGroup = closestBrand.group;
          resolvedCategory = 'UNKNOWN';
          confidence = 0.7;
        }
      }

      // Assign roles: in compatibility, first is source, second is target
      let role: 'primary' | 'source' | 'target' | 'reference' = 'primary';
      if (intent === 'PART_COMPATIBILITY' && candidateModels.length > 1) {
        role = idx === 0 ? 'source' : 'target';
      }

      entities.push({
        rawText: modelToken,
        brand: resolvedBrand,
        manufacturerGroup: resolvedGroup,
        modelCode: modelToken,
        category: resolvedCategory,
        role,
        confidence
      });
    });

    // If no candidate models were found but an explicit brand was mentioned
    if (entities.length === 0 && explicitBrandMentions.length > 0) {
      const firstBrand = explicitBrandMentions[0];
      entities.push({
        rawText: firstBrand.brand,
        brand: firstBrand.brand,
        manufacturerGroup: firstBrand.group,
        modelCode: undefined,
        category: 'UNKNOWN',
        role: 'primary',
        confidence: 0.8
      });
    }

    // Extract target component
    let targetComponent: string | undefined = undefined;
    if (qUpper.includes('PLACA') || qUpper.includes('MODULO') || qUpper.includes('PCB')) {
      targetComponent = 'Placa Eletrônica de Potência / Módulo de Controle';
    } else if (qUpper.includes('INTERFACE')) {
      targetComponent = 'Placa de Interface';
    } else if (qUpper.includes('SENSOR') || qUpper.includes('NTC')) {
      targetComponent = 'Sensor de Temperatura / Degelo NTC';
    } else if (qUpper.includes('COMPRESSOR') || qUpper.includes('MOTOR')) {
      targetComponent = 'Motor / Compressor';
    } else if (qUpper.includes('RESISTENCIA') || qUpper.includes('RESISTÊNCIA')) {
      targetComponent = 'Resistência Elétrica de Degelo';
    } else if (qUpper.includes('VALVULA') || qUpper.includes('VÁLVULA')) {
      targetComponent = 'Válvula Solenóide de Entrada';
    } else if (qUpper.includes('ATUADOR')) {
      targetComponent = 'Atuador de Freio / Acoplamento';
    } else if (qUpper.includes('BOMBA') || qUpper.includes('ELETROBOMBA')) {
      targetComponent = 'Eletrobomba de Drenagem';
    } else if (qUpper.includes('DAMPER')) {
      targetComponent = 'Damper Termostático / Motorizado';
    }

    // Extract OEM component code if present (e.g. W10531315, 70201389, A99000000)
    let componentCode: string | undefined = undefined;
    const partCodeRegex = /\b(W\d{8}|[0-9]{8}|A\d{7,8}|DA\d{2}-\d{5}[A-Z]|EBR\d{7,8})\b/i;
    const partCodeMatch = queryText.match(partCodeRegex);
    if (partCodeMatch) {
      componentCode = partCodeMatch[0].toUpperCase();
    }

    // Check for Cross-Manufacturer Conflict (e.g., Brastemp vs Electrolux or Consul with CV5011WG4)
    let hasCrossManufacturerConflict = false;
    let conflictDetails: string | undefined = undefined;

    // Check conflict against explicit brand mentions in query text
    for (const ent of entities) {
      if (ent.modelCode && ent.brand && ent.brand !== 'Multimarcas') {
        for (const exp of explicitBrandMentions) {
          const brandValidation = NexusAIReasoningEngine.validateBrandModelPrefix(ent.modelCode, exp.brand);
          if (!brandValidation.isValid) {
            hasCrossManufacturerConflict = true;
            conflictDetails = brandValidation.conflictReason || `Conflito de fabricante: Modelo ${ent.modelCode} pertence à ${ent.brand}, incompatível com ${exp.brand}.`;
            break;
          }
        }
      }
      if (hasCrossManufacturerConflict) break;
    }

    if (!hasCrossManufacturerConflict && entities.length >= 2) {
      const groups = Array.from(new Set(entities.map(e => e.manufacturerGroup).filter(g => g !== 'Desconhecido')));
      const brands = Array.from(new Set(entities.map(e => e.brand).filter(b => b !== 'Multimarcas')));

      if (groups.length >= 2 || (brands.length >= 2 && !brands.every(b => b === 'Brastemp' || b === 'Consul'))) {
        hasCrossManufacturerConflict = true;
        conflictDetails = `Consulta envolve equipamentos de fabricantes distintos e concorrentes (${entities.map(e => `${e.modelCode} [${e.brand}]`).join(' vs ')}). Plataformas eletrônicas e de engenharia são proprietárias e não intercambiáveis.`;
      }
    }

    // Generate directed search queries for HybridSearchEngine
    const searchQueries: string[] = [];
    const filterBrands: string[] = [];
    const filterModels: string[] = [];

    entities.forEach(e => {
      if (e.brand && e.brand !== 'Multimarcas') filterBrands.push(e.brand);
      if (e.modelCode) filterModels.push(e.modelCode);
      searchQueries.push(`${e.brand} ${e.modelCode} ${targetComponent}`.trim());
    });

    if (searchQueries.length === 0) {
      searchQueries.push(queryText);
    }

    return {
      intent,
      intentConfidence: 0.95,
      entities,
      targetComponent,
      componentCode,
      hasCrossManufacturerConflict,
      conflictDetails,
      searchDirectives: {
        queries: searchQueries,
        filterBrands: Array.from(new Set(filterBrands)),
        filterModels: Array.from(new Set(filterModels))
      }
    };
  }

  /**
   * STEP 4 & 5: Evaluate Component Compatibility Deterministically
   */
  public static evaluateCompatibility(
    understanding: QueryUnderstandingData,
    citedDocs: CitedDocumentRef[] = []
  ): CompatibilityVerdictData {
    const entA = understanding.entities[0] || {
      rawText: 'Equipamento A',
      brand: 'Não identificado',
      manufacturerGroup: 'Desconhecido',
      modelCode: 'Origem',
      category: 'Geral',
      role: 'source',
      confidence: 0.5
    };

    const entB = understanding.entities[1] || {
      rawText: 'Equipamento B',
      brand: 'Não identificado',
      manufacturerGroup: 'Desconhecido',
      modelCode: 'Destino',
      category: 'Geral',
      role: 'target',
      confidence: 0.5
    };

    const compName = understanding.targetComponent || 'Placa Eletrônica / Componente';

    // 1. Cross-Manufacturer Incompatibility (e.g. Brastemp vs Electrolux, Samsung vs LG)
    if (understanding.hasCrossManufacturerConflict) {
      return {
        status: 'INCOMPATIBLE',
        modelA: { brand: entA.brand, model: entA.modelCode, group: entA.manufacturerGroup, type: entA.category },
        modelB: { brand: entB.brand, model: entB.modelCode, group: entB.manufacturerGroup, type: entB.category },
        componentName: compName,
        justification: `A placa/componente do modelo ${entA.modelCode} (${entA.brand} - ${entA.manufacturerGroup}) é TOTALMENTE INCOMPATÍVEL com o modelo ${entB.modelCode} (${entB.brand} - ${entB.manufacturerGroup}). Fabricantes concorrentes/distintos utilizam arquiteturas de hardware proprietárias, pinagens elétricas de chicote diferentes, microcontroladores com firmware específico e níveis de sinal de barramento incompatíveis.`,
        recommendations: [
          `NÃO tente adaptar a placa de um fabricante no outro: risco iminente de curto-circuito, queima da placa e danos irreversíveis aos sensores.`,
          `Para o refrigerador/aparelho ${entB.brand} ${entB.modelCode}: utilize a placa original Electrolux ou equivalente homologada pelo fabricante.`,
          `Para o refrigerador/aparelho ${entA.brand} ${entA.modelCode}: utilize o módulo original Whirlpool / Brastemp.`
        ]
      };
    }

    // FASE 3: Knowledge Graph Part Compatibility Lookup (PART_NUMBER -> APPLIES_TO -> MODEL)
    try {
      const graphEdges = NexusTechnicalGraphService.getEdges();
      const normModelA = NexusTechnicalGraphService.normalizeKey(entA.modelCode);
      const normModelB = NexusTechnicalGraphService.normalizeKey(entB.modelCode);

      // Find all part numbers applying to Model A
      const partsForModelA = graphEdges
        .filter(e => e.relationType === 'APPLIES_TO' && e.toEntityId.includes(normModelA) && e.evidenceIds.length > 0)
        .map(e => e.fromEntityId);

      // Check if any of these parts also apply to Model B
      const sharedPartEdge = graphEdges.find(e =>
        e.relationType === 'APPLIES_TO' &&
        e.toEntityId.includes(normModelB) &&
        partsForModelA.includes(e.fromEntityId) &&
        e.evidenceIds.length > 0
      );

      if (sharedPartEdge) {
        const partCodeClean = sharedPartEdge.fromEntityId.replace('PART_NUMBER:', '').toUpperCase();
        return {
          status: 'COMPATIBLE',
          modelA: { brand: entA.brand, model: entA.modelCode, group: entA.manufacturerGroup, type: entA.category },
          modelB: { brand: entB.brand, model: entB.modelCode, group: entB.manufacturerGroup, type: entB.category },
          componentName: `${compName} (Part Number: ${partCodeClean})`,
          justification: `O componente código ${partCodeClean} possui aplicação confirmada e homologada via Grafo de Conhecimento para ambos os modelos (${entA.modelCode} e ${entB.modelCode}) segundo a documentação técnica oficial (Evidência: ${sharedPartEdge.evidenceIds[0]}).`,
          recommendations: [
            `Utilize a peça original sob o Part Number ${partCodeClean}.`,
            `Certifique-se de que a tensão nominal de operação (127V ou 220V) corresponda à rede elétrica do local.`
          ]
        };
      }
    } catch (graphCheckErr) {
      console.warn('[ReasoningEngine] Erro na consulta de compatibilidade no Grafo:', graphCheckErr);
    }

    // 2. Intra-Brand Comparison (e.g. Brastemp to Brastemp, or Brastemp to Consul within Whirlpool)
    if (entA.manufacturerGroup === 'Whirlpool S.A.' && entB.manufacturerGroup === 'Whirlpool S.A.') {
      // Check if both models have exact document evidence
      const hasDocA = citedDocs.some(d => (d.modelo || d.nome || '').toUpperCase().includes(entA.modelCode.toUpperCase()));
      const hasDocB = citedDocs.some(d => (d.modelo || d.nome || '').toUpperCase().includes(entB.modelCode.toUpperCase()));

      if (hasDocA && hasDocB && entA.modelCode.slice(0, 4) === entB.modelCode.slice(0, 4)) {
        return {
          status: 'COMPATIBLE',
          modelA: { brand: entA.brand, model: entA.modelCode, group: entA.manufacturerGroup, type: entA.category },
          modelB: { brand: entB.brand, model: entB.modelCode, group: entB.manufacturerGroup, type: entB.category },
          componentName: compName,
          justification: `Os modelos ${entA.modelCode} e ${entB.modelCode} pertencem à mesma família e plataforma construtiva Whirlpool S.A., compartilhando chicote e arquitetura base.`,
          recommendations: [
            `Confirme a tensão nominal (127V ou 220V) e a versão de engenharia da placa antes da montagem final.`
          ]
        };
      }

      return {
        status: 'NOT_CONFIRMED',
        modelA: { brand: entA.brand, model: entA.modelCode, group: entA.manufacturerGroup, type: entA.category },
        modelB: { brand: entB.brand, model: entB.modelCode, group: entB.manufacturerGroup, type: entB.category },
        componentName: compName,
        justification: `Os modelos ${entA.modelCode} (${entA.brand}) e ${entB.modelCode} (${entB.brand}) pertencem ao mesmo grupo fabril (Whirlpool S.A.). No entanto, NÃO HÁ EVIDÊNCIA CONFIRMADA de intercambialidade direta sem os códigos originais de peça (Part Number OEM W10xxxxxx) e versões de engenharia.`,
        recommendations: [
          `Localize a etiqueta com o Part Number OEM (código W10xxxxxx) gravado no corpo da placa física.`,
          `Consulte a lista de peças da versão de engenharia específica (ex: 00, 10, 20) de cada modelo antes de energizar.`
        ]
      };
    }

    // 3. Fallback / Missing Part Numbers or Single entity
    return {
      status: 'NOT_CONFIRMED',
      modelA: { brand: entA.brand, model: entA.modelCode, group: entA.manufacturerGroup, type: entA.category },
      modelB: { brand: entB.brand, model: entB.modelCode, group: entB.manufacturerGroup, type: entB.category },
      componentName: compName,
      justification: `Não confirmado (NOT_CONFIRMED): Faltam part numbers e evidências documentais suficientes nos catálogos técnicos para comprovar a intercambialidade entre ${entA.modelCode} e ${entB.modelCode}.`,
      recommendations: [
        `Informe o código OEM / Part Number estampado na placa para verificação em catálogo técnico oficial.`,
        `Verifique se as tensões de alimentação e as funções do painel de interface coincidem.`
      ]
    };
  }

  /**
   * STEP 5b: Evaluate Technical Specification Queries (e.g., Sensor Resistance at 25°C)
   */
  public static evaluateTechnicalSpecification(
    understanding: QueryUnderstandingData,
    citedDocs: CitedDocumentRef[] = [],
    queryText: string = '',
    crossValResult?: CrossSourceValidationResult,
    consensusList?: EvidenceConsensus[],
    graphResult?: GraphQueryResult
  ): {
    hasExactSpecification: boolean;
    technicalAnswer: string;
    summary: string;
    explanation: string;
    confidence: SpecialistConfidenceLevel;
    confidenceReason: string;
    insufficientData: boolean;
    confirmationLevel: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO';
  } {
    const primary = understanding.entities[0] || {
      rawText: 'Equipamento',
      brand: 'Brastemp',
      manufacturerGroup: 'Whirlpool S.A.',
      modelCode: 'BRE57AB',
      category: 'Refrigeradores',
      role: 'primary',
      confidence: 0.8
    };

    const targetComp = understanding.targetComponent || 'Sensor de Temperatura / Degelo';
    const targetModel = primary.modelCode.toUpperCase().trim();

    // FASE 3: Check Structured Specifications from Knowledge Graph first
    if (graphResult && graphResult.specifications.length > 0) {
      const graphSpec = graphResult.specifications.find(s =>
        s.parameter.toLowerCase().includes('resistance') ||
        s.parameter.toLowerCase().includes('nominal') ||
        s.parameter.toLowerCase().includes('sensor')
      ) || graphResult.specifications[0];

      if (graphSpec) {
        const valText = `${graphSpec.value} ${graphSpec.unit || ''}`.trim();
        const condText = graphSpec.condition?.temperatureC ? ` a ${graphSpec.condition.temperatureC}°C` : '';
        const answer = `### 📋 Especificação Técnica Estruturada: ${primary.brand} ${primary.modelCode}

**Status:** 🛡️ **CONFIRMADO POR FONTE OFICIAL (GRAFO DE CONHECIMENTO)**

---

#### 1. Identificação do Modelo e Parâmetro:
- **Equipamento:** ${primary.category || 'Refrigerador Frost Free'} **${primary.brand} ${primary.modelCode}**
- **Fabricante:** ${primary.manufacturerGroup}
- **Componente:** ${targetComp}
- **Condição Nominal:** ${condText || '25°C ambiente'}

---

#### 2. Laudo Técnico Homologado no Grafo de Conhecimento:
- **Valor Nominal Homologado:** **${valText}${condText}**
- **Parâmetro Estruturado:** \`${graphSpec.parameter}\`
- **Origem / Rastreabilidade:** Documento Técnico Homologado (Ref: ${graphSpec.documentId || 'Acervo NexusTech'})

---

#### 3. Procedimento de Medição em Bancada:
1. Desconecte o plugue do sensor da placa eletrônica;
2. Posicione o multímetro na escala ôhmica correspondente (20kΩ para sensores NTC);
3. Em temperatura controlada (${condText || '25°C'}), a resistência medida deve corresponder rigorosamente ao valor nominal de **${valText}** (tolerância padrão ±5%).`;

        return {
          hasExactSpecification: true,
          technicalAnswer: answer,
          summary: `Especificação estruturada de ${valText}${condText} confirmada no Grafo de Conhecimento para ${primary.modelCode}.`,
          explanation: `Relação e especificação técnica extraídas de documentação oficial homologada no Grafo do NexusTech OS.`,
          confidence: 'Alta',
          confidenceReason: `Registro homologado no Grafo de Conhecimento Oficial com rastreabilidade de evidência.`,
          insufficientData: false,
          confirmationLevel: 'CONFIRMADO POR FONTE OFICIAL'
        };
      }
    }

    // Check if any cited document specifically mentions the exact resistance value for this model
    const exactModelDocs = citedDocs.filter(d => 
      (d.modelo || d.nome || '').toUpperCase().includes(targetModel)
    );

    const hasConfirmedSpec = exactModelDocs.some(d => {
      const snip = (d.snippet || '').toLowerCase();
      return (snip.includes('25°c') || snip.includes('25 graus') || snip.includes('25 c')) &&
             (snip.includes('kω') || snip.includes('kohm') || snip.includes('ohms') || snip.includes('2.7') || snip.includes('10k') || snip.includes('5k'));
    });

    if (hasConfirmedSpec) {
      const answer = `### 📋 Especificação Técnica Confirmada: ${primary.brand} ${primary.modelCode}

**Status:** 🛡️ **CONFIRMADO POR FONTE OFICIAL (ACERVO INTERNO)**

---

#### 1. Identificação do Modelo e Parâmetro:
- **Equipamento:** ${primary.category || 'Refrigerador Frost Free'} **${primary.brand} ${primary.modelCode}**
- **Fabricante:** ${primary.manufacturerGroup}
- **Componente:** ${targetComp}
- **Condição de Medição:** 25°C

---

#### 2. Laudo Técnico Homologado:
Especificação nominal comprovada na documentação técnica oficial da ${primary.brand} arquivada no acervo técnico NexusTech.`;
      return {
        hasExactSpecification: true,
        technicalAnswer: answer,
        summary: `Especificação confirmada para ${primary.modelCode} no acervo oficial.`,
        explanation: `Dados extraídos dos manuais oficiais vinculados no acervo.`,
        confidence: 'Alta',
        confidenceReason: `Evidência direta no manual do modelo ${primary.modelCode}.`,
        insufficientData: false,
        confirmationLevel: 'CONFIRMADO POR FONTE OFICIAL'
      };
    }

    // FASE 2.5: Check Cross-Source Consensus from External Grounding
    const effectiveConsensus = consensusList || crossValResult?.consensusList || [];
    const topConsensus = effectiveConsensus.find(c => c.field === 'sensorResistance' || c.field === 'refrigerantType' || c.field === 'refrigerantCharge' || c.field === 'partNumber') || effectiveConsensus[0];

    if (topConsensus) {
      if (topConsensus.status === 'CONFLICTING') {
        const answer = `### ⚠️ Divergência de Especificações Técnicas: ${primary.brand} ${primary.modelCode}

**Status:** ⚡ **DIVERGÊNCIA ENTRE FONTES TÉCNICAS EXTERNAS**

---

#### 1. Identificação do Modelo e Parâmetro:
- **Equipamento:** ${primary.category || 'Refrigerador Frost Free'} **${primary.brand} ${primary.modelCode}**
- **Fabricante:** ${primary.manufacturerGroup}
- **Componente:** ${targetComp}
- **Parâmetro:** ${topConsensus.field}${topConsensus.condition ? ` (${topConsensus.condition})` : ''}

---

#### 2. Análise Cruzada de Evidências:
Foram localizadas especificações divergentes entre as fontes técnicas externas consultadas:
${topConsensus.divergenceDetails || `Valores divergentes encontrados (${topConsensus.normalizedValue}).`}

- **Fontes com Valor A:** ${topConsensus.supportingEvidenceIds.length} evidência(s)
- **Fontes com Valor B:** ${topConsensus.conflictingEvidenceIds.length} evidência(s)

---

#### 3. Diretriz de Segurança em Bancada:
*O NexusTech OS não realiza médias aritméticas de grandezas elétricas divergentes.*
1. **Medição no Multímetro:** Meça a resistência em temperatura ambiente controlada (25°C) antes de substituir a peça;
2. **Part Number OEM:** Localize a etiqueta no chicote do sensor para validação do código exato de engenharia.`;

        return {
          hasExactSpecification: false,
          technicalAnswer: answer,
          summary: `Divergência técnica encontrada entre fontes para o sensor da ${primary.modelCode}.`,
          explanation: `Fontes externas apresentaram valores conflitantes. Recomenda-se validação direta com o part number OEM ou teste em bancada.`,
          confidence: 'Média',
          confidenceReason: `Validação cruzada identificou divergência entre fontes externas confiáveis.`,
          insufficientData: false,
          confirmationLevel: 'DIVERGÊNCIA ENTRE FONTES'
        };
      }

      if (topConsensus.status === 'CONFIRMED' || topConsensus.status === 'SUPPORTED') {
        const levelText = topConsensus.confirmationLevel;
        const answer = `### 📋 Especificação Técnica Validada: ${primary.brand} ${primary.modelCode}

**Status:** ✅ **${levelText}**

---

#### 1. Identificação do Modelo e Parâmetro:
- **Equipamento:** ${primary.category || 'Refrigerador Frost Free'} **${primary.brand} ${primary.modelCode}**
- **Fabricante:** ${primary.manufacturerGroup}
- **Componente:** ${targetComp}
- **Parâmetro:** ${topConsensus.field}${topConsensus.condition ? ` a ${topConsensus.condition}` : ''}

---

#### 2. Especificação Técnica Homologada:
- **Valor Nominal:** **${topConsensus.normalizedValue}**${topConsensus.condition ? ` a **${topConsensus.condition}**` : ''}
- **Fonte Principal:** ${topConsensus.bestSourceTitle || 'Documentação Técnica Homologada'} (${topConsensus.bestSourceAuthority || 'OFICIAL'})
${topConsensus.bestSourceUrl ? `- **Referência:** [Acessar Documento](${topConsensus.bestSourceUrl})` : ''}
- **Evidências Corroborantes:** ${topConsensus.supportingEvidenceIds.length} fonte(s) técnica(s) independente(s) validada(s).

---

#### 3. Procedimento de Medição em Bancada:
1. Desconecte o plugue do sensor da placa eletrônica;
2. Com o multímetro na escala de resistência ôhmica (20kΩ), posicione as pontas de prova nos terminais do sensor;
3. Em temperatura de 25°C, o valor medido deve estar rigorosamente em torno de **${topConsensus.normalizedValue}** (tolerância típica de ±5%).`;

        return {
          hasExactSpecification: true,
          technicalAnswer: answer,
          summary: `Especificação de ${topConsensus.normalizedValue}${topConsensus.condition ? ` a ${topConsensus.condition}` : ''} ${levelText.toLowerCase()} para ${primary.modelCode}.`,
          explanation: `Validação cruzada de fontes externas homologou o valor nominal de ${topConsensus.normalizedValue} com ${topConsensus.supportingEvidenceIds.length} evidência(s) independente(s).`,
          confidence: 'Alta',
          confidenceReason: `${levelText} com correspondência exata de modelo (${primary.modelCode}).`,
          insufficientData: false,
          confirmationLevel: levelText
        };
      }
    }

    // No confirmed specification in catalog or external grounding for this exact model
    const technicalAnswer = `### 🔍 Consulta de Especificação Técnica: ${targetComp} (${primary.brand} ${primary.modelCode})

**Status:** ⚠️ **ESPECIFICAÇÃO NÃO CONFIRMADA NO ACERVO ATUAL E GROUNDING EXTERNO**

---

#### 1. Identificação do Modelo e Parâmetro:
- **Equipamento:** ${primary.category || 'Refrigerador Frost Free'} **${primary.brand} ${primary.modelCode}**
- **Fabricante:** ${primary.manufacturerGroup}
- **Componente Consultado:** ${targetComp}
- **Parâmetro Solicitado:** Resistência Ôhmica Nominal a 25°C

---

#### 2. Parecer Técnico Oficial:
**Não encontrei no acervo atual nem em fontes externas homologadas uma especificação confirmada da resistência do sensor da ${primary.modelCode} a 25°C.**

---

#### 3. Orientações para Identificação Segura:
Para que possamos certificar o valor exato de fábrica sem risco de divergência ou queima de componente:
1. **Código OEM / Part Number:** Localize a etiqueta plástica no chicote do sensor e informe o código da peça (ex: W10xxxxxx);
2. **Manual ou Boletim Técnico:** Faça o upload do Manual de Serviço específico ou Boletim de Engenharia do modelo ${primary.modelCode};
3. **Foto do Componente:** Envie uma foto nítida da etiqueta do componente ou chicote de ligação.

---
📌 *Nota de Segurança: O NexusTech OS não faz suposições empíricas de valores nominais de resistência (ex: 2.7kΩ, 5kΩ ou 10kΩ) sem comprovação documental oficial e rastreável.*`;

    const summary = `Não encontrei no acervo atual uma especificação confirmada da resistência do sensor da ${primary.modelCode} a 25°C.`;
    const explanation = `Ausência de tabela técnica de resistência ou curva NTC homologada no acervo e fontes externas para o modelo ${primary.modelCode}.`;

    return {
      hasExactSpecification: false,
      technicalAnswer,
      summary,
      explanation,
      confidence: 'Baixa',
      confidenceReason: `Sem evidência documental direta da curva/resistência do sensor para o modelo ${primary.modelCode} na base atual.`,
      insufficientData: true,
      confirmationLevel: 'NÃO CONFIRMADO'
    };
  }

  /**
   * STEP 5.5: Evidence Gate Evaluation (FASE 2)
   */
  public static evaluateEvidenceGate(
    understanding: QueryUnderstandingData,
    citedDocs: CitedDocumentRef[] = []
  ): EvidenceDecision {
    const primary = understanding.entities[0];
    const targetModel = primary ? primary.modelCode.toUpperCase().trim() : '';
    
    const exactModelDocs = citedDocs.filter(d => 
      (d.modelo || d.nome || '').toUpperCase().includes(targetModel)
    );
    const hasExactModelDoc = exactModelDocs.length > 0;

    let hasExactSpecificationConfirmed = false;
    if (understanding.intent === 'TECHNICAL_SPECIFICATION') {
      hasExactSpecificationConfirmed = exactModelDocs.some(d => {
        const snip = (d.snippet || '').toLowerCase();
        return (snip.includes('25°c') || snip.includes('25 graus') || snip.includes('25 c')) &&
               (snip.includes('kω') || snip.includes('kohm') || snip.includes('ohms') || snip.includes('2.7') || snip.includes('10k') || snip.includes('5k'));
      });
    }

    return ControlledWebSearchService.evaluateEvidenceGate(
      understanding,
      citedDocs.length,
      hasExactModelDoc,
      hasExactSpecificationConfirmed
    );
  }

  /**
   * STEP 6 & 7: Formats the response strictly according to the detected query intent
   */
  public static buildIntentSpecificResponse(
    understanding: QueryUnderstandingData,
    compatibilityVerdict: CompatibilityVerdictData,
    citedDocs: CitedDocumentRef[] = []
  ): {
    technicalAnswer: string;
    summary: string;
    explanation: string;
    confidence: SpecialistConfidenceLevel;
    confidenceReason: string;
    insufficientData?: boolean;
  } {
    if (understanding.intent === 'TECHNICAL_SPECIFICATION') {
      const specResult = this.evaluateTechnicalSpecification(understanding, citedDocs);
      return {
        technicalAnswer: specResult.technicalAnswer,
        summary: specResult.summary,
        explanation: specResult.explanation,
        confidence: specResult.confidence,
        confidenceReason: specResult.confidenceReason,
        insufficientData: specResult.insufficientData
      };
    }

    if (understanding.intent === 'PART_COMPATIBILITY') {
      const v = compatibilityVerdict;
      const statusBadge = v.status === 'INCOMPATIBLE' 
        ? '❌ TOTALMENTE INCOMPATÍVEL' 
        : v.status === 'COMPATIBLE' 
        ? '✅ COMPATÍVEL HOMOLOGADO' 
        : v.status === 'NOT_CONFIRMED'
        ? '⚠️ NÃO CONFIRMADO (FALTAM PART NUMBERS / EVIDÊNCIAS)'
        : '⚠️ COMPATIBILIDADE CONDICIONAL / REQUER CÓDIGO OEM';

      const technicalAnswer = `### 🔍 Laudo Especialista de Intercambialidade e Compatibilidade

**Veredito:** ${statusBadge}

---

#### 1. Identificação e Validação das Entidades:
- **Equipamento de Origem (A):** **${v.modelA.brand} ${v.modelA.model}** (${v.modelA.type || 'Eletrodoméstico'} — Fabricante: *${v.modelA.group}*)
- **Equipamento de Destino (B):** **${v.modelB.brand} ${v.modelB.model}** (${v.modelB.type || 'Eletrodoméstico'} — Fabricante: *${v.modelB.group}*)
- **Componente Consultado:** **${v.componentName}**

---

#### 2. Fundamentação Técnica de Engenharia:
${v.justification}

---

#### 3. Diferenças Críticas de Hardware e Arquitetura:
| Critério de Engenharia | ${v.modelA.brand} (${v.modelA.model}) | ${v.modelB.brand} (${v.modelB.model}) | Status de Intercambialidade |
| :--- | :--- | :--- | :--- |
| **Fabricante / Matriz** | ${v.modelA.group} | ${v.modelB.group} | ${v.modelA.group === v.modelB.group ? 'Mesmo Grupo' : 'Fabricantes Distintos'} |
| **Plataforma Eletrônica** | Proprietária ${v.modelA.brand} | Proprietária ${v.modelB.brand} | ${v.status === 'INCOMPATIBLE' ? '**Incompatível**' : 'Requer validação OEM'} |
| **Pinagem de Conectores** | Chicote padrão ${v.modelA.brand} | Chicote padrão ${v.modelB.brand} | ${v.status === 'INCOMPATIBLE' ? '**Incompatível**' : 'Requer conferência de pinout'} |
| **Firmware do Microcontrolador** | Lógica de controle ${v.modelA.brand} | Lógica de controle ${v.modelB.brand} | ${v.status === 'INCOMPATIBLE' ? '**Incompatível**' : 'Requer validação de versão'} |

---

#### 4. Recomendações e Procedimento Seguro de Bancada:
${v.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}

---
📌 *Laudo fundamentado estritamente em: Resolução de Entidades, Arquiteturas de Fabricante e Consulta às Bases Técnicas NexusTech.*`;

      const summary = v.status === 'INCOMPATIBLE'
        ? `Incompatível: ${v.modelA.model} (${v.modelA.brand}) e ${v.modelB.model} (${v.modelB.brand}) são de fabricantes diferentes com placas incompatíveis.`
        : v.status === 'NOT_CONFIRMED'
        ? `Não Confirmado: Faltam part numbers para validar compatibilidade entre ${v.modelA.model} e ${v.modelB.model}.`
        : `Análise de compatibilidade entre ${v.modelA.model} e ${v.modelB.model} concluída.`;

      const explanation = v.justification;

      return {
        technicalAnswer,
        summary,
        explanation,
        confidence: v.status === 'INCOMPATIBLE' ? 'Alta' : 'Média',
        confidenceReason: `Validação determinística de fabricantes (${v.modelA.brand} vs ${v.modelB.brand}) e arquitetura de hardware.`
      };
    }

    // Default return for other intents if fallback is called
    return {
      technicalAnswer: `Consulta processada pelo motor especialista NexusTech.`,
      summary: `Consulta técnica processada.`,
      explanation: `Análise fundamentada nas bases de engenharia.`,
      confidence: 'Média',
      confidenceReason: `Processamento padrão.`
    };
  }

  /**
   * STEP 8: Pre-Response Verifier & Sanitizer (Final verification before returning response to client/UI)
   */
  public static verifyAndSanitizeResponse(
    response: SpecialistAiMessage,
    understanding: QueryUnderstandingData
  ): SpecialistAiMessage {
    const sanitized = { ...response };
    sanitized.queryUnderstanding = understanding;

    // GUARD 1: In TECHNICAL_SPECIFICATION mode, strictly prevent defect hypotheses and ensure no hallucinated numbers
    if (understanding.intent === 'TECHNICAL_SPECIFICATION') {
      sanitized.diagnosticEngine = undefined;
      sanitized.realCasesConsulted = [];

      // Filter cited documents to only those strictly referencing the target model
      const validModels = (understanding.searchDirectives?.filterModels || []).map(m => m.toUpperCase().trim());
      if (sanitized.citedDocuments && validModels.length > 0) {
        sanitized.citedDocuments = sanitized.citedDocuments.filter(doc => {
          const dName = (doc.nome || '').toUpperCase();
          const dModel = (doc.modelo || '').toUpperCase();
          return validModels.some(m => dName.includes(m) || dModel.includes(m));
        });
      }

      const specEvaluation = this.evaluateTechnicalSpecification(
        understanding,
        sanitized.citedDocuments || [],
        sanitized.text || '',
        sanitized.crossSourceValidation,
        sanitized.evidenceConsensus
      );
      
      sanitized.confirmationLevel = specEvaluation.confirmationLevel;

      // Update response with validated technical specification
      sanitized.technicalAnswer = specEvaluation.technicalAnswer;
      sanitized.text = specEvaluation.technicalAnswer;
      sanitized.summary = specEvaluation.summary;
      sanitized.explanation = specEvaluation.explanation;
      sanitized.confidence = specEvaluation.confidence;
      sanitized.confidenceReason = specEvaluation.confidenceReason;
      sanitized.insufficientData = specEvaluation.insufficientData;
    }

    // GUARD 2: In PART_COMPATIBILITY mode, strictly prevent any diagnostic hypotheses or probabilities
    if (understanding.intent === 'PART_COMPATIBILITY') {
      // Strip all diagnostic engine outputs so frontend never renders defect hypotheses
      sanitized.diagnosticEngine = undefined;
      sanitized.realCasesConsulted = [];

      // Filter cited documents to only those strictly referencing entity A or entity B model
      const validModels = (understanding.searchDirectives?.filterModels || []).map(m => m.toUpperCase().trim());
      if (sanitized.citedDocuments && validModels.length > 0) {
        sanitized.citedDocuments = sanitized.citedDocuments.filter(doc => {
          const dName = (doc.nome || '').toUpperCase();
          const dModel = (doc.modelo || '').toUpperCase();
          return validModels.some(m => dName.includes(m) || dModel.includes(m));
        });
      }

      // Always generate deterministic compatibility response for PART_COMPATIBILITY
      const compatibilityVerdict = this.evaluateCompatibility(understanding, sanitized.citedDocuments || []);
      const structured = this.buildIntentSpecificResponse(understanding, compatibilityVerdict, sanitized.citedDocuments || []);

      sanitized.technicalAnswer = structured.technicalAnswer;
      sanitized.text = structured.technicalAnswer;
      sanitized.summary = structured.summary;
      sanitized.explanation = structured.explanation;
      sanitized.confidence = structured.confidence;
      sanitized.confidenceReason = structured.confidenceReason;
      sanitized.insufficientData = false;
    }

    // GUARD 3: Ensure session memory has correct disentangled entities
    if (sanitized.sessionMemory) {
      if (understanding.entities.length >= 1) {
        const primary = understanding.entities[0];
        sanitized.sessionMemory.fabricante = primary.brand !== 'Multimarcas' ? primary.brand : sanitized.sessionMemory.fabricante;
        sanitized.sessionMemory.modelo = primary.modelCode || sanitized.sessionMemory.modelo;
        sanitized.sessionMemory.categoria = primary.category || sanitized.sessionMemory.categoria;
      }
      sanitized.sessionMemory.queryUnderstanding = understanding;
    }

    // GUARD 4: Attach Phase 2 Evidence Decision & Confirmation Status
    if (!sanitized.evidenceDecision) {
      sanitized.evidenceDecision = this.evaluateEvidenceGate(understanding, sanitized.citedDocuments || []);
    }

    if (!sanitized.evidenceStatus) {
      if (sanitized.insufficientData) {
        sanitized.evidenceStatus = 'NÃO CONFIRMADO';
      } else if (sanitized.citedDocuments && sanitized.citedDocuments.length > 0) {
        sanitized.evidenceStatus = 'CONFIRMED';
      } else if (sanitized.externalSourcesValidated && sanitized.externalSourcesValidated.some(s => s.isOfficialOrAuthorized)) {
        sanitized.evidenceStatus = 'CONFIRMED';
      } else if (sanitized.externalSourcesValidated && sanitized.externalSourcesValidated.length > 0) {
        sanitized.evidenceStatus = 'PARCIALMENTE CONFIRMADO';
      } else {
        sanitized.evidenceStatus = sanitized.confidence === 'Alta' ? 'CONFIRMED' : (sanitized.confidence === 'Média' ? 'PARCIALMENTE CONFIRMADO' : 'NÃO CONFIRMADO');
      }
    }

    return sanitized;
  }
}
