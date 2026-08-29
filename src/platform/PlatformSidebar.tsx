import React, { useState } from 'react';
import { 
  Building2, ShieldCheck, DollarSign, Users, Blocks, 
  Shield, Activity, TrendingUp, Settings, Award, Check, 
  Sun, Moon, Menu, X, LogOut, Palette, BookOpen
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import { NexusTechLogo } from '../components/NexusTechLogo';

export default function PlatformSidebar() {
  const {
    currentView, setCurrentView,
    darkMode, setDarkMode,
  } = useApp();

  const { logout, identity } = useAuth();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const platformCoreMenuItems = [
    { id: 'saas_companies', label: 'Central de Empresas (Tenants)', icon: Building2 },
    { id: 'saas_official_base', label: 'Central de Conhecimento NexusTech', icon: BookOpen },
    { id: 'saas_plans', label: 'Planos & Licenças', icon: ShieldCheck },
    { id: 'saas_billing', label: 'Cobranças & Assinaturas', icon: DollarSign },
    { id: 'saas_users', label: 'Usuários Globais', icon: Users },
    { id: 'saas_marketplace', label: 'Marketplace & Extensões', icon: Blocks },
    { id: 'saas_audit', label: 'Auditoria & Logs Globais', icon: Shield },
    { id: 'saas_monitoring', label: 'Monitoramento & Saúde', icon: Activity },
    { id: 'saas_bi', label: 'Business Intelligence', icon: TrendingUp },
    { id: 'saas_integrations', label: 'Integrações Globais', icon: Settings },
    { id: 'saas_updates', label: 'Release Center 1.0', icon: Award },
    { id: 'saas_branding', label: 'Platform Branding', icon: Palette },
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
        <NexusTechLogo size="sm" className="h-8 w-auto max-w-full object-contain" />
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="p-2 text-zinc-300 hover:text-white rounded-lg bg-zinc-800/60 cursor-pointer"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Desktop & Mobile Platform Sidebar */}
      <aside className={`
        ${isMobileMenuOpen ? 'block' : 'hidden'} 
        md:flex flex-col w-full md:w-64 min-h-screen border-r shrink-0 transition-colors duration-200
        ${darkMode 
          ? 'bg-[#1A1C1E] text-white border-[#2D3135]' 
          : 'bg-white text-slate-800 border-slate-200 shadow-sm'
        }
      `}>
        {/* Header Branding */}
        <div className={`p-6 border-b hidden md:flex items-center ${darkMode ? 'border-[#2D3135]' : 'border-slate-100'}`}>
          <NexusTechLogo size="md" className="h-9 w-auto max-w-full object-contain" />
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className={`text-[10px] font-semibold uppercase tracking-wider px-3 pb-2 ${darkMode ? 'text-zinc-500' : 'text-slate-400'}`}>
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
                  w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer text-left
                  ${isActive 
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs' 
                    : darkMode 
                      ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                      : 'text-slate-600 hover:text-indigo-600 hover:bg-slate-100'
                  }
                `}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : darkMode ? 'text-zinc-400' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer info & controls */}
        <div className={`p-4 border-t space-y-3 ${darkMode ? 'border-[#2D3135] bg-[#141517]' : 'border-slate-100 bg-slate-50'}`}>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-500 font-bold text-xs flex items-center justify-center border border-indigo-500/30">
              SA
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-semibold truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>{identity.user.name}</p>
              <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono font-medium">Super Administrator</p>
            </div>
          </div>

          {/* Theme Switcher Selector */}
          <div className="pt-1">
            <label className={`text-[10px] font-semibold uppercase tracking-wider block mb-1.5 ${darkMode ? 'text-zinc-400' : 'text-slate-500'}`}>
              Tema Visual da Interface
            </label>
            <div className={`grid grid-cols-2 p-1 rounded-xl border ${darkMode ? 'bg-[#09090b] border-zinc-800' : 'bg-slate-200/80 border-slate-300'}`}>
              <button
                type="button"
                onClick={() => setDarkMode(false)}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  !darkMode 
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200' 
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>Claro</span>
              </button>
              <button
                type="button"
                onClick={() => setDarkMode(true)}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  darkMode 
                    ? 'bg-indigo-600 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
                <span>Escuro</span>
              </button>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 font-semibold text-xs py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 transition-all cursor-pointer active:scale-95"
            title="Encerrar Sessão Ativa de SuperAdmin"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-500" />
            <span>Sair do Platform (Logout)</span>
          </button>

          <div className={`flex items-center justify-between text-xs pt-2 border-t ${darkMode ? 'text-zinc-400 border-[#2D3135]' : 'text-slate-500 border-slate-200'}`}>
            <span className="text-[10px] font-mono">Platform v1.0.0</span>
            <span className="text-[10px] font-semibold text-indigo-500">
              {darkMode ? 'Modo Escuro' : 'Modo Claro'}
            </span>
          </div>
        </div>

      </aside>
    </>
  );
}
