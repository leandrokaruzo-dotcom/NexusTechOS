import { 
  FileText, Users, DollarSign, Clock, ArrowRight, Plus, 
  Send, Download, CheckCircle, AlertCircle, Settings2, Trash2, Check, Calendar,
  Shield, Wrench
} from 'lucide-react';
import { Company, Client, Receipt } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName, generateReceiptPDF, sendMessageAPI, parseTemplate, normalizePhoneForWhatsApp, getParsedMessage } from '../utils';
import { useState } from 'react';
import MobileHomeGrid from './MobileHomeGrid';

interface DashboardProps {
  companies: Company[];
  clients: Client[];
  receipts: Receipt[];
  activeCompanyId: string;
  onNavigate: (view: string) => void;
  onEditReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
  onUpdateReceiptStatus: (id: string, status: 'paid' | 'pending') => void;
  apiConfig: any;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  userRole?: 'admin' | 'employee';
}

export default function Dashboard({
  companies,
  clients,
  receipts,
  activeCompanyId,
  onNavigate,
  onEditReceipt,
  onDeleteReceipt,
  onUpdateReceiptStatus,
  apiConfig,
  onShowNotification,
  userRole,
}: DashboardProps) {
  // Filter receipts by currently active company
  const companyReceipts = receipts.filter(r => r.companyId === activeCompanyId);
  const activeCompany = companies.find(c => c.id === activeCompanyId);

  // Calculate Metrics
  const totalPaid = companyReceipts
    .filter(r => r.type !== 'budget' && r.status === 'paid')
    .reduce((sum, r) => sum + r.amount, 0);

  const totalPending = companyReceipts
    .filter(r => r.type !== 'budget' && r.status === 'pending')
    .reduce((sum, r) => sum + r.amount, 0);

  const totalReceiptsCount = companyReceipts.filter(r => r.type !== 'budget').length;
  const activeClientsCount = clients.length;

  const budgetReceipts = companyReceipts.filter(r => r.type === 'budget');
  const pendingBudgetsCount = budgetReceipts.filter(r => r.budgetStatus !== 'approved' && r.budgetStatus !== 'rejected').length;
  const totalBudgetsValue = budgetReceipts.reduce((sum, r) => sum + r.amount, 0);

  // Recent 5 receipts or budgets
  const recentReceipts = [...companyReceipts]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  // Custom sending indicator state
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [whatsappCopyState, setWhatsappCopyState] = useState<{
    parsedMsg: string;
    companyName: string;
    phones: { number: string; clean: string; sent: boolean }[];
  } | null>(null);

  // PDF Download Trigger
  const handleDownloadPDF = (receipt: Receipt) => {
    const company = companies.find(c => c.id === receipt.companyId);
    if (!company) {
      onShowNotification('Erro ao gerar PDF: Empresa não encontrada', 'error');
      return;
    }
    const client = clients.find(c => c.id === receipt.clientId) || {
      id: 'avulso',
      name: receipt.clientName || 'Consumidor Final',
      phone: receipt.clientPhone || '',
      address: receipt.clientAddress || '',
      document: '',
      email: '',
      createdAt: new Date().toISOString()
    };
    const doc = generateReceiptPDF(receipt, company, client);
    doc.save(`${receipt.type === 'budget' ? 'ordem_servico' : 'recibo'}_${receipt.receiptNumber.replace('#', '')}.pdf`);
    onShowNotification(`${receipt.type === 'budget' ? 'Ordem de Serviço' : 'Recibo'} ${receipt.receiptNumber} baixado com sucesso!`, 'success');
  };

  // WhatsApp Send Trigger
  const handleSendAPI = async (receipt: Receipt) => {
    const company = companies.find(c => c.id === receipt.companyId);
    if (!company) {
      onShowNotification('Erro ao enviar: Empresa não encontrada', 'error');
      return;
    }
    const client = clients.find(c => c.id === receipt.clientId) || {
      id: 'avulso',
      name: receipt.clientName || 'Consumidor Final',
      phone: receipt.clientPhone || '',
      address: receipt.clientAddress || '',
      document: '',
      email: '',
      createdAt: new Date().toISOString()
    };

    if (!client.phone || client.phone.trim() === '') {
      onShowNotification('Este cliente não possui um WhatsApp/Celular cadastrado. Edite o cadastro do cliente para inserir o telefone.', 'error');
      return;
    }

    setSendingId(receipt.id);
    try {
      const res = await sendMessageAPI(apiConfig, client, company, receipt);
      if (res.success) {
        if (apiConfig.provider === 'whatsapp_web') {
          // Generate and auto-download the PDF
          const doc = generateReceiptPDF(receipt, company, client);
          doc.save(`${receipt.type === 'budget' ? 'ordem_servico' : 'recibo'}_${receipt.receiptNumber.replace('#', '')}.pdf`);
          
          onShowNotification('PDF baixado automaticamente! WhatsApp aberto na nova aba para você anexar o PDF.', 'success');

          // Open Whatsapp Web in new tab safely using the parsed template
          const cleanPhone = normalizePhoneForWhatsApp(client.phone);
          const parsedMsg = getParsedMessage(apiConfig, client, company, receipt);
          const encodedText = encodeURIComponent(parsedMsg);
          window.open(`https://wa.me/${cleanPhone}?text=${encodedText}`, '_blank');

          // If automatic company copies are configured and we are using whatsapp_web, show the manual action panel to avoid popup blockers
          if (company.sendCopyActive && company.copyPhones) {
            const parsedPhones = company.copyPhones.split(',')
              .map(p => p.trim())
              .filter(p => p.length > 0)
              .map(p => ({
                number: p,
                clean: normalizePhoneForWhatsApp(p),
                sent: false
              }));
            
            if (parsedPhones.length > 0) {
              setWhatsappCopyState({
                parsedMsg,
                companyName: company.name,
                phones: parsedPhones
              });
            }
          }
        }
      } else {
        onShowNotification(res.message, 'error');
      }
    } catch (err) {
      onShowNotification('Falha de conexão ao enviar mensagem.', 'error');
    } finally {
      setSendingId(null);
    }
  };

  // Chart Data Processing (last 6 months faturamento)
  const getChartData = () => {
    const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const currentMonthIndex = new Date().getMonth();
    
    // Get last 6 months indices
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      let idx = currentMonthIndex - i;
      if (idx < 0) idx += 12;
      last6Months.push({ index: idx, name: months[idx], year: new Date().getFullYear() - (currentMonthIndex - i < 0 ? 1 : 0) });
    }

    return last6Months.map(m => {
      // Find receipts matching this month and year
      const matchingReceipts = companyReceipts.filter(r => {
        const rDate = new Date(r.date + 'T12:00:00');
        return rDate.getMonth() === m.index && rDate.getFullYear() === m.year && r.status === 'paid' && r.type !== 'budget';
      });
      const sum = matchingReceipts.reduce((tot, r) => tot + r.amount, 0);
      return { label: m.name, value: sum };
    });
  };

  const chartData = getChartData();
  const maxChartValue = Math.max(...chartData.map(d => d.value), 1000);

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Mobile 3x4 Grid Layout (Visible on Smartphones & Tablets) */}
      <MobileHomeGrid
        onNavigate={onNavigate}
        currentView="dashboard"
        userRole={userRole}
        activeCompany={activeCompany}
        clientsCount={activeClientsCount}
        pendingBudgetsCount={pendingBudgetsCount}
        totalPaidAmount={totalPaid}
        receiptsCount={totalReceiptsCount}
      />

      {/* Desktop Dashboard View (Hidden on mobile) */}
      <div className="hidden md:block space-y-5">
      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-800 tracking-tight">
            Olá, {activeCompany ? activeCompany.name.split(' ')[0] : 'Bem-vindo'}!
          </h2>
          <p className="text-gray-500 text-xs mt-0.5">
            Aqui está o resumo financeiro da empresa <strong className="text-gray-700">{activeCompany?.name || 'Não selecionada'}</strong>.
          </p>
        </div>
        
        {/* Rapid Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('receipts')}
            className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-medium px-3.5 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-white stroke-[2.5px]" />
            <span>Emitir Recibo</span>
          </button>
          <button
            onClick={() => onNavigate('clients')}
            className="flex items-center space-x-1.5 bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-700 font-medium px-3.5 py-2 rounded-lg text-xs transition-all cursor-pointer border border-gray-200/50"
          >
            <Users className="w-3.5 h-3.5 text-gray-500" />
            <span>Cadastrar Cliente</span>
          </button>
          <button
            onClick={() => onNavigate('technical_visits')}
            className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-medium px-3.5 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-white" />
            <span>Agendar Visita</span>
          </button>
          <button
            onClick={() => onNavigate('cash_flow')}
            className="flex items-center space-x-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-95 text-white font-extrabold px-3.5 py-2 rounded-lg text-xs transition-all shadow-md cursor-pointer border border-amber-400/25 shadow-amber-100 ring-2 ring-amber-500/20"
          >
            <DollarSign className="w-3.5 h-3.5 text-white stroke-[2.5px] animate-pulse" />
            <span>Fluxo de Caixa</span>
          </button>
        </div>
      </div>

      {/* Quick Access Banners Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Banner 1: Technical Visits and Warranty Return */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl p-4.5 border border-slate-800 shadow-md relative overflow-hidden flex flex-col justify-between">
          {/* Abstract decorative background elements */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 h-full">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-indigo-500/20 rounded-xl border border-indigo-400/20 text-indigo-300 shrink-0 shadow-inner">
                <Calendar className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-extrabold uppercase tracking-widest bg-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded border border-indigo-400/20">
                    Agenda
                  </span>
                  <span className="text-[9px] font-extrabold uppercase tracking-widest bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-400/20 flex items-center gap-0.5">
                    <Shield className="w-2.5 h-2.5" />
                    Garantia Integrada
                  </span>
                </div>
                <h3 className="font-extrabold text-sm text-slate-100 tracking-tight">
                  Agenda de Visitas & Retornos
                </h3>
                <p className="text-slate-300 text-xs leading-relaxed max-w-xl">
                  Agende visitas a domicílio, ordens de serviço e associe retornos de garantia de forma vinculada a OS passadas.
                </p>
              </div>
            </div>
            
            <div className="flex flex-col xs:flex-row gap-2 shrink-0 self-start sm:self-auto w-full sm:w-auto mt-2 sm:mt-0">
              <button
                onClick={() => onNavigate('technical_visits')}
                className="flex items-center justify-center space-x-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md cursor-pointer text-center"
              >
                <span>Acessar Visitas</span>
                <ArrowRight className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* Banner 2: Cash Flow and Financial Management (Glow and highlight style) */}
        <div className="bg-gradient-to-r from-emerald-950 via-teal-950 to-emerald-950 text-white rounded-xl p-4.5 border border-emerald-800 shadow-md relative overflow-hidden flex flex-col justify-between hover:shadow-lg transition-all duration-300">
          {/* Glowing gradient backdrops */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-teal-500/10 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 h-full">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-emerald-500/20 rounded-xl border border-emerald-400/20 text-emerald-300 shrink-0 shadow-inner">
                <DollarSign className="w-6 h-6 text-emerald-400 animate-pulse" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-extrabold uppercase tracking-widest bg-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded border border-emerald-400/20">
                    Destaque
                  </span>
                  <span className="text-[9px] font-extrabold uppercase tracking-widest bg-amber-500/25 text-amber-300 px-2 py-0.5 rounded border border-amber-400/20 flex items-center gap-0.5 font-bold">
                    ★ Controle Financeiro
                  </span>
                </div>
                <h3 className="font-extrabold text-sm text-slate-100 tracking-tight">
                  Fluxo de Caixa & Gestão Financeira
                </h3>
                <p className="text-emerald-100/90 text-xs leading-relaxed max-w-xl">
                  Acompanhe entradas, registre despesas, verifique saldos acumulados e tome decisões com base em demonstrativos de faturamento.
                </p>
              </div>
            </div>
            
            <div className="flex flex-col xs:flex-row gap-2 shrink-0 self-start sm:self-auto w-full sm:w-auto mt-2 sm:mt-0">
              <button
                onClick={() => onNavigate('cash_flow')}
                className="flex items-center justify-center space-x-1.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md cursor-pointer text-center border border-emerald-400/30 ring-2 ring-emerald-500/20"
              >
                <span>Fluxo de Caixa</span>
                <ArrowRight className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI: Total Faturado */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Faturado (Pago)
            </span>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight font-mono">
              {formatCurrency(totalPaid)}
            </h3>
            <span className="inline-flex items-center text-[10px] text-green-700 bg-green-100 border border-green-200 px-2 py-0.5 rounded font-medium mt-1">
              ↑ Quitado
            </span>
          </div>
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        {/* KPI: Pendente */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Cobranças Pendentes
            </span>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight font-mono">
              {formatCurrency(totalPending)}
            </h3>
            <span className="inline-flex items-center text-[10px] text-yellow-700 bg-yellow-100 border border-yellow-200 px-2 py-0.5 rounded font-medium mt-1">
              A receber
            </span>
          </div>
          <div className="p-2.5 bg-yellow-50 text-yellow-600 rounded">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* KPI: Emitidos */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Recibos Emitidos
            </span>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight font-mono">
              {totalReceiptsCount}
            </h3>
            <span className="inline-flex items-center text-[10px] text-gray-600 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded font-medium mt-1">
              Competência ativa
            </span>
          </div>
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        {/* KPI: Clientes */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex items-start justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Clientes Ativos
            </span>
            <h3 className="text-xl font-bold text-gray-900 tracking-tight font-mono">
              {activeClientsCount}
            </h3>
            <span className="inline-flex items-center text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded font-medium mt-1">
              Base integrada
            </span>
          </div>
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Analytics & Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        
        {/* Revenue SVG Chart (Left Column - 2/3 wide on desktop) */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-sm font-bold text-gray-800">Evolução do Faturamento (Pago)</h4>
              <p className="text-[11px] text-gray-400">Receita consolidada nos últimos 6 meses</p>
            </div>
            <button 
              onClick={() => onNavigate('reports')} 
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center space-x-1"
            >
              <span>Ver relatórios</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Handcrafted Responsive Bar Chart SVG */}
          <div className="w-full h-40 bg-gray-50/70 p-3 rounded-lg flex items-end justify-between border border-gray-200/60 mt-1">
            {chartData.map((d, index) => {
              const pct = (d.value / maxChartValue) * 100;
              const barHeight = Math.max(pct, 5); // minimum bar height to keep labels neat
              return (
                <div key={index} className="flex flex-col items-center flex-1 group">
                  <div className="relative w-full flex justify-center mb-1.5">
                    {/* Tooltip on hover */}
                    <span className="absolute bottom-full mb-1 opacity-0 group-hover:opacity-100 bg-gray-950 text-white text-[9px] font-mono px-2 py-1 rounded shadow-lg transition-opacity duration-150 z-10 pointer-events-none whitespace-nowrap">
                      {formatCurrency(d.value)}
                    </span>
                    {/* Bar graphic */}
                    <div 
                      style={{ height: `${barHeight * 0.75}px` }}
                      className="w-8 sm:w-12 bg-blue-500 hover:bg-blue-600 rounded transition-all duration-300 shadow-sm"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500 font-mono">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Distribution (Right Column - 1/3 wide) */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-bold text-gray-800">Taxa de Conversão</h4>
            <p className="text-[11px] text-gray-400">Proporção de recebidos vs pendentes</p>
          </div>

          <div className="flex flex-col items-center justify-center my-3 py-1">
            {/* Custom SVG Ring Chart */}
            {totalPaid + totalPending === 0 ? (
              <div className="h-24 flex items-center justify-center text-gray-400 text-xs italic">
                Nenhum recibo emitido.
              </div>
            ) : (
              <div className="relative flex items-center justify-center">
                <svg className="w-24 h-24 transform -rotate-90">
                  {/* Background Circle */}
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    className="stroke-gray-100"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  {/* Progress Circle for PAID status */}
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    className="stroke-blue-500"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 38}
                    strokeDashoffset={2 * Math.PI * 38 * (1 - totalPaid / (totalPaid + totalPending))}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-base font-bold text-gray-800 font-mono">
                    {Math.round((totalPaid / (totalPaid + totalPending)) * 100)}%
                  </span>
                  <span className="text-[9px] uppercase font-bold tracking-wider text-blue-700 bg-blue-50 border border-blue-100 px-1 py-0.2 rounded mt-0.5">
                    Quitado
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-center pt-2 border-t border-gray-100">
            <div>
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">
                Total Pago
              </span>
              <span className="text-xs font-bold text-blue-600 font-mono">
                {formatCurrency(totalPaid)}
              </span>
            </div>
            <div>
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">
                A Receber
              </span>
              <span className="text-xs font-bold text-yellow-600 font-mono">
                {formatCurrency(totalPending)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Receipts Table / Card View for Mobile */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-gray-700">Atividades Recentes</h4>
            <p className="text-[11px] text-gray-400">Últimos 5 recibos cadastrados no sistema</p>
          </div>
          <button
            onClick={() => onNavigate('receipts')}
            className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center space-x-1"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentReceipts.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-xs">Nenhum recibo emitido ainda para esta empresa.</p>
            <p className="text-[10px] text-gray-400 mt-1">Clique em "Emitir Recibo" acima para começar.</p>
          </div>
        ) : (
          <div>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-[10px] text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
                    <th className="py-3 px-5">Nº</th>
                    <th className="py-3 px-5">Cliente</th>
                    <th className="py-3 px-5">Emissão</th>
                    <th className="py-3 px-5">Pagamento</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Valor</th>
                    <th className="py-3 px-5 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                  {recentReceipts.map((rec) => {
                    const client = clients.find(c => c.id === rec.clientId);
                    const isBudget = rec.type === 'budget';
                    return (
                      <tr key={rec.id} className="hover:bg-gray-50/55 transition-colors">
                        <td className={`py-3 px-5 font-bold font-mono ${isBudget ? 'text-amber-600' : 'text-blue-600'}`}>
                          {rec.receiptNumber}
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center space-x-1.5">
                            <span className="font-semibold text-gray-800">{client ? client.name : (rec.clientName || 'Desconhecido')}</span>
                            {isBudget && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 border border-amber-200 text-amber-700">
                                Ordem de Serviço
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {isBudget ? `Equipamento: ${rec.equipment || 'Não informado'}` : (client ? client.document : '')}
                          </div>
                        </td>
                        <td className="py-3 px-5 font-mono text-gray-500">
                          {formatDateBR(rec.date)}
                        </td>
                        <td className="py-3 px-5 font-medium text-gray-600">
                          {isBudget ? 'Serviço Técnico' : getPaymentMethodName(rec.paymentMethod)}
                        </td>
                        <td className="py-3 px-5">
                          {isBudget ? (
                            <button
                              onClick={() => onUpdateReceiptStatus(rec.id, 'pending')} // cycles internally in App.tsx
                              title="Clique para alternar o status da ordem de serviço"
                              className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer select-none transition-colors ${
                                rec.budgetStatus === 'approved'
                                  ? 'bg-green-100 text-green-700 border-green-200 hover:bg-green-200'
                                  : rec.budgetStatus === 'rejected'
                                    ? 'bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200'
                                    : 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200'
                              }`}
                            >
                              <span>
                                {rec.budgetStatus === 'approved' ? 'Aprovado' : rec.budgetStatus === 'rejected' ? 'Reprovado' : 'Aguardando'}
                              </span>
                            </button>
                          ) : (
                            <button
                              onClick={() => onUpdateReceiptStatus(rec.id, rec.status === 'paid' ? 'pending' : 'paid')}
                              title="Clique para alternar o status"
                              className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer select-none transition-colors ${
                                rec.status === 'paid' 
                                  ? 'bg-green-100 text-green-700 border-green-200 hover:bg-green-200' 
                                  : 'bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-200'
                              }`}
                            >
                              <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right font-bold font-mono text-gray-800">
                          {formatCurrency(rec.amount)}
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center justify-center space-x-1">
                            {/* Download Action */}
                            <button
                              onClick={() => handleDownloadPDF(rec)}
                              className="p-1 hover:bg-gray-100 text-gray-400 hover:text-blue-600 rounded transition-colors cursor-pointer"
                              title={isBudget ? "Baixar OS em PDF" : "Baixar PDF"}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {/* WhatsApp Send Action */}
                            <button
                              onClick={() => handleSendAPI(rec)}
                              disabled={sendingId === rec.id}
                              className="p-1 hover:bg-gray-100 text-gray-400 hover:text-blue-600 rounded transition-colors cursor-pointer disabled:opacity-50"
                              title="Enviar por WhatsApp"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                            {/* Edit Action */}
                            <button
                              onClick={() => onEditReceipt(rec)}
                              className="p-1 hover:bg-gray-100 text-gray-400 hover:text-blue-600 rounded transition-colors cursor-pointer"
                              title={isBudget ? "Editar Ordem de Serviço" : "Editar Recibo"}
                            >
                              <Settings2 className="w-3.5 h-3.5" />
                            </button>
                            {/* Delete Action */}
                            <button
                              onClick={() => onDeleteReceipt(rec.id)}
                              className="p-1 hover:bg-gray-100 text-gray-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                              title={isBudget ? "Excluir Ordem de Serviço" : "Excluir Recibo"}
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

            {/* Mobile Stacked Card View */}
            <div className="md:hidden divide-y divide-gray-100">
              {recentReceipts.map((rec) => {
                const client = clients.find(c => c.id === rec.clientId);
                const isBudget = rec.type === 'budget';
                return (
                  <div key={rec.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <span className={`font-bold font-mono text-xs ${isBudget ? 'text-amber-600' : 'text-blue-600'}`}>
                          {rec.receiptNumber}
                        </span>
                        {isBudget && (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[8px] font-bold bg-amber-50 border border-amber-200 text-amber-700">
                            Ordem de Serviço
                          </span>
                        )}
                      </div>
                      <span className="text-gray-400 text-[10px] font-mono">
                        {formatDateBR(rec.date)}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-gray-800">
                        {client ? client.name : (rec.clientName || 'Cliente desconhecido')}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">
                        {isBudget ? `Aparelho: ${rec.equipment || 'Não informado'}` : `Ref: ${rec.description}`}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="text-xs font-bold font-mono text-gray-800">
                        {formatCurrency(rec.amount)}
                      </div>
                      <div className="flex items-center space-x-2">
                        {isBudget ? (
                          <button
                            onClick={() => onUpdateReceiptStatus(rec.id, 'pending')}
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[9px] font-bold ${
                              rec.budgetStatus === 'approved'
                                ? 'bg-green-100 text-green-700 border-green-200'
                                : rec.budgetStatus === 'rejected'
                                  ? 'bg-rose-100 text-rose-700 border-rose-200'
                                  : 'bg-amber-100 text-amber-700 border-amber-200'
                            }`}
                          >
                            <span>{rec.budgetStatus === 'approved' ? 'Aprovado' : rec.budgetStatus === 'rejected' ? 'Reprovado' : 'Aguardando'}</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => onUpdateReceiptStatus(rec.id, rec.status === 'paid' ? 'pending' : 'paid')}
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[9px] font-bold ${
                              rec.status === 'paid' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-yellow-100 text-yellow-700 border-yellow-200'
                            }`}
                          >
                            <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Action panel for mobile */}
                    <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                      <button
                        onClick={() => handleDownloadPDF(rec)}
                        className="flex items-center space-x-1 text-[10px] text-gray-600 bg-gray-50 border border-gray-200 px-2 py-1 rounded active:bg-gray-100 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        onClick={() => handleSendAPI(rec)}
                        className="flex items-center space-x-1 text-[10px] text-blue-600 bg-blue-50 border border-blue-100 px-2 py-1 rounded active:bg-blue-100 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Enviar</span>
                      </button>
                      <button
                        onClick={() => onEditReceipt(rec)}
                        className="p-1 text-gray-500 hover:text-blue-600 rounded cursor-pointer"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteReceipt(rec.id)}
                        className="p-1 text-gray-400 hover:text-red-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* WhatsApp Web manual sending helper for Company Copies (bypasses browser popup blockers) */}
      {whatsappCopyState && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-indigo-100 shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center space-x-3 text-indigo-600">
              <Send className="w-5 h-5 shrink-0" />
              <h3 className="text-xs font-bold text-gray-950 uppercase tracking-wide">Enviar Cópia para Empresa</h3>
            </div>
            
            <p className="text-[11px] text-gray-500 leading-relaxed">
              O WhatsApp do cliente foi aberto em uma nova aba. Para evitar bloqueio de popups do seu navegador, clique em cada botão abaixo para enviar a cópia do comprovante para os números da empresa <strong>{whatsappCopyState.companyName}</strong>:
            </p>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {whatsappCopyState.phones.map((phone, idx) => {
                const copyMsg = `[CÓPIA PARA EMPRESA] ${whatsappCopyState.parsedMsg}`;
                const encodedCopy = encodeURIComponent(copyMsg);
                const waUrl = `https://wa.me/${phone.clean}?text=${encodedCopy}`;
                
                return (
                  <div key={idx} className="flex items-center justify-between p-2.5 bg-indigo-50/40 rounded-xl border border-indigo-50">
                    <span className="text-xs font-mono font-bold text-indigo-950">{phone.number}</span>
                    <button
                      type="button"
                      onClick={() => {
                        window.open(waUrl, '_blank');
                        // mark as sent
                        setWhatsappCopyState(prev => {
                          if (!prev) return null;
                          const updated = [...prev.phones];
                          updated[idx] = { ...updated[idx], sent: true };
                          return { ...prev, phones: updated };
                        });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-xs cursor-pointer flex items-center space-x-1 ${
                        phone.sent 
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-200' 
                          : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95'
                      }`}
                    >
                      {phone.sent ? (
                        <>
                          <Check className="w-3.5 h-3.5 mr-0.5" />
                          <span>Abrir Novamente</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5 mr-0.5" />
                          <span>Abrir WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setWhatsappCopyState(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Concluído
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
