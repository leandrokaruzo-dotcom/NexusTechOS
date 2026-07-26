import React from 'react';
import { LucideIcon, Plus, Info } from 'lucide-react';

interface CompanyAdminPlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  buttonText?: string;
}

export default function CompanyAdminPlaceholder({
  title,
  description,
  icon: Icon,
  buttonText = "Novo Registro (Em breve)"
}: CompanyAdminPlaceholderProps) {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-400 shadow-lg shadow-emerald-500/10">
              <Icon className="w-6 h-6 stroke-[2.25px]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Configurações do Tenant
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-white tracking-tight mt-1">
                {title}
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                {description}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CONTENT CARD / EMPTY STATE */}
      <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-8 md:p-12 shadow-xl flex flex-col items-center justify-center text-center space-y-6 min-h-[360px] relative overflow-hidden">
        <div className="w-20 h-20 rounded-3xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-500 shadow-inner">
          <Icon className="w-10 h-10 text-emerald-500/40" />
        </div>

        <div className="space-y-2 max-w-md">
          <h3 className="text-lg font-extrabold text-white tracking-tight">
            {title}
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            {description}
          </p>
        </div>

        {/* MESSAGE BOX */}
        <div className="flex items-center space-x-3 bg-slate-950/90 border border-slate-800 rounded-2xl px-6 py-3.5 max-w-md w-full shadow-inner">
          <Info className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold text-slate-300">
            Nenhum registro disponível.
          </span>
        </div>

        {/* RESERVED ACTION BUTTON FOR FUTURE IMPLEMENTATION */}
        <div className="pt-2">
          <button
            disabled
            type="button"
            className="inline-flex items-center space-x-2 bg-slate-800/80 text-slate-500 font-extrabold px-6 py-3 rounded-2xl text-xs cursor-not-allowed border border-slate-700/50 shadow-sm opacity-75"
          >
            <Plus className="w-4 h-4" />
            <span>{buttonText}</span>
            <span className="ml-1 text-[9px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded-md font-mono uppercase tracking-wider">
              Em breve
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
