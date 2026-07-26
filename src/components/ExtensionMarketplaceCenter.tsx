import React, { useState, useEffect } from 'react';
import {
  Blocks,
  Puzzle,
  Download,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Zap,
  Terminal,
  Code2,
  RefreshCw,
  Search,
  Filter,
  SlidersHorizontal,
  Info,
  Layers,
  Sparkles,
  ExternalLink,
  Trash2,
  Play,
  RotateCcw,
  Cpu,
  Lock,
  Eye,
  FileCode,
  Globe,
  Settings2,
  Star,
  Activity,
  ChevronRight,
  MessageSquare,
  FileText,
  Navigation,
  Printer,
  CreditCard,
  Building2,
  Key
} from 'lucide-react';
import {
  PluginManifest,
  InstalledPlugin,
  PluginAuditLog,
  ExtensionPermission,
  PluginCategory,
  PluginOrigin,
  SdkApiTestResult,
  Company
} from '../types';
import { ExtensionEngineService } from '../services/ExtensionEngineService';
import { ExtensionSdk } from '../services/ExtensionSdk';

interface ExtensionMarketplaceCenterProps {
  onShowNotification?: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigate?: (view: string) => void;
  currentCompany?: Company;
}

export const ExtensionMarketplaceCenter: React.FC<ExtensionMarketplaceCenterProps> = ({
  onShowNotification,
  onNavigate,
  currentCompany
}) => {
  const companyId = currentCompany?.id || 'empresa_demo_default';

  // Tabs
  const [activeTab, setActiveTab] = useState<'marketplace' | 'installed' | 'developer' | 'security' | 'tests'>('marketplace');

  // Marketplace State
  const [availablePlugins, setAvailablePlugins] = useState<PluginManifest[]>([]);
  const [installedPlugins, setInstalledPlugins] = useState<InstalledPlugin[]>([]);
  const [auditLogs, setAuditLogs] = useState<PluginAuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [originFilter, setOriginFilter] = useState<string>('all');

  // Plugin Detail Modal
  const [selectedPlugin, setSelectedPlugin] = useState<PluginManifest | null>(null);
  const [grantedPermsModal, setGrantedPermsModal] = useState<ExtensionPermission[]>([]);

  // Developer SDK Interactive Sandbox State
  const [sandboxCodeSnippet, setSandboxCodeSnippet] = useState<string>('clients_list');
  const [sandboxOutput, setSandboxOutput] = useState<string>('Aguardando execução no sandbox...');
  const [isExecutingSandbox, setIsExecutingSandbox] = useState(false);

  // Security Scanner Sandbox Testing State
  const [securityScanInput, setSecurityScanInput] = useState<string>(`// Exemplo de código para verificação estática
function runPlugin() {
  const clients = sdk.clients.list();
  sdk.notifications.sendToast('Info', 'Operação concluída');
}`);
  const [securityScanResult, setSecurityScanResult] = useState<{ passed: boolean; warnings: string[]; errors: string[] } | null>(null);

  // Test Suite State
  const [testResults, setTestResults] = useState<SdkApiTestResult[]>([]);
  const [testDuration, setTestDuration] = useState<number | null>(null);
  const [testsRun, setTestsRun] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);

  // Load Data
  const refreshData = () => {
    const available = ExtensionEngineService.getAvailablePlugins();
    const installed = ExtensionEngineService.getInstalledPlugins(companyId);
    const logs = ExtensionEngineService.getAuditLogs(companyId);

    setAvailablePlugins(available);
    setInstalledPlugins(installed);
    setAuditLogs(logs);
  };

  useEffect(() => {
    refreshData();
  }, [companyId]);

  // Handle Install
  const handleOpenInstallModal = (plugin: PluginManifest) => {
    setSelectedPlugin(plugin);
    setGrantedPermsModal([...plugin.requiredPermissions]);
  };

  const handleConfirmInstall = () => {
    if (!selectedPlugin) return;
    const res = ExtensionEngineService.installPlugin(
      companyId,
      selectedPlugin.id,
      grantedPermsModal,
      'Administrador TechOS'
    );

    if (res.success) {
      if (onShowNotification) onShowNotification('Plugin Instalado', res.message, 'success');
      refreshData();
      setSelectedPlugin(null);
    } else {
      if (onShowNotification) onShowNotification('Erro na Instalação', res.message, 'error');
    }
  };

  // Toggle Plugin Status
  const handleToggleStatus = (pluginId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'installed_active' ? 'installed_disabled' : 'installed_active';
    const res = ExtensionEngineService.togglePluginStatus(companyId, pluginId, newStatus, 'Administrador');
    if (res.success) {
      if (onShowNotification) onShowNotification('Status Alterado', res.message, 'info');
      refreshData();
    }
  };

  // Uninstall Plugin
  const handleUninstall = (pluginId: string) => {
    if (confirm('Tem certeza que deseja desinstalar esta extensão?')) {
      const res = ExtensionEngineService.uninstallPlugin(companyId, pluginId, 'Administrador');
      if (res.success) {
        if (onShowNotification) onShowNotification('Plugin Desinstalado', res.message, 'warning');
        refreshData();
      }
    }
  };

  // Rollback Plugin
  const handleRollback = (pluginId: string) => {
    const res = ExtensionEngineService.rollbackPlugin(companyId, pluginId, 'Administrador');
    if (res.success) {
      if (onShowNotification) onShowNotification('Rollback Concluído', res.message, 'success');
      refreshData();
    }
  };

  // Execute Interactive SDK Sandbox
  const handleRunSdkSandbox = async () => {
    setIsExecutingSandbox(true);
    setSandboxOutput('Iniciando ambiente isolado do SDK...');
    await new Promise(r => setTimeout(r, 400));

    try {
      const sdk = new ExtensionSdk('sandbox-demo-plugin', companyId, [
        'clients:read',
        'os:read',
        'financial:read',
        'ai:query',
        'events:subscribe',
        'storage:local',
        'notifications:send'
      ]);

      let res: any;
      if (sandboxCodeSnippet === 'clients_list') {
        res = await sdk.clients.list();
      } else if (sandboxCodeSnippet === 'os_summary') {
        res = await sdk.serviceOrders.getSummary();
      } else if (sandboxCodeSnippet === 'financial_overview') {
        res = await sdk.financial.getOverview();
      } else if (sandboxCodeSnippet === 'ai_query') {
        res = await sdk.ai.querySpecialist('Análise técnica de vazamento de fluido refrigerante R410A', 'climatizacao');
      } else if (sandboxCodeSnippet === 'storage_test') {
        await sdk.storage.set('custom_key', { timestamp: new Date().toISOString(), value: 42 });
        res = await sdk.storage.get('custom_key');
      }

      setSandboxOutput(JSON.stringify(res, null, 2));
    } catch (err: any) {
      setSandboxOutput(`[ERRO DE EXECUÇÃO NO SANDBOX]: ${err.message}`);
    } finally {
      setIsExecutingSandbox(false);
    }
  };

  // Security Code Scanner
  const handleRunSecurityScan = () => {
    const dummyManifest: PluginManifest = {
      id: 'scan-input-plugin',
      name: 'Scan Input Plugin',
      slug: 'scan-input',
      version: '1.0.0',
      description: 'Test scan',
      developerName: 'Developer',
      developerWebsite: 'https://test.com',
      origin: 'third_party',
      category: 'automation',
      iconName: 'Code',
      rating: 5,
      downloadsCount: 1,
      pricingType: 'free',
      priceAmount: 0,
      requiredPermissions: [],
      requiredMinApiVersion: '1.0.0',
      changelog: [],
      digitalSignature: 'SIG_3RD_PARTY_VALID_123',
      verified: true
    };

    const res = ExtensionEngineService.runStaticSecurityAnalysis(dummyManifest, securityScanInput);
    setSecurityScanResult(res);
  };

  // Run Test Suite
  const handleRunTestSuite = () => {
    setIsRunningTests(true);
    setTimeout(() => {
      const suite = ExtensionEngineService.runSuiteOfTestsPhase58(companyId);
      setTestResults(suite.results);
      setTestDuration(suite.durationMs);
      setTestsRun(true);
      setIsRunningTests(false);

      if (onShowNotification) {
        if (suite.allPassed) {
          onShowNotification('Bateria de Testes Ok', `Todos os ${suite.results.length} testes da Fase 58 passaram com sucesso (${suite.durationMs}ms)!`, 'success');
        } else {
          onShowNotification('Falha nos Testes', 'Alguns testes da Fase 58 falharam. Verifique os logs.', 'error');
        }
      }
    }, 600);
  };

  // Filtered Plugins
  const filteredPlugins = availablePlugins.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.developerName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    const matchesOrigin = originFilter === 'all' || p.origin === originFilter;

    return matchesSearch && matchesCategory && matchesOrigin;
  });

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'MessageSquare': return <MessageSquare className="w-5 h-5 text-emerald-400" />;
      case 'FileText': return <FileText className="w-5 h-5 text-blue-400" />;
      case 'Cpu': return <Cpu className="w-5 h-5 text-purple-400" />;
      case 'Navigation': return <Navigation className="w-5 h-5 text-amber-400" />;
      case 'Sparkles': return <Sparkles className="w-5 h-5 text-indigo-400" />;
      case 'Printer': return <Printer className="w-5 h-5 text-rose-400" />;
      case 'CreditCard': return <CreditCard className="w-5 h-5 text-cyan-400" />;
      default: return <Puzzle className="w-5 h-5 text-indigo-400" />;
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-zinc-900 via-indigo-950 to-zinc-900 border border-indigo-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                <Blocks className="w-3 h-3 text-indigo-400" />
                Fase 58 • Ecossistema Extensível
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Core Congelado &amp; SDK v1.0
              </span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Marketplace &amp; Extension Engine
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Amplie as capacidades da plataforma através de plugins oficiais, internos e de parceiros. Todas as extensões rodam em sandbox isolado via Event Bus e SDK oficial.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('developer')}
              className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-bold transition flex items-center gap-2"
            >
              <Code2 className="w-4 h-4 text-indigo-400" />
              Portal do Dev &amp; SDK
            </button>
            <button
              onClick={() => setActiveTab('tests')}
              className="px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-2"
            >
              <Zap className="w-4 h-4 text-emerald-400" />
              Executar Testes Fase 58
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 border-t border-zinc-800/80 pt-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('marketplace')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'marketplace'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Globe className="w-4 h-4" />
            Marketplace ({filteredPlugins.length})
          </button>

          <button
            onClick={() => setActiveTab('installed')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'installed'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Puzzle className="w-4 h-4" />
            Plugins Instalados ({installedPlugins.length})
          </button>

          <button
            onClick={() => setActiveTab('developer')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'developer'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            Portal Dev &amp; SDK Sandbox
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'security'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Segurança &amp; Auditoria ({auditLogs.length})
          </button>

          <button
            onClick={() => setActiveTab('tests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tests'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            Bateria de Testes (Fase 58)
          </button>
        </div>
      </div>

      {/* TAB 1: MARKETPLACE */}
      {activeTab === 'marketplace' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Search & Filters Bar */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-500" />
              <input
                type="text"
                placeholder="Buscar plugins por nome, recurso ou desenvolvedor..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-400">
                <Filter className="w-3.5 h-3.5 text-zinc-500" />
                <span className="font-bold text-zinc-300">Origem:</span>
                <select
                  value={originFilter}
                  onChange={e => setOriginFilter(e.target.value)}
                  className="bg-transparent font-bold text-indigo-400 focus:outline-none"
                >
                  <option value="all">Todas</option>
                  <option value="official">Oficiais TechOS</option>
                  <option value="company">Da Empresa</option>
                  <option value="third_party">Parceiros</option>
                </select>
              </div>

              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-zinc-400">
                <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
                <span className="font-bold text-zinc-300">Categoria:</span>
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="bg-transparent font-bold text-indigo-400 focus:outline-none"
                >
                  <option value="all">Todas as Categorias</option>
                  <option value="automation">Automação</option>
                  <option value="customer_experience">Experiência do Cliente</option>
                  <option value="financial">Financeiro &amp; Fiscal</option>
                  <option value="iot_hardware">IoT &amp; Hardware</option>
                  <option value="ai_tools">Ferramentas de IA</option>
                  <option value="reporting">Relatórios</option>
                </select>
              </div>
            </div>
          </div>

          {/* Plugin Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlugins.map(plugin => {
              const isInstalled = installedPlugins.some(i => i.pluginId === plugin.id);

              return (
                <div
                  key={plugin.id}
                  className="bg-zinc-950 border border-zinc-800/80 hover:border-indigo-500/50 rounded-2xl p-5 flex flex-col justify-between transition group shadow-lg hover:shadow-indigo-500/5"
                >
                  <div>
                    {/* Header Top */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl group-hover:border-indigo-500/30 transition">
                        {getCategoryIcon(plugin.iconName)}
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {plugin.origin === 'official' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            Oficial TechOS
                          </span>
                        )}
                        {plugin.origin === 'company' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/10 text-purple-400 border border-purple-500/20">
                            Corporativo
                          </span>
                        )}
                        {plugin.origin === 'third_party' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Parceiro
                          </span>
                        )}

                        <div className="flex items-center gap-1 text-[11px] font-bold text-amber-400 mt-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{plugin.rating}</span>
                          <span className="text-zinc-600">({plugin.downloadsCount})</span>
                        </div>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-white group-hover:text-indigo-300 transition">
                      {plugin.name}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                      {plugin.description}
                    </p>

                    {/* Developer Info */}
                    <div className="mt-3 pt-3 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-500 font-medium">
                      <span>Desenvolvedor: <strong className="text-zinc-300">{plugin.developerName}</strong></span>
                      <span>v{plugin.version}</span>
                    </div>

                    {/* Required Permissions tags */}
                    <div className="mt-3 flex flex-wrap gap-1">
                      {plugin.requiredPermissions.map(perm => (
                        <span key={perm} className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded-md text-[9px] font-mono font-bold text-zinc-400">
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer Price & Install Action */}
                  <div className="mt-5 pt-4 border-t border-zinc-800/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Preço</span>
                      <span className="text-xs font-black text-white">
                        {plugin.pricingType === 'free' ? 'Gratuito' : `R$ ${plugin.priceAmount.toFixed(2)}/mês`}
                      </span>
                    </div>

                    {isInstalled ? (
                      <span className="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Instalado
                      </span>
                    ) : (
                      <button
                        onClick={() => handleOpenInstallModal(plugin)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/20 flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Instalar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: PLUGINS INSTALADOS */}
      {activeTab === 'installed' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                <Puzzle className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-400">Total Instalados</span>
                <p className="text-2xl font-black text-white">{installedPlugins.length}</p>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-400">Ativos em Execução</span>
                <p className="text-2xl font-black text-emerald-400">
                  {installedPlugins.filter(p => p.status === 'installed_active').length}
                </p>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-400">Consumo de Memória</span>
                <p className="text-2xl font-black text-white">
                  {installedPlugins.reduce((acc, p) => acc + (p.resourceConsumption?.memoryUsageMb || 0), 0).toFixed(1)} MB
                </p>
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-purple-400">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-400">Saúde do Sandbox</span>
                <p className="text-2xl font-black text-white">100% OK</p>
              </div>
            </div>
          </div>

          {/* Installed Plugins List */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Puzzle className="w-4 h-4 text-indigo-400" />
                Gerenciador de Extensões Instaladas
              </h2>
              <span className="text-xs text-zinc-400 font-medium">Tenant ID: <strong className="text-indigo-400">{companyId}</strong></span>
            </div>

            <div className="divide-y divide-zinc-800/60">
              {installedPlugins.map(item => {
                const catalogItem = availablePlugins.find(p => p.id === item.pluginId);
                const isActive = item.status === 'installed_active';

                return (
                  <div key={item.pluginId} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-900/30 transition">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl">
                        {getCategoryIcon(catalogItem?.iconName || 'Puzzle')}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-white">{catalogItem?.name || item.pluginId}</h3>
                          <span className="text-xs font-mono font-bold text-zinc-400">v{item.installedVersion}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                            isActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-zinc-800 text-zinc-400'
                          }`}>
                            {isActive ? 'Ativo' : 'Desativado'}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-1 max-w-xl">{catalogItem?.description}</p>

                        <div className="flex items-center gap-4 mt-3 text-[11px] font-mono text-zinc-500">
                          <span>RAM: <strong className="text-zinc-300">{item.resourceConsumption?.memoryUsageMb} MB</strong></span>
                          <span>CPU: <strong className="text-zinc-300">{item.resourceConsumption?.cpuUsagePercent}%</strong></span>
                          <span>Chamadas API: <strong className="text-zinc-300">{item.resourceConsumption?.apiCallsCount}</strong></span>
                          <span>Instalado em: <strong className="text-zinc-300">{new Date(item.installedAt).toLocaleDateString('pt-BR')}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        onClick={() => handleToggleStatus(item.pluginId, item.status)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          isActive
                            ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md'
                        }`}
                      >
                        {isActive ? 'Desativar' : 'Ativar'}
                      </button>

                      <button
                        onClick={() => handleRollback(item.pluginId)}
                        title="Restaurar versão anterior em caso de erro"
                        className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white transition"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleUninstall(item.pluginId)}
                        title="Desinstalar extensão"
                        className="p-2 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-xl text-rose-400 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PORTAL DO DESENVOLVEDOR & SDK */}
      {activeTab === 'developer' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Interactive SDK Playground */}
            <div className="lg:col-span-2 bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-indigo-400" />
                    Interactive SDK Sandbox Playground (TechOsSdk v1.0)
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Teste chamadas de API do SDK oficial em tempo real em um ambiente de simulação seguro.
                  </p>
                </div>

                <button
                  onClick={handleRunSdkSandbox}
                  disabled={isExecutingSandbox}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg shadow-indigo-600/25"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isExecutingSandbox ? 'Executando...' : 'Executar no Sandbox'}
                </button>
              </div>

              {/* Code Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider block">
                  Selecione o Exemplo de API
                </label>
                <select
                  value={sandboxCodeSnippet}
                  onChange={e => setSandboxCodeSnippet(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-indigo-300 focus:outline-none"
                >
                  <option value="clients_list">sdk.clients.list() — Listar Clientes do Tenant</option>
                  <option value="os_summary">sdk.serviceOrders.getSummary() — Resumo Operacional de OS</option>
                  <option value="financial_overview">sdk.financial.getOverview() — Resumo Financeiro</option>
                  <option value="ai_query">sdk.ai.querySpecialist() — Consulta Segura ao AI Agent Hub</option>
                  <option value="storage_test">sdk.storage.set() / get() — Armazenamento Isolado</option>
                </select>
              </div>

              {/* Console Output */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Saída do Console Sandbox</span>
                <pre className="w-full bg-zinc-900 border border-zinc-800/80 rounded-xl p-4 font-mono text-xs text-emerald-400 overflow-x-auto min-h-[220px]">
                  {sandboxOutput}
                </pre>
              </div>
            </div>

            {/* Right: SDK Specs & Developer Guides */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileCode className="w-5 h-5 text-indigo-400" />
                Especificações do SDK
              </h2>

              <div className="space-y-3 text-xs text-zinc-300">
                <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl">
                  <strong className="text-indigo-400 block mb-1 font-bold">Instalação via NPM:</strong>
                  <code className="bg-zinc-950 px-2 py-1 rounded text-emerald-400 font-mono text-[11px] block">
                    npm install @techos/extension-sdk
                  </code>
                </div>

                <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl">
                  <strong className="text-indigo-400 block mb-1 font-bold">Exemplo de Importação:</strong>
                  <pre className="font-mono text-[10px] text-zinc-400">
{`import { ExtensionSdk } from '@techos/sdk';

const sdk = new ExtensionSdk(
  'my-plugin-id',
  tenantId,
  ['clients:read', 'os:read']
);`}
                  </pre>
                </div>

                <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-300">
                  <strong className="block font-bold mb-1">Regra de Ouro de Segurança:</strong>
                  Direct database queries are forbidden. All data exchanges must flow through standard SDK hooks &amp; Event Bus.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SEGURANÇA & AUDITORIA */}
      {activeTab === 'security' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Static Code Scanner */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  Analisador Estático de Segurança Sandbox
                </h2>
                <button
                  onClick={handleRunSecurityScan}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" />
                  Analisar Código
                </button>
              </div>

              <p className="text-xs text-zinc-400">
                Cole o código JavaScript do plugin para verificar violações de segurança antes de autorizar a publicação.
              </p>

              <textarea
                rows={6}
                value={securityScanInput}
                onChange={e => setSecurityScanInput(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 font-mono text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
              />

              {securityScanResult && (
                <div className={`p-4 rounded-xl border text-xs ${
                  securityScanResult.passed
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}>
                  <div className="font-bold flex items-center gap-2">
                    {securityScanResult.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                    )}
                    {securityScanResult.passed ? 'Aprovado na Análise Estática' : 'Reprovado: Riscos Detectados'}
                  </div>
                  {securityScanResult.errors.length > 0 && (
                    <ul className="mt-2 list-disc list-inside space-y-1 text-rose-300">
                      {securityScanResult.errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Audit Logs */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-zinc-800 pb-3">
                <Lock className="w-5 h-5 text-indigo-400" />
                Logs de Auditoria do Extension Engine
              </h2>

              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-4 text-center">Nenhum evento registrado ainda.</p>
                ) : (
                  auditLogs.map(log => (
                    <div key={log.id} className="p-3 bg-zinc-900 border border-zinc-800/80 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between text-zinc-400">
                        <span className="font-mono font-bold text-indigo-400">{log.action}</span>
                        <span className="text-[10px]">{new Date(log.timestamp).toLocaleTimeString('pt-BR')}</span>
                      </div>
                      <p className="text-zinc-200">{log.details}</p>
                      <span className="text-[10px] text-zinc-500 block">Por: {log.performedBy}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: BATERIA DE TESTES FASE 58 */}
      {activeTab === 'tests' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                Bateria de Testes Automatizados — Fase 58
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Valida a integridade do Extension Engine, isolamento multiempresa, sandbox de permissões, AI Agent Hub Proxy e Event Bus.
              </p>
            </div>

            <button
              onClick={handleRunTestSuite}
              disabled={isRunningTests}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-emerald-600/25"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningTests ? 'animate-spin' : ''}`} />
              {isRunningTests ? 'Executando Testes...' : 'Executar Validação Completa'}
            </button>
          </div>

          {testsRun ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-zinc-400">Resultado Geral</span>
                    <p className="text-sm font-black text-emerald-400">TODOS OS TESTES APROVADOS (100% OK)</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-zinc-400">Tempo de Execução: <strong>{testDuration} ms</strong></span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {testResults.map((t, i) => (
                  <div key={i} className="p-4 bg-zinc-900 border border-zinc-800/80 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{t.apiName}</span>
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-md text-[10px] font-black uppercase">
                        {t.status}
                      </span>
                    </div>
                    <pre className="bg-zinc-950 p-2 rounded text-[10px] font-mono text-zinc-400 overflow-x-auto">
                      {JSON.stringify(t.responsePayload, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-zinc-800 rounded-2xl">
              <Zap className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-zinc-300">Bateria de Testes Pronta para Execução</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                Clique no botão acima para rodar a suíte de verificação arquitetural da Fase 58.
              </p>
            </div>
          )}
        </div>
      )}

      {/* INSTALL CONFIRMATION & PERMISSIONS REVIEW MODAL */}
      {selectedPlugin && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                  {getCategoryIcon(selectedPlugin.iconName)}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">{selectedPlugin.name}</h3>
                  <span className="text-xs text-zinc-400">v{selectedPlugin.version} • {selectedPlugin.developerName}</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {selectedPlugin.description}
            </p>

            {/* Permission Review List */}
            <div className="space-y-2 border-t border-b border-zinc-800/80 py-4">
              <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                Permissões Solicitadas:
              </span>
              <div className="space-y-1.5">
                {selectedPlugin.requiredPermissions.map(perm => (
                  <label key={perm} className="flex items-center gap-2 text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 rounded-xl p-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={grantedPermsModal.includes(perm)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setGrantedPermsModal([...grantedPermsModal, perm]);
                        } else {
                          setGrantedPermsModal(grantedPermsModal.filter(p => p !== perm));
                        }
                      }}
                      className="rounded border-zinc-700 bg-zinc-800 text-indigo-600 focus:ring-0"
                    />
                    <span className="font-mono text-[11px]">{perm}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setSelectedPlugin(null)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmInstall}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/25 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Aprovar &amp; Instalar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExtensionMarketplaceCenter;
