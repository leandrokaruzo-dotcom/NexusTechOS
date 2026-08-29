import React from 'react';
import { AlertCircle, GitCompare, Gauge, FileText, Stethoscope, Wrench } from 'lucide-react';

interface QuickActionChipsProps {
  onSelectPrompt: (promptText: string) => void;
  disabled?: boolean;
}

const QUICK_ACTIONS = [
  {
    id: 'error_code',
    label: 'Código de erro',
    icon: AlertCircle,
    prefix: 'Código de erro '
  },
  {
    id: 'compatibility',
    label: 'Compatibilidade',
    icon: GitCompare,
    prefix: 'Placa de potência da '
  },
  {
    id: 'sensor',
    label: 'Sensor / componente',
    icon: Gauge,
    prefix: 'Qual o valor da resistência do sensor NTC '
  },
  {
    id: 'schematic',
    label: 'Esquema / Diagrama',
    icon: FileText,
    prefix: 'Existe diagrama elétrico para o modelo '
  },
  {
    id: 'diagnostic',
    label: 'Diagnóstico de defeito',
    icon: Stethoscope,
    prefix: 'Diagnóstico: equipamento não '
  },
  {
    id: 'specification',
    label: 'Especificação técnica',
    icon: Wrench,
    prefix: 'Especificações técnicas e modo de teste da '
  }
];

export const QuickActionChips: React.FC<QuickActionChipsProps> = ({
  onSelectPrompt,
  disabled = false
}) => {
  return (
    <div className="w-full overflow-x-auto scrollbar-none py-1.5 px-3 sm:px-4 flex items-center gap-1.5 bg-[#141518]/90 border-b border-zinc-800/60">
      <span className="text-[10px] uppercase font-black tracking-wider text-zinc-500 shrink-0 select-none mr-0.5">
        Atalhos:
      </span>
      {QUICK_ACTIONS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectPrompt(item.prefix)}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900/90 hover:bg-indigo-950/60 text-zinc-300 hover:text-indigo-200 border border-zinc-800 hover:border-indigo-500/40 text-[11px] font-bold transition-all shrink-0 flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 min-h-[34px]"
          >
            <Icon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
