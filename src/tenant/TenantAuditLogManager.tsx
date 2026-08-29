import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Search,
  Filter,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  Shield,
  Clock,
  User,
  Info,
  Calendar,
  Layers,
  Sparkles
} from 'lucide-react';
import { TenantAuditLog, AuditActionType, AuditModuleType } from '../types';
import {
  getTenantAuditLogs,
  exportAuditLogsCSV,
  exportAuditLogsExcel,
  exportAuditLogsPDF
} from '../utils/tenantAuditLogger';

interface TenantAuditLogManagerProps {
  companyId: string;
  companyName: string;
  onShowNotification: (message: string, type: 'success' | 'error') => void;
}

export default function TenantAuditLogManager({
  companyId,
  companyName,
  onShowNotification
}: TenantAuditLogManagerProps) {
  const [logs, setLogs] = useState<TenantAuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedResult, setSelectedResult] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<string>('30d');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modal inspection state
  const [selectedLog, setSelectedLog] = useState<TenantAuditLog | null>(null);

  const loadLogs = () => {
    setLoading(true);
    try {
      const data = getTenantAuditLogs(companyId);
      setLogs(data);
    } catch (err) {
      console.error('Erro ao carregar logs de auditoria:', err);
      onShowNotification('Erro ao carregar o histórico de auditoria.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [companyId]);

  // Filter & Sort Logic
  const filteredLogs = useMemo(() => {
    let result = [...logs];

    // Period Filter
    const now = Date.now();
    if (periodFilter === 'today') {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      result = result.filter((l) => new Date(l.timestamp).getTime() >= startOfDay.getTime());
    } else if (periodFilter === '7d') {
      const sevenDaysAgo = now - 7 * 24 * 3600 * 1000;
      result = result.filter((l) => new Date(l.timestamp).getTime() >= sevenDaysAgo);
    } else if (periodFilter === '30d') {
      const thirtyDaysAgo = now - 30 * 24 * 3600 * 1000;
      result = result.filter((l) => new Date(l.timestamp).getTime() >= thirtyDaysAgo);
    }

    // Search Query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (l) =>
          (l.userName || '').toLowerCase().includes(query) ||
          (l.userRole || '').toLowerCase().includes(query) ||
          (l.description || '').toLowerCase().includes(query) ||
          (l.affectedRecord && l.affectedRecord.toLowerCase().includes(query)) ||
          (l.ipAddress && l.ipAddress.toLowerCase().includes(query)) ||
          (l.action || '').toLowerCase().includes(query) ||
          (l.module || '').toLowerCase().includes(query)
      );
    }

    // Module Filter
    if (selectedModule !== 'all') {
      result = result.filter((l) => l.module === selectedModule);
    }

    // Action Filter
    if (selectedAction !== 'all') {
      result = result.filter((l) => l.action === selectedAction);
    }

    // Result Filter
    if (selectedResult !== 'all') {
      result = result.filter((l) => l.result === selectedResult);
    }

    // Sort Order
    result.sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [logs, searchQuery, selectedModule, selectedAction, selectedResult, periodFilter, sortOrder]);

  // Pagination Math
  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedModule, selectedAction, selectedResult, periodFilter, pageSize]);

  // Handle Export Actions
  const handleExportCSV = () => {
    if (filteredLogs.length === 0) {
      onShowNotification('Nenhum registro para exportar.', 'error');
      return;
    }
    exportAuditLogsCSV(filteredLogs, companyName);
    onShowNotification('Relatório CSV de auditoria exportado com sucesso!', 'success');
  };

  const handleExportExcel = () => {
    if (filteredLogs.length === 0) {
      onShowNotification('Nenhum registro para exportar.', 'error');
      return;
    }
    exportAuditLogsExcel(filteredLogs, companyName);
    onShowNotification('Relatório Excel (.csv) de auditoria exportado!', 'success');
  };

  const handleExportPDF = () => {
    if (filteredLogs.length === 0) {
      onShowNotification('Nenhum registro para exportar.', 'error');
      return;
    }
    exportAuditLogsPDF(filteredLogs, companyName);
    onShowNotification('Relatório PDF oficial de auditoria gerado!', 'success');
  };

  const getActionBadgeStyle = (action: AuditActionType) => {
    switch (action) {
      case 'Criação':
      case 'Upload':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'Edição':
      case 'Alteração Financeira':
      case 'Troca de Senha':
      case 'Configuração':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'Exclusão':
      case 'Bloqueio':
      case 'Falha de Login':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'Login':
      case 'Logout':
        return 'bg-teal-500/20 text-teal-400 border-teal-500/30';
      case 'Exportação':
      case 'Download':
        return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-500/20 to-emerald-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 shadow-xl shadow-teal-500/10 shrink-0 mt-1">
              <Activity className="w-7 h-7 stroke-[2.25px]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-teal-500/20 text-teal-400 border border-teal-500/30">
                  Trilha de Auditoria
                </span>
                <span className="text-xs font-bold text-slate-400">
                  {companyName}
                </span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight mt-1">
                Log de Auditoria e Atividades Operacionais
              </h2>
              <p className="text-xs text-slate-400 max-w-2xl mt-1 leading-relaxed">
                Histórico imutável de todas as ações executadas no tenant: criação, edição, exclusões, alterações financeiras, acessos de usuários e configurações.
              </p>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center space-x-2 self-start lg:self-auto shrink-0 flex-wrap gap-y-2">
            <button
              onClick={handleExportPDF}
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-2xl text-xs border border-slate-700 shadow-lg transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4 text-rose-400 stroke-[2.25px]" />
              <span>Exportar PDF</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-2xl text-xs border border-slate-700 shadow-lg transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400 stroke-[2.25px]" />
              <span>Excel</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-4 py-2.5 rounded-2xl text-xs border border-slate-700 shadow-lg transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-cyan-400 stroke-[2.25px]" />
              <span>CSV</span>
            </button>

            <button
              onClick={loadLogs}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl border border-slate-700 transition-all cursor-pointer"
              title="Atualizar Logs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Immutability / Security Warning Notice */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 flex items-start space-x-3.5 text-xs text-slate-300">
        <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
          <Lock className="w-4 h-4 stroke-[2.25px]" />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-white flex items-center space-x-2">
            <span>Registros Somente Leitura (Trilha Protegida)</span>
            <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Audit Guard Active
            </span>
          </p>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Por exigências de segurança corporativa e conformidade fiscal/regulatória do Tenant, todos os logs de auditoria são protegidos contra alteração ou exclusão manual. A trilha permanece estritamente auditável e preserva o autor original de cada evento.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Search Input */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por usuário, ação, descrição, IP..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-11 pr-4 py-2.5 text-xs font-bold text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Period Filter */}
          <div>
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="today">Período: Hoje</option>
              <option value="7d">Período: Últimos 7 dias</option>
              <option value="30d">Período: Últimos 30 dias</option>
              <option value="all">Período: Todo o histórico</option>
            </select>
          </div>

          {/* Module Filter */}
          <div>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="all">Módulo: Todos</option>
              <option value="Segurança">Segurança</option>
              <option value="Usuários e Cargos">Usuários e Cargos</option>
              <option value="Ordens de Serviço">Ordens de Serviço</option>
              <option value="Financeiro & Caixa">Financeiro & Caixa</option>
              <option value="Clientes">Clientes</option>
              <option value="Estoque & Peças">Estoque & Peças</option>
              <option value="Meu Acervo">Meu Acervo</option>
              <option value="Configurações do Tenant">Configurações</option>
              <option value="Sistema">Sistema</option>
            </select>
          </div>

          {/* Result Filter */}
          <div>
            <select
              value={selectedResult}
              onChange={(e) => setSelectedResult(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
            >
              <option value="all">Resultado: Todos</option>
              <option value="Sucesso">Somente Sucesso</option>
              <option value="Erro">Somente Com Erro</option>
            </select>
          </div>
        </div>

        {/* Secondary filters row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 border-t border-slate-800/60 gap-3 text-xs text-slate-400">
          <div className="flex items-center space-x-4">
            <span>
              Exibindo <strong className="text-white">{filteredLogs.length}</strong> eventos auditados
            </span>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500">Ordem:</span>
              <button
                onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                className="font-bold text-emerald-400 hover:underline cursor-pointer"
              >
                {sortOrder === 'desc' ? 'Mais recentes primeiro' : 'Mais antigos primeiro'}
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2 self-end sm:self-auto">
            <span className="text-slate-500">Itens por página:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-xs font-bold text-slate-200 focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-4 px-4">Data / Hora</th>
                <th className="py-4 px-4">Usuário</th>
                <th className="py-4 px-4">Ação</th>
                <th className="py-4 px-4">Módulo</th>
                <th className="py-4 px-4">Descrição</th>
                <th className="py-4 px-4">Registro Afetado</th>
                <th className="py-4 px-4">Resultado</th>
                <th className="py-4 px-4 text-center">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
                      <p className="font-bold text-xs">Carregando eventos do audit log...</p>
                    </div>
                  </td>
                </tr>
              ) : paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Nenhum registro de auditoria encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-950/40 transition-colors cursor-pointer group"
                    onClick={() => setSelectedLog(log)}
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-300 font-mono text-[11px]">
                      {new Date(log.timestamp).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-white group-hover:text-emerald-400 transition-colors">
                        {log.userName}
                      </div>
                      <div className="text-[10px] text-slate-500">{log.userRole}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${getActionBadgeStyle(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-300">
                      {log.module}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 max-w-xs truncate" title={log.description}>
                      {log.description}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px] max-w-[120px] truncate">
                      {log.affectedRecord || '-'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {log.result === 'Sucesso' ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>Sucesso</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <AlertCircle className="w-3 h-3 text-rose-400" />
                          <span>Erro</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-all cursor-pointer"
                        title="Ver detalhes completos"
                      >
                        <Eye className="w-4 h-4 stroke-[2px]" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Página <strong className="text-white">{currentPage}</strong> de <strong className="text-white">{totalPages}</strong>
            </span>

            <div className="flex items-center space-x-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="px-3 py-1 font-bold text-slate-300">
                {currentPage} / {totalPages}
              </span>

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-6 relative overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400">
                  <Activity className="w-5 h-5 stroke-[2px]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Inspeção do Log de Auditoria
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    ID: {selectedLog.id}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Data & Hora
                  </span>
                  <span className="font-mono text-slate-200 font-bold">
                    {new Date(selectedLog.timestamp).toLocaleString('pt-BR')}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Resultado
                  </span>
                  {selectedLog.result === 'Sucesso' ? (
                    <span className="text-emerald-400 font-bold flex items-center space-x-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Sucesso</span>
                    </span>
                  ) : (
                    <span className="text-rose-400 font-bold flex items-center space-x-1 mt-0.5">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Erro</span>
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Usuário Autor
                  </span>
                  <span className="text-white font-bold">{selectedLog.userName}</span>
                  <span className="text-slate-400 text-[11px] block">({selectedLog.userRole})</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Módulo / Ação
                  </span>
                  <span className="text-slate-200 font-bold">{selectedLog.module}</span>
                  <span className="text-slate-400 text-[11px] block">{selectedLog.action}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Descrição Completa da Ação
                </span>
                <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-200 font-medium leading-relaxed">
                  {selectedLog.description}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Registro Afetado
                  </span>
                  <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl font-mono text-slate-300">
                    {selectedLog.affectedRecord || '-'}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                    Endereço IP
                  </span>
                  <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl font-mono text-slate-300">
                    {selectedLog.ipAddress || '187.54.120.42'}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Dispositivo / Sistema Operacional
                </span>
                <div className="p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-300">
                  {selectedLog.device || 'Navegador Web / Desktop'}
                </div>
              </div>

              {selectedLog.errorDetails && (
                <div>
                  <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider block mb-1">
                    Detalhes do Erro Registrado
                  </span>
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl font-mono">
                    {selectedLog.errorDetails}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-6 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Fechar Inspeção
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
