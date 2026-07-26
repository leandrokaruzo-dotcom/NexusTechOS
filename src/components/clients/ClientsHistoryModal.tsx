import React, { useState } from 'react';
import { Client, Receipt, TechnicalVisit } from '../../types';
import { History, X, FileText, DollarSign, Hammer, Sparkles } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

interface ClientsHistoryModalProps {
  client: Client | null;
  receipts: Receipt[];
  visits: TechnicalVisit[];
  onClose: () => void;
}

export default function ClientsHistoryModal({
  client,
  receipts = [],
  visits = [],
  onClose,
}: ClientsHistoryModalProps) {
  const { setSelectedTechnicalModel, setCurrentView } = useApp();
  const [historyActiveTab, setHistoryActiveTab] = useState<'os' | 'receipts' | 'visits'>('os');

  if (!client) return null;

  const handleLaunchDiagnosis = (equipmentName: string) => {
    if (!equipmentName) return;
    setSelectedTechnicalModel(equipmentName);
    setCurrentView('appliance_expert');
    onClose();
  };

  const clientOS = receipts.filter(r => r.clientId === client.id && r.type === 'budget');
  const clientReceipts = receipts.filter(r => r.clientId === client.id && r.type !== 'budget');
  const clientVisits = visits.filter(v => v.clientId === client.id);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3 text-indigo-600">
            <History className="w-5 h-5" />
            <div>
              <h3 className="text-xs font-bold text-gray-900">Histórico de Atendimento</h3>
              <p className="text-[10px] text-gray-500">
                Histórico completo de {client.name} (CPF/CNPJ: {client.document || 'Não informado'})
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded-full text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs Selector */}
        <div className="flex border-b border-gray-100 bg-slate-50/50 px-4">
          <button
            type="button"
            onClick={() => setHistoryActiveTab('os')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition-all flex items-center space-x-1.5 ${
              historyActiveTab === 'os'
                ? 'border-indigo-600 text-indigo-600 bg-white/50'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ordens de Serviço (OS)</span>
            <span className="ml-1 bg-indigo-100 text-indigo-800 text-[10px] px-1.5 py-0.2 rounded-full">
              {clientOS.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryActiveTab('receipts')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition-all flex items-center space-x-1.5 ${
              historyActiveTab === 'receipts'
                ? 'border-indigo-600 text-indigo-600 bg-white/50'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Recibos & Vendas</span>
            <span className="ml-1 bg-indigo-100 text-indigo-800 text-[10px] px-1.5 py-0.2 rounded-full">
              {clientReceipts.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryActiveTab('visits')}
            className={`py-2 px-4 text-xs font-bold border-b-2 transition-all flex items-center space-x-1.5 ${
              historyActiveTab === 'visits'
                ? 'border-indigo-600 text-indigo-600 bg-white/50'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Visitas Técnicas</span>
            <span className="ml-1 bg-indigo-100 text-indigo-800 text-[10px] px-1.5 py-0.2 rounded-full">
              {clientVisits.length}
            </span>
          </button>
        </div>

        {/* Tabs Content */}
        <div className="p-5 flex-1 overflow-y-auto bg-slate-50/20">
          {historyActiveTab === 'os' && (
            <div className="space-y-3">
              {clientOS.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-xs bg-white rounded-xl border border-gray-100">
                  Nenhuma Ordem de Serviço (OS) emitida para este cliente.
                </div>
              ) : (
                clientOS
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((os) => (
                    <div key={os.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-indigo-600">{os.receiptNumber}</span>
                        <span className="text-[10px] text-gray-500 font-medium">
                          {new Date(os.date).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div>
                            <strong className="text-gray-400">Equipamento:</strong> {os.equipment || 'Não informado'}
                          </div>
                          {os.equipment && (
                            <button
                              type="button"
                              onClick={() => handleLaunchDiagnosis(os.equipment)}
                              className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded border border-indigo-100 transition-colors cursor-pointer"
                              title="Iniciar diagnóstico inteligente para este equipamento"
                            >
                              <Sparkles className="w-3 h-3 text-indigo-500" />
                              <span>Diagnosticar</span>
                            </button>
                          )}
                        </div>
                        <div>
                          <strong className="text-gray-400">Defeito:</strong> {os.defect || 'Não informado'}
                        </div>
                        <div className="col-span-2">
                          <strong className="text-gray-400">Diagnóstico:</strong> {os.diagnosis || 'Não informado'}
                        </div>
                      </div>
                      {os.budgetItems && os.budgetItems.length > 0 && (
                        <div className="bg-slate-50 p-2.5 rounded-lg text-[11px]">
                          <div className="font-bold text-gray-700 mb-1 border-b border-slate-200/60 pb-1 uppercase tracking-wider text-[9px]">
                            Peças e Serviços:
                          </div>
                          <ul className="space-y-1">
                            {os.budgetItems.map((item: any, idx: number) => (
                              <li key={idx} className="flex justify-between text-gray-600">
                                <span>
                                  {item.quantity || item.qty}x {item.description}
                                </span>
                                <span className="font-semibold text-gray-800">
                                  R$ {((item.price || item.total) * (item.quantity || item.qty || 1)).toFixed(2)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-2 border-t border-gray-50 text-xs">
                        <span className="font-bold text-gray-700">Valor Total:</span>
                        <span className="font-extrabold text-indigo-600">R$ {os.amount.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {historyActiveTab === 'receipts' && (
            <div className="space-y-3">
              {clientReceipts.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-xs bg-white rounded-xl border border-gray-100">
                  Nenhum recibo ou venda emitida para este cliente.
                </div>
              ) : (
                clientReceipts
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((rec) => (
                    <div key={rec.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-mono font-bold text-xs text-emerald-600">{rec.receiptNumber}</span>
                          {rec.type === 'used_sale' && (
                            <span className="bg-emerald-50 text-emerald-700 font-extrabold text-[8px] px-1.5 py-0.5 rounded border border-emerald-100 uppercase tracking-wider">
                              Venda Equipamento
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-gray-500 font-medium">
                          {new Date(rec.date).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 leading-relaxed">
                        <strong className="text-gray-400">Descrição:</strong> {rec.description}
                      </p>
                      {rec.observations && (
                        <p className="text-[10px] text-amber-600 italic leading-relaxed">
                          <strong className="text-gray-400">Obs:</strong> {rec.observations}
                        </p>
                      )}
                      <div className="flex justify-between items-center pt-2 border-t border-gray-50 text-xs">
                        <div>
                          <span className="text-gray-400 text-[10px] mr-1">Pagto:</span>
                          <span className="font-bold text-gray-600 uppercase text-[10px]">{rec.paymentMethod}</span>
                        </div>
                        <span className="font-extrabold text-emerald-600">R$ {rec.amount.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}

          {historyActiveTab === 'visits' && (
            <div className="space-y-3">
              {clientVisits.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-xs bg-white rounded-xl border border-gray-100">
                  Nenhuma visita técnica registrada para este cliente.
                </div>
              ) : (
                clientVisits
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((v) => (
                    <div key={v.id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          v.status === 'completed' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                            : v.status === 'cancelled'
                            ? 'bg-red-50 text-red-700 border border-red-100'
                            : 'bg-amber-50 text-amber-700 border border-amber-100 animate-pulse'
                        }`}>
                          {v.status === 'completed' ? 'Concluída' : v.status === 'cancelled' ? 'Cancelada' : 'Agendada'}
                        </span>
                        <span className="text-[10px] text-gray-500 font-medium">
                          {new Date(v.date).toLocaleDateString('pt-BR')} {v.timePeriod ? `- ${v.timePeriod}` : ''}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div>
                            <strong className="text-gray-400">Equipamento:</strong> {v.equipment || 'Não informado'}
                          </div>
                          {v.equipment && (
                            <button
                              type="button"
                              onClick={() => handleLaunchDiagnosis(v.equipment)}
                              className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded border border-indigo-100 transition-colors cursor-pointer"
                              title="Iniciar diagnóstico inteligente para este equipamento"
                            >
                              <Sparkles className="w-3 h-3 text-indigo-500" />
                              <span>Diagnosticar</span>
                            </button>
                          )}
                        </div>
                        <div>
                          <strong className="text-gray-400">Defeito Reclamado:</strong> {v.defect || 'Não informado'}
                        </div>
                        <div className="col-span-2">
                          <strong className="text-gray-400">Diagnóstico Técnico:</strong> {v.diagnosis || 'Pendente'}
                        </div>
                      </div>
                      {v.fee !== undefined && v.fee !== null && (
                        <div className="flex justify-between items-center pt-2 border-t border-gray-50 text-xs">
                          <span className="font-bold text-gray-700">Taxa de Visita:</span>
                          <span className="font-bold text-gray-800">R$ {v.fee.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-sm active:scale-95"
          >
            Fechar Histórico
          </button>
        </div>
      </div>
    </div>
  );
}
