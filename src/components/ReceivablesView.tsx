import React, { useState, useMemo } from 'react';
import { Company, Client, Receipt, Transaction, Employee, PaymentMethod, PartialPayment } from '../types';
import { 
  formatCurrency, formatDateBR, getPaymentMethodName,
  calculateInstallmentPlan, getDerivedFinancialStatus,
  validatePaymentAgainstBalance, isPaymentClosed, FinancialStatusInfo
} from '../utils';
import { 
  DollarSign, Search, Filter, Calendar, Clock, AlertTriangle, 
  CheckCircle2, Plus, ArrowRight, User, Package, Wrench, FileText, 
  Tag, ChevronDown, ChevronUp, Lock, Trash2, Check, X, ShieldAlert,
  CreditCard, Sparkles, AlertCircle, Phone, Smartphone
} from 'lucide-react';

export interface ReceivableItem {
  id: string;
  sourceType: 'receipt' | 'used_sale' | 'service_order' | 'technical_visit' | 'manual';
  originLabel: 'OS' | 'VENDA DE USADO' | 'VISITA TÉCNICA' | 'RECIBO / SERVIÇO' | 'LANÇAMENTO MANUAL';
  documentNumber?: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  equipmentOrDescription: string;
  totalAmount: number;
  totalReceived: number;
  balanceDue: number;
  installmentsCount: number;
  installmentAmount: number;
  remainingInstallmentsCount: number;
  nextDueDate?: string;
  paymentMethod: PaymentMethod;
  finStatus: FinancialStatusInfo;
  createdAt: string;
  rawReceipt?: Receipt;
  rawTransaction?: Transaction;
  partialPayments: PartialPayment[];
}

interface ReceivablesViewProps {
  receipts: Receipt[];
  transactions: Transaction[];
  clients: Client[];
  companies: Company[];
  employees?: Employee[];
  activeCompanyId: string;
  onUpdateReceipt?: (rec: Receipt) => Promise<void>;
  onUpdateTransaction?: (tx: Transaction) => Promise<void>;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function ReceivablesView({
  receipts,
  transactions,
  clients,
  companies,
  employees = [],
  activeCompanyId,
  onUpdateReceipt,
  onUpdateTransaction,
  onShowNotification
}: ReceivablesViewProps) {
  // Filters and search state
  const [searchTerm, setSearchTerm] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'overdue' | 'today' | 'next7' | 'this_month'>('all');
  
  // Expanded item cards for parcelas/history
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});

  // Payment registration modal state
  const [paymentModalItem, setPaymentModalItem] = useState<ReceivableItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pix');
  const [payEmployeeId, setPayEmployeeId] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  const todayStr = useMemo(() => new Date().toISOString().substring(0, 10), []);

  // 1. Derive open receivable items strictly from existing receipts and manual pending incomes
  const allReceivables = useMemo<ReceivableItem[]>(() => {
    const items: ReceivableItem[] = [];

    // A. Company Receipts (Sales, OS, Technical Visits, etc.)
    const companyReceipts = receipts.filter(
      r => r.companyId === activeCompanyId && r.type !== 'budget' && !r.deleted
    );

    companyReceipts.forEach(rec => {
      const partials = rec.partialPayments || [];
      const totalReceived = partials.length > 0
        ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
        : (rec.status === 'paid' ? rec.amount : (rec.downPayment || 0));

      const finStatus = getDerivedFinancialStatus(rec.amount, totalReceived, rec.nextDueDate || rec.dueDate || rec.date);
      const balanceDue = finStatus.balanceDue;

      // EXCLUDE visually items with zero or negative balance (fully settled / quitada)
      if (balanceDue <= 0.009) {
        return;
      }

      const client = clients.find(c => c.id === rec.clientId);
      const clientName = client?.name || rec.clientName || 'Cliente não identificado';
      const clientPhone = client?.phone || rec.clientPhone;

      let originLabel: ReceivableItem['originLabel'] = 'RECIBO / SERVIÇO';
      let sourceType: ReceivableItem['sourceType'] = 'receipt';

      if (rec.type === 'used_sale') {
        originLabel = 'VENDA DE USADO';
        sourceType = 'used_sale';
      } else if (rec.receiptNumber?.startsWith('OS-') || (rec.description && rec.description.toLowerCase().includes('ordem de serviço'))) {
        originLabel = 'OS';
        sourceType = 'service_order';
      } else if (rec.receiptNumber?.startsWith('VT-') || (rec.description && rec.description.toLowerCase().includes('visita'))) {
        originLabel = 'VISITA TÉCNICA';
        sourceType = 'technical_visit';
      }

      const equipDesc = rec.equipment || rec.description || 'Serviço / Venda Realizada';

      const installmentsCount = rec.installments || 1;
      const downPayment = rec.downPayment || 0;
      const plan = calculateInstallmentPlan(rec.amount, downPayment, installmentsCount);

      const remainingInstallmentsCount = (installmentsCount > 1 && plan.installmentAmount > 0)
        ? Math.max(1, Math.ceil((balanceDue - 0.001) / plan.installmentAmount))
        : 1;

      items.push({
        id: `rec-${rec.id}`,
        sourceType,
        originLabel,
        documentNumber: rec.receiptNumber || rec.id,
        clientId: rec.clientId,
        clientName,
        clientPhone,
        equipmentOrDescription: equipDesc,
        totalAmount: rec.amount,
        totalReceived: finStatus.totalReceived,
        balanceDue,
        installmentsCount,
        installmentAmount: plan.installmentAmount,
        remainingInstallmentsCount,
        nextDueDate: rec.nextDueDate || rec.dueDate || rec.date,
        paymentMethod: rec.paymentMethod || 'pix',
        finStatus,
        createdAt: rec.createdAt || rec.date,
        rawReceipt: rec,
        partialPayments: partials
      });
    });

    // B. Manual pending income transactions (if any not tied to receipts)
    const manualPendingIncomes = transactions.filter(
      t => t.companyId === activeCompanyId && t.type === 'income' && t.status === 'pending' && !t.deleted && !t.referenceId
    );

    manualPendingIncomes.forEach(tx => {
      const balanceDue = tx.amount;
      if (balanceDue <= 0.009) return;

      const finStatus = getDerivedFinancialStatus(tx.amount, 0, tx.date);

      items.push({
        id: `tx-${tx.id}`,
        sourceType: 'manual',
        originLabel: 'LANÇAMENTO MANUAL',
        documentNumber: tx.id.substring(0, 8).toUpperCase(),
        clientName: tx.description ? tx.description.split('-')[0].trim() : 'Lançamento Manual',
        equipmentOrDescription: tx.description || tx.category || 'Receita Pendente',
        totalAmount: tx.amount,
        totalReceived: 0,
        balanceDue,
        installmentsCount: 1,
        installmentAmount: tx.amount,
        remainingInstallmentsCount: 1,
        nextDueDate: tx.date,
        paymentMethod: tx.paymentMethod || 'pix',
        finStatus,
        createdAt: tx.createdAt || tx.date,
        rawTransaction: tx,
        partialPayments: []
      });
    });

    // 5. PRIORIZAÇÃO OBRIGATÓRIA:
    // 1. EM ATRASO
    // 2. Vence hoje
    // 3. Próximo vencimento mais próximo
    // 4. Demais títulos
    return items.sort((a, b) => {
      const getPriorityScore = (item: ReceivableItem) => {
        if (item.finStatus.status === 'EM_ATRASO') return 1;
        if (item.nextDueDate && item.nextDueDate === todayStr) return 2;
        if (item.nextDueDate && item.nextDueDate > todayStr) return 3;
        return 4;
      };

      const scoreA = getPriorityScore(a);
      const scoreB = getPriorityScore(b);

      if (scoreA !== scoreB) {
        return scoreA - scoreB;
      }

      // Within same priority, sort chronologically by nextDueDate
      const dateA = a.nextDueDate || a.createdAt;
      const dateB = b.nextDueDate || b.createdAt;
      return dateA.localeCompare(dateB);
    });
  }, [receipts, transactions, clients, activeCompanyId, todayStr]);

  // 6. Metrics Summary Calculations
  const metrics = useMemo(() => {
    const today = new Date();
    const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysStr = sevenDaysFromNow.toISOString().substring(0, 10);
    const currentMonthStr = today.toISOString().substring(0, 7);

    let totalReceivable = 0;
    let overdueAmount = 0;
    let overdueCount = 0;
    let todayAmount = 0;
    let todayCount = 0;
    let next7DaysAmount = 0;
    let next7DaysCount = 0;
    let thisMonthAmount = 0;
    let thisMonthCount = 0;

    allReceivables.forEach(item => {
      totalReceivable += item.balanceDue;

      if (item.finStatus.status === 'EM_ATRASO') {
        overdueAmount += item.balanceDue;
        overdueCount++;
      }

      if (item.nextDueDate === todayStr) {
        todayAmount += item.balanceDue;
        todayCount++;
      }

      if (item.nextDueDate && item.nextDueDate >= todayStr && item.nextDueDate <= sevenDaysStr) {
        next7DaysAmount += item.balanceDue;
        next7DaysCount++;
      }

      if (item.nextDueDate && item.nextDueDate.startsWith(currentMonthStr)) {
        thisMonthAmount += item.balanceDue;
        thisMonthCount++;
      }
    });

    return {
      totalCount: allReceivables.length,
      totalReceivable,
      overdueAmount,
      overdueCount,
      todayAmount,
      todayCount,
      next7DaysAmount,
      next7DaysCount,
      thisMonthAmount,
      thisMonthCount
    };
  }, [allReceivables, todayStr]);

  // 7. Filtered items based on user selection and search query
  const filteredItems = useMemo(() => {
    const today = new Date();
    const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysStr = sevenDaysFromNow.toISOString().substring(0, 10);
    const currentMonthStr = today.toISOString().substring(0, 7);

    return allReceivables.filter(item => {
      // Quick filter
      if (quickFilter === 'overdue' && item.finStatus.status !== 'EM_ATRASO') return false;
      if (quickFilter === 'today' && item.nextDueDate !== todayStr) return false;
      if (quickFilter === 'next7') {
        if (!item.nextDueDate || item.nextDueDate < todayStr || item.nextDueDate > sevenDaysStr) return false;
      }
      if (quickFilter === 'this_month') {
        if (!item.nextDueDate || !item.nextDueDate.startsWith(currentMonthStr)) return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchClient = item.clientName.toLowerCase().includes(query);
        const matchEquip = item.equipmentOrDescription.toLowerCase().includes(query);
        const matchDoc = (item.documentNumber || '').toLowerCase().includes(query);
        const matchOrigin = item.originLabel.toLowerCase().includes(query);
        if (!matchClient && !matchEquip && !matchDoc && !matchOrigin) return false;
      }

      return true;
    });
  }, [allReceivables, quickFilter, searchTerm, todayStr]);

  // Helper for overdue days computation
  const getDueTagInfo = (dueDate?: string) => {
    if (!dueDate) return { label: 'Sem data de vencimento', isOverdue: false, isToday: false };

    if (dueDate < todayStr) {
      const dueObj = new Date(dueDate + 'T12:00:00');
      const todayObj = new Date(todayStr + 'T12:00:00');
      const diffTime = Math.abs(todayObj.getTime() - dueObj.getTime());
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      return {
        label: `${diffDays} ${diffDays === 1 ? 'dia' : 'dias'} em atraso`,
        isOverdue: true,
        isToday: false,
        days: diffDays
      };
    }

    if (dueDate === todayStr) {
      return { label: 'Vence hoje', isOverdue: false, isToday: true, days: 0 };
    }

    const dueObj = new Date(dueDate + 'T12:00:00');
    const todayObj = new Date(todayStr + 'T12:00:00');
    const diffTime = dueObj.getTime() - todayObj.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      return { label: 'Vence amanhã', isOverdue: false, isToday: false, days: 1 };
    }

    return {
      label: `Vence em ${diffDays} dias (${formatDateBR(dueDate)})`,
      isOverdue: false,
      isToday: false,
      days: diffDays
    };
  };

  const toggleExpand = (id: string) => {
    setExpandedItemIds(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Open Payment Registration Modal
  const handleOpenPaymentModal = (item: ReceivableItem) => {
    setPaymentModalItem(item);
    // Pre-fill with reasonable default: if multiple installments, suggest 1 installment amount or remaining balance
    const suggested = item.remainingInstallmentsCount > 1 && item.installmentAmount > 0 && item.installmentAmount <= item.balanceDue
      ? item.installmentAmount.toFixed(2)
      : item.balanceDue.toFixed(2);
    setPayAmount(suggested);
    setPayMethod(item.paymentMethod || 'pix');
    setPayEmployeeId('');
    setPayDate(new Date().toISOString().substring(0, 10));
    setPayNotes(item.installmentsCount > 1 ? `Parcela de ${item.clientName}` : '');
  };

  // Submit partial or full payment
  const handleConfirmPayment = async () => {
    if (!paymentModalItem) return;

    const val = parseFloat(payAmount);
    if (!val || isNaN(val) || val <= 0) {
      onShowNotification('Por favor, informe um valor válido maior que zero.', 'error');
      return;
    }

    // Safety validation against balance
    const validation = validatePaymentAgainstBalance(
      val,
      paymentModalItem.totalAmount,
      paymentModalItem.totalReceived
    );

    if (!validation.isValid) {
      onShowNotification(validation.errorMessage || 'Valor de pagamento inválido.', 'error');
      return;
    }

    setIsSubmittingPay(true);
    try {
      if (paymentModalItem.rawReceipt && onUpdateReceipt) {
        const raw = paymentModalItem.rawReceipt;
        const currentPartials = raw.partialPayments || [];
        const emp = employees.find(e => e.id === payEmployeeId);

        const newPayment: PartialPayment = {
          id: 'pp-' + Date.now(),
          amount: val,
          date: payDate,
          paymentMethod: payMethod,
          notes: payNotes.trim() || undefined,
          employeeId: emp?.id,
          employeeName: emp?.name
        };

        const updatedPartials = [...currentPartials, newPayment];
        const totalPaid = updatedPartials.reduce((sum, p) => sum + (p.amount || 0), 0);
        const isFullyPaid = (raw.amount - totalPaid) <= 0.009;

        const updatedReceipt: Receipt = {
          ...raw,
          partialPayments: updatedPartials,
          status: isFullyPaid ? 'paid' : 'pending'
        };

        await onUpdateReceipt(updatedReceipt);
        onShowNotification(
          isFullyPaid 
            ? `Recebimento registrado! Título de ${paymentModalItem.clientName} totalmente quitado.`
            : `Recebimento parcial de ${formatCurrency(val)} registrado com sucesso!`,
          'success'
        );
        setPaymentModalItem(null);
      } else if (paymentModalItem.rawTransaction && onUpdateTransaction) {
        // Manual transaction settlement
        const tx = paymentModalItem.rawTransaction;
        const updatedTx: Transaction = {
          ...tx,
          status: 'paid',
          date: payDate,
          paymentMethod: payMethod,
          description: `${tx.description || 'Receita'} (Quitado em ${formatDateBR(payDate)})`
        };
        await onUpdateTransaction(updatedTx);
        onShowNotification(`Lançamento quitado com sucesso!`, 'success');
        setPaymentModalItem(null);
      }
    } catch (err) {
      console.error('[ReceivablesView] Error registering payment:', err);
      onShowNotification('Ocorreu um erro ao processar o recebimento.', 'error');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  // Remove an open (unclosed) partial payment safely
  const handleRemovePartialPayment = async (item: ReceivableItem, payment: PartialPayment) => {
    if (!item.rawReceipt || !onUpdateReceipt) return;

    if (isPaymentClosed(payment)) {
      onShowNotification('Este recebimento já faz parte de um fechamento de caixa e não pode ser excluído.', 'error');
      return;
    }

    if (!window.confirm(`Deseja realmente remover o pagamento de ${formatCurrency(payment.amount)}?`)) {
      return;
    }

    try {
      const raw = item.rawReceipt;
      const updatedPartials = (raw.partialPayments || []).filter(p => p.id !== payment.id);
      const totalPaid = updatedPartials.reduce((sum, p) => sum + (p.amount || 0), 0);
      const isFullyPaid = (raw.amount - totalPaid) <= 0.009;

      const updatedReceipt: Receipt = {
        ...raw,
        partialPayments: updatedPartials,
        status: isFullyPaid ? 'paid' : 'pending'
      };

      await onUpdateReceipt(updatedReceipt);
      onShowNotification('Pagamento removido do histórico com sucesso!', 'success');
    } catch (err) {
      console.error('[ReceivablesView] Error removing partial payment:', err);
      onShowNotification('Erro ao remover pagamento.', 'error');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 1. TOP METRICS SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total a Receber */}
        <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
              Total a Receber
            </span>
            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <h3 className="text-lg sm:text-xl font-black text-slate-800 dark:text-zinc-100 tracking-tight">
              {formatCurrency(metrics.totalReceivable)}
            </h3>
            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500">
              {metrics.totalCount} {metrics.totalCount === 1 ? 'título' : 'títulos'}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1">
            Saldos em aberto reais de vendas e OS
          </p>
        </div>

        {/* Em Atraso */}
        <div 
          onClick={() => setQuickFilter(quickFilter === 'overdue' ? 'all' : 'overdue')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-2xs ${
            quickFilter === 'overdue'
              ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-400 ring-2 ring-rose-400/30'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
              Em Atraso
            </span>
            <div className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <h3 className="text-lg sm:text-xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
              {formatCurrency(metrics.overdueAmount)}
            </h3>
            <span className="text-[11px] font-bold text-rose-500 dark:text-rose-400/80">
              {metrics.overdueCount} {metrics.overdueCount === 1 ? 'título' : 'títulos'}
            </span>
          </div>
          <p className="text-[10px] text-rose-500/80 dark:text-rose-400/60 mt-1">
            Prioridade máxima de cobrança
          </p>
        </div>

        {/* Vence Hoje */}
        <div 
          onClick={() => setQuickFilter(quickFilter === 'today' ? 'all' : 'today')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-2xs ${
            quickFilter === 'today'
              ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-400 ring-2 ring-amber-400/30'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              Vence Hoje
            </span>
            <div className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <h3 className="text-lg sm:text-xl font-black text-amber-700 dark:text-amber-400 tracking-tight">
              {formatCurrency(metrics.todayAmount)}
            </h3>
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400/80">
              {metrics.todayCount} {metrics.todayCount === 1 ? 'título' : 'títulos'}
            </span>
          </div>
          <p className="text-[10px] text-amber-600/80 dark:text-amber-400/60 mt-1">
            Agendados para o dia de hoje
          </p>
        </div>

        {/* Próximos 7 Dias */}
        <div 
          onClick={() => setQuickFilter(quickFilter === 'next7' ? 'all' : 'next7')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-2xs ${
            quickFilter === 'next7'
              ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-400 ring-2 ring-indigo-400/30'
              : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
              Próximos 7 Dias
            </span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <h3 className="text-lg sm:text-xl font-black text-indigo-700 dark:text-indigo-400 tracking-tight">
              {formatCurrency(metrics.next7DaysAmount)}
            </h3>
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400/80">
              {metrics.next7DaysCount} {metrics.next7DaysCount === 1 ? 'título' : 'títulos'}
            </span>
          </div>
          <p className="text-[10px] text-indigo-600/80 dark:text-indigo-400/60 mt-1">
            Previsão da semana corrente
          </p>
        </div>
      </div>

      {/* 2. SEARCH & QUICK FILTER BAR */}
      <div className="bg-white dark:bg-zinc-900 p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por cliente, equipamento, nº OS, recibo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 transition-colors"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              onClick={() => setQuickFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                quickFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-200'
              }`}
            >
              Todos ({allReceivables.length})
            </button>
            <button
              onClick={() => setQuickFilter('overdue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                quickFilter === 'overdue'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
              }`}
            >
              Em Atraso ({metrics.overdueCount})
            </button>
            <button
              onClick={() => setQuickFilter('today')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                quickFilter === 'today'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
              }`}
            >
              Vence Hoje ({metrics.todayCount})
            </button>
            <button
              onClick={() => setQuickFilter('next7')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                quickFilter === 'next7'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100'
              }`}
            >
              Próximos 7 Dias ({metrics.next7DaysCount})
            </button>
            <button
              onClick={() => setQuickFilter('this_month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                quickFilter === 'this_month'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
              }`}
            >
              Este Mês ({metrics.thisMonthCount})
            </button>
          </div>
        </div>
      </div>

      {/* 3. RECEIVABLES LIST */}
      {filteredItems.length === 0 ? (
        /* Empty State */
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-8 sm:p-12 text-center shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800 dark:text-zinc-100">
              Nenhum valor pendente no momento.
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
              Todas as vendas e serviços estão em dia e com recebimentos quitados.
            </p>
          </div>
          {quickFilter !== 'all' && (
            <button
              onClick={() => setQuickFilter('all')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer pt-2"
            >
              <Filter className="w-3.5 h-3.5" />
              Limpar filtros aplicados
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map(item => {
            const dueInfo = getDueTagInfo(item.nextDueDate);
            const isExpanded = !!expandedItemIds[item.id];
            const hasPartialsOrInstallments = item.partialPayments.length > 0 || item.installmentsCount > 1;

            return (
              <div 
                key={item.id}
                className={`bg-white dark:bg-zinc-900 rounded-xl border transition-all shadow-2xs overflow-hidden ${
                  dueInfo.isOverdue 
                    ? 'border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/20' 
                    : dueInfo.isToday 
                    ? 'border-amber-300 dark:border-amber-900/60'
                    : 'border-slate-200 dark:border-zinc-800'
                }`}
              >
                {/* Main Card Header / Body */}
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                    
                    {/* Left Column: Client, Equipment, Origin Badge */}
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Origin Pill */}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                          {item.originLabel}
                        </span>

                        {/* Document Number */}
                        {item.documentNumber && (
                          <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-zinc-400">
                            #{item.documentNumber}
                          </span>
                        )}

                        {/* Derived Financial Status Pill */}
                        {item.finStatus.status === 'EM_ATRASO' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
                            <AlertTriangle className="w-2.5 h-2.5" /> EM ATRASO
                          </span>
                        ) : item.finStatus.status === 'PARCIALMENTE_PAGA' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900">
                            <Clock className="w-2.5 h-2.5" /> PARCIALMENTE PAGA
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900">
                            <Clock className="w-2.5 h-2.5" /> A RECEBER
                          </span>
                        )}

                        {/* Due Date Relative Badge */}
                        {dueInfo.isOverdue ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-600 dark:text-rose-400 bg-rose-100/80 dark:bg-rose-950/80 px-2 py-0.5 rounded-md">
                            ⚠️ {dueInfo.label}
                          </span>
                        ) : dueInfo.isToday ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-md">
                            ⏰ {dueInfo.label}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                            📅 {dueInfo.label}
                          </span>
                        )}
                      </div>

                      {/* Client Name & Phone */}
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm sm:text-base font-bold text-slate-800 dark:text-zinc-100 truncate">
                          {item.clientName}
                        </h4>
                        {item.clientPhone && (
                          <span className="text-xs text-slate-400 dark:text-zinc-500 font-mono">
                            • {item.clientPhone}
                          </span>
                        )}
                      </div>

                      {/* Equipment or Description */}
                      <p className="text-xs text-slate-600 dark:text-zinc-300 line-clamp-1">
                        {item.equipmentOrDescription}
                      </p>

                      {/* Payment Details info (Forma de pagamento, parcelas restantes) */}
                      <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                        <span className="flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-slate-400" />
                          {getPaymentMethodName(item.paymentMethod)}
                        </span>

                        {item.installmentsCount > 1 && (
                          <span className="font-medium text-indigo-600 dark:text-indigo-400">
                            • {item.remainingInstallmentsCount} de {item.installmentsCount} parcelas restantes
                            {item.installmentAmount > 0 && ` (${formatCurrency(item.installmentAmount)}/mês)`}
                          </span>
                        )}

                        <span>
                          • Total: <strong className="text-slate-700 dark:text-zinc-200">{formatCurrency(item.totalAmount)}</strong>
                        </span>

                        {item.totalReceived > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            • Já recebido: {formatCurrency(item.totalReceived)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right Column: Balance Highlight & Action Button */}
                    <div className="flex items-center sm:items-end justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-zinc-800">
                      {/* Saldo a Receber */}
                      <div className="text-left lg:text-right">
                        <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Saldo a Receber
                        </span>
                        <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                          {formatCurrency(item.balanceDue)}
                        </span>
                      </div>

                      {/* Buttons */}
                      <div className="flex items-center gap-2">
                        {/* Expand Details/Installments */}
                        {hasPartialsOrInstallments && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(item.id)}
                            className="p-2 sm:px-2.5 sm:py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                            title="Ver parcelas e histórico de pagamentos"
                          >
                            <span className="hidden sm:inline">Histórico / Parcelas</span>
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        )}

                        {/* Primary Action: Registrar Recebimento */}
                        <button
                          type="button"
                          onClick={() => handleOpenPaymentModal(item)}
                          className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs transition-all shadow-xs cursor-pointer active:scale-95 whitespace-nowrap min-h-[38px]"
                        >
                          <Plus className="w-4 h-4 stroke-[3px]" />
                          <span>Registrar Recebimento</span>
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Expanded Details Section: Installments & Chronological History */}
                {isExpanded && (
                  <div className="bg-slate-50 dark:bg-zinc-950/60 border-t border-slate-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-indigo-600" />
                        Histórico de Recebimentos e Parcelas
                      </h5>
                      <span className="text-[10px] text-slate-400">
                        {item.partialPayments.length} baixa(s) efetuada(s)
                      </span>
                    </div>

                    {/* Chronological List of Paid Partials */}
                    {item.partialPayments.length > 0 ? (
                      <div className="space-y-1.5">
                        {item.partialPayments.map((p, pIdx) => {
                          const closed = isPaymentClosed(p);
                          return (
                            <div 
                              key={p.id || pIdx} 
                              className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="font-black text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(p.amount)}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                                  {getPaymentMethodName(p.paymentMethod)}
                                </span>
                                <span className="text-slate-500 dark:text-zinc-400 text-[10px]">
                                  Data: {formatDateBR(p.date)}
                                </span>
                                {p.employeeName && (
                                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">
                                    • recebido por {p.employeeName}
                                  </span>
                                )}
                                {p.notes && (
                                  <span className="text-[10px] text-slate-400 italic">
                                    ({p.notes})
                                  </span>
                                )}
                                {closed && (
                                  <span className="inline-flex items-center gap-0.5 text-[8px] bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-bold px-1.5 py-0.5 rounded">
                                    <Lock className="w-2.5 h-2.5" /> Fechamento de Caixa
                                  </span>
                                )}
                              </div>

                              {/* Remove Payment Button (Protected if closed) */}
                              <button
                                type="button"
                                onClick={() => handleRemovePartialPayment(item, p)}
                                className={`p-1 rounded-md transition-colors ${
                                  closed 
                                    ? 'text-slate-300 dark:text-zinc-700 cursor-not-allowed'
                                    : 'text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer'
                                }`}
                                title={closed ? "Este recebimento faz parte de um fechamento de caixa e não pode ser excluído." : "Remover este recebimento"}
                              >
                                {closed ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Trash2 className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 dark:text-zinc-500 italic">
                        Nenhum pagamento parcial ou entrada foi registrado até o momento.
                      </p>
                    )}

                    {/* Future installments breakdown if configured */}
                    {item.installmentsCount > 1 && (
                      <div className="pt-2 border-t border-slate-200 dark:border-zinc-800/80">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">
                          Plano de Parcelamento ({item.installmentsCount}x de {formatCurrency(item.installmentAmount)})
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center text-[10px]">
                          <div className="bg-white dark:bg-zinc-900 p-2 rounded border border-slate-200 dark:border-zinc-800">
                            <span className="text-slate-400 block">Total Venda</span>
                            <span className="font-bold text-slate-700 dark:text-zinc-200">{formatCurrency(item.totalAmount)}</span>
                          </div>
                          <div className="bg-white dark:bg-zinc-900 p-2 rounded border border-slate-200 dark:border-zinc-800">
                            <span className="text-slate-400 block">Total Recebido</span>
                            <span className="font-bold text-emerald-600">{formatCurrency(item.totalReceived)}</span>
                          </div>
                          <div className="bg-white dark:bg-zinc-900 p-2 rounded border border-slate-200 dark:border-zinc-800">
                            <span className="text-slate-400 block">Saldo Pendente</span>
                            <span className="font-bold text-rose-600">{formatCurrency(item.balanceDue)}</span>
                          </div>
                          <div className="bg-white dark:bg-zinc-900 p-2 rounded border border-slate-200 dark:border-zinc-800">
                            <span className="text-slate-400 block">Próximo Vcto</span>
                            <span className="font-bold text-indigo-600">{formatDateBR(item.nextDueDate || item.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

      {/* 4. PAYMENT REGISTRATION MODAL */}
      {paymentModalItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden animate-scale-up">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block truncate">
                  {paymentModalItem.originLabel} #{paymentModalItem.documentNumber}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Registrar Recebimento
                </h3>
                <p className="text-xs text-slate-300 truncate">
                  {paymentModalItem.clientName} • {paymentModalItem.equipmentOrDescription}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Balance Overview Banner */}
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/40 p-3 sm:p-4 shrink-0">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase block">Valor Total</span>
                  <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-zinc-200">
                    {formatCurrency(paymentModalItem.totalAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase block">Já Recebido</span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-600">
                    {formatCurrency(paymentModalItem.totalReceived)}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] sm:text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase block">Saldo Pendente</span>
                  <span className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(paymentModalItem.balanceDue)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Form */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              
              {/* Payment Amount Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                    Valor a Receber (R$) <span className="text-rose-500">*</span>
                  </label>
                  {/* Quick Shortcut: Quitar Total */}
                  <button
                    type="button"
                    onClick={() => setPayAmount(paymentModalItem.balanceDue.toFixed(2))}
                    className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    Quitar Saldo Total ({formatCurrency(paymentModalItem.balanceDue)})
                  </button>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">R$</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    max={paymentModalItem.balanceDue}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full pl-10 pr-3 py-2.5 text-base font-black bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-emerald-500 font-mono"
                    autoFocus
                  />
                </div>
                {/* Visual feedback if exceeding */}
                {parseFloat(payAmount) > paymentModalItem.balanceDue + 0.009 && (
                  <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3 h-3" />
                    O valor informado é maior que o saldo restante de {formatCurrency(paymentModalItem.balanceDue)}.
                  </p>
                )}
              </div>

              {/* Form Grid: Method, Date, Collector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Method */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                    Forma de Pagamento
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-slate-800 dark:text-zinc-200 focus:outline-hidden focus:border-emerald-500 cursor-pointer min-h-[42px]"
                  >
                    <option value="pix">PIX</option>
                    <option value="money">Dinheiro</option>
                    <option value="credit">Cartão de Crédito</option>
                    <option value="debit">Cartão de Débito</option>
                    <option value="transfer">Transferência Bancária</option>
                  </select>
                </div>

                {/* Date */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                    Data do Recebimento
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-slate-800 dark:text-zinc-200 focus:outline-hidden focus:border-emerald-500 min-h-[42px] font-mono"
                  />
                </div>

                {/* Responsible Employee */}
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                    Responsável pelo Recebimento (opcional)
                  </label>
                  <select
                    value={payEmployeeId}
                    onChange={(e) => setPayEmployeeId(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-slate-800 dark:text-zinc-200 focus:outline-hidden focus:border-emerald-500 cursor-pointer min-h-[42px]"
                  >
                    <option value="">Empresa / Usuário Logado</option>
                    {employees
                      .filter(emp => emp.companyId === activeCompanyId)
                      .map(emp => (
                        <option key={emp.id} value={emp.id}>{emp.name}</option>
                      ))}
                  </select>
                </div>

                {/* Notes */}
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                    Observações / Anotação (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Parcela 2/3, Comprovante enviado no WhatsApp, etc."
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    className="w-full bg-white dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 text-xs text-slate-800 dark:text-zinc-200 focus:outline-hidden focus:border-emerald-500 min-h-[42px]"
                  />
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 dark:bg-zinc-950 p-4 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaymentModalItem(null)}
                disabled={isSubmittingPay}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer min-h-[42px]"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleConfirmPayment}
                disabled={isSubmittingPay || parseFloat(payAmount) <= 0 || parseFloat(payAmount) > paymentModalItem.balanceDue + 0.009}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all shadow-xs cursor-pointer active:scale-95 min-h-[42px]"
              >
                <Check className="w-4 h-4 stroke-[3px]" />
                <span>{isSubmittingPay ? 'Salvando...' : 'Confirmar Recebimento'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
