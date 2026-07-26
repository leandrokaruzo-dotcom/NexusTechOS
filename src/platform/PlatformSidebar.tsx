import React, { useState } from 'react';
import { 
  Building2, ShieldCheck, DollarSign, Users, Blocks, 
  Shield, Activity, TrendingUp, Settings, Award, Check, 
  Sun, Moon, Menu, X, Layers, RefreshCw
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CURRENT_APP_VERSION } from '../utils/changelog';
import { NexusTechLogo } from '../components/NexusTechLogo';

export default function PlatformSidebar() {
  const {
    currentView, setCurrentView,
    companies, activeCompanyId, handleActiveCompanyChange,
    userRole, handleUserRoleChange,
    setViewMode,
    darkMode, setDarkMode,
    setShowChangelogModal,
    setShowEnvironmentSelector,
    handleSwitchEnvironment
  } = useApp();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const platformCoreMenuItems = [
    { id: 'saas_companies', label: 'Central de Empresas (Tenants)', icon: Building2 },
    { id: 'saas_plans', label: 'Planos & Licenças', icon: ShieldCheck },
    { id: 'saas_billing', label: 'Cobranças & Assinaturas', icon: DollarSign },
    { id: 'saas_users', label: 'Usuários Globais', icon: Users },
    { id: 'saas_marketplace', label: 'Marketplace & Extensões', icon: Blocks },
    { id: 'saas_audit', label: 'Auditoria & Logs Globais', icon: Shield },
    { id: 'saas_monitoring', label: 'Monitoramento & Saúde', icon: Activity },
    { id: 'saas_bi', label: 'Business Intelligence', icon: TrendingUp },
    { id: 'saas_integrations', label: 'Integrações Globais', icon: Settings },
    { id: 'saas_updates', label: 'Release Center 1.0', icon: Award },
    { id: 'saas_validation', label: 'Validação E2E Plataforma', icon: Check },
  ];

  const handleNavigate = (viewId: string) => {
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Top Navigation Header for Platform */}
      <div className="md:hidden flex items-center justify-between p-4 bg-[#1A1C1E] text-white border-b border-[#2D3135] sticky top-0 z-50">
        <NexusTechLogo size="sm" variant="full" />
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-zinc-300 hover:text-white rounded-lg bg-zinc-800/60"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Desktop & Mobile Platform Sidebar */}
      <aside className={`
        ${isMobileMenuOpen ? 'block' : 'hidden'} 
        md:flex flex-col w-full md:w-64 bg-[#1A1C1E] text-white min-h-screen border-r border-[#2D3135] shrink-0
      `}>
        {/* Header Branding */}
        <div className="p-6 border-b border-[#2D3135] hidden md:flex items-center">
          <NexusTechLogo size="md" variant="full" />
        </div>

        {/* View Domain Switcher & Environment Selector */}
        <div className="p-4 border-b border-[#2D3135] space-y-2">
          <label className="text-[10px] font-black text-zinc-400 uppercase tracking-wider block">
            Ambiente da Plataforma
          </label>
          <button
            onClick={() => handleSwitchEnvironment ? handleSwitchEnvironment() : setShowEnvironmentSelector?.(true)}
            className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-black shadow-md transition-all cursor-pointer border border-indigo-400/30"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
            <span>Trocar Ambiente</span>
          </button>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider px-3 pb-2">
            Administração SaaS
          </p>
          {platformCoreMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`
                  w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-left
                  ${isActive 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }
                `}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-zinc-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer info & controls */}
        <div className="p-4 border-t border-[#2D3135] bg-[#141517] space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="text-[10px] font-mono text-zinc-500">Versão v1.0.0</span>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
              title="Alternar Tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
