import React, { useState, useRef, useEffect } from 'react';
import { DollarSign, Plus, Zap, Users, FileSpreadsheet, Settings, MoreHorizontal, ChevronDown } from 'lucide-react';
import { Company } from '../types';

interface FinancialHeaderProps {
  activeCompany?: Company;
  selectedPeriod: 'month' | 'last30' | 'year' | 'weekly' | 'all';
  weeklyLabel: string;
  closureMode: 'manual' | 'automatic';
  isClosing: boolean;
  onOpenAddModal: () => void;
  onExecuteAutoClosure: () => void;
  onOpenClosureModal: () => void;
  onExportExcel: () => void;
  onOpenSettingsTab: () => void;
}

export default function FinancialHeader({
  activeCompany,
  selectedPeriod,
  weeklyLabel,
  closureMode,
  isClosing,
  onOpenAddModal,
  onExecuteAutoClosure,
  onOpenClosureModal,
  onExportExcel,
  onOpenSettingsTab
}: FinancialHeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close mobile dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Format current period display name
  const getPeriodDisplay = () => {
    if (selectedPeriod === 'weekly') {
      return weeklyLabel;
    }
    if (selectedPeriod === 'month') {
      const now = new Date();
      const monthNames = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
      ];
      return `${monthNames[now.getMonth()]} de ${now.getFullYear()}`;
    }
    if (selectedPeriod === 'last30') {
      return 'Últimos 30 Dias';
    }
    if (selectedPeriod === 'year') {
      return `Ano de ${new Date().getFullYear()}`;
    }
    return 'Histórico Completo';
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xs">
      {/* Title & Active Period Label */}
      <div>
        <div className="flex items-center space-x-2.5">
          <div className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 p-2 rounded-xl shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-zinc-100 tracking-tight">
              Financeiro
            </h1>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
              {getPeriodDisplay()}
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {/* PRIMARY ACTION: + Lançamento */}
        <button
          onClick={onOpenAddModal}
          className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95"
        >
          <Plus className="w-4 h-4 text-white stroke-[3px] shrink-0" />
          <span className="whitespace-nowrap">Lançamento</span>
        </button>

        {/* DESKTOP ACTIONS: Fechar Caixa, Exportar, Configurações */}
        <div className="hidden md:flex items-center gap-2">
          {closureMode === 'automatic' ? (
            <button
              onClick={onExecuteAutoClosure}
              disabled={isClosing}
              className="flex items-center justify-center space-x-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-2.5 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Zap className="w-4 h-4 text-amber-200 fill-amber-200 shrink-0" />
              <span className="whitespace-nowrap">Fechar Auto</span>
            </button>
          ) : (
            <button
              onClick={onOpenClosureModal}
              className="flex items-center justify-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-2.5 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <Users className="w-4 h-4 text-white shrink-0" />
              <span className="whitespace-nowrap">Fechar Caixa</span>
            </button>
          )}

          <button
            onClick={onExportExcel}
            className="flex items-center justify-center space-x-1.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-semibold px-3 py-2.5 rounded-xl text-xs transition-all border border-slate-200 dark:border-zinc-700 cursor-pointer active:scale-95"
            title="Exportar demonstrativo financeiro em Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="whitespace-nowrap">Exportar (Excel)</span>
          </button>

          <button
            onClick={onOpenSettingsTab}
            className="p-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 rounded-xl transition-all border border-slate-200 dark:border-zinc-700 cursor-pointer active:scale-95"
            title="Configurações de Fechamento"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* MOBILE MENU: Mais (...) */}
        <div className="relative md:hidden" ref={menuRef}>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 rounded-xl border border-slate-200 dark:border-zinc-700 transition-all cursor-pointer"
            aria-label="Mais opções"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMobileMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-lg py-1.5 z-20 animate-fade-in text-xs">
              {closureMode === 'automatic' ? (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onExecuteAutoClosure();
                  }}
                  disabled={isClosing}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50 dark:hover:bg-zinc-800 flex items-center gap-2 font-bold text-amber-700 dark:text-amber-400"
                >
                  <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Fechar Caixa Auto</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenClosureModal();
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-indigo-50 dark:hover:bg-zinc-800 flex items-center gap-2 font-bold text-indigo-700 dark:text-indigo-400"
                >
                  <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Fechar Caixa</span>
                </button>
              )}

              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onExportExcel();
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2 text-slate-700 dark:text-zinc-200 font-medium"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Exportar Excel</span>
              </button>

              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenSettingsTab();
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2 text-slate-700 dark:text-zinc-200 font-medium border-t border-slate-100 dark:border-zinc-800"
              >
                <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Configurações</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
