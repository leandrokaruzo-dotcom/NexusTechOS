import React, { useState } from 'react';
import {
  Cpu, ChevronDown, ChevronUp, ShieldCheck,
  CheckCircle2, XCircle, ThumbsUp, ThumbsDown
} from 'lucide-react';
import {
  SpecialistAiMessage
} from '../../types/nexusAiSpecialist';

interface TechnicalDetailsAccordionProps {
  message: SpecialistAiMessage;
  onApproveCandidate?: (candidateId: string) => void;
  onRejectCandidate?: (candidateId: string) => void;
}

export const TechnicalDetailsAccordion: React.FC<TechnicalDetailsAccordionProps> = ({
  message,
  onApproveCandidate,
  onRejectCandidate
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const hasVerification = !!message.technicalVerification;
  const hasEngine = !!message.diagnosticEngine;
  const hasGraph = !!message.graphResult || (message.graphTriplesFormatted && message.graphTriplesFormatted.length > 0);
  const hasConsensus = !!message.crossSourceValidation;
  const hasRealCases = !!message.realCasesConsulted && message.realCasesConsulted.length > 0;
  const hasVisual = !!message.visualAnalysis;
  const hasCandidate = !!message.knowledgeCandidate;

  const hasAnyDetails =
    hasVerification ||
    hasEngine ||
    hasGraph ||
    hasConsensus ||
    hasRealCases ||
    hasVisual ||
    hasCandidate ||
    message.queryUnderstanding;

  if (!hasAnyDetails) return null;

  return (
    <div className="rounded-xl border border-zinc-800 bg-[#16171A] overflow-hidden shadow-xs">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-850/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-lg bg-zinc-800 text-zinc-400 border border-zinc-700 shrink-0">
            <Cpu className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-zinc-300 truncate">
            Detalhes Técnicos & Auditoria Interna
          </span>
          {message.ragQueryTimeMs && (
            <span className="text-[10px] text-zinc-500 font-mono hidden sm:inline">
              ({message.ragQueryTimeMs}ms)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-bold shrink-0">
          <span className="text-[11px]">{isOpen ? 'Recolher' : 'Expandir'}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="p-3 sm:p-4 border-t border-zinc-800 space-y-4 bg-[#131417] text-xs">
          
          {/* 1. Query Understanding / Entity Detection */}
          {message.queryUnderstanding && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 block">
                Classificação de Intenção & Entidades
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="bg-zinc-950 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Intenção:</span>
                  <strong className="text-zinc-200 truncate block font-mono">
                    {message.queryUnderstanding.intent || 'GERAL'}
                  </strong>
                </div>
                <div className="bg-zinc-950 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Componente:</span>
                  <strong className="text-zinc-200 truncate block">
                    {message.queryUnderstanding.targetComponent || 'N/A'}
                  </strong>
                </div>
                <div className="bg-zinc-950 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Código Peça:</span>
                  <strong className="text-zinc-200 truncate block font-mono">
                    {message.queryUnderstanding.componentCode || 'N/A'}
                  </strong>
                </div>
                <div className="bg-zinc-950 p-2 rounded-lg">
                  <span className="text-[9px] text-zinc-500 uppercase block">Sintoma / Erro:</span>
                  <strong className="text-zinc-200 truncate block">
                    {message.queryUnderstanding.symptomOrError || 'N/A'}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* 2. Deterministic Technical Verifier */}
          {message.technicalVerification && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verificador Determinístico (Claims Audit)
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-zinc-800 text-zinc-300">
                  Status: {message.technicalVerification.status}
                </span>
              </div>

              {message.technicalVerification.verifiedClaims && message.technicalVerification.verifiedClaims.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400 block font-semibold">Afirmações Verificadas por Evidência:</span>
                  <div className="space-y-1">
                    {message.technicalVerification.verifiedClaims.map((claim, idx) => (
                      <div key={idx} className="p-2 bg-emerald-950/20 border border-emerald-900/40 rounded-lg text-[11px] text-emerald-200 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{claim.statement}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {message.technicalVerification.rejectedClaims && message.technicalVerification.rejectedClaims.length > 0 && (
                <div className="space-y-1 pt-1">
                  <span className="text-[10px] text-rose-400 block font-semibold">Afirmações Bloqueadas / Não Suportadas:</span>
                  <div className="space-y-1">
                    {message.technicalVerification.rejectedClaims.map((rej, idx) => (
                      <div key={idx} className="p-2 bg-rose-950/20 border border-rose-900/40 rounded-lg text-[11px] text-rose-200 flex items-start gap-1.5">
                        <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block">{rej.statement}</strong>
                          <span className="text-[10px] text-rose-300/80">{rej.reason}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. Diagnostic Engine Hypotheses */}
          {message.diagnosticEngine && message.diagnosticEngine.hipoteses && message.diagnosticEngine.hipoteses.length > 0 && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-purple-400 block">
                Hipóteses Diagnósticas e Probabilidades
              </span>
              <div className="space-y-1.5">
                {message.diagnosticEngine.hipoteses.map((hip, idx) => (
                  <div key={idx} className="p-2 bg-zinc-950 rounded-lg flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-zinc-200 block truncate">
                        {hip.causa || hip.componente}
                      </span>
                      <p className="text-[10px] text-zinc-400 line-clamp-1">{hip.justificativa}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono font-bold text-[10px] shrink-0">
                      {hip.probabilidadeAtual}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Knowledge Graph Triples */}
          {message.graphTriplesFormatted && message.graphTriplesFormatted.length > 0 && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 block">
                Relações do Knowledge Graph
              </span>
              <div className="flex flex-wrap gap-1.5">
                {message.graphTriplesFormatted.map((triple, idx) => (
                  <span key={idx} className="px-2 py-1 rounded bg-zinc-950 text-zinc-300 font-mono text-[10px] border border-zinc-800">
                    {triple}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 5. Base de Casos Reais de Bancada */}
          {message.realCasesConsulted && message.realCasesConsulted.length > 0 && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                Casos Semelhantes Registrados em Campo ({message.realCasesConsulted.length})
              </span>
              <div className="space-y-1.5">
                {message.realCasesConsulted.map((rc, idx) => (
                  <div key={idx} className="p-2 bg-zinc-950 rounded-lg text-[11px] space-y-0.5">
                    <div className="flex items-center justify-between text-zinc-300">
                      <strong>{rc.brand} {rc.model}</strong>
                      {rc.partReplaced && (
                        <span className="text-emerald-400 font-semibold font-mono text-[10px]">
                          Troca: {rc.partReplaced}
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-400 text-[10px]">{rc.rootCause}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5.5. Análise Visual & OCR de Placa Eletrônica (PCB Grounding) */}
          {(message.pcbOcrExtraction || message.visualAnalysis) && (
            <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  Grounding Visual & OCR Determinístico de Placa
                </span>
                {message.pcbOcrExtraction?.modelStatus && (
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                    message.pcbOcrExtraction.modelStatus === 'CONFIRMED'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    Gabinete: {message.pcbOcrExtraction.modelStatus}
                  </span>
                )}
              </div>

              {message.pcbOcrExtraction?.possibleBoardIdentification && (
                <div className="p-2.5 bg-cyan-950/30 border border-cyan-800/40 rounded-lg space-y-1">
                  <span className="text-[10px] font-bold text-cyan-300 uppercase tracking-wide block">
                    Possível Identificação da Placa:
                  </span>
                  <p className="text-xs font-bold text-white">
                    {message.pcbOcrExtraction.possibleBoardIdentification}
                  </p>
                  {message.pcbOcrExtraction.possibleApplianceApplication && (
                    <p className="text-[11px] text-cyan-200/90 font-medium">
                      {message.pcbOcrExtraction.possibleApplianceApplication}
                    </p>
                  )}
                </div>
              )}

              {message.pcbOcrExtraction?.visualSimilarityBlocked && (
                <div className="p-2 bg-rose-950/30 border border-rose-800/50 rounded-lg text-[11px] text-rose-200 flex items-start gap-1.5">
                  <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-rose-300">Inferência Visual Bloqueada por Prioridade de OCR:</strong>
                    <span className="text-[10px] text-rose-200/80 leading-tight block">
                      {message.pcbOcrExtraction.blockingReason || 'Similaridade visual rejeitada em favor dos códigos físicos identificados na placa.'}
                    </span>
                  </div>
                </div>
              )}

              {message.pcbOcrExtraction?.extractedIdentifiers && message.pcbOcrExtraction.extractedIdentifiers.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-400 font-semibold block">Identificadores Físicos Extraídos (OCR):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {message.pcbOcrExtraction.extractedIdentifiers.map((token, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-200 flex items-center gap-1.5"
                        title={token.description || token.classification}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          token.classification === 'PART_NUMBER' ? 'bg-emerald-400' :
                          token.classification === 'PCB_CODE' ? 'bg-cyan-400' :
                          token.classification === 'VOLTAGE_MARKING' ? 'bg-amber-400' :
                          token.classification === 'REVISION' ? 'bg-blue-400' :
                          token.classification === 'COMPONENT_MARKING' ? 'bg-purple-400' : 'bg-zinc-400'
                        }`} />
                        <strong>{token.rawText}</strong>
                        <span className="text-[9px] text-zinc-500 font-sans">({token.classification})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {message.visualAnalysis && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {message.visualAnalysis.componentesIdentificados?.length > 0 && (
                    <div className="p-2 bg-zinc-950 rounded-lg">
                      <span className="text-[9px] text-zinc-500 uppercase block">Componentes Visíveis:</span>
                      <p className="text-[11px] text-zinc-300 font-medium">
                        {message.visualAnalysis.componentesIdentificados.join(', ')}
                      </p>
                    </div>
                  )}
                  {message.visualAnalysis.proximoTesteRecomendado && (
                    <div className="p-2 bg-zinc-950 rounded-lg">
                      <span className="text-[9px] text-zinc-500 uppercase block">Teste Físico Recomendado:</span>
                      <p className="text-[11px] text-cyan-300 font-medium">
                        {message.visualAnalysis.proximoTesteRecomendado}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 6. Human-in-the-loop Curator Suggestion */}
          {message.knowledgeCandidate && onApproveCandidate && onRejectCandidate && (
            <div className="p-3 bg-indigo-950/40 border border-indigo-500/40 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300">
                  Curadoria Técnica Assistida
                </span>
                <span className="px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-200 text-[9px]">
                  Candidato RAG
                </span>
              </div>
              <p className="text-[11px] text-zinc-300">
                {message.knowledgeCandidate.summary || message.knowledgeCandidate.title || 'Sugestão para inclusão no acervo permanente da Biblioteca Global.'}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onApproveCandidate(message.knowledgeCandidate!.id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ThumbsUp className="w-3 h-3" />
                  <span>Aprovar para Base Global</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRejectCandidate(message.knowledgeCandidate!.id)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <ThumbsDown className="w-3 h-3" />
                  <span>Rejeitar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
