import { useState } from 'react';
import { Company, Receipt, TechnicalVisit, Client } from '../types';
import { Trash2, RotateCcw, AlertTriangle, FileText, ClipboardList, Calendar, Users, Package } from 'lucide-react';

interface TrashBinProps {
  companies: Company[];
  activeCompanyId: string;
  deletedReceipts: Receipt[];
  deletedVisits: TechnicalVisit[];
  deletedClients: Client[];
  onRestoreReceipt: (id: string) => Promise<void>;
  onRestoreVisit: (id: string) => Promise<void>;
  onRestoreClient: (id: string) => Promise<void>;
  onPermanentDeleteReceipt: (id: string) => Promise<void>;
  onPermanentDeleteVisit: (id: string) => Promise<void>;
  onPermanentDeleteClient: (id: string) => Promise<void>;
  onShowNotification: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  onNavigate: (view: string) => void;
}

type TrashTab = 'receipts' | 'visits' | 'clients';

export default function TrashBin({
  companies,
  activeCompanyId,
  deletedReceipts,
  deletedVisits,
  deletedClients,
  onRestoreReceipt,
  onRestoreVisit,
  onRestoreClient,
  onPermanentDeleteReceipt,
  onPermanentDeleteVisit,
  onPermanentDeleteClient,
  onShowNotification,
  onNavigate,
}: TrashBinProps) {
  const [activeTab, setActiveTab] = useState<TrashTab>('receipts');
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [isDeletingType, setIsDeletingType] = useState<TrashTab | null>(null);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  const brandColor = activeCompany?.primaryColor || '#10b981';

  // Helper to calculate days remaining from a 30-day window
  const getDaysRemaining = (deletedAtStr?: string) => {
    if (!deletedAtStr) return 30;
    const deletedAt = new Date(deletedAtStr);
    const now = new Date();
    const diffMs = now.getTime() - deletedAt.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const remaining = 30 - diffDays;
    return remaining < 0 ? 0 : remaining;
  };

  const formatTrashDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  const handleRestore = async (id: string, type: TrashTab) => {
    try {
      if (type === 'receipts') {
        await onRestoreReceipt(id);
      } else if (type === 'visits') {
        await onRestoreVisit(id);
      } else if (type === 'clients') {
        await onRestoreClient(id);
      }
    } catch (e) {
      console.error(e);
      onShowNotification('Erro ao restaurar registro', 'error');
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!isDeletingId || !isDeletingType) return;
    try {
      if (isDeletingType === 'receipts') {
        await onPermanentDeleteReceipt(isDeletingId);
      } else if (isDeletingType === 'visits') {
        await onPermanentDeleteVisit(isDeletingId);
      } else if (isDeletingType === 'clients') {
        await onPermanentDeleteClient(isDeletingId);
      }
      onShowNotification('Registro excluído permanentemente!', 'success');
    } catch (e) {
      console.error(e);
      onShowNotification('Erro ao excluir registro', 'error');
    } finally {
      setIsDeletingId(null);
      setIsDeletingType(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-[#121214] p-4 md:p-8 pb-24 md:pb-8">
      {/* Container header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-800 dark:text-zinc-100 flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-rose-500 shrink-0" />
            Lixeira do Sistema
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Os dados excluídos abaixo são mantidos por até <strong>30 dias</strong> antes de serem apagados definitivamente do banco de dados de forma automática.
          </p>
        </div>
        <button
          onClick={() => onNavigate('dashboard')}
          className="text-xs font-bold text-slate-600 dark:text-zinc-300 hover:underline cursor-pointer"
        >
          &larr; Voltar ao Início
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-zinc-800/80 mb-6 bg-white dark:bg-[#1A1C1E] p-1.5 rounded-xl shadow-xs gap-1">
        <button
          onClick={() => setActiveTab('receipts')}
          className={`flex-1 md:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all duration-150 cursor-pointer ${
            activeTab === 'receipts'
              ? 'text-white'
              : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#25282A]'
          }`}
          style={activeTab === 'receipts' ? { backgroundColor: brandColor } : undefined}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>OS & Recibos ({deletedReceipts.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('visits')}
          className={`flex-1 md:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all duration-150 cursor-pointer ${
            activeTab === 'visits'
              ? 'text-white'
              : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#25282A]'
          }`}
          style={activeTab === 'visits' ? { backgroundColor: brandColor } : undefined}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Visitas Técnicas ({deletedVisits.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('clients')}
          className={`flex-1 md:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold transition-all duration-150 cursor-pointer ${
            activeTab === 'clients'
              ? 'text-white'
              : 'text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#25282A]'
          }`}
          style={activeTab === 'clients' ? { backgroundColor: brandColor } : undefined}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>Clientes ({deletedClients.length})</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="bg-white dark:bg-[#1A1C1E] rounded-2xl border border-slate-200/60 dark:border-zinc-800/80 shadow-md overflow-hidden">
        {/* Tab content wrappers */}
        {activeTab === 'receipts' && (
          <div className="overflow-x-auto">
            {deletedReceipts.length === 0 ? (
              <EmptyTrashMessage label="Nenhuma Ordem de Serviço, Recibo ou Venda na lixeira." />
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#1E2022] text-slate-400 dark:text-zinc-500 text-[10px] font-black uppercase tracking-wider border-b border-slate-200/60 dark:border-zinc-800/80">
                    <th className="px-6 py-4">Documento / Tipo</th>
                    <th className="px-6 py-4">Cliente</th>
                    <th className="px-6 py-4">Valor</th>
                    <th className="px-6 py-4">Data Exclusão</th>
                    <th className="px-6 py-4">Tempo Restante</th>
                    <th className="px-6 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                  {deletedReceipts.map((rec) => {
                    const daysRemaining = getDaysRemaining(rec.deletedAt);
                    return (
                      <tr key={rec.id} className="text-xs hover:bg-slate-50/50 dark:hover:bg-[#222426]/30 text-slate-700 dark:text-zinc-300">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            {rec.type === 'budget' ? (
                              <ClipboardList className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                            ) : rec.type === 'used_sale' ? (
                              <Package className="w-4.5 h-4.5 text-blue-500 shrink-0" />
                            ) : (
                              <FileText className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                            )}
                            <div>
                              <span className="font-extrabold block text-slate-800 dark:text-zinc-200">{rec.receiptNumber}</span>
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-bold uppercase">
                                {rec.type === 'budget' ? 'Ordem de Serviço (OS)' : rec.type === 'used_sale' ? 'Venda de Usado' : 'Recibo'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-800 dark:text-zinc-200">
                          {rec.clientName || 'Cliente não identificado'}
                        </td>
                        <td className="px-6 py-4 font-extrabold text-slate-900 dark:text-zinc-100">
                          {rec.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-zinc-400 font-medium">
                          {formatTrashDate(rec.deletedAt)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            daysRemaining <= 5
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400'
                              : daysRemaining <= 15
                              ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400'
                          }`}>
                            {daysRemaining} {daysRemaining === 1 ? 'dia' : 'dias'} restante{daysRemaining === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleRestore(rec.id, 'receipts')}
                              className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                              title="Restaurar Documento"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setIsDeletingId(rec.id);
                                setIsDeletingType('receipts');
                              }}
                              className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="Excluir Permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'visits' && (
          <div className="overflow-x-auto">
            {deletedVisits.length === 0 ? (
              <EmptyTrashMessage label="Nenhuma Visita Técnica na lixeira." />
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#1E2022] text-slate-400 dark:text-zinc-500 text-[10px] font-black uppercase tracking-wider border-b border-slate-200/60 dark:border-zinc-800/80">
                    <th className="px-6 py-4">Cliente / Endereço</th>
                    <th className="px-6 py-4">Data Visita</th>
                    <th className="px-6 py-4">Equipamento</th>
                    <th className="px-6 py-4">Taxa</th>
                    <th className="px-6 py-4">Tempo Restante</th>
                    <th className="px-6 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                  {deletedVisits.map((visit) => {
                    const daysRemaining = getDaysRemaining(visit.deletedAt);
                    return (
                      <tr key={visit.id} className="text-xs hover:bg-slate-50/50 dark:hover:bg-[#222426]/30 text-slate-700 dark:text-zinc-300">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <Calendar className="w-4.5 h-4.5 text-cyan-500 shrink-0" />
                            <div>
                              <span className="font-extrabold block text-slate-800 dark:text-zinc-200">{visit.clientName}</span>
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500 max-w-xs block truncate">
                                {visit.clientAddress}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-800 dark:text-zinc-200">
                          {new Date(visit.date + 'T00:00:00').toLocaleDateString('pt-BR')} ({visit.timePeriod})
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-zinc-400">
                          {visit.equipment || 'Não informado'}
                        </td>
                        <td className="px-6 py-4 font-extrabold text-slate-900 dark:text-zinc-100">
                          {(visit.fee || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            daysRemaining <= 5
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400'
                              : daysRemaining <= 15
                              ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400'
                          }`}>
                            {daysRemaining} {daysRemaining === 1 ? 'dia' : 'dias'} restante{daysRemaining === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleRestore(visit.id, 'visits')}
                              className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                              title="Restaurar Visita"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setIsDeletingId(visit.id);
                                setIsDeletingType('visits');
                              }}
                              className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="Excluir Permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="overflow-x-auto">
            {deletedClients.length === 0 ? (
              <EmptyTrashMessage label="Nenhum Cliente na lixeira." />
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#1E2022] text-slate-400 dark:text-zinc-500 text-[10px] font-black uppercase tracking-wider border-b border-slate-200/60 dark:border-zinc-800/80">
                    <th className="px-6 py-4">Nome Cliente</th>
                    <th className="px-6 py-4">Documento / Telefone</th>
                    <th className="px-6 py-4">Endereço</th>
                    <th className="px-6 py-4">Data Exclusão</th>
                    <th className="px-6 py-4">Tempo Restante</th>
                    <th className="px-6 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/50">
                  {deletedClients.map((client) => {
                    const daysRemaining = getDaysRemaining(client.deletedAt);
                    return (
                      <tr key={client.id} className="text-xs hover:bg-slate-50/50 dark:hover:bg-[#222426]/30 text-slate-700 dark:text-zinc-300">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <Users className="w-4.5 h-4.5 text-indigo-500 shrink-0" />
                            <div>
                              <span className="font-extrabold block text-slate-800 dark:text-zinc-200">{client.name}</span>
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500">{client.email || 'Sem e-mail'}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="block font-semibold text-slate-800 dark:text-zinc-200">{client.phone}</span>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500">{client.document || 'Sem documento'}</span>
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-zinc-400 max-w-xs truncate">
                          {client.address}
                        </td>
                        <td className="px-6 py-4 text-slate-500 dark:text-zinc-400 font-medium">
                          {formatTrashDate(client.deletedAt)}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            daysRemaining <= 5
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/20 dark:text-rose-400'
                              : daysRemaining <= 15
                              ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400'
                          }`}>
                            {daysRemaining} {daysRemaining === 1 ? 'dia' : 'dias'} restante{daysRemaining === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleRestore(client.id, 'clients')}
                              className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-lg transition-colors cursor-pointer"
                              title="Restaurar Cliente"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setIsDeletingId(client.id);
                                setIsDeletingType('clients');
                              }}
                              className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="Excluir Permanentemente"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {isDeletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1E2022] rounded-2xl border border-slate-200 dark:border-zinc-800/80 shadow-2xl p-6 max-w-sm w-full animate-scale-up">
            <div className="flex items-center gap-3 text-rose-500 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-sm font-black text-slate-800 dark:text-zinc-100">Exclusão Permanente!</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed mb-6">
              Atenção: Esta ação é <strong>irreversível</strong>. O registro será excluído permanentemente do banco de dados e não poderá mais ser restaurado. Tem certeza que deseja continuar?
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleConfirmPermanentDelete}
                className="flex-1 py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Sim, excluir permanentemente
              </button>
              <button
                onClick={() => {
                  setIsDeletingId(null);
                  setIsDeletingType(null);
                }}
                className="py-2 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-[#2D3135] dark:hover:bg-[#34393D] text-slate-600 dark:text-zinc-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyTrashMessage({ label }: { label: string }) {
  return (
    <div className="p-12 text-center text-slate-400 dark:text-zinc-500 font-medium">
      <Trash2 className="w-10 h-10 mx-auto mb-3 opacity-25" />
      <p className="text-xs">{label}</p>
    </div>
  );
}
