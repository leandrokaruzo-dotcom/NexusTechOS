import React from 'react';
import { Cpu, ShieldCheck, AlertTriangle, XCircle, Info, Zap, Layers, CheckCircle2 } from 'lucide-react';
import { PcbOcrExtractionData } from '../../types/nexusAiSpecialist';

interface PcbGroundingCardProps {
  pcbOcrExtraction?: PcbOcrExtractionData;
  brand?: string;
  model?: string;
  isBoardOnlyAnalysis?: boolean;
  applianceModelConfirmed?: boolean;
  iaSummary?: string;
}

export const PcbGroundingCard: React.FC<PcbGroundingCardProps> = ({
  pcbOcrExtraction,
  brand,
  model,
  isBoardOnlyAnalysis,
  applianceModelConfirmed,
  iaSummary
}) => {
  if (!pcbOcrExtraction && !isBoardOnlyAnalysis) return null;

  const isModelNotConfirmed = pcbOcrExtraction?.modelStatus === 'NOT_CONFIRMED' || isBoardOnlyAnalysis || !applianceModelConfirmed;
  const identifiers = pcbOcrExtraction?.extractedIdentifiers || [];

  return (
    <div id="pcb-deterministic-grounding-card" className="bg-gradient-to-br from-cyan-950/30 via-zinc-900 to-zinc-950 border border-cyan-800/40 rounded-3xl p-6 space-y-5 relative overflow-hidden shadow-2xl">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Cpu className="w-32 h-32 text-cyan-400" />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-black text-white tracking-tight">
                Laudo Determinístico de OCR de Placa (PCB Identifiers)
              </h4>
              <span className="text-[9px] bg-cyan-900/50 border border-cyan-500/30 text-cyan-300 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">
                OCR Prioritário
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 font-medium mt-0.5">
              Identificação baseada em códigos físicos gravados no circuito impresso (Silkscreen / Etiqueta da Peça)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[10px] font-mono font-black px-3 py-1 rounded-full uppercase tracking-wider border ${
            isModelNotConfirmed
              ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
          }`}>
            {isModelNotConfirmed ? 'Modelo Gabinete: NOT_CONFIRMED' : 'Modelo Confirmado'}
          </span>
        </div>
      </div>

      {/* Visual Hallucination Blocked Banner */}
      {pcbOcrExtraction?.visualSimilarityBlocked && (
        <div id="pcb-visual-blocked-banner" className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-2xl text-xs text-rose-200 flex items-start gap-3">
          <div className="p-1.5 rounded-lg bg-rose-900/50 text-rose-400 shrink-0 mt-0.5">
            <XCircle className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <strong className="block text-rose-300 font-bold">
              Inferência Visual Rejeitada por Prioridade de OCR:
            </strong>
            <p className="text-[11px] text-rose-200/90 leading-relaxed font-sans">
              {pcbOcrExtraction.blockingReason || 'A similaridade visual de formato não foi convertida em modelo inventado. O código físico impresso na placa tem precedência absoluta.'}
            </p>
          </div>
        </div>
      )}

      {/* Possible Board Identification and Application */}
      {(pcbOcrExtraction?.possibleBoardIdentification || pcbOcrExtraction?.possibleApplianceApplication) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-zinc-950/60 border border-cyan-900/30 space-y-1.5">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wide flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Possível Identificação da Placa:
            </span>
            <p className="text-zinc-100 font-black text-sm">
              {pcbOcrExtraction.possibleBoardIdentification || 'Módulo Eletrônico de Controle'}
            </p>
            <p className="text-[10px] text-zinc-400 font-medium">
              Match exato por Part Number / Código de Engenharia
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-950/60 border border-cyan-900/30 space-y-1.5">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wide flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5" />
              Família / Aplicação Típica:
            </span>
            <p className="text-zinc-100 font-bold text-xs">
              {pcbOcrExtraction.possibleApplianceApplication || 'Aplicação compatível com linha branca'}
            </p>
            <p className="text-[10px] text-amber-300/90 font-medium">
              * Nota: Não substitui a conferência da etiqueta do gabinete.
            </p>
          </div>
        </div>
      )}

      {/* Extracted Physical Tokens */}
      {identifiers.length > 0 && (
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 block">
            Identificadores Físicos Extraídos do Circuito Impresso ({identifiers.length})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {identifiers.map((item, idx) => {
              const isPn = item.classification === 'PART_NUMBER';
              const isPcb = item.classification === 'PCB_CODE';
              const isVolt = item.classification === 'VOLTAGE_MARKING';
              const isRev = item.classification === 'REVISION';
              const isComp = item.classification === 'COMPONENT_MARKING';

              return (
                <div
                  key={idx}
                  className="p-3 bg-zinc-950/70 border border-zinc-800 rounded-xl space-y-1 hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono font-black text-xs text-white truncate">
                      {item.rawText}
                    </span>
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded font-mono uppercase shrink-0 ${
                      isPn ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                      isPcb ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' :
                      isVolt ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                      isRev ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' :
                      isComp ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                      'bg-zinc-800 text-zinc-400'
                    }`}>
                      {item.classification}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-snug">
                    {item.description || `Token classificado como ${item.classification}`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Technical Warning & Cabinet Verification Guidance */}
      <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-900/30 space-y-1 text-xs">
        <div className="flex items-center space-x-2 text-cyan-300 font-bold">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Regra de Grounding Rigoroso:</span>
        </div>
        <p className="text-zinc-300 leading-relaxed font-sans text-xs">
          A presença de uma placa eletrônica informa a aplicação técnica da peça de reposição, mas o modelo exato do equipamento requer conferência da etiqueta na lateral ou traseira do gabinete. Evita substituições incorretas e diagnósticos equivocados.
        </p>
      </div>
    </div>
  );
};
