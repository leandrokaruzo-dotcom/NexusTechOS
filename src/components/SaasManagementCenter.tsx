import React, { useState, useEffect } from 'react';
import { 
  Cloud, Building2, ShieldCheck, DollarSign, Activity, Users, CreditCard, 
  Key, Zap, Sparkles, CheckCircle2, AlertTriangle, Search, Plus, Filter, 
  RefreshCw, Lock, ArrowUpRight, ArrowDownRight, Globe, Layers, Download, 
  Trash2, Eye, Edit3, Settings, ShieldAlert, Cpu, Check, HelpCircle, 
  FileText, Sliders, ChevronRight, Share2, Play, Award, AlertCircle, BarChart3,
  Gift, Tag, History, CheckSquare, XCircle, UserCheck, Briefcase, Star
} from 'lucide-react';
import { 
  SaasPlan, 
  SaasTenantProfile, 
  SaasBillingInvoice, 
  SaasAuditLog, 
  SaasGlobalMetrics,
  LicenseType,
  BillingMode
} from '../types';
import { SaasManagementService } from '../services/SaasManagementService';
import { formatCurrency } from '../utils';

interface SaasManagementCenterProps {
  onShowNotification?: (msg: string, type: 'success' | 'error') => void;
  onNavigate?: (view: string) => void;
  initialTab?: 'overview' | 'tenants' | 'plans' | 'licensing' | 'billing' | 'benefits' | 'audit' | 'test_suite';
}

export default function SaasManagementCenter({
  onShowNotification = () => {},
  onNavigate = () => {},
  initialTab
}: SaasManagementCenterProps) {
  // Main Navigation Tabs
  const [activeTab, setActiveTab] = useState<
    'overview' | 'tenants' | 'plans' | 'licensing' | 'billing' | 'benefits' | 'audit' | 'test_suite'
  >(initialTab || 'overview');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Core Data States
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [tenants, setTenants] = useState<SaasTenantProfile[]>([]);
  const [invoices, setInvoices] = useState<SaasBillingInvoice[]>([]);
  const [auditLogs, setAuditLogs] = useState<SaasAuditLog[]>([]);
  const [metrics, setMetrics] = useState<SaasGlobalMetrics | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [licenseTypeFilter, setLicenseTypeFilter] = useState<string>('all');
  const [billingModeFilter, setBillingModeFilter] = useState<string>('all');

  // Modals & Active Edit Selection
  const [selectedTenant, setSelectedTenant] = useState<SaasTenantProfile | null>(null);
  
  // Modal: Change Plan
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [targetPlanId, setTargetPlanId] = useState<string>('professional');

  // Modal: Change License
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [targetLicenseType, setTargetLicenseType] = useState<LicenseType>('commercial');
  const [customValueInput, setCustomValueInput] = useState<number>(500);
  const [customFrequencyInput, setCustomFrequencyInput] = useState<'monthly' | 'yearly' | 'one_time'>('monthly');
  const [customDiscountInput, setCustomDiscountInput] = useState<number>(0);
  const [customFeaturesText, setCustomFeaturesText] = useState<string>('SLA 15min\nAtendimento VIP');
  const [customNotesText, setCustomNotesText] = useState<string>('');

  // Modal: Change Billing
  const [showBillingModal, setShowBillingModal] = useState(false);
  const [targetBillingMode, setTargetBillingMode] = useState<BillingMode>('monthly');
  const [billingPriceInput, setBillingPriceInput] = useState<number>(199);
  const [billingDiscountInput, setBillingDiscountInput] = useState<number>(0);

  // Modal: New Tenant
  const [showNewTenantModal, setShowNewTenantModal] = useState(false);
  const [newTenantData, setNewTenantData] = useState({
    name: '',
    document: '',
    ownerName: '',
    ownerEmail: '',
    ownerPhone: '',
    planId: 'professional',
    licenseType: 'commercial' as LicenseType,
    billingMode: 'monthly' as BillingMode,
    appliedCoupon: ''
  });

  // Modal: Delete Tenant & Clean Fictitious
  const [tenantToDelete, setTenantToDelete] = useState<SaasTenantProfile | null>(null);
  const [showCleanFictitiousModal, setShowCleanFictitiousModal] = useState(false);

  // Test Suite Execution State
  const [testResults, setTestResults] = useState<any>(null);
  const [isTestRunning, setIsTestRunning] = useState(false);

  // AI Advisor State
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);

  // Load Data on Mount
  useEffect(() => {
    reloadAllData();
  }, []);

  const reloadAllData = () => {
    const p = SaasManagementService.getPlans();
    const t = SaasManagementService.getTenants();
    const inv = SaasManagementService.getInvoices();
    const logs = SaasManagementService.getAuditLogs();
    const met = SaasManagementService.calculateGlobalMetrics();

    setPlans(p);
    setTenants(t);
    setInvoices(inv);
    setAuditLogs(logs);
    setMetrics(met);
  };

  // Handlers for Tenant Deletion
  const handleConfirmDeleteTenant = () => {
    if (!tenantToDelete) return;
    const deleted = SaasManagementService.deleteTenant(tenantToDelete.id, 'admin_comercial');
    if (deleted) {
      onShowNotification(`Empresa ${tenantToDelete.name} foi removida com sucesso.`, 'success');
      reloadAllData();
    } else {
      onShowNotification('Erro ao remover empresa.', 'error');
    }
    setTenantToDelete(null);
  };

  const handleConfirmCleanFictitious = () => {
    const { deletedCount } = SaasManagementService.deleteFictitiousTenants('admin_comercial');
    if (deletedCount > 0) {
      onShowNotification(`Limpeza concluída! ${deletedCount} empresas fictícias/demo foram removidas.`, 'success');
      reloadAllData();
    } else {
      onShowNotification('Nenhuma empresa fictícia encontrada para remoção.', 'success');
    }
    setShowCleanFictitiousModal(false);
  };

  // Handlers for Independent Module Changes
  const handleOpenPlanModal = (tenant: SaasTenantProfile) => {
    setSelectedTenant(tenant);
    setTargetPlanId(tenant.planId);
    setShowPlanModal(true);
  };

  const handleSavePlanChange = () => {
    if (!selectedTenant) return;
    const res = SaasManagementService.changeTenantPlan(selectedTenant.id, targetPlanId, 'admin_comercial');
    if (res.success) {
      onShowNotification(res.message, 'success');
      setShowPlanModal(false);
      reloadAllData();
    } else {
      onShowNotification(res.message, 'error');
    }
  };

  const handleOpenLicenseModal = (tenant: SaasTenantProfile) => {
    setSelectedTenant(tenant);
    setTargetLicenseType(tenant.license.type || 'commercial');
    setCustomValueInput(tenant.license.customValue || 500);
    setCustomFrequencyInput(tenant.license.customFrequency || 'monthly');
    setCustomDiscountInput(tenant.license.customDiscountPercent || 0);
    setCustomFeaturesText(tenant.license.customExtraFeatures?.join('\n') || '');
    setCustomNotesText(tenant.license.notes || '');
    setShowLicenseModal(true);
  };

  const handleSaveLicenseChange = () => {
    if (!selectedTenant) return;
    const res = SaasManagementService.changeTenantLicense(
      selectedTenant.id,
      targetLicenseType,
      {
        customValue: customValueInput,
        customFrequency: customFrequencyInput,
        customDiscountPercent: customDiscountInput,
        customExtraFeatures: customFeaturesText.split('\n').filter(f => f.trim().length > 0),
        notes: customNotesText
      },
      'admin_comercial'
    );
    if (res.success) {
      onShowNotification(res.message, 'success');
      setShowLicenseModal(false);
      reloadAllData();
    } else {
      onShowNotification(res.message, 'error');
    }
  };

  const handleOpenBillingModal = (tenant: SaasTenantProfile) => {
    setSelectedTenant(tenant);
    setTargetBillingMode(tenant.billing.mode || 'monthly');
    setBillingPriceInput(tenant.billing.priceMonthly || 199);
    setBillingDiscountInput(tenant.billing.discountPercent || 0);
    setShowBillingModal(true);
  };

  const handleSaveBillingChange = () => {
    if (!selectedTenant) return;
    const res = SaasManagementService.changeTenantBilling(
      selectedTenant.id,
      targetBillingMode,
      {
        priceMonthly: billingPriceInput,
        discountPercent: billingDiscountInput
      },
      'admin_comercial'
    );
    if (res.success) {
      onShowNotification(res.message, 'success');
      setShowBillingModal(false);
      reloadAllData();
    } else {
      onShowNotification(res.message, 'error');
    }
  };

  const handleCreateTenantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenantData.name || !newTenantData.ownerEmail) {
      onShowNotification('Preencha o nome da empresa e o e-mail do responsável.', 'error');
      return;
    }

    const created = SaasManagementService.createTenant(newTenantData);
    onShowNotification(`Empresa ${created.name} cadastrada na Central Comercial!`, 'success');
    setShowNewTenantModal(false);
    setNewTenantData({
      name: '',
      document: '',
      ownerName: '',
      ownerEmail: '',
      ownerPhone: '',
      planId: 'professional',
      licenseType: 'commercial',
      billingMode: 'monthly',
      appliedCoupon: ''
    });
    reloadAllData();
  };

  const handleRunTestSuite = () => {
    setIsTestRunning(true);
    setTimeout(() => {
      const suiteResult = SaasManagementService.runValidationTestSuite();
      setTestResults(suiteResult);
      setIsTestRunning(false);
      if (suiteResult.allPassed) {
        onShowNotification('Todos os testes da Central Comercial foram validados com 100% de sucesso!', 'success');
      } else {
        onShowNotification('Alguns testes falharam na verificação. Verifique o relatório.', 'error');
      }
    }, 600);
  };

  const handleRunAiAnalysis = (tenantId: string) => {
    const analysis = SaasManagementService.runSaaSAdvisorAnalysis(tenantId);
    setAiAnalysis(analysis);
    onShowNotification('Análise da IA Comercial concluída!', 'success');
  };

  // Filter Tenants
  const filteredTenants = tenants.filter(t => {
    const query = searchQuery.toLowerCase();
    const matchesQuery = t.name.toLowerCase().includes(query) ||
                         t.document.includes(query) ||
                         t.ownerEmail.toLowerCase().includes(query);
    const matchesLicense = licenseTypeFilter === 'all' || t.license.type === licenseTypeFilter;
    const matchesBilling = billingModeFilter === 'all' || t.billing.mode === billingModeFilter;
    return matchesQuery && matchesLicense && matchesBilling;
  });

  return (
    <div className="space-y-6 text-slate-100 pb-16">
      {/* HEADER BANNER - CENTRAL COMERCIAL */}
      <div className="bg-gradient-to-r from-zinc-900 via-slate-900 to-indigo-950/80 border border-zinc-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" /> CENTRAL COMERCIAL & SISTEMA DE LICENCIAMENTO
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> PLANO • LICENÇA • COBRANÇA DESACOPLADOS
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              Gestão Comercial & Licenciamento Flexível
            </h1>
            <p className="text-zinc-400 text-sm mt-1 max-w-2xl">
              Administre planos, tipos de licença e modos de cobrança de forma 100% independente, com auditoria completa e suporte a clientes parceiros, uso interno e personalizações.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowNewTenantModal(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Nova Empresa (Tenant)
            </button>
            <button
              onClick={handleRunTestSuite}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm border border-zinc-700 transition-all flex items-center gap-2"
            >
              <CheckSquare className="w-4 h-4 text-emerald-400" /> Suite de Validação
            </button>
          </div>
        </div>
      </div>

      {/* BI METRICS ROW */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" /> Pagantes
            </p>
            <p className="text-xl font-bold text-white mt-1">{metrics.payingTenantsCount}</p>
            <span className="text-[10px] text-emerald-400 font-semibold">Comercial Ativo</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-purple-400" /> Parceiras
            </p>
            <p className="text-xl font-bold text-white mt-1">{metrics.partnerTenantsCount}</p>
            <span className="text-[10px] text-purple-400 font-semibold">Isenção Ativa</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-pink-400" /> Uso Interno
            </p>
            <p className="text-xl font-bold text-white mt-1">{metrics.internalTenantsCount}</p>
            <span className="text-[10px] text-pink-400 font-semibold">Sem Vencimento</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" /> Trials Ativos
            </p>
            <p className="text-xl font-bold text-white mt-1">{metrics.activeTrialTenantsCount}</p>
            <span className="text-[10px] text-amber-400 font-semibold">Demonstração</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-indigo-400" /> MRR Recorrente
            </p>
            <p className="text-xl font-bold text-indigo-300 mt-1">{formatCurrency(metrics.mrr)}</p>
            <span className="text-[10px] text-indigo-400 font-semibold">Faturamento Mês</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-cyan-400" /> ARR Projetado
            </p>
            <p className="text-xl font-bold text-cyan-300 mt-1">{formatCurrency(metrics.arr)}</p>
            <span className="text-[10px] text-cyan-400 font-semibold">Faturamento Ano</span>
          </div>

          <div className="bg-zinc-900/90 border border-zinc-800 p-4 rounded-xl col-span-2 md:col-span-1">
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-emerald-400" /> Conversão Trial
            </p>
            <p className="text-xl font-bold text-emerald-300 mt-1">{metrics.trialToPaidConversionRate}%</p>
            <span className="text-[10px] text-emerald-400 font-semibold">Taxa de Sucesso</span>
          </div>
        </div>
      )}

      {/* CENTRAL COMERCIAL NAVIGATION TABS */}
      <div className="flex border-b border-zinc-800 overflow-x-auto scrollbar-none gap-2 pb-1">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'overview'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <BarChart3 className="w-4 h-4" /> Visão Geral Comercial
        </button>

        <button
          onClick={() => setActiveTab('tenants')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'tenants'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <Building2 className="w-4 h-4" /> Empresas ({tenants.length})
        </button>

        <button
          onClick={() => setActiveTab('plans')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'plans'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <Layers className="w-4 h-4" /> Planos & Capacidades
        </button>

        <button
          onClick={() => setActiveTab('licensing')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'licensing'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <Key className="w-4 h-4" /> Licenças Independente
        </button>

        <button
          onClick={() => setActiveTab('billing')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'billing'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <CreditCard className="w-4 h-4" /> Cobranças & Modos
        </button>

        <button
          onClick={() => setActiveTab('benefits')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'benefits'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <Gift className="w-4 h-4" /> Benefícios & Descontos
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'audit'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <History className="w-4 h-4" /> Auditoria Comercial
        </button>

        <button
          onClick={() => setActiveTab('test_suite')}
          className={`px-4 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition-all flex items-center gap-2 ${
            activeTab === 'test_suite'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
          }`}
        >
          <CheckSquare className="w-4 h-4 text-emerald-400" /> Validação & Testes
        </button>
      </div>

      {/* TAB 1: VISÃO GERAL COMERCIAL */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-indigo-400" /> Distribuição de Licenças
              </h3>
              <p className="text-xs text-zinc-400">Total de licenças ativas agrupadas por modalidade:</p>
              {metrics && (
                <div className="space-y-2 pt-2">
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Comercial:</span>
                    <span className="font-bold text-emerald-400">{metrics.licensesByType.commercial || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Parceiro (Isenção):</span>
                    <span className="font-bold text-purple-400">{metrics.licensesByType.partner || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Uso Interno:</span>
                    <span className="font-bold text-pink-400">{metrics.licensesByType.internal || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Trial / Demonstração:</span>
                    <span className="font-bold text-amber-400">{metrics.licensesByType.trial || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5">
                    <span className="text-zinc-300">Personalizadas:</span>
                    <span className="font-bold text-cyan-400">{metrics.licensesByType.custom || 0}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" /> Modalidades de Cobrança
              </h3>
              <p className="text-xs text-zinc-400">Frequências e modos de cobrança ativos:</p>
              {metrics && (
                <div className="space-y-2 pt-2">
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Mensal:</span>
                    <span className="font-bold text-indigo-400">{metrics.billingsByMode.monthly || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Anual (Desconto):</span>
                    <span className="font-bold text-cyan-400">{metrics.billingsByMode.annual || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-zinc-800/60">
                    <span className="text-zinc-300">Gratuito / Isento:</span>
                    <span className="font-bold text-emerald-400">{metrics.billingsByMode.free || 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5">
                    <span className="text-zinc-300">Suspenso:</span>
                    <span className="font-bold text-red-400">{metrics.billingsByMode.suspended || 0}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" /> IA Comercial Preditiva
              </h3>
              <p className="text-xs text-zinc-400">Análise de utilização x licenciamento em tempo real.</p>
              <div className="p-3 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-2 text-xs">
                <p className="text-zinc-300">Selecione uma empresa na aba "Empresas" para rodar a auditoria preditiva com recomendação automatizada de upgrades de plano ou revisão de licença.</p>
                <button
                  onClick={() => setActiveTab('tenants')}
                  className="w-full py-1.5 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-semibold transition-all"
                >
                  Ir para Lista de Empresas
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMPRESAS (TENANTS) */}
      {activeTab === 'tenants' && (
        <div className="space-y-4">
          {/* SEARCH & FILTERS */}
          <div className="flex flex-col md:flex-row gap-3 justify-between items-center bg-zinc-900 p-4 rounded-xl border border-zinc-800">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome, CNPJ/CPF ou e-mail..."
                className="w-full pl-9 pr-4 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap gap-2 w-full md:w-auto items-center justify-end">
              <button
                type="button"
                onClick={() => setShowCleanFictitiousModal(true)}
                className="px-3 py-2 bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/80 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                title="Remover todas as empresas fictícias/demo de teste com 1 clique"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Limpar Fictícias ({tenants.filter(t => t.id.startsWith('tenant_')).length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNewTenantModal(true)}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Empresa</span>
              </button>

              <select
                value={licenseTypeFilter}
                onChange={e => setLicenseTypeFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todas as Licenças</option>
                <option value="commercial">Comercial</option>
                <option value="partner">Parceiro</option>
                <option value="internal">Uso Interno</option>
                <option value="trial">Trial</option>
                <option value="custom">Personalizada</option>
              </select>

              <select
                value={billingModeFilter}
                onChange={e => setBillingModeFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500"
              >
                <option value="all">Todos os Modos de Cobrança</option>
                <option value="monthly">Mensal</option>
                <option value="annual">Anual</option>
                <option value="free">Gratuito / Isento</option>
                <option value="suspended">Suspenso</option>
              </select>
            </div>
          </div>

          {/* TENANTS TABLE */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-zinc-300">
                <thead className="bg-zinc-950/80 text-zinc-400 uppercase font-semibold border-b border-zinc-800">
                  <tr>
                    <th className="p-4">Empresa (Tenant)</th>
                    <th className="p-4">Plano Contratado</th>
                    <th className="p-4">Tipo de Licença</th>
                    <th className="p-4">Modo de Cobrança</th>
                    <th className="p-4">Situação</th>
                    <th className="p-4 text-right">Ações Independentes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredTenants.map(t => {
                    const planObj = plans.find(p => p.id === t.planId);
                    return (
                      <tr key={t.id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-white text-sm">{t.name}</div>
                          <div className="text-[11px] text-zinc-400">{t.document} • {t.ownerEmail}</div>
                        </td>

                        <td className="p-4">
                          <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                            {planObj?.name || t.planId}
                          </span>
                        </td>

                        <td className="p-4">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 w-fit ${
                            t.license.type === 'partner'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : t.license.type === 'internal'
                              ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                              : t.license.type === 'trial'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : t.license.type === 'custom'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            <Key className="w-3 h-3" /> {t.license.type.toUpperCase()}
                          </span>
                        </td>

                        <td className="p-4">
                          <span className="text-zinc-300 font-medium">
                            {t.billing.mode === 'annual' ? 'Anual' : t.billing.mode === 'monthly' ? 'Mensal' : t.billing.mode === 'free' ? 'Gratuito / Isento' : 'Suspenso'}
                          </span>
                          {t.billing.discountPercent > 0 && (
                            <span className="ml-2 text-[10px] text-emerald-400">({t.billing.discountPercent}% OFF)</span>
                          )}
                        </td>

                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            t.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                          }`}>
                            {t.status.toUpperCase()}
                          </span>
                        </td>

                        <td className="p-4 text-right">
                          <div className="flex justify-end items-center gap-1.5">
                            <button
                              onClick={() => handleOpenPlanModal(t)}
                              title="Alterar Plano (Apenas Recursos)"
                              className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg text-[11px] font-semibold transition-all"
                            >
                              Plano
                            </button>
                            <button
                              onClick={() => handleOpenLicenseModal(t)}
                              title="Alterar Licença (Tipo/Termos)"
                              className="px-2.5 py-1 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/60 rounded-lg text-[11px] font-semibold transition-all"
                            >
                              Licença
                            </button>
                            <button
                              onClick={() => handleOpenBillingModal(t)}
                              title="Alterar Cobrança (Frequência/Valores)"
                              className="px-2.5 py-1 bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 rounded-lg text-[11px] font-semibold transition-all"
                            >
                              Cobrança
                            </button>
                            <button
                              onClick={() => handleRunAiAnalysis(t.id)}
                              title="Análise IA Comercial"
                              className="p-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg transition-all cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setTenantToDelete(t)}
                              title="Excluir Empresa (Tenant)"
                              className="p-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-lg transition-all cursor-pointer active:scale-95"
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
          </div>
        </div>
      )}

      {/* TAB 3: PLANOS & CAPACIDADES */}
      {activeTab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map(p => (
            <div key={p.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start">
                  <h3 className="text-xl font-bold text-white">{p.name}</h3>
                  {p.badge && (
                    <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-full text-[10px] font-bold">
                      {p.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 mt-1">{p.description}</p>

                <div className="my-4 pt-3 border-t border-zinc-800 space-y-2 text-xs">
                  <div className="flex justify-between text-zinc-300">
                    <span>Usuários Admin:</span>
                    <span className="font-bold text-white">{p.maxUsers}</span>
                  </div>
                  <div className="flex justify-between text-zinc-300">
                    <span>Técnicos em Campo:</span>
                    <span className="font-bold text-white">{p.maxTechs}</span>
                  </div>
                  <div className="flex justify-between text-zinc-300">
                    <span>Cota IA / Mês:</span>
                    <span className="font-bold text-amber-400">{p.aiMonthlyQuota.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-zinc-300">
                    <span>Armazenamento Nuvem:</span>
                    <span className="font-bold text-white">{p.storageLimitGb} GB</span>
                  </div>
                  <div className="flex justify-between text-zinc-300">
                    <span>Domínio Customizado:</span>
                    <span className="font-bold text-white">{p.customDomainAllowed ? 'Sim' : 'Não'}</span>
                  </div>
                  <div className="flex justify-between text-zinc-300">
                    <span>White Label:</span>
                    <span className="font-bold text-white">{p.whiteLabelAllowed ? 'Sim' : 'Não'}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase">Recursos Inclusos:</p>
                  <ul className="text-xs space-y-1 text-zinc-300">
                    {p.features.map((feat, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {feat}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-800 text-center">
                <p className="text-[10px] text-zinc-500 uppercase font-semibold">Valor de Referência Sugerido</p>
                <p className="text-lg font-extrabold text-indigo-300">{formatCurrency(p.priceMonthly || 0)} <span className="text-xs text-zinc-400">/mês</span></p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: LICENÇAS INDEPENDENTES */}
      {activeTab === 'licensing' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Key className="w-5 h-5 text-indigo-400" /> Gestão de Licenciamento Flexível
            </h3>
            <p className="text-xs text-zinc-400">
              O módulo de Licenciamento opera de forma independente dos Planos. Cada empresa possui uma única licença ativa que pode ser configurada como Comercial, Parceiro, Uso Interno, Desenvolvedor, Educacional, Demonstração ou Personalizada.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="bg-zinc-950/80 text-zinc-400 uppercase font-semibold border-b border-zinc-800">
                <tr>
                  <th className="p-4">Empresa</th>
                  <th className="p-4">Chave de Licença</th>
                  <th className="p-4">Modalidade</th>
                  <th className="p-4">Vencimento</th>
                  <th className="p-4">Regras Especiais</th>
                  <th className="p-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {tenants.map(t => (
                  <tr key={t.id} className="hover:bg-zinc-800/30">
                    <td className="p-4 font-bold text-white">{t.name}</td>
                    <td className="p-4 font-mono text-[11px] text-indigo-300">{t.license.licenseKey}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {t.license.type.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-zinc-400">
                      {t.license.expiresAt ? new Date(t.license.expiresAt).toLocaleDateString('pt-BR') : 'Sem Vencimento (Perpétua)'}
                    </td>
                    <td className="p-4">
                      {t.license.isChargesWaived && (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          Isenção de Cobrança
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenLicenseModal(t)}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition-all"
                      >
                        Gerenciar Licença
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: COBRANÇAS & MODOS */}
      {activeTab === 'billing' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" /> Módulo Independente de Cobrança
            </h3>
            <p className="text-xs text-zinc-400">
              O Módulo de Cobrança administra os aspectos financeiros (frequência, descontos, meio de pagamento) sem interferir nos recursos ou privilégios liberados pelo Plano da empresa.
            </p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="bg-zinc-950/80 text-zinc-400 uppercase font-semibold border-b border-zinc-800">
                <tr>
                  <th className="p-4">Empresa</th>
                  <th className="p-4">Modo de Cobrança</th>
                  <th className="p-4">Provedor</th>
                  <th className="p-4">Desconto Atual</th>
                  <th className="p-4">Status Financeiro</th>
                  <th className="p-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {tenants.map(t => (
                  <tr key={t.id} className="hover:bg-zinc-800/30">
                    <td className="p-4 font-bold text-white">{t.name}</td>
                    <td className="p-4 font-semibold text-emerald-400">{t.billing.mode.toUpperCase()}</td>
                    <td className="p-4 uppercase text-zinc-400">{t.billing.paymentProvider}</td>
                    <td className="p-4 text-zinc-300">{t.billing.discountPercent}% OFF</td>
                    <td className="p-4">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        t.billing.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {t.billing.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleOpenBillingModal(t)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition-all"
                      >
                        Configurar Cobrança
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: BENEFÍCIOS & DESCONTOS */}
      {activeTab === 'benefits' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-purple-400" /> Benefícios Personalizados
            </h3>
            <p className="text-xs text-zinc-400">Atribua pacotes de benefícios especiais para parceiros estratégicos ou licenças VIP sem alterar o código-fonte.</p>
            <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-2 text-xs">
              <p className="font-semibold text-purple-300">Benefícios Ativos Atualmente:</p>
              <ul className="space-y-1 text-zinc-400">
                <li>• Isenção Total de Taxas para Licença Parceiro</li>
                <li>• SLA Reduzido de 15 Minutos</li>
                <li>• Cota Extra de Chamadas de IA sem Custo</li>
              </ul>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-400" /> Cupons & Promoções
            </h3>
            <p className="text-xs text-zinc-400">Gerenciamento de cupons de desconto para contratação e renovação.</p>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-xs">
                <div>
                  <span className="font-bold text-emerald-400">START2026</span>
                  <p className="text-[11px] text-zinc-400">10% de desconto no Plano Anual</p>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full text-[10px] font-bold">Ativo</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-xs">
                <div>
                  <span className="font-bold text-emerald-400">TECHOS10</span>
                  <p className="text-[11px] text-zinc-400">10% OFF na Primeira Mensalidade</p>
                </div>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded-full text-[10px] font-bold">Ativo</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: AUDITORIA COMERCIAL */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-2">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-400" /> Histórico & Trilha de Auditoria
            </h3>
            <p className="text-xs text-zinc-400">Todas as alterações de Plano, Licença e Cobrança são registradas com data, hora, usuário e dados detalhados.</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="bg-zinc-950/80 text-zinc-400 uppercase font-semibold border-b border-zinc-800">
                <tr>
                  <th className="p-4">Data/Hora</th>
                  <th className="p-4">Empresa</th>
                  <th className="p-4">Ator</th>
                  <th className="p-4">Categoria</th>
                  <th className="p-4">Ação</th>
                  <th className="p-4">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {auditLogs.map(log => (
                  <tr key={log.id} className="hover:bg-zinc-800/30">
                    <td className="p-4 text-zinc-400 whitespace-nowrap">{new Date(log.timestamp).toLocaleString('pt-BR')}</td>
                    <td className="p-4 font-bold text-white">{log.tenantName}</td>
                    <td className="p-4 text-zinc-300">{log.actor}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                        {log.actionCategory || 'Geral'}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-emerald-400">{log.action}</td>
                    <td className="p-4 text-zinc-300 max-w-md">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: VALIDAÇÃO & SUITE DE TESTES */}
      {activeTab === 'test_suite' && (
        <div className="space-y-4">
          <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <CheckSquare className="w-5 h-5 text-emerald-400" /> Bateria de Testes Automatizada
                </h3>
                <p className="text-xs text-zinc-400">Valide em tempo real o desacoplamento de Planos, Licenças e Cobranças, regras de parceiro e logs de auditoria.</p>
              </div>

              <button
                onClick={handleRunTestSuite}
                disabled={isTestRunning}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2 disabled:opacity-50"
              >
                {isTestRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                {isTestRunning ? 'Executando Testes...' : 'Executar Validação'}
              </button>
            </div>
          </div>

          {testResults && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <span className="text-sm font-bold text-white">Resultado dos Testes Automatizados</span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  testResults.allPassed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-red-500/20 text-red-300'
                }`}>
                  {testResults.allPassed ? '✓ 100% APROVADO' : '✕ COM FALHAS'}
                </span>
              </div>

              <div className="space-y-3">
                {testResults.testResults.map((tr: any) => (
                  <div key={tr.id} className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">{tr.name}</span>
                      <span className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                        tr.passed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                      }`}>
                        {tr.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <p className="text-zinc-400">{tr.details}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: CHANGE PLAN */}
      {showPlanModal && selectedTenant && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">Alterar Plano — {selectedTenant.name}</h3>
            <p className="text-xs text-zinc-400">Esta alteração afeta apenas os limites e recursos do plano. A licença ({selectedTenant.license.type}) e o modo de cobrança ({selectedTenant.billing.mode}) são preservados.</p>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-300">Selecione o Novo Plano:</label>
              <select
                value={targetPlanId}
                onChange={e => setTargetPlanId(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                {plans.map(p => (
                  <option key={p.id} value={p.id}>{p.name} ({p.maxUsers} usuários, {p.maxTechs} techs)</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
              <button onClick={() => setShowPlanModal(false)} className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white">Cancelar</button>
              <button onClick={handleSavePlanChange} className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl">Salvar Alteração de Plano</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CHANGE LICENSE */}
      {showLicenseModal && selectedTenant && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-white">Gerenciar Licença — {selectedTenant.name}</h3>
            <p className="text-xs text-zinc-400">Defina o tipo e os privilégios da licença. Alterar a licença não modifica o plano nem a cobrança.</p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-zinc-300">Tipo de Licença:</label>
                <select
                  value={targetLicenseType}
                  onChange={e => setTargetLicenseType(e.target.value as LicenseType)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-white mt-1 focus:outline-none focus:border-indigo-500"
                >
                  <option value="commercial">Comercial</option>
                  <option value="partner">Parceiro (Isenção Total & Desbloqueio)</option>
                  <option value="internal">Uso Interno (Sem Vencimento)</option>
                  <option value="trial">Trial / Demonstração</option>
                  <option value="developer">Desenvolvedor</option>
                  <option value="educational">Educacional</option>
                  <option value="demo">Demo Comercial</option>
                  <option value="custom">Personalizada</option>
                </select>
              </div>

              {targetLicenseType === 'custom' && (
                <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-3 text-xs">
                  <p className="font-bold text-indigo-400">Configuração de Licença Personalizada:</p>
                  <div>
                    <label className="text-zinc-400">Valor Ajustado (R$):</label>
                    <input type="number" value={customValueInput} onChange={e => setCustomValueInput(Number(e.target.value))} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white mt-1" />
                  </div>
                  <div>
                    <label className="text-zinc-400">Recursos Extras (um por linha):</label>
                    <textarea value={customFeaturesText} onChange={e => setCustomFeaturesText(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-white mt-1 h-20" />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-zinc-300">Observações de Auditoria:</label>
                <input type="text" value={customNotesText} onChange={e => setCustomNotesText(e.target.value)} placeholder="Motivo da alteração..." className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-white mt-1" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
              <button onClick={() => setShowLicenseModal(false)} className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white">Cancelar</button>
              <button onClick={handleSaveLicenseChange} className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl">Salvar Licença</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CHANGE BILLING */}
      {showBillingModal && selectedTenant && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">Configurar Cobrança — {selectedTenant.name}</h3>
            <p className="text-xs text-zinc-400">Configure a modalidade financeira sem alterar os limites do plano.</p>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-zinc-300">Modo de Cobrança:</label>
                <select
                  value={targetBillingMode}
                  onChange={e => setTargetBillingMode(e.target.value as BillingMode)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-white mt-1"
                >
                  <option value="monthly">Mensal</option>
                  <option value="annual">Anual</option>
                  <option value="free">Gratuito / Isento</option>
                  <option value="suspended">Suspenso</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-300">Desconto (%):</label>
                <input type="number" value={billingDiscountInput} onChange={e => setBillingDiscountInput(Number(e.target.value))} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-white mt-1" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
              <button onClick={() => setShowBillingModal(false)} className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white">Cancelar</button>
              <button onClick={handleSaveBillingChange} className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl">Salvar Cobrança</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NEW TENANT */}
      {showNewTenantModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">Cadastrar Nova Empresa (Tenant)</h3>

            <form onSubmit={handleCreateTenantSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-zinc-300 font-semibold">Nome da Empresa:</label>
                <input type="text" value={newTenantData.name} onChange={e => setNewTenantData({ ...newTenantData, name: e.target.value })} required placeholder="Ex: ClimaFrio Refrigeração" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-white mt-1" />
              </div>

              <div>
                <label className="text-zinc-300 font-semibold">E-mail do Responsável:</label>
                <input type="email" value={newTenantData.ownerEmail} onChange={e => setNewTenantData({ ...newTenantData, ownerEmail: e.target.value })} required placeholder="contato@empresa.com.br" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-white mt-1" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-zinc-300 font-semibold">Plano Inicial:</label>
                  <select value={newTenantData.planId} onChange={e => setNewTenantData({ ...newTenantData, planId: e.target.value })} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-white mt-1">
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-zinc-300 font-semibold">Tipo de Licença:</label>
                  <select value={newTenantData.licenseType} onChange={e => setNewTenantData({ ...newTenantData, licenseType: e.target.value as LicenseType })} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-white mt-1">
                    <option value="commercial">Comercial</option>
                    <option value="partner">Parceiro</option>
                    <option value="internal">Uso Interno</option>
                    <option value="trial">Trial</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button type="button" onClick={() => setShowNewTenantModal(false)} className="px-4 py-2 font-semibold text-zinc-400 hover:text-white">Cancelar</button>
                <button type="submit" className="px-4 py-2 font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl">Cadastrar Empresa</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM SINGLE TENANT DELETION */}
      {tenantToDelete && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-500">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Confirmar Exclusão</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Tem certeza que deseja excluir a empresa <strong className="text-white">{tenantToDelete.name}</strong>?
            </p>
            <p className="text-[11px] text-zinc-400 bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
              CNPJ/CPF: {tenantToDelete.document}<br />
              Email: {tenantToDelete.ownerEmail}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTenantToDelete(null)}
                className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteTenant}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Empresa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRM CLEAN ALL FICTITIOUS TENANTS */}
      {showCleanFictitiousModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-500">
              <AlertTriangle className="w-6 h-6 shrink-0 text-amber-400" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Limpar Empresas Fictícias / Demo</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Esta ação irá remover todas as <strong className="text-amber-400 font-bold">{tenants.filter(t => t.id.startsWith('tenant_')).length} empresas de demonstração</strong> geradas para testes do sistema.
            </p>
            <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl text-xs text-emerald-300 space-y-1">
              <p className="font-bold flex items-center gap-1">
                <Check className="w-4 h-4 text-emerald-400" /> Empresas Reais Protegidas:
              </p>
              <p className="text-[11px] text-zinc-400">
                Empresas reais (como M&M Eletro Refrigeração e empresas cadastradas manualmente) <strong>não serão afetadas</strong>.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCleanFictitiousModal(false)}
                className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmCleanFictitious}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Confirmar Limpeza
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
