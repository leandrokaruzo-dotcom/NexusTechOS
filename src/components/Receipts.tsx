import React, { useState, useEffect, useRef } from 'react';
import { Receipt, Client, Company, PaymentMethod, ReceiptStatus, Employee, SparePart, SparePartCategory, TimelineEvent, TechnicalMeasurement, TechnicalPhoto, UserRole } from '../types';
import RealTimeTechAssistant from './RealTimeTechAssistant';
import { 
  formatCurrency, formatDateBR, getPaymentMethodName, getStatusName, 
  generateReceiptPDF, sendMessageAPI, parseTemplate, normalizePhoneForWhatsApp,
  getParsedMessage, getFallbackAddress, calculateInstallmentPlan,
  validatePaymentAgainstBalance, isPaymentClosed
} from '../utils';
import { normalizeReceipt } from '../utils/serviceOrderNormalizer';
import { getPrepopulatedTechnicalDatabase } from '../data/technicalDatabase';
import { 
  FileText, Plus, Search, Filter, Download, Send, CheckCircle, 
  AlertCircle, ChevronDown, Trash2, Edit2, Check, Clock, AlertTriangle,
  Receipt as ReceiptIcon, MapPin, Navigation, Package, Shield, Wrench,
  ClipboardList, Map, Bell, Save, ChevronUp, Undo2, Tag, X, Zap,
  Lock, MoreHorizontal
} from 'lucide-react';
import NavigationModal from './NavigationModal';
import { collection, doc } from 'firebase/firestore';
import { db, setDoc, deleteDoc, onSnapshot } from '../firebase';
import AutocompleteField, { AutoSuggestion, DEFAULT_SUGGESTIONS } from './AutocompleteField';
import { useApp } from '../contexts/AppContext';

interface ReceiptsProps {
  receipts: Receipt[];
  clients: Client[];
  companies: Company[];
  activeCompanyId: string;
  employees: Employee[];
  spareParts: SparePart[];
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
  viewMode?: 'receipt' | 'budget';
  onConvertBudgetToReceipt?: (budget: Receipt) => void;
  onUpdateSparePart?: (part: SparePart) => void;
  onAddSparePart?: (part: Omit<SparePart, 'id' | 'createdAt'> & { id?: string }) => void;
  userRole?: UserRole | string;
  onTriggerTestBudgetNotification?: () => void;
}

export default function Receipts({
  receipts,
  clients,
  companies,
  activeCompanyId,
  employees,
  spareParts = [],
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
  viewMode,
  onConvertBudgetToReceipt,
  onUpdateSparePart,
  onAddSparePart,
  userRole,
  onTriggerTestBudgetNotification,
}: ReceiptsProps) {
  const { pendingTechnicalDiagnosis, setPendingTechnicalDiagnosis } = useApp();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<AutoSuggestion[]>([]);

  // Phase 21: Tech database and Root Cause Engine state
  const [techDb] = useState(() => {
    const saved = localStorage.getItem('technical_database_relational_f13');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return getPrepopulatedTechnicalDatabase();
  });

  const [concludingReceipt, setConcludingReceipt] = useState<Receipt | null>(null);
  const [rootSymptom, setRootSymptom] = useState('');
  const [rootDefect, setRootDefect] = useState('');
  const [rootReason, setRootReason] = useState('');
  const [rootDefectiveComp, setRootDefectiveComp] = useState('');
  const [rootReplacedComp, setRootReplacedComp] = useState('');
  const [rootProcedure, setRootProcedure] = useState('');
  const [rootRepairTime, setRootRepairTime] = useState('45 minutos');
  const [rootResult, setRootResult] = useState('Sucesso (100% operacional)');

  useEffect(() => {
    if (pendingTechnicalDiagnosis) {
      setEquipment(pendingTechnicalDiagnosis.equipment || '');
      setDefect(pendingTechnicalDiagnosis.defect || '');
      setDiagnosis(pendingTechnicalDiagnosis.diagnosis || '');
      setDocType('budget'); // Pre-fill as an Ordem de Serviço/Orçamento
      setIsFormOpen(true);
      setPendingTechnicalDiagnosis(null); // Clear context
      onShowNotification('Laudo técnico do Centro Inteligente importado e preenchido!', 'success');
    }
  }, [pendingTechnicalDiagnosis]);

  const tenantId = activeCompanyId || 'comp-1';

  useEffect(() => {
    // 1. Load initial suggestions from LocalStorage (fast offline fallback)
    try {
      const local = localStorage.getItem(`auto_suggestions_${tenantId}`);
      if (local) {
        setSuggestions(JSON.parse(local));
      }
    } catch (err) {
      console.warn('Erro ao ler sugestões do localStorage:', err);
    }

    // 2. Real-time sync with Firestore (isolated per tenant)
    const unsub = onSnapshot(collection(db, "tenants", tenantId, "auto_suggestions"), (snapshot) => {
      const list: AutoSuggestion[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() } as AutoSuggestion);
      });
      setSuggestions(list);
      // Keep localStorage in sync per tenant
      localStorage.setItem(`auto_suggestions_${tenantId}`, JSON.stringify(list));
    }, (err) => {
      console.error("Erro ao escutar auto_suggestions no firestore:", err);
    });

    return () => unsub();
  }, [db, tenantId]);

  const getSuggestionsForField = (fieldKey: 'equipment' | 'defect' | 'diagnosis' | 'warranty' | 'description' | 'observations') => {
    const custom = suggestions.filter(s => s.field === fieldKey);
    const defaults = DEFAULT_SUGGESTIONS.filter(s => s.field === fieldKey).map((s, idx) => ({
      id: `default-${fieldKey}-${idx}`,
      field: s.field,
      text: s.text,
      isDefault: true
    }));
    
    // Combine custom and defaults, avoiding text duplicates (case insensitive)
    const seenTexts = new Set(custom.map(c => c.text.toLowerCase().trim()));
    const filteredDefaults = defaults.filter(d => !seenTexts.has(d.text.toLowerCase().trim()));
    
    return [...custom, ...filteredDefaults];
  };

  const handleSaveSuggestion = async (
    field: 'equipment' | 'defect' | 'diagnosis' | 'warranty' | 'description' | 'observations', 
    text: string
  ) => {
    if (!text || !text.trim()) return;
    
    // Check if already exists in either custom or defaults
    const normalized = text.toLowerCase().trim();
    const alreadyExists = getSuggestionsForField(field).some(s => s.text.toLowerCase().trim() === normalized);
    if (alreadyExists) {
      onShowNotification('Esta sugestão já está gravada!', 'error');
      return;
    }

    const id = `sug-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    try {
      await setDoc(doc(db, "tenants", tenantId, "auto_suggestions", id), {
        field,
        text: text.trim(),
        createdAt: new Date().toISOString()
      });
      onShowNotification('Sugestão gravada com sucesso!', 'success');
    } catch (err: any) {
      console.error("Erro ao salvar sugestão no firestore:", err);
      // Fallback: save to localStorage if offline
      const local = localStorage.getItem(`auto_suggestions_${tenantId}`);
      const list = local ? JSON.parse(local) : [];
      list.push({ id, field, text: text.trim() });
      localStorage.setItem(`auto_suggestions_${tenantId}`, JSON.stringify(list));
      // Trigger local state update
      setSuggestions(prev => [...prev, { id, field, text: text.trim() }]);
      onShowNotification('Sugestão gravada localmente (modo offline)!', 'success');
    }
  };

  const handleDeleteSuggestion = async (id: string, text: string) => {
    if (id.startsWith('default-')) {
      // If it's a default, store its text in a list of ignored default suggestions in localStorage
      const localIgnored = localStorage.getItem(`ignored_suggestions_${tenantId}`);
      const ignoredList = localIgnored ? JSON.parse(localIgnored) : [];
      ignoredList.push(text.toLowerCase().trim());
      localStorage.setItem(`ignored_suggestions_${tenantId}`, JSON.stringify(ignoredList));
      // Trigger update
      setSuggestions(prev => [...prev]); // Force component rerender to update list
      onShowNotification('Sugestão padrão ocultada!', 'success');
      return;
    }

    try {
      await deleteDoc(doc(db, "tenants", tenantId, "auto_suggestions", id));
      onShowNotification('Sugestão removida com sucesso!', 'success');
    } catch (err: any) {
      console.error("Erro ao deletar sugestão do firestore:", err);
      // Fallback local deletion
      const local = localStorage.getItem(`auto_suggestions_${tenantId}`);
      if (local) {
        let list = JSON.parse(local);
        list = list.filter((item: any) => item.id !== id);
        localStorage.setItem(`auto_suggestions_${tenantId}`, JSON.stringify(list));
      }
      setSuggestions(prev => prev.filter(item => item.id !== id));
      onShowNotification('Sugestão removida!', 'success');
    }
  };
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [budgetSubTab, setBudgetSubTab] = useState<'active' | 'queue' | 'concluded'>('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [receiptToDelete, setReceiptToDelete] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.action-menu-container')) {
        setOpenActionMenuId(null);
      }
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  // Fiado / Partial Payments Modal State
  const [selectedReceiptForPartials, setSelectedReceiptForPartials] = useState<Receipt | null>(null);
  const [newPartialAmount, setNewPartialAmount] = useState('');
  const [newPartialDate, setNewPartialDate] = useState(new Date().toISOString().split('T')[0]);
  const [newPartialMethod, setNewPartialMethod] = useState<'money' | 'pix' | 'credit' | 'debit' | 'transfer'>('pix');
  const [newPartialNotes, setNewPartialNotes] = useState('');

  // Navigation Modal State
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalClientName, setNavModalClientName] = useState('');
  const [navModalAddress, setNavModalAddress] = useState('');

  const handleOpenNavigation = (clientName: string, address: string) => {
    setNavModalClientName(clientName);
    setNavModalAddress(address);
    setNavModalOpen(true);
  };
  const [whatsappCopyState, setWhatsappCopyState] = useState<{
    parsedMsg: string;
    companyName: string;
    phones: { number: string; clean: string; sent: boolean }[];
  } | null>(null);

  // Form Fields State
  const [clientId, setClientId] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [status, setStatus] = useState<ReceiptStatus>('paid');
  const [description, setDescription] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [observations, setObservations] = useState('');
  const [fromBudgetNumber, setFromBudgetNumber] = useState('');
  const [originalAmount, setOriginalAmount] = useState('');
  const [discount, setDiscount] = useState('');

  // New OS properties for Appliance/Refrigeration integrated mode
  const [docType, setDocType] = useState<'receipt' | 'budget' | 'used_sale'>('receipt');
  const [budgetStatus, setBudgetStatus] = useState<'pending_approval' | 'approved' | 'rejected' | 'concluded'>('pending_approval');
  const [equipment, setEquipment] = useState('');
  const [defect, setDefect] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [warranty, setWarranty] = useState('');
  const [budgetItems, setBudgetItems] = useState<any[]>([]);

  // Delivery details for Budgets
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [deliveryNotificationEnabled, setDeliveryNotificationEnabled] = useState(false);

  // Used Equipment properties
  const [serialNumber, setSerialNumber] = useState('');
  const [equipmentCondition, setEquipmentCondition] = useState('Excelente');
  const [warrantyEndDate, setWarrantyEndDate] = useState('');
  const [installments, setInstallments] = useState<number>(1);
  const [downPayment, setDownPayment] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [additionalCosts, setAdditionalCosts] = useState('');

  // Technical metrics state (Fase 15)
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [measurements, setMeasurements] = useState<TechnicalMeasurement[]>([]);
  const [photos, setPhotos] = useState<TechnicalPhoto[]>([]);
  const [diagnosticSession, setDiagnosticSession] = useState<any | undefined>(undefined);

  const isBudget = docType === 'budget';

  // Automatically calculate warranty end date (90 days after sale date) for used equipment sales
  useEffect(() => {
    if (date && docType === 'used_sale') {
      const saleDate = new Date(date + 'T12:00:00');
      saleDate.setDate(saleDate.getDate() + 90);
      setWarrantyEndDate(saleDate.toISOString().split('T')[0]);
    }
  }, [date, docType]);

  // Reset filter when view mode changes
  useEffect(() => {
    setStatusFilter('all');
  }, [viewMode]);

  // Temp states for adding dynamic item rows
  const [tempItemDesc, setTempItemDesc] = useState('');
  const [tempItemQty, setTempItemQty] = useState('1');
  const [tempItemPrice, setTempItemPrice] = useState('');
  const [selectedPartId, setSelectedPartId] = useState('');
  const [saveToPartsDb, setSaveToPartsDb] = useState(false);
  const [dbItemCategory, setDbItemCategory] = useState<SparePartCategory>('component');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [dbPartSearch, setDbPartSearch] = useState('');

  // Auto-prediction of category based on description
  useEffect(() => {
    if (!tempItemDesc.trim()) return;
    const desc = tempItemDesc.toLowerCase();
    const laborKeywords = ['instalac', 'limpeza', 'mão', 'mao', 'serviço', 'servico', 'higienizac', 'visita', 'taxa', 'conserto', 'troca', 'reparo', 'carga', 'solda', 'manutencao', 'manutenção', 'assistencia', 'assistência'];
    const washerKeywords = ['lavadora', 'brastemp', 'consul', 'electrolux', 'maquina', 'agitador', 'retentor', 'rolamento', 'pressostato', 'placa', 'atuador', 'eixo', 'correia', 'bomba', 'eletrobomba'];
    const refrigeratorKeywords = ['geladeira', 'refrigerador', 'combi', 'bimetal', 'evaporador', 'fusivel', 'compressor', 'gás', 'gas', 'termostato', 'motor'];
    const acKeywords = ['ar condicionado', 'split', 'btu', 'evaporadora', 'condensadora', 'dreno', 'suporte'];
    const freezerKeywords = ['freezer', 'congelador'];

    if (laborKeywords.some(kw => desc.includes(kw))) {
      setDbItemCategory('labor');
    } else if (acKeywords.some(kw => desc.includes(kw))) {
      setDbItemCategory('air_conditioning');
    } else if (washerKeywords.some(kw => desc.includes(kw))) {
      setDbItemCategory('washer');
    } else if (refrigeratorKeywords.some(kw => desc.includes(kw))) {
      setDbItemCategory('refrigerator');
    } else if (freezerKeywords.some(kw => desc.includes(kw))) {
      setDbItemCategory('freezer');
    } else {
      setDbItemCategory('component');
    }
  }, [tempItemDesc]);

  // Auto-calculate receipt, budget or used sale sequential number
  const calculateNextNumber = (type: 'receipt' | 'budget' | 'used_sale') => {
    const prefix = type === 'budget' ? 'OS-' : type === 'used_sale' ? 'VU-' : 'RC-';
    const compReceipts = receipts.filter(r => r.companyId === activeCompanyId && (r.type || 'receipt') === type);
    if (compReceipts.length === 0) return `${prefix}0001`;
    
    // Find maximum numeric value
    const numbers = compReceipts.map(r => {
      const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
      return numPart ? parseInt(numPart, 10) : 0;
    });
    const maxNum = Math.max(...numbers, 0);
    const nextNum = maxNum + 1;
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
  };

  // Automatically sum up parts and labor items when document is budget
  useEffect(() => {
    if (docType === 'budget') {
      const total = budgetItems.reduce((sum, item) => sum + item.total, 0);
      setAmount(total.toFixed(2));
      setOriginalAmount(total.toFixed(2));
    }
  }, [budgetItems, docType]);

  // Automatically calculate final amount based on originalAmount and discount for receipts
  useEffect(() => {
    if (docType === 'receipt') {
      const orig = parseFloat(originalAmount) || 0;
      const disc = parseFloat(discount) || 0;
      if (orig > 0) {
        const finalAmount = Math.max(0, orig - disc);
        setAmount(finalAmount.toFixed(2));
      }
    }
  }, [originalAmount, discount, docType]);

  // React to external edit request
  useEffect(() => {
    if (editingReceiptData) {
      const norm = normalizeReceipt(editingReceiptData, activeCompanyId);
      setClientId(norm.clientId);
      const foundClient = clients.find(c => c.id === norm.clientId);
      setClientSearch(foundClient ? foundClient.name : (norm.clientName || ''));
      setEmployeeId(norm.employeeId || '');
      setAmount((norm.amount ?? 0).toString());
      setOriginalAmount(((norm.originalAmount ?? norm.amount) ?? 0).toString());
      setDiscount((norm.discount || 0).toString());
      setDate(norm.date);
      setPaymentMethod(norm.paymentMethod);
      setStatus(norm.status);
      setDescription(norm.description);
      setDueDate(norm.dueDate || '');
      setObservations(norm.observations || '');
      setFromBudgetNumber(norm.fromBudgetNumber || '');
      
      // Load technical budget and used sale fields
      const currentDocType = norm.type || 'receipt';
      setDocType(currentDocType);
      
      let rNum = norm.receiptNumber;
      if (!rNum) {
        rNum = calculateNextNumber(currentDocType);
      }
      setReceiptNumber(rNum);

      setBudgetStatus(norm.budgetStatus || 'pending_approval');
      setEquipment(norm.equipment || '');
      setDefect(norm.defect || '');
      setDiagnosis(norm.diagnosis || '');
      setWarranty(norm.warranty || '');
      setBudgetItems(norm.budgetItems || []);
      setDeliveryDate(norm.deliveryDate || '');
      setDeliveryTime(norm.deliveryTime || '');
      setDeliveryNotificationEnabled(norm.deliveryNotificationEnabled || false);

      // Load used sales specific fields
      setSerialNumber(norm.serialNumber || '');
      setEquipmentCondition(norm.equipmentCondition || 'Excelente');
      setWarrantyEndDate(norm.warrantyEndDate || '');
      setInstallments(norm.installments || 1);

      // Load technical metrics (Fase 15)
      setTimeline(norm.timeline || []);
      setMeasurements(norm.measurements || []);
      setPhotos(norm.photos || []);
      setDiagnosticSession(norm.diagnosticSession);

      setIsFormOpen(true);
    }
  }, [editingReceiptData, activeCompanyId]);

  const handleOpenCreate = () => {
    if (clients.length === 0) {
      onShowNotification(`Você precisa cadastrar pelo menos um cliente antes de emitir ${viewMode === 'budget' ? 'uma ordem de serviço (OS)' : 'um recibo'}.`, 'error');
      onNavigate('clients');
      return;
    }
    
    onClearEditingReceipt();
    const defaultClient = clients[0];
    setClientId(defaultClient?.id || '');
    setClientSearch(defaultClient ? defaultClient.name : '');
    
    // Set first available employee of active company as default
    const activeCompEmployees = employees.filter(emp => emp.companyId === activeCompanyId);
    setEmployeeId(activeCompEmployees[0]?.id || '');

    setAmount('');
    setOriginalAmount('');
    setDiscount('');
    setDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod('pix');
    setStatus('paid');
    setDescription('');
    const initialDocType = viewMode === 'budget' ? 'budget' : 'receipt';
    setDocType(initialDocType);
    setReceiptNumber(calculateNextNumber(initialDocType));
    setDescription(initialDocType === 'budget' 
      ? "Prestação de serviços técnicos de assistência e manutenção." 
      : "Prestação de serviços técnicos e mão de obra especializados."
    );
    setDueDate('');
    setObservations('');
    setFromBudgetNumber('');

    // Reset budget states
    setBudgetStatus('pending_approval');
    setEquipment('');
    setDefect('');
    setDiagnosis('');
    setWarranty('90 dias de garantia nas peças e mão de obra');
    setBudgetItems([]);
    setDeliveryDate('');
    setDeliveryTime('');
    setDeliveryNotificationEnabled(false);
    setTempItemDesc('');
    setTempItemQty('1');
    setTempItemPrice('');

    // Reset used sales specific states
    setSerialNumber('');
    setEquipmentCondition('Excelente');
    setWarrantyEndDate('');
    setInstallments(1);

    // Reset technical metrics (Fase 15)
    const initCompEmployees = employees.filter(emp => emp.companyId === activeCompanyId);
    const defaultEmp = initCompEmployees[0];
    const defaultEmpName = defaultEmp ? defaultEmp.name : 'Técnico';
    setTimeline([
      {
        id: Math.random().toString(36).substring(2, 9),
        date: new Date().toLocaleDateString(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        employeeName: defaultEmpName,
        eventType: 'entry',
        description: 'Entrada do equipamento registrada no sistema e abertura de Ordem de Serviço.'
      }
    ]);
    setMeasurements([]);
    setPhotos([]);
    setDiagnosticSession(undefined);

    setIsFormOpen(true);
  };

  const handleDocTypeChange = (newType: 'receipt' | 'budget' | 'used_sale') => {
    setDocType(newType);
    setReceiptNumber(calculateNextNumber(newType));
    if (newType === 'budget') {
      setStatus('pending');
      setDescription("Prestação de serviços técnicos de assistência e manutenção.");
    } else if (newType === 'used_sale') {
      setStatus('paid');
      setDescription("Venda de equipamento seminovo revisado com garantia estendida.");
    } else {
      setStatus('paid');
      setDescription("Prestação de serviços técnicos e mão de obra especializados.");
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    onClearEditingReceipt();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId || !amount || !date || !description || !receiptNumber) {
      onShowNotification('Por favor, preencha todos os campos obrigatórios.', 'error');
      return;
    }

    const numericAmount = parseFloat(amount) || 0;
    if (docType !== 'budget' && (isNaN(numericAmount) || numericAmount <= 0)) {
      onShowNotification('Insira um valor numérico válido maior que zero.', 'error');
      return;
    }

    const numericDown = downPayment ? parseFloat(downPayment) : 0;
    if (numericDown < 0) {
      onShowNotification('O valor de entrada não pode ser negativo.', 'error');
      return;
    }
    if (numericDown > numericAmount) {
      onShowNotification('O valor da entrada não pode ser maior que o valor total.', 'error');
      return;
    }

    const plan = calculateInstallmentPlan(numericAmount, numericDown, installments || 1);

    const finalReceiptNumber = editingReceiptData ? editingReceiptData.receiptNumber : calculateNextNumber(docType);

    const selectedEmployee = employees.find(emp => emp.id === employeeId);
    const selectedClient = clients.find(c => c.id === clientId);

    const docPayload = {
      companyId: activeCompanyId,
      clientId,
      clientName: selectedClient ? selectedClient.name : undefined,
      amount: numericAmount,
      date,
      paymentMethod,
      status: docType === 'budget' ? 'pending' : (plan.financedBalance <= 0.009 ? 'paid' : status),
      description,
      receiptNumber: finalReceiptNumber,
      dueDate: dueDate || undefined,
      observations: observations || undefined,
      
      // Employee / Responsible Specs
      employeeId: employeeId || undefined,
      employeeName: selectedEmployee ? selectedEmployee.name : undefined,
      employeeRole: selectedEmployee ? selectedEmployee.role : undefined,
      employeeSignatureUrl: selectedEmployee ? selectedEmployee.signatureUrl : undefined,

      // Budget specs
      type: docType,
      budgetStatus: docType === 'budget' ? budgetStatus : undefined,
      equipment: (docType === 'budget' || docType === 'used_sale') ? equipment : undefined,
      defect: docType === 'budget' ? defect : undefined,
      diagnosis: docType === 'budget' ? diagnosis : undefined,
      warranty: docType === 'budget' ? warranty : undefined,
      budgetItems: docType === 'budget' ? budgetItems : undefined,
      deliveryDate: docType === 'budget' ? (deliveryDate || undefined) : undefined,
      deliveryTime: docType === 'budget' ? (deliveryTime || undefined) : undefined,
      deliveryNotificationEnabled: docType === 'budget' ? deliveryNotificationEnabled : undefined,
      deliveryNotified: docType === 'budget' ? (
        editingReceiptData && editingReceiptData.deliveryDate === deliveryDate && editingReceiptData.deliveryTime === deliveryTime
          ? (editingReceiptData.deliveryNotified || false)
          : false
      ) : undefined,
      fromBudgetNumber: docType === 'receipt' ? (fromBudgetNumber || undefined) : undefined,
      originalAmount: docType === 'receipt' ? (!isNaN(parseFloat(originalAmount)) ? parseFloat(originalAmount) : numericAmount) : undefined,
      discount: docType === 'receipt' ? (!isNaN(parseFloat(discount)) ? parseFloat(discount) : 0) : undefined,

      // Used equipment specs & financial control
      serialNumber: docType === 'used_sale' ? (serialNumber || undefined) : undefined,
      equipmentCondition: docType === 'used_sale' ? (equipmentCondition || undefined) : undefined,
      warrantyEndDate: docType === 'used_sale' ? (warrantyEndDate || undefined) : undefined,
      installments: docType === 'used_sale' ? (installments || 1) : undefined,
      installmentAmount: (docType === 'used_sale' && installments > 1 && plan.financedBalance > 0) ? plan.installmentAmount : undefined,
      downPayment: numericDown > 0 ? numericDown : undefined,
      nextDueDate: nextDueDate || undefined,
      purchasePrice: purchasePrice ? parseFloat(purchasePrice) : undefined,
      repairCost: repairCost ? parseFloat(repairCost) : undefined,
      additionalCosts: additionalCosts ? parseFloat(additionalCosts) : undefined,

      // Technical metrics (Fase 15)
      timeline: docType === 'budget' ? timeline : undefined,
      measurements: docType === 'budget' ? measurements : undefined,
      photos: docType === 'budget' ? photos : undefined,
      diagnosticSession: docType === 'budget' ? diagnosticSession : undefined
    };

    if (editingReceiptData) {
      onUpdateReceipt({
        ...editingReceiptData,
        ...docPayload
      });
      onShowNotification(
        docType === 'budget' 
          ? 'Ordem de Serviço (OS) atualizada com sucesso!' 
          : docType === 'used_sale'
          ? 'Venda de equipamento usado atualizada com sucesso!'
          : 'Recibo atualizado com sucesso!', 
        'success'
      );
    } else {
      onAddReceipt(docPayload);
      onShowNotification(
        docType === 'budget' 
          ? 'Ordem de Serviço (OS) emitida com sucesso!' 
          : docType === 'used_sale'
          ? 'Venda de equipamento usado registrada com sucesso!'
          : 'Recibo emitido com sucesso!', 
        'success'
      );
    }

    setIsFormOpen(false);
    onClearEditingReceipt();
  };

  const handleDelete = (id: string) => {
    setReceiptToDelete(id);
  };

  const handleDownloadPDF = (receipt: Receipt) => {
    const company = companies.find(c => c.id === receipt.companyId);
    if (!company) {
      onShowNotification('Empresa não localizada para o PDF', 'error');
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
    const fileName = receipt.type === 'budget' 
      ? 'orcamento' 
      : receipt.type === 'used_sale' 
      ? 'venda_usado' 
      : 'recibo';
    doc.save(`${fileName}_${(receipt.receiptNumber || '').replace('#', '')}.pdf`);
    
    const docName = receipt.type === 'budget' 
      ? 'Ordem de Serviço (OS)' 
      : receipt.type === 'used_sale' 
      ? 'Venda de Usado' 
      : 'Recibo';
    onShowNotification(`${docName} ${receipt.receiptNumber} baixado com sucesso!`, 'success');
  };

  const handleSendWhatsApp = async (receipt: Receipt) => {
    const company = companies.find(c => c.id === receipt.companyId);
    if (!company) {
      onShowNotification('Empresa não localizada para o envio', 'error');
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
      onShowNotification('Este cliente não possui um WhatsApp/Celular cadastrado.', 'error');
      return;
    }

    setSendingId(receipt.id);
    try {
      const res = await sendMessageAPI(apiConfig, client, company, receipt);
      if (res.success) {
        if (apiConfig.provider === 'whatsapp_web') {
          // Generate and auto-download the PDF
          const doc = generateReceiptPDF(receipt, company, client);
          const fileName = receipt.type === 'budget' 
            ? 'ordem_de_servico' 
            : receipt.type === 'used_sale' 
            ? 'venda_usado' 
            : 'recibo';
          doc.save(`${fileName}_${(receipt.receiptNumber || '').replace('#', '')}.pdf`);
          
          onShowNotification('PDF baixado automaticamente! WhatsApp aberto na nova aba para você anexar o PDF.', 'success');

          // Open direct standard chat link for client using the beautiful parsed custom template
          const cleanPhone = normalizePhoneForWhatsApp(client.phone);
          const parsedMsg = getParsedMessage(apiConfig, client, company, receipt);
          const encoded = encodeURIComponent(parsedMsg);
          window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');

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
      onShowNotification('Erro ao enviar mensagem.', 'error');
    } finally {
      setSendingId(null);
    }
  };

  // Preference Queue / Visitas Concluídas Helpers
  const handleAddToQueue = (rec: Receipt) => {
    const queueItems = receipts.filter(r => r.type === 'budget' && r.inQueue && r.companyId === activeCompanyId);
    const maxOrder = queueItems.reduce((max, r) => Math.max(max, r.queueOrder || 0), 0);
    
    onUpdateReceipt({
      ...rec,
      inQueue: true,
      queueOrder: maxOrder + 1
    });
    onShowNotification(`OS ${rec.receiptNumber} adicionada à Fila de Preferência!`, 'success');
  };

  const handleRemoveFromQueue = (rec: Receipt) => {
    onUpdateReceipt({
      ...rec,
      inQueue: false,
      queueOrder: undefined
    });
    onShowNotification(`OS ${rec.receiptNumber} removida da Fila!`, 'success');
  };

  const handleMoveQueueItem = (rec: Receipt, direction: 'up' | 'down') => {
    const queueItems = receipts
      .filter(r => r.type === 'budget' && r.inQueue && r.budgetStatus !== 'concluded' && r.companyId === activeCompanyId)
      .sort((a, b) => (a.queueOrder || 0) - (b.queueOrder || 0));
    
    const index = queueItems.findIndex(item => item.id === rec.id);
    if (index === -1) return;
    
    if (direction === 'up' && index > 0) {
      const prevItem = queueItems[index - 1];
      const tempOrder = rec.queueOrder || 0;
      
      onUpdateReceipt({
        ...rec,
        queueOrder: prevItem.queueOrder || 0
      });
      onUpdateReceipt({
        ...prevItem,
        queueOrder: tempOrder
      });
    } else if (direction === 'down' && index < queueItems.length - 1) {
      const nextItem = queueItems[index + 1];
      const tempOrder = rec.queueOrder || 0;
      
      onUpdateReceipt({
        ...rec,
        queueOrder: nextItem.queueOrder || 0
      });
      onUpdateReceipt({
        ...nextItem,
        queueOrder: tempOrder
      });
    }
  };

  const handleConcludeBudget = (rec: Receipt) => {
    setConcludingReceipt(rec);
    setRootSymptom(rec.defect || '');
    setRootDefect(rec.diagnosis || '');
    setRootReason('Serviço/Atendimento concluído com sucesso');
    
    // Auto-fill components if available
    const matchedComp = techDb?.components?.[0]?.name || 'Geral / Peça';
    setRootDefectiveComp(matchedComp);
    setRootReplacedComp(matchedComp);
    
    setRootProcedure('Serviço executado, limpeza, regulagem e testes de funcionamento realizados.');
    setRootRepairTime('1 hora');
    setRootResult('Equipamento testado e aprovado em pleno funcionamento');
  };

  const handleApplyPreset = (presetType: 'maintenance' | 'part_change' | 'gas_charge' | 'cleaning' | 'quick_fix') => {
    if (!concludingReceipt) return;
    
    if (presetType === 'maintenance') {
      setRootSymptom(concludingReceipt.defect || 'Falta de rendimento ou barulho');
      setRootDefect(concludingReceipt.diagnosis || 'Desgaste operacional e falta de manutenção');
      setRootReason('Uso contínuo do equipamento');
      setRootDefectiveComp('Componente Geral / Filtro');
      setRootReplacedComp('Nenhum (Somente Manutenção)');
      setRootProcedure('Limpeza técnica, reaperto de conexões, lubrificação e testes elétricos.');
      setRootRepairTime('1 hora');
      setRootResult('Equipamento limpo, regulado e funcionando 100%');
    } else if (presetType === 'part_change') {
      setRootSymptom(concludingReceipt.defect || 'Equipamento parado / Erro de operação');
      setRootDefect(concludingReceipt.diagnosis || 'Componente danificado ou queimado');
      setRootReason('Sobrecarga na rede elétrica ou fadiga de material');
      const comp = techDb?.components?.[0]?.name || 'Placa / Sensor';
      setRootDefectiveComp(comp);
      setRootReplacedComp(comp);
      setRootProcedure('Substituição do componente defeituoso por peça nova e testes de carga.');
      setRootRepairTime('1 hora e 30 minutos');
      setRootResult('Peça substituída e teste de funcionamento aprovado');
    } else if (presetType === 'gas_charge') {
      setRootSymptom('Aparelho liga porém não gela adequadamente');
      setRootDefect('Microvazamento de fluido refrigerante');
      setRootReason('Corrosão ou vibração na tubulação de alta/baixa');
      setRootDefectiveComp('Tubulação / Evaporadora');
      setRootReplacedComp('Fluido Refrigerante / Gás');
      setRootProcedure('Localização e vedação de microvazamento, vácuo no sistema e reabastecimento de gás.');
      setRootRepairTime('2 horas');
      setRootResult('Pressão e rendimento térmico restabelecidos');
    } else if (presetType === 'cleaning') {
      setRootSymptom('Acúmulo de sujeira e perda de eficiência');
      setRootDefect('Obstrução em calha/filtros por sujeira');
      setRootReason('Falta de manutenção preventiva periódica');
      setRootDefectiveComp('Filtro / Calha');
      setRootReplacedComp('Nenhum (Higienização)');
      setRootProcedure('Higienização profunda com bactericida e desobstrução de duto.');
      setRootRepairTime('45 minutos');
      setRootResult('Sistema desobstruído e higienizado com fluxo normal');
    } else if (presetType === 'quick_fix') {
      setRootSymptom('Pequeno ruído ou mau contato');
      setRootDefect('Folga mecânica ou borne folgado');
      setRootReason('Vibração normal do uso');
      setRootDefectiveComp('Fiação / Conector');
      setRootReplacedComp('Nenhum (Ajuste)');
      setRootProcedure('Reaperto elétrico, ajuste mecânico e lubrificação.');
      setRootRepairTime('30 minutos');
      setRootResult('Mau contato sanado e ruído eliminado');
    }
  };

  const handleQuickConcludeDirect = (rec: Receipt) => {
    const finalSymptom = rec.defect || 'Relato de falha no equipamento';
    const finalDefect = rec.diagnosis || 'Atendimento técnico concluído';
    const finalReason = 'Serviço executado com sucesso';
    const finalComp = techDb?.components?.[0]?.name || 'Geral';
    const finalProcedure = 'Intervenção técnica e testes de funcionamento finalizados.';
    const finalRepairTime = '1 hora';
    const finalResult = 'Equipamento testado e aprovado';

    const updated: Receipt = {
      ...rec,
      budgetStatus: 'concluded',
      inQueue: false,
      queueOrder: undefined,
      rootCauseSymptom: finalSymptom,
      rootCauseDefect: finalDefect,
      rootCauseReason: finalReason,
      rootCauseDefectiveComp: finalComp,
      rootCauseReplacedComp: finalComp,
      rootCauseProcedure: finalProcedure,
      rootCauseRepairTime: finalRepairTime,
      rootCauseResult: finalResult,
      updatedAt: new Date().toISOString()
    };

    onUpdateReceipt(updated);
    onShowNotification(`⚡ OS ${rec.receiptNumber} concluída instantaneamente com sucesso!`, 'success');
  };

  const handleConfirmConclusion = () => {
    if (!concludingReceipt) return;
    
    const finalSymptom = rootSymptom.trim() || concludingReceipt.defect || 'Atendimento/Manutenção efetuada';
    const finalDefect = rootDefect.trim() || concludingReceipt.diagnosis || 'Serviço técnico realizado';
    const finalReason = rootReason.trim() || 'Serviço concluído com sucesso';
    const finalDefectiveComp = rootDefectiveComp || 'Geral';
    const finalReplacedComp = rootReplacedComp || 'Geral';
    const finalProcedure = rootProcedure.trim() || 'Intervenção técnica realizada e testes efetuados.';
    const finalRepairTime = rootRepairTime.trim() || '1 hora';
    const finalResult = rootResult.trim() || 'Equipamento testado e aprovado';

    const updated: Receipt = {
      ...concludingReceipt,
      budgetStatus: 'concluded',
      inQueue: false,
      queueOrder: undefined,
      rootCauseSymptom: finalSymptom,
      rootCauseDefect: finalDefect,
      rootCauseReason: finalReason,
      rootCauseDefectiveComp: finalDefectiveComp,
      rootCauseReplacedComp: finalReplacedComp,
      rootCauseProcedure: finalProcedure,
      rootCauseRepairTime: finalRepairTime,
      rootCauseResult: finalResult,
      updatedAt: new Date().toISOString()
    };

    onUpdateReceipt(updated);

    // Save to local business knowledge base for company proprietary metrics
    try {
      const existingKB = localStorage.getItem('multirecibo_knowledge_base_entries_f17');
      let kbList = [];
      if (existingKB) {
        kbList = JSON.parse(existingKB);
      }
      const newEntry = {
        id: `kb-${Date.now()}`,
        manufacturer: concludingReceipt.equipment?.split(' ')[0] || 'Brastemp',
        category: 'Refrigeração',
        model: concludingReceipt.equipment || 'Geral',
        relatedSystem: 'Elétrico/Mecânico',
        component: finalDefectiveComp,
        symptom: finalSymptom,
        confirmedDefect: finalDefect,
        solution: finalReason,
        procedure: finalProcedure,
        difficulty: 'Médio',
        averageTime: finalRepairTime,
        reliability: 'Alto',
        infoSource: `OS ${concludingReceipt.receiptNumber}`,
        lastRevision: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      kbList.unshift(newEntry);
      localStorage.setItem('multirecibo_knowledge_base_entries_f17', JSON.stringify(kbList));
    } catch (e) {
      console.error("Erro ao registrar na base de conhecimento local:", e);
    }

    onShowNotification(`OS ${concludingReceipt.receiptNumber} concluída com sucesso!`, 'success');
    setConcludingReceipt(null);
  };

  const handleReturnToActiveBudget = (rec: Receipt) => {
    onUpdateReceipt({
      ...rec,
      budgetStatus: 'approved',
      inQueue: false,
      queueOrder: undefined
    });
    onShowNotification(`OS ${rec.receiptNumber} reaberta e retornada para OS Ativas!`, 'success');
  };

  // Query process filters
  const currentCompanyReceipts = receipts.filter(r => r.companyId === activeCompanyId);
  
  const filteredReceiptsPreSort = currentCompanyReceipts.filter(r => {
    const isBudgetDoc = r.type === 'budget';
    const isUsedSale = r.type === 'used_sale';
    
    // Split by viewMode
    if (viewMode === 'budget' && !isBudgetDoc) return false;
    if (viewMode === 'receipt' && isBudgetDoc) return false;
    
    // Sub-tab logic for Budgets
    if (viewMode === 'budget') {
      if (budgetSubTab === 'active') {
        if (r.budgetStatus === 'concluded') return false;
      } else if (budgetSubTab === 'queue') {
        if (!r.inQueue || r.budgetStatus === 'concluded') return false;
      } else if (budgetSubTab === 'concluded') {
        if (r.budgetStatus !== 'concluded') return false;
      }
    }
    
    const client = clients.find(c => c.id === r.clientId);
    const clientName = client ? (client.name || '').toLowerCase() : (r.clientName ? r.clientName.toLowerCase() : '');
    const st = (searchTerm || '').toLowerCase();
    const matchesSearch = 
      clientName.includes(st) || 
      (r.receiptNumber || '').toLowerCase().includes(st) || 
      (r.description || '').toLowerCase().includes(st) ||
      (r.equipment || '').toLowerCase().includes(st);
    
    if (!matchesSearch) return false;
    
    if (statusFilter === 'all') return true;
    
    if (viewMode === 'budget') {
      const bStatus = r.budgetStatus || 'pending_approval';
      return bStatus === statusFilter;
    } else if (viewMode === 'receipt') {
      return r.status === statusFilter;
    } else {
      // Fallback for combined view if viewMode is undefined
      if (statusFilter === 'budget') return isBudgetDoc;
      if (statusFilter === 'used_sale') return isUsedSale;
      return !isBudgetDoc && r.status === statusFilter;
    }
  });

  const filteredReceipts = budgetSubTab === 'queue' && viewMode === 'budget'
    ? [...filteredReceiptsPreSort].sort((a, b) => (a.queueOrder || 0) - (b.queueOrder || 0))
    : filteredReceiptsPreSort;

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Title bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-800 tracking-tight font-sans">
            {viewMode === 'budget' ? 'Ordens de Serviço (OS)' : 'Livro de Recibos'}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {viewMode === 'budget' 
              ? 'Crie ordens de serviço detalhadas com peças e serviços, acompanhe aprovações e gere recibos integrados' 
              : 'Emita recibos, faça o controle de quitação e envie PDFs diretamente para o celular do cliente'}
          </p>
        </div>
        {!isFormOpen && (
          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'budget' && onTriggerTestBudgetNotification && (
              <button
                type="button"
                onClick={onTriggerTestBudgetNotification}
                className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
              >
                <Bell className="w-3.5 h-3.5 text-indigo-600 animate-bounce" />
                <span>Testar Notificação</span>
              </button>
            )}
            <button
              onClick={handleOpenCreate}
              className={`flex items-center space-x-1.5 font-semibold px-3.5 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95 text-white ${
                viewMode === 'budget' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5px]" />
              <span>{viewMode === 'budget' ? 'Criar Ordem de Serviço' : 'Emitir Recibo'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Editor Panel form */}
      {isFormOpen && (
        <div className={`grid grid-cols-1 ${docType === 'budget' ? 'lg:grid-cols-12' : ''} gap-5`}>
          <div className={`${docType === 'budget' ? 'lg:col-span-8' : ''} space-y-4`}>
            <form onSubmit={handleSubmit} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3.5">
          <h3 className="text-sm font-bold text-gray-800 pb-2 border-b border-gray-100">
            {editingReceiptData ? (docType === 'budget' ? `Editar Ordem de Serviço - ${receiptNumber}` : `Editar Recibo - ${receiptNumber}`) : (docType === 'budget' ? 'Emitir Nova Ordem de Serviço (OS)' : 'Emitir Novo Recibo')}
          </h3>

          {/* Document Type Switch */}
          {viewMode !== 'budget' && (
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-800">Modo de Emissão</span>
                <p className="text-[10px] text-slate-500">
                  {docType === 'used_sale' 
                    ? 'Emitir um comprovante de venda de equipamento usado com termo de garantia' 
                    : docType === 'budget' 
                    ? 'Escolha "Ordem de Serviço (OS)" para eletrodomésticos e refrigeração'
                    : 'Emitir um recibo eletrônico de pagamento padrão'}
                </p>
              </div>
              <div className="flex bg-slate-200 p-1 rounded-lg border border-slate-300 shadow-inner">
                <button
                  type="button"
                  onClick={() => handleDocTypeChange('receipt')}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                    docType === 'receipt' 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <ReceiptIcon className="w-3.5 h-3.5" />
                  <span>Recibo de Pagamento</span>
                </button>
                
                {!viewMode && (
                  <button
                    type="button"
                    onClick={() => handleDocTypeChange('budget')}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                      docType === 'budget' 
                        ? 'bg-indigo-600 text-white shadow-sm' 
                        : 'text-slate-600 hover:text-slate-800'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Ordem de Serviço (OS)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDocTypeChange('used_sale')}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer ${
                    docType === 'used_sale' 
                      ? 'bg-emerald-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Venda Usado</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            
            {/* Field: Client selector */}
            <div className="relative">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Cliente / Pagador <span className="text-red-500">*</span>
              </label>
              
              <div className="relative">
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => {
                    setClientSearch(e.target.value);
                    setIsClientDropdownOpen(true);
                  }}
                  onFocus={() => setIsClientDropdownOpen(true)}
                  placeholder="Pesquisar cliente por nome..."
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-3 pr-8 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-medium text-gray-700"
                />
                <div className="absolute right-2.5 top-2.5 flex items-center pointer-events-none">
                  <Search className="w-3.5 h-3.5 text-gray-400" />
                </div>
              </div>

              {isClientDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => {
                      setIsClientDropdownOpen(false);
                      const selected = clients.find(c => c.id === clientId);
                      if (selected) {
                        setClientSearch(selected.name);
                      }
                    }} 
                  />
                  <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 overflow-y-auto z-50 animate-in fade-in slide-in-from-top-1 duration-100">
                    {(() => {
                      const query = clientSearch.toLowerCase().trim();
                      const filtered = clients.filter(c => {
                        if (!query) return true;
                        return (
                          c.name.toLowerCase().includes(query) ||
                          (c.document && c.document.toLowerCase().includes(query)) ||
                          (c.phone && c.phone.toLowerCase().includes(query))
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <div className="px-4 py-3 text-xs text-gray-500 italic text-center">
                            Nenhum cliente encontrado
                          </div>
                        );
                      }

                      return filtered.map((c) => {
                        const isSelected = c.id === clientId;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setClientId(c.id);
                              setClientSearch(c.name);
                              setIsClientDropdownOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2 text-xs flex flex-col hover:bg-gray-50 transition-colors ${
                              isSelected ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-500' : 'text-gray-700'
                            }`}
                          >
                            <span className="font-semibold">{c.name}</span>
                            <span className="text-[10px] text-gray-400 mt-0.5">
                              CPF/CNPJ: {c.document || 'Não informado'} | Tel: {c.phone || 'Não informado'}
                            </span>
                          </button>
                        );
                      });
                    })()}
                  </div>
                </>
              )}
            </div>

            {/* Field: Employee / Technical Responsible */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Técnico / Responsável <span className="text-red-500">*</span>
              </label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
                required
              >
                <option value="">Selecione o responsável...</option>
                {employees.filter(emp => emp.companyId === activeCompanyId).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
              {employees.filter(emp => emp.companyId === activeCompanyId).length === 0 && (
                <span className="text-[9px] text-amber-600 mt-0.5 block font-semibold leading-none">
                  Nenhum funcionário cadastrado.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setIsFormOpen(false);
                      onNavigate('employees');
                    }}
                    className="underline text-amber-700 hover:text-amber-800 focus:outline-none font-bold"
                  >
                    Cadastrar Funcionário
                  </button>
                </span>
              )}
            </div>

            {/* Field: Amount & Discount for Receipts / Budgets */}
            {docType === 'receipt' ? (
              <>
                {/* Field: Original Amount */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Valor Original (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-gray-400 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={originalAmount}
                      onChange={(e) => {
                        setOriginalAmount(e.target.value);
                        if (!discount) {
                          setAmount(e.target.value);
                        }
                      }}
                      placeholder="0,00"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                  {fromBudgetNumber && (
                    <span className="text-[9px] text-indigo-600 mt-0.5 block font-semibold">Valor vindo da OS nº {fromBudgetNumber}</span>
                  )}
                </div>

                {/* Field: Discount */}
                <div>
                  <label className="block text-[10px] font-bold text-green-600 uppercase tracking-wider mb-1">
                    Desconto Ofertado (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-green-500 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      placeholder="0,00"
                      className="w-full bg-green-50/10 border border-green-200 text-green-700 font-bold rounded-lg pl-8 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-green-500 focus:border-green-500 focus:outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Field: Final Amount */}
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Valor Recebido Final (R$) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-gray-400 text-xs font-bold">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (!originalAmount) {
                          setOriginalAmount(e.target.value);
                        }
                      }}
                      placeholder="0,00"
                      className={`w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all ${
                        parseFloat(discount) > 0 ? 'bg-emerald-50/30 border-emerald-200 font-bold text-emerald-900' : ''
                      }`}
                    />
                  </div>
                  {parseFloat(discount) > 0 && originalAmount && (
                    <span className="text-[9px] text-emerald-600 mt-0.5 block font-semibold">
                      Desconto de {formatCurrency(parseFloat(discount))} aplicado com sucesso!
                    </span>
                  )}
                </div>
              </>
            ) : docType === 'used_sale' ? (
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Valor da Venda (R$) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-gray-400 text-xs font-bold">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0,00"
                    className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-8 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-semibold text-blue-900"
                  />
                </div>
              </div>
            ) : (
              /* Field: Amount for Budgets (Read-only / calculated) */
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Valor Total da OS (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-indigo-600 text-xs font-bold">R$</span>
                  <div className="w-full bg-indigo-50/30 border border-indigo-200 rounded-lg pl-8 pr-3 py-2 text-xs font-bold text-indigo-900 font-mono">
                    {formatCurrency(parseFloat(amount) || 0).replace('R$', '').trim()}
                  </div>
                </div>
                <span className="text-[9px] text-indigo-600 mt-0.5 block font-semibold">Calculado automaticamente a partir das peças/serviços</span>
              </div>
            )}

            {/* Field: Receipt/Budget Number */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                {docType === 'budget' ? 'Número da OS' : 'Número do Recibo'} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                disabled
                value={receiptNumber}
                placeholder="Ex: RC-0001"
                className="w-full bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-gray-500 cursor-not-allowed select-none"
              />
              <span className="text-[9px] text-indigo-600 mt-1 block font-semibold">Gerado automaticamente em sequência para evitar erros ou duplicidades.</span>
            </div>

            {/* Field: Date */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                {docType === 'budget' ? 'Data de Elaboração' : 'Data do Recebimento'} <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
              />
            </div>

            {/* Field: Payment Method */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                {docType === 'budget' ? 'Condição Pref. Pagto' : 'Forma de Pagamento'} <span className="text-red-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
              >
                <option value="pix">PIX</option>
                <option value="money">Dinheiro</option>
                <option value="credit">Cartão de Crédito</option>
                <option value="debit">Cartão de Débito</option>
                <option value="transfer">Transferência Bancária</option>
                <option value="fiado">Fiado / Crediário (Aos Poucos)</option>
              </select>
            </div>

            {/* Field: Status / Budget Status */}
            <div>
              {docType === 'budget' ? (
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Situação da OS <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={budgetStatus}
                    onChange={(e) => setBudgetStatus(e.target.value as any)}
                    className="w-full bg-indigo-50/40 border border-indigo-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all cursor-pointer font-bold"
                  >
                    <option value="pending_approval" className="text-amber-600 font-bold">Aguardando Aprovação</option>
                    <option value="approved" className="text-green-600 font-bold">Aprovado pelo Cliente</option>
                    <option value="rejected" className="text-rose-600 font-bold">Reprovado / Cancelado</option>
                    <option value="concluded" className="text-emerald-700 font-bold">Concluído (Visita Realizada)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Status da Cobrança <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ReceiptStatus)}
                    className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-bold"
                  >
                    <option value="paid" className="text-blue-600 font-bold">Pago / Recebido</option>
                    <option value="pending" className="text-amber-600 font-bold">Pendente / Em Aberto</option>
                  </select>
                </div>
              )}
            </div>

            {/* Field: Due Date */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                {docType === 'budget' ? 'Previsão de Entrega (Opcional)' : 'Data de Vencimento (Opcional)'}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-bold"
              />
            </div>

            {/* Field: Origin Budget Number (Only for Receipts) */}
            {docType === 'receipt' && (
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  OS de Origem
                </label>
                <input
                  type="text"
                  value={fromBudgetNumber}
                  onChange={(e) => setFromBudgetNumber(e.target.value)}
                  placeholder="Ex: OS-0001 (opcional)"
                  className="w-full bg-indigo-50/20 border border-indigo-100 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all font-mono font-bold text-indigo-900"
                />
              </div>
            )}

            {/* Appliance and Refrigeration Technical Data (Shown only for OS) */}
            {docType === 'budget' && (
              <div className="md:col-span-3 border border-indigo-100 bg-indigo-50/20 rounded-xl p-4 space-y-3.5 animate-fade-in">
                <h4 className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider border-b border-indigo-100 pb-1 flex items-center space-x-1">
                  <span>Dados de Assistência Técnica (Eletrodomésticos / Refrigeração)</span>
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <AutocompleteField
                    label="Equipamento / Marca / Modelo (Opcional)"
                    value={equipment}
                    onChange={setEquipment}
                    placeholder="Ex: Ar Condicionado Split Philco 12000 BTU"
                    fieldKey="equipment"
                    suggestions={getSuggestionsForField('equipment')}
                    onSaveSuggestion={handleSaveSuggestion}
                    onDeleteSuggestion={handleDeleteSuggestion}
                  />

                  <AutocompleteField
                    label="Defeito Relatado / Sintoma (Opcional)"
                    value={defect}
                    onChange={setDefect}
                    placeholder="Ex: Não gela, apenas ventila"
                    fieldKey="defect"
                    suggestions={getSuggestionsForField('defect')}
                    onSaveSuggestion={handleSaveSuggestion}
                    onDeleteSuggestion={handleDeleteSuggestion}
                  />

                  <AutocompleteField
                    label="Diagnóstico Técnico / Solução Recomendada (Opcional)"
                    value={diagnosis}
                    onChange={setDiagnosis}
                    placeholder="Ex: Troca do capacitor de partida e limpeza química dos filtros"
                    fieldKey="diagnosis"
                    suggestions={getSuggestionsForField('diagnosis')}
                    onSaveSuggestion={handleSaveSuggestion}
                    onDeleteSuggestion={handleDeleteSuggestion}
                  />

                  <AutocompleteField
                    label="Garantia Ofertada (Opcional)"
                    value={warranty}
                    onChange={setWarranty}
                    placeholder="Ex: 90 dias de garantia nas peças e mão de obra"
                    fieldKey="warranty"
                    suggestions={getSuggestionsForField('warranty')}
                    onSaveSuggestion={handleSaveSuggestion}
                    onDeleteSuggestion={handleDeleteSuggestion}
                  />

                  <div className="md:col-span-2 border-t border-indigo-100/60 pt-3.5 mt-2">
                    <label className="block text-[10px] font-bold text-indigo-700 uppercase tracking-wider mb-2">
                      Previsão de Entrega ou Realização da Prestação de Serviço
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Data Prevista (Opcional)
                        </label>
                        <input
                          type="date"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all text-gray-700"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                          Horário Previsto (Opcional)
                        </label>
                        <input
                          type="time"
                          value={deliveryTime}
                          onChange={(e) => setDeliveryTime(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all text-gray-700"
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="deliveryNotificationEnabled"
                        checked={deliveryNotificationEnabled}
                        onChange={(e) => setDeliveryNotificationEnabled(e.target.checked)}
                        className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500 transition-all cursor-pointer"
                      />
                      <label htmlFor="deliveryNotificationEnabled" className="text-xs text-gray-600 select-none cursor-pointer">
                        Ativar alerta / lembrete interno para o técnico (prazo de entrega ou conclusão do serviço)
                      </label>
                    </div>
                  </div>
                </div>

                {/* Detailed parts & services builder */}
                <div className="border-t border-indigo-100 pt-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">Peças, Componentes e Mão de Obra</span>
                    <span className="text-[10px] text-gray-400 font-mono">Adicione itens para calcular o valor total automaticamente</span>
                  </div>

                  {budgetItems.length > 0 && (
                    <div className="bg-white rounded-lg border border-slate-100 overflow-hidden text-[11px] font-medium divide-y divide-slate-100">
                      {budgetItems.map((item, idx) => (
                        <div key={item.id} className="flex items-center justify-between p-2.5 hover:bg-slate-50 transition-colors">
                          <div className="flex-1 min-w-0 pr-4">
                            <div className="font-semibold text-slate-800 truncate">{item.description}</div>
                            <div className="text-[9px] text-slate-400 font-mono">
                              Qtd: {item.quantity} × {formatCurrency(item.unitPrice)}
                            </div>
                          </div>
                          <div className="flex items-center space-x-3.5 shrink-0">
                            <span className="font-bold text-slate-700 font-mono">{formatCurrency(item.total)}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = budgetItems.filter((_, i) => i !== idx);
                                setBudgetItems(updated);
                              }}
                              className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 cursor-pointer"
                              title="Remover item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Select from Spare Parts Database */}
                  {spareParts.length > 0 && (
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 space-y-2 animate-fade-in">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                          <Wrench className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                          Procurar no Banco de Peças:
                        </span>
                        {selectedPartId && (() => {
                          const part = spareParts.find(p => p.id === selectedPartId);
                          if (!part) return null;
                          const st = part.stock ?? 0;
                          return (
                            <span className={`text-[10px] font-bold ${st > 5 ? 'text-emerald-600' : st > 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                              {st > 0 ? `Estoque disponível: ${st} un.` : '⚠️ ESGOTADO NO ESTOQUE'}
                            </span>
                          );
                        })()}
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        {/* Search Bar within Spare Parts */}
                        <div className="sm:col-span-5 relative">
                          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Digitar para buscar peça..."
                            value={dbPartSearch}
                            onChange={(e) => setDbPartSearch(e.target.value)}
                            className="w-full bg-white border border-gray-200 rounded-md pl-8 pr-2 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />
                          {dbPartSearch && (
                            <button
                              type="button"
                              onClick={() => setDbPartSearch('')}
                              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 text-xs font-bold font-sans cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Dropdown with filtered parts */}
                        <div className="sm:col-span-7">
                          <select
                            value={selectedPartId}
                            onChange={(e) => {
                              const id = e.target.value;
                              setSelectedPartId(id);
                              if (id) {
                                const part = spareParts.find(p => p.id === id);
                                if (part) {
                                  setTempItemDesc(part.name);
                                  setTempItemPrice(part.marketPrice.toFixed(2));
                                  
                                  if ((part.stock ?? 0) === 0) {
                                    onShowNotification(`⚠️ A peça "${part.name}" está esgotada no estoque!`, 'error');
                                  } else {
                                    onShowNotification(`Peça "${part.name}" carregada com preço de ${formatCurrency(part.marketPrice)}`, 'success');
                                  }
                                }
                              } else {
                                setTempItemDesc('');
                                setTempItemPrice('');
                              }
                            }}
                            className="w-full bg-white border border-gray-200 rounded-md px-2 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer font-medium text-gray-700"
                          >
                            <option value="">-- {dbPartSearch ? 'Resultados da pesquisa' : 'Escolha uma Peça'} --</option>
                            {spareParts
                              .filter(part => {
                                if (!dbPartSearch.trim()) return true;
                                const q = dbPartSearch.toLowerCase();
                                return (
                                  part.name.toLowerCase().includes(q) ||
                                  (part.code && part.code.toLowerCase().includes(q)) ||
                                  (part.brand && part.brand.toLowerCase().includes(q))
                                );
                              })
                              .map(part => (
                                <option key={part.id} value={part.id}>
                                  [{part.code || 'SEM SKU'}] {part.name} - {formatCurrency(part.marketPrice)} (Estoque: {part.stock ?? 0})
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Add New Item Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-indigo-50/45 p-2 rounded-lg border border-indigo-100/50">
                    <div className="md:col-span-6 relative">
                      <input
                        type="text"
                        placeholder="Comece a digitar o nome da peça ou serviço para autocompletar..."
                        value={tempItemDesc}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTempItemDesc(val);
                          setSelectedPartId(''); // Reset selected part if they edit description manually
                          setShowSuggestions(true);
                        }}
                        onFocus={() => {
                          setShowSuggestions(true);
                        }}
                        onBlur={() => {
                          // Allow tiny timeout for suggestion click handler to register
                          setTimeout(() => {
                            setShowSuggestions(false);
                          }, 250);
                        }}
                        className="w-full bg-white border border-gray-200 rounded px-2 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-medium text-gray-800"
                      />

                      {/* Floating Auto-complete Suggestions */}
                      {showSuggestions && tempItemDesc.trim().length > 0 && (() => {
                        const q = tempItemDesc.toLowerCase().trim();
                        const suggestions = spareParts.filter(part => 
                          part.name.toLowerCase().includes(q) ||
                          (part.code && part.code.toLowerCase().includes(q)) ||
                          (part.brand && part.brand.toLowerCase().includes(q))
                        );

                        if (suggestions.length === 0) return null;

                        const getCatLabel = (cat: string) => {
                          const mapping: Record<string, string> = {
                            washer: 'Lavadora',
                            refrigerator: 'Geladeira',
                            air_conditioning: 'Ar Condicionado',
                            freezer: 'Freezer',
                            component: 'Componente',
                            labor: 'Mão de Obra / Serviço',
                          };
                          return mapping[cat] || cat;
                        };

                        return (
                          <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-56 overflow-y-auto divide-y divide-gray-100 animate-fade-in">
                            <div className="bg-indigo-50/70 px-2.5 py-1 text-[9px] font-bold text-indigo-600 uppercase tracking-wider">
                              Sugestões encontradas no Banco de Peças:
                            </div>
                            {suggestions.map(part => {
                              const isOut = (part.stock ?? 0) === 0;
                              return (
                                <button
                                  key={part.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedPartId(part.id);
                                    setTempItemDesc(part.name);
                                    setTempItemPrice(part.marketPrice.toFixed(2));
                                    setShowSuggestions(false);
                                    if (isOut) {
                                      onShowNotification(`⚠️ A peça "${part.name}" está esgotada no estoque!`, 'error');
                                    } else {
                                      onShowNotification(`Peça "${part.name}" selecionada: ${formatCurrency(part.marketPrice)}`, 'success');
                                    }
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs hover:bg-indigo-50/80 flex items-center justify-between transition-colors cursor-pointer"
                                >
                                  <div className="flex-1 min-w-0 pr-2">
                                    <div className="font-bold text-slate-800 truncate">{part.name}</div>
                                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                      <span className="font-mono bg-slate-100 px-1 rounded text-[9px] font-bold text-slate-500">
                                        {part.code || 'SEM SKU'}
                                      </span>
                                      <span>• Marca: {part.brand || 'N/A'}</span>
                                      <span>• Categoria: {getCatLabel(part.category)}</span>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="font-extrabold text-indigo-600 font-mono text-xs block">
                                      {formatCurrency(part.marketPrice)}
                                    </span>
                                    <span className={`text-[9px] font-semibold block mt-0.5 ${isOut ? 'text-red-500' : 'text-slate-400'}`}>
                                      Estoque: {part.stock ?? 0}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="md:col-span-2">
                      <input
                        type="number"
                        min="1"
                        placeholder="Qtd"
                        value={tempItemQty}
                        onChange={(e) => setTempItemQty(e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded px-2 py-1.5 text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none text-center"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-gray-400 font-mono">R$</span>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Valor Unit."
                          value={tempItemPrice}
                          onChange={(e) => setTempItemPrice(e.target.value)}
                          className="w-full bg-white border border-gray-200 rounded pl-7 pr-2 py-1.5 text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none text-right"
                        />
                      </div>
                    </div>
                    <div className="md:col-span-1 flex">
                      <button
                        type="button"
                        onClick={() => {
                          if (!tempItemDesc.trim()) {
                            onShowNotification('Digite uma descrição para o item.', 'error');
                            return;
                          }
                          const qty = parseInt(tempItemQty) || 1;
                          const price = parseFloat(tempItemPrice) || 0;
                          if (price <= 0) {
                            onShowNotification('Digite um valor maior que zero.', 'error');
                            return;
                          }

                          // Check stock warnings if a spare part is selected
                          if (selectedPartId) {
                            const part = spareParts.find(p => p.id === selectedPartId);
                            if (part) {
                              const currentStock = part.stock ?? 0;
                              if (currentStock === 0) {
                                onShowNotification(`⚠️ Atenção: A peça "${part.name}" está ESGOTADA no estoque.`, 'error');
                              } else if (currentStock < qty) {
                                onShowNotification(`⚠️ Atenção: Estoque insuficiente! Apenas ${currentStock} un. disponíveis para a peça "${part.name}".`, 'error');
                              }
                            }
                          }

                          let linkedPartId = undefined;
                          if (!selectedPartId && saveToPartsDb && onAddSparePart) {
                            linkedPartId = 'part-' + Date.now();
                            const randomSuffix = Math.floor(100 + Math.random() * 900);
                            const codePrefix = dbItemCategory === 'labor' ? 'SRV' : 'PEC';
                            const autoCode = `${codePrefix}-${randomSuffix}`;
                            
                            onAddSparePart({
                              id: linkedPartId,
                              name: tempItemDesc.trim(),
                              category: dbItemCategory,
                              marketPrice: price,
                              code: autoCode,
                              stock: dbItemCategory === 'labor' ? 9999 : qty + 5, // give some buffer starting stock for pieces
                              brand: 'Ordem de Serviço',
                              description: `Cadastrado automaticamente via Ordem de Serviço (OS)`
                            });
                          }

                          const newItem = {
                            id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(),
                            description: tempItemDesc.trim(),
                            quantity: qty,
                            unitPrice: price,
                            total: qty * price,
                            sparePartId: selectedPartId || linkedPartId || undefined
                          };
                          setBudgetItems([...budgetItems, newItem]);
                          
                          // Automatically log to timeline (Fase 15)
                          const itemCompEmployees = employees.filter(emp => emp.companyId === activeCompanyId);
                          const currentEmp = itemCompEmployees.find(emp => emp.id === employeeId) || itemCompEmployees[0];
                          const currentEmpName = currentEmp ? currentEmp.name : 'Técnico';
                          setTimeline(prev => [
                            ...prev,
                            {
                              id: Math.random().toString(36).substring(2, 9),
                              date: new Date().toLocaleDateString(),
                              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                              employeeName: currentEmpName,
                              eventType: 'part_replaced',
                              description: `Peça/Serviço adicionado: ${tempItemDesc.trim()} (Qtd: ${qty}, Valor: R$ ${price})`
                            }
                          ]);

                          setTempItemDesc('');
                          setTempItemQty('1');
                          setTempItemPrice('');
                          setSelectedPartId('');
                          setSaveToPartsDb(false);
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded py-1.5 flex items-center justify-center cursor-pointer active:scale-95"
                        title="Adicionar Item"
                      >
                        <Plus className="w-4 h-4 stroke-[3px]" />
                      </button>
                    </div>
                  </div>

                  {/* Option to also register this item/service into the Spare Parts Database */}
                  {!selectedPartId && tempItemDesc.trim() && (
                    <div className="bg-amber-50/50 border border-amber-100/70 rounded-lg p-2.5 space-y-1.5 text-xs animate-fade-in">
                      <label className="flex items-center space-x-2 font-semibold text-amber-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveToPartsDb}
                          onChange={(e) => setSaveToPartsDb(e.target.checked)}
                          className="rounded border-amber-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
                        />
                        <span>Cadastrar este item/serviço automaticamente no Banco de Peças?</span>
                      </label>
                      {saveToPartsDb && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 animate-fade-in pl-5">
                          <div>
                            <label className="block text-[9px] font-bold text-amber-700 uppercase tracking-wider mb-0.5">
                              Categoria do Item/Serviço:
                            </label>
                            <select
                              value={dbItemCategory}
                              onChange={(e) => setDbItemCategory(e.target.value as SparePartCategory)}
                              className="w-full bg-white border border-amber-200 rounded px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium text-amber-900 cursor-pointer"
                            >
                              <option value="component">Componente Geral</option>
                              <option value="labor">Mão de Obra / Serviço</option>
                              <option value="washer">Lavadora (Máquina de Lavar)</option>
                              <option value="refrigerator">Geladeira</option>
                              <option value="air_conditioning">Ar Condicionado</option>
                              <option value="freezer">Freezer</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-amber-700 uppercase tracking-wider mb-0.5">
                              Estoque Inicial Cadastrado:
                            </label>
                            <span className="block text-[11px] font-mono text-amber-800 font-bold bg-amber-100/50 border border-amber-200/50 rounded px-2 py-1">
                              {dbItemCategory === 'labor' ? 'Serviço (Sem estoque físico)' : `${(parseInt(tempItemQty) || 1) + 5} un. (${parseInt(tempItemQty) || 1} consumido na OS, sobra 5 un. de folga)`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Used Equipment Technical Data & Warranty (Shown only for Vendas de Usado) */}
            {docType === 'used_sale' && (
              <div className="md:col-span-3 border border-emerald-100 bg-emerald-50/15 rounded-xl p-4 space-y-3.5 animate-fade-in">
                <h4 className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider border-b border-emerald-100 pb-1 flex items-center space-x-1">
                  <Shield className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                  <span>Dados do Equipamento Usado & Certificado de Garantia</span>
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Equipamento Vendido <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required={docType === 'used_sale'}
                      value={equipment}
                      onChange={(e) => setEquipment(e.target.value)}
                      placeholder="Ex: Geladeira Frost Free Consul 340L Duplex"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none transition-all font-semibold text-gray-700"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Número de Série / ID (Opcional)
                    </label>
                    <input
                      type="text"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      placeholder="Ex: S/N ou Código do Aparelho"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none transition-all text-gray-700 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Estado de Conservação do Aparelho <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={equipmentCondition}
                      onChange={(e) => setEquipmentCondition(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none transition-all text-gray-700 font-semibold"
                    >
                      <option value="Excelente">Excelente / Seminovos</option>
                      <option value="Muito Bom">Muito Bom</option>
                      <option value="Bom">Bom / Sinais de Uso</option>
                      <option value="Recondicionado">Recondicionado / Revisado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Fim da Garantia Legal (90 dias)
                    </label>
                    <div className="w-full bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 text-xs text-emerald-800 font-bold">
                      {warrantyEndDate ? formatDateBR(warrantyEndDate) : 'Autocalculado após preencher a data'}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Número de Parcelas <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(parseInt(e.target.value) || 1)}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none transition-all text-gray-700 font-semibold"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
                        <option key={n} value={n}>{n}x {n === 1 ? '(À vista)' : ''}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Field: Description / Referral */}
            <div className="md:col-span-3">
              <AutocompleteField
                label={docType === 'budget' ? 'Observações Técnicas / Escopo do Serviço' : 'Descrição Detalhada do Serviço ou Produto prestado'}
                value={description}
                onChange={setDescription}
                placeholder={docType === 'budget' ? "Ex: Diagnóstico completo efetuado no local. Peças inclusas conforme detalhado." : "Ex: Prestação de serviços de consultoria técnica em TI..."}
                fieldKey="description"
                isTextArea={true}
                required={true}
                rows={2}
                suggestions={getSuggestionsForField('description')}
                onSaveSuggestion={handleSaveSuggestion}
                onDeleteSuggestion={handleDeleteSuggestion}
              />
            </div>

            {/* Field: Observations */}
            <div className="md:col-span-3">
              <AutocompleteField
                label="Observações Adicionais / Condições Especiais (Opcional)"
                value={observations}
                onChange={setObservations}
                placeholder="Ex: Pagamento parcelado em 3 vezes sem juros, observações internas ou prazos de entrega do fabricante."
                fieldKey="observations"
                isTextArea={true}
                rows={2}
                suggestions={getSuggestionsForField('observations')}
                onSaveSuggestion={handleSaveSuggestion}
                onDeleteSuggestion={handleDeleteSuggestion}
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={handleCloseForm}
              className="px-3.5 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-3.5 py-2 text-white rounded-lg text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95 ${
                docType === 'budget' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {editingReceiptData ? 'Salvar Alterações' : 'Emitir e Salvar'}
            </button>
          </div>
        </form>
          </div>
          {docType === 'budget' && (
            <div className="lg:col-span-4 h-full">
              <RealTimeTechAssistant
                equipment={equipment}
                defect={defect}
                diagnosis={diagnosis}
                clientId={clientId}
                serialNumber={serialNumber}
                receipts={receipts}
                clients={clients}
                activeCompanyId={activeCompanyId}
                employees={employees}
                spareParts={spareParts}
                timeline={timeline}
                onAddTimelineEvent={(evt) => setTimeline(prev => [...prev, { id: Math.random().toString(36).substring(2, 9), date: new Date().toLocaleDateString(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), ...evt }])}
                measurements={measurements}
                onAddMeasurement={(m) => setMeasurements(prev => [...prev, { id: Math.random().toString(36).substring(2, 9), timestamp: new Date().toISOString(), ...m }])}
                photos={photos}
                onAddPhoto={(p) => setPhotos(prev => [...prev, { id: Math.random().toString(36).substring(2, 9), date: new Date().toISOString(), ...p }])}
                onSetEquipment={setEquipment}
                onSetDefect={setDefect}
                onSetDiagnosis={setDiagnosis}
                employeeId={employeeId}
                diagnosticSession={diagnosticSession}
                onUpdateDiagnosticSession={(session) => {
                  setDiagnosticSession(session);
                  if (editingReceiptData) {
                    onUpdateReceipt({
                      ...editingReceiptData,
                      diagnosticSession: session
                    });
                  }
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Filter and grid search bars */}
      {!isFormOpen && userRole === 'employee' ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center shadow-sm max-w-lg mx-auto my-8 space-y-4 animate-fade-in">
          <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center mx-auto text-indigo-600">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-gray-800">Painel do Colaborador - Emissão de Ordens de Serviço (OS)</h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
              Como funcionário, você possui permissão para preencher e registrar novas ordens de serviço de manutenção e refrigeração para a empresa ativa.
            </p>
            <p className="text-[11px] text-amber-600 font-semibold bg-amber-50/50 border border-amber-100 rounded px-2.5 py-1.5 w-fit mx-auto mt-2">
              ⚠️ Por razões de segurança, a visualização e edição de ordens de serviço (OS) e recibos gerados anteriormente são restritas ao perfil Administrador.
            </p>
          </div>
          <button
            onClick={handleOpenCreate}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-sm cursor-pointer active:scale-95 transition-all w-full sm:w-auto"
          >
            Começar Nova Ordem de Serviço (OS)
          </button>
        </div>
      ) : !isFormOpen && (
        <div className="space-y-4">
          {/* Sub-tabs for Budgets: Active, Preference Queue, Concluded Visits */}
          {viewMode === 'budget' && (
            <div className="flex bg-indigo-50/50 p-1 rounded-xl border border-indigo-100/30 overflow-x-auto max-w-full gap-1">
              <button
                type="button"
                onClick={() => {
                  setBudgetSubTab('active');
                  setStatusFilter('all');
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-center text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                  budgetSubTab === 'active'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-white/40'
                }`}
              >
                <span>📋 OS Ativas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBudgetSubTab('queue');
                  setStatusFilter('all');
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-center text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  budgetSubTab === 'queue'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-white/40'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Fila de Preferência (Dia)</span>
                {receipts.filter(r => r.type === 'budget' && r.inQueue && r.budgetStatus !== 'concluded' && r.companyId === activeCompanyId).length > 0 && (
                  <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${budgetSubTab === 'queue' ? 'bg-white text-indigo-700' : 'bg-indigo-100 text-indigo-700'}`}>
                    {receipts.filter(r => r.type === 'budget' && r.inQueue && r.budgetStatus !== 'concluded' && r.companyId === activeCompanyId).length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setBudgetSubTab('concluded');
                  setStatusFilter('all');
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-center text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  budgetSubTab === 'concluded'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-white/40'
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>OS Concluídas</span>
                {receipts.filter(r => r.type === 'budget' && r.budgetStatus === 'concluded' && r.companyId === activeCompanyId).length > 0 && (
                  <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${budgetSubTab === 'concluded' ? 'bg-white text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>
                    {receipts.filter(r => r.type === 'budget' && r.budgetStatus === 'concluded' && r.companyId === activeCompanyId).length}
                  </span>
                )}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={budgetSubTab === 'queue' ? "Buscar na fila do dia por cliente..." : "Buscar por cliente, nº do documento ou descrição..."}
                className="w-full bg-white border border-gray-200 rounded-lg pl-10 pr-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all shadow-sm font-medium"
              />
            </div>

            {/* Quick Filter Select Tabs */}
            {(!viewMode || viewMode !== 'budget' || budgetSubTab === 'active') && (
              <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200/50 shrink-0 overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === 'all' 
                      ? 'bg-white text-gray-800 shadow-sm' 
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Todos
                </button>

                {viewMode === 'budget' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('pending_approval')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                        statusFilter === 'pending_approval' 
                          ? 'bg-white text-amber-600 shadow-sm' 
                          : 'text-gray-500 hover:text-amber-600'
                      }`}
                    >
                      <Clock className="w-3 h-3 text-amber-500" />
                      <span>Aguardando</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('approved')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                        statusFilter === 'approved' 
                          ? 'bg-white text-emerald-600 shadow-sm' 
                          : 'text-gray-500 hover:text-emerald-600'
                      }`}
                    >
                      <Check className="w-3 h-3 text-emerald-500 stroke-[3px]" />
                      <span>Aprovados</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('rejected')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                        statusFilter === 'rejected' 
                          ? 'bg-white text-rose-600 shadow-sm' 
                          : 'text-gray-500 hover:text-rose-600'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3 text-rose-500" />
                      <span>Reprovados</span>
                    </button>
                  </>
                ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('paid')}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                      statusFilter === 'paid' 
                        ? 'bg-white text-blue-600 shadow-sm' 
                        : 'text-gray-500 hover:text-blue-600'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3px]" />
                    <span>Pagos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('pending')}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                      statusFilter === 'pending' 
                        ? 'bg-white text-amber-600 shadow-sm' 
                        : 'text-gray-500 hover:text-amber-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>Pendentes</span>
                  </button>
                  
                  {!viewMode && (
                    <button
                      type="button"
                      onClick={() => setStatusFilter('budget')}
                      className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition-all flex items-center space-x-1 cursor-pointer whitespace-nowrap ${
                        statusFilter === 'budget' 
                          ? 'bg-white text-indigo-600 shadow-sm' 
                          : 'text-gray-500 hover:text-indigo-600'
                      }`}
                    >
                      <FileText className="w-3 h-3 text-indigo-500" />
                      <span>Ordens de Serviço</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          </div>

          {/* Ledger display table */}
          {filteredReceipts.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-10 text-center animate-fade-in">
              <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h4 className="text-gray-800 font-bold text-xs">Nenhum registro encontrado</h4>
              <p className="text-[11px] text-gray-400 mt-1">Nenhum registro corresponde aos filtros selecionados.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              {/* Desktop view */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/50 text-gray-500 text-[10px] font-bold uppercase tracking-wider border-b border-gray-100">
                      <th className="py-2.5 px-4">Número / Tipo</th>
                      <th className="py-2.5 px-4">Cliente / Aparelho</th>
                      <th className="py-2.5 px-4">Emissão</th>
                      <th className="py-2.5 px-4">Condição</th>
                      <th className="py-2.5 px-4">Situação / Status</th>
                      <th className="py-2.5 px-4 text-right">Valor</th>
                      <th className="py-2.5 px-4 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                    {filteredReceipts.map((rec) => {
                      const client = clients.find(c => c.id === rec.clientId);
                      const isBudgetDoc = rec.type === 'budget';
                      const isUsedSale = rec.type === 'used_sale';
                      const associatedReceipt = isBudgetDoc
                        ? receipts.find(r => {
                            if (r.type !== 'receipt' || r.companyId !== rec.companyId) return false;
                            if (!r.fromBudgetNumber) return false;
                            if (r.fromBudgetNumber === rec.receiptNumber) return true;
                            const cleanR = (r.fromBudgetNumber || '').replace(/[^0-9]/g, '');
                            const cleanRec = (rec.receiptNumber || '').replace(/[^0-9]/g, '');
                            return cleanR === cleanRec && cleanR !== '';
                          })
                        : undefined;
                      return (
                        <tr key={rec.id} className="hover:bg-gray-50/30 transition-colors">
                          <td className="py-2.5 px-4">
                            <span className={`font-bold font-mono text-xs ${isBudgetDoc ? 'text-amber-600' : isUsedSale ? 'text-emerald-600' : 'text-blue-600'}`}>
                              {rec.receiptNumber}
                            </span>
                            <div>
                              <span className={`inline-block text-[8px] font-extrabold px-1.5 py-0.2 rounded mt-0.5 uppercase tracking-wider ${
                                isBudgetDoc 
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' 
                                  : isUsedSale 
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                  : 'bg-blue-50 text-blue-700 border border-blue-100'
                              }`}>
                                {isBudgetDoc ? 'Ordem de Serviço' : isUsedSale ? 'Venda Usado' : 'Recibo'}
                              </span>
                            </div>
                            {associatedReceipt && (
                              <div className="mt-1">
                                <span className="inline-block text-[8px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase tracking-wider" title={`Recibo gerado para esta OS: ${associatedReceipt.receiptNumber}`}>
                                  🧾 Faturado ({associatedReceipt.receiptNumber})
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-gray-800">{client ? client.name : (rec.clientName || 'Desconhecido')}</div>
                            {(client?.address || rec.clientAddress) && (
                              <div className="flex items-center space-x-1.5 mt-0.5 text-[10px] text-gray-500 max-w-[280px]">
                                <div 
                                  onClick={() => handleOpenNavigation(client ? client.name : (rec.clientName || 'Consumidor'), client ? client.address : (rec.clientAddress || ''))}
                                  className="flex items-center space-x-1 min-w-0 flex-1 cursor-pointer hover:text-blue-600 transition-colors"
                                  title="Clique para abrir o Painel de Navegação Inteligente"
                                >
                                  <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                                  <span className="truncate" title={client ? client.address : rec.clientAddress}>{client ? client.address : rec.clientAddress}</span>
                                </div>
                                
                                <button
                                  onClick={() => handleOpenNavigation(client ? client.name : (rec.clientName || 'Consumidor'), client ? client.address : (rec.clientAddress || ''))}
                                  className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 p-0.5 rounded shrink-0 flex items-center transition-all cursor-pointer border border-blue-100"
                                  title="Abrir Painel de Navegação Inteligente (Google Maps, Waze)"
                                >
                                  <Navigation className="w-2.5 h-2.5 rotate-45 text-blue-500" />
                                </button>
                              </div>
                            )}
                            {isBudgetDoc && rec.equipment ? (
                              <div className="space-y-1 mt-0.5">
                                <div className="text-[10px] text-indigo-700 font-bold">
                                  <span className="bg-indigo-50/75 border border-indigo-100 px-1.5 py-0.5 rounded">
                                    🔧 {rec.equipment}
                                  </span>
                                </div>
                                {rec.deliveryDate && (
                                  <div className="text-[9px] text-amber-700 font-medium flex items-center gap-1">
                                    <span className="bg-amber-50/70 border border-amber-100 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                                      📅 Realização/Entrega: {formatDateBR(rec.deliveryDate)}{rec.deliveryTime ? ` às ${rec.deliveryTime}` : ''}
                                      {rec.deliveryNotificationEnabled && (
                                        <span className="text-[8px] bg-amber-50 text-amber-700 px-1 rounded border border-amber-100 font-semibold" title="Lembrete Ativo para o Técnico">Lembrete Técnico</span>
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : isUsedSale && rec.equipment ? (
                              <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                                <span className="bg-emerald-50/75 border border-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-1 w-fit">
                                  📦 {rec.equipment} {rec.serialNumber && <span className="text-gray-400 font-mono text-[9px]">(S/N: {rec.serialNumber})</span>}
                                </span>
                              </div>
                            ) : (
                              <>
                                <div className="text-[10px] text-gray-400 font-mono truncate max-w-[170px]" title={rec.description}>
                                  {rec.description}
                                </div>
                                {!isBudgetDoc && rec.fromBudgetNumber && (
                                  <div className="text-[10px] text-indigo-700 font-bold mt-1">
                                    <span className="bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded" title="Gerado a partir da OS">
                                      📋 OS: {rec.fromBudgetNumber}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                            {rec.observations && (
                              <div className="text-[9px] text-gray-400 italic truncate max-w-[170px]" title={`Obs: ${rec.observations}`}>
                                Obs: {rec.observations}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[10px] text-gray-500">
                            <div>{formatDateBR(rec.date)}</div>
                            {rec.dueDate && (
                              <div className="text-[9px] text-amber-600 font-bold mt-0.5" title={isBudgetDoc ? "Validade / Previsão" : "Data de Vencimento"}>
                                Praz: {formatDateBR(rec.dueDate)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-[10px] font-medium text-gray-600">
                            <div className="font-semibold">{getPaymentMethodName(rec.paymentMethod)}</div>
                            {rec.paymentMethod === 'fiado' && (
                              <div className="mt-1 space-y-1">
                                {(() => {
                                  const partials = rec.partialPayments || [];
                                  const totalPaid = partials.reduce((sum, p) => sum + p.amount, 0);
                                  const remaining = rec.amount - totalPaid;
                                  const pct = Math.min(100, Math.round((totalPaid / rec.amount) * 100)) || 0;
                                  return (
                                    <>
                                      <div className="flex flex-col gap-0.5 text-[9px] leading-tight">
                                        <span className="text-emerald-700 font-bold">Pago: {formatCurrency(totalPaid)}</span>
                                        {remaining > 0 ? (
                                          <span className="text-rose-600 font-bold">Pendente: {formatCurrency(remaining)}</span>
                                        ) : (
                                          <span className="text-emerald-600 font-extrabold flex items-center gap-0.5">Quitado! 🎉</span>
                                        )}
                                      </div>
                                      {/* Progress Bar */}
                                      <div className="w-24 bg-gray-100 dark:bg-zinc-700 h-1.5 rounded-full overflow-hidden border border-gray-200/40">
                                        <div 
                                          className={`h-full transition-all duration-300 ${remaining <= 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                                          style={{ width: `${pct}%` }} 
                                        />
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedReceiptForPartials(rec);
                                          setNewPartialAmount('');
                                          setNewPartialNotes('');
                                        }}
                                        className="text-[9px] bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 font-bold px-1.5 py-0.5 rounded cursor-pointer transition-colors block w-fit"
                                      >
                                        Pagar aos Poucos ➔
                                      </button>
                                    </>
                                  );
                                })()}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            {isBudgetDoc ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextStatusMap: Record<string, 'pending_approval' | 'approved' | 'rejected' | 'concluded'> = {
                                    'pending_approval': 'approved',
                                    'approved': 'rejected',
                                    'rejected': 'concluded',
                                    'concluded': 'pending_approval'
                                  };
                                  const currentBStatus = rec.budgetStatus || 'pending_approval';
                                  const nextBStatus = nextStatusMap[currentBStatus];
                                  onUpdateReceipt({
                                    ...rec,
                                    budgetStatus: nextBStatus
                                  });
                                  onShowNotification(`Situação da ordem de serviço (OS) alterada para: ${
                                    nextBStatus === 'approved' ? 'Aprovado' : nextBStatus === 'rejected' ? 'Reprovado' : nextBStatus === 'concluded' ? 'Concluído' : 'Aguardando'
                                  }`, 'success');
                                }}
                                title="Clique para alternar a situação da ordem de serviço (OS)"
                                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer select-none transition-colors ${
                                  (rec.budgetStatus || 'pending_approval') === 'approved'
                                    ? 'bg-green-50 text-green-700 hover:bg-green-100 border border-green-100'
                                    : (rec.budgetStatus || 'pending_approval') === 'rejected'
                                    ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-100'
                                    : (rec.budgetStatus || 'pending_approval') === 'concluded'
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-100'
                                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-100'
                                }`}
                              >
                                <span className={`w-1 h-1 rounded-full ${
                                  (rec.budgetStatus || 'pending_approval') === 'approved' ? 'bg-green-500' : (rec.budgetStatus || 'pending_approval') === 'rejected' ? 'bg-rose-500' : (rec.budgetStatus || 'pending_approval') === 'concluded' ? 'bg-emerald-500' : 'bg-amber-500'
                                }`} />
                                <span>{
                                  (rec.budgetStatus || 'pending_approval') === 'approved'
                                    ? 'Aprovado'
                                    : (rec.budgetStatus || 'pending_approval') === 'rejected'
                                    ? 'Reprovado'
                                    : (rec.budgetStatus || 'pending_approval') === 'concluded'
                                    ? 'Concluído'
                                    : 'Aguardando'
                                }</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onUpdateReceiptStatus(rec.id, rec.status === 'paid' ? 'pending' : 'paid')}
                                title="Clique para alternar o status do pagamento"
                                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer select-none transition-colors ${
                                  rec.status === 'paid' 
                                    ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-100' 
                                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-100'
                                }`}
                              >
                                <span className={`w-1 h-1 rounded-full ${rec.status === 'paid' ? 'bg-blue-500' : 'bg-amber-500'}`} />
                                <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold font-mono text-gray-800 text-xs">
                            {formatCurrency(rec.amount)}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center justify-end space-x-1 relative action-menu-container">
                              {/* Primary Quick Actions */}
                              <button
                                type="button"
                                onClick={() => handleSendWhatsApp(rec)}
                                disabled={sendingId === rec.id}
                                className="p-1.5 hover:bg-emerald-50 text-gray-500 hover:text-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                title="Enviar para WhatsApp"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                              
                              <button
                                type="button"
                                onClick={() => handleDownloadPDF(rec)}
                                className="p-1.5 hover:bg-blue-50 text-gray-500 hover:text-blue-600 rounded-lg transition-colors cursor-pointer"
                                title={isBudgetDoc ? "Baixar OS em PDF" : "Baixar Recibo em PDF"}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onSetEditingReceipt(rec)}
                                className="p-1.5 hover:bg-indigo-50 text-gray-500 hover:text-indigo-600 rounded-lg transition-colors cursor-pointer"
                                title={isBudgetDoc ? "Editar OS" : "Editar Recibo"}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              {/* More Secondary Actions Trigger */}
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenActionMenuId(openActionMenuId === rec.id ? null : rec.id);
                                  }}
                                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    openActionMenuId === rec.id 
                                      ? 'bg-gray-100 text-gray-800' 
                                      : 'hover:bg-gray-100 text-gray-400 hover:text-gray-700'
                                  }`}
                                  title="Mais Ações"
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>

                                {/* Dropdown Menu for Secondary Actions */}
                                {openActionMenuId === rec.id && (
                                  <div 
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-40 py-1 text-left animate-in fade-in zoom-in-95 duration-100"
                                  >
                                    {isBudgetDoc && onConvertBudgetToReceipt && rec.budgetStatus !== 'rejected' && !associatedReceipt && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          onConvertBudgetToReceipt(rec);
                                        }}
                                        className="w-full px-3 py-2 text-xs text-left text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-medium cursor-pointer"
                                      >
                                        <ReceiptIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                        <span>Faturar / Gerar Recibo</span>
                                      </button>
                                    )}

                                    {isBudgetDoc && rec.budgetStatus !== 'concluded' && (
                                      <>
                                        {rec.inQueue ? (
                                          <>
                                            {budgetSubTab === 'queue' && (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleMoveQueueItem(rec, 'up');
                                                  }}
                                                  className="w-full px-3 py-1.5 text-xs text-left text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 cursor-pointer"
                                                >
                                                  <ChevronUp className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                                  <span>Subir na Fila</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleMoveQueueItem(rec, 'down');
                                                  }}
                                                  className="w-full px-3 py-1.5 text-xs text-left text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 cursor-pointer"
                                                >
                                                  <ChevronDown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                                  <span>Descer na Fila</span>
                                                </button>
                                              </>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenActionMenuId(null);
                                                handleRemoveFromQueue(rec);
                                              }}
                                              className="w-full px-3 py-2 text-xs text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                            >
                                              <Undo2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                              <span>Tirar da Fila</span>
                                            </button>
                                          </>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenActionMenuId(null);
                                              handleAddToQueue(rec);
                                            }}
                                            className="w-full px-3 py-2 text-xs text-left text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                            <span>Adicionar à Fila</span>
                                          </button>
                                        )}

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenActionMenuId(null);
                                            handleConcludeBudget(rec);
                                          }}
                                          className="w-full px-3 py-2 text-xs text-left text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-medium cursor-pointer"
                                        >
                                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                          <span>Concluir OS</span>
                                        </button>
                                      </>
                                    )}

                                    {isBudgetDoc && rec.budgetStatus === 'concluded' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          handleReturnToActiveBudget(rec);
                                        }}
                                        className="w-full px-3 py-2 text-xs text-left text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Undo2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <span>Reabrir / Retornar OS</span>
                                      </button>
                                    )}

                                    {isBudgetDoc && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionMenuId(null);
                                          localStorage.setItem('multirecibo_pending_label_os', rec.receiptNumber);
                                          onNavigate('label_generator');
                                        }}
                                        className="w-full px-3 py-2 text-xs text-left text-gray-700 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        <Tag className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                                        <span>Gerar Etiqueta</span>
                                      </button>
                                    )}

                                    <div className="border-t border-gray-100 my-1" />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        handleDelete(rec.id);
                                      }}
                                      className="w-full px-3 py-2 text-xs text-left text-red-600 hover:bg-red-50 flex items-center gap-2 font-medium cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-red-500 shrink-0" />
                                      <span>{isBudgetDoc ? "Remover OS" : "Remover Recibo"}</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card stack layout */}
              <div className="md:hidden divide-y divide-gray-100">
                {filteredReceipts.map((rec) => {
                  const client = clients.find(c => c.id === rec.clientId);
                  const isBudgetDoc = rec.type === 'budget';
                  const isUsedSale = rec.type === 'used_sale';
                  const associatedReceipt = isBudgetDoc 
                    ? receipts.find(r => {
                        if (r.type !== 'receipt' || r.companyId !== rec.companyId) return false;
                        if (!r.fromBudgetNumber) return false;
                        if (r.fromBudgetNumber === rec.receiptNumber) return true;
                        const cleanR = (r.fromBudgetNumber || '').replace(/[^0-9]/g, '');
                        const cleanRec = (rec.receiptNumber || '').replace(/[^0-9]/g, '');
                        return cleanR === cleanRec && cleanR !== '';
                      })
                    : undefined;
                  return (
                    <div key={rec.id} className="p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className={`font-bold font-mono text-xs ${isBudgetDoc ? 'text-amber-600' : isUsedSale ? 'text-emerald-600' : 'text-blue-600'}`}>
                            {rec.receiptNumber}
                          </span>
                          <span className={`inline-block text-[8px] font-extrabold px-1.5 py-0.2 rounded uppercase tracking-wider ${
                            isBudgetDoc 
                              ? 'bg-amber-50 text-amber-700' 
                              : isUsedSale
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}>
                            {isBudgetDoc ? 'Ordem de Serviço (OS)' : isUsedSale ? 'Venda Usado' : 'Recibo'}
                          </span>
                          {associatedReceipt && (
                            <span className="inline-block text-[8px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase tracking-wider">
                              🧾 Faturado ({associatedReceipt.receiptNumber})
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-gray-400 text-[10px] font-mono">
                            {formatDateBR(rec.date)}
                          </div>
                          {rec.dueDate && (
                            <div className="text-amber-600 text-[9px] font-bold font-mono">
                              Venc/Praz: {formatDateBR(rec.dueDate)}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-gray-800">
                          {client ? client.name : (rec.clientName || 'Cliente desconhecido')}
                        </div>
                        {(client?.address || rec.clientAddress) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] text-gray-500">
                            <div 
                              onClick={() => handleOpenNavigation(client ? client.name : (rec.clientName || 'Consumidor'), client ? client.address : (rec.clientAddress || ''))}
                              className="flex items-center space-x-1 min-w-0 flex-1 cursor-pointer hover:text-blue-600 transition-colors"
                              title="Clique para abrir o Painel de Navegação Inteligente"
                            >
                              <MapPin className="w-3 text-red-500 shrink-0" />
                              <span className="truncate" title={client ? client.address : rec.clientAddress}>{client ? client.address : rec.clientAddress}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleOpenNavigation(client ? client.name : (rec.clientName || 'Consumidor'), client ? client.address : (rec.clientAddress || ''))}
                                className="bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-100 font-bold px-2 py-0.5 rounded-md text-[9px] transition-all flex items-center space-x-0.5 cursor-pointer shadow-sm"
                                title="Abrir Painel de Navegação Inteligente (Google Maps, Waze)"
                              >
                                <Navigation className="w-2.5 h-2.5 rotate-45 text-blue-500" />
                                <span>Navegar</span>
                              </button>
                            </div>
                          </div>
                        )}
                        {isBudgetDoc && rec.equipment ? (
                          <div className="space-y-1 pt-0.5">
                            <div className="text-[10px] text-indigo-700 font-bold">
                              <span className="bg-indigo-50/75 border border-indigo-100 px-1.5 py-0.5 rounded">
                                🔧 {rec.equipment}
                              </span>
                            </div>
                            {rec.deliveryDate && (
                              <div className="text-[9px] text-amber-700 font-medium">
                                <span className="bg-amber-50/70 border border-amber-100 px-1.5 py-0.5 rounded-md flex items-center gap-1 w-fit">
                                  📅 Realização/Entrega: {formatDateBR(rec.deliveryDate)}{rec.deliveryTime ? ` às ${rec.deliveryTime}` : ''}
                                  {rec.deliveryNotificationEnabled && (
                                    <span className="text-[8px] bg-amber-50 text-amber-700 px-1 rounded border border-amber-100 font-semibold" title="Lembrete Ativo para o Técnico">Lembrete Técnico</span>
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        ) : isUsedSale && rec.equipment ? (
                          <div className="text-[10px] text-emerald-700 font-bold pt-0.5">
                            <span className="bg-emerald-50/75 border border-emerald-100 px-1.5 py-0.5 rounded flex items-center gap-1 w-fit">
                              📦 {rec.equipment} {rec.serialNumber && <span className="text-gray-400 font-mono text-[9px]">(S/N: {rec.serialNumber})</span>}
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="text-[11px] text-gray-500 leading-relaxed line-clamp-2">
                              {rec.description}
                            </div>
                            {!isBudgetDoc && rec.fromBudgetNumber && (
                              <div className="text-[10px] text-indigo-700 font-bold pt-1.5">
                                <span className="bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                                  📋 OS: {rec.fromBudgetNumber}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        {rec.observations && (
                          <div className="text-[10px] text-gray-400 italic">
                            Obs: {rec.observations}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="text-xs font-bold font-mono text-gray-800">
                          {formatCurrency(rec.amount)}
                        </div>
                        
                        {isBudgetDoc ? (
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatusMap: Record<string, 'pending_approval' | 'approved' | 'rejected' | 'concluded'> = {
                                'pending_approval': 'approved',
                                'approved': 'rejected',
                                'rejected': 'concluded',
                                'concluded': 'pending_approval'
                              };
                              const currentBStatus = rec.budgetStatus || 'pending_approval';
                              const nextBStatus = nextStatusMap[currentBStatus];
                              onUpdateReceipt({
                                ...rec,
                                budgetStatus: nextBStatus
                              });
                              onShowNotification(`Situação alterada para: ${
                                nextBStatus === 'approved' ? 'Aprovado' : nextBStatus === 'rejected' ? 'Reprovado' : nextBStatus === 'concluded' ? 'Concluído' : 'Aguardando'
                              }`, 'success');
                            }}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                              (rec.budgetStatus || 'pending_approval') === 'approved'
                                ? 'bg-green-50 text-green-700'
                                : (rec.budgetStatus || 'pending_approval') === 'rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : (rec.budgetStatus || 'pending_approval') === 'concluded'
                                ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-100'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <span className={`w-1 h-1 rounded-full ${
                              (rec.budgetStatus || 'pending_approval') === 'approved' ? 'bg-green-500' : (rec.budgetStatus || 'pending_approval') === 'rejected' ? 'bg-rose-500' : (rec.budgetStatus || 'pending_approval') === 'concluded' ? 'bg-emerald-500' : 'bg-amber-500'
                            }`} />
                            <span>{
                              (rec.budgetStatus || 'pending_approval') === 'approved'
                                ? 'Aprovado'
                                : (rec.budgetStatus || 'pending_approval') === 'rejected'
                                ? 'Reprovado'
                                : (rec.budgetStatus || 'pending_approval') === 'concluded'
                                ? 'Concluído'
                                : 'Aguardando'
                            }</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUpdateReceiptStatus(rec.id, rec.status === 'paid' ? 'pending' : 'paid')}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                              rec.status === 'paid' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            <span className={`w-1 h-1 rounded-full ${rec.status === 'paid' ? 'bg-blue-500' : 'bg-amber-500'}`} />
                            <span>{rec.status === 'paid' ? 'Pago' : 'Pendente'}</span>
                          </button>
                        )}
                      </div>

                      {/* Mobile Queue and Preference Panel */}
                      {isBudgetDoc && rec.budgetStatus !== 'concluded' && (
                        <div className="bg-slate-50 border border-slate-150 p-2.5 rounded-xl space-y-2 text-xs">
                          {rec.inQueue ? (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center justify-between text-[11px] font-bold text-indigo-850">
                                <span className="flex items-center gap-1">📌 Fila de Visita do Dia (Posição #{rec.queueOrder})</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromQueue(rec)}
                                  className="text-red-500 hover:text-red-700 font-extrabold text-[10px] cursor-pointer flex items-center gap-0.5 border border-red-100 bg-red-50/20 px-1.5 py-0.5 rounded-md"
                                >
                                  <Undo2 className="w-2.5 h-2.5 text-red-500 shrink-0" />
                                  <span>Tirar da Fila</span>
                                </button>
                              </div>
                              <div className="flex items-center gap-1.5 justify-between">
                                {budgetSubTab === 'queue' && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveQueueItem(rec, 'up')}
                                      className="p-1.5 bg-white border border-gray-200 text-gray-700 rounded-md active:bg-gray-100 cursor-pointer"
                                      title="Subir na fila"
                                    >
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveQueueItem(rec, 'down')}
                                      className="p-1.5 bg-white border border-gray-200 text-gray-700 rounded-md active:bg-gray-100 cursor-pointer"
                                      title="Descer na fila"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleConcludeBudget(rec)}
                                  className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg shadow-sm text-center flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[2.5px]" />
                                  <span>Concluir Visita / OS</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleAddToQueue(rec)}
                                className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all text-xs"
                              >
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>+ Fila</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConcludeBudget(rec)}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all text-xs shadow-sm"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.5px]" />
                                <span>Concluir</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Organized Mobile Actions Footer */}
                      <div className="pt-2.5 mt-2 border-t border-gray-100 dark:border-zinc-800 space-y-2">
                        {/* 1. Contextual/Management Buttons (Full or split width) */}
                        {isBudgetDoc && ((onConvertBudgetToReceipt && (rec.budgetStatus as string) !== 'rejected' && !associatedReceipt) || rec.budgetStatus === 'concluded') && (
                          <div className="flex gap-2 w-full">
                            {onConvertBudgetToReceipt && (rec.budgetStatus as string) !== 'rejected' && !associatedReceipt && (
                              <button
                                type="button"
                                onClick={() => onConvertBudgetToReceipt(rec)}
                                className="flex-1 flex items-center justify-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold uppercase py-2 px-3 rounded-lg shadow-xs cursor-pointer active:scale-[0.98] transition-transform"
                              >
                                <ReceiptIcon className="w-3.5 h-3.5 shrink-0" />
                                <span>Gerar Recibo</span>
                              </button>
                            )}
                            {rec.budgetStatus === 'concluded' && (
                              <button
                                type="button"
                                onClick={() => handleReturnToActiveBudget(rec)}
                                className="flex-1 flex items-center justify-center space-x-1.5 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black uppercase py-2 rounded-lg shadow-sm cursor-pointer active:scale-[0.98] transition-transform"
                              >
                                <Undo2 className="w-3.5 h-3.5" />
                                <span>Retornar p/ OS Ativa</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* 2. Utility / Document and Share Row */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadPDF(rec)}
                            className="flex items-center justify-center space-x-1.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 text-[10px] font-bold py-1.5 rounded-lg active:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-slate-500" />
                            <span>Baixar PDF</span>
                          </button>
                          
                          <button
                            type="button"
                            onClick={() => handleSendWhatsApp(rec)}
                            className="flex items-center justify-center space-x-1.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/50 text-blue-600 dark:text-blue-400 text-[10px] font-bold py-1.5 rounded-lg active:bg-blue-100 transition-colors cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-blue-500" />
                            <span>Enviar WhatsApp</span>
                          </button>
                        </div>

                        {/* 3. Secondary Tools & Editing Bar */}
                        <div className="flex items-center justify-between pt-1 border-t border-dashed border-gray-100 dark:border-zinc-800/60">
                          {isBudgetDoc ? (
                            <button
                              type="button"
                              onClick={() => {
                                localStorage.setItem('multirecibo_pending_label_os', rec.receiptNumber);
                                onNavigate('label_generator');
                              }}
                              className="flex items-center space-x-1 bg-teal-50 dark:bg-teal-950/20 border border-teal-150 dark:border-teal-900/40 text-teal-700 dark:text-teal-400 text-[10px] font-bold px-2.5 py-1 rounded-md active:bg-teal-100 cursor-pointer"
                            >
                              <Tag className="w-3.5 h-3.5 text-teal-600" />
                              <span>Gerar Etiqueta</span>
                            </button>
                          ) : (
                            <div className="text-[9px] text-gray-400 font-medium">Controles</div>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSetEditingReceipt(rec)}
                              className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 rounded-md hover:text-indigo-600 dark:hover:text-indigo-400 active:bg-indigo-50 cursor-pointer text-[10px] font-bold"
                              title="Editar"
                            >
                              <Edit2 className="w-3 h-3 text-slate-500" />
                              <span>Editar</span>
                            </button>
                            
                            <button
                              type="button"
                              onClick={() => handleDelete(rec.id)}
                              className="flex items-center space-x-1 px-2.5 py-1 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-600 dark:text-rose-400 rounded-md hover:text-rose-700 active:bg-rose-100 cursor-pointer text-[10px] font-bold"
                              title="Excluir"
                            >
                              <Trash2 className="w-3 h-3 text-rose-500" />
                              <span>Excluir</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Custom Delete Confirmation Modal */}
      {receiptToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-3 text-amber-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-xs font-bold text-gray-900">Confirmar Exclusão</h3>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Deseja realmente excluir este documento do sistema? Essa ação não pode ser desfeita.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReceiptToDelete(null)}
                className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteReceipt(receiptToDelete);
                  onShowNotification('Registro excluído com sucesso.', 'success');
                  setReceiptToDelete(null);
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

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

      {/* Navigation Modal */}
      <NavigationModal
        isOpen={navModalOpen}
        onClose={() => setNavModalOpen(false)}
        clientName={navModalClientName}
        address={navModalAddress}
      />

      {/* Partial Payments / Fiado Modal */}
      {selectedReceiptForPartials && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 dark:border-zinc-800 animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider">Histórico de Pagamento</h3>
                <p className="text-[11px] text-indigo-100 mt-0.5 font-semibold">
                  OS/Recibo: {selectedReceiptForPartials.receiptNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceiptForPartials(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg text-white/90 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Financial summary card */}
              {(() => {
                const partials = selectedReceiptForPartials.partialPayments || [];
                const totalPaid = partials.reduce((sum, p) => sum + p.amount, 0);
                const remaining = selectedReceiptForPartials.amount - totalPaid;
                const pct = Math.min(100, Math.round((totalPaid / selectedReceiptForPartials.amount) * 100)) || 0;
                
                return (
                  <div className="bg-slate-50 dark:bg-zinc-950 p-4 rounded-2xl border border-slate-100 dark:border-zinc-800/80 grid grid-cols-3 gap-2 text-center relative overflow-hidden">
                    <div>
                      <span className="block text-[8px] font-black text-gray-400 uppercase tracking-widest">Valor Total</span>
                      <span className="text-xs font-extrabold text-gray-700 dark:text-zinc-300">{formatCurrency(selectedReceiptForPartials.amount)}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-black text-emerald-500 uppercase tracking-widest">Total Pago</span>
                      <span className="text-xs font-black text-emerald-600">{formatCurrency(totalPaid)}</span>
                    </div>
                    <div>
                      <span className="block text-[8px] font-black text-rose-500 uppercase tracking-widest">A Receber</span>
                      <span className={`text-xs font-black ${remaining > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {remaining > 0 ? formatCurrency(remaining) : 'Quitado!'}
                      </span>
                    </div>
                    {/* Tiny Progress Bar */}
                    <div className="col-span-3 mt-1.5 bg-gray-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${remaining <= 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} 
                        style={{ width: `${pct}%` }} 
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Add New Payment Form */}
              <div className="bg-indigo-50/30 dark:bg-zinc-850/50 p-4 rounded-2xl border border-indigo-100/50 dark:border-zinc-800 space-y-3">
                <h4 className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-400 tracking-wider">
                  Registrar Pagamento Parcial
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Valor do Pagamento</label>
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
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Data</label>
                    <input
                      type="date"
                      required
                      value={newPartialDate}
                      onChange={(e) => setNewPartialDate(e.target.value)}
                      className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-zinc-100 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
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
                  <div className="space-y-1 col-span-2">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase">Observações (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: Pago pelo filho / Entrada"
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
                    const partials = selectedReceiptForPartials.partialPayments || [];
                    const totalAlreadyPaid = partials.length > 0
                      ? partials.reduce((sum, p) => sum + (p.amount || 0), 0)
                      : (selectedReceiptForPartials.status === 'paid' ? selectedReceiptForPartials.amount : (selectedReceiptForPartials.downPayment || 0));

                    const validation = validatePaymentAgainstBalance(val, selectedReceiptForPartials.amount, totalAlreadyPaid);
                    if (!validation.isValid) {
                      onShowNotification(validation.errorMessage || 'Valor inválido.', 'error');
                      return;
                    }

                    const newPayment = {
                      id: 'pp-' + Date.now(),
                      amount: val,
                      date: newPartialDate,
                      paymentMethod: newPartialMethod,
                      notes: newPartialNotes.trim()
                    };
                    const updatedPartials = [...partials, newPayment];
                    const totalPaid = updatedPartials.reduce((sum, p) => sum + p.amount, 0);
                    const isFullyPaid = (selectedReceiptForPartials.amount - totalPaid) <= 0.009;
                    const updatedReceipt: Receipt = {
                      ...selectedReceiptForPartials,
                      partialPayments: updatedPartials,
                      status: isFullyPaid ? 'paid' : 'pending'
                    };
                    
                    onUpdateReceipt(updatedReceipt);
                    setSelectedReceiptForPartials(updatedReceipt);
                    setNewPartialAmount('');
                    setNewPartialNotes('');
                    onShowNotification('Pagamento parcial registrado com sucesso!', 'success');
                  }}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-sm active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registrar Parcela</span>
                </button>
              </div>

              {/* Installed List */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-gray-400 tracking-wider">
                  Parcelas Recebidas
                </h4>
                {(!selectedReceiptForPartials.partialPayments || selectedReceiptForPartials.partialPayments.length === 0) ? (
                  <div className="text-center py-6 text-gray-400 text-[11px] border border-dashed border-gray-200 rounded-2xl">
                    Nenhum pagamento parcial registrado para este fiado ainda.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[25vh] overflow-y-auto pr-1">
                    {selectedReceiptForPartials.partialPayments.map((p, idx) => {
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
                                  <Lock className="w-2.5 h-2.5" /> Fechamento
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
                              const updatedPartials = (selectedReceiptForPartials.partialPayments || []).filter(item => item.id !== p.id);
                              const totalPaid = updatedPartials.reduce((sum, item) => sum + item.amount, 0);
                              const isFullyPaid = (selectedReceiptForPartials.amount - totalPaid) <= 0.009;
                              const updatedReceipt: Receipt = {
                                ...selectedReceiptForPartials,
                                partialPayments: updatedPartials,
                                status: isFullyPaid ? 'paid' : 'pending'
                              };
                              onUpdateReceipt(updatedReceipt);
                              setSelectedReceiptForPartials(updatedReceipt);
                              onShowNotification('Pagamento parcial removido!', 'success');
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

            {/* Footer */}
            <div className="p-4 bg-slate-50 dark:bg-zinc-950/50 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedReceiptForPartials(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Root Cause Engine Completion Modal (Fase 21) */}
      {concludingReceipt && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-zinc-950 rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-zinc-800 my-8 animate-in fade-in zoom-in duration-200 text-left">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-white/10 rounded-xl">
                    <ClipboardList className="w-6 h-6 text-emerald-100" />
                  </div>
                  <div>
                    <h3 className="text-base font-black uppercase tracking-wider flex items-center gap-2">
                      Conclusão da OS #{concludingReceipt.receiptNumber}
                    </h3>
                    <p className="text-xs text-emerald-100/90 font-medium mt-1">
                      Equipamento: <span className="font-bold">{concludingReceipt.equipment || 'Geral'}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleQuickConcludeDirect(concludingReceipt);
                    setConcludingReceipt(null);
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-3 py-1.5 rounded-xl font-black text-xs shadow-md transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                  title="Concluir imediatamente em 1 clique sem preencher nada"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Concluir em 1-Clique</span>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
              {/* Optional Form Notice */}
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-2xl flex items-start gap-2.5">
                <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <strong className="font-black uppercase tracking-wide block mb-0.5">Preenchimento 100% Opcional!</strong>
                  Se estiver sem tempo, escolha um modelo rápido abaixo ou clique em <strong>"Concluir em 1-Clique"</strong> para encerrar sem burocracia.
                </div>
              </div>

              {/* Quick Preset Templates */}
              <div className="p-3 bg-indigo-50/70 dark:bg-zinc-900 border border-indigo-100 dark:border-zinc-800 rounded-2xl space-y-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-950 dark:text-indigo-300 block">
                  ⚡ Preenchimento Rápido com 1-Clique (Templates Prontos):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('maintenance')}
                    className="px-2.5 py-1 bg-white dark:bg-zinc-800 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    ⚡ Manutenção Geral
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('part_change')}
                    className="px-2.5 py-1 bg-white dark:bg-zinc-800 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    ⚡ Troca de Peça
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('gas_charge')}
                    className="px-2.5 py-1 bg-white dark:bg-zinc-800 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    ⚡ Carga de Gás
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('cleaning')}
                    className="px-2.5 py-1 bg-white dark:bg-zinc-800 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    ⚡ Higienização
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('quick_fix')}
                    className="px-2.5 py-1 bg-white dark:bg-zinc-800 hover:bg-indigo-100 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-zinc-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                  >
                    ⚡ Pequeno Ajuste
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {/* Sintoma Informado */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    1. Sintoma Informado <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <select
                    value={rootSymptom}
                    onChange={(e) => setRootSymptom(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    <option value="">Selecione ou digite abaixo...</option>
                    {techDb?.symptoms?.map((s: any) => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                    <option value="Não gela">Não gela</option>
                    <option value="Não liga">Não liga</option>
                    <option value="Faz ruído alto">Faz ruído alto</option>
                    <option value="Vazamento de água">Vazamento de água</option>
                    <option value="Erro no painel">Erro no painel</option>
                  </select>
                  <input
                    type="text"
                    value={rootSymptom}
                    onChange={(e) => setRootSymptom(e.target.value)}
                    placeholder="Ou digite o sintoma detalhado..."
                    className="w-full mt-1.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>

                {/* Defeito Encontrado */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    2. Defeito Constatado <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <select
                    value={rootDefect}
                    onChange={(e) => setRootDefect(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    <option value="">Selecione ou digite abaixo...</option>
                    {techDb?.defects?.map((d: any) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                    <option value="Compressor travado mecanicamente">Compressor travado mecanicamente</option>
                    <option value="Placa de potência queimada (curto-circuito)">Placa de potência queimada (curto-circuito)</option>
                    <option value="Sensor de temperatura descalibrado">Sensor de temperatura descalibrado</option>
                    <option value="Filtro secador totalmente obstruído">Filtro secador totalmente obstruído</option>
                    <option value="Vazamento de gás na tubulação">Vazamento de gás na tubulação</option>
                  </select>
                  <input
                    type="text"
                    value={rootDefect}
                    onChange={(e) => setRootDefect(e.target.value)}
                    placeholder="Ou digite o defeito constatado..."
                    className="w-full mt-1.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Causa Raiz */}
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                  3. Causa Raiz <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={rootReason}
                  onChange={(e) => setRootReason(e.target.value)}
                  placeholder="Ex: Desgaste natural pelo tempo de uso ou sobrecarga elétrica."
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Componente Defeituoso */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    4. Componente Defeituoso <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <select
                    value={rootDefectiveComp}
                    onChange={(e) => setRootDefectiveComp(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    {techDb?.components?.map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    <option value="Geral / Peça">Geral / Peça</option>
                    <option value="Placa Eletrônica Principal">Placa Eletrônica Principal</option>
                    <option value="Motor Compressor 1/4 HP">Motor Compressor 1/4 HP</option>
                    <option value="Sensor de Degelo NTC 10k">Sensor de Degelo NTC 10k</option>
                    <option value="Microventilador da Evaporadora">Microventilador da Evaporadora</option>
                    <option value="Termofusível">Termofusível</option>
                  </select>
                </div>

                {/* Componente Substituído */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    5. Componente Substituído <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <select
                    value={rootReplacedComp}
                    onChange={(e) => setRootReplacedComp(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    {techDb?.components?.map((c: any) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                    <option value="Geral / Peça">Geral / Peça</option>
                    <option value="Placa Eletrônica Principal">Placa Eletrônica Principal</option>
                    <option value="Motor Compressor 1/4 HP">Motor Compressor 1/4 HP</option>
                    <option value="Sensor de Degelo NTC 10k">Sensor de Degelo NTC 10k</option>
                    <option value="Microventilador da Evaporadora">Microventilador da Evaporadora</option>
                    <option value="Termofusível">Termofusível</option>
                    <option value="Nenhum (Reparo sem troca)">Nenhum (Reparo sem troca)</option>
                  </select>
                </div>
              </div>

              {/* Procedimento Executado */}
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                  6. Procedimento Técnico Executado <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                </label>
                <textarea
                  rows={2}
                  value={rootProcedure}
                  onChange={(e) => setRootProcedure(e.target.value)}
                  placeholder="Resumo do serviço executado..."
                  className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Tempo do Reparo */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    7. Tempo de Reparo <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={rootRepairTime}
                    onChange={(e) => setRootRepairTime(e.target.value)}
                    placeholder="Ex: 1 hora"
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>

                {/* Resultado Obtido */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 tracking-wider mb-1.5">
                    8. Resultado Obtido <span className="text-slate-400 font-normal text-[10px] lowercase">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={rootResult}
                    onChange={(e) => setRootResult(e.target.value)}
                    placeholder="Ex: Testado e aprovado em pleno funcionamento"
                    className="w-full bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 dark:bg-zinc-950 border-t border-slate-100 dark:border-zinc-900 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setConcludingReceipt(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Cancelar
              </button>
              
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleQuickConcludeDirect(concludingReceipt);
                    setConcludingReceipt(null);
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                  title="Concluir a OS sem salvar formulário detalhado"
                >
                  <Zap className="w-4 h-4 fill-slate-950" />
                  <span>Concluir sem Formulário</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmConclusion}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Salvar & Concluir OS</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
