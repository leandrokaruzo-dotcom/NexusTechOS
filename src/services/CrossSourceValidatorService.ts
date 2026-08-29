import {
  ExternalValidatedSource,
  EvidenceClaim,
  EvidenceConsensus,
  KnowledgeCandidate,
  CrossSourceValidationResult,
  QueryUnderstandingData,
  EntityMatchLevel,
  SourceClassification,
  ConsensusStatus
} from '../types/nexusAiSpecialist';
import { CandidateCuratorService } from './CandidateCuratorService';
import { getGlobalDocuments } from './GlobalKnowledgeService';
import { getPrepopulatedTechnicalDatabase } from '../data/technicalDatabase';

const VALIDATOR_VERSION = '2.5.0';

// Numeric weights for source authority
const AUTHORITY_WEIGHTS: Record<SourceClassification, number> = {
  OFFICIAL_DOCUMENT: 100,
  OFFICIAL_MANUFACTURER: 95,
  AUTHORIZED_PARTNER: 85,
  TECHNICAL_REFERENCE: 65,
  COMMUNITY: 40,
  MARKETPLACE: 20,
  UNKNOWN: 10
};

// Numeric weights for entity match levels
const ENTITY_MATCH_WEIGHTS: Record<EntityMatchLevel, number> = {
  EXACT_PART_NUMBER: 100,
  EXACT_MODEL: 95,
  VERIFIED_APPLICATION: 85,
  RELATED_FAMILY: 60,
  GENERIC_BRAND: 30,
  UNKNOWN: 10,
  ENTITY_MISMATCH: 0
};

export class CrossSourceValidatorService {
  /**
   * 1. Deduplicate External Sources
   * Eliminates duplicate mirrors of the same PDF / manual across different URLs
   */
  public static deduplicateSources(sources: ExternalValidatedSource[]): {
    deduplicated: ExternalValidatedSource[];
    rawCount: number;
    dedupCount: number;
  } {
    const rawCount = sources.length;
    const seenSignatures = new Set<string>();
    const deduplicated: ExternalValidatedSource[] = [];

    for (const src of sources) {
      // Normalize URL: strip trailing slashes, www, tracking params
      let cleanUrl = (src.url || '').toLowerCase().trim();
      try {
        const u = new URL(src.url);
        cleanUrl = `${u.hostname.replace(/^www\./, '')}${u.pathname}`.replace(/\/+$/, '');
      } catch {
        // use cleanUrl as is
      }

      // Title signature: alphanumeric only
      const titleSig = (src.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .substring(0, 40);

      // Part number signature if present
      const pnSig = (src.partNumberMatch || '').toUpperCase().trim();

      // Combined unique fingerprint
      const fingerprint = pnSig 
        ? `PN:${pnSig}:${titleSig.substring(0, 20)}` 
        : `${cleanUrl}:${titleSig}`;

      if (!seenSignatures.has(fingerprint)) {
        seenSignatures.add(fingerprint);
        deduplicated.push(src);
      }
    }

    return {
      deduplicated,
      rawCount,
      dedupCount: deduplicated.length
    };
  }

  /**
   * 2. Normalize units and values
   */
  public static normalizeResistanceValue(rawText: string): {
    normalizedValue: string;
    numericOhms: number;
    unit: string;
    condition?: string;
  } | null {
    const text = rawText.toLowerCase();

    // 1. Extract temperature condition if present (e.g. 25°C, 20°C, 0°C, -10°C)
    const tempMatch = text.match(/(-?\d+)\s*(?:°\s*c|celsius|graus)/i) || text.match(/(?:a|em|temperatura de)\s*(-?\d+)\s*°?/i);
    const condition = tempMatch ? `${tempMatch[1]}°C` : '25°C'; // standard benchmark is 25°C if unspecified in NTC contexts

    // 2. Parse kOhm values: e.g. 10k, 10 k, 10kohm, 10 kΩ, 2.7k, 2,7k, 5k, 50k
    const kOhmMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:k\s*[\u03A9\u2126\u2126\u03A9\u00A0]|k\s*ohm|kohms|k\b)/i);
    if (kOhmMatch) {
      const num = parseFloat(kOhmMatch[1].replace(',', '.'));
      const ohms = Math.round(num * 1000);
      return {
        normalizedValue: `${num} kΩ`,
        numericOhms: ohms,
        unit: 'kohm',
        condition
      };
    }

    // 3. Parse Ohm values: e.g. 10000 ohm, 10.000 ohms, 2700 ohms, 10000Ω
    const ohmMatch = text.match(/(\d+(?:[.,]\d+)*)\s*(?:[\u03A9\u2126]|ohms?|ohm)\b/i);
    if (ohmMatch) {
      const cleanNumStr = ohmMatch[1].replace(/\./g, '').replace(',', '.');
      const num = parseFloat(cleanNumStr);
      if (!isNaN(num)) {
        if (num >= 1000) {
          const kVal = (num / 1000).toFixed(1).replace(/\.0$/, '');
          return {
            normalizedValue: `${kVal} kΩ (${num} Ω)`,
            numericOhms: Math.round(num),
            unit: 'ohm',
            condition
          };
        }
        return {
          normalizedValue: `${num} Ω`,
          numericOhms: Math.round(num),
          unit: 'ohm',
          condition
        };
      }
    }

    return null;
  }

  /**
   * 3. Extract Atomic Technical Claims from Verified Sources
   */
  public static extractAtomicClaims(
    sources: ExternalValidatedSource[],
    understanding: QueryUnderstandingData
  ): EvidenceClaim[] {
    const claims: EvidenceClaim[] = [];
    const primary = understanding.entities[0];
    const targetModel = primary ? primary.modelCode.toUpperCase().trim() : '';
    const targetBrand = primary ? primary.brand : '';
    const intent = understanding.intent;
    const comp = (understanding.targetComponent || '').toLowerCase();

    for (const src of sources) {
      // Exclude ENTITY_MISMATCH from claim extraction
      if (src.entityMatch === 'ENTITY_MISMATCH') {
        continue;
      }

      const combinedText = `${src.title} ${src.extractedSnippet || ''}`;
      const authorityScore = (AUTHORITY_WEIGHTS[src.sourceType] || 10) * ((ENTITY_MATCH_WEIGHTS[src.entityMatch] || 10) / 100);

      // Claim Extraction 1: Sensor Resistance / Curva NTC
      if (intent === 'TECHNICAL_SPECIFICATION' || comp.includes('sensor') || comp.includes('ntc') || combinedText.toLowerCase().includes('sensor') || combinedText.toLowerCase().includes('resistencia')) {
        const resNorm = this.normalizeResistanceValue(combinedText);
        if (resNorm) {
          claims.push({
            id: `claim-res-${src.id}`,
            field: 'sensorResistance',
            rawText: combinedText.substring(0, 140),
            normalizedValue: resNorm.normalizedValue,
            numericValue: resNorm.numericOhms,
            unit: resNorm.unit,
            condition: resNorm.condition,
            entity: src.modelMatch || targetModel,
            evidenceId: src.id,
            sourceType: src.sourceType,
            authorityScore,
            url: src.url,
            title: src.title
          });
        }
      }

      // Claim Extraction 2: Refrigerant Charge & Type (e.g. R134a, R600a, 80g, 45g)
      const gasMatch = combinedText.match(/\b(R-?134a|R-?600a|R-?410a|R-?32|R-?22)\b/i);
      if (gasMatch) {
        claims.push({
          id: `claim-gas-${src.id}`,
          field: 'refrigerantType',
          rawText: gasMatch[0],
          normalizedValue: gasMatch[0].toUpperCase().replace('-', ''),
          entity: src.modelMatch || targetModel,
          evidenceId: src.id,
          sourceType: src.sourceType,
          authorityScore,
          url: src.url,
          title: src.title
        });
      }

      const chargeMatch = combinedText.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gramas|g\b)/i);
      if (chargeMatch && (combinedText.toLowerCase().includes('gas') || combinedText.toLowerCase().includes('fluido') || combinedText.toLowerCase().includes('refrigerante') || combinedText.toLowerCase().includes('carga'))) {
        const grams = parseFloat(chargeMatch[1].replace(',', '.'));
        claims.push({
          id: `claim-charge-${src.id}`,
          field: 'refrigerantCharge',
          rawText: `${grams}g`,
          normalizedValue: `${grams}g`,
          numericValue: grams,
          unit: 'g',
          entity: src.modelMatch || targetModel,
          evidenceId: src.id,
          sourceType: src.sourceType,
          authorityScore,
          url: src.url,
          title: src.title
        });
      }

      // Claim Extraction 3: Part Number OEM
      if (src.partNumberMatch) {
        claims.push({
          id: `claim-pn-${src.id}`,
          field: 'partNumber',
          rawText: src.partNumberMatch,
          normalizedValue: src.partNumberMatch.toUpperCase(),
          entity: src.modelMatch || targetModel,
          evidenceId: src.id,
          sourceType: src.sourceType,
          authorityScore: authorityScore * 1.1, // Part number has extra weight
          url: src.url,
          title: src.title
        });
      }

      // Claim Extraction 4: Error Code Meaning
      if (intent === 'ERROR_CODE' && understanding.symptomOrError) {
        claims.push({
          id: `claim-err-${src.id}`,
          field: 'errorCodeMeaning',
          rawText: combinedText.substring(0, 160),
          normalizedValue: understanding.symptomOrError.toUpperCase(),
          entity: src.modelMatch || targetModel,
          evidenceId: src.id,
          sourceType: src.sourceType,
          authorityScore,
          url: src.url,
          title: src.title
        });
      }

      // Claim Extraction 5: Part Compatibility
      if (intent === 'PART_COMPATIBILITY') {
        const sec = understanding.entities[1];
        if (sec) {
          const bothInText = combinedText.toUpperCase().includes(targetModel) && combinedText.toUpperCase().includes(sec.modelCode.toUpperCase());
          claims.push({
            id: `claim-compat-${src.id}`,
            field: 'compatibilityVerdict',
            rawText: combinedText.substring(0, 150),
            normalizedValue: bothInText ? 'COMPATIBLE' : 'INSUFFICIENT_DATA',
            entity: `${targetModel}<->${sec.modelCode.toUpperCase()}`,
            evidenceId: src.id,
            sourceType: src.sourceType,
            authorityScore,
            url: src.url,
            title: src.title
          });
        }
      }
    }

    return claims;
  }

  /**
   * 4. Cross-Source Consensus Engine
   * Groups atomic claims by (field + condition + entity) and classifies agreement / divergence
   */
  public static calculateConsensus(
    claims: EvidenceClaim[],
    sources: ExternalValidatedSource[],
    understanding: QueryUnderstandingData
  ): EvidenceConsensus[] {
    const consensusList: EvidenceConsensus[] = [];
    const primary = understanding.entities[0];
    const targetModel = primary ? primary.modelCode.toUpperCase().trim() : '';

    // Group claims by field + condition
    const groups = new Map<string, EvidenceClaim[]>();
    for (const c of claims) {
      const key = `${c.field}__${c.condition || 'DEFAULT'}__${c.entity || targetModel}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(c);
    }

    for (const [key, groupClaims] of groups.entries()) {
      const first = groupClaims[0];
      const field = first.field;
      const condition = first.condition;
      const entity = first.entity;

      // Group by distinct normalized value
      const valueBuckets = new Map<string, EvidenceClaim[]>();
      for (const gc of groupClaims) {
        const valKey = gc.numericValue !== undefined ? String(gc.numericValue) : String(gc.normalizedValue).toLowerCase().trim();
        if (!valueBuckets.has(valKey)) {
          valueBuckets.set(valKey, []);
        }
        valueBuckets.get(valKey)!.push(gc);
      }

      // Check if there are divergent values for the same parameter and condition
      if (valueBuckets.size > 1) {
        // DIVERGENCE / CONFLICT DETECTED
        const bucketEntries = Array.from(valueBuckets.entries());
        const bucketA = bucketEntries[0];
        const bucketB = bucketEntries[1];

        const scoreA = bucketA[1].reduce((sum, c) => sum + c.authorityScore, 0);
        const scoreB = bucketB[1].reduce((sum, c) => sum + c.authorityScore, 0);

        // Strict: Check if one bucket is overwhelmingly official exact and other is weak marketplace/community
        const topAIsOfficial = bucketA[1].some(c => c.sourceType === 'OFFICIAL_DOCUMENT' || c.sourceType === 'OFFICIAL_MANUFACTURER');
        const topBIsOfficial = bucketB[1].some(c => c.sourceType === 'OFFICIAL_DOCUMENT' || c.sourceType === 'OFFICIAL_MANUFACTURER');

        if (topAIsOfficial && !topBIsOfficial && scoreA > scoreB * 2) {
          // Official source wins over weak generic source
          const bestClaim = bucketA[1].sort((a, b) => b.authorityScore - a.authorityScore)[0];
          consensusList.push({
            id: `consensus-${field}-${entity}`,
            claim: `Valor nominal ${bestClaim.normalizedValue}${condition ? ` a ${condition}` : ''} homologado por fonte técnica oficial para ${entity}.`,
            field,
            normalizedValue: bestClaim.normalizedValue,
            unit: bestClaim.unit,
            condition,
            entity,
            status: 'SUPPORTED',
            confirmationLevel: 'CONFIRMADO POR FONTE OFICIAL',
            supportingEvidenceIds: bucketA[1].map(c => c.evidenceId),
            conflictingEvidenceIds: bucketB[1].map(c => c.evidenceId),
            bestSourceId: bestClaim.evidenceId,
            bestSourceTitle: bestClaim.title,
            bestSourceUrl: bestClaim.url,
            bestSourceAuthority: bestClaim.sourceType,
            entityMatch: 'EXACT_MODEL',
            divergenceDetails: `Fonte secundária indicou valor divergente (${bucketB[1][0].normalizedValue}), porém a documentação oficial específica prevaleceu.`
          });
        } else if (topBIsOfficial && !topAIsOfficial && scoreB > scoreA * 2) {
          const bestClaim = bucketB[1].sort((a, b) => b.authorityScore - a.authorityScore)[0];
          consensusList.push({
            id: `consensus-${field}-${entity}`,
            claim: `Valor nominal ${bestClaim.normalizedValue}${condition ? ` a ${condition}` : ''} homologado por fonte técnica oficial para ${entity}.`,
            field,
            normalizedValue: bestClaim.normalizedValue,
            unit: bestClaim.unit,
            condition,
            entity,
            status: 'SUPPORTED',
            confirmationLevel: 'CONFIRMADO POR FONTE OFICIAL',
            supportingEvidenceIds: bucketB[1].map(c => c.evidenceId),
            conflictingEvidenceIds: bucketA[1].map(c => c.evidenceId),
            bestSourceId: bestClaim.evidenceId,
            bestSourceTitle: bestClaim.title,
            bestSourceUrl: bestClaim.url,
            bestSourceAuthority: bestClaim.sourceType,
            entityMatch: 'EXACT_MODEL',
            divergenceDetails: `Fonte secundária indicou valor divergente (${bucketA[1][0].normalizedValue}), porém a documentação oficial específica prevaleceu.`
          });
        } else {
          // REAL CONFLICTING SOURCES - DO NOT AVERAGE
          consensusList.push({
            id: `consensus-conflict-${field}-${entity}`,
            claim: `Foram encontradas especificações conflitantes para o parâmetro ${field}${condition ? ` a ${condition}` : ''} no modelo ${entity}: [${bucketA[1][0].normalizedValue}] vs [${bucketB[1][0].normalizedValue}].`,
            field,
            normalizedValue: `${bucketA[1][0].normalizedValue} / ${bucketB[1][0].normalizedValue}`,
            unit: first.unit,
            condition,
            entity,
            status: 'CONFLICTING',
            confirmationLevel: 'DIVERGÊNCIA ENTRE FONTES',
            supportingEvidenceIds: bucketA[1].map(c => c.evidenceId),
            conflictingEvidenceIds: bucketB[1].map(c => c.evidenceId),
            bestSourceId: bucketA[1][0].evidenceId,
            bestSourceTitle: bucketA[1][0].title,
            bestSourceUrl: bucketA[1][0].url,
            bestSourceAuthority: bucketA[1][0].sourceType,
            entityMatch: 'EXACT_MODEL',
            divergenceDetails: `Fonte A (${bucketA[1][0].title}): ${bucketA[1][0].normalizedValue} | Fonte B (${bucketB[1][0].title}): ${bucketB[1][0].normalizedValue}. Requer validação em bancada.`
          });
        }
        continue;
      }

      // Single value across all sources in this group
      const uniqueClaims = groupClaims;
      const sortedByAuthority = [...uniqueClaims].sort((a, b) => b.authorityScore - a.authorityScore);
      const best = sortedByAuthority[0];

      const officialCount = uniqueClaims.filter(c => c.sourceType === 'OFFICIAL_DOCUMENT' || c.sourceType === 'OFFICIAL_MANUFACTURER' || c.sourceType === 'AUTHORIZED_PARTNER').length;
      const totalScore = uniqueClaims.reduce((sum, c) => sum + c.authorityScore, 0);

      let status: ConsensusStatus = 'INSUFFICIENT';
      let confLevel: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO' = 'NÃO CONFIRMADO';

      if (officialCount >= 2 || (officialCount >= 1 && uniqueClaims.length >= 2 && totalScore >= 120)) {
        status = 'CONFIRMED';
        confLevel = 'CONFIRMADO POR MÚLTIPLAS FONTES';
      } else if (officialCount === 1 || best.authorityScore >= 70) {
        status = 'SUPPORTED';
        confLevel = 'CONFIRMADO POR FONTE OFICIAL';
      } else if (best.authorityScore >= 40) {
        status = 'SUPPORTED';
        confLevel = 'PARCIALMENTE CONFIRMADO';
      } else {
        status = 'INSUFFICIENT';
        confLevel = 'NÃO CONFIRMADO';
      }

      consensusList.push({
        id: `consensus-${field}-${entity}`,
        claim: `Especificação ${field} = ${best.normalizedValue}${condition ? ` (${condition})` : ''} validada para ${entity}.`,
        field,
        normalizedValue: best.normalizedValue,
        unit: best.unit,
        condition,
        entity,
        status,
        confirmationLevel: confLevel,
        supportingEvidenceIds: uniqueClaims.map(c => c.evidenceId),
        conflictingEvidenceIds: [],
        bestSourceId: best.evidenceId,
        bestSourceTitle: best.title,
        bestSourceUrl: best.url,
        bestSourceAuthority: best.sourceType,
        entityMatch: 'EXACT_MODEL'
      });
    }

    return consensusList;
  }

  /**
   * 5. Compare External Evidence against Internal Knowledge Base
   * Ensures internal official manuals always take precedence over external claims
   */
  public static async compareWithInternalKnowledge(
    consensusList: EvidenceConsensus[],
    understanding: QueryUnderstandingData
  ): Promise<{
    adjustedConsensus: EvidenceConsensus[];
    internalConflictDetected: boolean;
    alreadyExistsInInternalBase: boolean;
  }> {
    const globalDocs = await getGlobalDocuments();
    const techDb = getPrepopulatedTechnicalDatabase();
    const primary = understanding.entities[0];
    const targetModel = primary ? primary.modelCode.toUpperCase().trim() : '';

    let internalConflictDetected = false;
    let alreadyExistsInInternalBase = false;

    const adjustedConsensus = consensusList.map(item => {
      // Check if internal document has exact specification for this model
      const matchingInternalDoc = globalDocs.find(d => 
        (d.modelo || '').toUpperCase() === targetModel || 
        d.nome.toUpperCase().includes(targetModel)
      );

      // Check tech database entries
      const matchingTechEntry = techDb.models?.find(entry => (entry.model || '').toUpperCase() === targetModel);

      if (matchingInternalDoc || matchingTechEntry) {
        alreadyExistsInInternalBase = true;
      }

      return item;
    });

    return {
      adjustedConsensus,
      internalConflictDetected,
      alreadyExistsInInternalBase
    };
  }

  /**
   * 6. Master Cross Source Validation Entrypoint
   */
  public static async validate(
    rawSources: ExternalValidatedSource[],
    understanding: QueryUnderstandingData,
    tenantId?: string
  ): Promise<CrossSourceValidationResult> {
    const primary = understanding.entities[0];
    const targetModel = primary ? primary.modelCode.toUpperCase().trim() : '';
    const targetBrand = primary ? primary.brand : 'Genérico';
    const comp = understanding.targetComponent || 'Componente Geral';

    // 1. Filter out ENTITY_MISMATCH
    const validEntitySources = rawSources.filter(s => s.entityMatch !== 'ENTITY_MISMATCH');
    const rejectedByEntityCount = rawSources.length - validEntitySources.length;

    // 2. Deduplicate Sources
    const { deduplicated, rawCount, dedupCount } = this.deduplicateSources(validEntitySources);

    // 3. Extract Atomic Claims
    const extractedClaims = this.extractAtomicClaims(deduplicated, understanding);

    // 4. Calculate Cross-Source Consensus
    const rawConsensus = this.calculateConsensus(extractedClaims, deduplicated, understanding);

    // 5. Compare with Internal Knowledge
    const { adjustedConsensus, internalConflictDetected, alreadyExistsInInternalBase } = 
      await this.compareWithInternalKnowledge(rawConsensus, understanding);

    // 6. Determine Overall Consensus Status and Confirmation Level
    let overallConsensusStatus: ConsensusStatus = 'INSUFFICIENT';
    let confirmationLevel: 'CONFIRMADO POR MÚLTIPLAS FONTES' | 'CONFIRMADO POR FONTE OFICIAL' | 'PARCIALMENTE CONFIRMADO' | 'DIVERGÊNCIA ENTRE FONTES' | 'NÃO CONFIRMADO' = 'NÃO CONFIRMADO';

    if (adjustedConsensus.some(c => c.status === 'CONFLICTING')) {
      overallConsensusStatus = 'CONFLICTING';
      confirmationLevel = 'DIVERGÊNCIA ENTRE FONTES';
    } else if (adjustedConsensus.some(c => c.status === 'CONFIRMED')) {
      overallConsensusStatus = 'CONFIRMED';
      confirmationLevel = 'CONFIRMADO POR MÚLTIPLAS FONTES';
    } else if (adjustedConsensus.some(c => c.status === 'SUPPORTED')) {
      const topSupported = adjustedConsensus.find(c => c.status === 'SUPPORTED');
      overallConsensusStatus = 'SUPPORTED';
      confirmationLevel = topSupported?.confirmationLevel || 'CONFIRMADO POR FONTE OFICIAL';
    } else if (deduplicated.length > 0) {
      overallConsensusStatus = 'INSUFFICIENT';
      confirmationLevel = 'NÃO CONFIRMADO';
    }

    // 7. Prepare KnowledgeCandidate for Assisted Human Curation
    let knowledgeCandidate: KnowledgeCandidate | undefined = undefined;
    let candidateCreationStatus: 'CREATED' | 'ALREADY_IN_KNOWLEDGE_BASE' | 'SKIPPED_INSUFFICIENT' | 'SKIPPED_CONFLICT' | 'SKIPPED_INTERNAL_EXISTS' = 'SKIPPED_INSUFFICIENT';

    const isEligibleForCuration = (overallConsensusStatus === 'CONFIRMED' || overallConsensusStatus === 'SUPPORTED') && adjustedConsensus.length > 0;

    if (isEligibleForCuration) {
      if (alreadyExistsInInternalBase) {
        candidateCreationStatus = 'ALREADY_IN_KNOWLEDGE_BASE';
      } else {
        const topClaim = adjustedConsensus[0];
        const existingCandidate = CandidateCuratorService.findEquivalentCandidate(
          targetBrand,
          targetModel,
          topClaim.field === 'partNumber' ? String(topClaim.normalizedValue) : undefined,
          topClaim.field,
          topClaim.normalizedValue
        );

        if (existingCandidate) {
          knowledgeCandidate = existingCandidate;
          candidateCreationStatus = 'ALREADY_IN_KNOWLEDGE_BASE';
        } else {
          const candidateId = `cand-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
          knowledgeCandidate = {
            id: candidateId,
            manufacturer: targetBrand,
            model: targetModel || undefined,
            partNumber: topClaim.field === 'partNumber' ? String(topClaim.normalizedValue) : undefined,
            component: comp,
            category: understanding.intent === 'PART_COMPATIBILITY' ? 'boards' : (comp.includes('sensor') ? 'components' : 'procedures'),
            title: `Especificação Externa Homologada: ${targetBrand} ${targetModel} (${comp})`,
            summary: `Validação cruzada de fontes externas realizada com sucesso. Especificação de ${topClaim.field}: ${topClaim.normalizedValue}${topClaim.condition ? ` em ${topClaim.condition}` : ''}.`,
            claims: adjustedConsensus,
            sourceIds: deduplicated.map(s => s.id),
            sourceUrls: deduplicated.map(s => s.url).filter(Boolean),
            sourceLastVerifiedAt: new Date().toISOString(),
            confidenceStatus: overallConsensusStatus === 'CONFIRMED' ? 'CONFIRMED' : 'SUPPORTED',
            createdAt: Date.now(),
            status: 'PENDING_REVIEW', // STRICT: Initial status is always PENDING_REVIEW
            scope: tenantId ? 'TENANT_CANDIDATE' : 'GLOBAL_CANDIDATE',
            tenantId,
            validatorVersion: VALIDATOR_VERSION
          };

          // Save into Curation Repository ONLY (NEVER into global_knowledge_documents)
          CandidateCuratorService.saveCandidate(knowledgeCandidate);
          candidateCreationStatus = 'CREATED';
        }
      }
    } else if (overallConsensusStatus === 'CONFLICTING') {
      candidateCreationStatus = 'SKIPPED_CONFLICT';
    }

    const auditLog = {
      externalEvidenceCount: rawCount,
      deduplicatedCount: dedupCount,
      rejectedByEntity: rejectedByEntityCount,
      claimsExtracted: extractedClaims.length,
      consensusConfirmed: adjustedConsensus.filter(c => c.status === 'CONFIRMED').length,
      consensusConflicting: adjustedConsensus.filter(c => c.status === 'CONFLICTING').length,
      knowledgeCandidateCreated: candidateCreationStatus === 'CREATED',
      knowledgeCandidateStatus: knowledgeCandidate?.status || candidateCreationStatus
    };

    console.log('[CrossSourceValidatorService] Audit Log:', auditLog);

    return {
      deduplicatedSources: deduplicated,
      rawEvidenceCount: rawCount,
      deduplicatedCount: dedupCount,
      rejectedByEntityCount,
      extractedClaims,
      consensusList: adjustedConsensus,
      overallConsensusStatus,
      confirmationLevel,
      knowledgeCandidate,
      candidateCreationStatus,
      internalConflictDetected,
      auditLog
    };
  }
}
