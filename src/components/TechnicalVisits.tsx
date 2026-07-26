import React, { useState, useMemo } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { TechnicalVisit, Client, Company, Employee, VisitTimePeriod, VisitStatus, Receipt, MessageAPIConfig } from '../types';
import { formatDateBR, formatCurrency, getFallbackAddress } from '../utils';
import { 
  Calendar, Clock, User, MapPin, Phone, Plus, Search, Edit2, Trash2, 
  Check, CheckCircle, XCircle, ClipboardList, FileText, ChevronDown, 
  Wrench, Shield, ArrowRight, DollarSign, Map, Navigation, Receipt as ReceiptIcon,
  AlertTriangle, MessageSquare, Zap
} from 'lucide-react';
import NavigationModal from './NavigationModal';

// Geofencing / Distance estimation helper based on Brazilian CEP or address comparison
function getEstimatedDistance(address1: string, address2: string): number {
  if (!address1 || !address2) return 0;
  
  // Try to find CEP/ZIP code in Brazilian format (99999-999 or 99999999)
  const cepRegex = /(\d{5})-?(\d{3})/;
  const match1 = address1.match(cepRegex);
  const match2 = address2.match(cepRegex);
  
  if (match1 && match2) {
    const cep1 = parseInt(match1[1] + match1[2]);
    const cep2 = parseInt(match2[1] + match2[2]);
    const diff = Math.abs(cep1 - cep2);
    if (diff === 0) return 1.2; // very close, same neighborhood
    if (diff < 100) return Math.min(2.5, 0.5 + diff * 0.1); // same sector
    if (diff < 1000) return Math.min(8.0, 2.0 + diff * 0.01); // adjacent neighborhoods
    if (diff < 10000) return Math.min(18.0, 5.0 + diff * 0.002); // across city
    if (diff < 50000) return Math.min(35.0, 10.0 + diff * 0.0005); // metropolitan area
    return Math.min(80.0, 20.0 + diff * 0.0001); // far away
  }
  
  // Fallback: stable hashing of string names
  let hash1 = 0;
  let hash2 = 0;
  const s1 = address1.toLowerCase();
  const s2 = address2.toLowerCase();
  for (let i = 0; i < s1.length; i++) hash1 = s1.charCodeAt(i) + ((hash1 << 5) - hash1);
  for (let i = 0; i < s2.length; i++) hash2 = s2.charCodeAt(i) + ((hash2 << 5) - hash2);
  
  const seed = Math.abs(hash1 ^ hash2);
  return parseFloat((1.5 + (seed % 42) + (seed % 10) / 10).toFixed(1));
}

interface TechnicalVisitsProps {
  visits: TechnicalVisit[];
  clients: Client[];
  companies: Company[];
  employees: Employee[];
  activeCompanyId: string;
  onAddVisit: (visit: Omit<TechnicalVisit, 'id' | 'createdAt'>) => Promise<void> | void;
  onUpdateVisit: (visit: TechnicalVisit) => Promise<void> | void;
  onDeleteVisit: (id: string) => Promise<void> | void;
  onAddClient: (client: Omit<Client, 'id' | 'createdAt'>) => Promise<Client>;
  onAddReceipt: (receipt: any) => Promise<void> | void;
  onNavigate: (view: string) => void;
  onSetEditingReceipt?: (receipt: any) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  userRole?: string;
  receipts: Receipt[];
  apiConfig: MessageAPIConfig;
  loggedEmployeeId?: string;
}

export default function TechnicalVisits({
  visits,
  clients,
  companies,
  employees,
  activeCompanyId,
  onAddVisit,
  onUpdateVisit,
  onDeleteVisit,
  onAddClient,
  onAddReceipt,
  onNavigate,
  onSetEditingReceipt,
  onShowNotification,
  userRole,
  receipts,
  apiConfig,
  loggedEmployeeId
}: TechnicalVisitsProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);

  const validateEmployee = async (): Promise<boolean> => {
    if (userRole !== 'employee') return true;

    // Se não houver funcionários cadastrados no sistema, não bloqueia a interface
    if (!employees || employees.length === 0) {
      return true;
    }

    if (!loggedEmployeeId) {
      onShowNotification('Identificação requerida: Por favor, selecione quem é você na barra lateral antes de prosseguir.', 'error');
      return false;
    }

    // Primeiro tenta buscar na lista local de funcionários (carregada via snapshot/state)
    // Isso garante funcionamento instantâneo, resiliente a oscilações de rede e em iframes.
    const localEmp = employees.find(e => e.id === loggedEmployeeId);
    if (localEmp) {
      if (localEmp.accessRole !== 'employee' && localEmp.accessRole !== 'admin') {
        onShowNotification('Erro de Acesso: Cadastro de funcionário sem privilégios de acesso.', 'error');
        return false;
      }
      return true;
    }

    // Fallback para buscar diretamente no Firestore se não encontrado localmente
    try {
      const empDocRef = doc(db, 'employees', loggedEmployeeId);
      const empDocSnap = await getDoc(empDocRef);
      
      if (!empDocSnap.exists()) {
        onShowNotification('Erro de Autenticação: Seu cadastro de funcionário não foi encontrado no banco de dados.', 'error');
        return false;
      }

      const empData = empDocSnap.data();
      if (empData.accessRole !== 'employee' && empData.accessRole !== 'admin') {
        onShowNotification('Erro de Acesso: Cadastro de funcionário sem privilégios de acesso.', 'error');
        return false;
      }
      return true;
    } catch (err) {
      console.error('Erro ao validar funcionário no Firestore:', err);
      onShowNotification('Erro de Conexão: Usando modo de segurança offline para prosseguir.', 'success');
      return true;
    }
  };

  // Dynamically analyze the project's data (Visits and Receipts/Budgets) to extract typical Equipment / Appliances
  const equipmentSuggestions = useMemo(() => {
    const freq: Record<string, number> = {};
    const defaultEquipment = [
      'Lavadora de Roupas',
      'Geladeira / Refrigerador',
      'Ar Condicionado Split',
      'Freezer Horizontal',
      'Freezer Vertical',
      'Forno Micro-ondas',
      'Secadora de Roupas',
      'Lava-Louças',
      'Forno Elétrico',
      'Cooktop / Fogão'
    ];

    // Seed defaults
    defaultEquipment.forEach(eq => {
      freq[eq] = 1;
    });

    // Extract from technical visits
    visits.forEach(v => {
      if (v.equipment) {
        const clean = v.equipment.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3; // Give priority to real data
        }
      }
    });

    // Extract from receipts / budgets
    receipts.forEach(r => {
      if (r.equipment) {
        const clean = r.equipment.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3;
        }
      }
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 10);
  }, [visits, receipts]);

  // Dynamically analyze the project's data to extract typical Defects
  const defectSuggestions = useMemo(() => {
    const freq: Record<string, number> = {};
    const defaultDefects = [
      'Não liga / Totalmente inoperante',
      'Não gela / Não refrigera',
      'Não está centrifugando',
      'Vazamento de água por baixo',
      'Barulho excessivo / Vibração forte',
      'Exibe código de erro no painel',
      'Não esquenta / Não aquece',
      'Enche de água e transborda',
      'Desliga o disjuntor ao ligar',
      'Fica congelando os alimentos na geladeira'
    ];

    // Seed defaults
    defaultDefects.forEach(df => {
      freq[df] = 1;
    });

    // Extract from technical visits
    visits.forEach(v => {
      if (v.defect) {
        const clean = v.defect.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3;
        }
      }
    });

    // Extract from receipts / budgets
    receipts.forEach(r => {
      if (r.defect) {
        const clean = r.defect.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3;
        }
      }
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 10);
  }, [visits, receipts]);

  // Dynamically analyze the project's data to extract typical Diagnosis / Solutions Rendered
  const diagnosisSuggestions = useMemo(() => {
    const freq: Record<string, number> = {};
    const defaultDiagnosis = [
      'Troca do capacitor de partida e limpeza técnica',
      'Carga de gás refrigerante e solda de micro-vazamento',
      'Troca da placa eletrônica principal',
      'Troca da bomba de drenagem e atuador de freio',
      'Troca do kit de suspensão / tirantes',
      'Higienização completa e desobstrução de dreno',
      'Troca do termostato / sensor de temperatura',
      'Substituição do motor ventilador',
      'Reparo na fiação elétrica interna',
      'Troca da borracha / gaxeta da porta'
    ];

    // Seed defaults
    defaultDiagnosis.forEach(diag => {
      freq[diag] = 1;
    });

    // Extract from technical visits
    visits.forEach(v => {
      if (v.diagnosis) {
        const clean = v.diagnosis.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3;
        }
      }
    });

    // Extract from receipts / budgets
    receipts.forEach(r => {
      if (r.diagnosis) {
        const clean = r.diagnosis.trim();
        if (clean.length > 2) {
          freq[clean] = (freq[clean] || 0) + 3;
        }
      }
      if (r.budgetItems) {
        r.budgetItems.forEach(item => {
          if (item.description) {
            const clean = item.description.trim();
            if (clean.length > 3 && !clean.toLowerCase().includes('peça') && !clean.toLowerCase().includes('spare')) {
              freq[clean] = (freq[clean] || 0) + 2;
            }
          }
        });
      }
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 10);
  }, [visits, receipts]);

  // Dynamically analyze typical visit fee values
  const feeSuggestions = useMemo(() => {
    const freq: Record<string, number> = {};
    const defaultFees = ['50', '80', '100', '120', '150'];

    defaultFees.forEach(fee => {
      freq[fee] = 1;
    });

    visits.forEach(v => {
      if (v.fee !== undefined && v.fee > 0) {
        const feeStr = String(v.fee);
        freq[feeStr] = (freq[feeStr] || 0) + 3;
      }
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([fee]) => fee)
      .slice(0, 5);
  }, [visits]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [visitToDelete, setVisitToDelete] = useState<string | null>(null);

  // Form Fields State
  const [editingVisit, setEditingVisit] = useState<TechnicalVisit | null>(null);
  const [clientMode, setClientMode] = useState<'existing' | 'new_save' | 'quick'>('existing');
  const isNewClient = clientMode === 'new_save';
  const [clientId, setClientId] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [timePeriod, setTimePeriod] = useState<VisitTimePeriod>('morning');
  const [scheduledTime, setScheduledTime] = useState('');
  const [equipment, setEquipment] = useState('');
  const [defect, setDefect] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [fee, setFee] = useState('');
  const [observations, setObservations] = useState('');
  const [status, setStatus] = useState<VisitStatus>('pending');

  // Warranty Return State
  const [isWarrantyReturn, setIsWarrantyReturn] = useState(false);
  const [originalReceiptId, setOriginalReceiptId] = useState('');
  const [originalReceiptNumber, setOriginalReceiptNumber] = useState('');

  // Intelligent Navigation Modal State
  const [navModalOpen, setNavModalOpen] = useState(false);
  const [navModalClientName, setNavModalClientName] = useState('');
  const [navModalAddress, setNavModalAddress] = useState('');

  // Finish Visit Dialog State
  const [finishingVisit, setFinishingVisit] = useState<TechnicalVisit | null>(null);
  const [finishDiagnosis, setFinishDiagnosis] = useState('');
  const [finishFee, setFinishFee] = useState('');

  const handleOpenNavigation = (clientName: string, address: string) => {
    setNavModalClientName(clientName);
    setNavModalAddress(address);
    setNavModalOpen(true);
  };

  const handleNotifyTechnician = (visit: TechnicalVisit) => {
    const technician = employees.find(e => e.id === visit.employeeId);
    const techPhone = technician?.phone || '';
    const client = clients.find(c => c.id === visit.clientId);
    const clientName = client ? client.name : (visit.clientName || 'Cliente');
    const clientPhone = client ? client.phone : (visit.clientPhone || 'Não informado');
    const clientAddress = client ? client.address : (visit.clientAddress || 'Não informado');
    
    const timePeriodText = 
      visit.timePeriod === 'morning' ? 'Manhã' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'afternoon' ? 'Tarde' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'full_day' ? 'Dia Todo' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'scheduled_time' ? (visit.scheduledTime || 'Hora agendada') : 'Não definido';

    const message = `*🚨 AVISO DE VISITA TÉCNICA - ELETROREFRIGERAÇÃO*\n\n` +
      `*Técnico:* ${technician?.name || 'Não designado'}\n` +
      `*Cliente:* ${clientName}\n` +
      `*Telefone:* ${clientPhone}\n` +
      `*Endereço:* ${clientAddress}\n` +
      `*Data:* ${formatDateBR(visit.date)}\n` +
      `*Período/Hora:* ${timePeriodText}\n` +
      `*Equipamento:* ${visit.equipment || 'Não informado'}\n` +
      `*Sintoma:* ${visit.defect || 'Não descrito'}\n` +
      (visit.observations ? `*Observações:* ${visit.observations}\n` : '') +
      `\n*Traçar Rota (GPS):*\n` +
      `Google Maps: https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(clientAddress)}\n` +
      `Waze: https://waze.com/ul?q=${encodeURIComponent(clientAddress)}&navigate=yes`;

    const cleanPhone = techPhone ? techPhone.replace(/\D/g, '') : '';
    let finalPhone = cleanPhone;
    if (cleanPhone && !cleanPhone.startsWith('55') && (cleanPhone.length === 10 || cleanPhone.length === 11)) {
      finalPhone = '55' + cleanPhone;
    }

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${finalPhone}?text=${encoded}`, '_blank');
    onShowNotification(`Aviso enviado para o WhatsApp do Técnico!`, 'success');
  };

  const handleNotifyClientConfirmation = (visit: TechnicalVisit) => {
    const client = clients.find(c => c.id === visit.clientId);
    const clientName = client ? client.name : (visit.clientName || 'Cliente');
    const clientPhone = client ? client.phone : (visit.clientPhone || '');
    const clientAddress = client ? client.address : (visit.clientAddress || 'Não informado');
    
    const technician = employees.find(e => e.id === visit.employeeId);
    const technicianName = technician ? technician.name : 'A definir';

    const timePeriodText = 
      visit.timePeriod === 'morning' ? 'Manhã' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'afternoon' ? 'Tarde' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'full_day' ? 'Dia Todo' + (visit.scheduledTime ? ` (${visit.scheduledTime})` : '') :
      visit.timePeriod === 'scheduled_time' ? (visit.scheduledTime || 'Hora agendada') : 'Não definido';

    const message = `*🚨 CONFIRMAÇÃO DE AGENDAMENTO - ELETROREFRIGERAÇÃO*\n\n` +
      `Olá, *${clientName}*! Tudo bem?\n` +
      `Passando para confirmar o agendamento do seu atendimento técnico conosco:\n\n` +
      `*📅 Data:* ${formatDateBR(visit.date)}\n` +
      `*⏰ Período/Horário:* ${timePeriodText}\n` +
      `*🛠️ Equipamento:* ${visit.equipment || 'Não informado'}\n` +
      `*🔍 Diagnóstico/Sintoma:* ${visit.defect || 'Não descrito'}\n` +
      `*👤 Técnico Responsável:* ${technicianName}\n` +
      `*📍 Endereço:* ${clientAddress}\n\n` +
      `Está tudo confirmado para este horário? Se precisar reagendar ou se tiver alguma dúvida, por favor nos avise por aqui!\n\n` +
      `Muito obrigado pela preferência! 👍`;

    const cleanPhone = clientPhone ? clientPhone.replace(/\D/g, '') : '';
    let finalPhone = cleanPhone;
    if (cleanPhone && !cleanPhone.startsWith('55') && (cleanPhone.length === 10 || cleanPhone.length === 11)) {
      finalPhone = '55' + cleanPhone;
    }

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${finalPhone}?text=${encoded}`, '_blank');
    onShowNotification(`Mensagem de confirmação enviada para o WhatsApp do Cliente!`, 'success');
  };

  // Filter visits for current active company
  const companyVisits = visits.filter(v => v.companyId === activeCompanyId);

  // Apply search & status filters
  const filteredVisits = companyVisits.filter(v => {
    const client = clients.find(c => c.id === v.clientId);
    const clientName = client ? client.name : (v.clientName || '');
    const technician = employees.find(e => e.id === v.employeeId);
    const techName = technician ? technician.name : (v.employeeName || '');
    const searchString = `${clientName} ${v.equipment} ${v.defect} ${techName}`.toLowerCase();
    
    const matchesSearch = searchString.includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || v.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const estimatedDistance = useMemo(() => {
    let clientAddress = '';
    if (clientMode !== 'existing') {
      clientAddress = newClientAddress;
    } else {
      const existingClient = clients.find(c => c.id === clientId);
      clientAddress = existingClient?.address || '';
    }
    const origin = apiConfig?.companyAddressForDistance || '';
    return getEstimatedDistance(origin, clientAddress);
  }, [clientMode, newClientAddress, clientId, clients, apiConfig?.companyAddressForDistance]);

  const isDistanceExceeded = useMemo(() => {
    const limit = apiConfig?.maxVisitDistanceKm || 0;
    if (limit === 0) return false;
    let clientAddress = '';
    if (clientMode !== 'existing') {
      clientAddress = newClientAddress;
    } else {
      const existingClient = clients.find(c => c.id === clientId);
      clientAddress = existingClient?.address || '';
    }
    if (!clientAddress.trim()) return false;
    return estimatedDistance > limit;
  }, [estimatedDistance, apiConfig?.maxVisitDistanceKm, clientMode, newClientAddress, clientId, clients]);

  const handleOpenAddForm = () => {
    setEditingVisit(null);
    setClientMode('existing');
    setClientId('');
    setNewClientName('');
    setNewClientPhone('');
    setNewClientAddress('');
    setDate(new Date().toISOString().split('T')[0]);
    setTimePeriod('morning');
    setScheduledTime('');
    setEquipment('');
    setDefect('');
    setEmployeeId('');
    setFee('');
    setObservations('');
    setStatus('pending');
    setIsWarrantyReturn(false);
    setOriginalReceiptId('');
    setOriginalReceiptNumber('');
    setIsFormOpen(true);
  };

  const handleOpenQuickRepairForm = () => {
    setEditingVisit(null);
    setClientMode('quick'); // Seleciona modo rápido (Sem Cadastro)
    setClientId('');
    setNewClientName('Consumidor Avulso'); // Nome padrão do cliente
    setNewClientPhone('');
    setNewClientAddress('Atendimento Local'); // Endereço padrão
    setDate(new Date().toISOString().split('T')[0]);
    setTimePeriod('morning');
    setScheduledTime('Imediato');
    setEquipment('Geral / Pequeno Reparo'); // Equipamento genérico
    setDefect('Ajuste rápido, aperto de fiação ou vedação/limpeza efetuados.'); // Defeito preenchido
    setEmployeeId('');
    setFee('80'); // Taxa padrão do pequeno reparo
    setObservations('Pequeno reparo efetuado e finalizado diretamente na visita rápida.');
    setStatus('completed'); // Já finalizado
    setIsWarrantyReturn(false);
    setOriginalReceiptId('');
    setOriginalReceiptNumber('');
    setIsFormOpen(true);
    onShowNotification('Atalho Ativo! Formulário preenchido para Pequeno Reparo Sem Cadastro.', 'success');
  };

  const handleOpenEditForm = (visit: TechnicalVisit) => {
    setEditingVisit(visit);
    if (visit.clientId === 'avulso') {
      setClientMode('quick');
      setNewClientName(visit.clientName || '');
      setNewClientPhone(visit.clientPhone || '');
      setNewClientAddress(visit.clientAddress || '');
      setClientId('');
    } else {
      setClientMode('existing');
      setClientId(visit.clientId);
      setNewClientName('');
      setNewClientPhone('');
      setNewClientAddress('');
    }
    setDate(visit.date);
    setTimePeriod(visit.timePeriod);
    setScheduledTime(visit.scheduledTime || '');
    setEquipment(visit.equipment || '');
    setDefect(visit.defect || '');
    setEmployeeId(visit.employeeId || '');
    setFee(visit.fee ? String(visit.fee) : '');
    setObservations(visit.observations || '');
    setStatus(visit.status);
    setIsWarrantyReturn(visit.isWarrantyReturn || false);
    setOriginalReceiptId(visit.originalReceiptId || '');
    setOriginalReceiptNumber(visit.originalReceiptNumber || '');
    setIsFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();

    const isValid = await validateEmployee();
    if (!isValid) return;

    let targetClientId = clientId;
    let targetClientName = '';
    let targetClientPhone = '';
    let targetClientAddress = '';

    if (clientMode === 'new_save') {
      if (!newClientName.trim()) {
        onShowNotification('Por favor, informe o nome do cliente.', 'error');
        return;
      }
      try {
        const freshClient = await onAddClient({
          name: newClientName.trim(),
          phone: newClientPhone.trim(),
          address: newClientAddress.trim(),
          document: '',
          email: ''
        });
        targetClientId = freshClient.id;
        targetClientName = freshClient.name;
        targetClientPhone = freshClient.phone || '';
        targetClientAddress = freshClient.address || '';
      } catch (err) {
        onShowNotification('Erro ao cadastrar novo cliente.', 'error');
        return;
      }
    } else if (clientMode === 'quick') {
      if (!newClientName.trim()) {
        onShowNotification('Por favor, informe o nome do cliente.', 'error');
        return;
      }
      targetClientId = 'avulso';
      targetClientName = newClientName.trim();
      targetClientPhone = newClientPhone.trim();
      targetClientAddress = newClientAddress.trim();
    } else {
      const existingClient = clients.find(c => c.id === clientId);
      if (!existingClient) {
        onShowNotification('Por favor, selecione um cliente.', 'error');
        return;
      }
      targetClientName = existingClient.name;
      targetClientPhone = existingClient.phone || '';
      targetClientAddress = existingClient.address || '';
    }

    // Dynamic Geofence check
    const origin = apiConfig?.companyAddressForDistance || '';
    const currentDistance = getEstimatedDistance(origin, targetClientAddress);
    const distanceLimit = apiConfig?.maxVisitDistanceKm || 0;

    if (userRole === 'employee' && distanceLimit > 0 && currentDistance > distanceLimit) {
      onShowNotification(`Agendamento Bloqueado: O endereço do cliente está a ${currentDistance} Km da sede, o que excede o limite geográfico de ${distanceLimit} Km estabelecido para funcionários.`, 'error');
      return;
    }

    const selectedTech = employees.find(e => e.id === employeeId);
    const techName = selectedTech ? selectedTech.name : '';

    const visitData = {
      companyId: activeCompanyId,
      clientId: targetClientId,
      clientName: targetClientName,
      clientPhone: targetClientPhone,
      clientAddress: targetClientAddress,
      date,
      timePeriod,
      scheduledTime: scheduledTime || undefined,
      equipment,
      defect,
      employeeId: employeeId || undefined,
      employeeName: techName || undefined,
      status,
      fee: fee ? parseFloat(fee) : undefined,
      observations: observations || undefined,
      isWarrantyReturn,
      originalReceiptId: isWarrantyReturn ? originalReceiptId : undefined,
      originalReceiptNumber: isWarrantyReturn ? originalReceiptNumber : undefined,
    };

    if (status === 'completed') {
      const visitValue = fee ? parseFloat(fee) : 0;
      
      // Calculate next receipt number RC-XXXX
      const compReceipts = receipts.filter(r => r.companyId === activeCompanyId && (r.type || 'receipt') === 'receipt');
      let nextRecNum = 'RC-0001';
      if (compReceipts.length > 0) {
        const numbers = compReceipts.map(r => {
          const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
          return numPart ? parseInt(numPart, 10) : 0;
        });
        const maxNum = Math.max(...numbers, 0);
        nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
      }

      const newReceipt: any = {
        id: 'rec-repair-' + Date.now(),
        companyId: activeCompanyId,
        clientId: targetClientId,
        clientName: targetClientName,
        clientPhone: targetClientPhone,
        clientAddress: targetClientAddress,
        amount: visitValue,
        date: date || new Date().toISOString().split('T')[0],
        paymentMethod: 'pix',
        status: 'paid', // Small repair is instantly marked as PAID
        description: `Pequeno reparo sem OS executada direto na visita técnica.${equipment ? ` Aparelho: ${equipment}` : ''}`,
        receiptNumber: nextRecNum,
        type: 'receipt',
        observations: observations || '',
        createdAt: new Date().toISOString(),
        equipment: equipment,
        defect: defect,
        diagnosis: observations || 'Pequeno reparo efetuado e finalizado diretamente na visita rápida.'
      };

      const finalVisitData = {
        ...visitData,
        status: 'completed' as const,
        deleted: true,
        deletedAt: new Date().toISOString()
      };

      if (editingVisit) {
        onUpdateVisit({
          ...editingVisit,
          ...finalVisitData,
        });
      } else {
        onAddVisit(finalVisitData);
      }

      onAddReceipt(newReceipt);
      onNavigate('receipts');
      onShowNotification(`Pequeno reparo finalizado com sucesso! Recibo de Pequeno Reparo ${nextRecNum} emitido como PAGO!`, 'success');
    } else {
      if (editingVisit) {
        onUpdateVisit({
          ...editingVisit,
          ...visitData,
        });
      } else {
        onAddVisit(visitData);
      }
    }

    setIsFormOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (userRole === 'employee') {
      onShowNotification('Você não tem permissão para excluir agendamentos de visitas técnicas.', 'error');
      return;
    }
    await onDeleteVisit(id);
    setVisitToDelete(null);
  };

  // Finishing visit and converting logic
  const handleOpenFinishModal = (visit: TechnicalVisit) => {
    setFinishingVisit(visit);
    setFinishDiagnosis(visit.diagnosis || '');
    setFinishFee(visit.fee ? String(visit.fee) : '');
  };

  const handleConfirmVisit = async (visit: TechnicalVisit) => {
    const isValid = await validateEmployee();
    if (!isValid) return;
    onUpdateVisit({ ...visit, status: 'confirmed' });
  };

  const handleFinishVisitOnly = async () => {
    if (!finishingVisit) return;
    const isValid = await validateEmployee();
    if (!isValid) return;

    const updated: TechnicalVisit = {
      ...finishingVisit,
      status: 'completed',
      diagnosis: finishDiagnosis,
      fee: finishFee ? parseFloat(finishFee) : undefined
    };
    onUpdateVisit(updated);
    setFinishingVisit(null);
    onShowNotification('Visita técnica concluída com sucesso!', 'success');
  };

  const handleAbandonVisit = async () => {
    if (!finishingVisit) return;
    const isValid = await validateEmployee();
    if (!isValid) return;

    const updated: TechnicalVisit = {
      ...finishingVisit,
      status: 'cancelled',
      diagnosis: 'Desistência do serviço por parte do cliente.',
      fee: finishFee ? parseFloat(finishFee) : undefined,
      observations: (finishingVisit.observations || '') + '\n[Visita finalizada com desistência de serviço]'
    };
    onUpdateVisit(updated);
    setFinishingVisit(null);
    onShowNotification('Visita finalizada como desistência de serviço!', 'success');
  };

  const handleConvertToBudget = async () => {
    if (!finishingVisit) return;
    const isValid = await validateEmployee();
    if (!isValid) return;

    // 1. Calculate next budget number OS-XXXX
    const compBudgets = receipts.filter(r => r.companyId === activeCompanyId && r.type === 'budget');
    let nextBudgetNum = 'OS-0001';
    if (compBudgets.length > 0) {
      const numbers = compBudgets.map(r => {
        const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
        return numPart ? parseInt(numPart, 10) : 0;
      });
      const maxNum = Math.max(...numbers, 0);
      nextBudgetNum = `OS-${String(maxNum + 1).padStart(4, '0')}`;
    }

    const visitValue = finishFee ? parseFloat(finishFee) : 0;

    // 2. Create the new budget receipt pre-filled with all visit details
    const newBudget: any = {
      id: 'rec-budget-' + Date.now(),
      companyId: activeCompanyId,
      clientId: finishingVisit.clientId,
      clientName: finishingVisit.clientName,
      clientPhone: finishingVisit.clientPhone,
      clientAddress: finishingVisit.clientAddress,
      amount: visitValue,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'pix',
      status: 'pending',
      description: `Serviço técnico especializado. Convertido a partir da Visita Técnica.`,
      receiptNumber: nextBudgetNum,
      type: 'budget',
      observations: finishingVisit.observations || '',
      createdAt: new Date().toISOString(),
      budgetStatus: 'pending_approval',
      equipment: finishingVisit.equipment,
      defect: finishingVisit.defect,
      diagnosis: finishDiagnosis || 'Análise técnica efetuada durante a visita.',
      warranty: '90 dias de garantia na mão de obra e peças substituídas.',
      budgetItems: visitValue > 0 ? [{
        id: 'item-1',
        description: 'Mão de obra / Visita Técnica especializada',
        quantity: 1,
        unitPrice: visitValue,
        total: visitValue
      }] : []
    };

    // 3. Update the visit to completed and soft-delete/exclude it from the visits list
    const updatedVisit: TechnicalVisit = {
      ...finishingVisit,
      status: 'completed',
      diagnosis: finishDiagnosis,
      fee: visitValue,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    try {
      onUpdateVisit(updatedVisit);
      onAddReceipt(newBudget);
      
      setFinishingVisit(null);
      
      // Auto redirect to budgets view immediately for instant, non-blocking UI transition
      onNavigate('budgets');
      onShowNotification(`Visita concluída e Ordem de Serviço (OS) ${nextBudgetNum} gerada com sucesso!`, 'success');
    } catch (err) {
      onShowNotification('Erro ao converter visita para OS.', 'error');
    }
  };

  const handleConvertToRepair = async () => {
    if (!finishingVisit) return;
    const isValid = await validateEmployee();
    if (!isValid) return;

    // Calculate next receipt number RC-XXXX
    const compReceipts = receipts.filter(r => r.companyId === activeCompanyId && (r.type || 'receipt') === 'receipt');
    let nextRecNum = 'RC-0001';
    if (compReceipts.length > 0) {
      const numbers = compReceipts.map(r => {
        const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
        return numPart ? parseInt(numPart, 10) : 0;
      });
      const maxNum = Math.max(...numbers, 0);
      nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
    }

    const visitValue = finishFee ? parseFloat(finishFee) : 0;

    const newReceipt: any = {
      id: 'rec-repair-' + Date.now(),
      companyId: activeCompanyId,
      clientId: finishingVisit.clientId,
      clientName: finishingVisit.clientName,
      clientPhone: finishingVisit.clientPhone,
      clientAddress: finishingVisit.clientAddress,
      amount: visitValue,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'pix',
      status: 'paid', // Small repair is instantly marked as PAID
      description: `Pequeno reparo sem OS executada direto na visita técnica.${finishingVisit.equipment ? ` Aparelho: ${finishingVisit.equipment}` : ''}`,
      receiptNumber: nextRecNum,
      type: 'receipt',
      observations: finishingVisit.observations || '',
      createdAt: new Date().toISOString(),
      equipment: finishingVisit.equipment,
      defect: finishingVisit.defect,
      diagnosis: finishDiagnosis || 'Pequeno reparo efetuado sem OS prévia.'
    };

    const updatedVisit: TechnicalVisit = {
      ...finishingVisit,
      status: 'completed',
      diagnosis: finishDiagnosis,
      fee: visitValue,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    try {
      onUpdateVisit(updatedVisit);
      onAddReceipt(newReceipt);
      setFinishingVisit(null);
      onNavigate('receipts');
      onShowNotification(`Visita concluída e Recibo de Pequeno Reparo ${nextRecNum} emitido como PAGO!`, 'success');
    } catch (err) {
      onShowNotification('Erro ao emitir recibo de pequeno reparo.', 'error');
    }
  };

  const handleGenerateVisitReceipt = async () => {
    if (!finishingVisit) return;
    const isValid = await validateEmployee();
    if (!isValid) return;

    // Calculate next receipt number RC-XXXX
    const compReceipts = receipts.filter(r => r.companyId === activeCompanyId && (r.type || 'receipt') === 'receipt');
    let nextRecNum = 'RC-0001';
    if (compReceipts.length > 0) {
      const numbers = compReceipts.map(r => {
        const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
        return numPart ? parseInt(numPart, 10) : 0;
      });
      const maxNum = Math.max(...numbers, 0);
      nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
    }

    const visitValue = finishFee ? parseFloat(finishFee) : 0;

    const newReceipt: any = {
      id: 'rec-visit-' + Date.now(),
      companyId: activeCompanyId,
      clientId: finishingVisit.clientId,
      clientName: finishingVisit.clientName,
      clientPhone: finishingVisit.clientPhone,
      clientAddress: finishingVisit.clientAddress,
      amount: visitValue,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'pix',
      status: 'paid',
      description: `Taxa de Visita Técnica especializada efetuada.${finishingVisit.equipment ? ` Equipamento: ${finishingVisit.equipment}` : ''}`,
      receiptNumber: nextRecNum,
      type: 'receipt',
      observations: finishingVisit.observations || '',
      createdAt: new Date().toISOString(),
      equipment: finishingVisit.equipment,
      defect: finishingVisit.defect,
      diagnosis: finishDiagnosis || 'Análise e diagnóstico técnico efetuados.'
    };

    const updatedVisit: TechnicalVisit = {
      ...finishingVisit,
      status: 'completed',
      diagnosis: finishDiagnosis,
      fee: visitValue,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    try {
      onUpdateVisit(updatedVisit);
      onAddReceipt(newReceipt);
      setFinishingVisit(null);
      onNavigate('receipts');
      onShowNotification(`Visita concluída e Recibo de Visita ${nextRecNum} emitido com sucesso!`, 'success');
    } catch (err) {
      onShowNotification('Erro ao gerar recibo da visita técnica.', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-800 tracking-tight flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-indigo-600 animate-pulse" />
            <span>Agenda de Visitas Técnicas</span>
          </h2>
          <p className="text-gray-500 text-xs mt-0.5">
            Gerencie atendimentos, agendamentos e diagnósticos técnicos rápidos integrados.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 self-start md:self-auto w-full md:w-auto">
          <button
            onClick={handleOpenQuickRepairForm}
            className="flex items-center justify-center space-x-1.5 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-extrabold px-4 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer whitespace-nowrap"
            title="Registra um pequeno reparo rápido sem precisar cadastrar cliente"
          >
            <Zap className="w-4 h-4 text-white fill-white" />
            <span>Pequeno Reparo Rápido</span>
          </button>

          <button
            onClick={handleOpenAddForm}
            className="flex items-center justify-center space-x-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-semibold px-4 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-white stroke-[2.5px]" />
            <span>Agendar Visita</span>
          </button>
        </div>
      </div>

      {/* Filters Area */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
        {/* Search */}
        <div className="relative w-full md:max-w-xs">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Buscar visita, cliente, técnico..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-gray-200 rounded-lg pl-9 pr-4 py-2 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all font-semibold"
          />
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'pending', label: 'Agendadas' },
            { id: 'confirmed', label: 'Confirmadas' },
            { id: 'completed', label: 'Finalizadas' },
            { id: 'cancelled', label: 'Canceladas' }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setStatusFilter(f.id)}
              className={`text-xs px-2.5 py-1.5 rounded-lg font-semibold border transition-all cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visits List */}
      {filteredVisits.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center animate-fade-in shadow-sm">
          <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h4 className="text-gray-800 font-bold text-sm">Nenhuma visita técnica encontrada</h4>
          <p className="text-xs text-gray-400 mt-1">Experimente mudar seus filtros de busca ou agendar uma nova visita.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVisits.map((visit) => {
            const client = clients.find(c => c.id === visit.clientId);
            const clientName = client ? client.name : (visit.clientName || 'Cliente desconhecido');
            const clientPhone = client ? client.phone : (visit.clientPhone || 'Sem telefone');
            const clientAddress = client ? client.address : (visit.clientAddress || 'Sem endereço');
            const technician = employees.find(e => e.id === visit.employeeId);
            const technicianName = technician ? technician.name : (visit.employeeName || 'Não designado');

            // Determine status styling
            let statusText = 'Agendada';
            let statusClasses = 'bg-amber-50 text-amber-700 border-amber-200';
            if (visit.status === 'confirmed') {
              statusText = 'Confirmada';
              statusClasses = 'bg-blue-50 text-blue-700 border-blue-200';
            } else if (visit.status === 'completed') {
              statusText = 'Finalizada';
              statusClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            } else if (visit.status === 'cancelled') {
              statusText = 'Cancelada';
              statusClasses = 'bg-rose-50 text-rose-700 border-rose-200';
            }

            return (
              <div 
                key={visit.id} 
                className={`bg-white rounded-xl border border-gray-200 p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 animate-fade-in ${
                  visit.status === 'completed' ? 'opacity-85 border-slate-100' : ''
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusClasses}`}>
                        ● {statusText}
                      </span>
                      {visit.isWarrantyReturn && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold border bg-amber-50 text-amber-800 border-amber-200 uppercase tracking-wide">
                          <Shield className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                          <span>Retorno Garantia</span>
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-950 text-sm leading-tight line-clamp-1">{clientName}</h3>
                  </div>
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <button
                      onClick={() => handleOpenEditForm(visit)}
                      className="p-1 hover:bg-slate-100 text-slate-500 hover:text-indigo-600 rounded cursor-pointer transition-colors"
                      title="Editar Agendamento"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {userRole !== 'employee' && (
                      <button
                        onClick={() => setVisitToDelete(visit.id)}
                        className="p-1 hover:bg-slate-100 text-slate-500 hover:text-red-600 rounded cursor-pointer transition-colors"
                        title="Excluir Visita"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Details Body */}
                <div className="space-y-2 text-xs">
                  {/* Address & Contact */}
                  <div className="space-y-1">
                    <div className="flex items-start text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mr-1.5 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div 
                          onClick={() => handleOpenNavigation(clientName, clientAddress)}
                          className="font-medium text-slate-800 truncate hover:text-blue-600 cursor-pointer transition-colors"
                          title="Clique para abrir painel de navegação inteligente"
                        >
                          {clientAddress || 'Sem endereço cadastrado'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center text-slate-600">
                      <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0 mr-1.5" />
                      <span className="font-mono font-medium text-slate-700">{clientPhone}</span>
                    </div>
                  </div>

                  {/* Date & Time */}
                  <div className="bg-slate-50 p-2.5 rounded-lg flex items-center justify-between border border-slate-100 font-medium">
                    <div className="flex items-center text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0 mr-1.5" />
                      <span>{formatDateBR(visit.date)}</span>
                    </div>
                    <div className="flex items-center text-slate-700 font-mono text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0 mr-1.5" />
                      <span>
                        {visit.timePeriod === 'morning' && 'Manhã'}
                        {visit.timePeriod === 'afternoon' && 'Tarde'}
                        {visit.timePeriod === 'full_day' && 'Dia Todo'}
                        {visit.timePeriod === 'scheduled_time' && 'Agendado'}
                        {visit.scheduledTime && ` (${visit.scheduledTime})`}
                      </span>
                    </div>
                  </div>

                  {/* Problem Description */}
                  <div className="border border-slate-100 bg-indigo-50/15 p-2.5 rounded-lg space-y-1">
                    <div className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider flex items-center gap-1">
                      <Wrench className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{visit.equipment || 'Equipamento não informado'}</span>
                    </div>
                    <div className="text-slate-600 text-[11px] leading-tight line-clamp-2">
                      <strong className="text-slate-700">Sintoma: </strong>
                      {visit.defect || 'Não descrito'}
                    </div>
                  </div>

                  {/* Technician designation */}
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-gray-400 font-semibold uppercase tracking-wider">Técnico designado:</span>
                    <span className="text-slate-800 font-bold bg-slate-100 px-2 py-0.5 rounded">{technicianName}</span>
                  </div>

                  {/* Fee value display if defined */}
                  {visit.fee && visit.fee > 0 ? (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-gray-400 font-semibold uppercase">Valor da Visita:</span>
                      <span className="text-indigo-600 font-extrabold font-mono">{formatCurrency(visit.fee)}</span>
                    </div>
                  ) : visit.isWarrantyReturn ? (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-gray-400 font-semibold uppercase">Valor da Visita:</span>
                      <span className="text-amber-600 font-extrabold bg-amber-50 px-2 py-0.5 rounded border border-amber-100">Sem taxa (Garantia)</span>
                    </div>
                  ) : null}

                  {visit.isWarrantyReturn && (
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100/60 text-amber-800">
                      <span className="text-gray-400 font-semibold uppercase">Garantia Vinculada:</span>
                      <span className="font-bold bg-amber-50/50 px-2 py-0.5 rounded border border-amber-100/40 text-[10px]">
                        {visit.originalReceiptNumber ? `Doc: ${visit.originalReceiptNumber}` : 'Nenhum doc. vinculado'}
                      </span>
                    </div>
                  )}

                  {/* Observations */}
                  {visit.observations && (
                    <div className="text-[10px] text-gray-400 italic leading-snug line-clamp-1 border-t border-slate-100 pt-1">
                      Obs: {visit.observations}
                    </div>
                  )}

                  {/* Diagnosis results if completed */}
                  {visit.status === 'completed' && visit.diagnosis && (
                    <div className="border border-emerald-100 bg-emerald-50/20 p-2 rounded-md mt-1 space-y-0.5 text-[11px]">
                      <div className="text-[9px] font-black uppercase text-emerald-800 tracking-wider flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-600" /> Diagnóstico Técnico
                      </div>
                      <p className="text-slate-600 italic leading-relaxed">{visit.diagnosis}</p>
                    </div>
                  )}

                  {/* Quick Actions: Rota, Notify Technician and Client Confirmation */}
                  <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleOpenNavigation(clientName, clientAddress)}
                      className="flex items-center justify-center gap-1 py-2 px-1 bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-800 rounded-lg text-[10px] font-bold transition-all cursor-pointer active:scale-95"
                      title="Abrir painel de GPS para traçar rota até o cliente"
                    >
                      <Navigation className="w-3.5 h-3.5 rotate-45 text-blue-600 shrink-0" />
                      <span className="truncate">Ir ao Endereço</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => handleNotifyTechnician(visit)}
                      className="flex items-center justify-center gap-1 py-2 px-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-800 rounded-lg text-[10px] font-bold transition-all cursor-pointer active:scale-95"
                      title="Enviar todos os dados e rota para o WhatsApp do técnico designado"
                    >
                      <Phone className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">Aviso Técnico</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNotifyClientConfirmation(visit)}
                      className="flex items-center justify-center gap-1 py-2 px-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 rounded-lg text-[10px] font-bold transition-all cursor-pointer active:scale-95"
                      title="Enviar confirmação da visita agendada ao cliente via WhatsApp"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">Aviso Cliente</span>
                    </button>
                  </div>
                </div>

                {/* Card Actions Bottom */}
                <div className="pt-3 border-t border-slate-100/80 flex items-center justify-between gap-1.5">
                  {visit.status !== 'completed' && visit.status !== 'cancelled' ? (
                    <>
                      {/* Fast Status cycle toggle */}
                      <div className="flex gap-1.5">
                        {visit.status === 'pending' && (
                          <button
                            onClick={() => handleConfirmVisit(visit)}
                            className="text-[10px] bg-slate-50 border border-slate-200 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-100 px-2 py-1 rounded font-bold transition-all cursor-pointer active:scale-95"
                          >
                            Confirmar
                          </button>
                        )}
                        {visit.status === 'confirmed' && (
                          <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-1 rounded font-bold">
                            Agendamento Confirmado
                          </span>
                        )}
                      </div>

                      {/* Finalize button trigger */}
                      <button
                        onClick={() => handleOpenFinishModal(visit)}
                        className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1.5 rounded-lg font-black transition-all shadow-sm cursor-pointer hover:shadow-md flex items-center space-x-1 uppercase tracking-wide active:scale-95"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Concluir Visita</span>
                      </button>
                    </>
                  ) : (
                    <div className="text-[10px] text-gray-400 font-semibold italic w-full text-center">
                      {visit.status === 'completed' ? '✓ Visita finalizada e encerrada' : '✗ Visita cancelada'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Agendar / Editar Visita Dialog Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] animate-scale-up">
            {/* Header */}
            <div className="bg-indigo-600 text-white px-5 py-4 flex items-center justify-between shadow-sm">
              <div className="flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-indigo-100" />
                <h3 className="font-bold text-sm tracking-tight uppercase">
                  {editingVisit ? 'Editar Agendamento' : 'Novo Agendamento de Visita'}
                </h3>
              </div>
              <button 
                onClick={() => setIsFormOpen(false)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-full transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmitForm} className="p-5 overflow-y-auto space-y-4 flex-1">
              
              {/* Client Selection */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-3">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Cliente do Atendimento
                </label>
                
                {/* 3-Way Mode Toggle */}
                <div className="flex bg-slate-200/65 p-1 rounded-lg gap-1 border border-slate-200/50">
                  <button
                    type="button"
                    onClick={() => {
                      setClientMode('existing');
                      setClientId('');
                    }}
                    className={`flex-1 text-center py-1.5 text-[10px] font-extrabold rounded-md transition-all cursor-pointer ${
                      clientMode === 'existing'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-100'
                        : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/40'
                    }`}
                  >
                    🔍 Cadastrado
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClientMode('new_save');
                      setClientId('');
                    }}
                    className={`flex-1 text-center py-1.5 text-[10px] font-extrabold rounded-md transition-all cursor-pointer ${
                      clientMode === 'new_save'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-100'
                        : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/40'
                    }`}
                  >
                    💾 Cadastrar Novo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClientMode('quick');
                      setClientId('');
                    }}
                    className={`flex-1 text-center py-1.5 text-[10px] font-extrabold rounded-md transition-all cursor-pointer ${
                      clientMode === 'quick'
                        ? 'bg-white text-indigo-700 shadow-xs border border-slate-100'
                        : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100/40'
                    }`}
                  >
                    ⚡ Rápido (Sem Cadastro)
                  </button>
                </div>

                {clientMode === 'existing' ? (
                  <div>
                    <select
                      required
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer text-slate-800 font-semibold"
                    >
                      <option value="">-- Escolha um Cliente --</option>
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-3.5 animate-fade-in">
                    <div>
                      <label className="block text-[9px] font-bold text-gray-400 uppercase mb-1">
                        {clientMode === 'quick' ? 'Nome do Cliente (Avulso)' : 'Nome Completo'}
                      </label>
                      <input
                        type="text"
                        required
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        placeholder="Ex: Jesus Leandro da Silva"
                        className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 uppercase mb-1">WhatsApp / Celular</label>
                        <input
                          type="text"
                          value={newClientPhone}
                          onChange={(e) => setNewClientPhone(e.target.value)}
                          placeholder="Ex: (62) 99999-8888"
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 uppercase mb-1">Endereço Completo</label>
                        <input
                          type="text"
                          value={newClientAddress}
                          onChange={(e) => setNewClientAddress(e.target.value)}
                          placeholder="Ex: Av. T-9, nº 1502 - Setor Bueno"
                          className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Distance Geofence Indicator */}
              {((clientMode !== 'existing') ? newClientAddress.trim() : clientId) && (
                <div className={`p-3 rounded-xl border flex items-start space-x-2.5 transition-all animate-fade-in ${
                  isDistanceExceeded 
                    ? (userRole === 'employee' 
                        ? 'bg-rose-50 border-rose-200 text-rose-900' 
                        : 'bg-amber-50 border-amber-200 text-amber-900')
                    : 'bg-emerald-50 border-emerald-100 text-emerald-900'
                }`}>
                  <MapPin className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isDistanceExceeded 
                      ? (userRole === 'employee' ? 'text-rose-600 animate-bounce' : 'text-emerald-600') 
                      : 'text-emerald-600'
                  }`} />
                  <div className="flex-1 text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        Distância Estimada da Sede
                      </span>
                      <span className="text-xs font-black">
                        {estimatedDistance} Km
                      </span>
                    </div>
                    <p className="text-[10px] opacity-90 mt-0.5">
                      {isDistanceExceeded 
                        ? (userRole === 'employee'
                            ? `⚠️ Fora do limite de ${apiConfig?.maxVisitDistanceKm} Km definido para funcionários. O agendamento está bloqueado.`
                            : `⚠️ Fora do limite de ${apiConfig?.maxVisitDistanceKm} Km. (Permitido para Administradores)`
                          )
                        : `✅ Dentro do limite de ${apiConfig?.maxVisitDistanceKm || '∞'} Km definido remotamente pela administração.`
                      }
                    </p>
                  </div>
                </div>
              )}

              {/* Type of Visit: Regular vs Warranty Return */}
              <div className="bg-amber-50/40 p-3.5 rounded-xl border border-amber-100/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1">
                    <Shield className="w-4 h-4 text-amber-600" />
                    <span>Tipo de Atendimento</span>
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input 
                      type="checkbox" 
                      className="sr-only peer" 
                      checked={isWarrantyReturn}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setIsWarrantyReturn(val);
                        if (val) {
                          setFee('0'); // Set default fee to 0 for warranty return
                        } else {
                          setFee('');
                        }
                      }}
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                    <span className="ml-2 text-xs font-bold text-amber-950">Garantia</span>
                  </label>
                </div>

                {isWarrantyReturn && (
                  <div className="space-y-3 animate-fade-in text-xs">
                    <div>
                      <label className="block text-[9px] font-bold text-amber-800 uppercase mb-1">
                        Vincular a OS / Recibo / Venda de Usado do Cliente
                      </label>
                      {clientId ? (
                        <>
                          <select
                            value={originalReceiptId}
                            onChange={(e) => {
                              const rId = e.target.value;
                              setOriginalReceiptId(rId);
                              const found = receipts.find(r => r.id === rId);
                              if (found) {
                                setOriginalReceiptNumber(found.receiptNumber);
                                // Pre-fill equipment if empty
                                if (found.equipment && !equipment) {
                                  setEquipment(found.equipment);
                                }
                              } else {
                                setOriginalReceiptNumber('');
                              }
                            }}
                            className="w-full bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-amber-500 focus:outline-none font-semibold text-slate-800"
                          >
                            <option value="">-- Selecione o Documento de Origem --</option>
                            {receipts
                              .filter(r => r.companyId === activeCompanyId && r.clientId === clientId)
                              .map(r => {
                                const typeLabel = 
                                  r.type === 'budget' ? 'Ordem de Serviço (OS)' :
                                  r.type === 'used_sale' ? 'Venda Usado' : 'Recibo';
                                return (
                                  <option key={r.id} value={r.id}>
                                    {r.receiptNumber} ({typeLabel}) - {formatCurrency(r.amount)} - {formatDateBR(r.date)}
                                  </option>
                                );
                              })}
                          </select>
                          <p className="text-[9px] text-amber-600 mt-1">
                            Mostrando documentos do cliente selecionado. Ao escolher, o número do documento será vinculado a este retorno.
                          </p>
                        </>
                      ) : (
                        <div className="text-amber-700 bg-amber-100/50 p-2 rounded text-[10px] font-semibold text-center border border-amber-200/30">
                          Selecione um cliente acima para poder vincular suas OS/recibos existentes.
                        </div>
                      )}
                    </div>

                    <div className="pt-1.5">
                      <label className="block text-[9px] font-bold text-amber-800 uppercase mb-1">
                        Ou digite manualmente o nº do Documento (Opcional)
                      </label>
                      <input
                        type="text"
                        value={originalReceiptNumber}
                        onChange={(e) => setOriginalReceiptNumber(e.target.value)}
                        placeholder="Ex: OS-0042 ou RC-0112"
                        className="w-full bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-amber-500 focus:outline-none font-mono uppercase font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Appointment Scheduling Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Data da Visita
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Período da Visita
                  </label>
                  <select
                    value={timePeriod}
                    onChange={(e) => setTimePeriod(e.target.value as VisitTimePeriod)}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer font-semibold"
                  >
                    <option value="morning">Período da Manhã</option>
                    <option value="afternoon">Período da Tarde</option>
                    <option value="full_day">Dia Todo</option>
                    <option value="scheduled_time">Horário Específico</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Horário do Cliente (Em casa)
                  </label>
                  <input
                    type="text"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    placeholder="Ex: 14:30, após as 15h, das 10h às 12h"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none font-bold placeholder-gray-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Status da Visita
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as VisitStatus)}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer font-semibold"
                  >
                    <option value="pending">Agendada (Pendente)</option>
                    <option value="confirmed">Confirmada pelo Cliente</option>
                    <option value="completed">Finalizada (Realizada)</option>
                    <option value="cancelled">Cancelada / Desistência</option>
                  </select>
                </div>
              </div>

              {/* Technical designation and fast fee */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Técnico Responsável
                  </label>
                  <select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none cursor-pointer font-semibold"
                  >
                    <option value="">-- Selecionar Técnico --</option>
                    {employees.map(e => (
                      <option key={e.id} value={e.id}>{e.name} ({e.role || 'Técnico'})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Taxa / Valor da Visita (Opcional)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1.5 text-xs text-gray-400 font-mono">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      placeholder="0.00"
                      list="fee-options"
                      className="w-full bg-slate-50 border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none font-mono font-bold"
                    />
                    <datalist id="fee-options">
                      {feeSuggestions.map(f => (
                        <option key={f} value={f} />
                      ))}
                    </datalist>
                  </div>
                  {/* Quick Fee Suggestions */}
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {feeSuggestions.map((fValue) => (
                      <button
                        key={fValue}
                        type="button"
                        onClick={() => setFee(fValue)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-mono font-bold cursor-pointer ${
                          fee === fValue
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        R$ {fValue}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Equipment & Problem Details */}
              <div className="space-y-3.5 border-t border-slate-100 pt-3">
                {/* 🛠️ Small Repair Quick Preset Banner */}
                <div className="bg-indigo-50/80 border border-indigo-100 p-3 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in shadow-xs">
                  <div className="flex items-start space-x-2.5">
                    <Wrench className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="text-left">
                      <div className="text-xs font-bold text-indigo-900">Atalho: Pequeno Reparo Rápido</div>
                      <p className="text-[10px] text-indigo-700 leading-normal">Configure faturamento, descrição e conclusão instantânea em 1-clique.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEquipment('Geral / Pequeno Reparo');
                      setDefect('Ajuste rápido, aperto de fiação ou vedação/limpeza efetuados.');
                      if (!fee) setFee('80');
                      setObservations('Pequeno reparo efetuado e finalizado diretamente na visita.');
                      setStatus('completed');
                      onShowNotification('Atalho ativado! Defeito, equipamento e status preenchidos.', 'success');
                    }}
                    className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-extrabold px-2.5 py-1 text-[9px] rounded-lg shadow-xs transition-all cursor-pointer whitespace-nowrap self-stretch sm:self-auto text-center uppercase tracking-wider"
                  >
                    Ativar Atalho
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
                      Equipamento / Aparelho / Modelo
                    </label>
                    <span className="text-[9px] text-slate-400 font-semibold">Mais usados</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={equipment}
                    onChange={(e) => setEquipment(e.target.value)}
                    placeholder="Ex: Ar Condicionado Split Consul 12000 BTUs"
                    list="equipment-options"
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none font-semibold"
                  />
                  <datalist id="equipment-options">
                    {equipmentSuggestions.map(eq => (
                      <option key={eq} value={eq} />
                    ))}
                  </datalist>
                  {/* Quick Equipment Suggestions */}
                  <div className="flex flex-wrap gap-1 mt-1.5 max-h-[64px] overflow-y-auto pr-1">
                    {equipmentSuggestions.map((eqName) => (
                      <button
                        key={eqName}
                        type="button"
                        onClick={() => setEquipment(eqName)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-semibold cursor-pointer whitespace-nowrap ${
                          equipment === eqName
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {eqName}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Defeito Relatado / Problema do Aparelho
                    </label>
                    <span className="text-[9px] text-slate-400 font-semibold">Problemas comuns</span>
                  </div>
                  <textarea
                    required
                    value={defect}
                    onChange={(e) => setDefect(e.target.value)}
                    placeholder="Ex: Não liga, apenas ventila e exibe código de erro E1 no painel"
                    rows={2}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
                  />
                  {/* Quick Defect Suggestions */}
                  <div className="flex flex-wrap gap-1 mt-1.5 max-h-[64px] overflow-y-auto pr-1">
                    {defectSuggestions.map((dfName) => (
                      <button
                        key={dfName}
                        type="button"
                        onClick={() => setDefect(dfName)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-semibold cursor-pointer whitespace-nowrap ${
                          defect === dfName
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {dfName}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Observações Internas (Opcional)
                    </label>
                    <span className="text-[9px] text-slate-400 font-semibold">Lembretes úteis</span>
                  </div>
                  <textarea
                    value={observations}
                    onChange={(e) => setObservations(e.target.value)}
                    placeholder="Ex: Solicitar ajudante para subir condensadora. Confirmar com o cliente 1h antes."
                    rows={1}
                    className="w-full bg-slate-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all text-slate-500 font-medium"
                  />
                  {/* Quick Observations Suggestions */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {[
                      'Confirmar com o cliente 1h antes.',
                      'Ligar antes de se deslocar.',
                      'Levar escada extensiva.',
                      'Solicitar ajudante para carregar peso.',
                      'Retirar aparelho para consertar na oficina.',
                      'Cobrar taxa se não fechar serviço.'
                    ].map((obsName) => (
                      <button
                        key={obsName}
                        type="button"
                        onClick={() => setObservations(obsName)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-semibold cursor-pointer ${
                          observations === obsName
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {obsName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Submit Actions */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="bg-gray-100 hover:bg-gray-200 active:scale-95 text-gray-600 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  {editingVisit ? 'Salvar Alterações' : 'Confirmar Agendamento'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* FINISH VISIT MODAL DIALOG WITH MULTIPLE OUTCOMES (OR, REPAIR, CLOSE, REJECT) */}
      {finishingVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] animate-scale-up">
            
            {/* Header */}
            <div className="bg-emerald-600 text-white px-5 py-4 flex items-center justify-between shadow-sm">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-emerald-100" />
                <h3 className="font-extrabold text-sm tracking-tight uppercase">
                  Concluir Visita Técnica Especializada
                </h3>
              </div>
              <button 
                onClick={() => setFinishingVisit(null)}
                className="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-full transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-slate-800">
              
              {/* Visit Summary Card */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs space-y-1.5 font-medium text-slate-600">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase text-gray-400">
                  <span>Dados do Agendamento</span>
                  <span>Filtro de Local</span>
                </div>
                <div><strong className="text-slate-800">Cliente: </strong>{clients.find(c => c.id === finishingVisit.clientId)?.name || finishingVisit.clientName}</div>
                <div><strong className="text-slate-800">Aparelho: </strong>{finishingVisit.equipment}</div>
                <div><strong className="text-slate-800">Sintoma Relatado: </strong>{finishingVisit.defect}</div>
                <div><strong className="text-slate-800">Técnico Designado: </strong>{employees.find(e => e.id === finishingVisit.employeeId)?.name || finishingVisit.employeeName || 'Não designado'}</div>
              </div>

              {/* Diagnosis inputs */}
              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-black text-slate-900 uppercase tracking-wider flex items-center gap-1">
                      <Wrench className="w-4 h-4 text-emerald-600" />
                      Diagnóstico Técnico / Solução Recomendada
                    </label>
                    <span className="text-[9px] text-slate-400 font-semibold">Serviços mais prestados</span>
                  </div>
                  <textarea
                    required
                    value={finishDiagnosis}
                    onChange={(e) => setFinishDiagnosis(e.target.value)}
                    placeholder="Ex: Troca do capacitor de partida do compressor. Carga de gás refrigerante e limpeza química do aparelho."
                    rows={3}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-semibold text-slate-800"
                  />
                  {/* Quick Diagnosis Suggestions */}
                  <div className="flex flex-wrap gap-1 mt-1.5 max-h-[75px] overflow-y-auto pr-1">
                    {diagnosisSuggestions.map((diagName) => (
                      <button
                        key={diagName}
                        type="button"
                        onClick={() => setFinishDiagnosis(diagName)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-semibold cursor-pointer whitespace-nowrap ${
                          finishDiagnosis === diagName
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {diagName}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1">Este diagnóstico será copiado automaticamente para a OS ou recibo gerado.</p>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-900 uppercase tracking-wider mb-1 flex items-center gap-1">
                    <DollarSign className="w-4 h-4 text-indigo-600" />
                    Valor Cobrado (Taxa de Visita / Reparo)
                  </label>
                  <div className="relative max-w-[200px]">
                    <span className="absolute left-3 top-2 text-xs text-slate-400 font-mono">R$</span>
                    <input
                      type="number"
                      step="0.01"
                      value={finishFee}
                      onChange={(e) => setFinishFee(e.target.value)}
                      placeholder="0.00"
                      list="finish-fee-options"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none font-mono font-bold text-slate-900"
                    />
                    <datalist id="finish-fee-options">
                      {feeSuggestions.map(f => (
                        <option key={f} value={f} />
                      ))}
                    </datalist>
                  </div>
                  {/* Quick Fee Suggestions for finish */}
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {feeSuggestions.map((fValue) => (
                      <button
                        key={fValue}
                        type="button"
                        onClick={() => setFinishFee(fValue)}
                        className={`text-[9px] px-2 py-0.5 rounded-md border transition-all font-mono font-bold cursor-pointer ${
                          finishFee === fValue
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        R$ {fValue}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Multi-outcome workflow options */}
              <div className="border-t border-slate-100 pt-4 space-y-2">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">
                  Escolha o desfecho deste atendimento técnico:
                </label>

                {/* Option 1: Convert to Budget */}
                <button
                  type="button"
                  onClick={handleConvertToBudget}
                  className="w-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl p-3 flex items-center justify-between text-left transition-all group active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-start space-x-3 pr-4">
                    <ClipboardList className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <h4 className="font-bold text-xs">Abrir Ordem de Serviço (OS)</h4>
                      <p className="text-[10px] text-amber-700 font-medium mt-0.5">Conclui a visita e cria uma nova OS no sistema herdando todos os dados informados.</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-amber-500 shrink-0 group-hover:translate-x-1 transition-transform" />
                </button>

                {/* Option 2: Convert to Small Repair */}
                <button
                  type="button"
                  onClick={handleConvertToRepair}
                  className="w-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 rounded-xl p-3 flex items-center justify-between text-left transition-all group active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-start space-x-3 pr-4">
                    <ReceiptIcon className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <h4 className="font-bold text-xs">Pequeno Reparo sem OS</h4>
                      <p className="text-[10px] text-emerald-700 font-medium mt-0.5">Visita com conserto rápido. Cria direto um recibo faturado/PAGO com o valor informado.</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-emerald-500 shrink-0 group-hover:translate-x-1 transition-transform" />
                </button>

                {/* Option 3: Generate Technical Visit Receipt */}
                <button
                  type="button"
                  onClick={handleGenerateVisitReceipt}
                  className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 rounded-xl p-3 flex items-center justify-between text-left transition-all group active:scale-[0.99] cursor-pointer"
                >
                  <div className="flex items-start space-x-3 pr-4">
                    <FileText className="w-5 h-5 text-blue-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                    <div>
                      <h4 className="font-bold text-xs">Gerar Recibo de Visita Técnica</h4>
                      <p className="text-[10px] text-blue-700 font-medium mt-0.5">Emite apenas o recibo de pagamento da taxa de visita técnica especializada como quitada.</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-500 shrink-0 group-hover:translate-x-1 transition-transform" />
                </button>

                {/* Option 4: Pure completed close */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleFinishVisitOnly}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl p-3 flex items-center space-x-2 text-left transition-all cursor-pointer text-xs font-bold"
                  >
                    <Check className="w-4 h-4 text-slate-600 shrink-0" />
                    <div>
                      <div>Apenas Realizada</div>
                      <p className="text-[8px] text-slate-500 font-medium normal-case">Salva como concluída sem faturar</p>
                    </div>
                  </button>

                  {/* Option 5: Abandonment */}
                  <button
                    type="button"
                    onClick={handleAbandonVisit}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-xl p-3 flex items-center space-x-2 text-left transition-all cursor-pointer text-xs font-bold border border-rose-100"
                  >
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <div>
                      <div>Desistência / Cancelar</div>
                      <p className="text-[8px] text-rose-500 font-medium normal-case">Registra a desistência do serviço</p>
                    </div>
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {visitToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl border border-slate-100 animate-scale-up">
            <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h3 className="font-bold text-slate-800 text-sm uppercase">Deseja remover este agendamento?</h3>
            <p className="text-xs text-slate-400">Esta ação é irreversível e apagará o registro da visita técnica.</p>
            <div className="flex items-center justify-center space-x-2 pt-2">
              <button
                onClick={() => setVisitToDelete(null)}
                className="bg-gray-100 hover:bg-gray-200 text-slate-700 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Voltar
              </button>
              <button
                onClick={() => handleDelete(visitToDelete)}
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Sim, Remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Intelligent Navigation Panel Modal */}
      <NavigationModal
        isOpen={navModalOpen}
        onClose={() => setNavModalOpen(false)}
        clientName={navModalClientName}
        address={navModalAddress}
      />

    </div>
  );
}
