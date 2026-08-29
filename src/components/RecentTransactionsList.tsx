import React from 'react';
import { Transaction, Receipt, Client } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName } from '../utils';
import { ArrowRight, DollarSign, Plus, Edit2, Trash2, Tag, Calendar, User, CreditCard } from 'lucide-react';

interface RecentTransactionsListProps {
  transactions: Transaction[];
  receipts: Receipt[];
  clients: Client[];
  onViewAllTransactions: () => void;
  onOpenAddModal: () => void;
  onOpenEditModal: (tx: Transaction) => void;
  onDeleteTx: (id: string) => void;
}

export default function RecentTransactionsList({
  transactions,
  receipts,
  clients,
  onViewAllTransactions,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteTx
}: RecentTransactionsListProps) {
  // Take top 6 most recent transactions
  const recentList = transactions.slice(0, 6);

  // Helper to standardize origin badge & client
  const getOriginInfo = (tx: Transaction) => {
    let label = 'Manual';
    let typeClass = 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700';
    let clientName = '';
    let docNumber = '';

    const rec = receipts.find(
      r => r.id === tx.referenceId || `virtual-${r.id}` === tx.id || tx.id.startsWith(`virtual-${r.id}-pp-`)
    );

    if (rec) {
      const cli = clients.find(c => c.id === rec.clientId);
      clientName = cli ? cli.name : (rec.clientName || '');
      docNumber = rec.receiptNumber || '';

      if (rec.type === 'used_sale') {
        label = 'Venda de Usado';
        typeClass = 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60';
      } else if (rec.receiptNumber?.startsWith('OS-') || (rec.description && rec.description.toLowerCase().includes('ordem de serviço'))) {
        label = 'OS';
        typeClass = 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60';
      } else if (rec.receiptNumber?.startsWith('VT-') || (rec.description && rec.description.toLowerCase().includes('visita'))) {
        label = 'Visita';
        typeClass = 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60';
      } else {
        label = 'Recebimento';
        typeClass = 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      }
    } else {
      if (tx.type === 'expense') {
        label = 'Despesa';
        typeClass = 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60';
      } else if (tx.category.toLowerCase().includes('ajuste')) {
        label = 'Ajuste';
        typeClass = 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60';
      } else {
        label = 'Recebimento';
        typeClass = 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      }
    }

    return { label, typeClass, clientName, docNumber };
  };

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-zinc-200 flex items-center gap-2">
            <span>Movimentações Recentes</span>
            <span className="text-[10px] font-bold bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 px-2 py-0.5 rounded-full">
              Últimas {recentList.length}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
            Últimos registros de entradas e saídas no período selecionado.
          </p>
        </div>

        <button
          onClick={onViewAllTransactions}
          className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1 cursor-pointer transition-colors"
        >
          <span>Ver todas</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Content */}
      {recentList.length === 0 ? (
        <div className="p-8 sm:p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-slate-400">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">
              Nenhuma movimentação no período
            </p>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
              Adicione um lançamento manual ou gere recibos/OS.
            </p>
          </div>
          <button
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3px]" />
            <span>Adicionar Lançamento</span>
          </button>
        </div>
      ) : (
        <>
          {/* MOBILE VIEW: VERTICAL COMPACT CARDS (NO HORIZONTAL SCROLL) */}
          <div className="block md:hidden divide-y divide-slate-100 dark:divide-zinc-800">
            {recentList.map(tx => {
              const info = getOriginInfo(tx);
              const isIncome = tx.type === 'income';

              return (
                <div key={tx.id} className="p-3.5 space-y-2 hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                  {/* Row 1: Amount & Origin badge */}
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-black font-mono tracking-tight ${
                      isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {isIncome ? '+' : '-'} {formatCurrency(tx.amount)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${info.typeClass}`}>
                        {info.label}
                      </span>
                      {tx.status === 'paid' ? (
                        <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-900/60">
                          Liquidada
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-900/60">
                          Pendente
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Description */}
                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate">
                    {tx.description}
                  </p>

                  {/* Row 3: Client, Payment method & Date */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                    <div className="flex items-center gap-2 truncate">
                      {info.clientName && (
                        <span className="truncate font-medium text-slate-700 dark:text-zinc-300">
                          {info.clientName}
                        </span>
                      )}
                      <span className="text-slate-400 dark:text-zinc-600">•</span>
                      <span>{getPaymentMethodName(tx.paymentMethod)}</span>
                    </div>

                    <span className="text-slate-400 dark:text-zinc-500 font-mono text-[10px] shrink-0">
                      {formatDateBR(tx.date)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESKTOP VIEW: CLEAN STREAMLINED TABLE */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-zinc-800/50 text-[10px] font-bold text-slate-400 dark:text-zinc-400 uppercase tracking-wider border-b border-slate-100 dark:border-zinc-800">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Origem</th>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4">Cliente / Categoria</th>
                  <th className="py-3 px-4">Forma</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-xs text-slate-700 dark:text-zinc-300">
                {recentList.map(tx => {
                  const info = getOriginInfo(tx);
                  const isIncome = tx.type === 'income';
                  const isVirtual = tx.id.startsWith('virtual-');

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-medium whitespace-nowrap text-slate-500 dark:text-zinc-400">
                        {formatDateBR(tx.date)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${info.typeClass}`}>
                          {info.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-200 max-w-[240px] truncate" title={tx.description}>
                        {tx.description}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-600 dark:text-zinc-400">
                        {info.clientName ? (
                          <span className="font-medium text-slate-800 dark:text-zinc-200">{info.clientName}</span>
                        ) : (
                          <span>{tx.category}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-zinc-400">
                        {getPaymentMethodName(tx.paymentMethod)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {tx.status === 'paid' ? (
                          <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 text-[9px] px-2 py-0.5 rounded-md font-bold inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Liquidada
                          </span>
                        ) : (
                          <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 text-[9px] px-2 py-0.5 rounded-md font-bold inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                            Pendente
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black font-mono whitespace-nowrap">
                        <span className={isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                          {isIncome ? '+' : '-'} {formatCurrency(tx.amount)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => onOpenEditModal(tx)}
                            className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                            title={isVirtual ? "Editar Lançamento Integrado" : "Editar Transação"}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteTx(tx.id)}
                            className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded text-rose-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title={isVirtual ? "Excluir Lançamento Integrado" : "Excluir Transação"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Footer link to view all */}
      {recentList.length > 0 && (
        <div className="p-3 bg-slate-50/70 dark:bg-zinc-800/40 border-t border-slate-100 dark:border-zinc-800 text-center">
          <button
            onClick={onViewAllTransactions}
            className="text-xs font-bold text-slate-600 dark:text-zinc-400 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <span>Ver todas as {transactions.length} movimentações no Extrato Completo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
