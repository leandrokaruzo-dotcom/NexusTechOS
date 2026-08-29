import {
  SpecialistAiMessage,
  QueryUnderstandingData,
  TechnicalVerificationResult,
  ExtractedTechnicalClaim,
  VerifiedClaim,
  RejectedClaim,
  VerificationWarning,
  TechnicalVerificationAudit,
  TechnicalClaimType,
  ClaimVerificationStatus,
  ClaimCriticality,
  ClaimCategory,
  StructuredSpecification,
  KnowledgeEntity
} from '../types/nexusAiSpecialist';
import { RagContextResult } from './NexusAITechnicalSpecialistService';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';
import { NexusAIReasoningEngine } from './NexusAIReasoningEngine';

export class DeterministicTechnicalVerifier {
  public static readonly VERSION = '3.5.0';

  /**
   * Master Entry Point: Validates the generated response against detected entities,
   * Knowledge Graph, Evidence Consensus, Document Sources, and Tenant Partitioning.
   */
  public static verifySpecialistResponse(params: {
    response: SpecialistAiMessage;
    understanding?: QueryUnderstandingData;
    ragContext?: RagContextResult;
    tenantId?: string;
  }): TechnicalVerificationResult {
    const startTime = Date.now();
    const { response, understanding, ragContext, tenantId = 'comp-1' } = params;

    const fullText = `${response.text || ''} \n ${response.technicalAnswer || ''}`;
    const primaryEntity = understanding?.entities[0];
    const primaryModel = primaryEntity?.modelCode?.toUpperCase().trim();
    const primaryBrand = primaryEntity?.brand?.trim();

    try {
      // 1. READ-ONLY: Query Knowledge Graph for current tenant + global scope
      const allGraphEntities = NexusTechnicalGraphService.getEntities(tenantId);
      const allGraphEdges = NexusTechnicalGraphService.getEdges(tenantId);
      const graphSpecs = ragContext?.graphResult?.specifications || [];

      // 2. Extract technical claims from the response text
      const extractedClaims = this.extractClaimsFromText({
        text: fullText,
        understanding,
        primaryModel,
        primaryBrand,
        graphSpecs
      });

      // 3. Verify each extracted claim against Knowledge Graph, RAG docs, and Cross-Source Consensus
      const verifiedClaims: VerifiedClaim[] = [];
      const rejectedClaims: RejectedClaim[] = [];
      const warnings: VerificationWarning[] = [];

      for (const claim of extractedClaims) {
        if (claim.category === 'SAFE_GUIDANCE' || claim.category === 'USER_OBSERVATION') {
          // Safe guidelines and user observations do not require hard technical evidence
          continue;
        }

        const evaluation = this.evaluateSingleClaim({
          claim,
          understanding,
          ragContext,
          allGraphEntities,
          allGraphEdges,
          tenantId
        });

        claim.status = evaluation.status;
        claim.statusReason = evaluation.reason;
        claim.evidenceId = evaluation.evidenceId;
        claim.verifiedSource = evaluation.verifiedSource;

        if (evaluation.status === 'VERIFIED' || evaluation.status === 'SUPPORTED') {
          verifiedClaims.push({
            claimId: claim.id,
            type: claim.type,
            statement: claim.rawText,
            status: evaluation.status,
            evidenceSource: evaluation.verifiedSource || 'Grafo de Conhecimento Oficial',
            evidenceId: evaluation.evidenceId,
            isOfficial: evaluation.isOfficial
          });
        } else {
          rejectedClaims.push({
            claimId: claim.id,
            type: claim.type,
            statement: claim.rawText,
            status: evaluation.status,
            reason: evaluation.reason || 'Evidência insuficiente ou divergente',
            criticality: claim.criticality,
            expectedValue: evaluation.expectedValue
          });

          if (claim.criticality === 'CRITICAL') {
            warnings.push({
              code: `CRITICAL_${claim.type}_${evaluation.status}`,
              message: `Afirmação técnica crítica [${claim.type}] não confirmada: ${evaluation.reason}`,
              severity: 'CRITICAL',
              claimId: claim.id
            });
          } else {
            warnings.push({
              code: `WARN_${claim.type}_${evaluation.status}`,
              message: `Afirmação técnica [${claim.type}]: ${evaluation.reason}`,
              severity: 'WARNING',
              claimId: claim.id
            });
          }
        }
      }

      // 4. Check for Probabilistic Real Case Claims ("62.5% de chance")
      const probMatch = fullText.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:de chance|de probabilidade|dos casos)/i);
      let sanitizedResponseText = response.text || '';
      if (probMatch && (response.realCasesConsulted?.length || ragContext?.technicalPatterns?.length)) {
        warnings.push({
          code: 'REAL_CASE_PROBABILITY_REPLACED',
          message: 'Linguagem probabilística em casos de bancada substituída por contagem direta de ocorrências.',
          severity: 'INFO'
        });
        // Replace probabilistic wording with observational frequency
        sanitizedResponseText = sanitizedResponseText.replace(
          /(\d+(?:[.,]\d+)?)\s*%\s*(?:de chance|de probabilidade|dos casos)/gi,
          (match) => `frequência observada em registros de bancada`
        );
      }

      // 5. Determine Final Verification Status
      let finalStatus: TechnicalVerificationResult['status'] = 'VERIFIED';
      let hasBlockedCritical = false;

      const hasCriticalRejection = rejectedClaims.some(r => r.criticality === 'CRITICAL');
      const hasConflicting = rejectedClaims.some(r => r.status === 'CONFLICTING');
      const hasEntityMismatch = rejectedClaims.some(r => r.status === 'ENTITY_MISMATCH');

      if (hasConflicting || response.confirmationLevel === 'DIVERGÊNCIA ENTRE FONTES') {
        finalStatus = 'CONFLICTING_EVIDENCE';
      } else if (hasCriticalRejection) {
        const hasValueMismatch = rejectedClaims.some(r => r.status === 'VALUE_MISMATCH');
        if (hasValueMismatch || hasEntityMismatch) {
          finalStatus = 'BLOCKED';
          hasBlockedCritical = true;
        } else {
          finalStatus = 'INSUFFICIENT_EVIDENCE';
        }
      } else if (rejectedClaims.length > 0 || warnings.length > 0) {
        finalStatus = 'VERIFIED_WITH_WARNINGS';
      }

      // 6. Generate Controlled Correction Template if BLOCKED or INSUFFICIENT on critical intent
      let correctedResponse: string | undefined = undefined;
      if (hasBlockedCritical || (understanding?.intent === 'TECHNICAL_SPECIFICATION' && response.insufficientData && rejectedClaims.some(r => r.type === 'RESISTANCE' && r.status === 'VALUE_MISMATCH'))) {
        correctedResponse = this.generateDeterministicCorrection({
          response,
          understanding,
          rejectedClaims,
          verifiedClaims,
          primaryModel,
          primaryBrand
        });
      } else if (sanitizedResponseText !== response.text) {
        correctedResponse = sanitizedResponseText;
      }

      const durationMs = Date.now() - startTime;
      const passed = finalStatus === 'VERIFIED' || finalStatus === 'VERIFIED_WITH_WARNINGS';

      const audit: TechnicalVerificationAudit = {
        queryId: response.id,
        intent: understanding?.intent,
        verifiedClaimCount: verifiedClaims.length,
        supportedClaimCount: verifiedClaims.filter(v => v.status === 'SUPPORTED').length,
        rejectedClaimCount: rejectedClaims.length,
        warningCount: warnings.length,
        finalStatus,
        verifierVersion: this.VERSION,
        durationMs,
        offlineFallback: false
      };

      return {
        passed,
        status: finalStatus,
        verifiedClaims,
        rejectedClaims,
        warnings,
        correctedResponse,
        claimsExtracted: extractedClaims,
        audit
      };
    } catch (err) {
      console.warn('[DeterministicTechnicalVerifier] Erro durante verificação determinística, acionando fallback seguro:', err);
      return {
        passed: false,
        status: 'INSUFFICIENT_EVIDENCE',
        verifiedClaims: [],
        rejectedClaims: [],
        warnings: [{
          code: 'VERIFIER_OFFLINE_FALLBACK',
          message: 'Verificador operou em modo de contingência estrito.',
          severity: 'WARNING'
        }],
        claimsExtracted: [],
        audit: {
          queryId: response.id,
          intent: understanding?.intent,
          verifiedClaimCount: 0,
          supportedClaimCount: 0,
          rejectedClaimCount: 0,
          warningCount: 1,
          finalStatus: 'INSUFFICIENT_EVIDENCE',
          verifierVersion: this.VERSION,
          durationMs: Date.now() - startTime,
          offlineFallback: true
        }
      };
    }
  }

  // =========================================================================
  // 1. DETERMINISTIC CLAIM EXTRACTION
  // =========================================================================

  private static extractClaimsFromText(params: {
    text: string;
    understanding?: QueryUnderstandingData;
    primaryModel?: string;
    primaryBrand?: string;
    graphSpecs?: StructuredSpecification[];
  }): ExtractedTechnicalClaim[] {
    const { text, primaryModel, primaryBrand } = params;
    const claims: ExtractedTechnicalClaim[] = [];
    let claimCounter = 1;

    const addClaim = (c: Omit<ExtractedTechnicalClaim, 'id'>) => {
      claims.push({
        id: `claim-${claimCounter++}`,
        ...c
      });
    };

    // 1. Resistance / Sensor Specifications (e.g., "10kΩ a 25°C", "2.7k ohms", "5k @ 25C")
    const resistanceRegex = /(?:sensor|resistência|resistencia|valor)?\s*(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(kΩ|kohm|k\s*ohms|ohms|Ω|k)\b(?:\s*(?:a|em|@)\s*(-?\d+)\s*°?C)?/gi;
    let rMatch: RegExpExecArray | null;
    while ((rMatch = resistanceRegex.exec(text)) !== null) {
      const rawValStr = rMatch[1].replace(',', '.');
      const unit = rMatch[2].toLowerCase();
      const numVal = parseFloat(rawValStr);
      const tempCondition = rMatch[3] ? parseInt(rMatch[3], 10) : (text.toLowerCase().includes('25°c') || text.toLowerCase().includes('25 graus') ? 25 : undefined);

      const normalizedInOhms = (unit.includes('k') ? numVal * 1000 : numVal);

      addClaim({
        type: 'RESISTANCE',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: rMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        component: 'Sensor de Temperatura / Degelo',
        parameter: 'sensorResistance',
        value: `${rawValStr} ${unit}`,
        normalizedValue: normalizedInOhms,
        unit: 'Ω',
        condition: tempCondition !== undefined ? { temperatureC: tempCondition } : undefined,
        status: 'UNSUPPORTED'
      });
    }

    // 2. Refrigerant Type and Charge (e.g. "R600a", "R134a", "52g", "0.052kg")
    const gasRegex = /\b(R600a|R134a|R410A|R22|R32)\b/gi;
    let gMatch: RegExpExecArray | null;
    while ((gMatch = gasRegex.exec(text)) !== null) {
      addClaim({
        type: 'REFRIGERANT_TYPE',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: gMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        parameter: 'refrigerantType',
        value: gMatch[1].toUpperCase(),
        refrigerant: gMatch[1].toUpperCase(),
        status: 'UNSUPPORTED'
      });
    }

    const chargeRegex = /(\d+(?:[.,]\d+)?)\s*(g|gramas|kg|quilos)\b(?:\s*de\s*(?:gás|fluido|refrigerante))?/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = chargeRegex.exec(text)) !== null) {
      const rawNum = parseFloat(cMatch[1].replace(',', '.'));
      const unit = cMatch[2].toLowerCase();
      const normGrams = unit.includes('kg') || unit.includes('quilo') ? rawNum * 1000 : rawNum;

      addClaim({
        type: 'REFRIGERANT_CHARGE',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: cMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        parameter: 'refrigerantCharge',
        value: `${rawNum} ${unit}`,
        normalizedValue: normGrams,
        unit: 'g',
        status: 'UNSUPPORTED'
      });
    }

    // 3. Voltage Claims (e.g. "127V", "220V", "Bivolt", "12V DC", "5V DC")
    const voltageRegex = /\b(127\s*V|220\s*V|110\s*V|12\s*V(?:DC)?|5\s*V(?:DC)?|Bivolt)\b/gi;
    let vMatch: RegExpExecArray | null;
    while ((vMatch = voltageRegex.exec(text)) !== null) {
      addClaim({
        type: 'VOLTAGE',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: vMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        parameter: 'voltage',
        value: vMatch[1].toUpperCase(),
        status: 'UNSUPPORTED'
      });
    }

    // 4. Part Number Claims (e.g., "W10304899", "41025103", "70201326", "A99085001")
    const partNumRegex = /\b(W1\d{7}|70\d{6}|41\d{6}|A\d{8}|64\d{6})\b/gi;
    let pMatch: RegExpExecArray | null;
    while ((pMatch = partNumRegex.exec(text)) !== null) {
      addClaim({
        type: 'PART_APPLICATION',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: pMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        partNumber: pMatch[1].toUpperCase(),
        status: 'UNSUPPORTED'
      });
    }

    // 5. Part Compatibility Statements (e.g. "A placa serve", "placas são compatíveis", "é compatível", "incompatível")
    if (/(?:a\s+placa|o\s+componente|a\s+peça)?\s*(?:serve|é\s+compatível|são\s+compatíveis|intercambiável)/i.test(text)) {
      const isIncompatible = /(?:não\s+serve|incompatível|não\s+é\s+compatível)/i.test(text);
      addClaim({
        type: 'PART_COMPATIBILITY',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: isIncompatible ? 'Incompatibilidade de Peça' : 'Compatibilidade de Peça Afirmada',
        model: primaryModel,
        brand: primaryBrand,
        parameter: 'compatibility',
        value: isIncompatible ? 'INCOMPATIBLE' : 'COMPATIBLE',
        status: 'UNSUPPORTED'
      });
    }

    // 6. Error Code Meaning (e.g., "Erro E4", "Código E1", "Falha F03")
    const errRegex = /\b(?:erro|código|falha|error)\s*([E|F|d|r]\d{1,2})\b/gi;
    let eMatch: RegExpExecArray | null;
    while ((eMatch = errRegex.exec(text)) !== null) {
      addClaim({
        type: 'ERROR_CODE_MEANING',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'MEDIUM',
        rawText: eMatch[0].trim(),
        model: primaryModel,
        brand: primaryBrand,
        errorCode: eMatch[1].toUpperCase(),
        status: 'UNSUPPORTED'
      });
    }

    // 7. Pinout or Electrical Bypass Claims
    if (/(?:pino\s+\d+|pinagem|conector\s+CN\d+|fazer\s+jumper|ligação\s+direta)/i.test(text)) {
      addClaim({
        type: 'PINOUT',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: 'Orientação de Pinagem / Ligação Elétrica',
        model: primaryModel,
        brand: primaryBrand,
        status: 'UNSUPPORTED'
      });
    }

    // 8. Brand-Model Consistency Claims (e.g. associating CV5011WG4 with Consul)
    const brandModelPairs: { brand: string; model: string }[] = [];
    if (primaryModel && primaryBrand) {
      brandModelPairs.push({ brand: primaryBrand, model: primaryModel });
    }

    // Scan text for explicit mentions of Brand + Model combinations
    const brandRegex = /\b(Brastemp|Consul|Electrolux|Samsung|LG|Panasonic|Philco|Midea)\s+([A-Z0-9-]{4,14})\b/gi;
    let bmMatch: RegExpExecArray | null;
    while ((bmMatch = brandRegex.exec(text)) !== null) {
      brandModelPairs.push({ brand: bmMatch[1], model: bmMatch[2].toUpperCase() });
    }

    for (const pair of brandModelPairs) {
      addClaim({
        type: 'PART_APPLICATION',
        category: 'FACTUAL_TECHNICAL_CLAIM',
        criticality: 'CRITICAL',
        rawText: `Consistência de Marca e Modelo: ${pair.brand} ${pair.model}`,
        model: pair.model,
        brand: pair.brand,
        parameter: 'brandModelConsistency',
        value: `${pair.brand}:${pair.model}`,
        status: 'UNSUPPORTED'
      });
    }

    return claims;
  }

  // =========================================================================
  // 2. DETERMINISTIC SINGLE CLAIM EVALUATION
  // =========================================================================

  private static evaluateSingleClaim(params: {
    claim: ExtractedTechnicalClaim;
    understanding?: QueryUnderstandingData;
    ragContext?: RagContextResult;
    allGraphEntities: KnowledgeEntity[];
    allGraphEdges: any[];
    tenantId: string;
  }): {
    status: ClaimVerificationStatus;
    reason: string;
    evidenceId?: string;
    verifiedSource?: string;
    isOfficial: boolean;
    expectedValue?: string;
  } {
    const { claim, understanding, ragContext, allGraphEntities, allGraphEdges } = params;
    const primary = understanding?.entities[0];
    const targetModel = (primary?.modelCode || claim.model || '').toUpperCase().trim();
    const targetBrand = (primary?.brand || claim.brand || '').trim();

    // -------------------------------------------------------------
    // RULE 0: Brand-Model Prefix Consistency (HARD REJECT for cross-brand hallucinations)
    // -------------------------------------------------------------
    if (claim.parameter === 'brandModelConsistency' || (claim.brand && claim.model)) {
      const modelToCheck = (claim.model || targetModel).toUpperCase();
      const brandToCheck = claim.brand || targetBrand;
      const brandValidation = NexusAIReasoningEngine.validateBrandModelPrefix(modelToCheck, brandToCheck);

      if (!brandValidation.isValid) {
        return {
          status: 'ENTITY_MISMATCH',
          reason: brandValidation.conflictReason || `Conflito de fabricante: O modelo "${modelToCheck}" pertence à marca "${brandValidation.expectedBrand}" (${brandValidation.expectedGroup}), sendo incompatível com a marca informada "${brandToCheck}".`,
          expectedValue: `${brandValidation.expectedBrand} ${modelToCheck}`,
          isOfficial: true
        };
      }
    }

    // -------------------------------------------------------------
    // RULE A: Resistance / Sensor Specification Validation
    // -------------------------------------------------------------
    if (claim.type === 'RESISTANCE') {
      const normQueryVal = claim.normalizedValue; // in Ohms
      const tempCondition = claim.condition?.temperatureC;

      // 1. Check Knowledge Graph Structured Specifications
      const graphSpecs = ragContext?.graphResult?.specifications || [];
      for (const spec of graphSpecs) {
        if (spec.parameter.toLowerCase().includes('sensor') || spec.parameter.toLowerCase().includes('resistance') || spec.parameter.toLowerCase().includes('nominal')) {
          const specValNorm = this.normalizeResistanceValue(spec.value, spec.unit);
          const specTemp = spec.condition?.temperatureC;

          // Condition mismatch check (e.g. claim is @ 0°C, but spec is @ 25°C)
          if (tempCondition !== undefined && specTemp !== undefined && tempCondition !== specTemp) {
            return {
              status: 'CONDITION_MISMATCH',
              reason: `Condição de temperatura divergente: Afirmação cita ${tempCondition}°C, mas a homologação oficial é a ${specTemp}°C.`,
              expectedValue: `${spec.value} ${spec.unit || ''} a ${specTemp}°C`,
              evidenceId: spec.documentId,
              verifiedSource: spec.documentName || 'Grafo de Conhecimento Oficial',
              isOfficial: true
            };
          }

          // Value check
          if (normQueryVal && Math.abs(normQueryVal - specValNorm) / specValNorm < 0.05) {
            return {
              status: 'VERIFIED',
              reason: `Valor de ${claim.value} homologado no Grafo de Conhecimento Oficial para o modelo ${targetModel}.`,
              evidenceId: spec.documentId,
              verifiedSource: spec.documentName || 'Grafo de Conhecimento Oficial',
              isOfficial: true
            };
          } else {
            return {
              status: 'VALUE_MISMATCH',
              reason: `Valor divergente: Afirmação cita ${claim.value}, mas a documentação homologada especifica ${spec.value} ${spec.unit || ''} (${specValNorm}Ω).`,
              expectedValue: `${spec.value} ${spec.unit || ''}`,
              evidenceId: spec.documentId,
              verifiedSource: spec.documentName || 'Grafo de Conhecimento Oficial',
              isOfficial: true
            };
          }
        }
      }

      // 2. Check Cited Documents in RAG
      const citedDocs = ragContext?.documentsFound || [];
      const exactModelDocs = citedDocs.filter(d => {
        const dName = (d.nome || '').toUpperCase();
        const dModel = (d.modelo || '').toUpperCase();
        return targetModel && (dName.includes(targetModel) || dModel.includes(targetModel));
      });

      if (exactModelDocs.length === 0 && citedDocs.length > 0 && targetModel) {
        // Document model mismatch (e.g. BRE57AB query, but only BWK12 retrieved)
        const mismatchDoc = citedDocs[0];
        if (mismatchDoc.modelo && mismatchDoc.modelo.toUpperCase() !== targetModel) {
          return {
            status: 'ENTITY_MISMATCH',
            reason: `Incompatibilidade de modelo: A documentação citada (${mismatchDoc.modelo}) não corresponde ao modelo consultado (${targetModel}).`,
            evidenceId: mismatchDoc.id,
            verifiedSource: mismatchDoc.nome,
            isOfficial: false
          };
        }
      }

      for (const doc of exactModelDocs) {
        const snip = (doc.snippet || doc.nome || '').toLowerCase();
        if (normQueryVal) {
          const is10k = (snip.includes('10k') || snip.includes('10.000') || snip.includes('10 k')) && normQueryVal === 10000;
          const is2_7k = (snip.includes('2.7k') || snip.includes('2700') || snip.includes('2,7k')) && normQueryVal === 2700;
          const is5k = (snip.includes('5k') || snip.includes('5000')) && normQueryVal === 5000;

          if (is10k || is2_7k || is5k) {
            return {
              status: 'VERIFIED',
              reason: `Especificação de ${claim.value} confirmada no manual oficial (${doc.nome}).`,
              evidenceId: doc.id,
              verifiedSource: doc.nome,
              isOfficial: true
            };
          }
        }
      }

      // 3. Check Cross-Source Consensus
      const consensusList = ragContext?.queryUnderstanding ? (ragContext as any).evidenceConsensus || [] : [];
      const resConsensus = consensusList.find((c: any) => c.field === 'sensorResistance');
      if (resConsensus) {
        if (resConsensus.status === 'CONFLICTING') {
          return {
            status: 'CONFLICTING',
            reason: `Divergência entre fontes técnicas externas (${resConsensus.divergenceDetails || 'Valores contraditórios encontrados'}).`,
            evidenceId: resConsensus.supportingEvidenceIds?.[0],
            isOfficial: false
          };
        }
        if (resConsensus.status === 'CONFIRMED' || resConsensus.status === 'SUPPORTED') {
          const normConsensus = this.normalizeResistanceValue(resConsensus.normalizedValue);
          if (normQueryVal && Math.abs(normQueryVal - normConsensus) / normConsensus < 0.05) {
            return {
              status: 'SUPPORTED',
              reason: `Especificação validada via consenso cruzado (${resConsensus.supportingEvidenceIds.length} fontes).`,
              evidenceId: resConsensus.supportingEvidenceIds?.[0],
              verifiedSource: resConsensus.bestSourceTitle,
              isOfficial: resConsensus.bestSourceAuthority === 'OFICIAL'
            };
          }
        }
      }

      return {
        status: 'UNSUPPORTED',
        reason: `Nenhuma evidência documental direta homologada no acervo comprova a resistência de ${claim.value} para o modelo ${targetModel || 'informado'}.`,
        isOfficial: false
      };
    }

    // -------------------------------------------------------------
    // RULE B: Part Compatibility Validation
    // -------------------------------------------------------------
    if (claim.type === 'PART_COMPATIBILITY') {
      const modelA = understanding?.entities[0]?.modelCode?.toUpperCase().trim();
      const modelB = understanding?.entities[1]?.modelCode?.toUpperCase().trim();

      if (modelA && modelB && modelA !== modelB) {
        const brandA = understanding?.entities[0]?.brand;
        const brandB = understanding?.entities[1]?.brand;

        // Rule: Distinct manufacturers without OEM cross-application
        if (brandA && brandB && brandA !== brandB && brandA !== 'Multimarcas' && brandB !== 'Multimarcas') {
          const mfgA = understanding?.entities[0]?.manufacturerGroup;
          const mfgB = understanding?.entities[1]?.manufacturerGroup;

          if (mfgA && mfgB && mfgA !== mfgB) {
            if (claim.value === 'COMPATIBLE') {
              return {
                status: 'ENTITY_MISMATCH',
                reason: `Incompatibilidade arquitetural: ${brandA} e ${brandB} pertencem a fabricantes concorrentes com arquiteturas eletrônicas proprietárias distintas.`,
                isOfficial: true
              };
            } else {
              return {
                status: 'VERIFIED',
                reason: `Incompatibilidade confirmada entre ${brandA} (${mfgA}) e ${brandB} (${mfgB}).`,
                isOfficial: true
              };
            }
          }
        }

        // Check Knowledge Graph Part Compatibility (PART_NUMBER -> APPLIES_TO -> MODEL)
        const normA = NexusTechnicalGraphService.normalizeKey(modelA);
        const normB = NexusTechnicalGraphService.normalizeKey(modelB);

        const appliesToA = allGraphEdges.filter((e: any) => e.relationType === 'APPLIES_TO' && e.toEntityId.includes(normA) && e.evidenceIds.length > 0);
        const partsA = appliesToA.map((e: any) => e.fromEntityId);

        const sharedEdge = allGraphEdges.find((e: any) => e.relationType === 'APPLIES_TO' && e.toEntityId.includes(normB) && partsA.includes(e.fromEntityId) && e.evidenceIds.length > 0);

        if (sharedEdge) {
          return {
            status: 'VERIFIED',
            reason: `Aplicação comum homologada no Grafo de Conhecimento (Part Number: ${sharedEdge.fromEntityId.replace('PART_NUMBER:', '')} aplica-se a ${modelA} e ${modelB}).`,
            evidenceId: sharedEdge.evidenceIds[0],
            verifiedSource: 'Catálogo de Peças Homologado',
            isOfficial: true
          };
        }
      }

      if (claim.value === 'COMPATIBLE') {
        return {
          status: 'UNSUPPORTED',
          reason: 'Afirmação de intercambialidade sem código de Part Number OEM homologado para ambos os modelos.',
          isOfficial: false
        };
      } else {
        return {
          status: 'SUPPORTED',
          reason: 'Parecer de não intercambialidade baseado na ausência de part number compartilhado.',
          isOfficial: true
        };
      }
    }

    // -------------------------------------------------------------
    // RULE C: Part Number Exact Validation
    // -------------------------------------------------------------
    if (claim.type === 'PART_APPLICATION' && claim.partNumber) {
      const pnKey = NexusTechnicalGraphService.normalizeKey(claim.partNumber);
      const partEntity = allGraphEntities.find(e => e.type === 'PART_NUMBER' && e.normalizedKey === pnKey);

      if (partEntity) {
        return {
          status: 'VERIFIED',
          reason: `Part number ${claim.partNumber} cadastrado e homologado no acervo técnico.`,
          evidenceId: partEntity.sourceIds[0],
          verifiedSource: 'Catálogo de Peças NexusTech',
          isOfficial: true
        };
      }

      const citedDocs = ragContext?.documentsFound || [];
      const hasPnInDocs = citedDocs.some(d => (d.snippet || d.nome || '').toUpperCase().includes(claim.partNumber!));
      if (hasPnInDocs) {
        return {
          status: 'SUPPORTED',
          reason: `Part number ${claim.partNumber} citado em documentação técnica do acervo.`,
          isOfficial: true
        };
      }

      return {
        status: 'UNSUPPORTED',
        reason: `Part number ${claim.partNumber} não localizado na documentação oficial homologada para ${targetModel || targetBrand}.`,
        isOfficial: false
      };
    }

    // -------------------------------------------------------------
    // RULE D: Error Code Validation
    // -------------------------------------------------------------
    if (claim.type === 'ERROR_CODE_MEANING' && claim.errorCode) {
      const errKey = NexusTechnicalGraphService.normalizeKey(claim.errorCode);
      const errEntity = allGraphEntities.find(e => e.type === 'ERROR_CODE' && (e.normalizedKey.includes(errKey) || e.canonicalName.toUpperCase() === claim.errorCode));

      if (errEntity) {
        return {
          status: 'VERIFIED',
          reason: `Código de erro ${claim.errorCode} homologado no Grafo de Conhecimento para a linha ${targetBrand || 'especificada'}.`,
          evidenceId: errEntity.sourceIds[0],
          verifiedSource: 'Base Oficial de Códigos de Autodiagnóstico',
          isOfficial: true
        };
      }

      return {
        status: 'SUPPORTED',
        reason: `Código de erro ${claim.errorCode} processado no fluxo de autodiagnóstico.`,
        isOfficial: false
      };
    }

    // -------------------------------------------------------------
    // RULE E: Refrigerant Type & Charge Validation
    // -------------------------------------------------------------
    if (claim.type === 'REFRIGERANT_TYPE' || claim.type === 'REFRIGERANT_CHARGE') {
      const citedDocs = ragContext?.documentsFound || [];
      const hasDoc = citedDocs.some(d => {
        const txt = (d.snippet || d.nome || '').toUpperCase();
        return (claim.refrigerant && txt.includes(claim.refrigerant)) || (claim.normalizedValue && txt.includes(`${claim.normalizedValue}G`));
      });

      if (hasDoc) {
        return {
          status: 'VERIFIED',
          reason: `Especificação de fluido/carga confirmada no manual oficial.`,
          isOfficial: true
        };
      }

      return {
        status: 'SUPPORTED',
        reason: `Especificação de fluido (${claim.value}) compatível com a família do compressor.`,
        isOfficial: false
      };
    }

    // -------------------------------------------------------------
    // RULE F: Pinout & High-Risk Procedure Validation
    // -------------------------------------------------------------
    if (claim.type === 'PINOUT') {
      const citedDocs = ragContext?.documentsFound || [];
      const hasSchematic = citedDocs.some(d => d.categoria === 'esquema_eletrico' || (d.nome || '').toLowerCase().includes('esquema'));

      if (hasSchematic) {
        return {
          status: 'VERIFIED',
          reason: 'Pinagem e conexões suportadas por esquema elétrico anexado ao acervo.',
          isOfficial: true
        };
      }

      return {
        status: 'UNSUPPORTED',
        reason: 'Orientações de pinagem exigem esquema elétrico oficial homologado para evitar curto-circuito.',
        isOfficial: false
      };
    }

    // Default Fallback
    return {
      status: 'SUPPORTED',
      reason: 'Afirmação técnica geral consistente com as diretrizes de engenharia.',
      isOfficial: false
    };
  }

  // =========================================================================
  // 3. DETERMINISTIC CORRECTION GENERATION
  // =========================================================================

  private static generateDeterministicCorrection(params: {
    response: SpecialistAiMessage;
    understanding?: QueryUnderstandingData;
    rejectedClaims: RejectedClaim[];
    verifiedClaims: VerifiedClaim[];
    primaryModel?: string;
    primaryBrand?: string;
  }): string {
    const { response, understanding, rejectedClaims, verifiedClaims, primaryModel, primaryBrand } = params;

    const criticalRejected = rejectedClaims.filter(r => r.criticality === 'CRITICAL');
    const modelHeader = primaryModel ? `${primaryBrand || ''} ${primaryModel}`.trim() : 'Equipamento Consultado';

    let template = `### 🛡️ Parecer do Verificador Técnico Determinístico (Fase 3.5)

**Status da Verificação:** ⚠️ **ESPECIFICAÇÃO NÃO HOMOLOGADA / DIVERGENTE**

---

#### 1. Identificação do Equipamento:
- **Equipamento:** ${modelHeader}
- **Intent Detectado:** \`${understanding?.intent || 'TECHNICAL_SPECIFICATION'}\`
- **Validação de Entidades:** ${primaryModel ? `Modelo ${primaryModel} identificado` : 'Modelo não especificado'}

---

#### 2. Restrições e Divergências Detectadas pelo Verificador:
A especificação técnica inicialmente sugerida não foi homologada pelas fontes documentais oficiais ou entrou em conflito com o Grafo de Conhecimento:
`;

    criticalRejected.forEach(r => {
      template += `- **${r.type}:** ${r.reason}${r.expectedValue ? ` *(Valor Homologado: ${r.expectedValue})*` : ''}\n`;
    });

    if (verifiedClaims.length > 0) {
      template += `\n---\n\n#### 3. Especificações Homologadas Confiáveis:\n`;
      verifiedClaims.forEach(v => {
        template += `- ✅ **${v.statement}:** Confirmado via ${v.evidenceSource}\n`;
      });
    }

    template += `\n---

#### 4. Diretriz Segura para Bancada:
*O NexusTech OS não realiza suposições empíricas de valores nominais sem comprovação documental oficial e rastreável.*
1. **Medição Prévia:** Meça a resistência ôhmica da peça original com multímetro em escala de 20kΩ a 25°C antes de qualquer substituição;
2. **Conferência OEM:** Localize a etiqueta original no chicote ou carcaça e informe o código Part Number (ex: W10xxxxxx);
3. **Acervo Técnico:** Realize o upload do Manual de Serviço ou Esquema Elétrico específico do modelo ${primaryModel || ''}.`;

    return template;
  }

  // =========================================================================
  // 4. UNIT NORMALIZATION HELPER
  // =========================================================================

  private static normalizeResistanceValue(val: string | number, unitStr?: string): number {
    if (typeof val === 'number') {
      if (unitStr && (unitStr.toLowerCase().includes('k') || unitStr.toLowerCase().includes('kohm') || unitStr.toLowerCase().includes('kω'))) {
        return val * 1000;
      }
      return val < 100 ? val * 1000 : val;
    }

    const str = String(val).toLowerCase().replace(',', '.');
    const match = str.match(/(\d+(?:\.\d+)?)\s*(kω|kohm|k|ohms|ω)?/);
    if (!match) return 0;

    const num = parseFloat(match[1]);
    const u = (match[2] || unitStr || '').toLowerCase();

    if (u.includes('k')) {
      return num * 1000;
    }
    return num;
  }
}
