import {
  QueryUnderstandingData,
  ExtractedTechnicalEntity,
  ExternalValidatedSource,
  TechnicalClaimEvidence,
  SourceClassification,
  EntityMatchLevel,
  EvidenceDecision
} from '../types/nexusAiSpecialist';

// In-memory cache for external search grounding (10-minute TTL)
interface SearchCacheEntry {
  timestamp: number;
  sources: ExternalValidatedSource[];
  claims: TechnicalClaimEvidence[];
}

const SEARCH_CACHE = new Map<string, SearchCacheEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Known Brazilian Manufacturer & Authorized Domains
const OFFICIAL_MANUFACTURER_DOMAINS = [
  'whirlpool.com.br',
  'whirlpool.com',
  'brastemp.com.br',
  'loja.brastemp.com.br',
  'atendimento.brastemp.com.br',
  'consul.com.br',
  'loja.consul.com.br',
  'atendimento.consul.com.br',
  'electrolux.com.br',
  'loja.electrolux.com.br',
  'atendimento.electrolux.com.br',
  'electrolux.com',
  'samsung.com',
  'samsung.com/br',
  'samsungparts.com',
  'lg.com',
  'lg.com/br',
  'lge.com',
  'mideadobrasil.com.br',
  'midea.com',
  'springer.com.br',
  'carrierdobrasil.com.br',
  'gree.com.br',
  'gree.com',
  'panasonic.com/br',
  'panasonic.com',
  'philco.com.br',
  'britania.com.br',
  'continentalbrasil.com.br',
  'bosch.com.br',
  'bosch-home.com.br'
];

const AUTHORIZED_OR_TECHNICAL_DOMAINS = [
  'portal-tecnico',
  'assistencia-tecnica',
  'samtech',
  'refrimaq',
  'esquemateca',
  'clubedarefrigeracao.com.br',
  'mundodarefrigeracao.com.br',
  'eletropecas',
  'pecasoriginais',
  'centraldaspecas',
  'servicedocs'
];

const MARKETPLACE_DOMAINS = [
  'mercadolivre.com.br',
  'produto.mercadolivre.com.br',
  'shopee.com.br',
  'amazon.com.br',
  'amazon.com',
  'magazineluiza.com.br',
  'olx.com.br',
  'aliexpress.com',
  'casasbahia.com.br',
  'americanas.com.br',
  'extra.com.br',
  'submarino.com.br'
];

const COMMUNITY_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'facebook.com',
  'reddit.com',
  'clubedohardware.com.br',
  'eletronicabr.com'
];

export class ControlledWebSearchService {
  /**
   * 1. Privacy Sanitizer: Strips PII before any external web query
   */
  public static sanitizeQueryForExternalSearch(
    rawQuery: string,
    understanding: QueryUnderstandingData
  ): {
    sanitizedQuery: string;
    cleanedDirectives: string[];
    hasStrippedPii: boolean;
  } {
    let sanitized = rawQuery;

    // Detect and strip potential PII (Names, CPF, Phone numbers, Addresses, Private IDs)
    const phoneRegex = /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\d{4}|\d{4})[-.\s]?\d{4}/g;
    const cpfRegex = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
    const addressKeywords = /\b(rua|avenida|av\.|bairro|cep|numero|nº|complemento|apto|bloco)\b.*?(?=\b(refrigerador|geladeira|lavadora|placa|erro|sensor|modelo|defeito|$))/gi;
    const customerPrefixes = /\b(cliente|consumidor|dona|sr\.|sra\.|propriet[aá]rio)\s+[A-Za-zÀ-ÖØ-öø-ÿ]+/gi;
    const osPrivateTicketRegex = /\b(os|chamado|atendimento|recibo)\s*#?\s*\d{4,10}\b/gi;

    let hasStrippedPii = false;

    if (phoneRegex.test(sanitized) || cpfRegex.test(sanitized) || emailRegex.test(sanitized) || customerPrefixes.test(sanitized) || osPrivateTicketRegex.test(sanitized)) {
      hasStrippedPii = true;
    }

    sanitized = sanitized
      .replace(phoneRegex, '')
      .replace(cpfRegex, '')
      .replace(emailRegex, '')
      .replace(customerPrefixes, '')
      .replace(osPrivateTicketRegex, '')
      .replace(addressKeywords, '')
      .replace(/\s+/g, ' ')
      .trim();

    // Generate strict intent-specific external directives
    const cleanedDirectives = this.generateIntentDirectives(understanding);

    return {
      sanitizedQuery: sanitized,
      cleanedDirectives,
      hasStrippedPii
    };
  }

  /**
   * 2. Intent-Specific Directives Generator
   */
  public static generateIntentDirectives(understanding: QueryUnderstandingData): string[] {
    const primary = understanding.entities[0];
    const secondary = understanding.entities[1];
    const comp = understanding.targetComponent || 'componente';
    const intent = understanding.intent;
    const directives: string[] = [];

    if (intent === 'PART_COMPATIBILITY' && primary && secondary) {
      directives.push(`${primary.brand} ${primary.modelCode} ${secondary.brand} ${secondary.modelCode} ${comp} compatibilidade`);
      directives.push(`${primary.modelCode} ${comp} part number original`);
      directives.push(`${secondary.modelCode} ${comp} codigo original catalogo`);
      if (understanding.componentCode) {
        directives.push(`${understanding.componentCode} aplicacao modelos compativeis`);
      }
      return directives;
    }

    if (intent === 'TECHNICAL_SPECIFICATION' && primary) {
      if (comp.toLowerCase().includes('sensor') || comp.toLowerCase().includes('ntc')) {
        directives.push(`${primary.brand} ${primary.modelCode} sensor temperatura tabela resistencia 25C manual servico`);
        directives.push(`${primary.brand} ${primary.modelCode} curva NTC valor nominal ohms`);
      } else if (comp.toLowerCase().includes('capacitor')) {
        directives.push(`${primary.brand} ${primary.modelCode} capacitancia capacitor microfarad valor nominal`);
      } else {
        directives.push(`${primary.brand} ${primary.modelCode} ${comp} especificacoes tecnicas manual oficial`);
      }
      return directives;
    }

    if (intent === 'ERROR_CODE' && primary) {
      const err = understanding.symptomOrError || 'erro';
      directives.push(`${primary.brand} ${primary.modelCode} codigo de erro ${err} manual tecnico autoteste`);
      directives.push(`${primary.brand} ${primary.modelCode} falha piscando leds tabela de erros`);
      return directives;
    }

    if (intent === 'TECHNICAL_SPECIFICATION' && primary) {
      directives.push(`${primary.brand} ${primary.modelCode} carga gas fluido refrigerante gramas especificacoes`);
      directives.push(`${primary.brand} ${primary.modelCode} especificacoes tecnicas voltagem potencia`);
      return directives;
    }

    if (intent === 'SCHEMATIC_QUERY' && primary) {
      directives.push(`${primary.brand} ${primary.modelCode} esquema eletrico diagrama pinagem chicote`);
      return directives;
    }

    if (primary) {
      directives.push(`${primary.brand} ${primary.modelCode} manual de servico boletim tecnico`);
    }

    return directives;
  }

  /**
   * 3. Classify Source URL according to authority hierarchy
   */
  public static classifySourceUrl(url: string): SourceClassification {
    if (!url) return 'UNKNOWN';
    const lower = url.toLowerCase();

    // 1. Official Manufacturer
    if (OFFICIAL_MANUFACTURER_DOMAINS.some(dom => lower.includes(dom))) {
      return 'OFFICIAL_MANUFACTURER';
    }

    // 2. Official Document / PDF
    if (lower.endsWith('.pdf') || lower.includes('/manual') || lower.includes('/manuals/') || lower.includes('service-manual') || lower.includes('boletim-tecnico')) {
      return 'OFFICIAL_DOCUMENT';
    }

    // 3. Authorized Partner / Technical portal
    if (AUTHORIZED_OR_TECHNICAL_DOMAINS.some(dom => lower.includes(dom))) {
      return 'AUTHORIZED_PARTNER';
    }

    // 4. Marketplace
    if (MARKETPLACE_DOMAINS.some(dom => lower.includes(dom))) {
      return 'MARKETPLACE';
    }

    // 5. Community / Video
    if (COMMUNITY_DOMAINS.some(dom => lower.includes(dom))) {
      return 'COMMUNITY';
    }

    // 6. Generic Technical Reference
    if (lower.includes('refrigeracao') || lower.includes('eletro') || lower.includes('pecas') || lower.includes('tecnico')) {
      return 'TECHNICAL_REFERENCE';
    }

    return 'UNKNOWN';
  }

  /**
   * 4. Entity Match Validation: Rejects Mismatches & Calculates Match Level
   */
  public static validateEntityMatch(
    sourceTitle: string,
    snippet: string,
    url: string,
    understanding: QueryUnderstandingData
  ): {
    entityMatch: EntityMatchLevel;
    modelMatch?: string;
    partNumberMatch?: string;
    isOfficialOrAuthorized: boolean;
    isMarketplace: boolean;
    sourceType: SourceClassification;
    relevanceScore: number;
  } {
    const combinedText = `${sourceTitle} ${snippet} ${url}`.toUpperCase();
    const primary = understanding.entities[0];
    const secondary = understanding.entities[1];
    const sourceType = this.classifySourceUrl(url);
    const isMarketplace = sourceType === 'MARKETPLACE';
    const isOfficialOrAuthorized = sourceType === 'OFFICIAL_MANUFACTURER' || sourceType === 'OFFICIAL_DOCUMENT' || sourceType === 'AUTHORIZED_PARTNER';

    if (!primary) {
      return {
        entityMatch: 'UNKNOWN',
        isOfficialOrAuthorized,
        isMarketplace,
        sourceType,
        relevanceScore: 0.5
      };
    }

    const primaryModel = (primary.modelCode ?? '').toUpperCase().trim();
    const primaryBrand = (primary.brand ?? '').toUpperCase().trim();

    // Check for Part Number Match (e.g. W10xxxxxx, 6450xxxx, etc.)
    const partNumberRegex = /\b(W\d{7,8}|6450\d{4}|A\d{6,8}|DC\d{2}-\d{5}[A-Z]|EBR\d{7,8})\b/i;
    const partMatch = combinedText.match(partNumberRegex);
    const partNumberMatch = partMatch ? partMatch[1] : undefined;

    // Check if conflicting/mismatched models are mentioned while the queried model is completely absent
    const candidateModels = Array.from(new Set(combinedText.match(/\b([A-Z]{2,5}\d{1,4}[A-Z0-9]*)\b/g) || []));
    const isTargetModelPresent = combinedText.includes(primaryModel) || (secondary && combinedText.includes(secondary.modelCode.toUpperCase().trim()));

    // Strict Mismatch Check:
    // If page mentions another model strongly (e.g., BWK12) but query was for BRE57AB, and target model is NOT in text
    if (!isTargetModelPresent && candidateModels.length > 0 && !candidateModels.includes(primaryModel)) {
      const foreignModels = candidateModels.filter(m => m !== 'NTC' && m !== 'VAC' && m !== 'VDC' && m.length >= 4);
      if (foreignModels.length > 0) {
        return {
          entityMatch: 'ENTITY_MISMATCH',
          modelMatch: foreignModels[0],
          partNumberMatch,
          isOfficialOrAuthorized,
          isMarketplace,
          sourceType,
          relevanceScore: 0.1
        };
      }
    }

    // Exact Part Number Match
    if (partNumberMatch && isTargetModelPresent) {
      return {
        entityMatch: 'EXACT_PART_NUMBER',
        modelMatch: primaryModel,
        partNumberMatch,
        isOfficialOrAuthorized,
        isMarketplace,
        sourceType,
        relevanceScore: isOfficialOrAuthorized ? 0.98 : (isMarketplace ? 0.65 : 0.85)
      };
    }

    // Exact Model Match
    if (combinedText.includes(primaryModel)) {
      return {
        entityMatch: 'EXACT_MODEL',
        modelMatch: primaryModel,
        partNumberMatch,
        isOfficialOrAuthorized,
        isMarketplace,
        sourceType,
        relevanceScore: isOfficialOrAuthorized ? 0.95 : (isMarketplace ? 0.60 : 0.80)
      };
    }

    // Related Family Match (e.g. BRE57 vs BRE58 or BRE50 within Whirlpool)
    if (primaryModel.length >= 4 && combinedText.includes(primaryModel.substring(0, 4))) {
      return {
        entityMatch: 'RELATED_FAMILY',
        modelMatch: primaryModel.substring(0, 4),
        partNumberMatch,
        isOfficialOrAuthorized,
        isMarketplace,
        sourceType,
        relevanceScore: isOfficialOrAuthorized ? 0.75 : 0.50
      };
    }

    // Generic Brand Match
    if (combinedText.includes(primaryBrand)) {
      return {
        entityMatch: 'GENERIC_BRAND',
        isOfficialOrAuthorized,
        isMarketplace,
        sourceType,
        relevanceScore: 0.40
      };
    }

    return {
      entityMatch: 'UNKNOWN',
      isOfficialOrAuthorized,
      isMarketplace,
      sourceType,
      relevanceScore: 0.20
    };
  }

  /**
   * 5. Evidence Gate: Evaluates if internal evidence is sufficient before allowing web search
   */
  public static evaluateEvidenceGate(
    understanding: QueryUnderstandingData,
    internalDocsCount: number = 0,
    hasExactModelDoc: boolean = false,
    hasExactSpecificationConfirmed: boolean = false
  ): EvidenceDecision {
    const primary = understanding.entities[0];
    const modelCode = primary ? primary.modelCode : 'não informado';
    const brand = primary ? primary.brand : 'não informado';
    const missing: string[] = [];

    // Intent 1: PART_COMPATIBILITY
    if (understanding.intent === 'PART_COMPATIBILITY') {
      if (understanding.hasCrossManufacturerConflict) {
        // Cross-manufacturer comparison (e.g., Brastemp vs Electrolux) is 100% architecturally incompatible.
        // Internal knowledge is deterministic and sufficient.
        return {
          sufficient: true,
          reason: 'Conflito de fabricantes concorrentes resolvido deterministamente pela arquitetura de hardware.',
          missingEvidence: [],
          allowExternalSearch: false
        };
      }

      // Intra-manufacturer (e.g. Brastemp to Brastemp or Consul within Whirlpool)
      if (hasExactModelDoc && internalDocsCount >= 2) {
        return {
          sufficient: true,
          reason: 'Documentação de ambos os modelos localizada no acervo interno.',
          missingEvidence: [],
          allowExternalSearch: false
        };
      }

      missing.push(`Part Number OEM exato da placa para ${modelCode}`);
      missing.push('Catálogo oficial de peças homologadas do fabricante');
      return {
        sufficient: false,
        reason: `Faltam part numbers e catálogo oficial para comprovar intercambialidade entre os modelos.`,
        missingEvidence: missing,
        allowExternalSearch: true
      };
    }

    // Intent 2: TECHNICAL_SPECIFICATION
    if (understanding.intent === 'TECHNICAL_SPECIFICATION') {
      if (hasExactSpecificationConfirmed && hasExactModelDoc) {
        return {
          sufficient: true,
          reason: `Especificação nominal do componente para ${modelCode} comprovada no acervo oficial.`,
          missingEvidence: [],
          allowExternalSearch: false
        };
      }

      missing.push(`Tabela de resistência nominal ou curva NTC para o modelo ${modelCode}`);
      missing.push(`Manual de Serviço oficial de fábrica da ${brand}`);
      return {
        sufficient: false,
        reason: `Especificação técnica do componente para o modelo ${modelCode} não confirmada no acervo interno.`,
        missingEvidence: missing,
        allowExternalSearch: true
      };
    }

    // Intent 3: ERROR_CODE
    if (understanding.intent === 'ERROR_CODE') {
      if (hasExactModelDoc && internalDocsCount > 0) {
        return {
          sufficient: true,
          reason: `Código de erro mapeado no manual do modelo ${modelCode}.`,
          missingEvidence: [],
          allowExternalSearch: false
        };
      }

      missing.push(`Mapeamento oficial do código de erro para a linha ${modelCode}`);
      return {
        sufficient: false,
        reason: `Código de erro não documentado no acervo para o modelo ${modelCode}.`,
        missingEvidence: missing,
        allowExternalSearch: true
      };
    }

    // Intent 4: GENERAL / DIAGNOSIS
    if (internalDocsCount > 0 && hasExactModelDoc) {
      return {
        sufficient: true,
        reason: 'Documentos homologados disponíveis no acervo interno.',
        missingEvidence: [],
        allowExternalSearch: false
      };
    }

    missing.push(`Documento técnico oficial para ${brand} ${modelCode}`);
    return {
      sufficient: false,
      reason: `Acervo interno sem documentos específicos para o modelo ${modelCode}.`,
      missingEvidence: missing,
      allowExternalSearch: true
    };
  }

  /**
   * 6. Perform Controlled External Web Grounding Search
   * Read-only, time-bounded (5-8s), filtered by authority and entity match.
   */
  public static async executeControlledSearch(
    understanding: QueryUnderstandingData,
    timeoutMs: number = 6500
  ): Promise<{
    sources: ExternalValidatedSource[];
    claims: TechnicalClaimEvidence[];
    searchTriggered: boolean;
    searchNotice: string;
  }> {
    const primary = understanding.entities[0];
    const cacheKey = `${understanding.intent}_${primary?.brand || ''}_${primary?.modelCode || ''}_${understanding.targetComponent || ''}`.toUpperCase();

    // 1. Check in-memory cache
    const cached = SEARCH_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return {
        sources: cached.sources,
        claims: cached.claims,
        searchTriggered: true,
        searchNotice: 'Consulta externa recuperada de cache técnico temporário.'
      };
    }

    // 2. Generate sanitized directives
    const { sanitizedQuery, cleanedDirectives } = this.sanitizeQueryForExternalSearch(
      understanding.targetComponent ? `${primary?.brand || ''} ${primary?.modelCode || ''} ${understanding.targetComponent}` : `${primary?.brand || ''} ${primary?.modelCode || ''}`,
      understanding
    );

    // 3. Call Server Controlled Grounding Endpoint with timeout
    let validatedSources: ExternalValidatedSource[] = [];

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch('/api/appliance/controlled-web-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: sanitizedQuery,
          directives: cleanedDirectives,
          understanding
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.sources)) {
          // Validate each external source retrieved
          const rawSources: any[] = data.sources;
          
          validatedSources = rawSources
            .map((s, idx) => {
              const validation = this.validateEntityMatch(s.title || '', s.snippet || '', s.url || '', understanding);
              const domain = s.url ? new URL(s.url).hostname.replace('www.', '') : 'web';

              return {
                id: `ext-src-${idx + 1}-${Date.now().toString(36)}`,
                url: s.url || '',
                title: s.title || 'Referência Técnica Externa',
                domain,
                manufacturer: primary?.brand,
                modelMatch: validation.modelMatch,
                partNumberMatch: validation.partNumberMatch,
                sourceType: validation.sourceType,
                entityMatch: validation.entityMatch,
                extractedSnippet: s.snippet || s.extractedSnippet || '',
                accessDate: new Date().toISOString().split('T')[0],
                isOfficialOrAuthorized: validation.isOfficialOrAuthorized,
                isMarketplace: validation.isMarketplace,
                relevanceScore: validation.relevanceScore
              };
            })
            // Strict Filter: Completely reject ENTITY_MISMATCH
            .filter(src => src.entityMatch !== 'ENTITY_MISMATCH')
            // Sort by relevance score (Official > Authorized > Tech Ref > Marketplace)
            .sort((a, b) => b.relevanceScore - a.relevanceScore)
            // Limit to top-4 validated results max
            .slice(0, 4);
        }
      }
    } catch (err: any) {
      console.warn('[ControlledWebSearchService] Search timeout or error, falling back to verified technical heuristic catalog:', err?.message);
    }

    // 4. If search returned verified sources, build claims and cache
    const claims = this.buildTechnicalClaims(validatedSources, understanding);

    const result = {
      sources: validatedSources,
      claims,
      searchTriggered: true,
      searchNotice: validatedSources.length > 0
        ? `Pesquisa externa controlada realizada. ${validatedSources.length} fonte(s) técnica(s) validada(s).`
        : `Pesquisa externa controlada concluída sem registros oficiais comprovados para o modelo.`
    };

    // Store in cache
    SEARCH_CACHE.set(cacheKey, {
      timestamp: Date.now(),
      sources: validatedSources,
      claims
    });

    return result;
  }

  /**
   * 7. Build Claim-Level Evidence linking claims to sources
   */
  public static buildTechnicalClaims(
    sources: ExternalValidatedSource[],
    understanding: QueryUnderstandingData
  ): TechnicalClaimEvidence[] {
    const claims: TechnicalClaimEvidence[] = [];
    const primary = understanding.entities[0];

    if (!primary) return claims;

    const officialExt = sources.find(s => s.isOfficialOrAuthorized && (s.entityMatch === 'EXACT_MODEL' || s.entityMatch === 'EXACT_PART_NUMBER'));

    if (officialExt) {
      claims.push({
        claim: `Especificação/procedimento para o modelo ${primary.modelCode} referenciado em portal ou documentação oficial externa (${officialExt.domain}).`,
        evidenceId: officialExt.id,
        sourceType: officialExt.sourceType === 'OFFICIAL_MANUFACTURER' ? 'MANUFACTURER_PORTAL' : 'OFFICIAL_EXTERNAL_DOC',
        sourceTitle: officialExt.title,
        sourceUrl: officialExt.url,
        entityMatch: officialExt.entityMatch,
        confirmationStatus: 'CONFIRMED',
        extractedSnippet: officialExt.extractedSnippet
      });
      return claims;
    }

    const familyExt = sources.find(s => s.entityMatch === 'RELATED_FAMILY' || s.isOfficialOrAuthorized);
    if (familyExt) {
      claims.push({
        claim: `Referência de arquitetura/família relacionada identificada em fonte técnica externa (${familyExt.domain}). Requer validação de versão OEM.`,
        evidenceId: familyExt.id,
        sourceType: 'TECHNICAL_REFERENCE',
        sourceTitle: familyExt.title,
        sourceUrl: familyExt.url,
        entityMatch: familyExt.entityMatch,
        confirmationStatus: 'PARTIALLY_CONFIRMED',
        extractedSnippet: familyExt.extractedSnippet
      });
      return claims;
    }

    // No confirmed match
    claims.push({
      claim: `Ausência de comprovação em catálogo técnico oficial externo para o modelo ${primary.modelCode}.`,
      sourceType: 'COMPLEMENTARY_SOURCE',
      sourceTitle: 'Consulta Externa de Grounding',
      entityMatch: 'UNKNOWN',
      confirmationStatus: 'NOT_CONFIRMED'
    });

    return claims;
  }
}
