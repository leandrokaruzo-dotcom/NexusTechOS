import React, { useState } from 'react';
import { Company, Client, Receipt, Transaction, PaymentMethod, Employee } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName } from '../utils';
import { 
  TrendingUp, TrendingDown, DollarSign, Calendar, Filter, Plus, Edit2, Trash2, 
  Download, Search, FileSpreadsheet, X, Check, Clock, AlertCircle, RefreshCw,
  Users, Percent, FileText, CheckSquare, Square, Share2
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

  // Helper to calculate Saturday-to-Saturday weekly period
  const getWeeklyDates = () => {
    const d = new Date();
    const currentDay = d.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    
    // We want the previous Saturday as the start of the week.
    // If today is Sunday (0), last Saturday was yesterday (subtract 1 day)
    // If today is Monday (1), last Saturday was 2 days ago (subtract 2 days)
    // If today is Saturday (6), we show the 7-day week ending today (subtract 7 days)
    const daysToSubtract = currentDay === 6 ? 7 : (currentDay + 1);
    
    const startSat = new Date(d);
    startSat.setDate(d.getDate() - daysToSubtract);
    
    const daysToAdd = 6 - currentDay;
    const endSat = new Date(d);
    endSat.setDate(d.getDate() + daysToAdd);
    
    const formatLocalDate = (dateObj: Date) => {
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    return {
      startStr: formatLocalDate(startSat),
      endStr: formatLocalDate(endSat),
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
  const companyReceiptsAndSales = receipts.filter(r => r.companyId === activeCompanyId && r.type !== 'budget');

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

    if (rec.paymentMethod === 'fiado') {
      const partials = rec.partialPayments || [];
      const totalPaid = partials.reduce((sum, p) => sum + p.amount, 0);
      const remaining = rec.amount - totalPaid;

      // 1. Add each partial payment as a settled income transaction
      partials.forEach((pp, idx) => {
        virtualTransactions.push({
          id: `virtual-${rec.id}-pp-${pp.id || idx}`,
          companyId: rec.companyId,
          type,
          amount: pp.amount,
          date: pp.date,
          category: `${category} (Fiado Parcial)`,
          description: `${desc} (Parcial ${idx + 1}/${partials.length}) ${pp.notes ? ` - ${pp.notes}` : ''}`,
          paymentMethod: pp.paymentMethod,
          status: 'paid',
          referenceId: rec.id,
          referenceType: rec.type === 'used_sale' ? 'used_sale' : 'receipt',
          createdAt: pp.date,
          closed: rec.closed,
          closureId: rec.closureId
        });
      });

      // 2. Add remaining balance as a pending income transaction if outstanding
      if (remaining > 0) {
        virtualTransactions.push({
          id: `virtual-${rec.id}-pp-remaining`,
          companyId: rec.companyId,
          type,
          amount: remaining,
          date: rec.dueDate || rec.date,
          category: `${category} (Saldo Fiado)`,
          description: `${desc} (Restante Fiado)`,
          paymentMethod: 'fiado',
          status: 'pending',
          referenceId: rec.id,
          referenceType: rec.type === 'used_sale' ? 'used_sale' : 'receipt',
          createdAt: rec.createdAt || rec.date,
          closed: rec.closed,
          closureId: rec.closureId
        });
      }
    } else {
      // Standard non-fiado receipt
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
        closed: rec.closed,
        closureId: rec.closureId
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

  // Receivables/Pending Incomes
  const pendingIncomes = filteredTransactions
    .filter(tx => tx.type === 'income' && tx.status === 'pending')
    .reduce((sum, tx) => sum + tx.amount, 0);

  // Payables/Pending Expenses (planned outgoing transactions)
  const pendingExpenses = filteredTransactions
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

  const [isClosureModalOpen, setIsClosureModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  
  // Participants/partners to divide profit
  interface Participant {
    id: string;
    name: string;
    percentage: number;
  }
  const [participants, setParticipants] = useState<Participant[]>([]);

  // Open Closure Modal handler
  const handleOpenClosureModal = () => {
    const companyEmployees = employees.filter(e => e.companyId === activeCompanyId);
    if (companyEmployees.length >= 2) {
      const equalPct = parseFloat((100 / companyEmployees.length).toFixed(1));
      setParticipants(companyEmployees.map((e, idx) => ({
        id: e.id,
        name: e.name,
        percentage: idx === companyEmployees.length - 1 ? parseFloat((100 - (equalPct * (companyEmployees.length - 1))).toFixed(1)) : equalPct
      })));
    } else {
      setParticipants([
        { id: 'part-1', name: 'Sócio 1', percentage: 50 },
        { id: 'part-2', name: 'Sócio 2', percentage: 50 },
      ]);
    }
    setIsClosureModalOpen(true);
  };

  const handleAddParticipant = () => {
    const nextId = `part-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const newParticipants = [...participants, { id: nextId, name: `Parceiro ${participants.length + 1}`, percentage: 0 }];
    // Re-divide equally
    const equalPct = parseFloat((100 / newParticipants.length).toFixed(1));
    setParticipants(newParticipants.map((p, idx) => ({
      ...p,
      percentage: idx === newParticipants.length - 1 ? parseFloat((100 - (equalPct * (newParticipants.length - 1))).toFixed(1)) : equalPct
    })));
  };

  const handleRemoveParticipant = (id: string) => {
    if (participants.length <= 2) {
      onShowNotification('O fechamento exige a divisão entre pelo menos 2 pessoas.', 'error');
      return;
    }
    const newParticipants = participants.filter(p => p.id !== id);
    // Re-divide equally
    const equalPct = parseFloat((100 / newParticipants.length).toFixed(1));
    setParticipants(newParticipants.map((p, idx) => ({
      ...p,
      percentage: idx === newParticipants.length - 1 ? parseFloat((100 - (equalPct * (newParticipants.length - 1))).toFixed(1)) : equalPct
    })));
  };

  const handleUpdateParticipantPercentage = (id: string, pctValue: number) => {
    setParticipants(participants.map(p => p.id === id ? { ...p, percentage: pctValue } : p));
  };

  const handleUpdateParticipantName = (id: string, nameValue: string) => {
    setParticipants(participants.map(p => p.id === id ? { ...p, name: nameValue } : p));
  };

  const handleDivideEqually = () => {
    const equalPct = parseFloat((100 / participants.length).toFixed(1));
    setParticipants(participants.map((p, idx) => ({
      ...p,
      percentage: idx === participants.length - 1 ? parseFloat((100 - (equalPct * (participants.length - 1))).toFixed(1)) : equalPct
    })));
  };

  const sumPercentages = parseFloat(participants.reduce((sum, p) => sum + (p.percentage || 0), 0).toFixed(1));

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
      const dateRangeLabel = selectedPeriod === 'weekly' 
        ? `Fechamento Semanal (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`
        : selectedPeriod === 'month' ? 'Este Mês' : selectedPeriod === 'last30' ? 'Últimos 30 Dias' : 'Todo Histórico';

      const participantsWithAmounts = participants.map(p => ({
        name: p.name,
        percentage: p.percentage,
        amount: parseFloat(((netBalance * p.percentage) / 100).toFixed(2))
      }));

      const closedTxIds: string[] = [];
      const closedRecIds: string[] = [];

      filteredTransactions.forEach(tx => {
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
        totalIncome: totalIncomes,
        totalExpense: totalExpenses,
        netProfit: netBalance,
        participants: participantsWithAmounts,
        closedTransactionIds: closedTxIds,
        closedReceiptIds: closedRecIds,
      };

      const updatedHistory = [newClosure, ...closuresHistory];
      setClosuresHistory(updatedHistory);
      localStorage.setItem('multirecibo_cash_closures', JSON.stringify(updatedHistory));

      // 1. Prepare bulk/batch list updates synchronously to prevent React state closure/overwrite race conditions
      const updatedTxsList = transactions.map(t => {
        const isToClose = filteredTransactions.some(ft => !ft.id.startsWith('virtual-') && ft.id === t.id);
        if (isToClose) {
          return { ...t, closed: true, closureId: closureId };
        }
        return t;
      });

      const updatedReceiptsList = receipts.map(r => {
        const isToClose = filteredTransactions.some(ft => ft.id.startsWith('virtual-') && ft.referenceId === r.id);
        if (isToClose) {
          return { ...r, closed: true, closureId: closureId };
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
    <div className="space-y-6 pb-20 md:pb-6">
      
      {/* Title & upper bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2">
            <div className="bg-emerald-50 text-emerald-600 p-1.5 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">Fluxo de Caixa Integrado</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Gestão completa financeira. Dados automáticos de recibos/vendas combinados a lançamentos de despesas manuais.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportExcel}
            className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs transition-all border border-slate-200 cursor-pointer active:scale-95"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Exportar (Excel)</span>
          </button>
          <button
            onClick={handleOpenClosureModal}
            className="flex items-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition-all shadow-sm cursor-pointer active:scale-95"
          >
            <Users className="w-4 h-4 text-white" />
            <span>Fechamento de Caixa</span>
          </button>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition-all shadow-sm cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4 text-white stroke-[3px]" />
            <span>Registrar Lançamento</span>
          </button>
        </div>
      </div>

      {/* Info OS Integration Banner */}
      <div className="bg-sky-50/60 border border-sky-100 rounded-xl p-4 flex items-start gap-3">
        <span className="p-1.5 bg-sky-100/80 rounded-lg text-sky-700 font-bold text-sm shrink-0">💡</span>
        <div className="text-xs text-sky-800 leading-relaxed">
          <p className="font-bold">Integração Automática com Ordens de Serviço (OS)</p>
          <p className="mt-0.5 text-sky-700/90">
            Ordens de Serviço ativas não entram diretamente no fluxo de caixa enquanto estão pendentes de aprovação ou execução.
            Para que o valor entre no seu fluxo financeiro, clique em <strong className="font-semibold text-sky-900">"Gerar Recibo / Dar Baixa"</strong> na aba de Ordens de Serviço. Isso criará o recibo de entrada correspondente de forma automatizada.
          </p>
        </div>
      </div>

      {/* Bento Grid Metrics panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total revenue */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Entradas Liquidadas</span>
              <span className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight mt-1.5 block">
                {formatCurrency(totalIncomes)}
              </span>
            </div>
            <span className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-medium">
            <span>A receber (agendados):</span>
            <span className="font-bold text-amber-600">+{formatCurrency(pendingIncomes)}</span>
          </div>
        </div>

        {/* Total expenses */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Saídas Liquidadas</span>
              <span className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight mt-1.5 block">
                {formatCurrency(totalExpenses)}
              </span>
            </div>
            <span className="p-2 bg-rose-50 text-rose-600 rounded-lg">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-medium">
            <span>A pagar (agendados):</span>
            <span className="font-bold text-slate-600">-{formatCurrency(pendingExpenses)}</span>
          </div>
        </div>

        {/* Net balance */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Saldo de Caixa</span>
              <span className={`text-xl sm:text-2xl font-black tracking-tight mt-1.5 block ${netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {formatCurrency(netBalance)}
              </span>
            </div>
            <span className={`p-2 rounded-lg ${netBalance >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
              <DollarSign className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-medium">
            <span>Resultado operacional:</span>
            <span className={`font-bold ${netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {netBalance >= 0 ? 'Superávit' : 'Déficit'}
            </span>
          </div>
        </div>

        {/* Pending Receivables from budget conversions or default receipts */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Faturamento em Aberto</span>
              <span className="text-xl sm:text-2xl font-black text-amber-600 tracking-tight mt-1.5 block">
                {formatCurrency(pendingIncomes)}
              </span>
            </div>
            <span className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-medium">
            <span>Previsão de caixa futura:</span>
            <span className="font-bold text-slate-700">
              {formatCurrency(netBalance + pendingIncomes)}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Options box */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 text-slate-700">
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
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 rounded-lg py-2 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder-slate-400"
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
        <div className="flex flex-wrap items-center justify-between pt-3 mt-1 border-t border-slate-100 gap-2">
          <label className="flex items-center space-x-2 text-xs text-slate-600 cursor-pointer select-none">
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
            className="flex items-center space-x-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer py-1 px-2.5 rounded-lg hover:bg-indigo-50/50 transition-all active:scale-95"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Ver Histórico de Fechamentos ({closuresHistory.length})</span>
          </button>
        </div>
      </div>

      {/* Graphs breakdown layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Expenses by Category chart */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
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
                const percentage = (item.amount / totalExpenses) * 100;
                const progressWidth = (item.amount / maxExpenseAmount) * 100;
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between items-center text-xs font-medium text-slate-700">
                      <span className="truncate">{item.category}</span>
                      <div className="flex items-center space-x-2 font-mono">
                        <span className="text-slate-900 font-bold">{formatCurrency(item.amount)}</span>
                        <span className="text-[10px] text-slate-400">({percentage.toFixed(0)}%)</span>
                      </div>
                    </div>
                    {/* Visual Bar progress indicator */}
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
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
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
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
                const percentage = (item.amount / totalIncomes) * 100;
                const progressWidth = (item.amount / maxIncomeAmount) * 100;
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between items-center text-xs font-medium text-slate-700">
                      <span className="truncate">{item.category}</span>
                      <div className="flex items-center space-x-2 font-mono">
                        <span className="text-slate-900 font-bold">{formatCurrency(item.amount)}</span>
                        <span className="text-[10px] text-slate-400">({percentage.toFixed(0)}%)</span>
                      </div>
                    </div>
                    {/* Visual Bar progress indicator */}
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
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

      {/* Operational ledger - combined list of transactions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700"></span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Extrato Financeiro Unificado ({filteredTransactions.length} Lançamentos)
            </h3>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Lançamentos mais recentes no topo</span>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-12 text-center text-slate-400 italic text-sm">
            Nenhuma transação financeira corresponde aos filtros aplicados neste período.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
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
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map(tx => {
                  const isVirtual = tx.id.startsWith('virtual-');
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors text-xs text-slate-700">
                      <td className="py-3.5 px-4 font-mono font-medium whitespace-nowrap">
                        {formatDateBR(tx.date)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isVirtual ? (
                          <span className="bg-blue-50 text-blue-700 border border-blue-100 text-[10px] px-2 py-0.5 rounded-full font-bold">
                            Automático
                          </span>
                        ) : (
                          <span className="bg-purple-50 text-purple-700 border border-purple-100 text-[10px] px-2 py-0.5 rounded-full font-bold">
                            Manual
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium max-w-[280px] truncate" title={tx.description}>
                        {tx.description}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-600">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-500">
                        {getPaymentMethodName(tx.paymentMethod)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {tx.status === 'paid' ? (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[9px] px-1.5 py-0.5 rounded-md font-semibold flex items-center gap-1 w-fit">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Liquidada
                          </span>
                        ) : (
                          <span className="bg-amber-50 text-amber-700 border border-amber-100 text-[9px] px-1.5 py-0.5 rounded-md font-semibold flex items-center gap-1 w-fit">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                            Pendente
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold whitespace-nowrap">
                        <span className={tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}>
                          {tx.type === 'income' ? '+' : '-'} {formatCurrency(tx.amount)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => handleOpenEditModal(tx)}
                            className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                            title={isVirtual ? "Editar Lançamento Integrado" : "Editar Transação"}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTx(tx.id)}
                            className="p-1 hover:bg-rose-50 rounded text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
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
        )}
      </div>

      {/* Operational Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-2xl max-w-md w-full overflow-hidden animate-slide-up">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800 tracking-tight uppercase">
                {editingTx ? 'Editar Transação Financeira' : 'Registrar Lançamento Manual'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form body */}
            <form onSubmit={handleSaveTransaction} className="p-5 space-y-4">
              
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
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 border cursor-pointer ${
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
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1 border cursor-pointer ${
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
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-bold rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-8">
            {/* Header */}
            <div className="bg-indigo-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-indigo-800 p-2 rounded-xl">
                  <Users className="w-5 h-5 text-indigo-200" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-tight">Fechamento de Caixa &amp; Divisão de Lucro</h3>
                  <p className="text-[10px] text-indigo-200 mt-0.5">
                    Zera a competência atual e divide os lucros correspondentes
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsClosureModalOpen(false)}
                className="text-indigo-200 hover:text-white p-1 rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              {/* Resumo Financeiro */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>Resumo Financeiro da Competência</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Entradas</span>
                    <span className="text-sm font-black text-emerald-600 block mt-1">
                      {formatCurrency(totalIncomes)}
                    </span>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Saídas</span>
                    <span className="text-sm font-black text-rose-600 block mt-1">
                      {formatCurrency(totalExpenses)}
                    </span>
                  </div>
                  <div className="bg-white p-3 rounded-lg border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Lucro Líquido</span>
                    <span className={`text-sm font-black block mt-1 ${netBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(netBalance)}
                    </span>
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 font-medium flex items-center justify-between pt-1">
                  <span>Lançamentos afetados:</span>
                  <span className="font-bold text-slate-700">{filteredTransactions.length} lançamentos</span>
                </div>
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
                      Soma das porcentagens deve ser exatamente 100%
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDivideEqually}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer"
                  >
                    Dividir Igualmente
                  </button>
                </div>

                {/* List of participants */}
                <div className="space-y-2">
                  {participants.map((part, index) => {
                    const employeeList = employees.filter(e => e.companyId === activeCompanyId);
                    const calculatedValue = (netBalance * (part.percentage || 0)) / 100;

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
                            disabled={participants.length <= 2}
                            onClick={() => handleRemoveParticipant(part.id)}
                            className={`p-1.5 rounded-lg border transition-all ${
                              participants.length <= 2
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
                      Total Partilhado: <strong className="text-slate-800 font-bold">{formatCurrency(netBalance)}</strong>
                    </span>
                  </div>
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
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col sm:flex-row gap-2 justify-end">
              <button
                type="button"
                onClick={() => setIsClosureModalOpen(false)}
                className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold px-4 py-2.5 rounded-xl text-xs transition-all cursor-pointer active:scale-95"
              >
                Voltar / Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const dateRangeLabel = selectedPeriod === 'weekly' 
                    ? `Fechamento Semanal (${formatDDMM(weeklyStart)} a ${formatDDMM(weeklyEnd)})`
                    : selectedPeriod === 'month' ? 'Este Mês' : selectedPeriod === 'last30' ? 'Últimos 30 Dias' : 'Todo Histórico';
                  const participantsWithAmounts = participants.map(p => ({
                    name: p.name,
                    percentage: p.percentage,
                    amount: parseFloat(((netBalance * p.percentage) / 100).toFixed(2))
                  }));
                  generateClosurePDF({
                    periodLabel: dateRangeLabel,
                    totalIncome: totalIncomes,
                    totalExpense: totalExpenses,
                    netProfit: netBalance,
                    participants: participantsWithAmounts,
                    transactionsCount: filteredTransactions.length
                  }, filteredTransactions);
                  onShowNotification('Demonstrativo PDF baixado para conferência.', 'success');
                }}
                className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-150 font-bold px-4 py-2.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Emitir Apenas PDF (Conferência)</span>
              </button>
              <button
                type="button"
                disabled={sumPercentages !== 100 || isClosing}
                onClick={handleConfirmClosure}
                className={`font-bold px-5 py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 ${
                  sumPercentages === 100 && !isClosing
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                }`}
              >
                {isClosing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Fechando &amp; Zerando Caixa...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3px]" />
                    <span>Confirmar Fechamento &amp; Zerar Caixa</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MODAL HISTÓRICO DE FECHAMENTOS DE CAIXA --- */}
      {isHistoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden my-8">
            {/* Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-slate-800 p-2 rounded-xl">
                  <Clock className="w-5 h-5 text-slate-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-tight">Histórico de Fechamentos de Caixa</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Histórico de divisões e zeramento de competências da empresa ativa
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto bg-slate-50">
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
            <div className="bg-slate-100 p-4 border-t border-slate-200 flex justify-end">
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

    </div>
  );
}
