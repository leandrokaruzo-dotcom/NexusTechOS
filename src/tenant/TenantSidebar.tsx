import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, User, FileText, Calendar, ClipboardList, Tag, Sparkles, 
  Package, Wrench, DollarSign, Users, Briefcase, TrendingUp, Settings, 
  Trash2, ChevronDown, Check, Sun, Moon, Smartphone, Menu, X, RefreshCw, ArrowLeft,
  BookOpen, ShieldCheck, LogOut
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useIdentity } from '../core/identity';
import { usePermission, PermissionCore } from '../core/permission';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../firebase';
import { CURRENT_APP_VERSION } from '../utils/changelog';


interface TenantSidebarProps {
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  onToggleMobile?: () => void;
}

export default function TenantSidebar({ isMobileOpen, onCloseMobile, onToggleMobile }: TenantSidebarProps) {
  const {
    currentView, setCurrentView,
    companies, activeCompanyId, handleActiveCompanyChange,
    employees, loggedEmployeeId, handleLoggedEmployeeIdChange,
    handleLinkDeviceToEmployee, handleUnlinkDeviceForEmployee,
    userRole, handleUserRoleChange,
    setViewMode,
    darkMode, setDarkMode,
    setShowChangelogModal, setShowInstallInstructionsModal,
    setShowEnvironmentSelector, handleSwitchEnvironment,
    exitTenant, showNotification,
    authProfile
  } = useApp();

  const identity = useIdentity();
  const permissions = usePermission();
  const { logout } = useAuth();

  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const [isEditingEmployee, setIsEditingEmployee] = useState(false);

  const isMobileMenuOpen = isMobileOpen !== undefined ? isMobileOpen : internalMobileOpen;
  const toggleMobile = onToggleMobile || (() => setInternalMobileOpen(!internalMobileOpen));
  const closeMobile = onCloseMobile || (() => setInternalMobileOpen(false));

  // Lock background scroll when mobile drawer is open
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [isMobileMenuOpen]);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  const selectedEmpObj = employees?.find(e => e.id === loggedEmployeeId);

  // Resolution of Company Logo & User Avatar
  const companyLogo = activeCompany?.logoUrl || (
    activeCompany?.id === 'comp-1' || activeCompany?.name?.toLowerCase().includes('m&m') 
      ? '/logo.jpg' 
      : ''
  );
  const [logoLoadError, setLogoLoadError] = useState(false);

  const userPhoto = authProfile?.photoUrl || selectedEmpObj?.photoUrl || auth?.currentUser?.photoURL || '';
  const [userPhotoError, setUserPhotoError] = useState(false);

  const userName = authProfile?.name || selectedEmpObj?.name || identity?.user?.name || 'Jesus Leandro da Silva';
  const userInitial = (userName.trim().charAt(0) || 'A').toUpperCase();
  const companyInitial = (activeCompany?.name?.trim().charAt(0) || 'E').toUpperCase();

  useEffect(() => {
    setLogoLoadError(false);
  }, [companyLogo]);

  useEffect(() => {
    setUserPhotoError(false);
  }, [userPhoto]);

  const handleLogoutSuperAdminLocal = () => {
    if (loggedEmployeeId) {
      handleLoggedEmployeeIdChange(loggedEmployeeId);
      const emp = employees?.find(e => e.id === loggedEmployeeId);
      showNotification?.(`Sessão SuperAdmin encerrada neste celular. ${emp?.name || 'Colaborador'} está ativo no dispositivo!`, 'success');
    } else if (employees && employees.length > 0) {
      handleLoggedEmployeeIdChange(employees[0].id);
      showNotification?.(`Sessão SuperAdmin encerrada neste celular. ${employees[0].name} está ativo!`, 'success');
    } else {
      handleUserRoleChange('employee');
      showNotification?.('Sessão SuperAdmin encerrada neste celular. Dispositivo no perfil Colaborador!', 'success');
    }
  };

  const currentDeviceToken = typeof window !== 'undefined' ? (localStorage.getItem('multirecibo_device_id_token') || '') : '';
  const isCurrentDeviceLinkedToThisEmployee = !!(selectedEmpObj && selectedEmpObj.deviceIdToken && selectedEmpObj.deviceIdToken === currentDeviceToken);

  // Enterprise Minimalist Categorized Menu Structure
  const menuCategories = [
    {
      title: 'CENTRAL OPERACIONAL',
      items: [
        { id: 'dashboard', label: 'Central de Trabalho', icon: LayoutDashboard },
        { id: 'budgets', label: 'Ordens de Serviço', icon: ClipboardList },
        { id: 'technical_visits', label: 'Agenda & Visitas', icon: Calendar },
        { id: 'clients', label: 'Clientes', icon: Users },
      ]
    },
    {
      title: 'FERRAMENTAS TÉCNICAS & IA',
      items: [
        { id: 'technical_library', label: 'Meu Acervo', icon: BookOpen, badge: 'Principal' },
        { id: 'appliance_expert', label: 'IA Especialista', icon: Sparkles, badge: 'Gemini' },
        { id: 'spare_parts', label: 'Estoque / Peças', icon: Wrench },
        { id: 'label_generator', label: 'Etiquetas QR Code', icon: Tag },
      ]
    },
    {
      title: 'FINANCEIRO & GESTÃO',
      items: [
        { id: 'cash_flow', label: 'Fluxo de Caixa', icon: DollarSign },
        { id: 'receipts', label: 'Recibos & Comprovantes', icon: FileText },
        { id: 'reports', label: 'Relatórios Operacionais', icon: TrendingUp },
        { id: 'used_sales', label: 'Vendas Usados', icon: Package },
      ]
    },
    {
      title: 'ADMINISTRAÇÃO',
      items: [
        { id: 'companies', label: 'Minha Empresa', icon: Settings },
        { id: 'employees', label: 'Usuários & Equipe', icon: Users },
        { id: 'my_profile', label: 'Meu Perfil', icon: User },
        { id: 'trash', label: 'Lixeira (30 dias)', icon: Trash2 },
      ]
    }
  ];

  // Role permission filtering for categories
  const filterItemByRole = (itemId: string): boolean => {
    if (PermissionCore.isPlatformAdmin(permissions) || PermissionCore.isTenantAdmin(permissions)) {
      return true;
    }
    if (userRole === 'employee' || userRole === 'technician') {
      return ['dashboard', 'my_profile', 'technical_visits', 'budgets', 'label_generator', 'appliance_expert', 'technical_library', 'spare_parts', 'clients'].includes(itemId);
    }
    if (userRole === 'attendant') {
      return ['dashboard', 'my_profile', 'clients', 'technical_visits', 'budgets', 'receipts', 'label_generator', 'technical_library'].includes(itemId);
    }
    if (userRole === 'manager') {
      return itemId !== 'companies' && itemId !== 'employees';
    }
    return true;
  };

  const handleNavigate = (viewId: string) => {
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMobile();
  };

  const renderNavItems = () => (
    <nav className="flex-1 p-3.5 md:p-4 space-y-1 overflow-y-auto overscroll-contain">
      {userRole === 'super_admin' && (
        <div className={`pb-3 border-b mb-3 ${darkMode ? 'border-[#2D3135]' : 'border-slate-100'}`}>
          <button
            onClick={() => {
              exitTenant();
              closeMobile();
            }}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all cursor-pointer border border-indigo-400/30 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">← Voltar</span>
          </button>
        </div>
      )}

      {menuCategories.map((cat, catIdx) => {
        const filteredGroupItems = cat.items.filter(item => filterItemByRole(item.id));
        if (filteredGroupItems.length === 0) return null;

        return (
          <div key={catIdx} className="pt-2 pb-1 space-y-1">
            <p className={`text-[10px] font-semibold uppercase tracking-wider px-3 pb-1 ${darkMode ? 'text-zinc-500' : 'text-slate-400'}`}>
              {cat.title}
            </p>
            {filteredGroupItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              const isHighlighted = item.id === 'technical_library';

              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`
                    w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer text-left
                    ${isActive 
                      ? 'bg-sky-600 text-white font-semibold shadow-xs' 
                      : isHighlighted
                        ? darkMode
                          ? 'text-sky-300 bg-sky-950/40 border border-sky-800/50 hover:bg-sky-900/60'
                          : 'text-sky-900 bg-sky-50 border border-sky-200 hover:bg-sky-100'
                        : darkMode 
                          ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }
                  `}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${
                      isActive 
                        ? 'text-white' 
                        : isHighlighted 
                          ? 'text-sky-500' 
                          : darkMode ? 'text-zinc-400' : 'text-slate-500'
                    }`} />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge && !isActive && (
                    <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                      item.badge === 'Principal'
                        ? 'bg-sky-500 text-white'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const renderFooter = (isMobileDrawer = false) => (
    <div className={`p-3.5 md:p-4 border-t space-y-2.5 md:space-y-3 ${
      isMobileDrawer ? 'pb-[max(1rem,env(safe-area-inset-bottom))]' : ''
    } ${darkMode ? 'border-[#2D3135] bg-[#141517]' : 'border-slate-100 bg-slate-50'}`}>
      {/* User info card only on Mobile Drawer (Desktop user card is already prominent in the top Header) */}
      {isMobileDrawer && (
        <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
          darkMode ? 'bg-[#121315] border-[#2D3135] text-white' : 'bg-white border-slate-200 text-slate-800 shadow-sm'
        }`}>
          <div className="flex items-center space-x-2.5 min-w-0">
            {userPhoto && !userPhotoError ? (
              <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-emerald-500/30 bg-zinc-800">
                <img 
                  src={userPhoto} 
                  alt={userName} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setUserPhotoError(true)}
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold text-xs shrink-0">
                {userInitial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                {userName}
              </p>
              <p className="text-[10px] text-zinc-400 truncate">
                {userRole === 'super_admin' ? 'Super Administrador' : ((userRole === 'admin' || userRole === 'tenant_admin' || authProfile?.role === 'admin' || authProfile?.accessRole === 'admin') ? 'Administrador' : (authProfile?.cargo || identity?.employee?.cargo || 'Colaborador'))}
              </p>
            </div>
          </div>
        </div>
      )}

      {userRole === 'super_admin' && (
        <button
          onClick={() => {
            exitTenant();
            if (isMobileDrawer) closeMobile();
          }}
          className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 shadow-sm border border-amber-500 cursor-pointer transition-all active:scale-95"
          title="Sair do modo de suporte e retornar ao painel central"
        >
          <LogOut className="w-3.5 h-3.5 text-amber-100" />
          <span>Encerrar Suporte SuperAdmin</span>
        </button>
      )}

      <button
        onClick={() => {
          if (isMobileDrawer) closeMobile();
          logout();
        }}
        className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 font-semibold text-xs py-2 px-3 rounded-xl flex items-center justify-center space-x-1.5 transition-all cursor-pointer active:scale-95"
        title="Encerrar Sessão Ativa no NexusTech OS"
      >
        <LogOut className="w-3.5 h-3.5 text-rose-500" />
        <span>Sair da Conta (Logout)</span>
      </button>

      <div className={`flex items-center justify-between text-xs pt-1.5 border-t ${darkMode ? 'text-zinc-400 border-[#2D3135]' : 'text-slate-500 border-slate-200'}`}>
        <span className="text-[10px] font-mono">v1.0.0</span>
        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
          NexusTech OS
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Navigation Header */}
      <div className={`md:hidden flex flex-col border-b sticky top-0 z-40 transition-colors duration-200 ${
        darkMode ? 'bg-[#1A1C1E] text-white border-[#2D3135]' : 'bg-white text-slate-800 border-slate-200 shadow-xs'
      } pt-[env(safe-area-inset-top,0px)]`}>
        <div className="flex items-center justify-between px-3 py-2.5">
          <div className="flex items-center space-x-2.5 min-w-0">
            {companyLogo && !logoLoadError ? (
              <div className="w-8 h-8 shrink-0 flex items-center justify-center overflow-hidden rounded-md bg-transparent">
                <img 
                  src={companyLogo} 
                  alt={activeCompany?.name || 'Logo'} 
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoLoadError(true)}
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center font-bold text-xs text-white shrink-0">
                {companyInitial}
              </div>
            )}
            <div className="min-w-0">
              <h1 className={`font-bold text-xs tracking-tight truncate max-w-[150px] sm:max-w-[200px] ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                {activeCompany?.name || 'Empresa'}
              </h1>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">Tenant Operacional</p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Quick theme button on mobile header */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                darkMode 
                  ? 'bg-zinc-800 text-amber-400 border-zinc-700' 
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
              title="Alternar Tema (Claro / Escuro)"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            {userRole === 'super_admin' && (
              <button
                onClick={exitTenant}
                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1 cursor-pointer transition-all active:scale-95 border border-indigo-400/30"
                title="Voltar ao Painel Central"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>← Voltar</span>
              </button>
            )}

            <button
              onClick={toggleMobile}
              className={`p-1.5 rounded-lg cursor-pointer ${darkMode ? 'text-zinc-300 hover:text-white bg-zinc-800/80' : 'text-slate-700 hover:text-slate-900 bg-slate-100'}`}
              aria-label="Abrir ou fechar menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Action bar to exit SuperAdmin on mobile */}
        {userRole === 'super_admin' && (
          <div className="bg-amber-950/80 px-3 py-1.5 border-t border-amber-800/80 flex items-center justify-between text-amber-200">
            <span className="text-[10px] font-bold truncate">Modo de Suporte</span>
            <button
              onClick={handleLogoutSuperAdminLocal}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[10px] font-bold flex items-center space-x-1 transition-all active:scale-95 border border-amber-400/50 shrink-0 cursor-pointer shadow-xs"
              title="Fixar colaborador logado neste celular"
            >
              <LogOut className="w-3 h-3" />
              <span>Encerrar Suporte</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
            onClick={closeMobile}
            aria-hidden="true"
          />

          {/* Drawer Container Panel */}
          <aside className={`
            relative h-[100dvh] w-[85vw] max-w-xs sm:max-w-sm flex flex-col overflow-hidden shadow-2xl z-10 transition-transform duration-300 ease-out
            ${darkMode 
              ? 'bg-[#1A1C1E] text-white border-r border-[#2D3135]' 
              : 'bg-white text-slate-800 border-r border-slate-200'
            }
          `}>
            {/* Drawer Header */}
            <div className={`p-4 border-b flex items-center justify-between pt-[max(1rem,env(safe-area-inset-top,0px))] ${
              darkMode ? 'border-[#2D3135] bg-[#141517]' : 'border-slate-100 bg-slate-50'
            }`}>
              <div className="flex items-center space-x-3 min-w-0">
                {companyLogo && !logoLoadError ? (
                  <div className="w-10 h-9 shrink-0 flex items-center justify-center overflow-hidden rounded-md bg-transparent">
                    <img 
                      src={companyLogo} 
                      alt={activeCompany?.name || 'Logotipo da Empresa'} 
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoLoadError(true)}
                    />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-bold text-sm text-white shrink-0">
                    {companyInitial}
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className={`font-bold text-xs tracking-tight truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
                    {activeCompany?.name || 'Minha Empresa'}
                  </h1>
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 inline-block mt-0.5">
                    PAINEL OPERACIONAL
                  </span>
                </div>
              </div>

              <button
                onClick={closeMobile}
                className={`p-1.5 rounded-lg cursor-pointer ${darkMode ? 'text-zinc-400 hover:text-white bg-zinc-800/80' : 'text-slate-500 hover:text-slate-900 bg-slate-100'}`}
                aria-label="Fechar Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Navigation */}
            {renderNavItems()}

            {/* Drawer Footer */}
            {renderFooter(true)}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar (Permanent) */}
      <aside className={`
        hidden md:flex flex-col w-64 min-h-screen border-r shrink-0 transition-colors duration-200
        ${darkMode 
          ? 'bg-[#1A1C1E] text-white border-[#2D3135]' 
          : 'bg-white text-slate-800 border-slate-200 shadow-sm'
        }
      `}>
        {/* Company Branding */}
        <div className={`p-6 border-b flex items-center space-x-3 ${darkMode ? 'border-[#2D3135]' : 'border-slate-100'}`}>
          {companyLogo && !logoLoadError ? (
            <div className="w-12 h-11 shrink-0 flex items-center justify-center overflow-hidden rounded-lg bg-transparent">
              <img 
                src={companyLogo} 
                alt={activeCompany?.name || 'Logotipo da Empresa'} 
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
                onError={() => setLogoLoadError(true)}
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center font-bold text-base text-white shadow-md shadow-emerald-600/10 shrink-0">
              {companyInitial}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className={`font-bold text-sm tracking-tight truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
              {activeCompany?.name || 'Minha Empresa'}
            </h1>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 inline-block mt-0.5">
              PAINEL OPERACIONAL
            </span>
          </div>
        </div>

        {/* Navigation */}
        {renderNavItems()}

        {/* Footer */}
        {renderFooter(false)}
      </aside>
    </>
  );
}
