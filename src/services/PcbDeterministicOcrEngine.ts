/**
 * Nexus PCB Deterministic OCR & Grounding Engine
 * 
 * Regra Crítica: OCR de Placa tem prioridade absoluta sobre inferência visual.
 * 
 * Prioridades:
 * CÓDIGO FÍSICO -> MATCH EM BASE -> DOCUMENTAÇÃO -> COMPATIBILIDADE
 * e NUNCA:
 * APARÊNCIA -> MODELO INVENTADO -> FICHA PREENCHIDA
 */

import { TechnicalMarkingClassification } from '../types/nexusAiSpecialist';

export type PcbIdentifierClassification = TechnicalMarkingClassification;

export interface ExtractedPcbToken {
  rawText: string;
  normalizedText: string;
  classification: TechnicalMarkingClassification;
  type?: TechnicalMarkingClassification;
  confidence: 'Alta' | 'Média' | 'Baixa';
  description?: string;
  matchedPartNumber?: string;
  matchedApplication?: string;
  matchedManufacturer?: string;
}

export interface PcbOcrAnalysisResult {
  isPcbImage: boolean;
  extractedIdentifiers: ExtractedPcbToken[];
  modelStatus: 'CONFIRMED' | 'NOT_CONFIRMED' | 'UNCONFIRMED_PCB_APPLICATION';
  possibleBoardIdentification?: string;
  possibleApplianceApplication?: string;
  manufacturerGroup?: string;
  expectedBrands?: string[];
  voltageMarkings?: string[];
  visualSimilarityBlocked: boolean;
  blockedModel?: string;
  blockingReason?: string;
  technicalSummary: string;
}

// Deterministic catalog of known PCB Codes, Part Numbers & Silkscreen markings
interface PcbCatalogEntry {
  patterns: RegExp[];
  partNumber: string;
  boardName: string;
  manufacturer: string;
  brands: string[];
  knownApplications: string[];
  category: string;
  defaultVoltage?: string;
}

const KNOWN_PCB_DATABASE: PcbCatalogEntry[] = [
  {
    patterns: [/07932[-_ ]?024/i, /320053864/i, /MHC10[-_ ]?V1/i, /079675[-_ ]?01/i, /07932/i],
    partNumber: '07932-024 / 320053864',
    boardName: 'Módulo Eletrônico de Potência Frost Free (MHC10-V1)',
    manufacturer: 'Whirlpool S.A. / Diehl Controls',
    brands: ['Consul', 'Brastemp'],
    knownApplications: [
      'Refrigeradores Frost Free Whirlpool (famílias CRM / BRM / BRE)',
      'Módulo de potência de refrigeradores duplex Frost Free'
    ],
    category: 'Refrigerador Frost Free',
    defaultVoltage: '240V / 220V'
  },
  {
    patterns: [/W10531315/i, /W10316677/i, /W10592323/i],
    partNumber: 'W10531315',
    boardName: 'Placa de Controle / Interface Eletrônica',
    manufacturer: 'Whirlpool S.A.',
    brands: ['Brastemp', 'Consul'],
    knownApplications: ['Lavadoras Brastemp Ative / Consul Facilite'],
    category: 'Lavadora de Roupas'
  },
  {
    patterns: [/W10841366/i, /W10850239/i, /W11384211/i],
    partNumber: 'W10841366',
    boardName: 'Placa Principal de Potência e Controle',
    manufacturer: 'Whirlpool S.A.',
    brands: ['Brastemp'],
    knownApplications: ['Lavadoras Brastemp BWK / BWR'],
    category: 'Lavadora de Roupas'
  },
  {
    patterns: [/A99035101/i, /A99035102/i, /70201384/i, /64500000/i],
    partNumber: 'A99035101 / 70201384',
    boardName: 'Placa de Potência / Controle Eletrônico',
    manufacturer: 'Electrolux do Brasil S.A.',
    brands: ['Electrolux'],
    knownApplications: ['Refrigeradores Frost Free Electrolux (DFN, DFX, DF)'],
    category: 'Refrigerador Frost Free'
  },
  {
    patterns: [/A07436001/i, /A13709401/i, /70200676/i],
    partNumber: 'A07436001',
    boardName: 'Placa de Potência Lavadora',
    manufacturer: 'Electrolux do Brasil S.A.',
    brands: ['Electrolux'],
    knownApplications: ['Lavadoras Electrolux (LAC12, LAC13, LES11)'],
    category: 'Lavadora de Roupas'
  },
  {
    patterns: [/EBR73810301/i, /EBR73810304/i, /EBR82230401/i, /EAX64766101/i],
    partNumber: 'EBR73810301',
    boardName: 'Placa Principal / Main Inverter PCB',
    manufacturer: 'LG Electronics',
    brands: ['LG'],
    knownApplications: ['Lava e Seca LG Direct Drive Inverter'],
    category: 'Lava e Seca'
  },
  {
    patterns: [/DC92[-_ ]?00969A/i, /DC92[-_ ]?01435A/i, /DC41[-_ ]?00203B/i],
    partNumber: 'DC92-00969A',
    boardName: 'Placa de Potência / Inverter Controller',
    manufacturer: 'Samsung Electronics',
    brands: ['Samsung'],
    knownApplications: ['Lava e Seca Samsung EcoBubble (WD106, WD856)'],
    category: 'Lava e Seca'
  },
  {
    patterns: [/DA92[-_ ]?00459A/i, /DA41[-_ ]?00651A/i],
    partNumber: 'DA92-00459A',
    boardName: 'Placa Inverter de Refrigerador',
    manufacturer: 'Samsung Electronics',
    brands: ['Samsung'],
    knownApplications: ['Refrigeradores Samsung Digital Inverter'],
    category: 'Refrigerador Inverter'
  },
  {
    patterns: [/7898753560406/i, /77898753560406/i, /TW12HISAS/i],
    partNumber: '7898753560406 (EAN-13)',
    boardName: 'Unidade Evaporadora / Condensadora Split Inverter 12.000 BTU',
    manufacturer: 'Hisense do Brasil',
    brands: ['Hisense'],
    knownApplications: [
      'Ar-Condicionado Hisense Split Inverter 12.000 BTU',
      'Climatização Residencial Hisense Inverter'
    ],
    category: 'Ar Condicionado'
  }
];

export class PcbDeterministicOcrEngine {
  /**
   * Classify a single extracted raw text string
   */
  public static classifyToken(text: string): ExtractedPcbToken {
    const trimmed = (text || '').trim();
    const normalized = trimmed.toUpperCase().replace(/\s+/g, ' ');

    // 0. Frequency Markings (e.g. 50 Hz, 60 Hz, 50/60 Hz, 60Hz)
    if (/^\b(50\/60\s*HZ|60\s*HZ|50\s*HZ)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'FREQUENCY',
        type: 'FREQUENCY',
        confidence: 'Alta',
        description: `Marcação de Frequência de Rede: ${normalized}`
      };
    }

    // 0b. Capacitance Markings (e.g. 15µF, 15uF, 45uF +-5%, 35+5 uF, 250V 15uF)
    if (/^(\d+(\.\d+)?\s*(UF|µF|MFD|PF|NF)(\s*[±+-]\s*\d+%?)?|\d+\s*\+\s*\d+\s*(UF|µF))$/i.test(normalized) || /\b\d+(\.\d+)?\s*(UF|µF)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'CAPACITANCE',
        type: 'CAPACITANCE',
        confidence: 'Alta',
        description: `Marcação de Capacitância Elétrica: ${normalized}`
      };
    }

    // 0c. Resistance / Temperature Sensor Spec (e.g. 10k, 10kΩ, 5k ohm, 2.7k, 500 Ω)
    if (/^(\d+(\.\d+)?\s*(KΩ|KOHM|OHM|Ω|MΩ|R))$/i.test(normalized) || /\b\d+(\.\d+)?\s*(KΩ|KOHM|OHM|Ω)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'RESISTANCE',
        type: 'RESISTANCE',
        confidence: 'Alta',
        description: `Marcação de Resistência Ôhmica / Especificação NTC/PTC: ${normalized}`
      };
    }

    // 0d. Refrigerant Spec (e.g. R134a, R600a, R410A, R32, R22, R290)
    if (/^(R[-_ ]?(134A|600A|410A|32|22|290|404A|407C|507|12|717))$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'REFRIGERANT',
        type: 'REFRIGERANT',
        confidence: 'Alta',
        description: `Fluido Refrigerante de Trabalho: ${normalized}`
      };
    }

    // 0e. Power Spec (e.g. 1/4 HP, 1/3 HP, 1/5 HP, 120W, 1500W, 12000 BTU)
    if (/^(\d+\/\d+\s*(HP|CV)|\d+(\.\d+)?\s*(HP|CV|W|KW|BTU|BTU\/H|CAL))$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'POWER',
        type: 'POWER',
        confidence: 'Alta',
        description: `Marcação de Potência / Capacidade Térmica: ${normalized}`
      };
    }

    // 0f. Current Spec (e.g. 1.5A, 10A, 16A, 0.8A)
    if (/^(\d+(\.\d+)?\s*(A|MA|AMP|AMPERES))$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'CURRENT',
        type: 'CURRENT',
        confidence: 'Alta',
        description: `Marcação de Corrente Elétrica Nominal: ${normalized}`
      };
    }

    // 0g. Pressure Spec (e.g. 28 bar, 150 psi, 0.2 - 10 bar, 3.0 MPa)
    if (/^(\d+(\.\d+)?\s*(BAR|PSI|MPA|KPA)|\d+(\.\d+)?\s*[-–]\s*\d+(\.\d+)?\s*(BAR|PSI|MPA))$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'PRESSURE',
        type: 'PRESSURE',
        confidence: 'Alta',
        description: `Marcação de Pressão de Trabalho / Teste: ${normalized}`
      };
    }

    // 0h. Temperature Spec (e.g. -20°C a 105°C, 25°C)
    if (/^([-+]?\d+(\.\d+)?\s*°?\s*C(\s*(A|\/|-|–)\s*[-+]?\d+(\.\d+)?\s*°?\s*C)?|[-+]?\d+\s*°?C)$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'TEMPERATURE',
        type: 'TEMPERATURE',
        confidence: 'Alta',
        description: `Faixa / Marcação de Temperatura: ${normalized}`
      };
    }

    // 0i. Certifications (e.g. INMETRO, UL, CE, RoHS, VDE, TUV)
    if (/^(INMETRO|UL|CE|ROHS|VDE|TUV|NOM|ANCE|ISO[0-9]+)$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'CERTIFICATION',
        type: 'CERTIFICATION',
        confidence: 'Alta',
        description: `Selo de Certificação Técnica / Segurança: ${normalized}`
      };
    }

    // 1. Voltage Markings
    if (/^\b(240V|220V|127V|110V|120V|100-240V|220-240V|127\/220V|220\s*VAC|240\s*VAC|127\s*VAC|110\s*VAC|12VDC|5VDC|3\.3VDC|AC\s*240V|AC\s*220V|AC\s*127V)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'VOLTAGE_MARKING',
        type: 'VOLTAGE_MARKING',
        confidence: 'Alta',
        description: `Marcação de Tensão Elétrica: ${normalized}`
      };
    }

    // 1b. Standalone Brand Markings
    if (/^(EMBRACO|TECUMSEH|COPELAND|SECOP|JIAXIPERA|GMCC|DANFOSS|BRASTEMP|CONSUL|ELECTROLUX|SAMSUNG|LG|HISENSE|MIDEA|PANASONIC|WHIRLPOOL|BOSCH|PHILCO|DAIKIN|CARRIER|GREE|SPRINGER|FUJITSU|TCL|GE|WEG|EBERLE|KOLBENSCHMIDT|BITZER)$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'BRAND',
        type: 'BRAND',
        confidence: 'Alta',
        description: `Marca / Fabricante Reconhecido: ${normalized}`
      };
    }

    // 2. Date Markings
    if (/^\b(\d{4}[-/.]\d{2}[-/.]\d{2}|\d{2}[-/.]\d{2}[-/.]\d{4}|WK\s*\d{1,2}[-/.]\d{2,4}|\d{2}\/\d{2}|[0-9]{2}[A-Z]{3}[0-9]{2,4})\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'DATE',
        type: 'DATE',
        confidence: 'Alta',
        description: `Marcação de Data / Lote de Produção: ${normalized}`
      };
    }

    // 3. Revision Markings
    if (/^\b(REV[-._\s]?[0-9A-Z]+|VER[-._\s]?[0-9A-Z.]+|V[0-9]+|VERSION\s*[0-9.]+)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'REVISION',
        type: 'REVISION',
        confidence: 'Alta',
        description: `Identificador de Revisão/Versão de Hardware: ${normalized}`
      };
    }

    // 4. Component Markings (ICs, PWM, Relays, etc.)
    if (/^\b(LNK[0-9A-Z]+|TNY[0-9A-Z]+|TOP[0-9A-Z]+|VIPER[0-9A-Z]+|ULN[0-9A-Z]+|KSD[0-9A-Z]+|RELAY|OMRON|HF32F|G5NB)\b/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'COMPONENT_MARKING',
        type: 'UNKNOWN',
        confidence: 'Alta',
        description: `Marcação de Componente Eletrônico / C.I.: ${normalized}`
      };
    }

    // 5. PCB Codes (Silkscreen codes like MHC10-V1, EAX..., DC41..., EBR...)
    if (/^(MHC[0-9]+[-_ ]?[A-Z0-9]*|EAX[0-9]+|DC41[-_ ][0-9A-Z]+|DA41[-_ ][0-9A-Z]+|PCB[-_ ][0-9A-Z]+|BOARD[-_ ][0-9A-Z]+)/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'PCB_CODE',
        type: 'PCB_CODE',
        confidence: 'Alta',
        description: `Código de Circuito Impresso / Silkscreen: ${normalized}`
      };
    }

    // 6. Serial Number / Tracking Codes / Assembly Lots (e.g. TW12HISAS11125007164, SN123456789)
    if (/^(TW|SN|LOT|SER|S\/N)[0-9A-Z]{8,25}$/i.test(normalized) || (/^[A-Z0-9]{15,30}$/i.test(normalized) && /[A-Z]/.test(normalized) && /[0-9]/.test(normalized))) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'SERIAL',
        type: 'SERIAL',
        confidence: 'Alta',
        description: `Código de Rastreabilidade / Número de Série da Etiqueta: ${normalized}`
      };
    }

    // 7. Barcode / EAN-13 / GTIN / Commercial Identifiers (e.g. 7898753560406, 77898753560406)
    if (/^[0-9]{12,14}$/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'PART_NUMBER',
        type: 'PART_NUMBER',
        confidence: 'Alta',
        description: `Código de Barras / Identificador EAN-13 / GTIN: ${normalized}`
      };
    }

    // 8. Model Code format (e.g. BRM44, CRM54, BWK12, LAC12, etc. - 4 to 10 chars max)
    if (/^[A-Z]{2,4}[0-9]{2}[A-Z0-9]{0,5}$/i.test(normalized) && !/^(REV|VER|LNK|TNY|EAX|EBR|MHC|TW12)/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'MODEL_CODE',
        type: 'MODEL_CODE',
        confidence: 'Média',
        description: `Possível Código de Modelo de Equipamento: ${normalized}`
      };
    }

    // 9. Part Numbers (e.g. 07932-024, 320053864, W10531315, A99035101, EBR73810301, DC92-00969A, 079675-01, EGAS 70CLP)
    if (
      /^[0-9]{4,6}[-_][0-9]{2,4}$/i.test(normalized) || // 07932-024 or 079675-01
      /^[0-9]{8,10}$/i.test(normalized) ||              // 320053864
      /^[WA][0-9]{7,9}$/i.test(normalized) ||           // W10531315, A99035101
      /^(EBR|EAX)[0-9]{6,10}$/i.test(normalized) ||     // EBR73810301
      /^(DC|DA)[0-9]{2}[-_][0-9A-Z]{5,7}$/i.test(normalized) || // DC92-00969A
      /^(EGAS|EM2U|EMYE|EMYS|EMIS|FFI|FFU|NB|TP|THB|TSA|AE|AK|AJ|FH)[-_ ]+[0-9]{2,4}[A-Z0-9-]*$/i.test(normalized) || // EGAS 70CLP, EM2U 60CLP
      /^[A-Z]{3,4}\s+[0-9]{2,4}[A-Z0-9-]*$/i.test(normalized) // General Part Number pattern with space (e.g. EGAS 70CLP)
    ) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'PART_NUMBER',
        type: 'PART_NUMBER',
        confidence: 'Alta',
        description: `Código de Peça / Part Number do Fabricante: ${normalized}`
      };
    }

    // 10. OEM Codes / Diehl / Whirlpool internal codes
    if (/^(OEM|DIEHL|BITRON|INVENYS|EMBRACO|SECOP)[-_ ]?[A-Z0-9]+/i.test(normalized)) {
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'OEM_CODE',
        type: 'OEM_CODE',
        confidence: 'Alta',
        description: `Código OEM de Fabricante do Módulo: ${normalized}`
      };
    }

    // 11. Generic or alphanumeric patterns that could be PCB_CODE or PART_NUMBER
    if (/^[A-Z0-9-_./]{4,20}$/i.test(normalized)) {
      if (/[0-9]/.test(normalized) && /[A-Z]/.test(normalized)) {
        return {
          rawText: trimmed,
          normalizedText: normalized,
          classification: 'PCB_CODE',
          type: 'PCB_CODE',
          confidence: 'Média',
          description: `Código Alfanumérico Identificado na Placa: ${normalized}`
        };
      }
      return {
        rawText: trimmed,
        normalizedText: normalized,
        classification: 'PART_NUMBER',
        type: 'PART_NUMBER',
        confidence: 'Média',
        description: `Identificador Numérico da Peça: ${normalized}`
      };
    }

    return {
      rawText: trimmed,
      normalizedText: normalized,
      classification: 'UNKNOWN',
      type: 'UNKNOWN',
      confidence: 'Baixa',
      description: `Texto extraído: ${normalized}`
    };
  }

  /**
   * Scan text or array of extracted OCR tokens, classify them and perform EXACT MATCH against the database.
   */
  public static analyzePcbOcrTokens(extractedTexts: string[]): PcbOcrAnalysisResult {
    const tokens: ExtractedPcbToken[] = [];
    const seen = new Set<string>();

    for (const raw of extractedTexts) {
      if (!raw || !raw.trim()) continue;
      const tok = PcbDeterministicOcrEngine.classifyToken(raw);
      if (!seen.has(tok.normalizedText)) {
        seen.add(tok.normalizedText);
        tokens.push(tok);
      }
    }

    const voltageTokens = tokens.filter(t => t.classification === 'VOLTAGE_MARKING').map(t => t.normalizedText);
    const candidateCodes = tokens.filter(t => t.classification === 'PART_NUMBER' || t.classification === 'PCB_CODE');

    let matchedEntry: PcbCatalogEntry | null = null;

    // Execute Exact Match lookup
    for (const entry of KNOWN_PCB_DATABASE) {
      for (const tok of candidateCodes) {
        const isMatch = entry.patterns.some(p => p.test(tok.normalizedText) || p.test(tok.rawText));
        if (isMatch) {
          matchedEntry = entry;
          tok.matchedPartNumber = entry.partNumber;
          tok.matchedApplication = entry.knownApplications.join('; ');
          tok.matchedManufacturer = entry.manufacturer;
          break;
        }
      }
      if (matchedEntry) break;
    }

    if (matchedEntry) {
      return {
        isPcbImage: true,
        extractedIdentifiers: tokens,
        modelStatus: 'UNCONFIRMED_PCB_APPLICATION',
        possibleBoardIdentification: `${matchedEntry.boardName} (${matchedEntry.partNumber})`,
        possibleApplianceApplication: `Possível aplicação: ${matchedEntry.knownApplications.join(', ')}`,
        manufacturerGroup: matchedEntry.manufacturer,
        expectedBrands: matchedEntry.brands,
        voltageMarkings: voltageTokens.length > 0 ? voltageTokens : (matchedEntry.defaultVoltage ? [matchedEntry.defaultVoltage] : []),
        visualSimilarityBlocked: false,
        technicalSummary: `Análise de Placa Eletrônica (OCR Físico): Códigos identificados [${candidateCodes.map(c => c.normalizedText).join(', ')}]. Possível identificação da placa: ${matchedEntry.boardName}. Aplicação compatível com ${matchedEntry.knownApplications[0]}. O modelo exato do equipamento é 'NOT_CONFIRMED' até a verificação da etiqueta física do gabinete.`
      };
    }

    // If candidate codes exist but no exact match in catalog
    if (candidateCodes.length > 0) {
      const codeList = candidateCodes.map(c => c.normalizedText).join(', ');
      return {
        isPcbImage: true,
        extractedIdentifiers: tokens,
        modelStatus: 'NOT_CONFIRMED',
        possibleBoardIdentification: `Placa Eletrônica / Módulo de Controle (Códigos OCR: ${codeList})`,
        possibleApplianceApplication: `Aplicação a confirmar via catálogo de serviço do fabricante`,
        voltageMarkings: voltageTokens,
        visualSimilarityBlocked: false,
        technicalSummary: `Análise de Placa Eletrônica (OCR Físico): Identificados códigos [${codeList}]. Modelo do gabinete: NOT_CONFIRMED (Pendente de conferência na etiqueta física do equipamento).`
      };
    }

    return {
      isPcbImage: tokens.length > 0,
      extractedIdentifiers: tokens,
      modelStatus: 'NOT_CONFIRMED',
      voltageMarkings: voltageTokens,
      visualSimilarityBlocked: false,
      technicalSummary: 'Nenhum identificador de peça com correspondência definitiva localizado na imagem. Modelo do equipamento permanece NOT_CONFIRMED.'
    };
  }

  /**
   * Hard validation & Anti-Hallucination Barrier
   * If a PCB has physical markings (like 07932-024) and the AI tries to guess an appliance model by visual similarity
   * (e.g. CV5011WG4 or 11kg or R134a 90g) without cabinet label evidence, this blocks and cleans the response.
   */
  public static sanitizeAndEnforceOcrPriority(payload: {
    rawOcrTokens?: string[];
    aiResult: any;
    isImageUpload: boolean;
  }): {
    sanitizedResult: any;
    analysis: PcbOcrAnalysisResult;
  } {
    const { rawOcrTokens = [], aiResult, isImageUpload } = payload;
    const result = { ...(aiResult || {}) };

    // Collect all tokens from input + any OCR codes returned by Gemini
    const allTokens: string[] = [...rawOcrTokens];
    if (result.reverseEngineeringLabel?.codigos_detectados) {
      const parts = String(result.reverseEngineeringLabel.codigos_detectados).split(/[,;|\n]/);
      parts.forEach(p => allTokens.push(p.trim()));
    }
    if (result.extractedPcbTokens && Array.isArray(result.extractedPcbTokens)) {
      result.extractedPcbTokens.forEach((t: any) => {
        if (typeof t === 'string') allTokens.push(t);
        else if (t?.text) allTokens.push(t.text);
      });
    }

    // Run deterministic analysis
    const analysis = PcbDeterministicOcrEngine.analyzePcbOcrTokens(allTokens);

    if (isImageUpload || analysis.isPcbImage) {
      // 1. Check for visual hallucinations to block (e.g. CV5011WG4 on a Whirlpool board, or unevidenced gas/capacity)
      const currentModel = String(result.model || '').toUpperCase().trim();
      const currentDesc = String(result.description || '');
      const currentGeneral = result.generalInfo || {};

      // Check if current model is a known hallucination conflict for this board
      const hasBoardCodes = analysis.extractedIdentifiers.some(
        t => t.classification === 'PART_NUMBER' || t.classification === 'PCB_CODE'
      );

      const isForbiddenCrossModel = currentModel.startsWith('CV') && analysis.expectedBrands?.some(b => b === 'Consul' || b === 'Brastemp');
      const hasHallucinatedSpecs = /11\s*kg/i.test(currentDesc) || /11\s*kg/i.test(currentModel) || /R134a\s*90g/i.test(currentDesc);

      if (hasBoardCodes && (isForbiddenCrossModel || hasHallucinatedSpecs || !result.cabinetLabelConfirmed)) {
        analysis.visualSimilarityBlocked = true;
        analysis.blockedModel = result.model;
        analysis.blockingReason = `Inferência visual bloqueada: O código físico identificado (${analysis.extractedIdentifiers.map(i => i.normalizedText).join(', ')}) tem prioridade sobre similaridade visual. O modelo "${result.model}" foi descartado e definido como NOT_CONFIRMED.`;

        // Override model to NOT_CONFIRMED / Board Identification
        result.model = 'NOT_CONFIRMED';
        result.type = 'Placa Eletrônica / Módulo de Controle';
        
        if (analysis.expectedBrands && analysis.expectedBrands.length > 0) {
          result.brand = analysis.expectedBrands.join(' / ');
        } else if (!result.brand || result.brand === 'Desconhecido') {
          result.brand = 'Multimarcas';
        }

        // Clean out hallucinated cabinet specs
        if (result.generalInfo) {
          result.generalInfo.weight = 'Peso da placa: ~250g a 450g (Gabinete: NOT_CONFIRMED)';
          result.generalInfo.dimensions = 'Dimensões do módulo: Padrão PCB (Gabinete: NOT_CONFIRMED)';
          if (analysis.voltageMarkings && analysis.voltageMarkings.length > 0) {
            result.generalInfo.voltage = analysis.voltageMarkings.join(' / ');
          }
        }

        result.description = `Identificação preliminar baseada em OCR físico de placa de circuito impresso.\n` +
          `• Códigos identificados: ${analysis.extractedIdentifiers.map(i => `${i.classification}: ${i.normalizedText}`).join(' | ')}\n` +
          `• ${analysis.possibleBoardIdentification || 'Módulo Eletrônico'}\n` +
          `• ${analysis.possibleApplianceApplication || 'Aplicação a confirmar'}\n\n` +
          `AVISO TÉCNICO: O modelo exato do eletrodoméstico permanece NOT_CONFIRMED até a conferência visual da etiqueta do gabinete.`;
      }

      // Attach structured PCB analysis to result
      result.pcbOcrExtraction = {
        isPcbImage: true,
        modelStatus: analysis.modelStatus,
        extractedIdentifiers: analysis.extractedIdentifiers,
        possibleBoardIdentification: analysis.possibleBoardIdentification,
        possibleApplianceApplication: analysis.possibleApplianceApplication,
        voltageMarkings: analysis.voltageMarkings,
        visualSimilarityBlocked: analysis.visualSimilarityBlocked,
        blockedModel: analysis.blockedModel,
        blockingReason: analysis.blockingReason
      };

      result.iaSummary = analysis.technicalSummary;
    }

    return {
      sanitizedResult: result,
      analysis
    };
  }
}
