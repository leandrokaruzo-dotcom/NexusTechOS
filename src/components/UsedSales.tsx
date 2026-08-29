import React, { useState, useEffect } from 'react';
import { Receipt, Client, Company, PaymentMethod, ReceiptStatus, Employee, PartialPayment } from '../types';
import { 
  formatCurrency, formatDateBR, getPaymentMethodName, getStatusName, 
  generateReceiptPDF, sendMessageAPI, parseTemplate, normalizePhoneForWhatsApp,
  getParsedMessage, calculateInstallmentPlan, getDerivedFinancialStatus,
  validatePaymentAgainstBalance, isPaymentClosed
} from '../utils';
import { 
  FileText, Plus, Search, Filter, Download, Send, CheckCircle, 
  AlertCircle, ChevronDown, Trash2, Edit2, Check, Clock, AlertTriangle,
  Receipt as ReceiptIcon, Shield, Package, Calendar, UserCheck, DollarSign,
  TrendingUp, PieChart, CreditCard, ArrowRight, History, User, X, Link as LinkIcon,
  Lock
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

  // Partial Payments / History Modal State
  const [selectedSaleForPartials, setSelectedSaleForPartials] = useState<Receipt | null>(null);
  const [newPartialAmount, setNewPartialAmount] = useState('');
  const [newPartialDate, setNewPartialDate] = useState(new Date().toISOString().split('T')[0]);
  const [newPartialMethod, setNewPartialMethod] = useState<PaymentMethod>('pix');
  const [newPartialNotes, setNewPartialNotes] = useState('');
  const [newPartialEmployeeId, setNewPartialEmployeeId] = useState('');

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

  // Financial & Profit Fields
  const [purchasePrice, setPurchasePrice] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [additionalCosts, setAdditionalCosts] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [linkedBudgetId, setLinkedBudgetId] = useState('');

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

      setPurchasePrice(editingReceiptData.purchasePrice ? editingReceiptData.purchasePrice.toString() : '');
      setRepairCost(editingReceiptData.repairCost ? editingReceiptData.repairCost.toString() : '');
      setAdditionalCosts(editingReceiptData.additionalCosts ? editingReceiptData.additionalCosts.toString() : '');
      setDownPayment(editingReceiptData.downPayment ? editingReceiptData.downPayment.toString() : '');
      setNextDueDate(editingReceiptData.nextDueDate || '');
      setLinkedBudgetId(editingReceiptData.linkedBudgetId || '');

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

    setPurchasePrice('');
    setRepairCost('');
    setAdditionalCosts('');
    setDownPayment('');
    setNextDueDate('');
    setLinkedBudgetId('');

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
      const rNum = (r.receiptNumber || '').toLowerCase();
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

    if (!selectedClient) {
      onShowNotification('Cliente não encontrado.', 'error');
      return;
    }

    const numericAmount = parseFloat(amount);
    const numericPurchase = parseFloat(purchasePrice) || 0;
    const numericRepair = parseFloat(repairCost) || 0;
    const numericAdd = parseFloat(additionalCosts) || 0;
    const numericDown = parseFloat(downPayment) || 0;

    if (numericDown < 0) {
      onShowNotification('O valor de entrada não pode ser negativo.', 'error');
      return;
    }

    if (numericDown > numericAmount) {
      onShowNotification('O valor da entrada não pode ser maior que o valor total da venda.', 'error');
      return;
    }

    // Mathematical consistency check and installment breakdown
    const plan = calculateInstallmentPlan(numericAmount, numericDown, installments || 1);

    // Strict status rule: if there is financed balance remaining, status must be pending. If 100% covered, paid.
    let initialStatus: ReceiptStatus = status;
    if (plan.financedBalance <= 0.009) {
      initialStatus = 'paid';
    } else if (numericDown > 0 || installments > 1 || paymentMethod === 'fiado') {
      initialStatus = 'pending';
    }

    const docPayload: any = {
      companyId: activeCompanyId,
      clientId,
      clientName: selectedClient.name,
      amount: numericAmount,
      date,
      paymentMethod,
      status: initialStatus,
      description,
      observations,
      receiptNumber,
      type: 'used_sale',
      equipment,
      serialNumber,
      equipmentCondition,
      warrantyEndDate,
      installments: installments || 1,
      installmentAmount: (installments > 1 && plan.financedBalance > 0) ? plan.installmentAmount : undefined,
      purchasePrice: numericPurchase > 0 ? numericPurchase : undefined,
      repairCost: numericRepair > 0 ? numericRepair : undefined,
      additionalCosts: numericAdd > 0 ? numericAdd : undefined,
      downPayment: numericDown > 0 ? numericDown : undefined,
      nextDueDate: nextDueDate || undefined,
      linkedBudgetId: linkedBudgetId || undefined,
    };

    // If initial creation and down payment provided without partial payments existing yet
    if (!editingReceiptData && numericDown > 0) {
      docPayload.partialPayments = [{
        id: 'pp-' + Date.now(),
        amount: numericDown,
        date,
        paymentMethod,
        notes: 'Entrada informada no cadastro da venda',
        employeeId: selectedEmployee?.id,
        employeeName: selectedEmployee?.name
      }];
    }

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
      const filename = `Garantia_Venda_${(sale.receiptNumber || '').replace('#', '')}.pdf`;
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
        const text = getParsedMessage(apiConfig || { provider: 'whatsapp_web' }, cli, comp, sale);
        const encodedText = encodeURIComponent(text);
        const cleanPhone = normalizePhoneForWhatsApp(cli.phone);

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

  // Helper to calculate payment status, total received & balance due
  const getSaleFinancials = (sale: Receipt) => {
    const partials = sale.partialPayments || [];
    const totalReceived = partials.length > 0 
      ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
      : (sale.status === 'paid' ? sale.amount : (sale.downPayment || 0));
      
    const finStatus = getDerivedFinancialStatus(sale.amount, totalReceived, sale.nextDueDate || sale.dueDate);
    const balanceDue = finStatus.balanceDue;
    
    // Calculate Profit & Margin
    const purchase = sale.purchasePrice || 0;
    const repair = sale.repairCost || 0;
    const extra = sale.additionalCosts || 0;
    const totalCost = purchase + repair + extra;
    const grossProfit = sale.amount - totalCost;
    const marginPercent = sale.amount > 0 ? (grossProfit / sale.amount) * 100 : 0;

    return {
      totalReceived: finStatus.totalReceived,
      balanceDue,
      totalCost,
      grossProfit,
      marginPercent,
      isFullyPaid: finStatus.isPaid,
      hasPartials: partials.length > 0,
      finStatus
    };
  };

  // Metrics calculations
  const totalSalesAmount = filteredSales.reduce((sum, s) => sum + s.amount, 0);
  const totalReceivedAmount = filteredSales.reduce((sum, s) => sum + getSaleFinancials(s).totalReceived, 0);
  const totalBalanceDue = filteredSales.reduce((sum, s) => sum + getSaleFinancials(s).balanceDue, 0);
  const totalGrossProfit = filteredSales.reduce((sum, s) => sum + getSaleFinancials(s).grossProfit, 0);
  const totalSalesCount = filteredSales.length;

  const todayStr = new Date().toISOString().split('T')[0];
  const activeWarrantiesCount = filteredSales.filter(s => s.warrantyEndDate && s.warrantyEndDate >= todayStr).length;
  const expiredWarrantiesCount = filteredSales.filter(s => s.warrantyEndDate && s.warrantyEndDate < todayStr).length;

  // Realtime profit calculation for form modal
  const formAmountNum = parseFloat(amount) || 0;
  const formDownNum = parseFloat(downPayment) || 0;
  const formPurchaseNum = parseFloat(purchasePrice) || 0;
  const formRepairNum = parseFloat(repairCost) || 0;
  const formExtraNum = parseFloat(additionalCosts) || 0;
  const formTotalCost = formPurchaseNum + formRepairNum + formExtraNum;
  const formGrossProfit = formAmountNum - formTotalCost;
  const formMarginPercent = formAmountNum > 0 ? (formGrossProfit / formAmountNum) * 100 : 0;

  return (
    <div className="space-y-6" id="used-sales-panel">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-xs border border-slate-100 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100 tracking-tight flex items-center gap-2">
            <Package className="w-6 h-6 text-emerald-500" />
            Departamento de Vendas & Seminovos
          </h1>
          <p className="text-slate-500 dark:text-zinc-400 text-sm mt-1">
            Gestão consolidada de vendas, controle financeiro a prazo, margem de lucro e garantia de 90 dias.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer text-sm"
          id="btn-new-used-sale"
        >
          <Plus className="w-4 h-4" />
          Registrar Venda
        </button>
      </div>

      {/* Dynamic Summary Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Faturado */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl">
            <ReceiptIcon className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Total de Vendas</p>
            <h3 className="text-lg font-bold text-slate-800 dark:text-zinc-100 mt-0.5">{formatCurrency(totalSalesAmount)}</h3>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
              Recebido: {formatCurrency(totalReceivedAmount)}
            </p>
          </div>
        </div>

        {/* Card 2: Saldo Devedor / A Receber */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-xl">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">A Receber / Fiado</p>
            <h3 className={`text-lg font-bold mt-0.5 ${totalBalanceDue > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-zinc-100'}`}>
              {formatCurrency(totalBalanceDue)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Saldo pendente a prazo</p>
          </div>
        </div>

        {/* Card 3: Lucro Bruto Consolidado */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Lucro Bruto Total</p>
            <h3 className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">{formatCurrency(totalGrossProfit)}</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Margem Média: {totalSalesAmount > 0 ? ((totalGrossProfit / totalSalesAmount) * 100).toFixed(1) : '0.0'}%
            </p>
          </div>
        </div>

        {/* Card 4: Garantias Ativas */}
        <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center gap-4 shadow-xs">
          <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-xl">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Garantias CDC 90d</p>
            <h3 className="text-base font-bold mt-0.5">{activeWarrantiesCount} Ativas / {expiredWarrantiesCount} Concluídas</h3>
            <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">Certificado emitido automaticamente.</p>
          </div>
        </div>
      </div>

      {/* Search and Filters bar */}
      <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por cliente, equipamento, nº de série, nº comprovante..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 text-slate-700 dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Filtrar Pagamento:</span>
            </div>
            <div className="flex bg-slate-50 dark:bg-zinc-800 p-1 rounded-xl border border-slate-200 dark:border-zinc-700">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'all' ? 'bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setStatusFilter('paid')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'paid' ? 'bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Quitados
              </button>
              <button
                onClick={() => setStatusFilter('pending')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  statusFilter === 'pending' ? 'bg-white dark:bg-zinc-900 text-amber-600 dark:text-amber-400 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Com Saldo Pendente
              </button>
            </div>

            <div className="flex bg-slate-50 dark:bg-zinc-800 p-1 rounded-xl border border-slate-200 dark:border-zinc-700">
              <button
                onClick={() => setWarrantyFilter('all')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'all' ? 'bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Garantia: Todas
              </button>
              <button
                onClick={() => setWarrantyFilter('active')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'active' ? 'bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Ativas
              </button>
              <button
                onClick={() => setWarrantyFilter('expired')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  warrantyFilter === 'expired' ? 'bg-white dark:bg-zinc-900 text-slate-500 shadow-xs' : 'text-slate-500 hover:text-slate-800'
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
        <div className="bg-white dark:bg-zinc-900 p-12 rounded-2xl border border-slate-100 dark:border-zinc-800 text-center shadow-xs">
          <Package className="w-12 h-12 text-slate-300 dark:text-zinc-700 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-700 dark:text-zinc-200">Nenhuma venda encontrada</h3>
          <p className="text-slate-400 dark:text-zinc-500 text-sm mt-1 max-w-md mx-auto">
            Não há registros de vendas que correspondem aos critérios selecionados. Registre uma nova venda clicando em "Registrar Venda".
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xs border border-slate-100 dark:border-zinc-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-zinc-800/50 text-slate-500 dark:text-zinc-400 text-[11px] font-semibold tracking-wider uppercase border-b border-slate-100 dark:border-zinc-800">
                  <th className="py-4 px-6">Identificador / Data</th>
                  <th className="py-4 px-6">Cliente</th>
                  <th className="py-4 px-6">Equipamento / Nº Série</th>
                  <th className="py-4 px-6">Garantia (90d)</th>
                  <th className="py-4 px-6">Financeiro & Recebimentos</th>
                  <th className="py-4 px-6">Rentabilidade / Margem</th>
                  <th className="py-4 px-6 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-zinc-800/60 text-slate-700 dark:text-zinc-200 text-sm">
                {filteredSales.map((sale) => {
                  const isWarrantyActive = sale.warrantyEndDate ? sale.warrantyEndDate >= todayStr : false;
                  const fin = getSaleFinancials(sale);

                  // Calculate days remaining for warranty
                  let daysRemaining = 0;
                  if (sale.warrantyEndDate) {
                    const diffMs = new Date(sale.warrantyEndDate + 'T23:59:59').getTime() - new Date().getTime();
                    daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                  }

                  return (
                    <tr key={sale.id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                      {/* Document & Date */}
                      <td className="py-4.5 px-6">
                        <span className="font-bold text-slate-800 dark:text-zinc-100 font-mono text-xs block">
                          {sale.receiptNumber}
                        </span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          {formatDateBR(sale.date)}
                        </span>
                        {sale.linkedBudgetId && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold mt-1">
                            <LinkIcon className="w-2.5 h-2.5" /> OS Vinculada
                          </span>
                        )}
                      </td>

                      {/* Client */}
                      <td className="py-4.5 px-6">
                        <div className="font-semibold text-slate-800 dark:text-zinc-200">{sale.clientName}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {clients.find(c => c.id === sale.clientId)?.document || 'Sem documento'}
                        </div>
                      </td>

                      {/* Equipment */}
                      <td className="py-4.5 px-6">
                        <div className="font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-slate-400" />
                          {sale.equipment || 'Equipamento'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 font-mono mt-0.5 flex items-center gap-1">
                          <span className="text-[10px] text-slate-400">S/N:</span>
                          {sale.serialNumber || 'N/A'}
                          <span className="mx-1 text-slate-300 dark:text-zinc-700">|</span>
                          <span className="text-[10px] px-1.5 py-0.2 bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 rounded font-sans">
                            {sale.equipmentCondition || 'Seminovo'}
                          </span>
                        </div>
                      </td>

                      {/* Warranty */}
                      <td className="py-4.5 px-6">
                        <div className="flex items-center gap-1.5">
                          {isWarrantyActive ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-zinc-700"></span>
                          )}
                          <span className={`font-semibold text-xs ${isWarrantyActive ? 'text-slate-800 dark:text-zinc-200' : 'text-slate-400 dark:text-zinc-600 line-through'}`}>
                            {sale.warrantyEndDate ? formatDateBR(sale.warrantyEndDate) : 'Sem data'}
                          </span>
                        </div>
                        <span className="text-[10px] block mt-0.5 font-medium">
                          {isWarrantyActive ? (
                            <span className="text-emerald-600 dark:text-emerald-400">{daysRemaining} dia(s) restante(s)</span>
                          ) : (
                            <span className="text-slate-400">Prazo de 90d expirado</span>
                          )}
                        </span>
                      </td>

                      {/* Financials & Balance */}
                      <td className="py-4.5 px-6">
                        <div className="font-extrabold text-slate-800 dark:text-zinc-100">
                          {formatCurrency(sale.amount)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          Pago: <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(fin.totalReceived)}</span>
                          {fin.balanceDue > 0 && (
                            <span className="ml-1 text-rose-500 font-bold">
                              | Devedor: {formatCurrency(fin.balanceDue)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          {fin.finStatus.status === 'QUITADA' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50">
                              <Check className="w-2.5 h-2.5" /> Quitado
                            </span>
                          ) : fin.finStatus.status === 'EM_ATRASO' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/50">
                              <AlertTriangle className="w-2.5 h-2.5" /> Em Atraso ({formatCurrency(fin.balanceDue)})
                            </span>
                          ) : fin.finStatus.status === 'PARCIALMENTE_PAGA' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/50">
                              <Clock className="w-2.5 h-2.5" /> Parcial ({formatCurrency(fin.balanceDue)})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/50">
                              <Clock className="w-2.5 h-2.5" /> A Receber
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Profit & Margin */}
                      <td className="py-4.5 px-6">
                        <div className={`font-bold text-xs ${fin.grossProfit >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600'}`}>
                          {formatCurrency(fin.grossProfit)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Custos: {formatCurrency(fin.totalCost)}
                        </div>
                        <div className="mt-1">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                            fin.marginPercent >= 20 
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : fin.marginPercent > 0
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          }`}>
                            Margem: {fin.marginPercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-4.5 px-6">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedSaleForPartials(sale)}
                            title="Registrar Recebimento / Histórico de Pagamentos"
                            className="p-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDownloadPDF(sale)}
                            title="Baixar PDF Comprovante e Garantia"
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-emerald-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleSendWhatsAppDirect(sale)}
                            title="Enviar Comprovante via WhatsApp"
                            disabled={sendingId === sale.id}
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-sky-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onSetEditingReceipt(sale)}
                            title="Editar registro de venda"
                            className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:text-amber-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setReceiptToDelete(sale.id)}
                            title="Excluir venda"
                            className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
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

      {/* PARTIAL PAYMENTS & FINANCIAL HISTORY MODAL */}
      {selectedSaleForPartials && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 dark:border-zinc-800 animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider">Histórico de Recebimentos</h3>
                <p className="text-[11px] text-emerald-100 mt-0.5 font-semibold">
                  Comprovante: {selectedSaleForPartials.receiptNumber} • {selectedSaleForPartials.clientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSaleForPartials(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg text-white/90 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Financial summary card */}
              {(() => {
                const fin = getSaleFinancials(selectedSaleForPartials);
                const pct = Math.min(100, Math.round((fin.totalReceived / selectedSaleForPartials.amount) * 100)) || 0;
                
                return (
                  <div className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800 grid grid-cols-3 gap-2 text-center relative overflow-hidden">
                    <div>
                      <span className="block text-[8px] font-black text-gray-400 uppercase tracking-widest">Valor Total</span>
                      <span className="text-xs font-extrabold text-gray-700 dark:text-zinc-300">{formatCurrency(selectedSaleForPartials.amount)}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-black text-emerald-500 uppercase tracking-widest">Total Recebido</span>
                      <span className="text-xs font-black text-emerald-600">{formatCurrency(fin.totalReceived)}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-black text-rose-500 uppercase tracking-widest">Saldo Devedor</span>
                      <span className={`text-xs font-black ${fin.balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {fin.balanceDue > 0 ? formatCurrency(fin.balanceDue) : 'Quitado!'}
                      </span>
                    </div>
                    {/* Tiny Progress Bar */}
                    <div className="col-span-3 mt-1.5 bg-gray-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${fin.balanceDue <= 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                        style={{ width: `${pct}%` }} 
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Add New Payment Form */}
              <div className="bg-emerald-50/30 dark:bg-zinc-850/50 p-4 rounded-2xl border border-emerald-100/50 dark:border-zinc-800 space-y-3">
                <h4 className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 tracking-wider flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Registrar Novo Pagamento / Parcela
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Valor Recebido (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="R$ 0,00"
                      value={newPartialAmount}
                      onChange={(e) => setNewPartialAmount(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Data do Recebimento</label>
                    <input
                      type="date"
                      required
                      value={newPartialDate}
                      onChange={(e) => setNewPartialDate(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Forma de Pagamento</label>
                    <select
                      value={newPartialMethod}
                      onChange={(e) => setNewPartialMethod(e.target.value as any)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                    >
                      <option value="pix">PIX</option>
                      <option value="money">Dinheiro</option>
                      <option value="credit">Cartão de Crédito</option>
                      <option value="debit">Cartão de Débito</option>
                      <option value="transfer">Transferência Bancária</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Responsável</label>
                    <select
                      value={newPartialEmployeeId}
                      onChange={(e) => setNewPartialEmployeeId(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                    >
                      <option value="">Empresa / Logado</option>
                      {employees
                        .filter(emp => emp.companyId === activeCompanyId)
                        .map(emp => (
                          <option key={emp.id} value={emp.id}>{emp.name}</option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Observações (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: Parcela 2/3 / Entrada em dinheiro / Comprovante no WhatsApp"
                      value={newPartialNotes}
                      onChange={(e) => setNewPartialNotes(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const val = parseFloat(newPartialAmount);
                    if (!val || val <= 0) {
                      onShowNotification('Por favor, insira um valor válido maior que zero.', 'error');
                      return;
                    }
                    const partials = selectedSaleForPartials.partialPayments || [];
                    const totalAlreadyPaid = partials.length > 0 
                      ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
                      : (selectedSaleForPartials.status === 'paid' ? selectedSaleForPartials.amount : (selectedSaleForPartials.downPayment || 0));

                    const validation = validatePaymentAgainstBalance(val, selectedSaleForPartials.amount, totalAlreadyPaid);
                    if (!validation.isValid) {
                      onShowNotification(validation.errorMessage || 'Valor inválido.', 'error');
                      return;
                    }

                    const emp = employees.find(e => e.id === newPartialEmployeeId);
                    const newPayment: PartialPayment = {
                      id: 'pp-' + Date.now(),
                      amount: val,
                      date: newPartialDate,
                      paymentMethod: newPartialMethod,
                      notes: newPartialNotes.trim(),
                      employeeId: emp?.id,
                      employeeName: emp?.name
                    };
                    const updatedPartials = [...partials, newPayment];
                    const totalPaid = updatedPartials.reduce((sum, p) => sum + p.amount, 0);
                    const isFullyPaid = (selectedSaleForPartials.amount - totalPaid) <= 0.009;
                    const updatedSale: Receipt = {
                      ...selectedSaleForPartials,
                      partialPayments: updatedPartials,
                      status: isFullyPaid ? 'paid' : 'pending'
                    };
                    
                    onUpdateReceipt(updatedSale);
                    setSelectedSaleForPartials(updatedSale);
                    setNewPartialAmount('');
                    setNewPartialNotes('');
                    onShowNotification('Pagamento registrado e lançado no Fluxo de Caixa!', 'success');
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-xs active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Confirmar Recebimento</span>
                </button>
              </div>

              {/* History List */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-gray-400 tracking-wider">
                  Histórico de Parcelas / Entradas
                </h4>
                {(!selectedSaleForPartials.partialPayments || selectedSaleForPartials.partialPayments.length === 0) ? (
                  <div className="text-center py-6 text-gray-400 text-[11px] border border-dashed border-gray-200 dark:border-zinc-800 rounded-2xl">
                    Nenhum pagamento individual registrado ainda.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[25vh] overflow-y-auto pr-1">
                    {selectedSaleForPartials.partialPayments.map((p, idx) => {
                      const isClosed = isPaymentClosed(p);
                      return (
                        <div key={p.id || idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-zinc-950/40 rounded-xl border border-slate-100 dark:border-zinc-800">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-emerald-600">{formatCurrency(p.amount)}</span>
                              <span className="text-[9px] bg-slate-200/60 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-gray-500 font-semibold uppercase">
                                {getPaymentMethodName(p.paymentMethod)}
                              </span>
                              {isClosed && (
                                <span className="inline-flex items-center gap-0.5 text-[8px] bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold px-1.5 py-0.5 rounded">
                                  <Lock className="w-2.5 h-2.5" /> Fechamento de Caixa
                                </span>
                              )}
                              {p.employeeName && (
                                <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-medium">
                                  • por {p.employeeName}
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-gray-400 font-medium mt-0.5">
                              Data: {formatDateBR(p.date)} {p.notes && `• Obs: ${p.notes}`}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isPaymentClosed(p)) {
                                onShowNotification('Este recebimento já faz parte de um fechamento de caixa e não pode ser excluído.', 'error');
                                return;
                              }
                              const updatedPartials = (selectedSaleForPartials.partialPayments || []).filter(item => item.id !== p.id);
                              const totalPaid = updatedPartials.reduce((sum, item) => sum + item.amount, 0);
                              const isFullyPaid = (selectedSaleForPartials.amount - totalPaid) <= 0.009;
                              const updatedSale: Receipt = {
                                ...selectedSaleForPartials,
                                partialPayments: updatedPartials,
                                status: isFullyPaid ? 'paid' : 'pending'
                              };
                              onUpdateReceipt(updatedSale);
                              setSelectedSaleForPartials(updatedSale);
                              onShowNotification('Pagamento removido do histórico!', 'success');
                            }}
                            className={`p-1 rounded-lg cursor-pointer transition-colors ${
                              isClosed
                                ? 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800'
                                : 'hover:bg-rose-50 text-rose-500 hover:text-rose-700'
                            }`}
                            title={isClosed ? "Recebimento protegido por fechamento de caixa" : "Remover Pagamento"}
                          >
                            {isClosed ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSaleForPartials(null)}
                className="px-5 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registration/Edit Form Drawer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex justify-end z-50">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-lg h-full flex flex-col shadow-2xl animate-slide-left border-l border-slate-100 dark:border-zinc-800">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50 dark:bg-zinc-950">
              <div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100">
                  {editingReceiptData ? 'Editar Venda de Equipamento' : 'Registrar Venda de Equipamento'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Termo de garantia de 90d, controle financeiro a prazo e cálculo de lucro.
                </p>
              </div>
              <button
                onClick={handleCloseForm}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Form body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 p-4 rounded-xl flex items-start gap-3">
                <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Garantia Legal CDC Inclusa</h4>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 leading-relaxed mt-0.5">
                    O CDC (Art. 26) garante 90 dias para seminovos e reutilizados. O certificado será anexado ao comprovante.
                  </p>
                </div>
              </div>

              {/* Client Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1">
                  Cliente <span className="text-red-500">*</span>
                </label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 text-slate-700 dark:text-zinc-100"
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
                <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1">
                  Técnico / Responsável pela Venda
                </label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 text-slate-700 dark:text-zinc-100"
                >
                  <option value="">Emitir como Empresa</option>
                  {employees
                    .filter(emp => emp.companyId === activeCompanyId)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role || 'Funcionário'})
                      </option>
                    ))}
                </select>
              </div>

              {/* Sequential Code and Date */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                    Número do Documento
                  </label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm font-mono text-slate-700 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                    Data da Venda
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Equipment Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1">
                  Equipamento Vendido <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ex: Ar Condicionado Split 12000 BTUs Consul"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                />
              </div>

              {/* Equipment serial number and Condition */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                    Número de Série / ID
                  </label>
                  <input
                    type="text"
                    placeholder="S/N ou Código"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm font-mono text-slate-700 dark:text-zinc-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                    Estado do Equipamento
                  </label>
                  <select
                    value={equipmentCondition}
                    onChange={(e) => setEquipmentCondition(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                  >
                    <option value="Excelente">Excelente / Seminovos</option>
                    <option value="Muito Bom">Muito Bom</option>
                    <option value="Bom">Bom / Sinais de Uso</option>
                    <option value="Recondicionado">Recondicionado / Revisado</option>
                  </select>
                </div>
              </div>

              {/* Section: Price & Financial Options */}
              <div className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-4">
                <h3 className="text-xs font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-500" /> Valor da Venda e Condições de Pagamento
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase">
                      Valor de Venda (R$) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm font-bold text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-400 uppercase">
                      Forma de Pagamento
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                    >
                      <option value="pix">PIX</option>
                      <option value="money">Dinheiro em Espécie</option>
                      <option value="credit">Cartão de Crédito</option>
                      <option value="debit">Cartão de Débito</option>
                      <option value="transfer">Transferência / TED</option>
                      <option value="fiado">Fiado / Venda a Prazo</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Entrada (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={downPayment}
                      onChange={(e) => setDownPayment(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Próximo Vencimento</label>
                    <input
                      type="date"
                      value={nextDueDate}
                      onChange={(e) => setNextDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Situação Inicial</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ReceiptStatus)}
                      className="w-full px-2 py-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-semibold text-slate-800 dark:text-zinc-100"
                    >
                      <option value="paid">Totalmente Quitada</option>
                      <option value="pending">Pendente / Saldo a Receber</option>
                    </select>
                  </div>
                </div>

                {/* Installments Breakdown Option */}
                <div className="bg-white dark:bg-zinc-900 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 uppercase">
                      Parcelamento
                    </label>
                    {installments > 1 && (() => {
                      const plan = calculateInstallmentPlan(formAmountNum, formDownNum, installments);
                      return (
                        <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                          {installments}x de {formatCurrency(plan.installmentAmount)}
                          {formDownNum > 0 && ` (Entrada: ${formatCurrency(formDownNum)} | Saldo: ${formatCurrency(plan.financedBalance)})`}
                        </span>
                      );
                    })()}
                  </div>
                  <select
                    value={installments}
                    onChange={(e) => setInstallments(parseInt(e.target.value, 10))}
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-zinc-100"
                  >
                    <option value={1}>1x (À vista)</option>
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => (
                      <option key={n} value={n}>{n}x parcelado</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Section: Cost & Profit Margin Analysis */}
              <div className="bg-indigo-50/50 dark:bg-indigo-950/30 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/50 space-y-3">
                <h3 className="text-xs font-black uppercase text-indigo-900 dark:text-indigo-300 tracking-wider flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Formação de Preço e Lucro
                </h3>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Custo de Compra</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="R$ 0,00"
                      value={purchasePrice}
                      onChange={(e) => setPurchasePrice(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Custo de Reparo</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="R$ 0,00"
                      value={repairCost}
                      onChange={(e) => setRepairCost(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">Custos Extras</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="R$ 0,00"
                      value={additionalCosts}
                      onChange={(e) => setAdditionalCosts(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100"
                    />
                  </div>
                </div>

                {/* Real-time DRE Display */}
                <div className="bg-white dark:bg-zinc-900 p-3 rounded-xl border border-indigo-100 dark:border-zinc-800 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <span className="block text-[8px] font-black text-slate-400 uppercase">Custo Total</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">{formatCurrency(formTotalCost)}</span>
                  </div>
                  <div>
                    <span className="block text-[8px] font-black text-indigo-500 uppercase">Lucro Bruto</span>
                    <span className={`text-xs font-extrabold ${formGrossProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(formGrossProfit)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[8px] font-black text-slate-400 uppercase">Margem %</span>
                    <span className={`text-xs font-black ${
                      formMarginPercent >= 20 ? 'text-emerald-600' : formMarginPercent > 0 ? 'text-amber-600' : 'text-rose-600'
                    }`}>
                      {formMarginPercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* General details and observations */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                  Descrição / Acessórios Inclusos
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Acompanha controle remoto novo, pilhas e manual de instruções."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                ></textarea>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-zinc-300 uppercase tracking-wider">
                  Observações de Garantia / Notas Internas
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Aparelho revisado na bancada. Selo de garantia colado no compressor."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-sm text-slate-700 dark:text-zinc-100"
                ></textarea>
              </div>
            </form>

            {/* Footer Buttons */}
            <div className="p-6 border-t border-slate-100 dark:border-zinc-800 flex gap-3 bg-slate-50 dark:bg-zinc-950">
              <button
                type="button"
                onClick={handleCloseForm}
                className="flex-1 py-2.5 border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 text-slate-500 font-bold rounded-xl text-sm transition-colors cursor-pointer"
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
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl max-w-sm w-full mx-4 shadow-xl border border-slate-100 dark:border-zinc-800 text-center animate-scale-up">
            <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-800 dark:text-zinc-100">Confirmar Exclusão?</h3>
            <p className="text-slate-500 dark:text-zinc-400 text-sm mt-1">
              Esta ação excluirá permanentemente o registro de venda e termo de garantia. Deseja prosseguir?
            </p>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setReceiptToDelete(null)}
                className="flex-1 py-2 px-4 border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 text-slate-600 dark:text-zinc-300 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  onDeleteReceipt(receiptToDelete);
                  setReceiptToDelete(null);
                  onShowNotification('Venda excluída com sucesso.', 'success');
                }}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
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
          <div className="bg-white dark:bg-zinc-900 rounded-2xl max-w-xl w-full mx-4 shadow-xl border border-slate-100 dark:border-zinc-800 flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-zinc-800 flex justify-between items-center bg-slate-50 dark:bg-zinc-950">
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                  <Send className="w-4.5 h-4.5 text-emerald-500" /> Enviar via WhatsApp Web
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">O texto foi copiado para a área de transferência.</p>
              </div>
              <button
                onClick={() => setWhatsappCopyState(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="bg-emerald-50 dark:bg-emerald-950/50 p-4 rounded-xl text-xs leading-relaxed text-emerald-800 dark:text-emerald-300 font-mono whitespace-pre-wrap max-h-48 overflow-y-auto border border-emerald-100 dark:border-emerald-900/50">
                {whatsappCopyState.parsedMsg}
              </div>

              <div className="space-y-2.5">
                {whatsappCopyState.phones.map((phone, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 bg-slate-50 dark:bg-zinc-950 border border-slate-100 dark:border-zinc-800 rounded-xl gap-3">
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                        {i === 0 ? 'Cliente' : 'Cópia Empresa'}
                      </span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-zinc-200">{phone.number}</span>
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

            <div className="p-4 border-t border-slate-100 dark:border-zinc-800 flex bg-slate-50 dark:bg-zinc-950 justify-end rounded-b-2xl">
              <button
                onClick={() => setWhatsappCopyState(null)}
                className="px-5 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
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
