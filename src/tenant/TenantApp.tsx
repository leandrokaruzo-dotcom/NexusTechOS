import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import NexusTechLogin from '../components/NexusTechLogin';
import TenantSidebar from './TenantSidebar';
import TenantBottomNav from './TenantBottomNav';
import TenantViewDispatcher from './TenantViewDispatcher';
import ProtectedTenantRoute from './ProtectedTenantRoute';
import UniversalSearchModal from '../components/UniversalSearchModal';
import PWAInstallModal from '../components/PWAInstallModal';
import { 
  Search, Sun, Moon, Sparkles, Smartphone, Download, X, 
  AlertCircle, CheckCircle, Calendar, Clock, MapPin, 
  Navigation, Map, Copy, Check, Phone, ArrowLeft, ShieldCheck,
  LogOut, UserCheck, Users, Lock
} from 'lucide-react';
import { CURRENT_APP_VERSION, CHANGELOG_ENTRIES } from '../utils/changelog';
import { auth } from '../firebase';
import { initPresence } from '../services/PresenceService';

export default function TenantApp() {
  const { isAuthenticated, session } = useAuth();
  const {
    currentView, setCurrentView,
    companies, activeCompanyId,
    userRole,
    viewMode, setViewMode,
    isSupportMode, handleExitTenantSupport, exitTenant,
    darkMode, setDarkMode,
    showChangelogModal, setShowChangelogModal,
    showInstallInstructionsModal, setShowInstallInstructionsModal,
    isLegacyRedirect, redirectUrl, redirectCountdown,
    notification, setNotification,
    newBudgetAlert, setNewBudgetAlert,
    newTechnicalVisitAlert, setNewTechnicalVisitAlert,
    deferredPrompt, showPWAInstallBanner, setShowPWAInstallBanner,
    isStandalone, handleInstallApp,
    clients, receipts, spareParts, setEditingReceipt,
    employees, loggedEmployeeId, handleLoggedEmployeeIdChange,
    handleUserRoleChange, showNotification,
    authProfile,
    setIsSuperAdminAuthModalOpen
  } = useApp();

  if (!isAuthenticated || !session.active || !session.authenticated) {
    console.log('[TENANTAPP-GATE-BLOCK]', {
      isAuthenticated,
      sessionActive: session?.active,
      sessionAuthenticated: session?.authenticated
    });
    return <NexusTechLogin />;
  }

  useEffect(() => {
    const startTime = Date.now();
    console.log('[TENANTAPP-MOUNT]', {
      message: 'TenantApp montou',
      activeCompanyId,
      loggedEmployeeId,
      userRole,
      authProfile,
      time: new Date().toISOString()
    });

    return () => {
      const duration = Date.now() - startTime;
      console.log('[TENANTAPP-UNMOUNT]', {
        message: 'TenantApp desmontou',
        durationMs: duration,
        time: new Date().toISOString(),
        location: window.location.href
      });
    };
  }, []);

  // Register Realtime Database presence for authenticated tenant session (FASE 10F)
  useEffect(() => {
    const authUid = auth?.currentUser?.uid || authProfile?.uid || authProfile?.id;
    if (activeCompanyId && authUid) {
      initPresence(activeCompanyId, authUid);
    }
  }, [activeCompanyId, authProfile]);

  const [alertCopied, setAlertCopied] = useState(false);
  const [alertVisitCopied, setAlertVisitCopied] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSelectEmpToExitModalOpen, setIsSelectEmpToExitModalOpen] = useState(false);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  const selectedEmpObj = employees?.find(e => e.id === loggedEmployeeId);

  // Resolution of User Photo & Display Information
  const userPhoto = authProfile?.photoUrl || selectedEmpObj?.photoUrl || auth?.currentUser?.photoURL || '';
  const [userPhotoError, setUserPhotoError] = useState(false);
  const userName = authProfile?.name || selectedEmpObj?.name || 'Jesus Leandro da Silva';
  const userInitial = (userName.trim().charAt(0) || 'A').toUpperCase();
  const userRoleLabel = userRole === 'super_admin' 
    ? 'SUPER ADMIN' 
    : ((userRole === 'admin' || userRole === 'tenant_admin' || authProfile?.role === 'admin' || authProfile?.accessRole === 'admin') 
      ? 'ADMIN' 
      : (authProfile?.cargo || selectedEmpObj?.cargo || selectedEmpObj?.role || userRole?.toUpperCase() || 'COLABORADOR'));

  useEffect(() => {
    setUserPhotoError(false);
  }, [userPhoto]);

  const handleLogoutSuperAdminLocal = (empIdToSet?: string) => {
    const targetId = empIdToSet || loggedEmployeeId;
    if (targetId) {
      handleLoggedEmployeeIdChange(targetId);
      const emp = employees?.find(e => e.id === targetId);
      showNotification(`Sessão do SuperAdmin encerrada neste celular. ${emp?.name || 'Colaborador'} está ativo no dispositivo!`, 'success');
    } else if (employees && employees.length > 0) {
      setIsSelectEmpToExitModalOpen(true);
    } else {
      handleUserRoleChange('employee');
      showNotification('Sessão do SuperAdmin encerrada neste celular. Dispositivo configurado no perfil Colaborador!', 'success');
    }
  };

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
    <div data-testid="tenant-app" className={`min-h-[100dvh] font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#09090b] text-[#fafafa]' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Toast alert popup notification */}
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

      {/* Central Modal Popup Notification for New Budgets */}
      {newBudgetAlert && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in"
          id="new-budget-modal-container"
        >
          <div 
            className="bg-white text-slate-800 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col animate-scale-up"
            id="new-budget-modal-content"
          >
            <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white px-6 py-5 flex items-center justify-between shadow-md">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/10 rounded-xl animate-pulse">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight tracking-tight uppercase">🚨 Nova Ordem de Serviço (OS)</h3>
                  <p className="text-[11px] text-rose-100 mt-0.5 font-semibold">Emitida agora no sistema para todos os técnicos</p>
                </div>
              </div>
              <button 
                onClick={() => setNewBudgetAlert(null)}
                className="text-white/80 hover:text-white p-1.5 hover:bg-white/15 rounded-full transition-all cursor-pointer active:scale-95"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-rose-50/70 border border-rose-100 rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-black text-rose-500 uppercase tracking-wider block">Número da OS</span>
                  <span className="text-xl font-black text-slate-800 font-mono tracking-tight">{newBudgetAlert.receiptNumber}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-black text-rose-500 uppercase tracking-wider block">Valor Estimado</span>
                  <span className="text-lg font-black text-emerald-600">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(newBudgetAlert.amount)}
                  </span>
                </div>
              </div>

              <div className="space-y-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="flex items-start gap-2 pb-2.5 border-b border-slate-200/60">
                  <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Cliente:</span>
                  <span className="font-bold text-slate-800 break-words flex-1">{newBudgetAlert.clientName}</span>
                </div>
                {newBudgetAlert.equipment && (
                  <div className="flex items-start gap-2 pb-2.5 border-b border-slate-200/60">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Aparelho:</span>
                    <span className="font-extrabold text-slate-700 flex-1">{newBudgetAlert.equipment}</span>
                  </div>
                )}
                {newBudgetAlert.defect && (
                  <div className="flex items-start gap-2 pb-2.5 border-b border-slate-200/60">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Defeito:</span>
                    <span className="font-bold text-slate-600 flex-1">{newBudgetAlert.defect}</span>
                  </div>
                )}
                <div className="flex items-start gap-2 pt-1">
                  <MapPin className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider text-[10px] block mb-0.5">Endereço de Atendimento:</span>
                    <p className="text-slate-700 font-bold leading-relaxed">{newBudgetAlert.clientAddress}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Traçar Rota no Celular:</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(newBudgetAlert.clientAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-extrabold text-xs transition-all shadow-sm active:scale-95 cursor-pointer text-center"
                  >
                    <Navigation className="w-4 h-4 rotate-45" />
                    <span>Google Rota</span>
                  </a>
                  <a
                    href={`https://waze.com/ul?q=${encodeURIComponent(newBudgetAlert.clientAddress)}&navigate=yes`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-4 py-3 bg-cyan-500 hover:bg-cyan-600 text-white rounded-2xl font-extrabold text-xs transition-all shadow-sm active:scale-95 cursor-pointer text-center"
                  >
                    <Map className="w-4 h-4" />
                    <span>Waze Rota</span>
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(newBudgetAlert.clientAddress);
                        setAlertCopied(true);
                        setTimeout(() => setAlertCopied(false), 2000);
                      } catch (err) {
                        console.error('Erro ao copiar endereço:', err);
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 border-2 border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-800 rounded-xl text-xs font-extrabold transition-all cursor-pointer bg-white"
                  >
                    {alertCopied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-500" />
                        <span className="text-emerald-600 font-black">Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-slate-400" />
                        <span>Copiar Endereço</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setCurrentView('budgets');
                      setNewBudgetAlert(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer text-center"
                  >
                    Ver no Sistema
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setNewBudgetAlert(null)}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer active:scale-95"
              >
                Dispensar Notificação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tenant Domain Sidebar */}
      <TenantSidebar 
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onToggleMobile={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      {/* Right Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[100dvh] relative overflow-hidden">
        
        {/* Support Mode Warning Banner */}
        {isSupportMode && (
          <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-6 py-2.5 flex items-center justify-between shadow-lg sticky top-0 z-40 animate-pulse">
            <div className="flex items-center space-x-3">
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-black/30 border border-white/20">
                MODO SUPORTE ATIVO
              </span>
              <p className="text-xs font-bold">
                Super Administrador em acesso temporário para auditoria e suporte neste Tenant ({activeCompany?.name}).
              </p>
            </div>
            {userRole === 'super_admin' && (
              <button
                onClick={exitTenant || handleExitTenantSupport}
                className="px-3.5 py-1 bg-black/40 hover:bg-black/60 active:scale-95 text-white font-extrabold text-xs rounded-lg transition-all border border-white/20 cursor-pointer flex items-center space-x-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Encerrar Suporte & Voltar ao Painel</span>
              </button>
            )}
          </div>
        )}

        {/* Tenant Header */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-white/75 dark:bg-[#121214]/75 backdrop-blur-md border-b border-slate-200/60 dark:border-zinc-800/80 sticky top-0 z-30 transition-colors duration-150">
          <div className="flex items-center space-x-4">
            {userRole === 'super_admin' && (
              <button
                onClick={exitTenant}
                className="flex items-center space-x-2 px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white rounded-xl text-xs font-extrabold shadow-md shadow-indigo-600/20 transition-all cursor-pointer active:scale-95 border border-indigo-400/30"
                title="Encerrar suporte no Tenant"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>← Voltar</span>
              </button>
            )}
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-800 dark:text-zinc-100">
                {currentView === 'dashboard' ? 'Painel Operacional' : 
                 currentView === 'receipts' ? 'Emissão de Recibos' : 
                 currentView === 'budgets' ? 'Ordens de Serviço (OS)' : 
                 currentView === 'label_generator' ? 'Gerador de Etiquetas' : 
                 currentView === 'technical_visits' ? 'Visitas Técnicas / Agenda' : 
                 currentView === 'used_sales' ? 'Vendas de Usados' : 
                 currentView === 'spare_parts' ? 'Estoque de Peças' : 
                 currentView === 'appliance_expert' ? 'IA Especialista' : 
                 currentView === 'technical_library' ? 'Meu Acervo' : 
                 currentView === 'clients' ? 'Cadastro de Clientes' : 
                 currentView === 'employees' || currentView === 'users' ? 'Gestão de Usuários e Equipe' : 
                 currentView === 'companies' ? 'Configurações da Empresa' : 
                 currentView === 'reports' ? 'Relatórios Operacionais' : 'Tenant Operational'}
              </h1>
              <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">
                {activeCompany?.name || 'Tenant Isolado'} • Gestão Operacional
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-6">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                readOnly
                onClick={() => setIsSearchOpen(true)}
                placeholder="Pesquisar (Ctrl+K)..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-100 dark:bg-zinc-900 border border-transparent rounded-xl focus:outline-none hover:border-slate-300 dark:hover:border-zinc-700 text-slate-800 dark:text-zinc-100 placeholder-slate-400 transition-all shadow-inner cursor-pointer"
              />
            </div>

            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-xl transition-all cursor-pointer border border-slate-200/50 dark:border-zinc-800/50 bg-slate-50/50 dark:bg-zinc-900/50 shadow-sm"
              title={darkMode ? "Mudar para modo claro" : "Mudar para modo escuro"}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400 fill-amber-400" /> : <Moon className="w-4 h-4 text-emerald-500" />}
            </button>

            <div className="flex items-center space-x-3 pl-4 border-l border-slate-200/60 dark:border-zinc-800/80">
              <div className="flex flex-col text-right">
                <span className="text-xs font-black text-slate-800 dark:text-zinc-100 max-w-[150px] truncate">
                  {userName}
                </span>
                <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">
                  {userRoleLabel}
                </span>
              </div>
              {userPhoto && !userPhotoError ? (
                <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-emerald-500/40 shadow-sm bg-slate-100 dark:bg-zinc-800">
                  <img
                    src={userPhoto}
                    alt={userName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setUserPhotoError(true)}
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-full text-white shadow-sm font-black text-xs bg-emerald-600 flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Tenant Panel */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 overflow-y-auto max-w-full">
          <ProtectedTenantRoute>
            <TenantViewDispatcher />
          </ProtectedTenantRoute>
        </main>
      </div>

      {/* Search Modal */}
      <UniversalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        clients={clients}
        receipts={receipts}
        spareParts={spareParts}
        onNavigate={setCurrentView}
        onSetEditingReceipt={setEditingReceipt}
      />

      {/* Mobile Bottom Navigation Bar */}
      <TenantBottomNav 
        isMobileMenuOpen={isMobileMenuOpen}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)} 
      />
    </div>
  );
}
