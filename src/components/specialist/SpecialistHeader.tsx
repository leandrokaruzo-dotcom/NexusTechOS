import React from 'react';
import { Cpu, MessageSquare, Zap, Search, ShieldCheck, History, RotateCcw } from 'lucide-react';
import { TechnicalSessionMemory, GuidedDiagnosticSession } from '../../types/nexusAiSpecialist';

interface SpecialistHeaderProps {
  activeMode: 'chat' | 'assisted_diag' | 'multimodal_search' | 'quality_intelligence';
  onSelectMode: (mode: 'chat' | 'assisted_diag' | 'multimodal_search' | 'quality_intelligence') => void;
  sessionMemory?: TechnicalSessionMemory;
  guidedSession?: GuidedDiagnosticSession;
  onClearSession?: () => void;
  onToggleHistory?: () => void;
  isHistoryOpen?: boolean;
  conversationsCount?: number;
}

export const SpecialistHeader: React.FC<SpecialistHeaderProps> = ({
  activeMode,
  onSelectMode,
  sessionMemory,
  guidedSession,
  onClearSession,
  onToggleHistory,
  isHistoryOpen = false,
  conversationsCount = 0
}) => {
  // Context equipment display
  const detectedModel = sessionMemory?.modelo || guidedSession?.equipment?.model || null;
  const detectedManufacturer = sessionMemory?.fabricante || guidedSession?.equipment?.manufacturer || null;
  const detectedEquip = sessionMemory?.equipamento || guidedSession?.equipment?.category || null;

  return (
    <div className="bg-[#18191D] border-b border-zinc-800/90 text-white shrink-0 shadow-md">
      {/* Primary Mobile/Desktop Header Bar */}
      <div className="px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5">
        
        {/* Title and Active Equipment Context */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-600 flex items-center justify-center shadow-md shadow-indigo-600/20 border border-indigo-400/30 shrink-0">
            <Cpu className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-pulse" />
          </div>
          
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="font-extrabold text-sm sm:text-base text-white tracking-tight truncate">
                IA Especialista
              </h1>
              
              {/* Context active pill */}
              {detectedModel ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 truncate max-w-[150px] sm:max-w-[220px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  {detectedManufacturer ? `${detectedManufacturer} ` : ''}{detectedModel}
                </span>
              ) : (
                <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold bg-zinc-800 text-zinc-400 border border-zinc-700">
                  Campo & Bancada
                </span>
              )}
            </div>
            
            <p className="text-[11px] sm:text-xs text-zinc-400 truncate">
              {detectedEquip 
                ? `${detectedEquip}${detectedModel ? ` • ${detectedModel}` : ''}`
                : 'Assistência técnica inteligente'}
            </p>
          </div>
        </div>

        {/* Action Controls: History Drawer toggle & Finish Session */}
        <div className="flex items-center gap-1.5 shrink-0">
          {sessionMemory && onClearSession && (
            <button
              type="button"
              onClick={onClearSession}
              className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-zinc-800/80 hover:bg-rose-950/40 hover:text-rose-300 text-zinc-400 border border-zinc-700/80 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer min-h-[38px]"
              title="Finalizar atendimento e registrar caso real"
            >
              <RotateCcw className="w-3.5 h-3.5 text-zinc-400 hover:text-rose-400" />
              <span className="hidden md:inline">Finalizar</span>
            </button>
          )}

          {onToggleHistory && (
            <button
              type="button"
              onClick={onToggleHistory}
              className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer min-h-[38px] ${
                isHistoryOpen
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20'
                  : 'bg-zinc-900/90 text-zinc-300 border-zinc-750 hover:bg-zinc-800 hover:text-white'
              }`}
              title="Histórico de consultas"
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">Histórico</span>
              {conversationsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-800 text-zinc-300 font-mono border border-zinc-700">
                  {conversationsCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher Nav with controlled touch scroll on mobile */}
      <div className="px-3.5 sm:px-5 pb-2.5 pt-0 flex items-center gap-1.5 overflow-x-auto scrollbar-none whitespace-nowrap">
        <button
          type="button"
          onClick={() => onSelectMode('chat')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[36px] ${
            activeMode === 'chat'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80 bg-zinc-900/60 border border-zinc-800'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Chat RAG</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('assisted_diag')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[36px] ${
            activeMode === 'assisted_diag'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80 bg-zinc-900/60 border border-zinc-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Diagnóstico Guiado</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('multimodal_search')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[36px] ${
            activeMode === 'multimodal_search'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80 bg-zinc-900/60 border border-zinc-800'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Busca Multimodal</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('quality_intelligence')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[36px] ${
            activeMode === 'quality_intelligence'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/80 bg-zinc-900/60 border border-zinc-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
          <span>Qualidade & Alertas</span>
        </button>
      </div>
    </div>
  );
};
