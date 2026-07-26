import React, { useState } from 'react';
import { 
  LayoutDashboard, User, FileText, Calendar, ClipboardList, Tag, Sparkles, 
  Package, Wrench, DollarSign, Users, Briefcase, TrendingUp, Settings, 
  Trash2, ChevronDown, Check, Sun, Moon, Smartphone, Menu, X, RefreshCw, ArrowLeft,
  BookOpen
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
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
    exitTenant
  } = useApp();

  const [internalMobileOpen, setInternalMobileOpen] = useState(false);
  const [isEditingEmployee, setIsEditingEmployee] = useState(false);

  const isMobileMenuOpen = isMobileOpen !== undefined ? isMobileOpen : internalMobileOpen;
  const toggleMobile = onToggleMobile || (() => setInternalMobileOpen(!internalMobileOpen));
  const closeMobile = onCloseMobile || (() => setInternalMobileOpen(false));

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];

  const currentDeviceToken = typeof window !== 'undefined' ? (localStorage.getItem('multirecibo_device_id_token') || '') : '';
  const selectedEmpObj = employees.find(emp => emp.id === loggedEmployeeId);
  const isCurrentDeviceLinkedToThisEmployee = !!(selectedEmpObj && selectedEmpObj.deviceIdToken && selectedEmpObj.deviceIdToken === currentDeviceToken);

  const tenantMenuItems = [
    { id: 'dashboard', label: 'Painel Operacional', icon: LayoutDashboard },
    { id: 'my_profile', label: 'Meu Perfil', icon: User },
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

  let visibleMenuItems = tenantMenuItems;
  if (userRole === 'employee' || userRole === 'technician') {
    visibleMenuItems = tenantMenuItems.filter(item => 
      ['dashboard', 'my_profile', 'technical_visits', 'budgets', 'label_generator', 'appliance_expert', 'technical_library', 'spare_parts', 'clients'].includes(item.id)
    );
  } else if (userRole === 'attendant') {
    visibleMenuItems = tenantMenuItems.filter(item => 
      ['dashboard', 'my_profile', 'clients', 'technical_visits', 'budgets', 'receipts', 'label_generator', 'technical_library'].includes(item.id)
    );
  } else if (userRole === 'manager') {
    visibleMenuItems = tenantMenuItems.filter(item => 
      item.id !== 'companies' && item.id !== 'employees'
    );
  }

  const handleNavigate = (viewId: string) => {
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeMobile();
  };

  return (
    <>
      {/* Mobile Top Navigation Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-[#1A1C1E] text-white border-b border-[#2D3135] sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center font-black text-xs text-white">
            {activeCompany?.name?.charAt(0) || 'E'}
          </div>
          <div>
            <h1 className="font-extrabold text-sm tracking-tight text-white truncate max-w-[140px]">
              {activeCompany?.name || 'Empresa'}
            </h1>
            <p className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">Tenant Operacional</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {userRole === 'super_admin' && (
            <button
              onClick={exitTenant}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>← Platform</span>
            </button>
          )}
          <button
            onClick={toggleMobile}
            className="p-2 text-zinc-300 hover:text-white rounded-lg bg-zinc-800/60"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop & Mobile Sidebar */}
      <aside className={`
        ${isMobileMenuOpen ? 'block' : 'hidden'} 
        md:flex flex-col w-full md:w-64 bg-[#1A1C1E] text-white min-h-screen border-r border-[#2D3135] shrink-0
      `}>
        {/* Company Branding */}
        <div className="p-6 border-b border-[#2D3135] hidden md:flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center font-black text-base text-white shadow-lg shadow-emerald-600/20">
            {activeCompany?.name?.charAt(0) || 'E'}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-extrabold text-sm tracking-tight text-white truncate">
              {activeCompany?.name || 'Minha Empresa'}
            </h1>
            <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 inline-block mt-0.5">
              TENANT OPERACIONAL
            </span>
          </div>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {/* SUPER_ADMIN Return Button */}
          {userRole === 'super_admin' && (
            <div className="pb-3 border-b border-[#2D3135] mb-3">
              <button
                onClick={exitTenant}
                className="w-full flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white shadow-lg shadow-indigo-600/25 transition-all cursor-pointer border border-indigo-400/30 active:scale-95"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="truncate">← Voltar ao NexusTech Platform</span>
              </button>
            </div>
          )}

          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-wider px-3 pb-2">
            Menu Principal
          </p>
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`
                  w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-left
                  ${isActive 
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' 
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

        {/* Employee & Device selector in Footer */}
        <div className="p-4 border-t border-[#2D3135] bg-[#141517] space-y-3">
          <div>
            <div className="flex items-center justify-between text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-1">
              <span>Técnico em Uso</span>
              {loggedEmployeeId && (
                <button
                  onClick={() => setIsEditingEmployee(!isEditingEmployee)}
                  className="text-emerald-400 hover:underline cursor-pointer"
                >
                  {isEditingEmployee ? 'Concluir' : 'Trocar'}
                </button>
              )}
            </div>
            
            <select
              value={loggedEmployeeId}
              onChange={(e) => handleLoggedEmployeeIdChange(e.target.value)}
              className="w-full bg-[#121315] text-white text-xs font-bold py-1.5 px-2.5 rounded-xl border border-[#2D3135] focus:outline-none focus:border-emerald-500"
            >
              <option value="">-- Nenhum Selecionado --</option>
              {employees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name} ({emp.role === 'admin' ? 'Admin' : 'Técnico'})</option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400 pt-1 border-t border-[#2D3135]">
            <span className="text-[10px] font-mono text-zinc-500">v1.0.0</span>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
              title="Alternar Tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
