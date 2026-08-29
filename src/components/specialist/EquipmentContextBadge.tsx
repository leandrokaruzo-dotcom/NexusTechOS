import React from 'react';
import { Cpu, AlertCircle, CheckCircle2 } from 'lucide-react';
import { TechnicalSessionMemory, GuidedDiagnosticSession } from '../../types/nexusAiSpecialist';

interface EquipmentContextBadgeProps {
  sessionMemory?: TechnicalSessionMemory;
  guidedSession?: GuidedDiagnosticSession;
}

export const EquipmentContextBadge: React.FC<EquipmentContextBadgeProps> = ({
  sessionMemory,
  guidedSession
}) => {
  const model = sessionMemory?.modelo || guidedSession?.equipment?.model || null;
  const brand = sessionMemory?.fabricante || guidedSession?.equipment?.manufacturer || null;
  const category = sessionMemory?.equipamento || guidedSession?.equipment?.category || null;
  const errorCode = sessionMemory?.codigoErro || null;

  if (!model && !brand && !category && !errorCode) {
    return null;
  }

  return (
    <div className="mx-3 sm:mx-6 my-2 p-2.5 sm:p-3 bg-zinc-900/90 border border-zinc-800 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
      <div className="flex items-center gap-2 min-w-0">
        <div className="p-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shrink-0">
          <Cpu className="w-3.5 h-3.5" />
        </div>
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Equipamento em Análise:
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {brand && <strong className="text-white font-bold">{brand}</strong>}
            {model ? (
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-mono font-black border border-indigo-500/30">
                {model}
              </span>
            ) : (
              <span className="text-zinc-500 italic text-[11px]">Modelo não confirmado</span>
            )}
            {category && (
              <span className="text-zinc-400 text-[11px]">• {category}</span>
            )}
            {errorCode && (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-bold border border-rose-500/30 text-[10px]">
                Erro: {errorCode}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold ml-auto shrink-0">
        <CheckCircle2 className="w-3 h-3" />
        <span>Contexto Ativo</span>
      </div>
    </div>
  );
};
