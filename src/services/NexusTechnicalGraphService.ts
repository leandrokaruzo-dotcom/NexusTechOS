import {
  KnowledgeEntity,
  KnowledgeEdge,
  KnowledgeEntityType,
  KnowledgeRelationType,
  StructuredSpecification,
  TechnicalPattern,
  GraphQueryResult,
  KnowledgeCandidate
} from '../types/nexusAiSpecialist';
import { GlobalKnowledgeDocument } from '../types/globalKnowledge';
import { RealCase } from '../types';
import { getPrepopulatedTechnicalDatabase } from '../data/technicalDatabase';
import { INITIAL_REAL_CASES } from '../data/initialRealCases';
import { getStoredRealCases } from '../utils/storage';

const STORAGE_GRAPH_ENTITIES_GLOBAL_KEY = 'nexustech_graph_entities_global_v1';
const STORAGE_GRAPH_EDGES_GLOBAL_KEY = 'nexustech_graph_edges_global_v1';
const STORAGE_GRAPH_SEEDED_KEY = 'nexustech_graph_seeded_v1';

export class NexusTechnicalGraphService {
  private static isInitialized = false;

  /**
   * Normalizes any raw string into a clean, deterministic identifier key
   */
  public static normalizeKey(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove accents
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .trim();
  }

  /**
   * Deterministic ID generation for Entities
   */
  public static generateEntityId(
    type: KnowledgeEntityType,
    canonicalName: string,
    context?: string
  ): string {
    const normName = this.normalizeKey(canonicalName);
    const normCtx = context ? this.normalizeKey(context) : '';

    switch (type) {
      case 'MANUFACTURER':
        return `MANUFACTURER:${normName}`;
      case 'MODEL':
        return normCtx ? `MODEL:${normCtx}:${normName}` : `MODEL:${normName}`;
      case 'PRODUCT_FAMILY':
        return `FAMILY:${normName}`;
      case 'COMPONENT':
        return `COMPONENT:${normName}`;
      case 'PART_NUMBER':
        return `PART_NUMBER:${normName}`;
      case 'ERROR_CODE':
        return normCtx ? `ERROR_CODE:${normCtx}:${normName}` : `ERROR_CODE:${normName}`;
      case 'SYMPTOM':
        return `SYMPTOM:${normName}`;
      case 'SPECIFICATION':
        return normCtx ? `SPECIFICATION:${normCtx}:${normName}` : `SPECIFICATION:${normName}`;
      case 'PROCEDURE':
        return `PROCEDURE:${normName}`;
      case 'DOCUMENT':
        return `DOCUMENT:${canonicalName.trim()}`;
      case 'REAL_CASE':
        return `REAL_CASE:${canonicalName.trim()}`;
      default:
        return `${type}:${normName}`;
    }
  }

  /**
   * Deterministic ID generation for Edges
   */
  public static generateEdgeId(
    fromEntityId: string,
    relationType: string,
    toEntityId: string
  ): string {
    return `EDGE:${fromEntityId}--${relationType}--${toEntityId}`;
  }

  /**
   * Retrieves Entities partitioned by scope (Global + Tenant)
   */
  public static getEntities(tenantId?: string): KnowledgeEntity[] {
    this.ensureInitialized();
    const globalEntities = this.getGlobalEntitiesFromStorage();
    if (!tenantId || tenantId === 'global') {
      return globalEntities;
    }

    const tenantEntities = this.getTenantEntitiesFromStorage(tenantId);
    const entityMap = new Map<string, KnowledgeEntity>();

    // Global entities first
    globalEntities.forEach(e => entityMap.set(e.id, e));
    // Tenant entities override or supplement
    tenantEntities.forEach(e => entityMap.set(e.id, e));

    return Array.from(entityMap.values());
  }

  /**
   * Retrieves Edges partitioned by scope (Global + Tenant)
   */
  public static getEdges(tenantId?: string): KnowledgeEdge[] {
    this.ensureInitialized();
    const globalEdges = this.getGlobalEdgesFromStorage();
    if (!tenantId || tenantId === 'global') {
      return globalEdges;
    }

    const tenantEdges = this.getTenantEdgesFromStorage(tenantId);
    const edgeMap = new Map<string, KnowledgeEdge>();

    globalEdges.forEach(e => edgeMap.set(e.id, e));
    tenantEdges.forEach(e => edgeMap.set(e.id, e));

    return Array.from(edgeMap.values());
  }

  /**
   * Saves or merges an entity into the Graph with strict deduplication
   */
  public static saveEntity(entity: KnowledgeEntity): KnowledgeEntity {
    const isTenant = entity.scope === 'TENANT' && entity.tenantId;
    const existingList = isTenant
      ? this.getTenantEntitiesFromStorage(entity.tenantId!)
      : this.getGlobalEntitiesFromStorage();

    const idx = existingList.findIndex(e => e.id === entity.id || e.normalizedKey === entity.normalizedKey);
    let finalEntity: KnowledgeEntity;

    if (idx >= 0) {
      // Merge sourceIds without duplicating
      const mergedSources = Array.from(new Set([...existingList[idx].sourceIds, ...entity.sourceIds]));
      finalEntity = {
        ...existingList[idx],
        ...entity,
        sourceIds: mergedSources,
        metadata: { ...(existingList[idx].metadata || {}), ...(entity.metadata || {}) },
        createdAt: existingList[idx].createdAt,
        updatedAt: Date.now()
      };
      existingList[idx] = finalEntity;
    } else {
      finalEntity = {
        ...entity,
        createdAt: entity.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      existingList.push(finalEntity);
    }

    if (isTenant) {
      this.saveTenantEntitiesToStorage(entity.tenantId!, existingList);
    } else {
      this.saveGlobalEntitiesToStorage(existingList);
    }

    return finalEntity;
  }

  /**
   * Saves or merges an edge into the Graph with MANDATORY evidence validation
   */
  public static saveEdge(edge: KnowledgeEdge): KnowledgeEdge | null {
    // MANDATORY RULE: No edge can be created without verifiable evidenceIds
    if (!edge.evidenceIds || edge.evidenceIds.length === 0) {
      console.warn(`[NexusTechnicalGraphService] BLOQUEIO DE SEGURANÇA: Edge ${edge.relationType} rejeitado sem evidenceId.`);
      return null;
    }

    const isTenant = edge.scope === 'TENANT' && edge.tenantId;
    const existingList = isTenant
      ? this.getTenantEdgesFromStorage(edge.tenantId!)
      : this.getGlobalEdgesFromStorage();

    const edgeId = edge.id || this.generateEdgeId(edge.fromEntityId, edge.relationType, edge.toEntityId);
    const idx = existingList.findIndex(e => e.id === edgeId || (e.fromEntityId === edge.fromEntityId && e.toEntityId === edge.toEntityId && e.relationType === edge.relationType));

    let finalEdge: KnowledgeEdge;
    if (idx >= 0) {
      const mergedEvidences = Array.from(new Set([...existingList[idx].evidenceIds, ...edge.evidenceIds]));
      finalEdge = {
        ...existingList[idx],
        ...edge,
        id: edgeId,
        evidenceIds: mergedEvidences,
        metadata: { ...(existingList[idx].metadata || {}), ...(edge.metadata || {}) },
        createdAt: existingList[idx].createdAt,
        updatedAt: Date.now()
      };
      existingList[idx] = finalEdge;
    } else {
      finalEdge = {
        ...edge,
        id: edgeId,
        createdAt: edge.createdAt || Date.now(),
        updatedAt: Date.now()
      };
      existingList.push(finalEdge);
    }

    if (isTenant) {
      this.saveTenantEdgesToStorage(edge.tenantId!, existingList);
    } else {
      this.saveGlobalEdgesToStorage(existingList);
    }

    return finalEdge;
  }

  /**
   * FASE 2.5 Hook: Indexes validated technical knowledge into the Graph upon Human Curator Approval
   */
  public static async indexFromApprovedCandidate(
    candidate: KnowledgeCandidate,
    documentId: string
  ): Promise<{ entitiesCreated: number; edgesCreated: number }> {
    let entitiesCreated = 0;
    let edgesCreated = 0;

    const brand = candidate.manufacturer || 'Genérico';
    const model = candidate.model;
    const partNumber = candidate.partNumber;
    const comp = candidate.component || 'Componente Geral';
    const docEvidenceId = documentId || `cand-${candidate.id}`;

    // 1. Manufacturer Entity
    const mfgEntity = this.saveEntity({
      id: this.generateEntityId('MANUFACTURER', brand),
      type: 'MANUFACTURER',
      canonicalName: brand,
      normalizedKey: this.normalizeKey(brand),
      scope: 'GLOBAL',
      sourceIds: [docEvidenceId],
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    entitiesCreated++;

    // 2. Model Entity (if specified)
    let modelEntity: KnowledgeEntity | undefined = undefined;
    if (model) {
      modelEntity = this.saveEntity({
        id: this.generateEntityId('MODEL', model, brand),
        type: 'MODEL',
        canonicalName: model,
        normalizedKey: this.normalizeKey(`${brand}_${model}`),
        manufacturer: brand,
        model,
        scope: 'GLOBAL',
        sourceIds: [docEvidenceId],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      entitiesCreated++;

      // Edge: MANUFACTURER --HAS_MODEL--> MODEL
      const edgeMfgMod = this.saveEdge({
        id: this.generateEdgeId(mfgEntity.id, 'HAS_MODEL', modelEntity.id),
        fromEntityId: mfgEntity.id,
        toEntityId: modelEntity.id,
        relationType: 'HAS_MODEL',
        evidenceIds: [docEvidenceId],
        confidenceStatus: 'CONFIRMED',
        sourceType: 'APPROVED_CANDIDATE',
        scope: 'GLOBAL',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      if (edgeMfgMod) edgesCreated++;
    }

    // 3. Component Entity
    const compEntity = this.saveEntity({
      id: this.generateEntityId('COMPONENT', comp),
      type: 'COMPONENT',
      canonicalName: comp,
      normalizedKey: this.normalizeKey(comp),
      scope: 'GLOBAL',
      sourceIds: [docEvidenceId],
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    entitiesCreated++;

    if (modelEntity) {
      // Edge: MODEL --HAS_COMPONENT--> COMPONENT
      const edgeModComp = this.saveEdge({
        id: this.generateEdgeId(modelEntity.id, 'HAS_COMPONENT', compEntity.id),
        fromEntityId: modelEntity.id,
        toEntityId: compEntity.id,
        relationType: 'HAS_COMPONENT',
        evidenceIds: [docEvidenceId],
        confidenceStatus: 'CONFIRMED',
        sourceType: 'APPROVED_CANDIDATE',
        scope: 'GLOBAL',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      if (edgeModComp) edgesCreated++;
    }

    // 4. Part Number Entity (if present)
    if (partNumber) {
      const partEntity = this.saveEntity({
        id: this.generateEntityId('PART_NUMBER', partNumber),
        type: 'PART_NUMBER',
        canonicalName: partNumber,
        normalizedKey: this.normalizeKey(partNumber),
        manufacturer: brand,
        scope: 'GLOBAL',
        sourceIds: [docEvidenceId],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      entitiesCreated++;

      if (modelEntity) {
        // Edge: MODEL --USES_PART--> PART_NUMBER
        const edgeModPart = this.saveEdge({
          id: this.generateEdgeId(modelEntity.id, 'USES_PART', partEntity.id),
          fromEntityId: modelEntity.id,
          toEntityId: partEntity.id,
          relationType: 'USES_PART',
          evidenceIds: [docEvidenceId],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'APPROVED_CANDIDATE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        if (edgeModPart) edgesCreated++;

        // Edge: PART_NUMBER --APPLIES_TO--> MODEL
        const edgePartMod = this.saveEdge({
          id: this.generateEdgeId(partEntity.id, 'APPLIES_TO', modelEntity.id),
          fromEntityId: partEntity.id,
          toEntityId: modelEntity.id,
          relationType: 'APPLIES_TO',
          evidenceIds: [docEvidenceId],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'APPROVED_CANDIDATE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        if (edgePartMod) edgesCreated++;
      }
    }

    // 5. Structured Specifications from Claims
    for (const claim of candidate.claims) {
      const specEntity = this.saveEntity({
        id: this.generateEntityId('SPECIFICATION', `${claim.field}_${claim.normalizedValue}`, model || brand),
        type: 'SPECIFICATION',
        canonicalName: `${claim.field}: ${claim.normalizedValue}`,
        normalizedKey: this.normalizeKey(`${model || brand}_${claim.field}_${claim.normalizedValue}`),
        metadata: {
          parameter: claim.field,
          value: claim.normalizedValue,
          unit: claim.unit,
          condition: claim.condition
        },
        scope: 'GLOBAL',
        sourceIds: [docEvidenceId, ...(claim.supportingEvidenceIds || [])],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      entitiesCreated++;

      // Edge: COMPONENT --HAS_SPECIFICATION--> SPECIFICATION
      const edgeCompSpec = this.saveEdge({
        id: this.generateEdgeId(compEntity.id, 'HAS_SPECIFICATION', specEntity.id),
        fromEntityId: compEntity.id,
        toEntityId: specEntity.id,
        relationType: 'HAS_SPECIFICATION',
        evidenceIds: [docEvidenceId, ...(claim.supportingEvidenceIds || [])],
        confidenceStatus: claim.status === 'CONFIRMED' ? 'CONFIRMED' : 'SUPPORTED',
        sourceType: 'APPROVED_CANDIDATE',
        scope: 'GLOBAL',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      if (edgeCompSpec) edgesCreated++;

      if (modelEntity) {
        // Edge: MODEL --HAS_SPECIFICATION--> SPECIFICATION
        const edgeModSpec = this.saveEdge({
          id: this.generateEdgeId(modelEntity.id, 'HAS_SPECIFICATION', specEntity.id),
          fromEntityId: modelEntity.id,
          toEntityId: specEntity.id,
          relationType: 'HAS_SPECIFICATION',
          evidenceIds: [docEvidenceId, ...(claim.supportingEvidenceIds || [])],
          confidenceStatus: claim.status === 'CONFIRMED' ? 'CONFIRMED' : 'SUPPORTED',
          sourceType: 'APPROVED_CANDIDATE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        if (edgeModSpec) edgesCreated++;
      }
    }

    console.log(`[NexusTechnicalGraphService] Conhecimento aprovado indexado no Grafo: ${entitiesCreated} entidades, ${edgesCreated} edges.`);
    return { entitiesCreated, edgesCreated };
  }

  /**
   * Controlled backfill indexer for an individual document
   */
  public static async indexKnowledgeGraphFromExistingDocument(
    doc: GlobalKnowledgeDocument,
    tenantId?: string
  ): Promise<{ entitiesCreated: number; edgesCreated: number }> {
    let entitiesCreated = 0;
    let edgesCreated = 0;

    const brand = doc.fabricante || 'Genérico';
    const model = doc.modelo;
    const scope = (doc as any).origem === 'tenant' || (doc.categoria as string) === 'tenant_private' || tenantId ? 'TENANT' : 'GLOBAL';
    const effectiveTenantId = scope === 'TENANT' ? (tenantId || 'comp-1') : undefined;

    // Document Entity
    const docEntity = this.saveEntity({
      id: this.generateEntityId('DOCUMENT', doc.id),
      type: 'DOCUMENT',
      canonicalName: doc.nome,
      normalizedKey: this.normalizeKey(doc.nome),
      scope,
      tenantId: effectiveTenantId,
      sourceIds: [doc.id],
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    entitiesCreated++;

    // Manufacturer Entity
    const mfgEntity = this.saveEntity({
      id: this.generateEntityId('MANUFACTURER', brand),
      type: 'MANUFACTURER',
      canonicalName: brand,
      normalizedKey: this.normalizeKey(brand),
      scope,
      tenantId: effectiveTenantId,
      sourceIds: [doc.id],
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    entitiesCreated++;

    if (model && model !== 'Geral') {
      const modelEntity = this.saveEntity({
        id: this.generateEntityId('MODEL', model, brand),
        type: 'MODEL',
        canonicalName: model,
        normalizedKey: this.normalizeKey(`${brand}_${model}`),
        manufacturer: brand,
        model,
        scope,
        tenantId: effectiveTenantId,
        sourceIds: [doc.id],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      entitiesCreated++;

      // Edge: DOCUMENT --DESCRIBES--> MODEL
      const edgeDocMod = this.saveEdge({
        id: this.generateEdgeId(docEntity.id, 'DESCRIBES', modelEntity.id),
        fromEntityId: docEntity.id,
        toEntityId: modelEntity.id,
        relationType: 'DESCRIBES',
        evidenceIds: [doc.id],
        confidenceStatus: 'CONFIRMED',
        sourceType: 'OFFICIAL_DOCUMENT',
        scope,
        tenantId: effectiveTenantId,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      if (edgeDocMod) edgesCreated++;

      // Edge: MANUFACTURER --HAS_MODEL--> MODEL
      const edgeMfgMod = this.saveEdge({
        id: this.generateEdgeId(mfgEntity.id, 'HAS_MODEL', modelEntity.id),
        fromEntityId: mfgEntity.id,
        toEntityId: modelEntity.id,
        relationType: 'HAS_MODEL',
        evidenceIds: [doc.id],
        confidenceStatus: 'CONFIRMED',
        sourceType: 'OFFICIAL_DOCUMENT',
        scope,
        tenantId: effectiveTenantId,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      if (edgeMfgMod) edgesCreated++;
    }

    return { entitiesCreated, edgesCreated };
  }

  /**
   * Computes Structured Technical Patterns from Real Cases (Benchmarked + Tenant Private)
   */
  public static computeTechnicalPatterns(
    modelCode?: string,
    symptomQuery?: string,
    tenantId?: string
  ): TechnicalPattern[] {
    const allCases = getStoredRealCases(tenantId || 'comp-1');
    const combinedCases = [...INITIAL_REAL_CASES];
    for (const c of allCases) {
      if (!combinedCases.some(cc => cc.id === c.id)) {
        combinedCases.push(c);
      }
    }

    const normModel = modelCode ? this.normalizeKey(modelCode) : '';
    const normSymptom = symptomQuery ? this.normalizeKey(symptomQuery) : '';

    // Group cases by (model, symptom)
    const grouped = new Map<string, RealCase[]>();

    for (const c of combinedCases) {
      const cModelNorm = this.normalizeKey(c.model || '');
      const cSymptomNorm = this.normalizeKey(c.symptom || c.defect || '');

      if (normModel && !cModelNorm.includes(normModel) && !normModel.includes(cModelNorm)) {
        continue;
      }

      if (normSymptom && !cSymptomNorm.includes(normSymptom) && !normSymptom.includes(cSymptomNorm)) {
        continue;
      }

      const key = `${c.brand}_${c.model}_${cSymptomNorm.substring(0, 30)}`;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(c);
    }

    const patterns: TechnicalPattern[] = [];

    for (const [key, cases] of grouped.entries()) {
      const sampleSize = cases.length;
      if (sampleSize === 0) continue;

      const first = cases[0];
      const compCounts = new Map<string, { count: number; partNumbers: Set<string> }>();

      for (const c of cases) {
        const comp = c.partReplaced || c.rootCause || 'Componente Específico';
        const normComp = this.normalizeKey(comp);
        if (!compCounts.has(normComp)) {
          compCounts.set(normComp, { count: 0, partNumbers: new Set<string>() });
        }
        const entry = compCounts.get(normComp)!;
        entry.count += 1;
        if (c.componentsReplacedList && c.componentsReplacedList.length > 0) {
          c.componentsReplacedList.forEach(pn => entry.partNumbers.add(pn));
        }
      }

      const associatedComponents = Array.from(compCounts.entries())
        .map(([cKey, val]) => ({
          componentId: `COMPONENT:${cKey}`,
          componentName: val.partNumbers.size > 0 ? Array.from(val.partNumbers)[0] : cKey.replace(/_/g, ' '),
          occurrenceCount: val.count,
          partNumbers: Array.from(val.partNumbers)
        }))
        .sort((a, b) => b.occurrenceCount - a.occurrenceCount);

      patterns.push({
        id: `pattern-${this.normalizeKey(key)}`,
        modelCode: first.model,
        symptomId: this.generateEntityId('SYMPTOM', first.symptom || first.defect || 'Sintoma Geral'),
        symptomName: first.symptom || first.defect || 'Defeito Observado',
        associatedComponents,
        sampleSize,
        sourceCaseIds: cases.map(c => c.id),
        scope: first.companyId === 'comp-1' ? 'GLOBAL' : 'TENANT',
        tenantId: first.companyId !== 'comp-1' ? first.companyId : undefined,
        updatedAt: Date.now()
      });
    }

    return patterns;
  }

  /**
   * Master Knowledge Graph Query Engine (Graph + RAG pipeline accelerator)
   * Traverses 1 to 3 hops from query entities and gathers verified relationships
   */
  public static async queryKnowledgeGraph(params: {
    model?: string;
    brand?: string;
    component?: string;
    partNumber?: string;
    errorCode?: string;
    symptom?: string;
    intent?: string;
    maxDepth?: number;
    tenantId?: string;
  }): Promise<GraphQueryResult> {
    const startTime = Date.now();
    const maxDepth = Math.min(Math.max(params.maxDepth || 2, 1), 3);
    const tenantId = params.tenantId || 'comp-1';

    try {
      this.ensureInitialized();
      const allEntities = this.getEntities(tenantId);
      const allEdges = this.getEdges(tenantId);

      const matchedEntityMap = new Map<string, KnowledgeEntity>();
      const matchedEdgeMap = new Map<string, KnowledgeEdge>();
      const structuredSpecs: StructuredSpecification[] = [];
      const formattedTriples: string[] = [];
      const evidenceIdsSet = new Set<string>();

      const normBrand = params.brand ? this.normalizeKey(params.brand) : '';
      const normModel = params.model ? this.normalizeKey(params.model) : '';
      const normComp = params.component ? this.normalizeKey(params.component) : '';
      const normPart = params.partNumber ? this.normalizeKey(params.partNumber) : '';
      const normErr = params.errorCode ? this.normalizeKey(params.errorCode) : '';
      const normSym = params.symptom ? this.normalizeKey(params.symptom) : '';

      // 1. Seed root nodes (Depth 0)
      for (const ent of allEntities) {
        let isRootMatch = false;

        if (normModel && ent.type === 'MODEL' && (ent.normalizedKey.includes(normModel) || normModel.includes(ent.normalizedKey))) {
          isRootMatch = true;
        } else if (normPart && ent.type === 'PART_NUMBER' && (ent.normalizedKey.includes(normPart) || normPart.includes(ent.normalizedKey))) {
          isRootMatch = true;
        } else if (normErr && ent.type === 'ERROR_CODE' && (ent.normalizedKey.includes(normErr) || normErr.includes(ent.normalizedKey))) {
          isRootMatch = true;
        } else if (normComp && ent.type === 'COMPONENT' && (ent.normalizedKey.includes(normComp) || normComp.includes(ent.normalizedKey))) {
          isRootMatch = true;
        } else if (normBrand && ent.type === 'MANUFACTURER' && ent.normalizedKey.includes(normBrand)) {
          isRootMatch = true;
        }

        if (isRootMatch) {
          matchedEntityMap.set(ent.id, ent);
          ent.sourceIds.forEach(s => evidenceIdsSet.add(s));
        }
      }

      // 2. Multi-hop Graph Traversal (Depth 1 to maxDepth)
      let currentFrontier = Array.from(matchedEntityMap.keys());
      let depthVisited = 0;

      for (let depth = 1; depth <= maxDepth; depth++) {
        if (currentFrontier.length === 0) break;
        depthVisited = depth;
        const nextFrontier: string[] = [];

        for (const fromId of currentFrontier) {
          // Outgoing edges
          const outgoing = allEdges.filter(e => e.fromEntityId === fromId);
          for (const edge of outgoing) {
            matchedEdgeMap.set(edge.id, edge);
            edge.evidenceIds.forEach(ev => evidenceIdsSet.add(ev));

            const targetEntity = allEntities.find(e => e.id === edge.toEntityId);
            if (targetEntity && !matchedEntityMap.has(targetEntity.id)) {
              matchedEntityMap.set(targetEntity.id, targetEntity);
              targetEntity.sourceIds.forEach(s => evidenceIdsSet.add(s));
              nextFrontier.push(targetEntity.id);
            }
          }

          // Incoming edges
          const incoming = allEdges.filter(e => e.toEntityId === fromId);
          for (const edge of incoming) {
            matchedEdgeMap.set(edge.id, edge);
            edge.evidenceIds.forEach(ev => evidenceIdsSet.add(ev));

            const sourceEntity = allEntities.find(e => e.id === edge.fromEntityId);
            if (sourceEntity && !matchedEntityMap.has(sourceEntity.id)) {
              matchedEntityMap.set(sourceEntity.id, sourceEntity);
              sourceEntity.sourceIds.forEach(s => evidenceIdsSet.add(s));
              nextFrontier.push(sourceEntity.id);
            }
          }
        }

        currentFrontier = nextFrontier;
      }

      // 3. Extract Structured Specifications from matched Entities & Edges
      for (const ent of matchedEntityMap.values()) {
        if (ent.type === 'SPECIFICATION' && ent.metadata) {
          structuredSpecs.push({
            parameter: (ent.metadata.parameter as string) || 'generic_spec',
            value: (ent.metadata.value as number | string) || ent.canonicalName,
            unit: ent.metadata.unit as string | undefined,
            condition: ent.metadata.condition as any,
            documentId: ent.sourceIds[0],
            confidenceStatus: 'CONFIRMED'
          });
        }
      }

      // 4. Format Human-Readable Triples for RAG context
      for (const edge of matchedEdgeMap.values()) {
        const fromEnt = matchedEntityMap.get(edge.fromEntityId) || allEntities.find(e => e.id === edge.fromEntityId);
        const toEnt = matchedEntityMap.get(edge.toEntityId) || allEntities.find(e => e.id === edge.toEntityId);

        if (fromEnt && toEnt) {
          const evidenceNotice = edge.evidenceIds.length > 0 ? ` (Evidência: ${edge.evidenceIds[0]})` : '';
          formattedTriples.push(`[${fromEnt.canonicalName}] ──${edge.relationType}──> [${toEnt.canonicalName}]${evidenceNotice}`);
        }
      }

      // 5. Extract Statistical Patterns from Real Cases
      const patterns = this.computeTechnicalPatterns(params.model, params.symptom, tenantId);

      const matchedEntitiesList = Array.from(matchedEntityMap.values());
      const matchedEdgesList = Array.from(matchedEdgeMap.values());
      const latencyMs = Date.now() - startTime;

      const audit = {
        graphEntitiesMatched: matchedEntitiesList.length,
        graphEdgesMatched: matchedEdgesList.length,
        graphDepth: depthVisited,
        graphEvidenceIds: Array.from(evidenceIdsSet),
        graphLatencyMs: latencyMs,
        graphFallback: false
      };

      return {
        entities: matchedEntitiesList,
        edges: matchedEdgesList,
        specifications: structuredSpecs,
        patterns,
        directEvidenceCount: evidenceIdsSet.size,
        nodesVisited: matchedEntitiesList.length,
        depth: depthVisited,
        formattedTriples,
        audit
      };
    } catch (err) {
      console.warn('[NexusTechnicalGraphService] Falha na consulta ao Grafo de Conhecimento, executando fallback seguro:', err);
      return {
        entities: [],
        edges: [],
        specifications: [],
        patterns: [],
        directEvidenceCount: 0,
        nodesVisited: 0,
        depth: 0,
        formattedTriples: [],
        audit: {
          graphEntitiesMatched: 0,
          graphEdgesMatched: 0,
          graphDepth: 0,
          graphEvidenceIds: [],
          graphLatencyMs: Date.now() - startTime,
          graphFallback: true
        }
      };
    }
  }

  // ==========================================
  // INTERNAL LAZY SEEDING & STORAGE HELPERS
  // ==========================================

  private static ensureInitialized(): void {
    if (this.isInitialized) return;
    try {
      const seeded = localStorage.getItem(STORAGE_GRAPH_SEEDED_KEY);
      if (!seeded) {
        this.seedInitialGraph();
        localStorage.setItem(STORAGE_GRAPH_SEEDED_KEY, 'true');
      }
      this.isInitialized = true;
    } catch (e) {
      console.warn('[NexusTechnicalGraphService] Erro na inicialização lazy do Grafo:', e);
    }
  }

  private static seedInitialGraph(): void {
    const techDb = getPrepopulatedTechnicalDatabase();
    const globalEntities: KnowledgeEntity[] = [];
    const globalEdges: KnowledgeEdge[] = [];

    const addEnt = (e: KnowledgeEntity) => {
      if (!globalEntities.some(existing => existing.id === e.id)) {
        globalEntities.push(e);
      }
    };

    const addEdg = (ed: KnowledgeEdge) => {
      if (ed.evidenceIds && ed.evidenceIds.length > 0) {
        if (!globalEdges.some(existing => existing.id === ed.id)) {
          globalEdges.push(ed);
        }
      }
    };

    // 1. Seed Manufacturers
    for (const mfg of techDb.manufacturers || []) {
      const mfgId = this.generateEntityId('MANUFACTURER', mfg.name);
      addEnt({
        id: mfgId,
        type: 'MANUFACTURER',
        canonicalName: mfg.name,
        normalizedKey: this.normalizeKey(mfg.name),
        scope: 'GLOBAL',
        sourceIds: ['seed_technical_database'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      for (const brand of mfg.brands || []) {
        const brandId = this.generateEntityId('MANUFACTURER', brand);
        addEnt({
          id: brandId,
          type: 'MANUFACTURER',
          canonicalName: brand,
          normalizedKey: this.normalizeKey(brand),
          scope: 'GLOBAL',
          sourceIds: ['seed_technical_database'],
          createdAt: Date.now(),
          updatedAt: Date.now()
        });

        addEdg({
          id: this.generateEdgeId(brandId, 'BELONGS_TO_GROUP', mfgId),
          fromEntityId: brandId,
          toEntityId: mfgId,
          relationType: 'BELONGS_TO_GROUP',
          evidenceIds: ['seed_technical_database'],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'TECHNICAL_DATABASE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
    }

    // 2. Seed Models & Relationships
    for (const mod of techDb.models || []) {
      const brand = mod.brand || 'Genérico';
      const modId = this.generateEntityId('MODEL', mod.model, brand);
      addEnt({
        id: modId,
        type: 'MODEL',
        canonicalName: mod.model,
        normalizedKey: this.normalizeKey(`${brand}_${mod.model}`),
        manufacturer: brand,
        model: mod.model,
        metadata: { category: mod.type, voltage: mod.voltage },
        scope: 'GLOBAL',
        sourceIds: ['seed_technical_database'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      const brandId = this.generateEntityId('MANUFACTURER', brand);
      addEdg({
        id: this.generateEdgeId(brandId, 'HAS_MODEL', modId),
        fromEntityId: brandId,
        toEntityId: modId,
        relationType: 'HAS_MODEL',
        evidenceIds: ['seed_technical_database'],
        confidenceStatus: 'CONFIRMED',
        sourceType: 'TECHNICAL_DATABASE',
        scope: 'GLOBAL',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }

    // 3. Seed Components & Specifications
    for (const comp of techDb.components || []) {
      const compId = this.generateEntityId('COMPONENT', comp.name);
      addEnt({
        id: compId,
        type: 'COMPONENT',
        canonicalName: comp.name,
        normalizedKey: this.normalizeKey(comp.name),
        metadata: { nominalValue: comp.expectedValues, howToTest: comp.howToTest, location: comp.location },
        scope: 'GLOBAL',
        sourceIds: ['seed_technical_database'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      // If expected value exists, create specification entity
      if (comp.expectedValues) {
        const specId = this.generateEntityId('SPECIFICATION', comp.expectedValues, comp.name);
        addEnt({
          id: specId,
          type: 'SPECIFICATION',
          canonicalName: `${comp.name}: ${comp.expectedValues}`,
          normalizedKey: this.normalizeKey(`${comp.name}_${comp.expectedValues}`),
          metadata: { parameter: 'nominal_value', value: comp.expectedValues },
          scope: 'GLOBAL',
          sourceIds: ['seed_technical_database'],
          createdAt: Date.now(),
          updatedAt: Date.now()
        });

        addEdg({
          id: this.generateEdgeId(compId, 'HAS_SPECIFICATION', specId),
          fromEntityId: compId,
          toEntityId: specId,
          relationType: 'HAS_SPECIFICATION',
          evidenceIds: ['seed_technical_database'],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'TECHNICAL_DATABASE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
    }

    // 4. Seed Parts & Model Compatibility
    for (const part of techDb.parts || []) {
      const partCode = part.code || part.id;
      const partId = this.generateEntityId('PART_NUMBER', partCode);
      addEnt({
        id: partId,
        type: 'PART_NUMBER',
        canonicalName: partCode,
        normalizedKey: this.normalizeKey(partCode),
        metadata: { name: part.name, category: part.category, brand: part.brand },
        scope: 'GLOBAL',
        sourceIds: ['seed_technical_database'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      // Compatible Models
      for (const mCode of part.compatibleModels || []) {
        const targetModelId = this.generateEntityId('MODEL', mCode, part.brand);
        addEdg({
          id: this.generateEdgeId(partId, 'APPLIES_TO', targetModelId),
          fromEntityId: partId,
          toEntityId: targetModelId,
          relationType: 'APPLIES_TO',
          evidenceIds: ['seed_technical_database'],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'TECHNICAL_DATABASE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });

        addEdg({
          id: this.generateEdgeId(targetModelId, 'USES_PART', partId),
          fromEntityId: targetModelId,
          toEntityId: partId,
          relationType: 'USES_PART',
          evidenceIds: ['seed_technical_database'],
          confidenceStatus: 'CONFIRMED',
          sourceType: 'TECHNICAL_DATABASE',
          scope: 'GLOBAL',
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
      }
    }

    // 5. Seed Error Codes with Context
    for (const err of techDb.errorCodes || []) {
      const errId = this.generateEntityId('ERROR_CODE', err.code, err.relatedTrace);

      addEnt({
        id: errId,
        type: 'ERROR_CODE',
        canonicalName: err.code,
        normalizedKey: this.normalizeKey(`${err.relatedTrace}_${err.code}`),
        metadata: { name: err.name, probableCause: err.probableCause, relatedTrace: err.relatedTrace },
        scope: 'GLOBAL',
        sourceIds: ['seed_technical_database'],
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }

    this.saveGlobalEntitiesToStorage(globalEntities);
    this.saveGlobalEdgesToStorage(globalEdges);
  }

  private static getGlobalEntitiesFromStorage(): KnowledgeEntity[] {
    try {
      const raw = localStorage.getItem(STORAGE_GRAPH_ENTITIES_GLOBAL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static saveGlobalEntitiesToStorage(list: KnowledgeEntity[]): void {
    try {
      localStorage.setItem(STORAGE_GRAPH_ENTITIES_GLOBAL_KEY, JSON.stringify(list.slice(0, 1000)));
    } catch (e) {
      console.warn('[NexusTechnicalGraphService] Erro ao salvar entidades globais:', e);
    }
  }

  private static getGlobalEdgesFromStorage(): KnowledgeEdge[] {
    try {
      const raw = localStorage.getItem(STORAGE_GRAPH_EDGES_GLOBAL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static saveGlobalEdgesToStorage(list: KnowledgeEdge[]): void {
    try {
      localStorage.setItem(STORAGE_GRAPH_EDGES_GLOBAL_KEY, JSON.stringify(list.slice(0, 2000)));
    } catch (e) {
      console.warn('[NexusTechnicalGraphService] Erro ao salvar edges globais:', e);
    }
  }

  private static getTenantEntitiesFromStorage(tenantId: string): KnowledgeEntity[] {
    try {
      const raw = localStorage.getItem(`nexustech_graph_entities_tenant_${tenantId}_v1`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static saveTenantEntitiesToStorage(tenantId: string, list: KnowledgeEntity[]): void {
    try {
      localStorage.setItem(`nexustech_graph_entities_tenant_${tenantId}_v1`, JSON.stringify(list.slice(0, 500)));
    } catch (e) {
      console.warn('[NexusTechnicalGraphService] Erro ao salvar entidades do tenant:', e);
    }
  }

  private static getTenantEdgesFromStorage(tenantId: string): KnowledgeEdge[] {
    try {
      const raw = localStorage.getItem(`nexustech_graph_edges_tenant_${tenantId}_v1`);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static saveTenantEdgesToStorage(tenantId: string, list: KnowledgeEdge[]): void {
    try {
      localStorage.setItem(`nexustech_graph_edges_tenant_${tenantId}_v1`, JSON.stringify(list.slice(0, 1000)));
    } catch (e) {
      console.warn('[NexusTechnicalGraphService] Erro ao salvar edges do tenant:', e);
    }
  }
}
