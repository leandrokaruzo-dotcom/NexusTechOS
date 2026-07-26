import { useState } from 'react';
import { Company, Client, Receipt } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName, generateReportPDF } from '../utils';
import { FileText, TrendingUp, Download, Calendar, Users, Filter, CheckCircle, Clock, Building2 } from 'lucide-react';

interface ReportsProps {
  companies: Company[];
  clients: Client[];
  receipts: Receipt[];
  activeCompanyId: string;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function Reports({
  companies,
  clients,
  receipts,
  activeCompanyId,
  onShowNotification,
}: ReportsProps) {
  const currentMonthStr = new Date().toISOString().substring(0, 7); // "YYYY-MM"
  
  // States
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(activeCompanyId || 'all');

  const activeCompany = selectedCompanyId === 'all'
    ? ({ id: 'all', name: 'Plataforma SaaS (Consolidado Global)', cnpj: '00.000.000/0001-00', document: '00.000.000/0001-00', phone: '', email: '', address: '', createdAt: new Date().toISOString() } as unknown as Company)
    : (companies.find(c => c.id === selectedCompanyId) || companies[0]);

  // Filter receipts matching selected company (or all) and month (excluding budgets)
  const activeCompanyReceipts = receipts.filter(r => {
    if (r.type === 'budget') return false;
    if (selectedCompanyId === 'all') return true;
    return r.companyId === selectedCompanyId;
  });

  const filteredReceipts = activeCompanyReceipts.filter(r => {
    // Check if receipt date starts with selected month (YYYY-MM)
    const matchesMonth = r.date.startsWith(selectedMonth);
    // Check if receipt belongs to selected client
    const matchesClient = selectedClientId === 'all' ? true : r.clientId === selectedClientId;
    return matchesMonth && matchesClient;
  });

  // Calculate Metrics for filtered set
  const totalBilled = filteredReceipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPaid = filteredReceipts.filter(r => r.status === 'paid').reduce((sum, r) => sum + r.amount, 0);
  const totalPending = filteredReceipts.filter(r => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0);
  const receiptsCount = filteredReceipts.length;

  // Process Faturamento por Cliente for visual chart
  const getBillingByClient = () => {
    const clientsMap: Record<string, { name: string; total: number }> = {};
    
    filteredReceipts.forEach(r => {
      const client = clients.find(c => c.id === r.clientId);
      const name = client ? client.name : 'Cliente Desconhecido';
      if (!clientsMap[r.clientId]) {
        clientsMap[r.clientId] = { name, total: 0 };
      }
      clientsMap[r.clientId].total += r.amount;
    });

    return Object.values(clientsMap).sort((a, b) => b.total - a.total);
  };

  const billingByClient = getBillingByClient();
  const maxClientBilling = Math.max(...billingByClient.map(c => c.total), 1);

  // Process Faturamento por Meio de Pagamento for visual chart
  const getBillingByMethod = () => {
    const methodsMap: Record<string, number> = {
      pix: 0,
      money: 0,
      credit: 0,
      debit: 0,
      transfer: 0
    };

    filteredReceipts.forEach(r => {
      if (methodsMap[r.paymentMethod] !== undefined) {
        methodsMap[r.paymentMethod] += r.amount;
      }
    });

    return Object.keys(methodsMap).map(key => ({
      key,
      name: getPaymentMethodName(key as any),
      total: methodsMap[key]
    })).sort((a, b) => b.total - a.total);
  };

  const billingByMethod = getBillingByMethod();
  const maxMethodBilling = Math.max(...billingByMethod.map(m => m.total), 1);

  // PDF Report Compilation
  const handleDownloadReportPDF = () => {
    if (!activeCompany) {
      onShowNotification('Por favor, certifique-se de possuir uma empresa ativa.', 'error');
      return;
    }

    if (filteredReceipts.length === 0) {
      onShowNotification('Não existem dados de faturamento para os filtros aplicados neste mês.', 'error');
      return;
    }

    const client = selectedClientId === 'all' ? null : clients.find(c => c.id === selectedClientId) || null;
    
    // Supplement receipts with client names for report representation
    const receiptsWithNames = filteredReceipts.map(r => {
      const c = clients.find(item => item.id === r.clientId);
      return {
        ...r,
        clientName: c ? c.name : 'Cliente desconhecido'
      };
    });

    const doc = generateReportPDF(activeCompany, client, selectedMonth, receiptsWithNames);
    const clientSuffix = client ? `_${client.name.replace(/\s+/g, '_').toLowerCase()}` : '_consolidado';
    doc.save(`relatorio_${selectedMonth}${clientSuffix}.pdf`);
    onShowNotification('Relatório Mensal em PDF compilado e baixado com sucesso!', 'success');
  };

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Upper header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-800 tracking-tight">Faturamento &amp; Relatórios</h2>
          <p className="text-xs text-gray-500 mt-0.5">Monitore receitas, filtre por cliente e emita relatórios mensais consolidados de vendas</p>
        </div>
        <button
          onClick={handleDownloadReportPDF}
          disabled={filteredReceipts.length === 0}
          className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-3.5 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
        >
          <Download className="w-3.5 h-3.5 text-white stroke-[2.5px]" />
          <span>Exportar Demonstrativo (PDF)</span>
        </button>
      </div>

      {/* Filter panel */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Month Selector */}
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center space-x-1.5">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <span>Mês de Referência (Competência)</span>
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-medium"
          />
        </div>

        {/* Tenant / Empresa Selector Filter */}
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center space-x-1.5">
            <Building2 className="w-3.5 h-3.5 text-gray-400" />
            <span>Empresa / Tenant</span>
          </label>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-medium"
          >
            <option value="all">Todas as Empresas (Consolidado Global)</option>
            {companies.map(comp => (
              <option key={comp.id} value={comp.id}>
                {comp.name}
              </option>
            ))}
          </select>
        </div>

        {/* Client Selector Filter */}
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 flex items-center space-x-1.5">
            <Users className="w-3.5 h-3.5 text-gray-400" />
            <span>Filtrar por Cliente</span>
          </label>
          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
          >
            <option value="all">Todos os Clientes (Consolidado)</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Metrics Summary boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Billed */}
        <div className="bg-slate-50/50 p-4 rounded-xl border border-gray-200 shadow-inner space-y-0.5">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Faturado</span>
          <h3 className="text-lg font-bold text-gray-800 font-mono">{formatCurrency(totalBilled)}</h3>
          <span className="text-[10px] text-gray-400 font-mono">{receiptsCount} recibos emitidos</span>
        </div>

        {/* Total Paid */}
        <div className="bg-blue-50/30 p-4 rounded-xl border border-blue-100/80 shadow-sm space-y-0.5">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Total Recebido (Pago)</span>
          <h3 className="text-lg font-bold text-blue-700 font-mono">{formatCurrency(totalPaid)}</h3>
          <span className="text-[10px] text-blue-500 font-mono">
            {receiptsCount > 0 ? Math.round((totalPaid / (totalBilled || 1)) * 100) : 0}% de conversão
          </span>
        </div>

        {/* Total Pending */}
        <div className="bg-amber-50/30 p-4 rounded-xl border border-amber-100/80 shadow-sm space-y-0.5">
          <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Saldo devedor (Pendente)</span>
          <h3 className="text-lg font-bold text-amber-700 font-mono">{formatCurrency(totalPending)}</h3>
          <span className="text-[10px] text-amber-500 font-mono">Controle de cobrança ativa</span>
        </div>
      </div>

      {/* Visual Analytics Graphs block */}
      {filteredReceipts.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          
          {/* Revenue by Client ranking - Horizontal SVG bars */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
            <div>
              <h4 className="text-xs font-bold text-gray-800">Detalhamento de Faturamento por Cliente</h4>
              <p className="text-[10px] text-gray-400">Distribuição financeira das vendas do mês corrente</p>
            </div>

            <div className="space-y-3 pt-1">
              {billingByClient.map((item, index) => {
                const widthPct = (item.total / maxClientBilling) * 100;
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700 truncate max-w-[70%]">{item.name}</span>
                      <span className="font-bold text-gray-800 font-mono">{formatCurrency(item.total)}</span>
                    </div>
                    {/* Visual Bar row */}
                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${widthPct}%` }}
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Revenue by Payment Method - horizontal bars */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
            <div>
              <h4 className="text-xs font-bold text-gray-800">Arrecadação por Meio de Pagamento</h4>
              <p className="text-[10px] text-gray-400">Análise de preferências de transação dos clientes</p>
            </div>

            <div className="space-y-3 pt-1">
              {billingByMethod.map((item, index) => {
                const widthPct = (item.total / maxMethodBilling) * 100;
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700">{item.name}</span>
                      <span className="font-bold text-gray-800 font-mono">
                        {formatCurrency(item.total)}
                      </span>
                    </div>
                    {/* Visual Bar row */}
                    <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${widthPct}%` }}
                        className="bg-gray-700 h-full rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* Receipts list table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3.5 border-b border-gray-100">
          <h4 className="text-xs font-bold text-gray-800">Demonstrativo Detalhado de Lançamentos</h4>
          <p className="text-[10px] text-gray-400">Todos os lançamentos faturados correspondentes aos filtros ativos</p>
        </div>

        {filteredReceipts.length === 0 ? (
          <div className="p-10 text-center animate-fade-in">
            <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-xs font-semibold">Nenhum faturamento registrado para esta competência.</p>
          </div>
        ) : (
          <div>
            {/* Desktop grid layout */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 text-gray-500 text-[10px] font-bold uppercase tracking-wider border-b border-gray-100">
                    <th className="py-2.5 px-4">Nº Recibo</th>
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4">Meio Pagto</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                  {filteredReceipts.map((rec) => {
                    const client = clients.find(c => c.id === rec.clientId);
                    return (
                      <tr key={rec.id} className="hover:bg-gray-50/20">
                        <td className="py-2.5 px-4 font-bold font-mono text-gray-800">
                          {rec.receiptNumber}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[10px] text-gray-500">
                          {formatDateBR(rec.date)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-gray-800">
                          {client ? client.name : 'Desconhecido'}
                        </td>
                        <td className="py-2.5 px-4 text-[10px] text-gray-600">
                          {getPaymentMethodName(rec.paymentMethod)}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.status === 'paid' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${rec.status === 'paid' ? 'bg-blue-500' : 'bg-amber-500'}`} />
                            <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold font-mono text-gray-800">
                          {formatCurrency(rec.amount)}
                        </td>
                      </tr>
                    );
                  })}
                  {/* Totals row */}
                  <tr className="bg-gray-50/50 font-bold border-t border-gray-200">
                    <td colSpan={5} className="py-2.5 px-4 text-gray-600 text-xs uppercase tracking-wider">
                      Total Consolidado da Competência:
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-gray-800">
                      {formatCurrency(totalBilled)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mobile block card layout */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredReceipts.map((rec) => {
                const client = clients.find(c => c.id === rec.clientId);
                return (
                  <div key={rec.id} className="p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[10px] text-gray-400">
                      <span className="font-bold text-gray-700 font-mono">{rec.receiptNumber}</span>
                      <span>{formatDateBR(rec.date)}</span>
                    </div>

                    <div className="font-bold text-gray-800">{client ? client.name : 'Desconhecido'}</div>
                    <div className="text-[10px] text-gray-500 truncate">Ref: {rec.description}</div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        rec.status === 'paid' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
                      }`}>
                        <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                      </span>

                      <span className="font-bold font-mono text-gray-800">
                        {formatCurrency(rec.amount)}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div className="p-3 bg-gray-50/50 font-bold text-xs flex items-center justify-between">
                <span className="uppercase text-gray-500 text-[10px]">Total do Mês:</span>
                <span className="font-mono text-gray-800 text-xs">{formatCurrency(totalBilled)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
