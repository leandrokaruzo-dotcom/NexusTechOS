import { KnowledgeCandidate, CandidateCuratorStatus } from '../types/nexusAiSpecialist';
import { addGlobalDocument } from './GlobalKnowledgeService';
import { GlobalUserRef } from '../types/globalKnowledge';
import { NexusTechnicalGraphService } from './NexusTechnicalGraphService';

const STORAGE_KNOWLEDGE_CANDIDATES_KEY = 'nexustech_knowledge_candidates_v1';

export class CandidateCuratorService {
  /**
   * Retrieves all knowledge candidates from local storage.
   * Multi-tenant safe: filters by tenant if tenantId is passed, or returns global + tenant candidates.
   */
  public static getCandidates(tenantId?: string): KnowledgeCandidate[] {
    try {
      const raw = localStorage.getItem(STORAGE_KNOWLEDGE_CANDIDATES_KEY);
      if (!raw) return [];
      const parsed: KnowledgeCandidate[] = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      if (!tenantId) {
        // Global / SuperAdmin view: return global candidates or all
        return parsed;
      }

      // Tenant view: only return global candidates or candidates belonging to this tenant
      return parsed.filter(c => c.scope === 'GLOBAL_CANDIDATE' || c.tenantId === tenantId);
    } catch (e) {
      console.warn('[CandidateCuratorService] Erro ao ler candidatos de curadoria:', e);
      return [];
    }
  }

  /**
   * Saves or updates a knowledge candidate.
   * NEVER saves directly into official knowledge collections (global_knowledge_documents).
   */
  public static saveCandidate(candidate: KnowledgeCandidate): void {
    try {
      const list = this.getCandidates();
      const existingIndex = list.findIndex(c => c.id === candidate.id);
      
      if (existingIndex >= 0) {
        list[existingIndex] = {
          ...list[existingIndex],
          ...candidate,
          // Preserve creation date
          createdAt: list[existingIndex].createdAt
        };
      } else {
        list.unshift(candidate);
      }

      // Cap at 100 recent candidates to prevent local storage exhaustion
      const trimmed = list.slice(0, 100);
      localStorage.setItem(STORAGE_KNOWLEDGE_CANDIDATES_KEY, JSON.stringify(trimmed));
    } catch (e) {
      console.warn('[CandidateCuratorService] Erro ao salvar candidato de curadoria:', e);
    }
  }

  /**
   * Checks if an equivalent candidate already exists (by model/partNumber and field/value)
   */
  public static findEquivalentCandidate(
    manufacturer: string,
    model?: string,
    partNumber?: string,
    field?: string,
    normalizedValue?: string | number
  ): KnowledgeCandidate | undefined {
    const list = this.getCandidates();
    const manUpper = (manufacturer || '').toUpperCase().trim();
    const modUpper = (model || '').toUpperCase().trim();
    const pnUpper = (partNumber || '').toUpperCase().trim();

    return list.find(c => {
      const cMan = (c.manufacturer || '').toUpperCase().trim();
      const cMod = (c.model || '').toUpperCase().trim();
      const cPn = (c.partNumber || '').toUpperCase().trim();

      const sameEntity = (modUpper && cMod === modUpper) || (pnUpper && cPn === pnUpper) || (manUpper && cMan === manUpper && cMod === modUpper);
      if (!sameEntity) return false;

      if (!field) return true;

      return c.claims.some(claim => {
        const sameField = claim.field.toLowerCase() === field.toLowerCase();
        if (!sameField) return false;
        if (normalizedValue !== undefined) {
          return String(claim.normalizedValue).toLowerCase() === String(normalizedValue).toLowerCase();
        }
        return true;
      });
    });
  }

  /**
   * Updates the curation status of a candidate.
   * Allowed statuses: PENDING_REVIEW, APPROVED, REJECTED, NEEDS_MORE_EVIDENCE.
   * Human-in-the-loop: Gemini cannot approve automatically.
   */
  public static updateCandidateStatus(
    candidateId: string,
    newStatus: CandidateCuratorStatus,
    reviewerRef?: { userId: string; userName: string }
  ): boolean {
    try {
      const list = this.getCandidates();
      const candidate = list.find(c => c.id === candidateId);
      if (!candidate) return false;

      candidate.status = newStatus;
      candidate.sourceLastVerifiedAt = new Date().toISOString();

      localStorage.setItem(STORAGE_KNOWLEDGE_CANDIDATES_KEY, JSON.stringify(list));
      console.log(`[CandidateCuratorService] Candidato ${candidateId} atualizado para status "${newStatus}" por ${reviewerRef?.userName || 'Revisor'}.`);
      return true;
    } catch (e) {
      console.warn('[CandidateCuratorService] Erro ao atualizar status do candidato:', e);
      return false;
    }
  }

  /**
   * Human Curation Approval: Moves candidate from review queue into the official Global Knowledge Hub.
   * Strictly requires human action (never automatic).
   */
  public static async approveCandidateToGlobal(
    candidateId: string,
    reviewer: GlobalUserRef
  ): Promise<{ success: boolean; docId?: string; error?: string }> {
    try {
      const list = this.getCandidates();
      const candidate = list.find(c => c.id === candidateId);
      if (!candidate) {
        return { success: false, error: 'Candidato não encontrado na fila de curadoria.' };
      }

      // 1. Build Document payload
      const claimsSummary = candidate.claims
        .map(c => `- **${c.field}**: ${c.normalizedValue} ${c.unit || ''} (Condição: ${c.condition || 'Padrão'})`)
        .join('\n');

      const sourcesList = (candidate.sourceUrls || [])
        .map(url => `- [Fonte Externa](${url})`)
        .join('\n');

      const fullText = `# ${candidate.title}

## Especificação Técnica Curada e Homologada
**Equipamento:** ${candidate.manufacturer} ${candidate.model || ''}
${candidate.partNumber ? `**Part Number OEM:** ${candidate.partNumber}` : ''}
**Nível de Confirmação:** ${candidate.confidenceStatus}
**Curador Responsável:** ${reviewer.userName} (${reviewer.userEmail})
**Data de Aprovação:** ${new Date().toLocaleDateString('pt-BR')}

---

### Grandezas e Parâmetros Validados:
${claimsSummary}

---

### Fontes Técnicas Externas Validadas:
${sourcesList}

---
*Documento gerado via Curadoria Assistida NexusTech OS (Fase 2.5) com revisão humana mandatória.*
`;

      const newDoc = await addGlobalDocument(
        {
          nome: candidate.title,
          categoria: 'manuals',
          tipoEquipamento: candidate.category || 'Refrigerador',
          fabricante: candidate.manufacturer,
          modelo: candidate.model || 'Geral',
          idioma: 'pt-BR',
          urlStorage: '',
          nomeArquivoOriginal: `${candidate.model || 'especificacao'}.md`,
          tipoArquivo: 'txt',
          tamanhoBytes: new Blob([fullText]).size,
          tamanhoMb: Number((new Blob([fullText]).size / (1024 * 1024)).toFixed(2)),
          submetidoPor: reviewer,
          criadoPor: reviewer,
          descricao: `Especificação técnica para ${candidate.manufacturer} ${candidate.model || ''}. Homologado via curadoria assistida.`,
          extractedText: fullText
        },
        reviewer,
        new Blob([fullText], { type: 'text/markdown' })
      );

      // 2. Mark candidate as approved
      this.updateCandidateStatus(candidateId, 'APPROVED', { userId: reviewer.userId, userName: reviewer.userName });

      // 3. FASE 3: Index approved knowledge into the Structured Knowledge Graph
      try {
        await NexusTechnicalGraphService.indexFromApprovedCandidate(candidate, newDoc.id);
      } catch (graphErr) {
        console.warn('[CandidateCuratorService] Aviso na indexação do Grafo de Conhecimento:', graphErr);
      }

      return { success: true, docId: newDoc.id };
    } catch (e: any) {
      console.error('[CandidateCuratorService] Erro ao aprovar candidato para o acervo:', e);
      return { success: false, error: e?.message || 'Falha ao salvar no acervo global.' };
    }
  }

  /**
   * Removes a candidate from review queue
   */
  public static removeCandidate(candidateId: string): boolean {
    try {
      const list = this.getCandidates();
      const filtered = list.filter(c => c.id !== candidateId);
      localStorage.setItem(STORAGE_KNOWLEDGE_CANDIDATES_KEY, JSON.stringify(filtered));
      return true;
    } catch (e) {
      console.warn('[CandidateCuratorService] Erro ao remover candidato:', e);
      return false;
    }
  }
}
