import React, { useState, useEffect } from 'react';
import { Receipt, Client, Company, PaymentMethod, ReceiptStatus, Employee } from '../types';
import { 
  formatCurrency, formatDateBR, getPaymentMethodName, getStatusName, 
  generateReceiptPDF, sendMessageAPI, parseTemplate, normalizePhoneForWhatsApp,
  getParsedMessage
} from '../utils';
import { 
  FileText, Plus, Search, Filter, Download, Send, CheckCircle, 
  AlertCircle, ChevronDown, Trash2, Edit2, Check, Clock, AlertTriangle,
  Receipt as ReceiptIcon, Shield, Package, Calendar, UserCheck
} from 'lucide-react';

interface UsedSalesProps {
  receipts: Receipt[];
  clients: Client[];
  companies: Company[];
  activeCompanyId: string;
  employees: Employee[];
  onAddReceipt: (receipt: Omit<Receipt, 'id' | 'createdAt'>) => void;
  onUpdateReceipt: (receipt: Receipt) => void;
  onDeleteReceipt: (id: string) => void;
  onUpdateReceiptStatus: (id: string, status: 'paid' | 'pending') => void;
  apiConfig: any;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  editingReceiptData: Receipt | null;
  onClearEditingReceipt: () => void;
  onSetEditingReceipt: (receipt: Receipt) => void;
  onNavigate: (view: string) => void;
}

export default function UsedSales({
  receipts,
  clients,
  companies,
  activeCompanyId,
  employees,
  onAddReceipt,
  onUpdateReceipt,
  onDeleteReceipt,
  onUpdateReceiptStatus,
  apiConfig,
  onShowNotification,
  editingReceiptData,
  onClearEditingReceipt,
  onSetEditingReceipt,
  onNavigate,
}: UsedSalesProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [warrantyFilter, setWarrantyFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [receiptToDelete, setReceiptToDelete] = useState<string | null>(null);
  const [whatsappCopyState, setWhatsappCopyState] = useState<{
    parsedMsg: string;
    companyName: string;
    phones: { number: string; clean: string; sent: boolean }[];
  } | null>(null);

  // Form Fields State
  const [clientId, setClientId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [status, setStatus] = useState<ReceiptStatus>('paid');
  const [description, setDescription] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [observations, setObservations] = useState('');
  const [installments, setInstallments] = useState<number>(1);
  
  // Used Equipment Fields
  const [equipment, setEquipment] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [equipmentCondition, setEquipmentCondition] = useState('Excelente');
  const [warrantyEndDate, setWarrantyEndDate] = useState('');

  // Auto-calculate sequential number for Used Sales (prefix 'VU-')
  const calculateNextNumber = () => {
    const prefix = 'VU-';
    const compSales = receipts.filter(r => r.companyId === activeCompanyId && r.type === 'used_sale');
    if (compSales.length === 0) return `${prefix}0001`;
    
    // Find maximum numeric value
    const numbers = compSales.map(r => {
      const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
      return numPart ? parseInt(numPart, 10) : 0;
    });
    const maxNum = Math.max(...numbers, 0);
    const nextNum = maxNum + 1;
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
  };

  // Automatically calculate warranty end date (90 days after sale date)
  useEffect(() => {
    if (date) {
      const saleDate = new Date(date + 'T12:00:00');
      saleDate.setDate(saleDate.getDate() + 90);
      setWarrantyEndDate(saleDate.toISOString().split('T')[0]);
    }
  }, [date]);

  // React to external edit request
  useEffect(() => {
    if (editingReceiptData && editingReceiptData.type === 'used_sale') {
      setClientId(editingReceiptData.clientId);
      setEmployeeId(editingReceiptData.employeeId || '');
      setAmount(editingReceiptData.amount.toString());
      setDate(editingReceiptData.date);
      setPaymentMethod(editingReceiptData.paymentMethod);
      setStatus(editingReceiptData.status);
      setDescription(editingReceiptData.description);
      setObservations(editingReceiptData.observations || '');
      setReceiptNumber(editingReceiptData.receiptNumber);
      setInstallments(editingReceiptData.installments || 1);
      
      setEquipment(editingReceiptData.equipment || '');
      setSerialNumber(editingReceiptData.serialNumber || '');
      setEquipmentCondition(editingReceiptData.equipmentCondition || 'Excelente');
      setWarrantyEndDate(editingReceiptData.warrantyEndDate || '');

      setIsFormOpen(true);
    }
  }, [editingReceiptData]);

  const handleOpenCreate = () => {
    if (clients.length === 0) {
      onShowNotification('Você precisa cadastrar pelo menos um cliente antes de registrar uma venda de equipamento usado.', 'error');
      onNavigate('clients');
      return;
    }
    
    onClearEditingReceipt();
    setClientId(clients[0]?.id || '');
    
    // Set first available employee of active company as default
    const activeCompEmployees = employees.filter(emp => emp.companyId === activeCompanyId);
    setEmployeeId(activeCompEmployees[0]?.id || '');

    setAmount('');
    setDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod('pix');
    setStatus('paid');
    setDescription('Venda de equipamento seminovo revisado com garantia estendida de 90 dias.');
    setObservations('');
    setEquipment('');
    setSerialNumber('');
    setEquipmentCondition('Excelente');
    setReceiptNumber(calculateNextNumber());
    setInstallments(1);

    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    onClearEditingReceipt();
  };

  // Filter used equipment sales for current company
  const filteredSales = receipts.filter(r => {
    if (r.companyId !== activeCompanyId) return false;
    if (r.type !== 'used_sale') return false;

    // Status filter
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;

    // Warranty status filter
    const todayStr = new Date().toISOString().split('T')[0];
    const isExpired = r.warrantyEndDate ? r.warrantyEndDate < todayStr : false;
    if (warrantyFilter === 'active' && isExpired) return false;
    if (warrantyFilter === 'expired' && !isExpired) return false;

    // Search term filter
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      const clientName = r.clientName?.toLowerCase() || '';
      const clientDoc = clients.find(c => c.id === r.clientId)?.document?.toLowerCase() || '';
      const rNum = r.receiptNumber.toLowerCase();
      const equip = r.equipment?.toLowerCase() || '';
      const sNum = r.serialNumber?.toLowerCase() || '';
      const desc = r.description?.toLowerCase() || '';

      return (
        clientName.includes(search) ||
        clientDoc.includes(search) ||
        rNum.includes(search) ||
        equip.includes(search) ||
        sNum.includes(search) ||
        desc.includes(search)
      );
    }

    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!clientId) {
      onShowNotification('Por favor, selecione um cliente.', 'error');
      return;
    }
    if (!equipment.trim()) {
      onShowNotification('Por favor, informe a descrição do equipamento.', 'error');
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      onShowNotification('Por favor, informe um valor de venda válido.', 'error');
      return;
    }

    const selectedClient = clients.find(c => c.id === clientId);
    const selectedEmployee = employees.find(emp => emp.id === employeeId);
    const company = companies.find(comp => comp.id === activeCompanyId);

    if (!selectedClient) {
      onShowNotification('Cliente não encontrado.', 'error');
      return;
    }

    const docPayload: any = {
      companyId: activeCompanyId,
      clientId,
      clientName: selectedClient.name,
      amount: parseFloat(amount),
      date,
      paymentMethod,
      status,
      description,
      observations,
      receiptNumber,
      type: 'used_sale',
      equipment,
      serialNumber,
      equipmentCondition,
      warrantyEndDate,
      installments,
      installmentAmount: installments > 1 ? (parseFloat(amount) / installments) : undefined,
    };

    if (selectedEmployee) {
      docPayload.employeeId = selectedEmployee.id;
      docPayload.employeeName = selectedEmployee.name;
      docPayload.employeeRole = selectedEmployee.role;
      if (selectedEmployee.signatureUrl) {
        docPayload.employeeSignatureUrl = selectedEmployee.signatureUrl;
      }
    }

    if (editingReceiptData) {
      onUpdateReceipt({
        ...editingReceiptData,
        ...docPayload,
      });
      onShowNotification('Venda de equipamento usado atualizada com sucesso!', 'success');
    } else {
      onAddReceipt(docPayload);
      onShowNotification('Venda de equipamento usado cadastrada com sucesso com garantia de 90 dias!', 'success');
    }

    handleCloseForm();
  };

  const handleDownloadPDF = (sale: Receipt) => {
    const comp = companies.find(c => c.id === activeCompanyId);
    const cli = clients.find(c => c.id === sale.clientId);
    if (!comp || !cli) {
      onShowNotification('Não foi possível gerar o PDF. Empresa ou cliente não localizado.', 'error');
      return;
    }
    try {
      const doc = generateReceiptPDF(sale, comp, cli);
      const filename = `Garantia_Venda_${sale.receiptNumber.replace('#', '')}.pdf`;
      doc.save(filename);
      onShowNotification('PDF gerado e baixado com sucesso!', 'success');
    } catch (e) {
      console.error(e);
      onShowNotification('Erro ao gerar PDF do comprovante.', 'error');
    }
  };

  const handleSendWhatsAppDirect = async (sale: Receipt) => {
    const comp = companies.find(c => c.id === activeCompanyId);
    const cli = clients.find(c => c.id === sale.clientId);
    if (!comp || !cli) return;

    if (!cli.phone || cli.phone.trim().length < 8) {
      onShowNotification('Cliente não possui um celular válido cadastrado.', 'error');
      return;
    }

    setSendingId(sale.id);
    try {
      if (apiConfig && apiConfig.provider !== 'whatsapp_web') {
        const res = await sendMessageAPI(apiConfig, cli, comp, sale);
        if (res.success) {
          onShowNotification(res.message, 'success');
        } else {
          onShowNotification(res.message, 'error');
        }
      } else {
        // WhatsApp Web redirect model
        const text = getParsedMessage(apiConfig || { provider: 'whatsapp_web' }, cli, comp, sale);
        const encodedText = encodeURIComponent(text);
        const cleanPhone = normalizePhoneForWhatsApp(cli.phone);
        const webUrl = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
        const mobileUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
        
        // Auto copies template and prompts company selection
        navigator.clipboard.writeText(text);
        
        const phonesList = [{ number: cli.phone, clean: cleanPhone, sent: false }];
        if (comp.sendCopyActive && comp.copyPhones) {
          comp.copyPhones.split(',').forEach(p => {
            const trimmed = p.trim();
            if (trimmed) {
              phonesList.push({ number: trimmed, clean: normalizePhoneForWhatsApp(trimmed), sent: false });
            }
          });
        }

        setWhatsappCopyState({
          parsedMsg: text,
          companyName: comp.name,
          phones: phonesList
        });
      }
    } catch (error: any) {
      onShowNotification(`Erro ao enviar mensagem: ${error.message}`, 'error');
    } finally {
      setSendingId(null);
    }
  };

  // Metrics calculations
  const totalSalesAmount = filteredSales.reduce((sum, s) => sum + s.amount, 0);
  const totalSalesCount = filteredSales.length;

  const todayStr = new Date().toISOString().split('T')[0];
  const activeWarrantiesCount = filteredSales.filter(s => s.warrantyEndDate && s.warrantyEndDate >= todayStr).length;
  const expiredWarrantiesCount = filteredSales.filter(s => s.warrantyEndDate && s.warrantyEndDate < todayStr).length;

  return (
    <div className="space-y-6" id="used-sales-panel">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-emerald-500" />
            Vendas de Equipamentos Usados
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Controle de vendas de seminovos com termo de garantia legal de 90 dias automático.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm hover:shadow-md transition-all duration-250 cursor-pointer text-sm"
          id="btn-new-used-sale"
        >
          <Plus className="w-4 h-4" />
          Registrar Venda
        </button>
      </div>

      {/* Dynamic Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Faturamento */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <ReceiptIcon className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total de Vendas</p>
            <h3 className="text-lg font-bold text-slate-800 mt-0.5">{formatCurrency(totalSalesAmount)}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{totalSalesCount} equipamentos vendidos</p>
          </div>
        </div>

        {/* Card 2: Garantias Ativas */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-sky-50 text-sky-600 rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Garantias Ativas</p>
            <h3 className="text-lg font-bold text-slate-800 mt-0.5">{activeWarrantiesCount}</h3>
            <p className="text-xs text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
  Dentro do prazo
            </p>
          </div>
        </div>

        {/* Card 3: Garantias Expiradas */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-slate-50 text-slate-600 rounded-xl">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Garantias Expiradas</p>
            <h3 className="text-lg font-bold text-slate-800 mt-0.5">{expiredWarrantiesCount}</h3>
            <p className="text-xs text-slate-500 mt-0.5">Prazo de 90 dias concluído</p>
          </div>
        </div>

        {/* Card 4: Prazo Legal */}
        <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center gap-4 shadow-sm">
          <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-xl">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Garantia CDC</p>
            <h3 className="text-base font-bold mt-0.5">90 Dias Corridos</h3>
            <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">Garantia total para peças e funcionalidade.</p>
          </div>
        </div>
      </div>

      {/* Search and Filters bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por cliente, equipamento, nº de série, nº comprovante..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white transition-all duration-200 text-slate-700"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-medium text-slate-500">Filtrar Pagamento:</span>
            </div>
            <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setStatusFilter('paid')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'paid' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Pago
              </button>
              <button
                onClick={() => setStatusFilter('pending')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'pending' ? 'bg-white text-amber-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Pendente
              </button>
            </div>

            <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setWarrantyFilter('all')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Garantia: Todas
              </button>
              <button
                onClick={() => setWarrantyFilter('active')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'active' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Ativas
              </button>
              <button
                onClick={() => setWarrantyFilter('expired')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'expired' ? 'bg-white text-slate-500 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Expiradas
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sales List Table / Grid */}
      {filteredSales.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-100 text-center shadow-xs">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-700">Nenhuma venda encontrada</h3>
          <p className="text-slate-400 text-sm mt-1 max-w-md mx-auto">
            Não há registros de vendas que correspondem aos critérios selecionados. Registre uma nova venda de equipamento usado com garantia clicando em "Registrar Venda".
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-[11px] font-semibold tracking-wider uppercase border-b border-slate-100">
                  <th className="py-4 px-6">Identificador / Data</th>
                  <th className="py-4 px-6">Cliente</th>
                  <th className="py-4 px-6">Equipamento / Nº Série</th>
                  <th className="py-4 px-6">Fim da Garantia (90d)</th>
                  <th className="py-4 px-6">Forma / Situação</th>
                  <th className="py-4 px-6 text-right">Valor</th>
                  <th className="py-4 px-6 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700 text-sm">
                {filteredSales.map((sale) => {
                  const isWarrantyActive = sale.warrantyEndDate ? sale.warrantyEndDate >= todayStr : false;
                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4.5 px-6">
                        <span className="font-bold text-slate-800 font-mono text-xs block">
                          {sale.receiptNumber}
                        </span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          {formatDateBR(sale.date)}
                        </span>
                      </td>
                      <td className="py-4.5 px-6">
                        <div className="font-semibold text-slate-800">{sale.clientName}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {clients.find(c => c.id === sale.clientId)?.document || 'Sem documento'}
                        </div>
                      </td>
                      <td className="py-4.5 px-6">
                        <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-slate-400" />
                          {sale.equipment || 'Equipamento'}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">S/N:</span>
                          {sale.serialNumber || 'N/A'}
                          <span className="mx-1 text-slate-300">|</span>
                          <span className="text-[10px] px-1 bg-slate-100 text-slate-600 rounded">
                            {sale.equipmentCondition}
                          </span>
                        </div>
                      </td>
                      <td className="py-4.5 px-6">
                        <div className="flex items-center gap-1.5">
                          {isWarrantyActive ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                          )}
                          <span className={`font-semibold ${isWarrantyActive ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                            {sale.warrantyEndDate ? formatDateBR(sale.warrantyEndDate) : 'Sem data'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {isWarrantyActive ? 'Garantia em vigor' : 'Prazo expirado'}
                        </span>
                      </td>
                      <td className="py-4.5 px-6">
                        <div className="text-xs font-medium text-slate-700">
                          {getPaymentMethodName(sale.paymentMethod)}
                        </div>
                        {sale.installments && sale.installments > 1 && (
                          <div className="text-[11px] text-indigo-600 font-bold mt-0.5">
                            {sale.installments}x de {formatCurrency(sale.installmentAmount || (sale.amount / sale.installments))}
                          </div>
                        )}
                        <div className="mt-1">
                          {sale.status === 'paid' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
                              <Check className="w-2.5 h-2.5" /> Pago
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-100 animate-pulse">
                              <Clock className="w-2.5 h-2.5" /> Pendente
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4.5 px-6 text-right">
                        <span className="font-bold text-slate-800">
                          {formatCurrency(sale.amount)}
                        </span>
                      </td>
                      <td className="py-4.5 px-6">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleDownloadPDF(sale)}
                            title="Baixar PDF Comprovante e Garantia"
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-emerald-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleSendWhatsAppDirect(sale)}
                            title="Enviar Comprovante via WhatsApp"
                            disabled={sendingId === sale.id}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-sky-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onSetEditingReceipt(sale)}
                            title="Editar registro de venda"
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-amber-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setReceiptToDelete(sale.id)}
                            title="Excluir venda"
                            className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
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
          </div>
        </div>
      )}

      {/* Registration/Edit Form Drawer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl animate-slide-left border-l border-slate-100">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {editingReceiptData ? 'Editar Venda de Usado' : 'Registrar Venda de Usado'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Comprovante e termo de garantia legal de 90 dias automático.
                </p>
              </div>
              <button
                onClick={handleCloseForm}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Form body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="bg-emerald-50/50 border border-emerald-100 p-4 rounded-xl flex items-start gap-3">
                <Shield className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-800">Garantia CDC Inclusa</h4>
                  <p className="text-[11px] text-emerald-700 leading-relaxed mt-0.5">
                    O Código de Defesa do Consumidor (Art. 26) estabelece o prazo de 90 dias de garantia legal para bens duráveis. O certificado gerado trará essa cláusula detalhada para o cliente.
                  </p>
                </div>
              </div>

              {/* Client Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                  Cliente <span className="text-red-500">*</span>
                </label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                >
                  <option value="">Selecione um cliente...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.document || 'Sem documento'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Technician / Responsible Employee Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                  Técnico / Responsável pela Venda <span className="text-slate-400">(Opcional)</span>
                </label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                >
                  <option value="">Nenhum (Emitir como Empresa)</option>
                  {employees
                    .filter(emp => emp.companyId === activeCompanyId)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role || 'Funcionário'})
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400">
                  Se selecionado, a assinatura digital do técnico configurada no cadastro dele constará no termo de garantia.
                </p>
              </div>

              {/* Sequential Code and Date */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Número do Documento
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm font-mono text-slate-700 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Data da Venda
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                  />
                </div>
              </div>

              {/* Equipment Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                  Equipamento Vendido <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ex: Ar Condicionado Split 12000 BTUs Consul"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                />
              </div>

              {/* Equipment serial number and Condition */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Número de Série / ID
                  </label>
                  <input
                    type="text"
                    placeholder="S/N ou Código do Aparelho"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Estado do Equipamento
                  </label>
                  <select
                    value={equipmentCondition}
                    onChange={(e) => setEquipmentCondition(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                  >
                    <option value="Excelente">Excelente / Seminovos</option>
                    <option value="Muito Bom">Muito Bom</option>
                    <option value="Bom">Bom / Sinais de Uso</option>
                    <option value="Recondicionado">Recondicionado / Revisado</option>
                  </select>
                </div>
              </div>

              {/* Price value and Payment status */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
                    Valor da Venda (R$) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Situação do Pagamento
                  </label>
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setStatus('paid')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        status === 'paid' ? 'bg-white text-emerald-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Pago
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus('pending')}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        status === 'pending' ? 'bg-white text-amber-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Pendente
                    </button>
                  </div>
                </div>
              </div>

              {/* Payment Method and Warranty End Readonly */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Forma de Pagamento
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                  >
                    <option value="pix">PIX</option>
                    <option value="cash">Dinheiro em Espécie</option>
                    <option value="credit">Cartão de Crédito</option>
                    <option value="debit">Cartão de Débito</option>
                    <option value="transfer">Transferência / TED</option>
                    <option value="fiado">Fiado / Crediário (Aos Poucos)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1 text-emerald-700">
                    <Shield className="w-3.5 h-3.5" /> Fim da Garantia (90d)
                  </label>
                  <input
                    type="text"
                    value={warrantyEndDate ? formatDateBR(warrantyEndDate) : ''}
                    disabled
                    className="w-full px-3 py-2 bg-emerald-50/50 border border-emerald-100 rounded-xl text-sm font-bold text-emerald-800 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Installments Option */}
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    ⚙️ Venda Parcelada?
                  </label>
                  <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full">
                    Parcelas
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Número de Parcelas</label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(parseInt(e.target.value, 10))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-hidden focus:border-indigo-500 text-slate-700"
                    >
                      <option value={1}>1x (À vista)</option>
                      {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                        <option key={n} value={n}>{n}x</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500">Valor de cada Parcela</label>
                    <div className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 cursor-not-allowed flex items-center justify-between">
                      <span>R$</span>
                      <span>
                        {amount && parseFloat(amount) > 0
                          ? formatCurrency(parseFloat(amount) / installments).replace('R$', '').trim()
                          : '0,00'}
                      </span>
                    </div>
                  </div>
                </div>
                {installments > 1 && (
                  <p className="text-[10px] text-indigo-600 italic">
                    O comprovante e o termo em PDF detalharão o parcelamento em <strong>{installments}x</strong> de <strong>{formatCurrency(parseFloat(amount || '0') / installments)}</strong>.
                  </p>
                )}
              </div>

              {/* General details and observaciones */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Descrição detalhada da venda / itens inclusos
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Acompanha controle remoto novo, pilhas, cabo de energia e manual de instruções."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                ></textarea>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Observações de Garantia / Notas Internas
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: O aparelho apresenta pequenos riscos estéticos na lateral esquerda, que não afetam o funcionamento. Selo de garantia colado no motor traseiro."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white text-slate-700"
                ></textarea>
              </div>
            </form>

            {/* Footer Buttons */}
            <div className="p-6 border-t border-slate-100 flex gap-3 bg-slate-50">
              <button
                type="button"
                onClick={handleCloseForm}
                className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-500 font-bold rounded-xl text-sm transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleSubmit}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-xs transition-colors cursor-pointer"
              >
                {editingReceiptData ? 'Salvar Alterações' : 'Concluir Venda'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {receiptToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl max-w-sm w-full mx-4 shadow-xl border border-slate-100 text-center animate-scale-up">
            <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-800">Confirmar Exclusão?</h3>
            <p className="text-slate-500 text-sm mt-1">
              Esta ação excluirá permanentemente o registro de venda e termo de garantia. Deseja prosseguir?
            </p>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setReceiptToDelete(null)}
                className="flex-1 py-2 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onDeleteReceipt(receiptToDelete);
                  setReceiptToDelete(null);
                  onShowNotification('Venda excluída com sucesso.', 'success');
                }}
                className="flex-1 py-2 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Web manual template dialog */}
      {whatsappCopyState && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full mx-4 shadow-xl border border-slate-100 flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Send className="w-4.5 h-4.5 text-emerald-500" /> Enviar via WhatsApp Web
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">O texto abaixo foi copiado para a sua área de transferência.</p>
              </div>
              <button
                onClick={() => setWhatsappCopyState(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="bg-emerald-50 p-4 rounded-xl text-xs leading-relaxed text-emerald-800 font-mono whitespace-pre-wrap max-h-48 overflow-y-auto border border-emerald-100">
                {whatsappCopyState.parsedMsg}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Para enviar manualmente, clique nos botões abaixo na ordem. Cada clique abrirá uma nova aba do WhatsApp Web com a mensagem preenchida para envio ao destinatário.
              </p>

              <div className="space-y-2.5">
                {whatsappCopyState.phones.map((phone, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-slate-50 border border-slate-100 rounded-xl gap-3">
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                        {i === 0 ? 'Cliente' : 'Cópia Empresa'}
                      </span>
                      <span className="text-sm font-semibold text-slate-700">{phone.number}</span>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`https://api.whatsapp.com/send?phone=${phone.clean}&text=${encodeURIComponent(whatsappCopyState.parsedMsg)}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => {
                          const updated = [...whatsappCopyState.phones];
                          updated[i].sent = true;
                          setWhatsappCopyState({ ...whatsappCopyState, phones: updated });
                        }}
                        className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg text-xs transition-colors text-center"
                      >
                        Abrir Celular/App
                      </a>
                      <a
                        href={`https://web.whatsapp.com/send?phone=${phone.clean}&text=${encodeURIComponent(whatsappCopyState.parsedMsg)}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => {
                          const updated = [...whatsappCopyState.phones];
                          updated[i].sent = true;
                          setWhatsappCopyState({ ...whatsappCopyState, phones: updated });
                        }}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs transition-colors text-center"
                      >
                        Abrir Web
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 flex bg-slate-50 justify-end rounded-b-2xl">
              <button
                onClick={() => setWhatsappCopyState(null)}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
