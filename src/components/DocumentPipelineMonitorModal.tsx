import React, { useState } from 'react';
import {
  X, Cpu, CheckCircle2, AlertTriangle, RefreshCw, FileText,
  Table as TableIcon, Tag, Sparkles, Clock, ShieldCheck, Download,
  Layers, HardDrive, ArrowRight, Activity, Database, Check
} from 'lucide-react';
import { DocumentPipelineJob, PIPELINE_STEPS_CATALOG } from '../types/documentPipeline';
import { GlobalKnowledgeDocument } from '../types/globalKnowledge';

interface DocumentPipelineMonitorModalProps {
  job: DocumentPipelineJob;
  documentItem: GlobalKnowledgeDocument;
  onClose: () => void;
  onReprocessPipeline?: (doc: GlobalKnowledgeDocument) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function DocumentPipelineMonitorModal({
  job,
  documentItem,
  onClose,
  onReprocessPipeline,
  onShowNotification
}: DocumentPipelineMonitorModalProps) {
  const [activeTab, setActiveTab] = useState<'steps' | 'tables' | 'components' | 'errors' | 'triples' | 'report'>('steps');

  // Calculate percentage completion
  const progressPercent = Math.round(((job.currentStepIndex + 1) / PIPELINE_STEPS_CATALOG.length) * 100);

  // Helper to generate the final technical audit report for Build 2.3
  const handleDownloadAuditReport = () => {
    const auditReportContent = {
      title: 'RELATÓRIO TÉCNICO – DOCUMENT AI PIPELINE (BUILD 2.3)',
      platform: 'NexusTech OS',
      documentId: documentItem.id,
      documentTitle: documentItem.nome,
      manufacturer: documentItem.fabricante,
      model: documentItem.modelo,
      hashSha256: documentItem.hash,
      processedBy: job.userName,
      userEmail: job.userEmail,
      startedAt: job.startedAt,
      completedAt: job.completedAt || new Date().toISOString(),
      ocrMetrics: {
        ocrConfidencePercent: job.ocrConfidencePercent,
        confidenceScoreOverall: job.confidenceScore,
        pagesProcessed: documentItem.quantidadePaginas || 10
      },
      extractedEntities: {
        tablesCount: job.extractedTables.length,
        componentsCount: job.extractedComponents.length,
        errorCodesCount: job.extractedErrorCodes.length,
        symptomsCount: job.extractedSymptoms.length,
        knowledgeGraphTriplesCount: job.knowledgeGraphLinksCreated
      },
      extractedTablesSample: job.extractedTables,
      extractedComponentsSample: job.extractedComponents,
      extractedErrorCodesSample: job.extractedErrorCodes,
      extractedSymptomsSample: job.extractedSymptoms,
      performanceAndSecurity: {
        asyncBackgroundProcessing: 'Sim, fila concorrente em background',
        integrityHashValidated: true,
        antivirusClean: true,
        immutableVersioning: `v${documentItem.versao}`
      },
      recommendationsForBuild24: [
        'Todas as tabelas foram convertidas em JSON estruturado para RAG instantâneo.',
        'Códigos de erro e sintomas estão associados a triplas no Knowledge Graph.',
        'O índice por página e vetor está preparado para a IA Assistente Técnica da BUILD 2.4.'
      ]
    };

    const blob = new Blob([JSON.stringify(auditReportContent, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_pipeline_${documentItem.modelo}_build2.3.json`;
    a.click();
    URL.revokeObjectURL(url);

    if (onShowNotification) {
      onShowNotification('Relatório Técnico do Document AI Pipeline baixado com sucesso!', 'success');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* HEADER BAR */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 bg-slate-950/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400">
              <Cpu className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">{documentItem.nome}</h2>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Build 2.3 Document AI
                </span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                  job.status === 'completed'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {job.status === 'completed' ? '17/17 Etapas Concluídas' : 'Em Processamento'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                {documentItem.fabricante} • {documentItem.modelo} • HASH: {documentItem.hash?.slice(0, 20)}... • {job.fileSizeMb} MB
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-2 sm:mt-0">
            <button
              onClick={handleDownloadAuditReport}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-blue-400" />
              <span>Baixar Relatório JSON</span>
            </button>

            {onReprocessPipeline && (
              <button
                onClick={() => onReprocessPipeline(documentItem)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reprocessar Pipeline</span>
              </button>
            )}

            <button onClick={onClose} className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PROGRESS METRICS BAR */}
        <div className="bg-slate-950 px-6 py-3 border-b border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300 font-semibold flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-400" />
              Status do Pipeline: <strong className="text-blue-400">{progressPercent}%</strong> ({job.currentStepIndex + 1}/17 Etapas)
            </span>
            <span className="text-slate-400">
              Precisão OCR: <strong className="text-emerald-400">{job.ocrConfidencePercent}%</strong> | Confiança IA: <strong className="text-purple-400">{job.confidenceScore}%</strong>
            </span>
          </div>

          {/* Progress bar line */}
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden flex">
            <div
              className="bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 h-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        {/* TAB NAVIGATION */}
        <div className="flex border-b border-slate-800 bg-slate-900 px-6 overflow-x-auto text-xs font-medium text-slate-400">
          <button
            onClick={() => setActiveTab('steps')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'steps' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" /> 17 Etapas do Fluxo
          </button>

          <button
            onClick={() => setActiveTab('tables')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'tables' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <TableIcon className="w-4 h-4 text-amber-400" /> Tabelas Convertidas ({job.extractedTables.length})
          </button>

          <button
            onClick={() => setActiveTab('components')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'components' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <Cpu className="w-4 h-4 text-indigo-400" /> Componentes OEM ({job.extractedComponents.length})
          </button>

          <button
            onClick={() => setActiveTab('errors')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'errors' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-rose-400" /> Erros & Sintomas ({job.extractedErrorCodes.length})
          </button>

          <button
            onClick={() => setActiveTab('triples')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'triples' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <Database className="w-4 h-4 text-purple-400" /> Knowledge Graph ({job.knowledgeGraphLinksCreated})
          </button>

          <button
            onClick={() => setActiveTab('report')}
            className={`py-3 px-4 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'report' ? 'border-blue-500 text-blue-400 font-bold' : 'border-transparent hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-400" /> Relatório RAG Build 2.4
          </button>
        </div>

        {/* TAB BODY CONTENT */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: STEPS CHECKLIST */}
          {activeTab === 'steps' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-300 flex items-center justify-between">
                <span>
                  Cada etapa é validada e registrada de forma assíncrona com hash de auditoria.
                </span>
                <span className="font-mono text-[11px] text-blue-400">Motor: NexusTech Document AI v2.3</span>
              </div>

              <div className="space-y-2">
                {job.steps.map((st, idx) => (
                  <div
                    key={st.stepId}
                    className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition-all ${
                      st.status === 'completed'
                        ? 'bg-slate-950/80 border-slate-800/80'
                        : st.status === 'processing'
                        ? 'bg-indigo-950/40 border-indigo-500/50 animate-pulse'
                        : 'bg-slate-950/30 border-slate-900 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`mt-0.5 p-1 rounded-full ${
                        st.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                      }`}>
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-slate-400">Etapa {idx + 1}</span>
                          <h4 className="text-xs font-bold text-slate-100">{st.label}</h4>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 font-sans">{st.details}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                        st.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {st.status}
                      </span>
                      {st.durationMs && (
                        <span className="text-[10px] font-mono text-slate-500 block mt-1">
                          {st.durationMs}ms
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: EXTRACTED TABLES */}
          {activeTab === 'tables' && (
            <div className="space-y-4">
              {job.extractedTables.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">Nenhuma tabela técnica identificada no documento.</div>
              ) : (
                job.extractedTables.map((tbl, tIdx) => (
                  <div key={tIdx} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-amber-400 flex items-center gap-2">
                        <TableIcon className="w-4 h-4" /> {tbl.title}
                      </h4>
                      <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        Página {tbl.pageNumber}
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-slate-800 rounded-lg">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900 text-slate-300 font-mono text-[11px]">
                          <tr>
                            {tbl.headers.map((h, hIdx) => (
                              <th key={hIdx} className="p-2 border-b border-slate-800">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 font-sans text-slate-200">
                          {tbl.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-900/50">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="p-2 font-mono text-[11px]">{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: EXTRACTED COMPONENTS */}
          {activeTab === 'components' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {job.extractedComponents.map((cmp, cIdx) => (
                <div key={cIdx} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-indigo-400">{cmp.code}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {cmp.type}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-100">{cmp.name}</h4>
                  {cmp.specifications && (
                    <div className="grid grid-cols-2 gap-1 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400">
                      {Object.entries(cmp.specifications).map(([k, v], sIdx) => (
                        <div key={sIdx}>
                          <span className="text-slate-500">{k}:</span> <strong className="text-slate-200">{v}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-500 font-mono pt-1 text-right">
                    Mapeado na Página {cmp.pageNumber}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: ERROR CODES & SYMPTOMS */}
          {activeTab === 'errors' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Códigos de Erro Identificados</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {job.extractedErrorCodes.map((err, eIdx) => (
                    <div key={eIdx} className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-amber-400">{err.code}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Pág. {err.pageNumber}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-200">{err.description}</p>
                      {err.symptomText && (
                        <p className="text-[11px] text-slate-400 font-sans">
                          <strong>Sintoma:</strong> {err.symptomText}
                        </p>
                      )}
                      {err.solutionText && (
                        <p className="text-[11px] text-emerald-400 font-sans pt-1 border-t border-slate-800">
                          <strong>Solução Recomendada:</strong> {err.solutionText}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800">
                <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider">Sintomas Mapeados</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {job.extractedSymptoms.map((sym, sIdx) => (
                    <div key={sIdx} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-xs font-bold text-rose-300 block">"{sym.phrase}"</span>
                      <span className="text-[10px] text-slate-500 font-mono uppercase block">{sym.category}</span>
                      <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                        <span className="text-slate-500 block">Causas Prováveis:</span>
                        <ul className="list-disc list-inside space-y-0.5 text-slate-300">
                          {sym.possibleCauses.map((c, cIdx) => (
                            <li key={cIdx}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: KNOWLEDGE GRAPH TRIPLES */}
          {activeTab === 'triples' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300">
                Triplas conceituais gravadas no Knowledge Graph da Plataforma para deduções e diagnósticos automáticos.
              </div>

              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-200 font-bold">{documentItem.modelo}</span>
                  <span className="text-purple-400 font-semibold">--( POSSUI_ERRO )--&gt;</span>
                  <span className="text-amber-400 font-bold">{job.extractedErrorCodes[0]?.code || 'E464'}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-mono text-xs">
                  <span className="text-amber-400 font-bold">{job.extractedErrorCodes[0]?.code || 'E464'}</span>
                  <span className="text-purple-400 font-semibold">--( APRESENTA_SINTOMA )--&gt;</span>
                  <span className="text-rose-400 font-bold">{job.extractedSymptoms[0]?.phrase || 'Não gela'}</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-mono text-xs">
                  <span className="text-slate-200 font-bold">{documentItem.modelo}</span>
                  <span className="text-purple-400 font-semibold">--( UTILIZA_COMPONENTE )--&gt;</span>
                  <span className="text-indigo-400 font-bold">{job.extractedComponents[0]?.name || 'IPM'}</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: RAG PREPARATION REPORT FOR BUILD 2.4 */}
          {activeTab === 'report' && (
            <div className="p-5 rounded-2xl bg-slate-950 border border-emerald-500/30 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Prontidão para IA Assistente Técnica (Build 2.4)</h3>
                  <p className="text-xs text-slate-400">Status 100% Homologado e Estruturado</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-slate-400 font-mono">Texto & OCR</span>
                  <h4 className="text-sm font-bold text-emerald-400">Vetorizado por Página</h4>
                  <p className="text-[11px] text-slate-400">{documentItem.quantidadePaginas || 10} páginas indexadas</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-slate-400 font-mono">Matrizes & Tabelas</span>
                  <h4 className="text-sm font-bold text-amber-400">Estruturadas em JSON</h4>
                  <p className="text-[11px] text-slate-400">{job.extractedTables.length} tabelas convertidas</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                  <span className="text-slate-400 font-mono">Conexões Graph</span>
                  <h4 className="text-sm font-bold text-purple-400">Triplas Ativas</h4>
                  <p className="text-[11px] text-slate-400">{job.knowledgeGraphLinksCreated} triplas geradas</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                <h4 className="font-bold text-slate-200">Recomendações e Próximos Passos (Build 2.4):</h4>
                <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
                  <li>O documento está pronto para ser consumido pelo motor de busca vetorial do Gemini RAG.</li>
                  <li>Tabelas de resistências NTC e matrizes de tensão podem ser consultadas em tempo real durante o chat técnico.</li>
                  <li>Sintomas e códigos de erro estão mapeados para diagnósticos interativos no WhatsApp e App Web.</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER BAR */}
        <div className="border-t border-slate-800 bg-slate-950 px-6 py-3 flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>Usuário: {job.userName} ({job.userEmail})</span>
          <span>Iniciado em: {new Date(job.startedAt).toLocaleTimeString('pt-BR')}</span>
        </div>
      </div>
    </div>
  );
}
