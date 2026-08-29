import React, { useState, useEffect, useMemo } from 'react';
import { Company, Client, Receipt, Transaction, PaymentMethod, Employee } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName, getDerivedFinancialStatus, calculateInstallmentPlan } from '../utils';
import ReceivablesView from './ReceivablesView';
import FinancialHeader from './FinancialHeader';
import FinancialSummaryCards from './FinancialSummaryCards';
import FinancialAttentionPanel from './FinancialAttentionPanel';
import RecentTransactionsList from './RecentTransactionsList';
import { 
  TrendingUp, TrendingDown, DollarSign, Calendar, Filter, Plus, Edit2, Trash2, 
  Download, Search, FileSpreadsheet, X, Check, Clock, AlertCircle, RefreshCw,
  Users, Percent, FileText, CheckSquare, Square, Share2, Settings, Zap, Hand, Sliders,
  Eye, EyeOff, ChevronDown, ChevronUp, ShieldCheck, CheckCircle2, Info, Landmark, ArrowRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

interface CashFlowProps {
  companies: Company[];
  clients: Client[];
  receipts: Receipt[];
  transactions: Transaction[];
  activeCompanyId: string;
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateTransaction: (tx: Transaction) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  employees?: Employee[];
  onUpdateReceipt?: (rec: Receipt) => Promise<void>;
  onDeleteReceipt?: (id: string) => Promise<void> | void;
  onBatchClose?: (updatedTxs: Transaction[], updatedRecs: Receipt[], closureId: string) => Promise<void>;
}

const COMMON_CATEGORIES = [
  { value: 'Serviços', label: 'Serviços' },
  { value: 'Venda de Equipamento', label: 'Venda de Equipamento' },
  { value: 'Peças', label: 'Peças / Peças de Reposição' },
  { value: 'Aluguel', label: 'Aluguel de Oficina' },
  { value: 'Energia / Água', label: 'Energia / Água' },
  { value: 'Telefone / Internet', label: 'Telefone / Internet' },
  { value: 'Salários', label: 'Salários / Pró-labore' },
  { value: 'Combustível', label: 'Combustível / Manutenção de Veículo' },
  { value: 'Marketing', label: 'Marketing / Panfletos' },
  { value: 'Impostos', label: 'Impostos / Taxas MEI' },
  { value: 'Outros', label: 'Outras Entradas / Saídas' }
];

export default function CashFlow({
  companies,
  clients,
  receipts,
  transactions,
  activeCompanyId,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onShowNotification,
  employees = [],
  onUpdateReceipt,
  onDeleteReceipt,
  onBatchClose,
}: CashFlowProps) {
  // Filters State
  const [selectedPeriod, setSelectedPeriod] = useState<'weekly' | 'month' | 'last30' | 'year' | 'all'>('weekly');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'pending'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showClosed, setShowClosed] = useState(false);

  // Helper to calculate weekly period based on preferred closure weekday
  const getWeeklyDates = (dayStr: string = '6') => {
    const closureDayNum = parseInt(dayStr, 10);
    const d = new Date();
    const currentDay = d.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    
    // Calculate days back to the start of the week
    const daysToSubtract = currentDay === closureDayNum ? 7 : ((currentDay - closureDayNum + 7) % 7);
    
    const startDayObj = new Date(d);
    startDayObj.setDate(d.getDate() - daysToSubtract);
    
    const endDayObj = new Date(startDayObj);
    endDayObj.setDate(startDayObj.getDate() + 6);
    
    const formatLocalDate = (dateObj: Date) => {
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    return {
      startStr: formatLocalDate(startDayObj),
      endStr: formatLocalDate(endDayObj),
    };
  };

  const { startStr: weeklyStart, endStr: weeklyEnd } = getWeeklyDates();

  const formatDDMM = (dateStr: string) => {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}`;
  };

  const weeklyLabel = `Fechamento Semanal (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`;

  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Form Fields state
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().substring(0, 10));
  const [txCategory, setTxCategory] = useState('Outros');
  const [txDescription, setTxDescription] = useState('');
  const [txPaymentMethod, setTxPaymentMethod] = useState<PaymentMethod>('pix');
  const [txStatus, setTxStatus] = useState<'paid' | 'pending'>('paid');

  const activeCompany = companies.find(c => c.id === activeCompanyId);

  // 1. DYNAMIC INTEGRATION: Derive virtual transactions from active Receipts and Used Sales
  // We only include receipts & sales that are linked to this active company
  const companyReceiptsAndSales = receipts.filter(r => r.companyId === activeCompanyId && r.type !== 'budget' && !r.deleted);

  const virtualTransactions: Transaction[] = [];
  
  companyReceiptsAndSales.forEach(rec => {
    const client = clients.find(c => c.id === rec.clientId);
    const clientDisplay = client ? ` - ${client.name}` : '';
    
    // Determine category based on receipt type
    let category = 'Serviços';
    let type: 'income' | 'expense' = 'income';
    let desc = rec.description || `Serviço prestado${clientDisplay}`;

    if (rec.type === 'used_sale') {
      category = 'Venda de Equipamento';
      desc = `Venda de Equipamento: ${rec.equipment || 'Equipamento Usado'}${clientDisplay}`;
    }

    const partials = rec.partialPayments || [];
    const hasPartials = partials.length > 0;

    if (hasPartials || rec.paymentMethod === 'fiado') {
      const totalPaid = partials.reduce((sum, p) => sum + (p.amount || 0), 0);
      const remaining = Math.max(0, rec.amount - totalPaid);

      // 1. Add each partial payment as a settled income transaction
      partials.forEach((pp, idx) => {
        const isClosed = (typeof pp.closed === 'boolean' ? pp.closed : rec.closed) ?? false;
        const closureId = pp.closureId || (isClosed ? rec.closureId : undefined);
        virtualTransactions.push({
          id: `virtual-${rec.id}-pp-${pp.id || idx}`,
          companyId: rec.companyId,
          type,
          amount: pp.amount,
          date: pp.date,
          category: rec.type === 'used_sale' ? 'Venda de Equipamento (Recebimento Parcial)' : `${category} (Recebimento Parcial)`,
          description: `${desc} (Parcial ${idx + 1}/${partials.length})${pp.notes ? ` - ${pp.notes}` : ''}`,
          paymentMethod: pp.paymentMethod || rec.paymentMethod,
          status: 'paid',
          referenceId: rec.id,
          referenceType: rec.type === 'used_sale' ? 'used_sale' : 'receipt',
          createdAt: pp.date,
          closed: isClosed,
          closureId: closureId
        });
      });

      // 2. Add remaining balance as a pending income transaction if outstanding
      if (remaining > 0) {
        virtualTransactions.push({
          id: `virtual-${rec.id}-pp-remaining`,
          companyId: rec.companyId,
          type,
          amount: remaining,
          date: rec.nextDueDate || rec.dueDate || rec.date,
          category: rec.type === 'used_sale' ? 'Venda de Equipamento (Saldo a Receber)' : `${category} (Saldo a Receber)`,
          description: `${desc} (Saldo Devedor Restante)`,
          paymentMethod: rec.paymentMethod,
          status: 'pending',
          referenceId: rec.id,
          referenceType: rec.type === 'used_sale' ? 'used_sale' : 'receipt',
          createdAt: rec.createdAt || rec.date,
          closed: false,
          closureId: undefined
        });
      }
    } else {
      // Standard receipt/sale without partial payments
      const isClosed = (rec.status === 'pending' ? false : rec.closed) ?? false;
      virtualTransactions.push({
        id: `virtual-${rec.id}`,
        companyId: rec.companyId,
        type,
        amount: rec.amount,
        date: rec.date,
        category,
        description: desc,
        paymentMethod: rec.paymentMethod,
        status: rec.status,
        referenceId: rec.id,
        referenceType: rec.type === 'used_sale' ? 'used_sale' : 'receipt',
        createdAt: rec.createdAt || rec.date,
        closed: isClosed,
        closureId: isClosed ? rec.closureId : undefined
      });
    }
  });

  // 2. Combine Custom Manual Transactions and Virtual/Auto Transactions
  const referencedReceiptIds = new Set(
    virtualTransactions
      .map(vt => vt.referenceId)
      .filter((id): id is string => Boolean(id))
  );

  const manualCompanyTransactions = transactions.filter(t => {
    if (t.companyId !== activeCompanyId) return false;
    if (t.deleted) return false;
    // Prevent duplicate entries: if stored transaction has referenceId matching a receipt already derived in virtualTransactions, exclude it
    if (t.referenceId && referencedReceiptIds.has(t.referenceId)) {
      return false;
    }
    return true;
  });

  // Deduplicate manual transactions by ID to ensure single representation
  const uniqueManualTransactions: Transaction[] = [];
  const seenManualIds = new Set<string>();
  manualCompanyTransactions.forEach(t => {
    if (!seenManualIds.has(t.id)) {
      seenManualIds.add(t.id);
      uniqueManualTransactions.push(t);
    }
  });

  const allCombinedTransactions = [...virtualTransactions, ...uniqueManualTransactions];

  // 3. Filter transactions based on date and selections
  const currentMonthStr = new Date().toISOString().substring(0, 7); // "YYYY-MM"
  const today = new Date();
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const filteredTransactions = allCombinedTransactions.filter(tx => {
    // A. Period Filter
    if (selectedPeriod === 'weekly') {
      if (tx.date < weeklyStart || tx.date > weeklyEnd) return false;
    } else if (selectedPeriod === 'month') {
      if (!tx.date.startsWith(currentMonthStr)) return false;
    } else if (selectedPeriod === 'last30') {
      const txDateObj = new Date(tx.date);
      if (txDateObj < thirtyDaysAgo) return false;
    } else if (selectedPeriod === 'year') {
      const currentYear = new Date().getFullYear().toString();
      if (!tx.date.startsWith(currentYear)) return false;
    }

    // B. Type Filter
    if (filterType !== 'all' && tx.type !== filterType) return false;

    // C. Status Filter
    if (filterStatus !== 'all' && tx.status !== filterStatus) return false;

    // D. Category Filter
    if (filterCategory !== 'all' && tx.category !== filterCategory) return false;

    // E. Search Filter
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      const matchDesc = tx.description.toLowerCase().includes(query);
      const matchCategory = tx.category.toLowerCase().includes(query);
      const matchAmount = tx.amount.toString().includes(query);
      if (!matchDesc && !matchCategory && !matchAmount) return false;
    }

    // F. Closed Filter
    if (!showClosed && tx.closed) return false;

    return true;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime() || b.createdAt.localeCompare(a.createdAt));

  // 4. Calculate Key Financial Metrics (Based on filtered transactions)
  // Only count 'paid' status for actual cash flow (except for pending, which is calculated separately)
  const totalIncomes = filteredTransactions
    .filter(tx => tx.type === 'income' && tx.status === 'paid')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalExpenses = filteredTransactions
    .filter(tx => tx.type === 'expense' && tx.status === 'paid')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const netBalance = totalIncomes - totalExpenses;

  // Receivables/Pending Incomes (FATURAMENTO EM ABERTO):
  // Soma de todas as receitas/vendas ainda pendentes da empresa,
  // independentemente de fechamento semanal anterior, closureId encerrado, caixa fechado ou competência/período.
  const pendingIncomes = allCombinedTransactions
    .filter(tx => tx.type === 'income' && tx.status === 'pending')
    .reduce((sum, tx) => sum + tx.amount, 0);

  // Payables/Pending Expenses (Despesas Pendentes)
  const pendingExpenses = allCombinedTransactions
    .filter(tx => tx.type === 'expense' && tx.status === 'pending')
    .reduce((sum, tx) => sum + tx.amount, 0);

  // 5. Build Category Breakdown for custom graphs
  const getExpensesByCategory = () => {
    const breakdown: Record<string, number> = {};
    filteredTransactions
      .filter(tx => tx.type === 'expense' && tx.status === 'paid')
      .forEach(tx => {
        breakdown[tx.category] = (breakdown[tx.category] || 0) + tx.amount;
      });

    return Object.entries(breakdown)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  };

  const getIncomesByCategory = () => {
    const breakdown: Record<string, number> = {};
    filteredTransactions
      .filter(tx => tx.type === 'income' && tx.status === 'paid')
      .forEach(tx => {
        breakdown[tx.category] = (breakdown[tx.category] || 0) + tx.amount;
      });

    return Object.entries(breakdown)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  };

  const expensesByCategory = getExpensesByCategory();
  const maxExpenseAmount = Math.max(...expensesByCategory.map(e => e.amount), 1);

  const incomesByCategory = getIncomesByCategory();
  const maxIncomeAmount = Math.max(...incomesByCategory.map(i => i.amount), 1);

  // 7. Cash Closure State
  const [closuresHistory, setClosuresHistory] = useState<any[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('multirecibo_cash_closures') || '[]');
    } catch {
      return [];
    }
  });

  // Cash Closure Mode: Manual vs Automatic
  const [closureMode, setClosureMode] = useState<'manual' | 'automatic'>(() => {
    try {
      return (localStorage.getItem(`multirecibo_closure_mode_${activeCompanyId}`) as 'manual' | 'automatic') || 'manual';
    } catch {
      return 'manual';
    }
  });

  const [autoClosureFreq, setAutoClosureFreq] = useState<'daily' | 'weekly' | 'monthly'>(() => {
    try {
      return (localStorage.getItem(`multirecibo_auto_freq_${activeCompanyId}`) as 'daily' | 'weekly' | 'monthly') || 'weekly';
    } catch {
      return 'weekly';
    }
  });

  const [businessClosingTime, setBusinessClosingTime] = useState<string>(() => {
    try {
      return localStorage.getItem(`multirecibo_closing_time_${activeCompanyId}`) || '18:00';
    } catch {
      return '18:00';
    }
  });

  // Preferred weekday for weekly closure ('6' = Sábado, '5' = Sexta-feira, '0' = Domingo, '1' = Segunda-feira, etc.)
  const [preferredClosureDay, setPreferredClosureDay] = useState<string>(() => {
    try {
      return localStorage.getItem(`multirecibo_closure_day_${activeCompanyId}`) || '6';
    } catch {
      return '6';
    }
  });

  // Scope of closure selected in modal ('accumulated', 'prior_weeks', 'current_week', 'custom')
  const [closureScope, setClosureScope] = useState<'accumulated' | 'prior_weeks' | 'current_week' | 'custom'>('accumulated');

  // Breakdown toggle states
  const [isPriorBreakdownOpen, setIsPriorBreakdownOpen] = useState(false);
  const [isModalBreakdownOpen, setIsModalBreakdownOpen] = useState(false);

  // Helper to trace and audit the origin of any transaction
  const getTransactionAuditInfo = (tx: Transaction) => {
    let originBadge: 'RECIBO' | 'PARCELA' | 'VENDA' | 'LANÇAMENTO MANUAL' | 'OS' = 'LANÇAMENTO MANUAL';
    let originLabel = 'Lançamento Manual';
    let documentNumber = '';
    let linkedOS = '';
    let clientDisplay = '';
    let originalAmount: number | undefined;

    if (tx.id.startsWith('virtual-')) {
      if (tx.id.includes('-pp-')) {
        originBadge = 'PARCELA';
        originLabel = 'Pagamento Parcial';
      } else if (tx.referenceType === 'used_sale') {
        originBadge = 'VENDA';
        originLabel = 'Venda de Equipamento';
      } else {
        originBadge = 'RECIBO';
        originLabel = 'Recibo de Entrada';
      }
    }

    // Find linked receipt if available
    const rec = receipts.find(r => r.id === tx.referenceId || `virtual-${r.id}` === tx.id || tx.id.startsWith(`virtual-${r.id}-pp-`));
    if (rec) {
      documentNumber = rec.receiptNumber || (rec.type === 'used_sale' ? 'Venda' : 'Recibo');
      linkedOS = rec.fromBudgetNumber || '';
      originalAmount = rec.amount;
      if (linkedOS && originBadge !== 'PARCELA') {
        originBadge = rec.type === 'used_sale' ? 'VENDA' : 'OS';
      }
      const client = clients.find(c => c.id === rec.clientId);
      clientDisplay = client ? client.name : (rec.clientName || '');
    }

    return {
      originBadge,
      originLabel,
      documentNumber,
      linkedOS,
      clientDisplay,
      originalAmount
    };
  };

  // Unclosed transactions calculations for prior weeks vs current week
  const unclosedPriorTxs = allCombinedTransactions.filter(tx => !tx.closed && tx.status === 'paid' && tx.date < weeklyStart);
  const priorUnclosedCount = unclosedPriorTxs.length;
  const priorUnclosedIncome = unclosedPriorTxs.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const priorUnclosedExpense = unclosedPriorTxs.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const priorUnclosedBalance = priorUnclosedIncome - priorUnclosedExpense;

  const priorCalculatedSum = unclosedPriorTxs.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  const isPriorMathExact = Math.abs(priorCalculatedSum - priorUnclosedBalance) < 0.001;

  const unclosedCurrentTxs = allCombinedTransactions.filter(tx => !tx.closed && tx.status === 'paid' && tx.date >= weeklyStart && tx.date <= weeklyEnd);
  const unclosedAllTxs = allCombinedTransactions.filter(tx => !tx.closed && tx.status === 'paid');

  // Target transactions based on active closureScope in modal
  const getTargetClosureTransactions = () => {
    if (closureScope === 'prior_weeks') {
      return unclosedPriorTxs;
    }
    if (closureScope === 'current_week') {
      return unclosedCurrentTxs;
    }
    if (closureScope === 'accumulated') {
      return unclosedAllTxs;
    }
    return filteredTransactions.filter(tx => !tx.closed && tx.status === 'paid');
  };

  const targetClosureTxs = getTargetClosureTransactions();
  const closureTotalIncomes = targetClosureTxs.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const closureTotalExpenses = targetClosureTxs.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const closureNetBalance = closureTotalIncomes - closureTotalExpenses;

  const targetCalculatedSum = targetClosureTxs.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  const isClosureMathExact = Math.abs(targetCalculatedSum - closureNetBalance) < 0.001;

  const [activeFinancialTab, setActiveFinancialTab] = useState<'overview' | 'receivables' | 'transactions' | 'settings' | 'history'>('overview');

  // Comprehensive calculation of receivables attention metrics
  const receivablesAttentionStats = useMemo(() => {
    let totalReceivable = 0;
    let overdueAmount = 0;
    let overdueCount = 0;
    let dueTodayAmount = 0;
    let dueTodayCount = 0;
    let dueNext7DaysAmount = 0;
    let dueNext7DaysCount = 0;

    const todayStr = new Date().toISOString().substring(0, 10);
    const now = new Date();
    const next7DaysStr = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10);

    companyReceiptsAndSales.forEach(rec => {
      const partials = rec.partialPayments || [];
      const totalReceived = partials.length > 0
        ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
        : (rec.status === 'paid' ? rec.amount : (rec.downPayment || 0));

      const dueDate = rec.nextDueDate || rec.dueDate || rec.date;
      const derived = getDerivedFinancialStatus(rec.amount, totalReceived, dueDate);

      if (derived.balanceDue > 0.009) {
        totalReceivable += derived.balanceDue;

        if (dueDate < todayStr) {
          overdueAmount += derived.balanceDue;
          overdueCount++;
        } else if (dueDate === todayStr) {
          dueTodayAmount += derived.balanceDue;
          dueTodayCount++;
        } else if (dueDate <= next7DaysStr) {
          dueNext7DaysAmount += derived.balanceDue;
          dueNext7DaysCount++;
        }
      }
    });

    uniqueManualTransactions.forEach(tx => {
      if (tx.type === 'income' && tx.status === 'pending' && tx.amount > 0.009) {
        totalReceivable += tx.amount;
        if (tx.date < todayStr) {
          overdueAmount += tx.amount;
          overdueCount++;
        } else if (tx.date === todayStr) {
          dueTodayAmount += tx.amount;
          dueTodayCount++;
        } else if (tx.date <= next7DaysStr) {
          dueNext7DaysAmount += tx.amount;
          dueNext7DaysCount++;
        }
      }
    });

    return {
      totalReceivable,
      overdueAmount,
      overdueCount,
      dueTodayAmount,
      dueTodayCount,
      dueNext7DaysAmount,
      dueNext7DaysCount
    };
  }, [companyReceiptsAndSales, uniqueManualTransactions]);

  // Count of pending receivables for badge indicator
  const pendingReceivablesCount = useMemo(() => {
    let count = 0;
    companyReceiptsAndSales.forEach(rec => {
      const partials = rec.partialPayments || [];
      const totalReceived = partials.length > 0
        ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
        : (rec.status === 'paid' ? rec.amount : (rec.downPayment || 0));
      const balanceDue = Math.max(0, rec.amount - totalReceived);
      if (balanceDue > 0.009) {
        count++;
      }
    });
    uniqueManualTransactions.forEach(t => {
      if (t.type === 'income' && t.status === 'pending' && t.amount > 0.009) {
        count++;
      }
    });
    return count;
  }, [companyReceiptsAndSales, uniqueManualTransactions]);

  const [isClosureModalOpen, setIsClosureModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  const handleSaveClosureSettings = (
    newMode: 'manual' | 'automatic',
    newFreq: 'daily' | 'weekly' | 'monthly',
    newDay?: string,
    newTime?: string
  ) => {
    const timeToSave = newTime || businessClosingTime;
    const dayToSave = newDay || preferredClosureDay;
    setClosureMode(newMode);
    setAutoClosureFreq(newFreq);
    setPreferredClosureDay(dayToSave);
    setBusinessClosingTime(timeToSave);
    try {
      localStorage.setItem(`multirecibo_closure_mode_${activeCompanyId}`, newMode);
      localStorage.setItem(`multirecibo_auto_freq_${activeCompanyId}`, newFreq);
      localStorage.setItem(`multirecibo_closure_day_${activeCompanyId}`, dayToSave);
      localStorage.setItem(`multirecibo_closing_time_${activeCompanyId}`, timeToSave);
      const dayNames: Record<string, string> = {
        '6': 'Sábado',
        '5': 'Sexta-feira',
        '0': 'Domingo',
        '1': 'Segunda-feira',
        '2': 'Terça-feira',
        '3': 'Quarta-feira',
        '4': 'Quinta-feira'
      };
      onShowNotification(
        `Configurações de Fechamento salvas: Modo ${newMode === 'automatic' ? 'AUTOMÁTICO (' + timeToSave + ')' : 'MANUAL'} - Dia Base: ${dayNames[dayToSave] || 'Sábado'}`,
        'success'
      );
    } catch (e) {
      console.error('Erro ao salvar configuração de fechamento:', e);
    }
    setIsConfigModalOpen(false);
  };

  const handleExecuteAutoClosure = async () => {
    if (isClosing) return;
    if (filteredTransactions.length === 0) {
      onShowNotification('Não há lançamentos pendentes para fechamento automático no período selecionado.', 'error');
      return;
    }

    setIsClosing(true);
    try {
      const savedProfitConfig = getSavedProfitSharing(activeCompanyId);
      let autoParticipants: Participant[] = [];
      if (savedProfitConfig && savedProfitConfig.length > 0) {
        autoParticipants = savedProfitConfig;
      } else {
        autoParticipants = [
          { id: 'part-1', name: 'Max', percentage: 40 },
          { id: 'part-2', name: 'Magno', percentage: 40 },
          { id: 'part-3', name: 'Jesus', percentage: 20 },
        ];
      }

      const closureId = 'auto-closure-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      const dateRangeLabel = autoClosureFreq === 'weekly' 
        ? `Fechamento Semanal Automático (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`
        : `Fechamento Mensal Automático (${selectedPeriod === 'month' ? 'Este Mês' : 'Período Atual'})`;

      const participantsWithAmounts = autoParticipants.map(p => ({
        name: p.name,
        percentage: p.percentage,
        amount: parseFloat(((netBalance * p.percentage) / 100).toFixed(2))
      }));

      const closedTxIds: string[] = [];
      const closedRecIds: string[] = [];

      filteredTransactions.forEach(tx => {
        if (tx.id.startsWith('virtual-')) {
          if (tx.referenceId) closedRecIds.push(tx.referenceId);
        } else {
          closedTxIds.push(tx.id);
        }
      });

      const newClosure = {
        id: closureId,
        companyId: activeCompanyId,
        closedAt: new Date().toISOString(),
        periodLabel: dateRangeLabel,
        totalIncome: totalIncomes,
        totalExpense: totalExpenses,
        netProfit: netBalance,
        participants: participantsWithAmounts,
        closedTransactionIds: closedTxIds,
        closedReceiptIds: closedRecIds,
        isAutomatic: true
      };

      const updatedHistory = [newClosure, ...closuresHistory];
      setClosuresHistory(updatedHistory);
      localStorage.setItem('multirecibo_cash_closures', JSON.stringify(updatedHistory));

      const updatedTxsList = transactions.map(t => {
        const isToClose = filteredTransactions.some(ft => 
          ft.status === 'paid' && (
            (!ft.id.startsWith('virtual-') && ft.id === t.id) ||
            (t.referenceId && (ft.referenceId === t.referenceId || ft.id === t.referenceId || ft.id === `virtual-${t.referenceId}`))
          )
        );
        if (isToClose) {
          return { ...t, closed: true, closureId: closureId };
        }
        return t;
      });

      const updatedReceiptsList = receipts.map(r => {
        const relevantTargetTxs = filteredTransactions.filter(ft => 
          ft.status === 'paid' && (ft.referenceId === r.id || ft.id === `virtual-${r.id}` || ft.id.startsWith(`virtual-${r.id}-pp-`))
        );
        
        if (relevantTargetTxs.length === 0) return r;

        if (r.partialPayments && r.partialPayments.length > 0) {
          const updatedPartials = r.partialPayments.map((pp, idx) => {
            const ppVirtualId = `virtual-${r.id}-pp-${pp.id || idx}`;
            const isPpClosed = relevantTargetTxs.some(ft => ft.id === ppVirtualId || ft.id === `virtual-${r.id}`);
            if (isPpClosed || pp.closed) {
              return { ...pp, closed: true, closureId: pp.closureId || closureId };
            }
            return pp;
          });

          const totalPaid = updatedPartials.reduce((s, p) => s + (p.amount || 0), 0);
          const allPartialsClosed = updatedPartials.length > 0 && updatedPartials.every(p => p.closed);
          const isFullySettled = (r.status === 'paid' || totalPaid >= r.amount) && (r.amount - totalPaid <= 0);

          return {
            ...r,
            partialPayments: updatedPartials,
            closed: (allPartialsClosed && isFullySettled) ? true : r.closed,
            closureId: (allPartialsClosed && isFullySettled) ? (r.closureId || closureId) : r.closureId
          };
        } else {
          if (r.status === 'paid') {
            return { ...r, closed: true, closureId: closureId };
          }
        }
        return r;
      });

      if (onBatchClose) {
        await onBatchClose(updatedTxsList, updatedReceiptsList, closureId);
      }

      try {
        generateClosurePDF({
          periodLabel: dateRangeLabel,
          totalIncome: totalIncomes,
          totalExpense: totalExpenses,
          netProfit: netBalance,
          participants: participantsWithAmounts,
          transactionsCount: filteredTransactions.length
        }, filteredTransactions);
      } catch (err) {
        console.error('Erro ao gerar PDF no fechamento automático:', err);
      }

      onShowNotification('Fechamento de caixa automático executado com sucesso! A semana/período foi zerado.', 'success');
    } catch (err) {
      console.error('Erro no fechamento automático:', err);
      onShowNotification('Falha ao executar o fechamento de caixa automático.', 'error');
    } finally {
      setIsClosing(false);
    }
  };

  // Automated background trigger for automatic closing at configured business hours
  useEffect(() => {
    if (closureMode !== 'automatic') return;

    const checkAutoClosureTrigger = () => {
      const now = new Date();
      const nowTimeStr = now.toTimeString().substring(0, 5);
      const todayStr = now.toISOString().substring(0, 10);
      const lastAutoDate = localStorage.getItem(`multirecibo_last_autoclose_${activeCompanyId}`);

      if (lastAutoDate === todayStr) return;

      if (nowTimeStr >= businessClosingTime) {
        const openTxs = allCombinedTransactions.filter(t => !t.closed && t.date <= todayStr);
        if (openTxs.length > 0) {
          localStorage.setItem(`multirecibo_last_autoclose_${activeCompanyId}`, todayStr);
          handleExecuteAutoClosure();
        }
      }
    };

    checkAutoClosureTrigger();
    const interval = setInterval(checkAutoClosureTrigger, 60000);
    return () => clearInterval(interval);
  }, [closureMode, businessClosingTime, activeCompanyId, allCombinedTransactions]);
  
  // Participants/partners to divide profit
  interface Participant {
    id: string;
    name: string;
    percentage: number;
  }

  // Helpers for tenant-scoped persistent profit sharing configuration
  const getSavedProfitSharing = (companyId: string): Participant[] | null => {
    try {
      const raw = localStorage.getItem(`multirecibo_profit_sharing_${companyId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Erro ao recuperar configuração padrão de divisão de lucros:', e);
    }
    return null;
  };

  const saveDefaultProfitSharing = (companyId: string, parts: Participant[]) => {
    try {
      localStorage.setItem(`multirecibo_profit_sharing_${companyId}`, JSON.stringify(parts));
    } catch (e) {
      console.error('Erro ao salvar configuração padrão de divisão de lucros:', e);
    }
  };

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [saveAsDefaultProfitSharing, setSaveAsDefaultProfitSharing] = useState<boolean>(true);
  const [settingsParticipants, setSettingsParticipants] = useState<Participant[]>(() => {
    const saved = getSavedProfitSharing(activeCompanyId);
    return saved || [
      { id: 'part-1', name: 'Max', percentage: 40 },
      { id: 'part-2', name: 'Magno', percentage: 40 },
      { id: 'part-3', name: 'Jesus', percentage: 20 },
    ];
  });

  // Sync settings participants when activeCompanyId changes
  useEffect(() => {
    const saved = getSavedProfitSharing(activeCompanyId);
    if (saved && saved.length > 0) {
      setSettingsParticipants(saved);
    } else {
      const initial = [
        { id: 'part-1', name: 'Max', percentage: 40 },
        { id: 'part-2', name: 'Magno', percentage: 40 },
        { id: 'part-3', name: 'Jesus', percentage: 20 },
      ];
      setSettingsParticipants(initial);
      saveDefaultProfitSharing(activeCompanyId, initial);
    }
  }, [activeCompanyId]);

  // Open Closure Modal handler
  const handleOpenClosureModal = (defaultScope?: 'accumulated' | 'prior_weeks' | 'current_week' | 'custom') => {
    if (defaultScope) {
      setClosureScope(defaultScope);
    } else if (priorUnclosedCount > 0) {
      setClosureScope('accumulated');
    } else {
      setClosureScope('current_week');
    }

    const saved = getSavedProfitSharing(activeCompanyId);
    if (saved && saved.length > 0) {
      setParticipants(saved.map(p => ({ ...p })));
    } else {
      const initial = [
        { id: 'part-1', name: 'Max', percentage: 40 },
        { id: 'part-2', name: 'Magno', percentage: 40 },
        { id: 'part-3', name: 'Jesus', percentage: 20 },
      ];
      setParticipants(initial);
      saveDefaultProfitSharing(activeCompanyId, initial);
    }
    setSaveAsDefaultProfitSharing(true);
    setIsClosureModalOpen(true);
  };

  const handleResetToDefaultProfitSharing = () => {
    const saved = getSavedProfitSharing(activeCompanyId);
    if (saved && saved.length > 0) {
      setParticipants(saved.map(p => ({ ...p })));
      onShowNotification('Configuração padrão da empresa restaurada.', 'success');
    } else {
      const initial = [
        { id: 'part-1', name: 'Max', percentage: 40 },
        { id: 'part-2', name: 'Magno', percentage: 40 },
        { id: 'part-3', name: 'Jesus', percentage: 20 },
      ];
      setParticipants(initial);
      onShowNotification('Padrão inicial carregado.', 'success');
    }
  };

  const handleSaveCurrentAsDefaultProfitSharing = () => {
    if (sumPercentages !== 100) {
      onShowNotification(`A soma deve ser exatamente 100% (atualmente está em ${sumPercentages}%).`, 'error');
      return;
    }
    saveDefaultProfitSharing(activeCompanyId, participants);
    setSettingsParticipants(participants);
    onShowNotification('Configuração de divisão salva como padrão da empresa!', 'success');
  };

  const handleAddParticipant = () => {
    const nextId = `part-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const newParticipants = [...participants, { id: nextId, name: `Parceiro ${participants.length + 1}`, percentage: 0 }];
    setParticipants(newParticipants);
  };

  const handleRemoveParticipant = (id: string) => {
    if (participants.length <= 1) {
      onShowNotification('É necessário manter pelo menos 1 participante na divisão.', 'error');
      return;
    }
    const newParticipants = participants.filter(p => p.id !== id);
    setParticipants(newParticipants);
  };

  const handleUpdateParticipantPercentage = (id: string, pctValue: number) => {
    setParticipants(participants.map(p => p.id === id ? { ...p, percentage: pctValue } : p));
  };

  const handleUpdateParticipantName = (id: string, nameValue: string) => {
    setParticipants(participants.map(p => p.id === id ? { ...p, name: nameValue } : p));
  };

  const handleDivideEqually = () => {
    if (participants.length === 0) return;
    const equalPct = parseFloat((100 / participants.length).toFixed(1));
    setParticipants(participants.map((p, idx) => ({
      ...p,
      percentage: idx === participants.length - 1 ? parseFloat((100 - (equalPct * (participants.length - 1))).toFixed(1)) : equalPct
    })));
  };

  // Settings Tab profit sharing management handlers
  const handleSettingsAddParticipant = () => {
    const nextId = `part-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    setSettingsParticipants([...settingsParticipants, { id: nextId, name: `Parceiro ${settingsParticipants.length + 1}`, percentage: 0 }]);
  };

  const handleSettingsRemoveParticipant = (id: string) => {
    if (settingsParticipants.length <= 1) {
      onShowNotification('É necessário manter pelo menos 1 participante na configuração padrão.', 'error');
      return;
    }
    setSettingsParticipants(settingsParticipants.filter(p => p.id !== id));
  };

  const handleSettingsUpdatePercentage = (id: string, pctValue: number) => {
    setSettingsParticipants(settingsParticipants.map(p => p.id === id ? { ...p, percentage: pctValue } : p));
  };

  const handleSettingsUpdateName = (id: string, nameValue: string) => {
    setSettingsParticipants(settingsParticipants.map(p => p.id === id ? { ...p, name: nameValue } : p));
  };

  const handleSettingsDivideEqually = () => {
    if (settingsParticipants.length === 0) return;
    const equalPct = parseFloat((100 / settingsParticipants.length).toFixed(1));
    setSettingsParticipants(settingsParticipants.map((p, idx) => ({
      ...p,
      percentage: idx === settingsParticipants.length - 1 ? parseFloat((100 - (equalPct * (settingsParticipants.length - 1))).toFixed(1)) : equalPct
    })));
  };

  const handleSaveSettingsProfitSharing = () => {
    const sum = parseFloat(settingsParticipants.reduce((s, p) => s + (p.percentage || 0), 0).toFixed(1));
    if (sum !== 100) {
      onShowNotification(`A soma das porcentagens deve ser exatamente 100% (atualmente está em ${sum}%).`, 'error');
      return;
    }
    saveDefaultProfitSharing(activeCompanyId, settingsParticipants);
    onShowNotification('Configuração padrão da divisão de lucros salva com sucesso para esta empresa!', 'success');
  };

  const sumPercentages = parseFloat(participants.reduce((sum, p) => sum + (p.percentage || 0), 0).toFixed(1));
  const settingsSumPercentages = parseFloat(settingsParticipants.reduce((sum, p) => sum + (p.percentage || 0), 0).toFixed(1));

  const hexToRgb = (hex: string): [number, number, number] => {
    const cleaned = hex.replace('#', '');
    if (cleaned.length === 3) {
      const r = parseInt(cleaned[0] + cleaned[0], 16) || 0;
      const g = parseInt(cleaned[1] + cleaned[1], 16) || 0;
      const b = parseInt(cleaned[2] + cleaned[2], 16) || 0;
      return [r, g, b];
    }
    const r = parseInt(cleaned.slice(0, 2), 16) || 0;
    const g = parseInt(cleaned.slice(2, 4), 16) || 0;
    const b = parseInt(cleaned.slice(4, 6), 16) || 0;
    return [r, g, b];
  };

  const generateClosurePDF = (
    closureData: {
      periodLabel: string;
      totalIncome: number;
      totalExpense: number;
      netProfit: number;
      participants: { name: string; percentage: number; amount: number }[];
      transactionsCount: number;
    },
    items: Transaction[]
  ) => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.width;
    const margin = 15;
    let currentY = 20;

    // Company brand color
    const primaryColor = activeCompany?.primaryColor ? hexToRgb(activeCompany.primaryColor) : [16, 185, 129];
    const darkTextColor = [30, 41, 59];
    const lightGrayBg = [248, 250, 252];
    const borderGray = [226, 232, 240];

    // Header Background
    doc.setFillColor(lightGrayBg[0], lightGrayBg[1], lightGrayBg[2]);
    doc.rect(margin, currentY, pageWidth - (margin * 2), 30, 'F');

    // Colored Accent Stripe
    doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.rect(margin, currentY, 4, 30, 'F');

    // Header Texts
    doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('FECHAMENTO DE CAIXA & DIVISÃO DE LUCRO', margin + 8, currentY + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(activeCompany?.name || 'Empresa de Refrigeração', margin + 8, currentY + 16);
    doc.text(`Período de Competência: ${closureData.periodLabel}`, margin + 8, currentY + 22);

    // Right-aligned Date
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.text(`Emitido em: ${new Date().toLocaleString('pt-BR')}`, pageWidth - margin - 8, currentY + 10, { align: 'right' });

    currentY += 40;

    // Summary Section
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('RESUMO FINANCEIRO', margin, currentY);
    currentY += 4;

    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, currentY, pageWidth - margin, currentY);
    currentY += 6;

    // Create a 3-column metrics grid in PDF
    const colWidth = (pageWidth - (margin * 2)) / 3;
    
    // Entradas Card
    doc.setFillColor(240, 253, 244); // Light green bg
    doc.rect(margin, currentY, colWidth - 2, 22, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(21, 128, 61); // Green text
    doc.text('TOTAL ENTRADAS', margin + 4, currentY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(formatCurrency(closureData.totalIncome), margin + 4, currentY + 14);

    // Saídas Card
    doc.setFillColor(254, 242, 242); // Light red bg
    doc.rect(margin + colWidth, currentY, colWidth - 2, 22, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(185, 28, 28); // Red text
    doc.text('TOTAL SAÍDAS', margin + colWidth + 4, currentY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(formatCurrency(closureData.totalExpense), margin + colWidth + 4, currentY + 14);

    // Lucro Líquido Card
    doc.setFillColor(239, 246, 255); // Light blue bg
    doc.rect(margin + colWidth * 2, currentY, colWidth, 22, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(29, 78, 216); // Blue text
    doc.text('SALDO / LUCRO LÍQUIDO', margin + colWidth * 2 + 4, currentY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(formatCurrency(closureData.netProfit), margin + colWidth * 2 + 4, currentY + 14);

    currentY += 32;

    // Division Section
    doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('DIVISÃO DO LUCRO REALIZADA', margin, currentY);
    currentY += 4;

    doc.line(margin, currentY, pageWidth - margin, currentY);
    currentY += 6;

    // Table of division
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, currentY, pageWidth - (margin * 2), 7, 'F');
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('Beneficiário / Sócio', margin + 4, currentY + 5);
    doc.text('Porcentagem (%)', margin + colWidth + 10, currentY + 5, { align: 'center' });
    doc.text('Valor Partilhado', pageWidth - margin - 4, currentY + 5, { align: 'right' });

    currentY += 7;

    closureData.participants.forEach((p) => {
      // Row lines
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, currentY + 7, pageWidth - margin, currentY + 7);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(p.name, margin + 4, currentY + 5);
      doc.text(`${p.percentage}%`, margin + colWidth + 10, currentY + 5, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(formatCurrency(p.amount), pageWidth - margin - 4, currentY + 5, { align: 'right' });
      
      currentY += 7;
    });

    currentY += 12;

    // Closed transactions list (Mini Audit list)
    doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`LANÇAMENTOS DE CAIXA CONSOLIDADOS (${closureData.transactionsCount})`, margin, currentY);
    currentY += 4;

    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, currentY, pageWidth - margin, currentY);
    currentY += 6;

    // Table Header
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, currentY, pageWidth - (margin * 2), 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Data', margin + 2, currentY + 5);
    doc.text('Categoria / Descrição', margin + 25, currentY + 5);
    doc.text('Método', margin + 115, currentY + 5);
    doc.text('Tipo', margin + 145, currentY + 5);
    doc.text('Valor', pageWidth - margin - 2, currentY + 5, { align: 'right' });

    currentY += 7;

    const maxItemsToShow = 15;
    const printedItems = items.slice(0, maxItemsToShow);

    printedItems.forEach(tx => {
      // Row border
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, currentY + 7, pageWidth - margin, currentY + 7);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      
      const formattedDate = formatDateBR(tx.date);
      doc.text(formattedDate, margin + 2, currentY + 5);

      let descText = `[${tx.category}] ${tx.description}`;
      if (descText.length > 55) {
        descText = descText.substring(0, 52) + '...';
      }
      doc.text(descText, margin + 25, currentY + 5);

      doc.text(getPaymentMethodName(tx.paymentMethod), margin + 115, currentY + 5);
      
      const isIncome = tx.type === 'income';
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(isIncome ? 21 : 185, isIncome ? 128 : 28, isIncome ? 61 : 28);
      doc.text(isIncome ? 'ENTRADA' : 'SAÍDA', margin + 145, currentY + 5);

      doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
      doc.text(formatCurrency(tx.amount), pageWidth - margin - 2, currentY + 5, { align: 'right' });

      currentY += 7;
    });

    if (items.length > maxItemsToShow) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`... e outros ${items.length - maxItemsToShow} lançamentos consolidados no fechamento.`, margin + 2, currentY + 5);
      currentY += 7;
    }

    // Signatures placeholders
    currentY = Math.max(currentY + 15, doc.internal.pageSize.height - 35);
    
    doc.setDrawColor(203, 213, 225);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);

    const sigWidth = (pageWidth - (margin * 2)) / Math.min(3, closureData.participants.length);
    closureData.participants.slice(0, 3).forEach((p, idx) => {
      const sigX = margin + (idx * sigWidth);
      doc.line(sigX + 5, currentY, sigX + sigWidth - 5, currentY);
      doc.text(`Assinatura: ${p.name}`, sigX + sigWidth / 2, currentY + 4, { align: 'center' });
    });

    doc.save(`Fechamento_Caixa_${activeCompany?.name.replace(/\s+/g, '_') || 'Empresa'}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleConfirmClosure = async () => {
    if (sumPercentages !== 100) {
      onShowNotification(`A soma das porcentagens deve ser exatamente 100% (atualmente está em ${sumPercentages}%).`, 'error');
      return;
    }

    if (isClosing) return;
    setIsClosing(true);

    try {
      const closureId = 'closure-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
      
      let dateRangeLabel = `Fechamento Semanal (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`;
      if (closureScope === 'accumulated') {
        dateRangeLabel = `Fechamento Acumulado (Semanas Anteriores + Atual até ${formatDDMM(new Date().toISOString().substring(0, 10))})`;
      } else if (closureScope === 'prior_weeks') {
        dateRangeLabel = `Fechamento de Semanas Anteriores (Acumulado até ${formatDDMM(weeklyStart)})`;
      } else if (closureScope === 'current_week') {
        dateRangeLabel = `Fechamento da Semana Atual (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`;
      } else {
        dateRangeLabel = `Fechamento Personalizado (Filtro Ativo)`;
      }

      const participantsWithAmounts = participants.map(p => ({
        name: p.name,
        percentage: p.percentage,
        amount: parseFloat(((closureNetBalance * p.percentage) / 100).toFixed(2))
      }));

      const closedTxIds: string[] = [];
      const closedRecIds: string[] = [];

      targetClosureTxs.forEach(tx => {
        if (tx.id.startsWith('virtual-')) {
          if (tx.referenceId) {
            closedRecIds.push(tx.referenceId);
          }
        } else {
          closedTxIds.push(tx.id);
        }
      });

      const newClosure = {
        id: closureId,
        companyId: activeCompanyId,
        closedAt: new Date().toISOString(),
        periodLabel: dateRangeLabel,
        totalIncome: closureTotalIncomes,
        totalExpense: closureTotalExpenses,
        netProfit: closureNetBalance,
        participants: participantsWithAmounts,
        closedTransactionIds: closedTxIds,
        closedReceiptIds: closedRecIds,
      };

      const updatedHistory = [newClosure, ...closuresHistory];
      setClosuresHistory(updatedHistory);
      localStorage.setItem('multirecibo_cash_closures', JSON.stringify(updatedHistory));

      // Save profit sharing as default for this tenant if requested
      if (saveAsDefaultProfitSharing) {
        saveDefaultProfitSharing(activeCompanyId, participants);
        setSettingsParticipants(participants);
      }

      // 1. Prepare bulk/batch list updates synchronously
      const updatedTxsList = transactions.map(t => {
        const isToClose = targetClosureTxs.some(ft => 
          ft.status === 'paid' && (
            (!ft.id.startsWith('virtual-') && ft.id === t.id) ||
            (t.referenceId && (ft.referenceId === t.referenceId || ft.id === t.referenceId || ft.id === `virtual-${t.referenceId}`))
          )
        );
        if (isToClose) {
          return { ...t, closed: true, closureId: closureId };
        }
        return t;
      });

      const updatedReceiptsList = receipts.map(r => {
        const relevantTargetTxs = targetClosureTxs.filter(ft => 
          ft.status === 'paid' && (ft.referenceId === r.id || ft.id === `virtual-${r.id}` || ft.id.startsWith(`virtual-${r.id}-pp-`))
        );
        
        if (relevantTargetTxs.length === 0) return r;

        if (r.partialPayments && r.partialPayments.length > 0) {
          const updatedPartials = r.partialPayments.map((pp, idx) => {
            const ppVirtualId = `virtual-${r.id}-pp-${pp.id || idx}`;
            const isPpClosed = relevantTargetTxs.some(ft => ft.id === ppVirtualId || ft.id === `virtual-${r.id}`);
            if (isPpClosed || pp.closed) {
              return { ...pp, closed: true, closureId: pp.closureId || closureId };
            }
            return pp;
          });

          const totalPaid = updatedPartials.reduce((s, p) => s + (p.amount || 0), 0);
          const allPartialsClosed = updatedPartials.length > 0 && updatedPartials.every(p => p.closed);
          const isFullySettled = (r.status === 'paid' || totalPaid >= r.amount) && (r.amount - totalPaid <= 0);

          return {
            ...r,
            partialPayments: updatedPartials,
            closed: (allPartialsClosed && isFullySettled) ? true : r.closed,
            closureId: (allPartialsClosed && isFullySettled) ? (r.closureId || closureId) : r.closureId
          };
        } else {
          if (r.status === 'paid') {
            return { ...r, closed: true, closureId: closureId };
          }
        }
        return r;
      });

      // 2. Perform bulk atomic update in App Context
      if (onBatchClose) {
        await onBatchClose(updatedTxsList, updatedReceiptsList, closureId);
      }

      // 3. Document download
      try {
        generateClosurePDF({
          periodLabel: dateRangeLabel,
          totalIncome: totalIncomes,
          totalExpense: totalExpenses,
          netProfit: netBalance,
          participants: participantsWithAmounts,
          transactionsCount: filteredTransactions.length
        }, filteredTransactions);
      } catch (err) {
        console.error('Erro ao gerar PDF do fechamento:', err);
      }

      setIsClosureModalOpen(false);
      onShowNotification('Fechamento concluído com sucesso! A semana foi zerada.', 'success');
    } catch (error) {
      console.error('Erro ao realizar fechamento de caixa:', error);
      onShowNotification('Falha ao realizar fechamento de caixa. Tente novamente.', 'error');
    } finally {
      setIsClosing(false);
    }
  };

  const handleDeleteClosureHistory = (id: string) => {
    const updated = closuresHistory.filter(c => c.id !== id);
    setClosuresHistory(updated);
    localStorage.setItem('multirecibo_cash_closures', JSON.stringify(updated));
    onShowNotification('Histórico de fechamento removido.', 'success');
  };

  // 6. Modal triggers
  const handleOpenAddModal = () => {
    setEditingTx(null);
    setTxType('expense');
    setTxAmount('');
    setTxDate(new Date().toISOString().substring(0, 10));
    setTxCategory('Outros');
    setTxDescription('');
    setTxPaymentMethod('pix');
    setTxStatus('paid');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxAmount(tx.amount.toString());
    setTxDate(tx.date);
    setTxCategory(tx.category);
    setTxDescription(tx.description);
    setTxPaymentMethod(tx.paymentMethod);
    setTxStatus(tx.status);
    setIsModalOpen(true);
  };

  // 7. Handle Save form submission
  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(txAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      onShowNotification('Insira um valor de transação válido e maior que zero.', 'error');
      return;
    }
    if (!txDescription.trim()) {
      onShowNotification('Insira uma descrição para a transação.', 'error');
      return;
    }

    try {
      if (editingTx) {
        if (editingTx.id.startsWith('virtual-')) {
          if (!onUpdateReceipt) {
            onShowNotification('Não é possível editar transação integrada (callback de atualização indisponível).', 'error');
            return;
          }
          const originalRec = receipts.find(r => r.id === editingTx.referenceId);
          if (!originalRec) {
            onShowNotification('Recibo correspondente não encontrado para atualização.', 'error');
            return;
          }
          const updatedRec: Receipt = {
            ...originalRec,
            amount: amountNum,
            date: txDate,
            description: txDescription,
            paymentMethod: txPaymentMethod,
            status: txStatus,
          };
          await onUpdateReceipt(updatedRec);
          onShowNotification('Lançamento integrado (recibo/venda) atualizado com sucesso!', 'success');
        } else {
          // Edit Mode
          const updated: Transaction = {
            ...editingTx,
            type: txType,
            amount: amountNum,
            date: txDate,
            category: txCategory,
            description: txDescription,
            paymentMethod: txPaymentMethod,
            status: txStatus,
          };
          await onUpdateTransaction(updated);
          onShowNotification('Transação financeira atualizada com sucesso!', 'success');
        }
      } else {
        // Create Mode
        const newTx = {
          companyId: activeCompanyId,
          type: txType,
          amount: amountNum,
          date: txDate,
          category: txCategory,
          description: txDescription,
          paymentMethod: txPaymentMethod,
          status: txStatus,
        };
        await onAddTransaction(newTx);
        onShowNotification('Nova transação registrada com sucesso!', 'success');
      }
      setIsModalOpen(false);
    } catch (err) {
      onShowNotification('Falha ao processar operação financeira.', 'error');
    }
  };

  // 8. Delete manual or integrated transaction
  const handleDeleteTx = async (id: string) => {
    if (window.confirm('Tem certeza que deseja remover esta transação financeira?')) {
      try {
        if (id.startsWith('virtual-')) {
          if (!onDeleteReceipt) {
            onShowNotification('Não é possível excluir transação integrada (callback de remoção indisponível).', 'error');
            return;
          }
          const targetTx = filteredTransactions.find(tx => tx.id === id);
          if (targetTx && targetTx.referenceId) {
            await onDeleteReceipt(targetTx.referenceId);
            onShowNotification('Lançamento integrado (recibo/venda) removido com sucesso.', 'success');
          } else {
            onShowNotification('Não foi possível identificar o recibo correspondente.', 'error');
          }
        } else {
          await onDeleteTransaction(id);
          onShowNotification('Transação financeira excluída com sucesso.', 'success');
        }
      } catch (err) {
        onShowNotification('Falha ao excluir transação.', 'error');
      }
    }
  };

  // 9. Excel Exporter
  const handleExportExcel = () => {
    if (filteredTransactions.length === 0) {
      onShowNotification('Nenhuma transação disponível para exportar com estes filtros.', 'error');
      return;
    }

    const reportRows = filteredTransactions.map((tx, index) => ({
      'Nº': index + 1,
      'Data': formatDateBR(tx.date),
      'Tipo': tx.type === 'income' ? 'RECEITA (+)' : 'DESPESA (-)',
      'Valor': tx.amount,
      'Categoria': tx.category,
      'Descrição': tx.description,
      'Método de Pagamento': getPaymentMethodName(tx.paymentMethod),
      'Situação': tx.status === 'paid' ? 'Paga/Quitada' : 'Pendente/Agendada',
      'Origem': tx.id.startsWith('virtual-') ? 'Automático (Recibo/Venda)' : 'Lançamento Manual'
    }));

    // Create workbook & worksheet
    const worksheet = XLSX.utils.json_to_sheet(reportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Fluxo de Caixa');

    // Calculate columns widths
    const max_width = reportRows.reduce((w, r) => Math.max(w, r.Descrição.length), 15);
    worksheet['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 18 }, { wch: max_width }, { wch: 20 }, { wch: 15 }, { wch: 25 }];

    // Save File
    XLSX.writeFile(workbook, `Fluxo_Caixa_${selectedPeriod}_${activeCompany?.name.replace(/\s+/g, '_') || 'Empresa'}.xlsx`);
    onShowNotification('Demonstrativo de fluxo de caixa exportado em Excel!', 'success');
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-[calc(env(safe-area-inset-bottom)+5rem)] md:pb-6 min-w-0 overflow-x-hidden">
      
      {/* Financial Header with Period and Actions */}
      <FinancialHeader
        activeCompany={activeCompany}
        selectedPeriod={selectedPeriod}
        weeklyLabel={weeklyLabel}
        closureMode={closureMode}
        isClosing={isClosing}
        onOpenAddModal={handleOpenAddModal}
        onExecuteAutoClosure={handleExecuteAutoClosure}
        onOpenClosureModal={() => handleOpenClosureModal()}
        onExportExcel={handleExportExcel}
        onOpenSettingsTab={() => setActiveFinancialTab('settings')}
      />

      {/* Financial Sub-Navigation Tabs */}
      <div className="flex sm:grid sm:grid-cols-4 xl:grid-cols-5 gap-1.5 border border-slate-200 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-900/80 p-1.5 rounded-2xl shadow-2xs overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveFinancialTab('overview')}
          className={`py-2 sm:py-2.5 px-3 sm:px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer text-center shrink-0 sm:shrink whitespace-nowrap ${
            activeFinancialTab === 'overview'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5 shrink-0" />
          <span>Visão Geral</span>
        </button>

        <button
          onClick={() => setActiveFinancialTab('receivables')}
          className={`py-2 sm:py-2.5 px-3 sm:px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer text-center shrink-0 sm:shrink whitespace-nowrap ${
            activeFinancialTab === 'receivables'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
          }`}
        >
          <Landmark className="w-3.5 h-3.5 shrink-0" />
          <span>A Receber</span>
          {pendingReceivablesCount > 0 && (
            <span className={`px-1.5 py-0.2 rounded-full text-[9px] sm:text-[10px] font-extrabold ml-1 shrink-0 ${
              activeFinancialTab === 'receivables'
                ? 'bg-white text-emerald-700'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
            }`}>
              {pendingReceivablesCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveFinancialTab('transactions')}
          className={`py-2 sm:py-2.5 px-3 sm:px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer text-center shrink-0 sm:shrink whitespace-nowrap ${
            activeFinancialTab === 'transactions'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>Movimentações</span>
          <span className="bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full ml-0.5 shrink-0">
            {filteredTransactions.length}
          </span>
        </button>

        <button
          onClick={() => setActiveFinancialTab('history')}
          className={`py-2 sm:py-2.5 px-3 sm:px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-1.5 cursor-pointer text-center shrink-0 sm:shrink whitespace-nowrap ${
            activeFinancialTab === 'history'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Histórico</span>
          <span className="bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full ml-0.5 shrink-0">
            {closuresHistory.filter(c => c.companyId === activeCompanyId).length}
          </span>
        </button>

        <button
          onClick={() => setActiveFinancialTab('settings')}
          className={`hidden xl:flex py-2 sm:py-2.5 px-3 sm:px-2 text-[11px] sm:text-xs font-bold rounded-xl transition-all items-center justify-center space-x-1.5 cursor-pointer text-center shrink-0 sm:shrink whitespace-nowrap ${
            activeFinancialTab === 'settings'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
          }`}
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          <span>Configurações</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[9px] uppercase font-extrabold ml-0.5 shrink-0 ${
            closureMode === 'automatic' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
          }`}>
            {closureMode === 'automatic' ? 'Auto' : 'Manual'}
          </span>
        </button>
      </div>

      {/* TAB 1: VISÃO GERAL */}
      {activeFinancialTab === 'overview' && (
        <div className="space-y-4 animate-fade-in">
          {/* Quick Period Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs shadow-2xs">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400 font-bold uppercase text-[10px] tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-emerald-600" />
              <span>Competência Visualizada:</span>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              {(['weekly', 'month', 'last30', 'year', 'all'] as const).map(pKey => (
                <button
                  key={pKey}
                  onClick={() => setSelectedPeriod(pKey)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedPeriod === pKey
                      ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {pKey === 'weekly' ? 'Semana Atual' : pKey === 'month' ? 'Este Mês' : pKey === 'last30' ? 'Últimos 30 Dias' : pKey === 'year' ? 'Este Ano' : 'Tudo'}
                </button>
              ))}
            </div>
          </div>

          {/* 1. Resumo Financeiro Principal (Hero Saldo + 3 Cards) */}
          <FinancialSummaryCards
            netBalance={netBalance}
            totalIncomes={totalIncomes}
            totalExpenses={totalExpenses}
            totalReceivable={receivablesAttentionStats.totalReceivable}
            overdueReceivable={receivablesAttentionStats.overdueAmount}
            overdueCount={receivablesAttentionStats.overdueCount}
            onNavigateToReceivables={() => setActiveFinancialTab('receivables')}
          />

          {/* 2. Área "Precisa de Atenção" */}
          <FinancialAttentionPanel
            overdueCount={receivablesAttentionStats.overdueCount}
            overdueAmount={receivablesAttentionStats.overdueAmount}
            dueTodayCount={receivablesAttentionStats.dueTodayCount}
            dueNext7DaysCount={receivablesAttentionStats.dueNext7DaysCount}
            priorUnclosedCount={priorUnclosedCount}
            priorUnclosedBalance={priorUnclosedBalance}
            onNavigateToOverdue={() => setActiveFinancialTab('receivables')}
            onNavigateToUpcoming={() => setActiveFinancialTab('receivables')}
            onOpenClosure={() => handleOpenClosureModal('prior_weeks')}
          />

          {/* 3. Movimentações Recentes (Top 6) */}
          <RecentTransactionsList
            transactions={filteredTransactions}
            receipts={receipts}
            clients={clients}
            onViewAllTransactions={() => setActiveFinancialTab('transactions')}
            onOpenAddModal={handleOpenAddModal}
            onOpenEditModal={handleOpenEditModal}
            onDeleteTx={handleDeleteTx}
          />
        </div>
      )}

      {/* TAB: MOVIMENTAÇÕES (EXTRATO COMPLETO + FILTROS + GRÁFICOS) */}
      {activeFinancialTab === 'transactions' && (
        <div className="space-y-5 animate-fade-in">
          {/* Warning Banner for Unclosed Weekly Cash / Prior Weeks */}
          {priorUnclosedCount > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border-2 border-amber-300 dark:border-amber-700/80 rounded-2xl p-4 shadow-sm space-y-4 animate-fade-in">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="bg-amber-500 text-white p-2.5 rounded-xl shrink-0 mt-0.5 shadow-sm">
                    <AlertCircle className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs font-black text-amber-950 dark:text-amber-200 uppercase tracking-wider">
                        ⚠️ Caixa Semanal Anterior Aberto
                      </h4>
                      <span className="bg-amber-200/90 dark:bg-amber-900 text-amber-950 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700 text-[10px] font-black px-2 py-0.5 rounded-md">
                        {priorUnclosedCount} lançamento(s) em aberto
                      </span>
                    </div>
                    <p className="text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
                      O caixa de semana(s) anterior(es) não foi fechado no {preferredClosureDay === '6' ? 'sábado' : 'dia configurado'} e continua <strong>ABERTO ACUMULANDO</strong> com a semana atual.
                      Saldo pendente acumulado: <strong className="text-amber-950 dark:text-amber-100 font-black">{formatCurrency(priorUnclosedBalance)}</strong> ({priorUnclosedCount} lançamentos).
                    </p>
                  </div>
                </div>

                <div className="shrink-0 w-full md:w-auto flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPriorBreakdownOpen(!isPriorBreakdownOpen)}
                    className="w-full sm:w-auto bg-white dark:bg-zinc-800 hover:bg-amber-100/60 dark:hover:bg-zinc-700 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-bold px-3.5 py-2.5 rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    {isPriorBreakdownOpen ? (
                      <>
                        <EyeOff className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                        <span>Ocultar Lançamentos</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                        <span>Ver Lançamentos ({priorUnclosedCount})</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenClosureModal('prior_weeks')}
                    className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>Resolver / Fechar Caixa Pendente</span>
                  </button>
                </div>
              </div>

              {/* EXPANDED BREAKDOWN OF UNCLOSED TRANSACTIONS */}
              {isPriorBreakdownOpen && (
                <div className="bg-white/95 dark:bg-zinc-900 rounded-xl border border-amber-200/90 dark:border-amber-700/60 p-3.5 sm:p-4 shadow-sm space-y-3.5 mt-2 animate-fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-150 dark:border-zinc-800">
                    <div>
                      <h5 className="text-xs font-bold text-amber-950 dark:text-amber-200 uppercase tracking-wide flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-600" />
                        <span>Composição Detalhada do Saldo Pendente ({priorUnclosedCount} lançamentos)</span>
                      </h5>
                      <p className="text-[11px] text-amber-800 dark:text-amber-400 mt-0.5">
                        Rastreabilidade e auditoria de cada centavo em aberto antes do fechamento.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isPriorMathExact ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold px-2.5 py-1 rounded-lg">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Conferência Matemática Exata (Dif: R$ 0,00)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-rose-50 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold px-2.5 py-1 rounded-lg">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Inconsistência de {formatCurrency(Math.abs(priorCalculatedSum - priorUnclosedBalance))}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Summary Metric Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-amber-50/70 dark:bg-zinc-800 p-2.5 rounded-lg border border-amber-200/60 dark:border-zinc-700">
                      <span className="text-[9px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Total Entradas</span>
                      <span className="text-sm font-black text-emerald-600 block mt-0.5">
                        {formatCurrency(priorUnclosedIncome)}
                      </span>
                    </div>
                    <div className="bg-amber-50/70 dark:bg-zinc-800 p-2.5 rounded-lg border border-amber-200/60 dark:border-zinc-700">
                      <span className="text-[9px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Total Saídas</span>
                      <span className="text-sm font-black text-rose-600 block mt-0.5">
                        {formatCurrency(priorUnclosedExpense)}
                      </span>
                    </div>
                    <div className="bg-amber-50/70 dark:bg-zinc-800 p-2.5 rounded-lg border border-amber-200/60 dark:border-zinc-700">
                      <span className="text-[9px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Soma Calculada</span>
                      <span className="text-sm font-black text-amber-950 dark:text-amber-200 block mt-0.5">
                        {formatCurrency(priorCalculatedSum)}
                      </span>
                    </div>
                    <div className="bg-amber-100/70 dark:bg-zinc-800 p-2.5 rounded-lg border border-amber-300 dark:border-zinc-700">
                      <span className="text-[9px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">Saldo Exibido</span>
                      <span className="text-sm font-black text-amber-950 dark:text-amber-100 block mt-0.5">
                        {formatCurrency(priorUnclosedBalance)}
                      </span>
                    </div>
                  </div>

                  {/* Items List */}
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {unclosedPriorTxs.map((tx, idx) => {
                      const audit = getTransactionAuditInfo(tx);
                      return (
                        <div
                          key={tx.id || idx}
                          className="bg-slate-50 dark:bg-zinc-800/80 hover:bg-slate-100/80 dark:hover:bg-zinc-800 transition-colors border border-slate-200 dark:border-zinc-700 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                                audit.originBadge === 'PARCELA'
                                  ? 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-800'
                                  : audit.originBadge === 'VENDA'
                                  ? 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800'
                                  : audit.originBadge === 'OS' || audit.originBadge === 'RECIBO'
                                  ? 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/80 dark:text-sky-300 dark:border-sky-800'
                                  : 'bg-slate-200 text-slate-800 border-slate-300 dark:bg-zinc-700 dark:text-zinc-200'
                              }`}>
                                {audit.originBadge}
                              </span>

                              {audit.documentNumber && (
                                <span className="text-[10px] font-bold bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700">
                                  {audit.documentNumber}
                                </span>
                              )}
                              {audit.linkedOS && (
                                <span className="text-[10px] font-bold bg-sky-50 dark:bg-sky-950/80 text-sky-700 dark:text-sky-300 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                  {audit.linkedOS}
                                </span>
                              )}

                              <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800">
                                Em Aberto (Liquidado)
                              </span>

                              <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium ml-auto sm:ml-0">
                                {formatDateBR(tx.date)}
                              </span>
                            </div>

                            <p className="font-bold text-slate-800 dark:text-zinc-100 text-xs truncate">
                              {tx.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                              {audit.clientDisplay && (
                                <span>Cliente: <strong className="text-slate-700 dark:text-zinc-200 font-semibold">{audit.clientDisplay}</strong></span>
                              )}
                              <span>Forma: <strong className="text-slate-700 dark:text-zinc-200 font-semibold">{getPaymentMethodName(tx.paymentMethod)}</strong></span>
                              <span>Categoria: <strong className="text-slate-700 dark:text-zinc-200 font-semibold">{tx.category}</strong></span>
                            </div>

                            <div className="text-[9px] text-slate-400 font-mono">
                              ID: {tx.id} | closureId: {tx.closureId || 'nenhum'} | closed: {String(tx.closed || false)}
                            </div>
                          </div>

                          <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200 dark:border-zinc-700">
                            <span className={`text-sm font-black ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {tx.type === 'income' ? 'Entrada' : 'Saída'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Info OS Integration Banner */}
          <div className="bg-sky-50/60 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900 rounded-xl p-4 flex items-start gap-3">
            <span className="p-1.5 bg-sky-100/80 dark:bg-sky-900/60 rounded-lg text-sky-700 dark:text-sky-300 font-bold text-sm shrink-0">💡</span>
            <div className="text-xs text-sky-800 dark:text-sky-300 leading-relaxed">
              <p className="font-bold">Integração Automática com Ordens de Serviço (OS)</p>
              <p className="mt-0.5 text-sky-700/90 dark:text-sky-400">
                Ordens de Serviço ativas não entram diretamente no fluxo de caixa enquanto estão pendentes de aprovação ou execução.
                Para que o valor entre no seu fluxo financeiro, clique em <strong className="font-semibold text-sky-900 dark:text-sky-200">"Gerar Recibo / Dar Baixa"</strong> na aba de Ordens de Serviço. Isso criará o recibo de entrada correspondente de forma automatizada.
              </p>
            </div>
          </div>

          {/* Filter Options box */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-4">
            <div className="flex items-center space-x-2 text-slate-700 dark:text-zinc-300">
              <Filter className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-bold uppercase tracking-wider">Filtros de Pesquisa &amp; Competência</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              {/* Period Selection */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Competência</label>
                <select
                  value={selectedPeriod}
                  onChange={(e: any) => setSelectedPeriod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg py-2 px-3 text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="weekly">{weeklyLabel}</option>
                  <option value="month">Este Mês</option>
                  <option value="last30">Últimos 30 Dias</option>
                  <option value="year">Este Ano</option>
                  <option value="all">Todo o Histórico</option>
                </select>
              </div>

              {/* Type filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tipo Lançamento</label>
                <select
                  value={filterType}
                  onChange={(e: any) => setFilterType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg py-2 px-3 text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="all">Todos os Tipos</option>
                  <option value="income">Entradas / Receitas</option>
                  <option value="expense">Saídas / Despesas</option>
                </select>
              </div>

              {/* Status filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Situação / Status</label>
                <select
                  value={filterStatus}
                  onChange={(e: any) => setFilterStatus(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg py-2 px-3 text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="all">Todas as Situações</option>
                  <option value="paid">Liquidadas / Pagas</option>
                  <option value="pending">Agendadas / Pendentes</option>
                </select>
              </div>

              {/* Category filter */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Categoria</label>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg py-2 px-3 text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="all">Todas as Categorias</option>
                  {COMMON_CATEGORIES.map(cat => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </select>
              </div>

              {/* Search Input */}
              <div className="relative">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Buscar termo</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Descrição, valor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 rounded-lg py-2 pl-8 pr-3 text-xs focus:outline-hidden focus:ring-1 focus:ring-emerald-500 placeholder-slate-400"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Extra options bar */}
            <div className="flex flex-wrap items-center justify-between pt-3 mt-1 border-t border-slate-100 dark:border-zinc-800 gap-2">
              <label className="flex items-center space-x-2 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showClosed}
                  onChange={(e) => setShowClosed(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                />
                <span className="font-medium">Exibir lançamentos fechados/zerados anteriormente</span>
              </label>
              <button
                onClick={() => setIsHistoryModalOpen(true)}
                className="flex items-center space-x-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 font-semibold cursor-pointer py-1 px-2.5 rounded-lg hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all active:scale-95"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Ver Histórico de Fechamentos ({closuresHistory.length})</span>
              </button>
            </div>
          </div>

          {/* Operational ledger - combined list of transactions */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700 dark:bg-zinc-300"></span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                  Extrato Financeiro Completo ({filteredTransactions.length} Lançamentos)
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">Lançamentos mais recentes no topo</span>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-12 text-center text-slate-400 italic text-sm">
                Nenhuma transação financeira corresponde aos filtros aplicados neste período.
              </div>
            ) : (
              <>
                {/* Mobile Cards List (< md) */}
                <div className="block md:hidden divide-y divide-slate-100 dark:divide-zinc-800">
                  {filteredTransactions.map(tx => {
                    const isVirtual = tx.id.startsWith('virtual-');
                    return (
                      <div key={tx.id} className="p-3.5 sm:p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                isVirtual 
                                  ? 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800' 
                                  : 'bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800'
                              }`}>
                                {isVirtual ? 'Automático' : 'Manual'}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {formatDateBR(tx.date)}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 mt-1 break-words">
                              {tx.description}
                            </h4>
                          </div>

                          <div className="text-right shrink-0">
                            <span className={`text-sm font-black font-mono block ${
                              tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}>
                              {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                            </span>
                            <span className={`inline-flex items-center px-1.5 py-0.2 rounded-full text-[9px] font-extrabold mt-0.5 ${
                              tx.status === 'paid' 
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            }`}>
                              {tx.status === 'paid' ? 'Liquidada' : 'Agendada'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-zinc-800/80 text-[11px] text-slate-500 dark:text-zinc-400">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="truncate">{tx.category}</span>
                            <span>•</span>
                            <span className="capitalize">{getPaymentMethodName(tx.paymentMethod)}</span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <button
                              onClick={() => handleOpenEditModal(tx)}
                              className="p-1.5 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                              title={isVirtual ? "Editar Lançamento Integrado" : "Editar Transação"}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTx(tx.id)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                              title={isVirtual ? "Excluir Lançamento Integrado" : "Excluir Transação"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table View (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-zinc-800/60 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-zinc-800">
                        <th className="py-3 px-4">Data</th>
                        <th className="py-3 px-4">Origem</th>
                        <th className="py-3 px-4">Descrição</th>
                        <th className="py-3 px-4">Categoria</th>
                        <th className="py-3 px-4">Método</th>
                        <th className="py-3 px-4">Situação</th>
                        <th className="py-3 px-4 text-right">Valor</th>
                        <th className="py-3 px-4 text-center">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {filteredTransactions.map(tx => {
                        const isVirtual = tx.id.startsWith('virtual-');
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/40 transition-colors text-xs text-slate-700 dark:text-zinc-300">
                            <td className="py-3.5 px-4 font-mono font-medium whitespace-nowrap">
                              {formatDateBR(tx.date)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {isVirtual ? (
                                <span className="bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                                  Automático
                                </span>
                              ) : (
                                <span className="bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800 text-[10px] px-2 py-0.5 rounded-full font-bold">
                                  Manual
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-100">
                              {tx.description}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                              {tx.category}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="capitalize">{getPaymentMethodName(tx.paymentMethod)}</span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                tx.status === 'paid' 
                                  ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' 
                                  : 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              }`}>
                                {tx.status === 'paid' ? 'Liquidada' : 'Agendada'}
                              </span>
                            </td>
                            <td className={`py-3.5 px-4 text-right font-bold font-mono whitespace-nowrap ${
                              tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                            }`}>
                              {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                            </td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center space-x-2">
                                <button
                                  onClick={() => handleOpenEditModal(tx)}
                                  className="p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                                  title={isVirtual ? "Editar Lançamento Integrado" : "Editar Transação"}
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteTx(tx.id)}
                                  className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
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
          </div>

          {/* Graphs breakdown layout */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Expenses by Category chart */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200 flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  <span>Saídas / Despesas por Categoria</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-400">{formatCurrency(totalExpenses)} Total</span>
              </div>

              {expensesByCategory.length === 0 ? (
                <div className="text-center py-10 text-slate-400 italic text-xs">
                  Nenhuma despesa liquidada registrada no período.
                </div>
              ) : (
                <div className="space-y-4">
                  {expensesByCategory.map(item => {
                    const percentage = (item.amount / (totalExpenses || 1)) * 100;
                    const progressWidth = (item.amount / maxExpenseAmount) * 100;
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex justify-between items-center text-xs font-medium text-slate-700 dark:text-zinc-300">
                          <span className="truncate">{item.category}</span>
                          <div className="flex items-center space-x-2 font-mono">
                            <span className="text-slate-900 dark:text-zinc-100 font-bold">{formatCurrency(item.amount)}</span>
                            <span className="text-[10px] text-slate-400">({percentage.toFixed(0)}%)</span>
                          </div>
                        </div>
                        <div className="h-2.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-rose-500 rounded-full transition-all duration-500"
                            style={{ width: `${progressWidth}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Incomes by Category chart */}
            <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200 flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Entradas por Categoria</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-400">{formatCurrency(totalIncomes)} Total</span>
              </div>

              {incomesByCategory.length === 0 ? (
                <div className="text-center py-10 text-slate-400 italic text-xs">
                  Nenhuma receita liquidada registrada no período.
                </div>
              ) : (
                <div className="space-y-4">
                  {incomesByCategory.map(item => {
                    const percentage = (item.amount / (totalIncomes || 1)) * 100;
                    const progressWidth = (item.amount / maxIncomeAmount) * 100;
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex justify-between items-center text-xs font-medium text-slate-700 dark:text-zinc-300">
                          <span className="truncate">{item.category}</span>
                          <div className="flex items-center space-x-2 font-mono">
                            <span className="text-slate-900 dark:text-zinc-100 font-bold">{formatCurrency(item.amount)}</span>
                            <span className="text-[10px] text-slate-400">({percentage.toFixed(0)}%)</span>
                          </div>
                        </div>
                        <div className="h-2.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                            style={{ width: `${progressWidth}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: A RECEBER (CONTAS A RECEBER) */}
      {activeFinancialTab === 'receivables' && (
        <ReceivablesView
          receipts={receipts}
          transactions={transactions}
          clients={clients}
          companies={companies}
          employees={employees}
          activeCompanyId={activeCompanyId}
          onUpdateReceipt={onUpdateReceipt}
          onUpdateTransaction={onUpdateTransaction}
          onShowNotification={onShowNotification}
        />
      )}

      {/* SECTION 2: CONFIGURAÇÕES DE FECHAMENTO DE CAIXA */}
      {activeFinancialTab === 'settings' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Settings className="w-5 h-5 text-emerald-600" />
                <span>Configurações do Fechamento de Caixa</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Defina como o caixa da empresa é encerrado ao fim dos períodos e expedições comerciais.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">Modo Ativo:</span>
              <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                closureMode === 'automatic' ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-indigo-100 text-indigo-900 border border-indigo-300'
              }`}>
                {closureMode === 'automatic' ? '⚡ Automático' : '✋ Manual'}
              </span>
            </div>
          </div>

          {/* Cards for Mode Selection */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
              1. Selecione a Modalidade Operacional
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Manual Choice */}
              <div
                onClick={() => setClosureMode('manual')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all relative ${
                  closureMode === 'manual'
                    ? 'border-indigo-600 bg-indigo-50/60 shadow-md ring-2 ring-indigo-500/20'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`p-3 rounded-xl shrink-0 ${closureMode === 'manual' ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                    <Hand className="w-6 h-6" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900">Fechamento de Caixa Manual</h4>
                      {closureMode === 'manual' && (
                        <span className="bg-indigo-600 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      O gestor ou responsável realiza o fechamento do caixa manualmente sob demanda através do botão "Fechamento de Caixa".
                    </p>
                    
                    {/* Explicit rule indicator requested by user */}
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-amber-800">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Fechamento Semanal Manual:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-amber-900">
                        Se o caixa não for fechado manualmente no fim da semana, os lançamentos continuam <strong>ABERTOS</strong> e acumulam para a próxima semana e períodos seguintes.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Automatic Choice */}
              <div
                onClick={() => setClosureMode('automatic')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all relative ${
                  closureMode === 'automatic'
                    ? 'border-amber-500 bg-amber-50/60 shadow-md ring-2 ring-amber-500/20'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className={`p-3 rounded-xl shrink-0 ${closureMode === 'automatic' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
                    <Zap className="w-6 h-6" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900">Fechamento de Caixa Automático</h4>
                      {closureMode === 'automatic' && (
                        <span className="bg-amber-500 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      O sistema registra o fechamento do caixa e gera o demonstrativo consolidado automaticamente ao final do horário comercial configurado.
                    </p>

                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[3px]" />
                        <span>Execução ao Fim do Expediente:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-emerald-900">
                        Ao atingir o horário comercial programado ({businessClosingTime}), todos os lançamentos em aberto da competência são zerados e arquivados no histórico.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Horário comercial & periodicidade */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-600" />
              <span>2. Parâmetros de Horário Comercial & Frequência</span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Horário Comercial de Fechamento (Fim do Expediente)
                </label>
                <input
                  type="time"
                  value={businessClosingTime}
                  onChange={(e) => setBusinessClosingTime(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Horário em que o caixa é encerrado automaticamente quando o modo automático está ativo.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Dia Base do Fechamento Semanal
                </label>
                <select
                  value={preferredClosureDay}
                  onChange={(e) => setPreferredClosureDay(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="6">Sábado (Padrão Comercial)</option>
                  <option value="5">Sexta-feira (Fim de Semana Útil)</option>
                  <option value="0">Domingo</option>
                  <option value="1">Segunda-feira</option>
                  <option value="2">Terça-feira</option>
                  <option value="3">Quarta-feira</option>
                  <option value="4">Quinta-feira</option>
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Dia da semana em que o fechamento é realizado ou mantido em aberto com aviso acumulativo.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Periodicidade da Automação
                </label>
                <select
                  value={autoClosureFreq}
                  onChange={(e) => setAutoClosureFreq(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="daily">Diário (Ao atingir o fim do expediente todos os dias)</option>
                  <option value="weekly">Semanal (Ao atingir o fim do expediente no dia configurado)</option>
                  <option value="monthly">Mensal (Ao atingir o fim do expediente no último dia do mês)</option>
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Define a frequência de consolidação periódica dos demonstrativos de caixa.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Status Atual do Sistema: <strong className="text-slate-900">{closureMode === 'automatic' ? `Fechamento Automático programado para ${businessClosingTime}` : 'Fechamento Manual com acúmulo contínuo e avisos ativado'}</strong>
              </div>

              <div className="flex gap-2">
                {closureMode === 'automatic' && (
                  <button
                    type="button"
                    onClick={handleExecuteAutoClosure}
                    disabled={isClosing}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95"
                  >
                    <Zap className="w-4 h-4 fill-amber-200 text-amber-200" />
                    <span>Executar Fechamento Auto Agora</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSaveClosureSettings(closureMode, autoClosureFreq, preferredClosureDay, businessClosingTime)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Check className="w-4 h-4 stroke-[3px]" />
                  <span>Salvar Configurações de Fechamento</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Configuração Padrão da Divisão de Lucros */}
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Percent className="w-4 h-4 text-indigo-600" />
                  <span>3. Configuração Padrão da Divisão de Lucros (Sócios e Participantes)</span>
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Defina os participantes e percentuais padrão da empresa. Esta configuração é reutilizada automaticamente em todos os novos fechamentos de caixa.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSettingsDivideEqually}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer"
                >
                  Dividir Igualmente
                </button>
              </div>
            </div>

            {/* List of default participants */}
            <div className="space-y-2.5 bg-white p-4 rounded-xl border border-slate-200">
              {settingsParticipants.map((part, index) => {
                const employeeList = employees.filter(e => e.companyId === activeCompanyId);
                return (
                  <div key={part.id} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 flex-1 w-full">
                      <span className="text-xs font-bold text-slate-400 w-5">{index + 1}</span>
                      <div className="flex-1">
                        <input
                          type="text"
                          placeholder="Nome do Participante / Sócio"
                          value={part.name}
                          onChange={(e) => handleSettingsUpdateName(part.id, e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium text-slate-700"
                          list={`settings-employees-list-${part.id}`}
                        />
                        <datalist id={`settings-employees-list-${part.id}`}>
                          {employeeList.map(e => (
                            <option key={e.id} value={e.name} />
                          ))}
                        </datalist>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end shrink-0">
                      <div className="w-28 relative">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          placeholder="%"
                          value={part.percentage || ''}
                          onChange={(e) => handleSettingsUpdatePercentage(part.id, parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-slate-200 rounded-lg py-2 pl-3 pr-7 text-xs text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700"
                        />
                        <span className="absolute right-2.5 top-2.5 text-[10px] font-bold text-slate-400">%</span>
                      </div>

                      <button
                        type="button"
                        disabled={settingsParticipants.length <= 1}
                        onClick={() => handleSettingsRemoveParticipant(part.id)}
                        className={`p-2 rounded-lg border transition-all ${
                          settingsParticipants.length <= 1
                            ? 'text-slate-300 border-slate-100 bg-slate-50 cursor-not-allowed'
                            : 'text-rose-600 border-rose-100 bg-rose-50/50 hover:bg-rose-50 cursor-pointer active:scale-95'
                        }`}
                        title="Remover participante"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSettingsAddParticipant}
                  className="flex items-center space-x-1 text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar Participante</span>
                </button>

                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="text-slate-500">
                    Soma das Porcentagens: <strong className={settingsSumPercentages === 100 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>{settingsSumPercentages}%</strong>
                  </span>
                </div>
              </div>
            </div>

            {settingsSumPercentages !== 100 && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  A soma das porcentagens da configuração padrão deve ser exatamente <strong>100%</strong> (atualmente está em {settingsSumPercentages}%).
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={settingsSumPercentages !== 100}
                onClick={handleSaveSettingsProfitSharing}
                className={`font-bold px-6 py-2.5 rounded-xl text-xs transition-all shadow-xs flex items-center gap-1.5 active:scale-95 ${
                  settingsSumPercentages === 100
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                }`}
              >
                <Check className="w-4 h-4 stroke-[3px]" />
                <span>Salvar Divisão Padrão da Empresa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: HISTÓRICO DE FECHAMENTOS (INLINE VIEW) */}
      {activeFinancialTab === 'history' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-600" />
                <span>Histórico de Fechamentos de Caixa</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Relatórios e demonstrativos de competências encerradas anteriormente.
              </p>
            </div>
          </div>

          {closuresHistory.filter(c => c.companyId === activeCompanyId).length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-600">Nenhum fechamento registrado para esta empresa.</p>
              <p className="text-[11px] text-slate-400 mt-1">Realize um fechamento manual ou aguarde o fechamento automático programado.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card List (< md) */}
              <div className="block md:hidden divide-y divide-slate-100 dark:divide-zinc-800">
                {closuresHistory
                  .filter(c => c.companyId === activeCompanyId)
                  .map((item, idx) => (
                    <div key={item.id || idx} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                              item.isAutomatic ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                            }`}>
                              {item.isAutomatic ? '⚡ Auto' : '✋ Manual'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(item.closedAt).toLocaleString('pt-BR')}
                            </span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-100 mt-1">
                            {item.periodLabel}
                          </h4>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lucro Líquido</span>
                          <span className="text-sm font-black text-slate-900 dark:text-zinc-100 font-mono">
                            {formatCurrency(item.netProfit)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800 text-xs">
                        <div className="bg-emerald-50/60 dark:bg-emerald-950/30 p-2 rounded-lg">
                          <span className="text-[10px] text-slate-400 block">Entradas</span>
                          <span className="font-bold text-emerald-600 font-mono">{formatCurrency(item.totalIncome)}</span>
                        </div>
                        <div className="bg-rose-50/60 dark:bg-rose-950/30 p-2 rounded-lg">
                          <span className="text-[10px] text-slate-400 block">Saídas</span>
                          <span className="font-bold text-rose-600 font-mono">{formatCurrency(item.totalExpense)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                      <th className="py-3 px-4">Data do Fechamento</th>
                      <th className="py-3 px-4">Competência / Período</th>
                      <th className="py-3 px-4">Tipo</th>
                      <th className="py-3 px-4 text-right">Entradas</th>
                      <th className="py-3 px-4 text-right">Saídas</th>
                      <th className="py-3 px-4 text-right">Lucro Líquido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {closuresHistory
                      .filter(c => c.companyId === activeCompanyId)
                      .map((item, idx) => (
                        <tr key={item.id || idx} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-mono font-medium text-slate-700">
                            {new Date(item.closedAt).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-800">
                            {item.periodLabel}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              item.isAutomatic ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                            }`}>
                              {item.isAutomatic ? '⚡ Auto' : '✋ Manual'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-emerald-600">
                            {formatCurrency(item.totalIncome)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-rose-600">
                            {formatCurrency(item.totalExpense)}
                          </td>
                          <td className="py-3 px-4 text-right font-black text-slate-900">
                            {formatCurrency(item.netProfit)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Operational Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-100 dark:border-zinc-800 shadow-2xl max-w-md w-full max-h-[92dvh] flex flex-col overflow-hidden animate-slide-up">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-950 shrink-0">
              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-100 tracking-tight uppercase">
                {editingTx ? 'Editar Transação Financeira' : 'Registrar Lançamento Manual'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-slate-200/60 dark:hover:bg-zinc-800 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form body */}
            <form onSubmit={handleSaveTransaction} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              
              {/* Type toggle: Receita vs Despesa */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Tipo de Lançamento {editingTx?.id.startsWith('virtual-') && <span className="text-[9px] text-indigo-500 font-bold">(INTEGRADO)</span>}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={editingTx?.id.startsWith('virtual-')}
                    onClick={() => {
                      setTxType('income');
                      if (txCategory === 'Aluguel' || txCategory === 'Peças' || txCategory === 'Salários') {
                        setTxCategory('Outros');
                      }
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 border cursor-pointer ${
                      txType === 'income'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white hover:bg-slate-50 text-slate-500 border-slate-200'
                    } ${editingTx?.id.startsWith('virtual-') ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Receita / Entrada</span>
                  </button>
                  <button
                    type="button"
                    disabled={editingTx?.id.startsWith('virtual-')}
                    onClick={() => setTxType('expense')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 border cursor-pointer ${
                      txType === 'expense'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-white hover:bg-slate-50 text-slate-500 border-slate-200'
                    } ${editingTx?.id.startsWith('virtual-') ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    <TrendingDown className="w-3.5 h-3.5" />
                    <span>Despesa / Saída</span>
                  </button>
                </div>
              </div>

              {/* Amount & Date row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-bold rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Data do Lançamento
                  </label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
              </div>

              {/* Category selector */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Categoria Financeira
                </label>
                <select
                  disabled={editingTx?.id.startsWith('virtual-')}
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className={`w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                    editingTx?.id.startsWith('virtual-') ? 'opacity-65 cursor-not-allowed' : ''
                  }`}
                >
                  {COMMON_CATEGORIES.map(cat => {
                    // Prevent Rent/Salaries/Pieces selection easily for incomes if not necessary
                    if (txType === 'income' && ['Aluguel', 'Peças', 'Salários', 'Combustível', 'Energia / Água', 'Telefone / Internet'].includes(cat.value)) {
                      return null;
                    }
                    return (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    );
                  })}
                </select>
                {editingTx?.id.startsWith('virtual-') && (
                  <p className="text-[10px] text-indigo-600 mt-1">
                    * A categoria é gerada automaticamente com base no tipo do recibo/venda.
                  </p>
                )}
              </div>

              {/* Description Input */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Descrição do Lançamento
                </label>
                <input
                  type="text"
                  placeholder="Ex: Pagamento da conta de luz de junho"
                  required
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {/* Payment Method Selector */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Forma de Pagamento
                </label>
                <select
                  value={txPaymentMethod}
                  onChange={(e: any) => setTxPaymentMethod(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="pix">PIX</option>
                  <option value="money">Dinheiro</option>
                  <option value="credit">Cartão de Crédito</option>
                  <option value="debit">Cartão de Débito</option>
                  <option value="transfer">Transferência Bancária</option>
                  <option value="fiado">Fiado / Crediário</option>
                </select>
              </div>

              {/* Status Selector */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Situação do Lançamento
                </label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setTxStatus('paid')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-all border flex items-center justify-center gap-1 cursor-pointer ${
                      txStatus === 'paid'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold'
                        : 'bg-white text-slate-500 border-slate-200'
                    }`}
                  >
                    {txStatus === 'paid' && <Check className="w-3.5 h-3.5" />}
                    <span>Pago / Liquidado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxStatus('pending')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-all border flex items-center justify-center gap-1 cursor-pointer ${
                      txStatus === 'pending'
                        ? 'bg-amber-50 text-amber-700 border-amber-200 font-bold'
                        : 'bg-white text-slate-500 border-slate-200'
                    }`}
                  >
                    {txStatus === 'pending' && <Check className="w-3.5 h-3.5" />}
                    <span>Pendente / Agenda</span>
                  </button>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex gap-2 pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs transition-all shadow-md cursor-pointer text-center"
                >
                  {editingTx ? 'Atualizar Lançamento' : 'Registrar Lançamento'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 px-5 py-3 rounded-xl text-xs transition-all cursor-pointer font-medium"
                >
                  Cancelar
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* --- MODAL FECHAMENTO DE CAIXA & DIVISÃO DE LUCRO --- */}
      {isClosureModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden my-auto">
            {/* Header */}
            <div className="bg-indigo-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <div className="bg-indigo-800 p-2 rounded-xl shrink-0">
                  <Users className="w-5 h-5 text-indigo-200" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight">Fechamento de Caixa &amp; Divisão de Lucro</h3>
                  <p className="text-[10px] sm:text-xs text-indigo-200 mt-0.5">
                    Zera a competência atual e divide os lucros correspondentes
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsClosureModalOpen(false)}
                className="text-indigo-200 hover:text-white p-1 rounded-lg transition-all cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 flex-1 overflow-y-auto">
              
              {/* Selector Mode inside Closure Modal */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-700">Modo de Fechamento Ativo:</span>
                </div>
                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleSaveClosureSettings('manual', autoClosureFreq)}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      closureMode === 'manual' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Hand className="w-3 h-3" />
                    <span>Manual</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveClosureSettings('automatic', autoClosureFreq)}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      closureMode === 'automatic' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>Automático</span>
                  </button>
                </div>
              </div>

              {/* Scope Selection inside Closure Modal */}
              <div className="space-y-2 bg-indigo-50/70 border border-indigo-150 p-4 rounded-2xl">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="w-4 h-4 text-indigo-600" />
                    <span>Selecione o Escopo de Fechamento do Caixa</span>
                  </label>
                  <span className="text-[10px] bg-indigo-200/80 text-indigo-900 font-extrabold px-2 py-0.5 rounded-md">
                    {targetClosureTxs.length} Lançamentos
                  </span>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setClosureScope('accumulated')}
                    className={`p-3 rounded-xl text-xs font-bold border transition-all text-left flex flex-col cursor-pointer ${
                      closureScope === 'accumulated'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-500/20'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-extrabold flex items-center justify-between">
                      <span>Tudo Acumulado</span>
                      {unclosedAllTxs.length > 0 && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${closureScope === 'accumulated' ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                          {unclosedAllTxs.length}
                        </span>
                      )}
                    </span>
                    <span className={`text-[10px] mt-0.5 ${closureScope === 'accumulated' ? 'text-indigo-100' : 'text-slate-500'}`}>
                      Semanas Anteriores + Atual
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClosureScope('prior_weeks')}
                    className={`p-3 rounded-xl text-xs font-bold border transition-all text-left flex flex-col cursor-pointer ${
                      closureScope === 'prior_weeks'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-500/20'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-extrabold flex items-center justify-between">
                      <span>Semanas Anteriores</span>
                      {priorUnclosedCount > 0 && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${closureScope === 'prior_weeks' ? 'bg-indigo-500 text-white' : 'bg-amber-100 text-amber-800'}`}>
                          {priorUnclosedCount}
                        </span>
                      )}
                    </span>
                    <span className={`text-[10px] mt-0.5 ${closureScope === 'prior_weeks' ? 'text-indigo-100' : 'text-slate-500'}`}>
                      MANTÉM semana atual aberta
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClosureScope('current_week')}
                    className={`p-3 rounded-xl text-xs font-bold border transition-all text-left flex flex-col cursor-pointer ${
                      closureScope === 'current_week'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-500/20'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-extrabold flex items-center justify-between">
                      <span>Apenas Semana Atual</span>
                      {unclosedCurrentTxs.length > 0 && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${closureScope === 'current_week' ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-700'}`}>
                          {unclosedCurrentTxs.length}
                        </span>
                      )}
                    </span>
                    <span className={`text-[10px] mt-0.5 ${closureScope === 'current_week' ? 'text-indigo-100' : 'text-slate-500'}`}>
                      {formatDDMM(weeklyStart)} a {formatDDMM(weeklyEnd)}
                    </span>
                  </button>
                </div>
              </div>

              {/* Resumo Financeiro */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span>Resumo Financeiro da Competência Selecionada</span>
                  </h4>

                  <button
                    type="button"
                    onClick={() => setIsModalBreakdownOpen(!isModalBreakdownOpen)}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer flex items-center gap-1"
                  >
                    {isModalBreakdownOpen ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Ocultar Lançamentos</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver Lançamentos ({targetClosureTxs.length})</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Entradas</span>
                    <span className="text-sm font-black text-emerald-600 block mt-1">
                      {formatCurrency(closureTotalIncomes)}
                    </span>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Saídas</span>
                    <span className="text-sm font-black text-rose-600 block mt-1">
                      {formatCurrency(closureTotalExpenses)}
                    </span>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Lucro Líquido</span>
                    <span className={`text-sm font-black block mt-1 ${closureNetBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(closureNetBalance)}
                    </span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-500 font-medium flex items-center justify-between pt-1">
                  <span>Lançamentos selecionados para fechamento:</span>
                  <span className="font-bold text-slate-700">{targetClosureTxs.length} lançamentos ({formatCurrency(closureNetBalance)})</span>
                </div>

                {/* EXPANDABLE MODAL BREAKDOWN */}
                {isModalBreakdownOpen && (
                  <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 mt-2 animate-fade-in">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-[11px] font-bold text-slate-700 uppercase">
                        Auditoria dos {targetClosureTxs.length} Lançamentos Selecionados
                      </span>
                      {isClosureMathExact ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Diferença: R$ 0,00</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 text-rose-600" />
                          <span>Diferença: {formatCurrency(Math.abs(targetCalculatedSum - closureNetBalance))}</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {targetClosureTxs.map((tx, idx) => {
                        const audit = getTransactionAuditInfo(tx);
                        return (
                          <div
                            key={tx.id || idx}
                            className="p-2 bg-slate-50 border border-slate-150 rounded-lg flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-slate-200 text-slate-700">
                                  {audit.originBadge}
                                </span>
                                {audit.documentNumber && (
                                  <span className="text-[9px] font-bold text-slate-600">
                                    {audit.documentNumber}
                                  </span>
                                )}
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-500">{formatDateBR(tx.date)}</span>
                              </div>
                              <p className="font-semibold text-slate-800 truncate mt-0.5">
                                {tx.description}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className={`font-black ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Mathematical Inconsistency Warning */}
                {!isClosureMathExact && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-start gap-2 animate-fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-rose-950">Inconsistência encontrada no saldo pendente.</p>
                      <p className="mt-0.5 text-rose-800">
                        A soma dos itens ({formatCurrency(targetCalculatedSum)}) diverge do saldo apurado ({formatCurrency(closureNetBalance)}). Revise os lançamentos antes de fechar.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Divisão de Lucro */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                      <Percent className="w-3.5 h-3.5 text-slate-400" />
                      <span>Divisão do Lucro Líquido</span>
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Configuração da empresa carregada automaticamente. A soma das porcentagens deve ser exatamente 100%.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleResetToDefaultProfitSharing}
                      className="text-xs text-slate-500 hover:text-slate-800 font-medium hover:underline cursor-pointer"
                    >
                      Restaurar Padrão
                    </button>
                    <button
                      type="button"
                      onClick={handleDivideEqually}
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer"
                    >
                      Dividir Igualmente
                    </button>
                  </div>
                </div>

                {/* List of participants */}
                <div className="space-y-2">
                  {participants.map((part, index) => {
                    const employeeList = employees.filter(e => e.companyId === activeCompanyId);
                    const calculatedValue = (closureNetBalance * (part.percentage || 0)) / 100;

                    return (
                      <div key={part.id} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-3 sm:p-4 rounded-xl border border-slate-200">
                        {/* Top half: Name selection */}
                        <div className="flex items-center gap-2 flex-1 w-full">
                          <span className="text-xs font-bold text-slate-400 w-5">{index + 1}</span>
                          <div className="flex-1">
                            <input
                              type="text"
                              placeholder="Nome do Beneficiário"
                              value={part.name}
                              onChange={(e) => handleUpdateParticipantName(part.id, e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium text-slate-700"
                              list={`employees-list-${part.id}`}
                            />
                            <datalist id={`employees-list-${part.id}`}>
                              {employeeList.map(e => (
                                <option key={e.id} value={e.name} />
                              ))}
                            </datalist>
                          </div>
                        </div>

                        {/* Bottom half: percentage input + divided amount + remove button */}
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end shrink-0">
                          {/* Percentage input */}
                          <div className="w-24 relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              placeholder="%"
                              value={part.percentage || ''}
                              onChange={(e) => handleUpdateParticipantPercentage(part.id, parseFloat(e.target.value) || 0)}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 pl-2.5 pr-6 text-xs text-center focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700"
                            />
                            <span className="absolute right-2 top-2 text-[10px] font-bold text-slate-400">%</span>
                          </div>

                          {/* Divided Amount View */}
                          <div className="w-28 text-right bg-slate-50 border border-slate-100 rounded-lg py-1.5 px-2.5 text-xs font-bold text-slate-700 shrink-0">
                            {formatCurrency(calculatedValue)}
                          </div>

                          {/* Trash Button */}
                          <button
                            type="button"
                            disabled={participants.length <= 1}
                            onClick={() => handleRemoveParticipant(part.id)}
                            className={`p-1.5 rounded-lg border transition-all ${
                              participants.length <= 1
                                ? 'text-slate-300 border-slate-100 bg-slate-50 cursor-not-allowed'
                                : 'text-rose-600 border-rose-100 bg-rose-50/50 hover:bg-rose-50 cursor-pointer active:scale-95'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add participant and stats */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 gap-3">
                  <button
                    type="button"
                    onClick={handleAddParticipant}
                    className="flex items-center space-x-1 text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer self-start"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar Pessoa</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-x-4 gap-y-1 w-full sm:w-auto text-xs font-semibold">
                    <span className="text-slate-500">
                      Soma Porcentagens: <strong className={sumPercentages === 100 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>{sumPercentages}%</strong>
                    </span>
                    <span className="text-slate-500">
                      Total Partilhado: <strong className="text-slate-800 font-bold">{formatCurrency(closureNetBalance)}</strong>
                    </span>
                  </div>
                </div>

                {/* Checkbox to remember this configuration as tenant default */}
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="save-as-default-profit"
                    checked={saveAsDefaultProfitSharing}
                    onChange={(e) => setSaveAsDefaultProfitSharing(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                  />
                  <label htmlFor="save-as-default-profit" className="text-xs text-slate-600 font-medium cursor-pointer">
                    Salvar estas porcentagens como padrão permanente da empresa para os próximos fechamentos
                  </label>
                </div>
              </div>

              {sumPercentages !== 100 && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    Para confirmar o fechamento, ajuste as fatias de porcentagem para que a soma seja exatamente <strong className="font-bold text-amber-950">100%</strong> (atualmente está em {sumPercentages}%).
                  </p>
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="bg-slate-50 p-3 sm:p-4 border-t border-slate-200 flex flex-col sm:flex-row gap-2 justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsClosureModalOpen(false)}
                className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold px-4 py-2 sm:py-2.5 rounded-xl text-xs transition-all cursor-pointer active:scale-95"
              >
                Voltar / Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  let dateRangeLabel = `Fechamento Semanal (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`;
                  if (closureScope === 'accumulated') {
                    dateRangeLabel = `Fechamento Acumulado (Semanas Anteriores + Atual até ${formatDDMM(new Date().toISOString().substring(0, 10))})`;
                  } else if (closureScope === 'prior_weeks') {
                    dateRangeLabel = `Fechamento de Semanas Anteriores (Acumulado até ${formatDDMM(weeklyStart)})`;
                  } else if (closureScope === 'current_week') {
                    dateRangeLabel = `Fechamento da Semana Atual (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`;
                  }

                  const participantsWithAmounts = participants.map(p => ({
                    name: p.name,
                    percentage: p.percentage,
                    amount: parseFloat(((closureNetBalance * p.percentage) / 100).toFixed(2))
                  }));
                  generateClosurePDF({
                    periodLabel: dateRangeLabel,
                    totalIncome: closureTotalIncomes,
                    totalExpense: closureTotalExpenses,
                    netProfit: closureNetBalance,
                    participants: participantsWithAmounts,
                    transactionsCount: targetClosureTxs.length
                  }, targetClosureTxs);
                  onShowNotification('Demonstrativo PDF baixado para conferência.', 'success');
                }}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-150 font-bold px-3.5 py-2 sm:py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Emitir PDF (Conferência)</span>
              </button>
              <button
                type="button"
                disabled={sumPercentages !== 100 || isClosing || !isClosureMathExact}
                onClick={handleConfirmClosure}
                className={`font-bold px-4 py-2 sm:py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 ${
                  sumPercentages === 100 && !isClosing && isClosureMathExact
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                }`}
              >
                {isClosing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Fechando &amp; Zerando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3px] shrink-0" />
                    <span>Confirmar Fechamento</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL HISTÓRICO DE FECHAMENTOS DE CAIXA --- */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden my-auto">
            {/* Header */}
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <div className="bg-slate-800 p-2 rounded-xl shrink-0">
                  <Clock className="w-5 h-5 text-slate-300" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight">Histórico de Fechamentos de Caixa</h3>
                  <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">
                    Histórico de divisões e zeramento de competências da empresa ativa
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-all cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto bg-slate-50">
              {closuresHistory.filter(c => c.companyId === activeCompanyId).length === 0 ? (
                <div className="bg-white text-center py-10 px-4 rounded-xl border border-slate-150 text-slate-500 space-y-2">
                  <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">Nenhum fechamento registrado.</p>
                  <p className="text-[10px] text-slate-400 max-w-xs mx-auto">
                    Realize o primeiro fechamento clicando no botão "Fechamento de Caixa" no topo da página.
                  </p>
                </div>
              ) : (
                closuresHistory
                  .filter(c => c.companyId === activeCompanyId)
                  .map((closure) => (
                    <div key={closure.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
                      {/* Title & Info Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Competência</span>
                          <span className="text-xs font-black text-slate-700 mt-0.5 block">{closure.periodLabel}</span>
                          <span className="text-[9px] text-slate-400 block mt-0.5">Fechado em: {new Date(closure.closedAt).toLocaleString('pt-BR')}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              // We need to fetch closed items from state if they are available or we can build a mini fallback item
                              // Let's create dummy transactions to display in PDF in case actual list isn't matching perfectly
                              const closedManuals = transactions.filter(t => t.closureId === closure.id);
                              const closedReceipts = receipts.filter(r => r.closureId === closure.id);
                              
                              const dummyTransactions: Transaction[] = [];
                              closedManuals.forEach(t => dummyTransactions.push(t));
                              closedReceipts.forEach(r => {
                                dummyTransactions.push({
                                  id: r.id,
                                  companyId: r.companyId,
                                  type: 'income',
                                  amount: r.amount,
                                  date: r.date,
                                  category: r.type === 'used_sale' ? 'Venda de Equipamento' : 'Serviços',
                                  description: r.description || 'Lançamento Automático de Recibo',
                                  paymentMethod: r.paymentMethod,
                                  status: r.status,
                                  createdAt: r.createdAt
                                });
                              });

                              generateClosurePDF({
                                periodLabel: closure.periodLabel,
                                totalIncome: closure.totalIncome,
                                totalExpense: closure.totalExpense,
                                netProfit: closure.netProfit,
                                participants: closure.participants,
                                transactionsCount: dummyTransactions.length || (closure.closedTransactionIds?.length + closure.closedReceiptIds?.length) || 0
                              }, dummyTransactions);
                              onShowNotification('Relatório PDF do fechamento reemitido.', 'success');
                            }}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-150 font-bold px-3 py-1.5 rounded-lg text-[10px] transition-all cursor-pointer flex items-center justify-center gap-1 active:scale-95"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Reemitir PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Tem certeza que deseja excluir o histórico deste fechamento? Isso NÃO abrirá novamente os lançamentos.')) {
                                handleDeleteClosureHistory(closure.id);
                              }
                            }}
                            className="text-rose-600 hover:text-rose-800 p-1.5 rounded-lg hover:bg-rose-50 transition-all cursor-pointer"
                            title="Remover apenas o registro de histórico"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Financial summary metrics */}
                      <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-center">
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Entradas</span>
                          <span className="text-xs font-black text-emerald-600 block mt-0.5">{formatCurrency(closure.totalIncome)}</span>
                        </div>
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Saídas</span>
                          <span className="text-xs font-black text-rose-600 block mt-0.5">{formatCurrency(closure.totalExpense)}</span>
                        </div>
                        <div>
                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">L. Líquido</span>
                          <span className={`text-xs font-black block mt-0.5 ${closure.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatCurrency(closure.netProfit)}</span>
                        </div>
                      </div>

                      {/* Split division result */}
                      <div className="space-y-1.5">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Divisão dos Lucros realizada</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {closure.participants?.map((p: any, idx: number) => (
                            <div key={idx} className="bg-slate-50/50 p-2.5 rounded-lg border border-slate-150 flex items-center justify-between text-xs font-medium">
                              <span className="text-slate-600 font-semibold">{p.name} ({p.percentage}%)</span>
                              <span className="font-bold text-indigo-700">{formatCurrency(p.amount)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>

            {/* Actions Footer */}
            <div className="bg-slate-100 p-3 sm:p-4 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer active:scale-95"
              >
                Fechar Painel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL CONFIGURAÇÃO DE FECHAMENTO (MANUAL VS AUTOMÁTICO) --- */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden my-auto">
            {/* Header */}
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <div className="bg-slate-800 p-2 rounded-xl shrink-0">
                  <Sliders className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold tracking-tight">Configurar Modo de Fechamento de Caixa</h3>
                  <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">
                    Defina o comportamento operacional do encerramento das competências
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsConfigModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-all cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 flex-1 overflow-y-auto">
              {/* Choice Cards */}
              <div className="space-y-3">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Selecione o Modo Operacional
                </label>

                {/* Option 1: Manual */}
                <div 
                  onClick={() => handleSaveClosureSettings('manual', autoClosureFreq)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    closureMode === 'manual'
                      ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${closureMode === 'manual' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Hand className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-800">Fechamento Manual (Padrão)</h4>
                        {closureMode === 'manual' && (
                          <span className="bg-indigo-600 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase">Ativo</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        O gestor revisa individualmente as receitas, despesas e distribuição entre sócios antes de confirmar o zeramento do caixa.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Option 2: Automatic */}
                <div 
                  onClick={() => handleSaveClosureSettings('automatic', autoClosureFreq)}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    closureMode === 'automatic'
                      ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${closureMode === 'automatic' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Zap className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-800">Fechamento Automático</h4>
                        {closureMode === 'automatic' && (
                          <span className="bg-amber-500 text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase">Ativo</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        O caixa é consolidado automaticamente ao final do período, gerando o relatório e zerando o saldo com partilha proporcional igualitária.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Frequency selection when Automatic is selected */}
              {closureMode === 'automatic' && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    Periodicidade da Automação
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveClosureSettings('automatic', 'weekly')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                        autoClosureFreq === 'weekly'
                          ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Semanal (Sábados)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveClosureSettings('automatic', 'monthly')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                        autoClosureFreq === 'monthly'
                          ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Mensal (Fim do Mês)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-slate-100 p-3 sm:p-4 border-t border-slate-200 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer active:scale-95"
              >
                Concluir &amp; Salvar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
