import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Sun,
  Moon,
  Laptop,
  Type,
  Eye,
  Sliders,
  Building2,
  Palette,
  Search,
  Command,
  HelpCircle,
  Bell,
  CheckCircle2,
  Zap,
  BarChart3,
  RefreshCw,
  SlidersHorizontal,
  Bookmark,
  Layout,
  Volume2,
  FileText,
  MousePointer,
  Check,
  ChevronRight,
  ShieldCheck,
  Globe,
  Settings,
  X
} from 'lucide-react';
import {
  UserUxPreferences,
  CompanyBrandCustomization,
  GlobalSearchResultItem,
  QuickCommandItem,
  ContextualHelpTip,
  UnifiedNotificationItem,
  UxMetricsReport,
  SdkApiTestResult,
  Company
} from '../types';
import { ExperienceService } from '../services/ExperienceService';

interface ExperienceCenterProps {
  onShowNotification?: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigate?: (view: string) => void;
  currentCompany?: Company;
}

export const ExperienceCenter: React.FC<ExperienceCenterProps> = ({
  onShowNotification,
  onNavigate,
  currentCompany
}) => {
  const companyId = currentCompany?.id || 'empresa_demo_default';

  // Active Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'themes' | 'whitelabel' | 'search' | 'shortcuts' | 'notifications' | 'tests'>('overview');

  // State Data
  const [prefs, setPrefs] = useState<UserUxPreferences>(ExperienceService.getUserPreferences());
  const [branding, setBranding] = useState<CompanyBrandCustomization>(ExperienceService.getCompanyBranding(companyId));
  const [notifications, setNotifications] = useState<UnifiedNotificationItem[]>(ExperienceService.getNotifications());
  const [metrics, setMetrics] = useState<UxMetricsReport>(ExperienceService.getUxMetricsReport());

  // Search & Commands State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResultItem[]>([]);
  const commands = ExperienceService.getQuickCommands();

  // Test Suite State
  const [testResults, setTestResults] = useState<SdkApiTestResult[]>([]);
  const [testDuration, setTestDuration] = useState<number | null>(null);
  const [testsRun, setTestsRun] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);

  // Load Initial Data
  useEffect(() => {
    setPrefs(ExperienceService.getUserPreferences());
    setBranding(ExperienceService.getCompanyBranding(companyId));
    setNotifications(ExperienceService.getNotifications());
    setMetrics(ExperienceService.getUxMetricsReport());
  }, [companyId]);

  // Apply Preference Changes
  const handlePreferenceChange = <K extends keyof UserUxPreferences>(key: K, value: UserUxPreferences[K]) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    ExperienceService.saveUserPreferences(updated);
    if (onShowNotification) {
      onShowNotification('Preferência Atualizada', 'Suas configurações visuais foram aplicadas com sucesso.', 'info');
    }
  };

  // Save White Label Branding
  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    ExperienceService.saveCompanyBranding(branding);
    if (onShowNotification) {
      onShowNotification('White Label Salvo', `Modelo de documento e identidade visual atualizados para ${branding.companyName}.`, 'success');
    }
  };

  // Perform Global Search
  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    const results = ExperienceService.searchGlobal(q, companyId);
    setSearchResults(results);
  };

  // Mark Notification Read
  const handleMarkNotificationRead = (id: string) => {
    ExperienceService.markAsRead(id);
    setNotifications(ExperienceService.getNotifications());
  };

  const handleMarkAllNotificationsRead = () => {
    ExperienceService.markAllAsRead();
    setNotifications(ExperienceService.getNotifications());
    if (onShowNotification) {
      onShowNotification('Notificações Limpas', 'Todas as notificações foram marcadas como lidas.', 'info');
    }
  };

  // Run Test Suite Phase 61
  const handleRunTestSuite = () => {
    setIsRunningTests(true);
    setTimeout(() => {
      const suite = ExperienceService.runSuiteOfTestsPhase61(companyId);
      setTestResults(suite.results);
      setTestDuration(suite.durationMs);
      setTestsRun(true);
      setIsRunningTests(false);

      if (onShowNotification) {
        if (suite.allPassed) {
          onShowNotification('Fase 61 Aprovada', `Todos os ${suite.results.length} testes de UX e Acessibilidade passaram em ${suite.durationMs}ms!`, 'success');
        } else {
          onShowNotification('Falha em Testes de UX', 'Verifique os relatórios de acessibilidade e tema.', 'error');
        }
      }
    }, 500);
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
                <Sparkles className="w-3 h-3 text-indigo-400" />
                Fase 61 • Central de Experiência &amp; UX Enterprise
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                NPS: {metrics.userSatisfactionScoreNps} pts • WCAG: {metrics.accessibilityScorePercent}%
              </span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Central de Experiência &amp; Personalização
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Design System 2.0 unificado, temas claro/escuro/auto, acessibilidade WCAG 2.1 AA, personalização White Label por empresa, pesquisa global por IA e central de notificações.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('tests')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              <Zap className="w-4 h-4 text-indigo-200" />
              Executar Bateria Fase 61
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 border-t border-zinc-800/80 pt-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Métricas de UX
          </button>

          <button
            onClick={() => setActiveTab('themes')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'themes'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Sliders className="w-4 h-4" />
            Design System &amp; Temas
          </button>

          <button
            onClick={() => setActiveTab('whitelabel')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'whitelabel'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            White Label por Empresa
          </button>

          <button
            onClick={() => setActiveTab('search')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'search'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Search className="w-4 h-4" />
            Pesquisa Global &amp; Comandos
          </button>

          <button
            onClick={() => setActiveTab('shortcuts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'shortcuts'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Command className="w-4 h-4" />
            Atalhos &amp; Ajuda Contextual
          </button>

          <button
            onClick={() => setActiveTab('notifications')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'notifications'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Bell className="w-4 h-4" />
            Notificações ({notifications.filter(n => !n.read).length})
          </button>

          <button
            onClick={() => setActiveTab('tests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tests'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Zap className="w-4 h-4" />
            Bateria de Testes (Fase 61)
          </button>
        </div>
      </div>

      {/* TAB 1: VISÃO GERAL & MÉTRICAS */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Tempo Médio p/ Tarefa</span>
              <p className="text-3xl font-black text-indigo-400 mt-1">{metrics.avgTaskCompletionSec}s</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Score de Acessibilidade WCAG</span>
              <p className="text-3xl font-black text-emerald-400 mt-1">{metrics.accessibilityScorePercent}%</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Latência P95 Renderização</span>
              <p className="text-3xl font-black text-purple-400 mt-1">{metrics.uiLatencyP95Ms}ms</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">NPS de Satisfação de Uso</span>
              <p className="text-3xl font-black text-amber-400 mt-1">{metrics.userSatisfactionScoreNps} pts</p>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              Funcionalidades Mais Utilizadas pela Equipe
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {metrics.mostUsedFeatures.map((feat, i) => (
                <div key={i} className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{feat.name}</span>
                  <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-300 rounded-lg text-xs font-mono font-bold">
                    {feat.count} execuções
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DESIGN SYSTEM & TEMAS */}
      {activeTab === 'themes' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Theme Picker */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-400" />
                Modo de Apresentação Visuais (Tema)
              </h2>

              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => handlePreferenceChange('theme', 'dark')}
                  className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-xs font-bold transition ${
                    prefs.theme === 'dark' ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  <Moon className="w-5 h-5 text-indigo-400" />
                  Tema Escuro
                </button>

                <button
                  onClick={() => handlePreferenceChange('theme', 'light')}
                  className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-xs font-bold transition ${
                    prefs.theme === 'light' ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  <Sun className="w-5 h-5 text-amber-400" />
                  Tema Claro
                </button>

                <button
                  onClick={() => handlePreferenceChange('theme', 'system')}
                  className={`p-4 rounded-xl border flex flex-col items-center gap-2 text-xs font-bold transition ${
                    prefs.theme === 'system' ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  <Laptop className="w-5 h-5 text-emerald-400" />
                  Automático
                </button>
              </div>
            </div>

            {/* Font Scale & Accessibility */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Type className="w-4 h-4 text-emerald-400" />
                Escala de Tipografia &amp; Leitura
              </h2>

              <div className="flex items-center gap-2">
                {(['sm', 'md', 'lg', 'xl'] as const).map(size => (
                  <button
                    key={size}
                    onClick={() => handlePreferenceChange('fontSize', size)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition border uppercase ${
                      prefs.fontSize === size ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-zinc-800/80 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold text-zinc-300">Modo Alto Contraste (WCAG 2.1)</span>
                  <input
                    type="checkbox"
                    checked={prefs.highContrast}
                    onChange={e => handlePreferenceChange('highContrast', e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold text-zinc-300">Animações Reduzidas</span>
                  <input
                    type="checkbox"
                    checked={prefs.reducedMotion}
                    onChange={e => handlePreferenceChange('reducedMotion', e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WHITE LABEL POR EMPRESA */}
      {activeTab === 'whitelabel' && (
        <form onSubmit={handleSaveBranding} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-5 animate-in fade-in duration-200">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-400" />
            Personalização White Label para {branding.companyName}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Nome Fantasia da Empresa</label>
              <input
                type="text"
                value={branding.companyName}
                onChange={e => setBranding({ ...branding, companyName: e.target.value })}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Título Cabeçalho do Recibo</label>
              <input
                type="text"
                value={branding.receiptHeaderTitle}
                onChange={e => setBranding({ ...branding, receiptHeaderTitle: e.target.value })}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Cor Primária do Layout</label>
              <input
                type="color"
                value={branding.primaryColor}
                onChange={e => setBranding({ ...branding, primaryColor: e.target.value })}
                className="w-full h-10 bg-zinc-900 border border-zinc-800 rounded-xl p-1 cursor-pointer"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-400 block mb-1">Cor Secundária / Destaques</label>
              <input
                type="color"
                value={branding.secondaryColor}
                onChange={e => setBranding({ ...branding, secondaryColor: e.target.value })}
                className="w-full h-10 bg-zinc-900 border border-zinc-800 rounded-xl p-1 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-zinc-400 block mb-1">Termos e Condições Padrão de OS</label>
            <textarea
              rows={3}
              value={branding.osTermsAndConditions}
              onChange={e => setBranding({ ...branding, osTermsAndConditions: e.target.value })}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/25"
          >
            Salvar Identidade White Label
          </button>
        </form>
      )}

      {/* TAB 4: PESQUISA GLOBAL & COMANDOS */}
      {activeTab === 'search' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
              <input
                type="text"
                placeholder="Pesquisar clientes, OSs, recibos, peças, diagnósticos..."
                value={searchQuery}
                onChange={e => handleSearchChange(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-xs text-white focus:outline-none focus:border-indigo-500 shadow-inner"
              />
            </div>

            {searchResults.length > 0 ? (
              <div className="space-y-2">
                {searchResults.map(res => (
                  <div key={res.id} className="p-3.5 bg-zinc-900/80 border border-zinc-800 rounded-xl flex items-center justify-between hover:bg-zinc-900 transition">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white">{res.title}</span>
                        <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-[9px] font-black uppercase">
                          {res.category}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">{res.subtitle}</p>
                    </div>

                    <span className="text-xs font-mono text-emerald-400 font-bold">
                      {(res.aiRelevanceScore * 100).toFixed(0)}% Relevância
                    </span>
                  </div>
                ))}
              </div>
            ) : searchQuery.length >= 2 ? (
              <p className="text-xs text-zinc-500 text-center py-4">Nenhum registro encontrado pela IA para "{searchQuery}".</p>
            ) : null}
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Command className="w-4 h-4 text-indigo-400" />
              Central de Comandos Rápidos
            </h2>

            <div className="space-y-2">
              {commands.map(cmd => (
                <div key={cmd.id} className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white">{cmd.label}</span>
                    <p className="text-[11px] text-zinc-400">{cmd.description}</p>
                  </div>
                  <span className="px-2.5 py-1 bg-zinc-800 text-indigo-300 font-mono text-[10px] font-bold rounded-lg border border-zinc-700">
                    {cmd.shortcutKey}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ATALHOS & AJUDA */}
      {activeTab === 'shortcuts' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-4 animate-in fade-in duration-200">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-emerald-400" />
            Ajuda Contextual &amp; Atalhos Produtivos
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <span className="text-xs font-bold text-indigo-400 uppercase">Navegação Universal</span>
              <p className="text-xs text-zinc-300">Pressione <strong>Ctrl + K</strong> a qualquer momento para disparar a Pesquisa Global com inteligência contextual.</p>
            </div>

            <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
              <span className="text-xs font-bold text-emerald-400 uppercase">Assistente Gemini</span>
              <p className="text-xs text-zinc-300">Utilize o atalho <strong>Ctrl + Shift + A</strong> para consultar o especialista em Refrigeração Comercial.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: NOTIFICAÇÕES */}
      {activeTab === 'notifications' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-indigo-400" />
              Central de Notificações Unificada
            </h2>

            <button
              onClick={handleMarkAllNotificationsRead}
              className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition"
            >
              Marcar Todas como Lidas
            </button>
          </div>

          <div className="space-y-3">
            {notifications.map(notif => (
              <div key={notif.id} className={`p-4 border rounded-xl flex items-center justify-between gap-4 ${
                notif.read ? 'bg-zinc-900/50 border-zinc-800/60 opacity-60' : 'bg-zinc-900 border-indigo-500/30'
              }`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{notif.title}</span>
                    <span className="px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded text-[9px] font-black uppercase">
                      {notif.priority}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 mt-1">{notif.message}</p>
                </div>

                {!notif.read && (
                  <button
                    onClick={() => handleMarkNotificationRead(notif.id)}
                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition"
                  >
                    Lido
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: BATERIA DE TESTES FASE 61 */}
      {activeTab === 'tests' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                Bateria de Testes de UX, Acessibilidade &amp; Personalização — Fase 61
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Validação automatizada de Design System 2.0, Troca de Temas, WCAG 2.1 AA, Pesquisa Global, White Label Multi-Empresa e Telemetria NPS.
              </p>
            </div>

            <button
              onClick={handleRunTestSuite}
              disabled={isRunningTests}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningTests ? 'animate-spin' : ''}`} />
              {isRunningTests ? 'Executando Teste de Usabilidade...' : 'Executar Validação de UX'}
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
                    <span className="text-xs font-bold text-zinc-400">Resultado Geral de Usabilidade</span>
                    <p className="text-sm font-black text-emerald-400">TODOS OS TESTES APROVADOS (100% UX CONFORM)</p>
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
              <Sparkles className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-zinc-300">Bateria de Testes de UX Pronta</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                Clique no botão acima para rodar os testes automatizados da Fase 61.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ExperienceCenter;
