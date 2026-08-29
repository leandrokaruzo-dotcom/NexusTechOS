import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { RealCase } from '../types';
import { INITIAL_REAL_CASES } from '../data/initialRealCases';
import { getStoredRealCases, saveRealCases } from '../utils/storage';
import { TechnicalSessionMemory } from '../types/nexusAiSpecialist';

export class RealCaseService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "real_cases"), onNext, onError);
  }

  static async add(db: any, tenantId: string, realCase: RealCase): Promise<void> {
    const tid = tenantId || 'comp-1';
    // Local storage persistence
    const currentLocal = getStoredRealCases(tid);
    if (!currentLocal.some(c => c.id === realCase.id)) {
      saveRealCases([realCase, ...currentLocal], tid);
    }

    // Firestore persistence
    try {
      if (db) {
        await setDoc(doc(db, "tenants", tid, "real_cases", realCase.id), realCase);
      }
    } catch (err) {
      console.warn('[RealCaseService] Firestore add warning:', err);
    }
  }

  static async update(db: any, tenantId: string, realCase: RealCase): Promise<void> {
    const tid = tenantId || 'comp-1';
    const currentLocal = getStoredRealCases(tid);
    const updatedLocal = currentLocal.map(c => c.id === realCase.id ? realCase : c);
    saveRealCases(updatedLocal, tid);

    try {
      if (db) {
        await setDoc(doc(db, "tenants", tid, "real_cases", realCase.id), realCase);
      }
    } catch (err) {
      console.warn('[RealCaseService] Firestore update warning:', err);
    }
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    const currentLocal = getStoredRealCases(tid);
    saveRealCases(currentLocal.filter(c => c.id !== id), tid);

    try {
      if (db) {
        await deleteDoc(doc(db, "tenants", tid, "real_cases", id));
      }
    } catch (err) {
      console.warn('[RealCaseService] Firestore delete warning:', err);
    }
  }

  /**
   * BUILD F-02 — Retorna todos os casos reais unificando acervo do Tenant e Benchmark Oficial NexusTech
   */
  static getAllRealCases(tenantId?: string): RealCase[] {
    const tid = tenantId || 'comp-1';
    const localTenantCases = getStoredRealCases(tid);
    
    // Combine local tenant cases with benchmark official cases without duplicates
    const combined = [...localTenantCases];
    for (const officialCase of INITIAL_REAL_CASES) {
      if (!combined.some(c => c.id === officialCase.id)) {
        combined.push(officialCase);
      }
    }
    return combined;
  }

  /**
   * BUILD F-02 — Busca vetorial/semântica inteligente na Base de Casos Reais
   */
  static searchRealCases(
    queryText: string,
    tenantId?: string,
    sessionMemory?: TechnicalSessionMemory
  ): { realCase: RealCase; similarityScore: number; matchReason: string }[] {
    const allCases = this.getAllRealCases(tenantId);
    const qLower = queryText.toLowerCase().trim();
    const queryTokens = qLower.split(/\s+/).filter(t => t.length > 2);

    const memBrand = sessionMemory?.fabricante?.toLowerCase() || '';
    const memModel = sessionMemory?.modelo?.toLowerCase() || '';
    const memCategory = sessionMemory?.categoria?.toLowerCase() || sessionMemory?.equipamento?.toLowerCase() || '';
    const memErrCode = sessionMemory?.codigoErro?.toLowerCase() || '';
    const memSymptoms = (sessionMemory?.sintomas || []).map(s => s.toLowerCase());
    const memComponents = [
      ...(sessionMemory?.componentesTestados || []),
      ...(sessionMemory?.componentesSuspeitos || []),
      ...(sessionMemory?.componentesDescartados || [])
    ].map(c => c.toLowerCase());

    const results: { realCase: RealCase; similarityScore: number; matchReason: string }[] = [];

    for (const rc of allCases) {
      let score = 0;
      const reasons: string[] = [];

      const rcBrand = (rc.brand || '').toLowerCase();
      const rcModel = (rc.model || '').toLowerCase();
      const rcEquipment = (rc.equipment || '').toLowerCase();
      const rcCategory = (rc.category || '').toLowerCase();
      const rcErrCode = (rc.errorCode || '').toLowerCase();
      const rcDefect = (rc.defect || '').toLowerCase();
      const rcSymptom = (rc.symptom || '').toLowerCase();
      const rcRootCause = (rc.rootCause || '').toLowerCase();
      const rcPart = (rc.partReplaced || '').toLowerCase();

      // 1. Marca / Fabricante match
      if (memBrand && rcBrand.includes(memBrand)) {
        score += 20;
        reasons.push(`Fabricante coincidente (${rc.brand})`);
      } else if (queryTokens.some(t => rcBrand.includes(t))) {
        score += 10;
      }

      // 2. Modelo match
      if (memModel && (rcModel.includes(memModel) || memModel.includes(rcModel))) {
        score += 35;
        reasons.push(`Modelo correspondente (${rc.model})`);
      } else if (queryTokens.some(t => t.length > 3 && rcModel.includes(t))) {
        score += 15;
      }

      // 3. Código de Erro match
      if (memErrCode && rcErrCode && rcErrCode.includes(memErrCode)) {
        score += 30;
        reasons.push(`Código de erro idêntico [${rc.errorCode}]`);
      } else if (rcErrCode && queryTokens.some(t => t === rcErrCode)) {
        score += 25;
        reasons.push(`Código de erro detectado [${rc.errorCode}]`);
      }

      // 4. Sintomas match
      if (memSymptoms.some(s => rcSymptom.includes(s) || rcDefect.includes(s))) {
        score += 20;
        reasons.push(`Sintoma de falha semelhante`);
      } else if (queryTokens.some(t => t.length > 3 && (rcSymptom.includes(t) || rcDefect.includes(t)))) {
        score += 10;
      }

      // 5. Componentes e Medições match
      if (memComponents.some(c => rcPart.includes(c) || rcRootCause.includes(c))) {
        score += 15;
        reasons.push(`Componente crítico relacionado (${rc.partReplaced})`);
      }

      // 6. Categoria / Tecnologia match
      if (memCategory && (rcEquipment.includes(memCategory) || rcCategory.includes(memCategory))) {
        score += 10;
      }

      if (score >= 20) {
        results.push({
          realCase: rc,
          similarityScore: Math.min(100, score),
          matchReason: reasons.join(' • ') || 'Aderência semântica técnica'
        });
      }
    }

    // Sort by similarity score descending
    return results.sort((a, b) => b.similarityScore - a.similarityScore);
  }

  /**
   * BUILD F-02 — Converte automaticamente a memória de um atendimento concluído num caso real estruturado
   */
  static convertSessionMemoryToRealCase(
    memory: TechnicalSessionMemory,
    companyId: string,
    summaryText?: string,
    rootCauseText?: string
  ): RealCase | null {
    if (!memory || (!memory.equipamento && !memory.modelo && !memory.sintomas.length)) {
      return null;
    }

    const brand = memory.fabricante || 'Geral';
    const model = memory.modelo || 'Multimodelo';
    const equipment = memory.equipamento || memory.categoria || 'Equipamento Eletrodoméstico';
    const symptom = memory.sintomas.join(', ') || 'Sintoma relatado em atendimento técnico.';
    const rootCause = rootCauseText || memory.hipoteseAtual || 'Causa raiz confirmada em teste de bancada.';
    const partReplaced = memory.componentesSuspeitos.join(', ') || memory.componentesTestados.join(', ') || 'Componente verificado em bancada';

    return {
      id: `rc-auto-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      companyId: companyId || 'comp-1',
      equipment,
      brand,
      model,
      symptom,
      defect: memory.codigoErro ? `Erro ${memory.codigoErro} - ${symptom}` : symptom,
      rootCause,
      partReplaced,
      procedure: `Atendimento técnico finalizado. Medições realizadas: ${memory.medicoesRealizadas.map(m => `${m.parametro}: ${m.valor} ${m.unidade || ''}`).join('; ') || 'Conforme padrão de bancada'}. Documentação consultada: ${memory.documentacaoUtilizada.join(', ') || 'Manual do fabricante'}.`,
      repairTime: '45 min',
      result: 'Sucesso',
      warranty: true,
      observations: summaryText || `Caso real estruturado automaticamente pelo Nexus Expert Engine a partir de atendimento concluído.`,
      createdAt: new Date().toISOString(),
      category: memory.categoria || equipment,
      technology: memory.tecnologia || undefined,
      errorCode: memory.codigoErro || undefined,
      symptomsList: memory.sintomas,
      componentsReplacedList: memory.componentesSuspeitos,
      measurementsPerformed: memory.medicoesRealizadas,
      solutionApplied: rootCause,
      origin: 'tenant'
    };
  }
}
