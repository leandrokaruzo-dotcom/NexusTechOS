import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import NexusTechLogin from '../components/NexusTechLogin';
import PlatformSidebar from './PlatformSidebar';
import PlatformViewDispatcher from './PlatformViewDispatcher';
import ProtectedPlatformRoute from './ProtectedPlatformRoute';
import UniversalSearchModal from '../components/UniversalSearchModal';
import { Search, Sun, Moon, Sparkles, CheckCircle, AlertCircle, X } from 'lucide-react';

export default function PlatformApp() {
  const { isAuthenticated, session } = useAuth();
  const {
    currentView, setCurrentView,
    userRole,
    darkMode, setDarkMode,
    notification, setNotification,
    clients, receipts, spareParts, setEditingReceipt
  } = useApp();

  if (!isAuthenticated || !session.active || !session.authenticated) {
    return <NexusTechLogin />;
  }

  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#09090b] text-[#fafafa]' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Toast Alert Popup Notification */}
      {notification && (
        <div 
          className={`fixed top-4 md:top-6 left-1/2 -translate-x-1/2 z-50 flex items-center space-x-3 px-5 py-3.5 rounded-2xl shadow-xl transition-all border animate-bounce ${
            notification.type === 'success'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-800'
              : 'bg-rose-950 text-rose-100 border-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          )}
          <span className="text-xs font-semibold tracking-wide whitespace-nowrap">{notification.message}</span>
          <button 
            onClick={() => setNotification(null)}
            className="p-0.5 hover:bg-slate-800/40 rounded transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5 opacity-70 hover:opacity-100" />
          </button>
        </div>
      )}

      {/* Platform Domain Sidebar */}
      <PlatformSidebar />

      {/* Right Content Area containing Platform Header & View Panel */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen relative overflow-hidden">
        
        {/* Platform Header */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-white/75 dark:bg-[#121214]/75 backdrop-blur-md border-b border-slate-200/60 dark:border-zinc-800/80 sticky top-0 z-30 transition-colors duration-150">
          <div className="flex items-center space-x-4">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-zinc-100">
                {currentView === 'saas_companies' ? 'Central de Empresas & Tenants' :
                 currentView === 'saas_plans' ? 'Planos, Licenças & Cobranças' :
                 currentView === 'saas_users' ? 'Gestão de Usuários Globais' :
                 currentView === 'saas_marketplace' ? 'Marketplace Global' :
                 currentView === 'saas_audit' ? 'Auditoria & Logs Globais' :
                 currentView === 'saas_monitoring' ? 'Monitoramento & Saúde' :
                 currentView === 'saas_bi' ? 'Business Intelligence Global' :
                 currentView === 'saas_integrations' ? 'Integrações Globais' :
                 currentView === 'saas_updates' ? 'Release Center' :
                 currentView === 'saas_validation' ? 'Validação E2E de Plataforma' : 'Platform Core — NexusTech OS'}
              </h1>
              <p className="text-[10px] text-indigo-500 font-semibold uppercase tracking-wider">
                NexusTech OS • Gestão Global de Plataforma SaaS
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-6">
            {/* Quick search input */}
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                readOnly
                onClick={() => setIsSearchOpen(true)}
                placeholder="Pesquisar na plataforma (Ctrl+K)..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-100 dark:bg-zinc-900 border border-transparent rounded-xl focus:outline-none hover:border-slate-300 dark:hover:border-zinc-700 text-slate-800 dark:text-zinc-100 placeholder-slate-400 transition-all shadow-inner cursor-pointer"
              />
            </div>

            {/* Theme switcher */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition-all cursor-pointer border border-slate-200/50 dark:border-zinc-800/50 bg-slate-50/50 dark:bg-zinc-900/50 shadow-sm"
              title={darkMode ? "Mudar para modo claro" : "Mudar para modo escuro"}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400 fill-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
            </button>

            {/* Profile badge */}
            <div className="flex items-center space-x-3 pl-4 border-l border-slate-200/60 dark:border-zinc-800/80">
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">Super Admin</span>
                <span className="text-[10px] text-indigo-500 font-mono font-extrabold">SUPER_ADMIN</span>
              </div>
              <div className="p-2 rounded-xl text-white shadow-sm bg-purple-600">
                <Sparkles className="w-4 h-4" />
              </div>
            </div>
          </div>
        </header>

        {/* Main Platform Panel */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 overflow-y-auto max-w-full">
          <ProtectedPlatformRoute>
            <PlatformViewDispatcher />
          </ProtectedPlatformRoute>
        </main>
      </div>

      {/* Universal Search Modal */}
      <UniversalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        clients={clients}
        receipts={receipts}
        spareParts={spareParts}
        onNavigate={setCurrentView}
        onSetEditingReceipt={setEditingReceipt}
      />
    </div>
  );
}
