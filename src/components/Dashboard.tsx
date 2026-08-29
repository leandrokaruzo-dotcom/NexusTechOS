import { 
  FileText, Users, DollarSign, Clock, ArrowRight, Plus, 
  Send, Download, CheckCircle, AlertCircle, Settings2, Trash2, Check, Calendar,
  Shield, Wrench, ClipboardList, BookOpen, Sparkles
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
      <div className="hidden md:block space-y-6">
        {/* Dynamic Header & Primary Quick Action Bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-black uppercase tracking-widest bg-sky-100 text-sky-800 px-2 py-0.5 rounded-md border border-sky-200">
                CENTRAL DE TRABALHO
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                Enterprise Minimalist OS
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight mt-1">
              Olá, {activeCompany ? activeCompany.name.split(' ')[0] : 'Bem-vindo'}!
            </h2>
            <p className="text-slate-500 text-xs mt-0.5">
              Gestão operacional da empresa <strong className="text-slate-800">{activeCompany?.name || 'Não selecionada'}</strong>
            </p>
          </div>
          
          {/* Primary Action Buttons */}
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate('budgets')}
              className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white stroke-[2.5px]" />
              <span>Nova Ordem de Serviço</span>
            </button>
            <button
              onClick={() => onNavigate('clients')}
              className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer border border-slate-200"
            >
              <Users className="w-4 h-4 text-slate-500" />
              <span>Cadastrar Cliente</span>
            </button>
            <button
              onClick={() => onNavigate('technical_visits')}
              className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 font-bold px-3.5 py-2.5 rounded-xl text-xs transition-all cursor-pointer border border-slate-200"
            >
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>Agendar Visita</span>
            </button>
            <button
              onClick={() => onNavigate('cash_flow')}
              className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs transition-all shadow-sm cursor-pointer"
            >
              <DollarSign className="w-4 h-4 text-white stroke-[2.5px]" />
              <span>Fluxo de Caixa</span>
            </button>
          </div>
        </div>

        {/* Central de Trabalho - Priority Workstation Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          
          {/* Workstation 1: Ordens de Serviço */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-sky-300 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-sky-50 text-sky-600 rounded-xl border border-sky-100">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${pendingBudgetsCount > 0 ? 'bg-amber-100 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-600'}`}>
                  {pendingBudgetsCount} Pendente(s)
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-600 transition-colors">
                Ordens de Serviço
              </h3>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Abertura rápida de OS, inclusão de laudos, orçamentos e fotos técnicas.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Fluxo Operacional OS</span>
              <button
                onClick={() => onNavigate('budgets')}
                className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center space-x-1 cursor-pointer"
              >
                <span>Acessar OS</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Workstation 2: Biblioteca Técnica (Sua Principal Ferramenta) */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white p-5 rounded-2xl border border-slate-800 shadow-md flex flex-col justify-between relative overflow-hidden group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 tracking-wider">
                  FERRAMENTA PRINCIPAL
                </span>
              </div>
              <h3 className="text-sm font-extrabold text-white group-hover:text-emerald-300 transition-colors">
                Biblioteca Técnica
              </h3>
              <p className="text-slate-300 text-xs mt-1 leading-relaxed">
                Consulta instantânea de manuais, esquemas elétricos e códigos de erro por fabricante.
              </p>

              {/* Quick Search trigger input */}
              <div className="mt-3 relative">
                <input
                  type="text"
                  placeholder="Pesquisar Modelo, Código de Erro ou Fabricante..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onNavigate('technical_library');
                    }
                  }}
                  className="w-full bg-slate-800/80 border border-slate-700 text-xs text-white placeholder-slate-400 rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-400 transition-all"
                />
              </div>
            </div>

            <div className="pt-3 mt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Acervo Técnico Isolado</span>
              <button
                onClick={() => onNavigate('technical_library')}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 cursor-pointer"
              >
                <span>Abrir Biblioteca</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Workstation 3: IA Especialista (Gemini) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-sky-300 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
                  <Sparkles className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                  IA Gemini
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                IA Especialista Técnico
              </h3>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Diagnóstico inteligente de defeitos, testes de bancada e consulta de manuais via IA.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Diagnóstico Inteligente</span>
              <button
                onClick={() => onNavigate('appliance_expert')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1 cursor-pointer"
              >
                <span>Consultar IA</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Workstation 4: Agenda de Visitas */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-sky-300 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                  <Calendar className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Agenda
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                Agenda & Visitas Técnicas
              </h3>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Agendamento de chamados a domicílio, retornos e atendimento em campo.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Chamados Agendados</span>
              <button
                onClick={() => onNavigate('technical_visits')}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1 cursor-pointer"
              >
                <span>Ver Agenda</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Workstation 5: Clientes */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-sky-300 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl border border-slate-200">
                  <Users className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                  {activeClientsCount} Clientes
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-600 transition-colors">
                Base de Clientes
              </h3>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Cadastro de novos clientes, localização e histórico de serviços realizados.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Histórico de Atendimentos</span>
              <button
                onClick={() => onNavigate('clients')}
                className="text-xs font-bold text-slate-700 hover:text-slate-900 flex items-center space-x-1 cursor-pointer"
              >
                <span>Acessar Clientes</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Workstation 6: Equipamentos & Peças */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-sky-300 transition-all flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
                  <Wrench className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                  Equipamentos
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                Equipamentos & Peças
              </h3>
              <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                Gerador de etiquetas QR Code e controle de peças/insumos técnicos em estoque.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onNavigate('label_generator')}
                  className="text-xs font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
                >
                  Etiquetas
                </button>
                <span className="text-slate-300">•</span>
                <button
                  onClick={() => onNavigate('spare_parts')}
                  className="text-xs font-bold text-slate-600 hover:text-slate-800 cursor-pointer"
                >
                  Estoque
                </button>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>

        </div>

        {/* Essential Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Faturado Quitado
              </span>
              <h3 className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {formatCurrency(totalPaid)}
              </h3>
            </div>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Cobranças Pendentes
              </span>
              <h3 className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {formatCurrency(totalPending)}
              </h3>
            </div>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Comprovantes / Recibos
              </span>
              <h3 className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {totalReceiptsCount}
              </h3>
            </div>
            <div className="p-2 bg-sky-50 text-sky-600 rounded-lg">
              <FileText className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Clientes Registrados
              </span>
              <h3 className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {activeClientsCount}
              </h3>
            </div>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Users className="w-4 h-4" />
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
