import {
  TechnicalQualitySignal,
  TechnicalQualitySignalType,
  TechnicalQualitySummary,
  TechnicalBulletinCandidate,
  QualitySampleSizeClassification,
  QualitySignalLevel,
  OperationalTechnicalCase,
  OperationalTechnicalPattern,
  OperationalAnomaly
} from '../types/nexusAiSpecialist';
import { OperationalLearningService } from './OperationalLearningService';

const STORAGE_QUALITY_SUMMARY_PREFIX = 'nexustech_quality_summary_v1_';
const STORAGE_QUALITY_SIGNALS_PREFIX = 'nexustech_quality_signals_v1_';
const STORAGE_BULLETINS_PREFIX = 'nexustech_bulletin_candidates_v1_';

export class TechnicalQualityIntelligenceService {
  // ===========================================================================
  // 1. SAMPLE SIZE CLASSIFICATION & NOTICES
  // ===========================================================================
  public static classifySampleSize(n: number): {
    classification: QualitySampleSizeClassification;
    notice: string;
  } {
    if (n < 3) {
      return {
        classification: 'VERY_SMALL_SAMPLE',
        notice: `Amostra muito pequena (n = ${n}) — dados meramente referenciais sem significância estatística.`
      };
    }
    if (n < 6) {
      return {
        classification: 'SMALL_SAMPLE',
        notice: `Amostra preliminar (n = ${n}) — padrão inicial em observação operacional.`
      };
    }
    if (n < 15) {
      return {
        classification: 'MODERATE_SAMPLE',
        notice: `Amostra moderada (n = ${n}) — tendência observada em atendimentos reais do tenant.`
      };
    }
    return {
      classification: 'LARGE_SAMPLE',
      notice: `Amostra ampla (n = ${n}) — padrão operacional consolidado neste tenant.`
    };
  }

  // ===========================================================================
  // 2. QUALITY SUMMARY CALCULATION
  // ===========================================================================
  public static getQualitySummary(
    tenantId: string = 'comp-1',
    timeRangeDays: number = 90
  ): TechnicalQualitySummary {
    const allCases = OperationalLearningService.getStoredCases(tenantId);
    const allPatterns = OperationalLearningService.getStoredPatterns(tenantId);
    const allAnomalies = OperationalLearningService.getStoredAnomalies(tenantId);

    const now = Date.now();
    const fromTime = timeRangeDays > 0 ? now - timeRangeDays * 24 * 60 * 60 * 1000 : 0;
    const periodLabel = timeRangeDays > 0 ? `Últimos ${timeRangeDays} dias` : 'Histórico Completo';

    // Filter cases by date range
    const filteredCases = allCases.filter(c => (c.createdAt || c.updatedAt || 0) >= fromTime);

    // Evaluate Data Quality of available records
    let highQualityCount = 0;
    let mediumQualityCount = 0;
    let lowQualityCount = 0;

    for (const c of filteredCases) {
      if (c.quality === 'HIGH_QUALITY') highQualityCount++;
      else if (c.quality === 'MEDIUM_QUALITY') mediumQualityCount++;
      else lowQualityCount++;
    }

    const totalFiltered = filteredCases.length;
    let dataQuality: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
    let dataQualityNotice = 'Dados insuficientes para avaliação técnica de alta fidelidade.';

    if (totalFiltered >= 5) {
      const highRatio = highQualityCount / totalFiltered;
      if (highRatio >= 0.6) {
        dataQuality = 'HIGH';
        dataQualityNotice = `Qualidade dos dados alta (${Math.round(highRatio * 100)}% dos registros completos com modelo, sintomas e causas validadas).`;
      } else if ((highQualityCount + mediumQualityCount) / totalFiltered >= 0.5) {
        dataQuality = 'MEDIUM';
        dataQualityNotice = 'Qualidade dos dados moderada — alguns registros carecem de medições elétricas ou peças especificadas.';
      }
    }

    // Counts
    let resolvedCases = 0;
    let returnCases = 0;
    let reworkCases = 0;

    for (const c of filteredCases) {
      if (c.finalResult === 'RESOLVED') {
        resolvedCases++;
      } else if (c.finalResult === 'RETURN_REQUIRED') {
        returnCases++;
      }

      // Rework: if case explicitly notes rework or has previous case link
      if (
        c.finalResult === 'RETURN_REQUIRED' ||
        (c.observations || []).some(o => o.toLowerCase().includes('retrabalho') || o.toLowerCase().includes('retorno'))
      ) {
        reworkCases++;
      }
    }

    const firstVisitResolutionCount = Math.max(0, resolvedCases - (returnCases > resolvedCases ? 0 : returnCases));
    const firstVisitResolutionText = totalFiltered > 0
      ? `${firstVisitResolutionCount} de ${totalFiltered} atendimentos concluídos sem necessidade de retorno (${Math.round((firstVisitResolutionCount / totalFiltered) * 100)}%)`
      : 'Dados insuficientes no período';

    const returnRateText = totalFiltered > 0
      ? `${returnCases} de ${totalFiltered} atendimentos (${Math.round((returnCases / totalFiltered) * 100)}%)`
      : '0 atendimentos';

    const reworkRateText = totalFiltered > 0
      ? `${reworkCases} de ${totalFiltered} atendimentos (${Math.round((reworkCases / totalFiltered) * 100)}%)`
      : '0 atendimentos';

    // Model aggregation
    const modelStatsMap = new Map<string, { manufacturer?: string; total: number; returns: number; reworks: number }>();
    for (const c of filteredCases) {
      const model = (c.equipment.model || 'NÃO_ESPECIFICADO').toUpperCase().trim();
      const existing = modelStatsMap.get(model) || { manufacturer: c.equipment.manufacturer, total: 0, returns: 0, reworks: 0 };
      existing.total++;
      if (c.finalResult === 'RETURN_REQUIRED') existing.returns++;
      if (c.finalResult === 'RETURN_REQUIRED' || (c.observations || []).some(o => o.toLowerCase().includes('retrabalho'))) existing.reworks++;
      modelStatsMap.set(model, existing);
    }

    const topReturningModels = Array.from(modelStatsMap.entries())
      .filter(([m]) => m !== 'NÃO_ESPECIFICADO')
      .map(([model, stats]) => ({
        model,
        manufacturer: stats.manufacturer,
        totalCases: stats.total,
        returnCount: stats.returns,
        ratioText: `${stats.returns} retorno${stats.returns > 1 ? 's' : ''} em ${stats.total} atendimento${stats.total > 1 ? 's' : ''}`
      }))
      .sort((a, b) => b.returnCount - a.returnCount);

    // Component & Part Number aggregation
    const compStatsMap = new Map<string, { partNumber?: string; total: number; occurrences: number; returns: number }>();
    for (const c of filteredCases) {
      for (const comp of c.affectedComponents || []) {
        if (!comp) continue;
        const key = comp.toLowerCase().trim();
        const existing = compStatsMap.get(key) || {
          partNumber: c.replacedPartNumbers?.[0],
          total: totalFiltered,
          occurrences: 0,
          returns: 0
        };
        existing.occurrences++;
        if (c.finalResult === 'RETURN_REQUIRED') existing.returns++;
        compStatsMap.set(key, existing);
      }
    }

    const topRecurringComponents = Array.from(compStatsMap.entries())
      .map(([component, stats]) => ({
        component: component.charAt(0).toUpperCase() + component.slice(1),
        partNumber: stats.partNumber,
        totalCases: stats.total,
        occurrenceCount: stats.occurrences,
        returnCount: stats.returns,
        ratioText: `Observado em ${stats.occurrences} de ${stats.total} caso${stats.total > 1 ? 's' : ''}${stats.returns > 0 ? ` (${stats.returns} com retorno)` : ''}`
      }))
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount);

    // Generate Quality Signals
    const signals: TechnicalQualitySignal[] = [];

    // SIGNAL 1: High Return Models
    for (const modelItem of topReturningModels) {
      if (modelItem.returnCount >= 1 && modelItem.totalCases >= 2) {
        const { classification, notice } = this.classifySampleSize(modelItem.totalCases);
        const level: QualitySignalLevel = modelItem.returnCount >= 2 && modelItem.totalCases >= 5
          ? 'REVIEW_RECOMMENDED'
          : 'ATTENTION';

        const sigId = `sig-${tenantId}-return-${modelItem.model}-${timeRangeDays}`;
        const signalCases = filteredCases.filter(c => (c.equipment.model || '').toUpperCase().trim() === modelItem.model);

        signals.push({
          id: sigId,
          tenantId,
          type: 'HIGH_RETURN_PATTERN',
          level,
          title: `Incidência de Retorno em Garantia: Modelo ${modelItem.model}`,
          description: `${modelItem.returnCount} de ${modelItem.totalCases} atendimentos registrados para este modelo exigiram retorno após a primeira intervenção.`,
          manufacturer: modelItem.manufacturer,
          model: modelItem.model,
          sampleSize: modelItem.totalCases,
          sampleClassification: classification,
          sampleNotice: notice,
          observedCount: modelItem.returnCount,
          returnCount: modelItem.returnCount,
          resolvedCount: modelItem.totalCases - modelItem.returnCount,
          frequencyText: `${modelItem.returnCount} de ${modelItem.totalCases} atendimentos (${Math.round((modelItem.returnCount / modelItem.totalCases) * 100)}%)`,
          recommendationText: 'Revisar procedimentos de teste pré-entrega e checagem de componentes correlacionados.',
          sourceCaseIds: signalCases.map(c => c.id),
          evidenceStatus: 'OBSERVED_IN_FIELD',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now
        });
      }
    }

    // SIGNAL 2: Recurring Components
    for (const compItem of topRecurringComponents.slice(0, 4)) {
      if (compItem.occurrenceCount >= 2) {
        const { classification, notice } = this.classifySampleSize(compItem.totalCases);
        const level: QualitySignalLevel = compItem.occurrenceCount >= 3 ? 'ATTENTION' : 'INFO';
        const sigId = `sig-${tenantId}-comp-${compItem.component.replace(/\s+/g, '_')}-${timeRangeDays}`;
        const signalCases = filteredCases.filter(c => 
          (c.affectedComponents || []).some(ac => ac.toLowerCase().includes(compItem.component.toLowerCase()))
        );

        signals.push({
          id: sigId,
          tenantId,
          type: 'RECURRING_COMPONENT',
          level,
          title: `Componente com Alta Frequência de Falha: ${compItem.component}`,
          description: `O componente "${compItem.component}" foi identificado e manipulado em ${compItem.occurrenceCount} de ${compItem.totalCases} atendimentos do período.`,
          component: compItem.component,
          partNumber: compItem.partNumber,
          sampleSize: compItem.totalCases,
          sampleClassification: classification,
          sampleNotice: notice,
          observedCount: compItem.occurrenceCount,
          returnCount: compItem.returnCount,
          frequencyText: `Presente em ${compItem.occurrenceCount} de ${compItem.totalCases} casos registrados`,
          recommendationText: 'Priorizar medição preventiva deste componente na triagem inicial de bancada.',
          sourceCaseIds: signalCases.map(c => c.id),
          evidenceStatus: 'OBSERVED_IN_FIELD',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now
        });
      }
    }

    // SIGNAL 3: Part Replaced Without Resolution
    const partUnresolvedMap = new Map<string, { model?: string; total: number; unresolved: number; caseIds: string[] }>();
    for (const c of filteredCases) {
      if (c.replacedPartNumbers && c.replacedPartNumbers.length > 0) {
        for (const pn of c.replacedPartNumbers) {
          const key = pn.toUpperCase().trim();
          const existing = partUnresolvedMap.get(key) || { model: c.equipment.model, total: 0, unresolved: 0, caseIds: [] };
          existing.total++;
          existing.caseIds.push(c.id);
          if (c.finalResult === 'RETURN_REQUIRED' || c.finalResult === 'NOT_RESOLVED') {
            existing.unresolved++;
          }
          partUnresolvedMap.set(key, existing);
        }
      }
    }

    for (const [pn, stats] of partUnresolvedMap.entries()) {
      if (stats.unresolved >= 1 && stats.total >= 2) {
        const { classification, notice } = this.classifySampleSize(stats.total);
        const sigId = `sig-${tenantId}-partunres-${pn}-${timeRangeDays}`;

        signals.push({
          id: sigId,
          tenantId,
          type: 'PART_REPLACED_UNRESOLVED',
          level: 'REVIEW_RECOMMENDED',
          title: `Peça Substituída sem Resolução Definitiva: Part Number ${pn}`,
          description: `A peça ${pn} foi substituída em ${stats.total} intervenções, mas ${stats.unresolved} caso(s) exigiram retorno técnico ou não solucionaram o defeito.`,
          partNumber: pn,
          model: stats.model,
          sampleSize: stats.total,
          sampleClassification: classification,
          sampleNotice: notice,
          observedCount: stats.unresolved,
          returnCount: stats.unresolved,
          frequencyText: `${stats.unresolved} de ${stats.total} substituições geraram retorno`,
          recommendationText: 'Não trocar a peça preventivamente sem validação elétrica prévia com multímetro (tensão e carga).',
          sourceCaseIds: stats.caseIds,
          evidenceStatus: 'CORRELATED',
          status: 'ACTIVE',
          createdAt: now,
          updatedAt: now
        });
      }
    }

    // SIGNAL 4: Operational Anomalies (Fase 4.5 Integration)
    for (const anomaly of allAnomalies) {
      if (anomaly.status !== 'DISMISSED') {
        const { classification, notice } = this.classifySampleSize(anomaly.caseCount);
        const sigId = `sig-${tenantId}-anom-${anomaly.id}`;

        signals.push({
          id: sigId,
          tenantId,
          type: 'OPERATIONAL_ANOMALY',
          level: 'REVIEW_RECOMMENDED',
          title: `Anomalia Operacional Detectada: ${anomaly.description.slice(0, 60)}...`,
          description: anomaly.description,
          sampleSize: anomaly.caseCount,
          sampleClassification: classification,
          sampleNotice: notice,
          observedCount: anomaly.caseCount,
          frequencyText: `Identificado em ${anomaly.caseCount} casos consistentes`,
          recommendationText: 'Divergência técnica em relação aos manuais padrão — curadoria humana em andamento.',
          sourceCaseIds: anomaly.sourceCaseIds,
          evidenceStatus: 'DIVERGENT_FROM_MANUAL',
          status: 'ACTIVE',
          createdAt: anomaly.createdAt,
          updatedAt: anomaly.updatedAt
        });
      }
    }

    // Generate Bulletin Candidates (Concept only, PENDING_REVIEW)
    const bulletinCandidates: TechnicalBulletinCandidate[] = [];
    for (const sig of signals) {
      if (sig.level === 'REVIEW_RECOMMENDED' && sig.sampleSize >= 3) {
        bulletinCandidates.push({
          id: `cand-bull-${sig.id}`,
          tenantId,
          signalId: sig.id,
          title: `[Alerta Operacional NexusTech] ${sig.title}`,
          manufacturer: sig.manufacturer,
          model: sig.model,
          affectedComponent: sig.component,
          canonicalSymptom: sig.symptom,
          summary: sig.description,
          observationDetails: `${sig.frequencyText}. ${sig.sampleNotice}`,
          sampleSize: sig.sampleSize,
          observedRatioText: sig.frequencyText,
          status: 'PENDING_REVIEW',
          sourceCaseIds: sig.sourceCaseIds,
          createdAt: now,
          updatedAt: now
        });
      }
    }

    const summary: TechnicalQualitySummary = {
      tenantId,
      period: {
        from: fromTime,
        to: now,
        label: periodLabel
      },
      completedCases: totalFiltered,
      resolvedCases,
      returnCases,
      reworkCases,
      firstVisitResolutionCount,
      firstVisitResolutionText,
      returnRateText,
      reworkRateText,
      signals,
      bulletinCandidates,
      topReturningModels,
      topRecurringComponents,
      dataQuality,
      dataQualityNotice,
      operationalDisclaimer: 'INTELIGÊNCIA PREVENTIVA NEXUSTECH: Indicadores operacionais baseados exclusivamente em atendimentos reais do tenant. Não constituem diagnósticos prescritivos nem substituem as diretrizes técnicas do fabricante.'
    };

    // Cache summary
    try {
      localStorage.setItem(`${STORAGE_QUALITY_SUMMARY_PREFIX}${tenantId}`, JSON.stringify(summary));
    } catch (err) {
      console.warn('[TechnicalQualityIntelligenceService] Erro ao salvar resumo de qualidade:', err);
    }

    return summary;
  }

  // ===========================================================================
  // 3. AI QUERY QUALITY ANALYSIS HANDLER
  // ===========================================================================
  /**
   * Responds to natural language queries about quality metrics, return rates,
   * component recurrences, without doing web searches or initiating diagnostic sessions.
   */
  public static queryQualityAnalysis(
    queryText: string,
    tenantId: string = 'comp-1'
  ): { text: string; summary: TechnicalQualitySummary; matchedSignals: TechnicalQualitySignal[] } {
    const summary = this.getQualitySummary(tenantId, 90);
    const qLower = queryText.toLowerCase();

    // Check if query is about a specific model
    const modelMatch = queryText.match(/\b([A-Z]{2,5}\d{1,4}[A-Z0-9]*)\b/i);
    const targetModel = modelMatch ? modelMatch[1].toUpperCase() : undefined;

    let matchedSignals = summary.signals;
    if (targetModel) {
      matchedSignals = summary.signals.filter(s => (s.model || '').toUpperCase().includes(targetModel));
    }

    let responseText = `### 📊 Painel de Qualidade Técnica & Sinais Operacionais (Fase 5)\n\n`;
    responseText += `**Período de Análise:** ${summary.period.label} | **Tenant:** Privado\n\n`;

    if (summary.completedCases === 0) {
      responseText += `> ℹ️ **Sem Registros no Período:** Nenhum atendimento técnico concluído foi registrado neste tenant nos últimos 90 dias.\n\n`;
      responseText += `Assim que as primeiras Ordens de Serviço forem finalizadas, os indicadores de retorno, retrabalho e recorrência de componentes serão calculados automaticamente.\n`;
      return { text: responseText, summary, matchedSignals: [] };
    }

    // High Level KPIs
    responseText += `#### 📈 Indicadores Gerais de Qualidade em Campo\n`;
    responseText += `- **Total de Atendimentos Concluídos:** ${summary.completedCases}\n`;
    responseText += `- **Resolução na Primeira Visita:** ${summary.firstVisitResolutionText}\n`;
    responseText += `- **Índice de Retorno em Garantia:** ${summary.returnRateText}\n`;
    responseText += `- **Índice de Retrabalho Observado:** ${summary.reworkRateText}\n\n`;

    // Target Model Focus or Top Models
    if (targetModel) {
      const modelStats = summary.topReturningModels.find(m => m.model.includes(targetModel));
      responseText += `#### 🔍 Análise Específica do Modelo **${targetModel}**\n`;
      if (modelStats) {
        const { notice } = this.classifySampleSize(modelStats.totalCases);
        responseText += `- **Volume Registrado:** ${modelStats.totalCases} atendimento${modelStats.totalCases > 1 ? 's' : ''}\n`;
        responseText += `- **Retornos em Garantia:** ${modelStats.ratioText}\n`;
        responseText += `- **Base de Amostra:** ${notice}\n\n`;
      } else {
        responseText += `> Não foram encontrados retornos registrados especificamente para o modelo **${targetModel}** no período analisado.\n\n`;
      }
    } else if (summary.topReturningModels.length > 0) {
      responseText += `#### ⚠️ Modelos com Retornos Registrados no Período\n`;
      summary.topReturningModels.slice(0, 3).forEach(m => {
        responseText += `- **${m.model}** (${m.manufacturer || 'Equipamento'}): ${m.ratioText}\n`;
      });
      responseText += `\n`;
    }

    // Recurring Components
    if (summary.topRecurringComponents.length > 0) {
      responseText += `#### 🔧 Componentes Mais Recorrentes em Intervenções\n`;
      summary.topRecurringComponents.slice(0, 3).forEach(c => {
        responseText += `- **${c.component}**${c.partNumber ? ` (Part: \`${c.partNumber}\`)` : ''}: ${c.ratioText}\n`;
      });
      responseText += `\n`;
    }

    // Active Signals & Warnings
    if (matchedSignals.length > 0) {
      responseText += `#### 🛡️ Sinais Preventivos e Alertas Operacionais\n`;
      matchedSignals.slice(0, 3).forEach(sig => {
        const icon = sig.level === 'REVIEW_RECOMMENDED' ? '🚨' : sig.level === 'ATTENTION' ? '⚠️' : 'ℹ️';
        responseText += `${icon} **${sig.title}**\n`;
        responseText += `  - *Ocorrência:* ${sig.frequencyText} (${sig.sampleNotice})\n`;
        if (sig.recommendationText) {
          responseText += `  - *Recomendação:* ${sig.recommendationText}\n`;
        }
        responseText += `\n`;
      });
    }

    responseText += `> ⚖️ *${summary.operationalDisclaimer}*`;

    return {
      text: responseText,
      summary,
      matchedSignals
    };
  }
}
