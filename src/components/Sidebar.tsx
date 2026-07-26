import { useState } from 'react';
import { LayoutDashboard, FileText, ClipboardList, Users, Building2, TrendingUp, Settings, ChevronDown, Check, Briefcase, Package, Menu, X, Wrench, DollarSign, Sun, Moon, Smartphone, Calendar, Shield, Trash2, Tag, Sparkles, Cloud, Blocks, Activity, ShieldCheck, Sliders, Award, Layers, BookOpen } from 'lucide-react';
import { Company, Employee, UserRole, ViewMode } from '../types';

interface SidebarProps {
  currentView: string;
  onViewChange: (view: string) => void;
  companies: Company[];
  activeCompanyId: string;
  onActiveCompanyChange: (id: string) => void;
  isSyncing?: boolean;
  cloudConnectionStatus?: 'syncing' | 'online' | 'offline';
  isFinanceUnlocked?: boolean;
  financePassword?: string;
  onLockFinance?: () => void;
  userRole: UserRole | string;
  onUserRoleChange: (role: any) => void;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  isSupportMode?: boolean;
  onExitSupportMode?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  appVersion?: string;
  onOpenChangelog?: () => void;
  onOpenInstallModal?: () => void;
  employees: Employee[];
  loggedEmployeeId?: string;
  onLoggedEmployeeIdChange: (id: string) => void;
  onLinkDeviceToEmployee?: (id: string) => void;
  onUnlinkDeviceForEmployee?: (id: string) => void;
}

export default function Sidebar({
  currentView,
  onViewChange,
  companies,
  activeCompanyId,
  onActiveCompanyChange,
  isSyncing = false,
  cloudConnectionStatus = 'syncing',
  isFinanceUnlocked = false,
  financePassword = '',
  onLockFinance,
  userRole = 'super_admin',
  onUserRoleChange,
  viewMode = 'platform_core',
  onViewModeChange,
  isSupportMode = false,
  onExitSupportMode,
  darkMode = false,
  onToggleDarkMode,
  appVersion = 'v1.0',
  onOpenChangelog,
  onOpenInstallModal,
  employees,
  loggedEmployeeId = '',
  onLoggedEmployeeIdChange,
  onLinkDeviceToEmployee,
  onUnlinkDeviceForEmployee,
}: SidebarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isVerifyingPassword, setIsVerifyingPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isEditingEmployee, setIsEditingEmployee] = useState(false);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  const brandColor = activeCompany?.primaryColor || '#10b981';

  const currentDeviceToken = typeof window !== 'undefined' ? (localStorage.getItem('multirecibo_device_id_token') || '') : '';
  const selectedEmpObj = employees.find(emp => emp.id === loggedEmployeeId);
  const isCurrentDeviceLinkedToThisEmployee = !!(selectedEmpObj && selectedEmpObj.deviceIdToken && selectedEmpObj.deviceIdToken === currentDeviceToken);

  // Platform Core Navigation Items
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

  // Tenant Operational Navigation Items
  const tenantMenuItems = [
    { id: 'dashboard', label: 'Painel Operacional', icon: LayoutDashboard },
    { id: 'receipts', label: 'Recibos', icon: FileText },
    { id: 'technical_visits', label: 'Visitas Técnicas / Agenda', icon: Calendar },
    { id: 'budgets', label: 'Ordens de Serviço', icon: ClipboardList },
    { id: 'label_generator', label: 'Etiquetas', icon: Tag },
    { id: 'appliance_expert', label: 'IA Especialista', icon: Sparkles },
    { id: 'technical_library', label: 'Biblioteca Técnica', icon: BookOpen },
    { id: 'used_sales', label: 'Vendas Usadas', icon: Package },
    { id: 'spare_parts', label: 'Banco de Peças / Estoque', icon: Wrench },
    { id: 'cash_flow', label: 'Fluxo de Caixa', icon: DollarSign },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'employees', label: 'Usuários e Equipe', icon: Users },
    { id: 'reports', label: 'Relatórios Operacionais', icon: TrendingUp },
    { id: 'companies', label: 'Configurações da Empresa', icon: Settings },
    { id: 'trash', label: 'Lixeira (30 dias)', icon: Trash2 },
  ];

  let visibleMenuItems = viewMode === 'platform_core' ? platformCoreMenuItems : tenantMenuItems;

  if (viewMode === 'tenant' && userRole === 'employee') {
    visibleMenuItems = tenantMenuItems.filter(item => 
      item.id === 'clients' || item.id === 'budgets' || item.id === 'technical_visits' || item.id === 'label_generator' || item.id === 'appliance_expert' || item.id === 'technical_library'
    );
  }

  const handleRoleChange = (newRole: 'admin' | 'employee') => {
    if (newRole === 'employee') {
      onUserRoleChange('employee');
      setIsVerifyingPassword(false);
      setPasswordInput('');
      setErrorMsg('');
    } else {
      if (!financePassword) {
        onUserRoleChange('admin');
        alert('Atenção: Cadastre uma senha de segurança na aba "Integrações" para proteger a área de Administrador.');
      } else {
        setIsVerifyingPassword(true);
      }
    }
  };

  const handleVerifyPassword = () => {
    if (passwordInput === financePassword) {
      onUserRoleChange('admin');
      setIsVerifyingPassword(false);
      setPasswordInput('');
      setErrorMsg('');
    } else {
      setErrorMsg('Senha incorreta!');
      setTimeout(() => setErrorMsg(''), 3000);
    }
  };


  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[#1A1C1E] text-white min-h-screen border-r border-[#2D3135]">
        {/* Header Branding */}
        <div className="p-6 border-b border-[#2D3135] flex items-center space-x-3">
          <img 
            src={activeCompany?.logoUrl || "/logo.jpg"} 
            alt="NexusTech OS" 
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-cover border border-gray-700/50 shadow-sm bg-white"
          />
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-white bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              {viewMode === 'platform_core' ? 'NexusTech OS' : (activeCompany?.name || 'Tenant OS')}
            </h1>
            <p className="text-[10px] text-cyan-400 font-bold uppercase tracking-widest leading-none">
              {viewMode === 'platform_core' ? 'Platform Core' : 'Tenant Operational'}
            </p>
          </div>
        </div>

        {/* Environment Switcher: Platform Core vs Tenant */}
        {userRole === 'super_admin' && (
          <div className="p-3 border-b border-[#2D3135] bg-zinc-900/80">
            <div className="text-[9px] font-black uppercase tracking-wider text-zinc-500 mb-1.5 flex items-center justify-between">
              <span>Ambiente Ativo</span>
              <span className="text-indigo-400 font-mono">SAAS CORE</span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  if (onViewModeChange) onViewModeChange('platform_core');
                  onViewChange('saas_companies');
                }}
                className={`py-1.5 px-2 rounded text-[10px] font-extrabold text-center transition-all cursor-pointer ${
                  viewMode === 'platform_core'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                Platform Core
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onViewModeChange) onViewModeChange('tenant');
                  onViewChange('dashboard');
                }}
                className={`py-1.5 px-2 rounded text-[10px] font-extrabold text-center transition-all cursor-pointer ${
                  viewMode === 'tenant'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                Tenant
              </button>
            </div>
          </div>
        )}



        {/* Employee Identity Selector */}
        {(userRole === 'employee' || userRole === 'admin') && (
          <div className="p-3 border-b border-[#2D3135] bg-[#1F2224]/30">
            {loggedEmployeeId && !isEditingEmployee ? (
              <div className="flex items-center justify-between bg-[#2D3135]/60 p-2.5 rounded-lg border border-gray-700/40">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                  <div className="min-w-0">
                    <span className="block text-[8px] text-emerald-400 font-bold uppercase tracking-wider leading-none">Funcionário Ativo</span>
                    <span className="block text-xs font-bold text-white truncate mt-0.5" title={selectedEmpObj?.name}>
                      {selectedEmpObj?.name || 'Funcionário'}
                    </span>
                  </div>
                </div>
                {userRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => setIsEditingEmployee(true)}
                    className="text-[9px] font-semibold text-sky-400 hover:text-sky-300 underline shrink-0 cursor-pointer pl-2"
                  >
                    Alterar
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-[#2D3135] p-2.5 rounded-lg border border-gray-700/40 space-y-2">
                <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                  Selecionar Funcionário
                </label>
                <div className="relative flex flex-col">
                  <select
                    value={loggedEmployeeId}
                    disabled={userRole === 'employee' && !!loggedEmployeeId}
                    onChange={(e) => {
                      onLoggedEmployeeIdChange(e.target.value);
                      setIsEditingEmployee(false);
                    }}
                    className="w-full bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-6 appearance-none border-0 p-0 disabled:opacity-75"
                  >
                    <option value="" className="bg-[#1A1C1E] text-gray-400">
                      -- Selecione seu Nome --
                    </option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id} className="bg-[#1A1C1E] text-white">
                        {emp.name} ({emp.role || 'Técnico'})
                      </option>
                    ))}
                  </select>
                  {userRole === 'admin' && (
                    <div className="absolute right-0 top-0 pointer-events-none text-gray-400">
                      <ChevronDown className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                {isEditingEmployee && (
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => setIsEditingEmployee(false)}
                      className="text-[9px] font-semibold text-gray-400 hover:text-gray-300 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                id={`sidebar-nav-${item.id}`}
                onClick={() => onViewChange(item.id)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'text-white font-semibold shadow-sm'
                    : 'text-gray-400 hover:bg-[#2D3135] hover:text-white'
                }`}
                style={isActive ? { backgroundColor: brandColor } : undefined}
              >
                <Icon className="w-4 h-4" style={{ color: isActive ? '#ffffff' : '#9ca3af' }} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>


        {/* Cloud Status Indicator */}
        <div className="mx-4 mb-2 p-3 bg-slate-800/40 border border-slate-700/50 rounded-xl flex items-center space-x-2">
          {cloudConnectionStatus === 'syncing' ? (
            <>
              <svg className="animate-spin h-3.5 w-3.5 text-indigo-400 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">Sincronizando...</span>
                <span className="text-[8px] text-gray-500 font-medium truncate">Salvando na nuvem</span>
              </div>
            </>
          ) : cloudConnectionStatus === 'online' ? (
            <>
              <div className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Nuvem Ativa</span>
                <span className="text-[8px] text-gray-400 font-medium truncate">Sincronia automática</span>
              </div>
            </>
          ) : (
            <>
              <div className="relative flex h-2 w-2 shrink-0">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 animate-pulse"></span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Modo Local (Offline)</span>
                <span className="text-[8px] text-gray-400 font-medium truncate">Salvo no aparelho</span>
              </div>
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-[#2D3135] text-center text-[10px] text-gray-500 flex flex-col items-center gap-1.5 bg-[#151719]/40">
          {userRole === 'employee' && !isVerifyingPassword && (
            <button
              onClick={() => {
                if (!financePassword) {
                  onUserRoleChange('admin');
                } else {
                  setIsVerifyingPassword(true);
                }
              }}
              className="w-full mb-2 py-2 px-3 bg-slate-800/40 hover:bg-slate-800/80 border border-slate-700/50 rounded-xl text-[10px] text-gray-400 font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
            >
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              <span>Acesso Administrativo</span>
            </button>
          )}

          {isVerifyingPassword && (
            <div className="w-full bg-[#2D3135] p-3 rounded-xl border border-gray-700/60 shadow-sm space-y-2 mb-2 text-left">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center">
                Confirmar Senha Admin
              </label>
              <input
                type="password"
                placeholder="Senha Admin"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleVerifyPassword();
                }}
                className="w-full bg-[#1A1C1E] text-white py-1 px-2 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono text-center"
                autoFocus
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleVerifyPassword}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] py-1 rounded font-bold transition-all cursor-pointer"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsVerifyingPassword(false);
                    setPasswordInput('');
                  }}
                  className="bg-gray-700 hover:bg-gray-600 text-gray-300 text-[10px] py-1 px-2 rounded font-medium transition-all cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
              {errorMsg && (
                <p className="text-[10px] text-rose-400 font-semibold text-center animate-pulse">{errorMsg}</p>
              )}
            </div>
          )}


          <p>© 2026 EletroRefrigeração</p>
          <button
            onClick={onOpenChangelog}
            className="px-2.5 py-1 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-900/30 hover:border-indigo-500/50 rounded-full font-mono text-[9px] text-indigo-400 transition-all cursor-pointer flex items-center gap-1 active:scale-95 shadow-sm"
            title="Ver Histórico de Atualizações"
          >
            <Sparkles className="w-2.5 h-2.5 animate-pulse text-indigo-400" />
            <span>Versão {appVersion}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-2.5 bg-[#1A1C1E] border-b border-[#2D3135] text-white sticky top-0 z-40">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-1 hover:bg-[#2D3135] rounded-md text-white transition-colors cursor-pointer mr-1"
            title="Abrir Menu"
            id="mobile-menu-toggle-btn"
          >
            <Menu className="w-5 h-5 text-gray-300" />
          </button>
          <img 
            src={activeCompany?.logoUrl || "/logo.jpg"} 
            alt="EletroRefrigeração" 
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-md object-cover border border-gray-700/50 bg-white"
          />
          <span className="font-extrabold tracking-tight text-xs text-white bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">EletroRefrigeração</span>
        </div>
        
        {/* Compact Mobile Company Select & Sync indicator */}
        <div className="flex items-center space-x-2 max-w-[65%]">
          {isSyncing ? (
            <div className="flex items-center space-x-1 bg-indigo-950/40 border border-indigo-900/30 rounded-full px-2 py-0.5 text-[8px] text-indigo-400 font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
              <span>SYNC</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 bg-emerald-950/40 border border-emerald-900/30 rounded-full px-2 py-0.5 text-[8px] text-emerald-400 font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
              <span>NUVEM</span>
            </div>
          )}


          {activeCompany && (
            <div className="bg-[#2D3135] rounded-lg border border-gray-700/60 px-2 py-1 text-white text-[11px] font-semibold truncate max-w-[120px]" title={activeCompany.name}>
              {activeCompany.name}
            </div>
          )}
        </div>
      </header>

      {/* Mobile Menu Slide-out Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Dark Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          
          {/* Drawer Body */}
          <div className="relative flex flex-col w-72 max-w-xs bg-[#1A1C1E] text-white h-full border-r border-[#2D3135] shadow-2xl z-50 animate-slide-right flex-1">
            {/* Header branding */}
            <div className="p-4 border-b border-[#2D3135] flex items-center justify-between bg-[#151719]">
              <div className="flex items-center space-x-2.5">
                <img 
                  src={activeCompany?.logoUrl || "/logo.jpg"} 
                  alt="EletroRefrigeração" 
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-md object-cover border border-gray-700/50 bg-white"
                />
                <div>
                  <span className="font-extrabold tracking-tight text-sm block text-white bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">Eletro</span>
                  <span className="text-[9px] text-cyan-400 block font-bold uppercase tracking-widest leading-none">Refrigeração</span>
                </div>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 hover:bg-[#2D3135] rounded-lg text-gray-400 hover:text-white cursor-pointer transition-colors"
                title="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>



            {/* Employee Identity Selector (Mobile) */}
            {(userRole === 'employee' || userRole === 'admin') && (
              <div className="p-3 border-b border-[#2D3135] bg-[#1F2224]/30">
                {loggedEmployeeId && !isEditingEmployee ? (
                  <div className="flex items-center justify-between bg-[#2D3135]/60 p-2.5 rounded-lg border border-gray-700/40">
                    <div className="flex items-center space-x-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                      <div className="min-w-0">
                        <span className="block text-[8px] text-emerald-400 font-bold uppercase tracking-wider leading-none">Funcionário Ativo</span>
                        <span className="block text-xs font-bold text-white truncate mt-0.5" title={selectedEmpObj?.name}>
                          {selectedEmpObj?.name || 'Funcionário'}
                        </span>
                      </div>
                    </div>
                    {userRole === 'admin' && (
                      <button
                        type="button"
                        onClick={() => setIsEditingEmployee(true)}
                        className="text-[9px] font-semibold text-sky-400 hover:text-sky-300 underline shrink-0 cursor-pointer pl-2"
                      >
                        Alterar
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#2D3135] p-2.5 rounded-lg border border-gray-700/40 space-y-2">
                    <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                      Selecionar Funcionário
                    </label>
                    <div className="relative flex flex-col">
                      <select
                        value={loggedEmployeeId}
                        disabled={userRole === 'employee' && !!loggedEmployeeId}
                        onChange={(e) => {
                          onLoggedEmployeeIdChange(e.target.value);
                          setIsEditingEmployee(false);
                        }}
                        className="w-full bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer pr-6 appearance-none border-0 p-0 disabled:opacity-75"
                      >
                        <option value="" className="bg-[#1A1C1E] text-gray-400">
                          -- Selecione seu Nome --
                        </option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.id} className="bg-[#1A1C1E] text-white">
                            {emp.name} ({emp.role || 'Técnico'})
                          </option>
                        ))}
                      </select>
                      {userRole === 'admin' && (
                        <div className="absolute right-0 top-0 pointer-events-none text-gray-400">
                          <ChevronDown className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    {isEditingEmployee && (
                      <div className="text-right">
                        <button
                          type="button"
                          onClick={() => setIsEditingEmployee(false)}
                          className="text-[9px] font-semibold text-gray-400 hover:text-gray-300 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Navigation Menu Links Organized by Categories */}
            <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
              {/* Category Group 1: Atendimento */}
              <div>
                <span className="text-[9px] font-black uppercase tracking-wider text-sky-400 px-2 block mb-1.5">
                  Atendimento
                </span>
                <div className="space-y-1">
                  {visibleMenuItems
                    .filter(i => ['budgets', 'technical_visits', 'clients', 'receipts', 'label_generator'].includes(i.id))
                    .map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                        <button
                          key={item.id}
                          id={`mobile-drawer-nav-${item.id}`}
                          onClick={() => {
                            onViewChange(item.id);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 ${
                            isActive
                              ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-sky-400'}`} />
                            <span>{item.label}</span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Category Group 2: Técnico & IA */}
              <div>
                <span className="text-[9px] font-black uppercase tracking-wider text-cyan-400 px-2 block mb-1.5">
                  Técnico & IA
                </span>
                <div className="space-y-1">
                  {visibleMenuItems
                    .filter(i => ['appliance_expert', 'spare_parts', ...(viewMode === 'platform_core' ? ['platform_operations'] : [])].includes(i.id))
                    .map((item) => {
                      const Icon = item.icon;
                      const isActive = currentView === item.id;
                      return (
                        <button
                          key={item.id}
                          id={`mobile-drawer-nav-${item.id}`}
                          onClick={() => {
                            onViewChange(item.id);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 ${
                            isActive
                              ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-cyan-400'}`} />
                            <span>{item.label}</span>
                          </div>
                          {item.id === 'appliance_expert' && (
                            <span className="text-[8px] bg-sky-400 text-slate-950 font-black px-1.5 py-0.5 rounded-full uppercase">
                              IA
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Category Group 3: Financeiro */}
              {userRole === 'admin' && (
                <div>
                  <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 px-2 block mb-1.5">
                    Financeiro
                  </span>
                  <div className="space-y-1">
                    {visibleMenuItems
                      .filter(i => ['cash_flow', 'reports', 'used_sales'].includes(i.id))
                      .map((item) => {
                        const Icon = item.icon;
                        const isActive = currentView === item.id;
                        return (
                          <button
                            key={item.id}
                            id={`mobile-drawer-nav-${item.id}`}
                            onClick={() => {
                              onViewChange(item.id);
                              setIsMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 ${
                              isActive
                                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-emerald-400'}`} />
                              <span>{item.label}</span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Category Group 4: Administração */}
              {userRole === 'admin' && (
                <div>
                  <span className="text-[9px] font-black uppercase tracking-wider text-indigo-400 px-2 block mb-1.5">
                    Administração
                  </span>
                  <div className="space-y-1">
                    {visibleMenuItems
                      .filter(i => ['dashboard', 'companies', 'employees', 'trash', ...(viewMode === 'platform_core' ? ['security_governance', 'experience_center', 'release_management', 'api_integration'] : [])].includes(i.id))
                      .map((item) => {
                        const Icon = item.icon;
                        const isActive = currentView === item.id;
                        return (
                          <button
                            key={item.id}
                            id={`mobile-drawer-nav-${item.id}`}
                            onClick={() => {
                              onViewChange(item.id);
                              setIsMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 ${
                              isActive
                                ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20'
                                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5">
                              <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-indigo-400'}`} />
                              <span>{item.label}</span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </nav>

            {/* Drawer Footer controls */}
            <div className="p-4 border-t border-[#2D3135] space-y-3 bg-[#151719]">
              
              {onToggleDarkMode && (
                <button
                  onClick={onToggleDarkMode}
                  className="w-full flex items-center justify-between p-2.5 bg-[#2D3135] hover:bg-gray-700/60 border border-gray-700/60 rounded-xl text-[10px] text-gray-300 transition-colors cursor-pointer"
                >
                  <span className="font-semibold uppercase tracking-wider">Modo Escuro</span>
                  {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400 fill-amber-400" /> : <Moon className="w-3.5 h-3.5 text-gray-400" />}
                </button>
              )}



              {userRole === 'employee' && !isVerifyingPassword && (
                <button
                  onClick={() => {
                    if (!financePassword) {
                      onUserRoleChange('admin');
                    } else {
                      setIsVerifyingPassword(true);
                    }
                  }}
                  className="w-full p-2.5 bg-slate-800/40 hover:bg-slate-800/80 border border-slate-700/50 rounded-xl text-[10px] text-gray-400 font-bold flex items-center justify-between transition-all cursor-pointer shadow-sm"
                >
                  <span className="font-semibold uppercase tracking-wider">Acesso Administrativo</span>
                  <Shield className="w-3.5 h-3.5 text-slate-500" />
                </button>
              )}

              {isVerifyingPassword && (
                <div className="w-full bg-[#2D3135] p-3 rounded-xl border border-gray-700/60 shadow-sm space-y-2 text-left">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider text-center">
                    Confirmar Senha Admin
                  </label>
                  <input
                    type="password"
                    placeholder="Senha Admin"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleVerifyPassword();
                    }}
                    className="w-full bg-[#1A1C1E] text-white py-1 px-2 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none font-mono text-center"
                    autoFocus
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={handleVerifyPassword}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] py-1 rounded font-bold transition-all cursor-pointer"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsVerifyingPassword(false);
                        setPasswordInput('');
                      }}
                      className="bg-gray-700 hover:bg-gray-600 text-gray-300 text-[10px] py-1 px-2 rounded font-medium transition-all cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                  {errorMsg && (
                    <p className="text-[10px] text-rose-400 font-semibold text-center animate-pulse">{errorMsg}</p>
                  )}
                </div>
              )}

              <div className="p-2 bg-slate-800/40 border border-slate-700/50 rounded-xl flex items-center justify-between text-[10px]">
                <span className="text-gray-400">Banco de Dados:</span>
                {isSyncing ? (
                  <span className="text-indigo-400 font-bold flex items-center gap-1">
                    <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Sincronizando
                  </span>
                ) : (
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Nuvem Ativa
                  </span>
                )}
              </div>

              <button
                onClick={() => {
                  if (onOpenChangelog) {
                    onOpenChangelog();
                    setIsMobileMenuOpen(false);
                  }
                }}
                className="p-2.5 bg-slate-800/40 hover:bg-slate-800/80 active:scale-95 border border-slate-700/50 rounded-xl flex items-center justify-between text-[10px] w-full cursor-pointer transition-all"
                title="Ver Histórico de Atualizações"
              >
                <span className="text-gray-400">Versão do App:</span>
                <span className="text-indigo-400 font-mono font-bold flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5 text-indigo-400 animate-pulse" />
                  {appVersion}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-950/95 backdrop-blur-lg border-t border-slate-800/80 text-white flex justify-around py-1.5 px-1 z-40 shadow-2xl">
        {(() => {
          const navItems = [
            { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
            { id: 'budgets', label: 'Atendimento', icon: ClipboardList, badge: undefined },
            { id: 'appliance_expert', label: 'IA Expert', icon: Sparkles, isAi: true },
            { id: 'experience_center', label: 'Notificações', icon: Activity },
          ];

          return (
            <>
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;

                return (
                  <button
                    key={item.id}
                    id={`mobile-bottom-nav-${item.id}`}
                    onClick={() => onViewChange(item.id)}
                    className={`relative flex flex-col items-center flex-1 justify-center py-1.5 px-1 active:scale-90 transition-all duration-150 rounded-xl ${
                      isActive ? 'bg-sky-500/10 text-sky-400' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {/* Active Top Glow Line */}
                    {isActive && (
                      <span className="absolute -top-1.5 w-6 h-1 rounded-full bg-sky-400 shadow-sm shadow-sky-400 animate-pulse" />
                    )}

                    <div className="relative">
                      <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-sky-400' : item.isAi ? 'text-sky-400 animate-pulse' : 'text-slate-400'}`} />
                      {item.isAi && !isActive && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                      )}
                    </div>

                    <span className={`text-[10px] font-black tracking-tight truncate max-w-[64px] ${isActive ? 'text-sky-400 font-extrabold' : 'text-slate-400'}`}>
                      {item.label}
                    </span>
                  </button>
                );
              })}

              {/* Menu Toggle Button */}
              <button
                id="mobile-bottom-nav-menu"
                onClick={() => setIsMobileMenuOpen(true)}
                className="relative flex flex-col items-center flex-1 justify-center py-1.5 px-1 active:scale-90 transition-all duration-150 text-slate-400 hover:text-white"
              >
                <Menu className="w-5 h-5 mb-0.5 text-slate-400" />
                <span className="text-[10px] font-black tracking-tight text-slate-400">
                  Menu
                </span>
              </button>
            </>
          );
        })()}
      </nav>
    </>
  );
}
