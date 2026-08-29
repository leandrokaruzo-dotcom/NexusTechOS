import React from 'react';
import { AlertCircle, Clock, CheckCircle2, ArrowRight, ShieldAlert, Sparkles } from 'lucide-react';
import { formatCurrency } from '../utils';

interface FinancialAttentionPanelProps {
  overdueCount: number;
  overdueAmount: number;
  dueTodayCount: number;
  dueNext7DaysCount: number;
  priorUnclosedCount: number;
  priorUnclosedBalance: number;
  onNavigateToOverdue: () => void;
  onNavigateToUpcoming: () => void;
  onOpenClosure: () => void;
}

export default function FinancialAttentionPanel({
  overdueCount,
  overdueAmount,
  dueTodayCount,
  dueNext7DaysCount,
  priorUnclosedCount,
  priorUnclosedBalance,
  onNavigateToOverdue,
  onNavigateToUpcoming,
  onOpenClosure
}: FinancialAttentionPanelProps) {
  const hasItems = overdueCount > 0 || dueTodayCount > 0 || dueNext7DaysCount > 0 || priorUnclosedCount > 0;

  // If everything is clear, display a compact clean reassurance
  if (!hasItems) {
    return (
      <div className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs animate-fade-in">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-emerald-900 dark:text-emerald-200">Tudo em dia!</span>
            <span className="text-emerald-700 dark:text-emerald-400 ml-1.5 hidden sm:inline text-[11px]">
              Sem contas em atraso ou fechamentos semanais pendentes no momento.
            </span>
          </div>
        </div>
        <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider bg-emerald-100/80 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md shrink-0">
          Regularizado
        </span>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-amber-200 dark:border-amber-900/50 shadow-xs overflow-hidden animate-fade-in">
      {/* Header strip */}
      <div className="bg-amber-500/10 dark:bg-amber-950/30 px-4 py-2.5 border-b border-amber-200/70 dark:border-amber-900/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <h4 className="text-xs font-black text-amber-950 dark:text-amber-200 uppercase tracking-wider">
            Precisa de atenção
          </h4>
        </div>
        <span className="text-[10px] font-extrabold text-amber-800 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-900/60 px-2 py-0.5 rounded-md">
          Ação recomendada
        </span>
      </div>

      {/* Grid of Actionable Attention Items */}
      <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        
        {/* 1. OVERDUE ACCOUNTS (CONTAS VENCIDAS) */}
        {overdueCount > 0 && (
          <div 
            onClick={onNavigateToOverdue}
            className="bg-rose-50/80 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors border border-rose-200 dark:border-rose-900/50 rounded-xl p-3 flex flex-col justify-between cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-rose-900 dark:text-rose-200 block text-xs">
                    {overdueCount} {overdueCount === 1 ? 'conta vencida' : 'contas vencidas'}
                  </span>
                  <span className="text-rose-700 dark:text-rose-400 text-xs font-black font-mono block mt-0.5">
                    {formatCurrency(overdueAmount)} em atraso
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-rose-200/60 dark:border-rose-900/40 flex items-center justify-between text-[11px] font-bold text-rose-700 dark:text-rose-300">
              <span>Cobrar / Ver contas</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        )}

        {/* 2. DUE TODAY OR UPCOMING (PRÓXIMOS 7 DIAS) */}
        {(dueTodayCount > 0 || dueNext7DaysCount > 0) && (
          <div 
            onClick={onNavigateToUpcoming}
            className="bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/50 transition-colors border border-indigo-200 dark:border-indigo-900/50 rounded-xl p-3 flex flex-col justify-between cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <div className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 shrink-0 mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-indigo-950 dark:text-indigo-200 block text-xs">
                    {dueTodayCount > 0 ? `${dueTodayCount} vencendo hoje` : `${dueNext7DaysCount} a vencer`}
                  </span>
                  <span className="text-indigo-700 dark:text-indigo-400 text-[11px] block mt-0.5">
                    {dueNext7DaysCount} vencem nos próximos 7 dias
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-indigo-200/60 dark:border-indigo-900/40 flex items-center justify-between text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              <span>Ver previsões</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        )}

        {/* 3. UNCLOSED PRIOR WEEKLY CASH (FECHAMENTO SEMANAL PENDENTE) */}
        {priorUnclosedCount > 0 && (
          <div 
            onClick={onOpenClosure}
            className="bg-amber-50/90 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 transition-colors border border-amber-300 dark:border-amber-900/60 rounded-xl p-3 flex flex-col justify-between cursor-pointer group sm:col-span-2 lg:col-span-1"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-amber-950 dark:text-amber-200 block text-xs">
                    Fechamento semanal pendente
                  </span>
                  <span className="text-amber-800 dark:text-amber-400 text-[11px] block mt-0.5">
                    {priorUnclosedCount} lançamentos ({formatCurrency(priorUnclosedBalance)})
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-amber-200/70 dark:border-amber-900/40 flex items-center justify-between text-[11px] font-bold text-amber-800 dark:text-amber-300">
              <span>Fechar caixa pendente</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
