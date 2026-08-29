import React from 'react';
import { DollarSign, TrendingUp, TrendingDown, Clock, ArrowRight, AlertTriangle, ShieldAlert } from 'lucide-react';
import { formatCurrency } from '../utils';

interface FinancialSummaryCardsProps {
  netBalance: number;
  totalIncomes: number;
  totalExpenses: number;
  totalReceivable: number;
  overdueReceivable: number;
  overdueCount: number;
  onNavigateToReceivables: (filter?: string) => void;
}

export default function FinancialSummaryCards({
  netBalance,
  totalIncomes,
  totalExpenses,
  totalReceivable,
  overdueReceivable,
  overdueCount,
  onNavigateToReceivables
}: FinancialSummaryCardsProps) {
  const isPositive = netBalance >= 0;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* 1. HERO CARD: SALDO ATUAL / DO PERÍODO (FULL WIDTH ON MOBILE) */}
      <div className="w-full bg-slate-900 dark:bg-zinc-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 dark:border-zinc-800 shadow-sm relative overflow-hidden">
        {/* Subtle background glow */}
        <div className={`absolute -right-6 -bottom-6 w-28 h-28 rounded-full blur-2xl pointer-events-none opacity-20 ${
          isPositive ? 'bg-emerald-400' : 'bg-rose-400'
        }`} />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${isPositive ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60' : 'bg-rose-950/80 text-rose-400 border border-rose-800/60'}`}>
              <DollarSign className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">
              Saldo Atual
            </span>
          </div>

          <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide ${
            isPositive 
              ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-800/80' 
              : 'bg-rose-950/90 text-rose-300 border border-rose-800/80'
          }`}>
            {isPositive ? 'Superávit' : 'Déficit'}
          </span>
        </div>

        <div className="mt-2.5 sm:mt-3">
          <h3 className={`text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight font-mono break-all ${
            isPositive ? 'text-emerald-400' : 'text-rose-400'
          }`}>
            {formatCurrency(netBalance)}
          </h3>
        </div>

        {/* Subtitle breakdown */}
        <div className="mt-3 pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-300">
          <span className="truncate">
            Entradas: <strong className="text-emerald-400 font-bold font-mono">{formatCurrency(totalIncomes)}</strong>
          </span>
          <span className="text-slate-600 hidden sm:inline">•</span>
          <span className="truncate">
            Saídas: <strong className="text-rose-400 font-bold font-mono">{formatCurrency(totalExpenses)}</strong>
          </span>
        </div>
      </div>

      {/* 2. GRID 2x2 ON MOBILE (ENTRADAS, SAÍDAS, A RECEBER, VENCIDO) / 4 COLS ON DESKTOP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        
        {/* ENTRADAS / RECEBIDO */}
        <div className="bg-white dark:bg-zinc-900 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider truncate">
              Entradas
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 shrink-0">
              <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2">
            <h3 className="text-base sm:text-xl lg:text-2xl font-black text-slate-800 dark:text-zinc-100 font-mono tracking-tight break-all">
              {formatCurrency(totalIncomes)}
            </h3>
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800/80 text-[9px] sm:text-[10px] text-slate-400 dark:text-zinc-500 font-medium truncate">
            Liquidadas no período
          </div>
        </div>

        {/* SAÍDAS / DESPESAS */}
        <div className="bg-white dark:bg-zinc-900 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider truncate">
              Saídas
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 shrink-0">
              <TrendingDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2">
            <h3 className="text-base sm:text-xl lg:text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tracking-tight break-all">
              {formatCurrency(totalExpenses)}
            </h3>
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800/80 text-[9px] sm:text-[10px] text-slate-400 dark:text-zinc-500 font-medium truncate">
            Custos e despesas
          </div>
        </div>

        {/* A RECEBER */}
        <div 
          onClick={() => onNavigateToReceivables()}
          className="bg-white dark:bg-zinc-900 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-zinc-800 hover:border-emerald-300 dark:hover:border-emerald-800/60 shadow-2xs flex flex-col justify-between cursor-pointer group transition-all min-w-0"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider truncate">
              A Receber
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2">
            <h3 className="text-base sm:text-xl lg:text-2xl font-black text-indigo-700 dark:text-indigo-400 font-mono tracking-tight break-all">
              {formatCurrency(totalReceivable)}
            </h3>
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[9px] sm:text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
            <span className="truncate">Ver títulos</span>
            <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>

        {/* VENCIDO / EM ATRASO */}
        <div 
          onClick={() => onNavigateToReceivables('overdue')}
          className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border shadow-2xs flex flex-col justify-between cursor-pointer group transition-all min-w-0 ${
            overdueReceivable > 0
              ? 'bg-rose-50/50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-900/60 hover:border-rose-400'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider truncate ${
              overdueReceivable > 0 ? 'text-rose-600 dark:text-rose-400 font-black' : 'text-slate-500 dark:text-zinc-400'
            }`}>
              Vencido
            </span>
            <div className={`p-1 sm:p-1.5 rounded-lg shrink-0 ${
              overdueReceivable > 0
                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                : 'bg-slate-100 dark:bg-zinc-800 text-slate-400'
            }`}>
              {overdueReceivable > 0 ? (
                <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2">
            <h3 className={`text-base sm:text-xl lg:text-2xl font-black font-mono tracking-tight break-all ${
              overdueReceivable > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 dark:text-zinc-500'
            }`}>
              {formatCurrency(overdueReceivable)}
            </h3>
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[9px] sm:text-[10px]">
            {overdueReceivable > 0 ? (
              <>
                <span className="font-bold text-rose-600 dark:text-rose-400 truncate">
                  {overdueCount} {overdueCount === 1 ? 'título' : 'títulos'}
                </span>
                <span className="font-extrabold text-rose-700 dark:text-rose-300 shrink-0">Cobrar →</span>
              </>
            ) : (
              <span className="text-slate-400 dark:text-zinc-500 font-medium truncate">Nenhum atraso</span>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
