import React from 'react';
import { LayoutDashboard, ClipboardList, Calendar, Users, Menu, FileText, PlusCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface TenantBottomNavProps {
  onOpenMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
}

export default function TenantBottomNav({ onOpenMobileMenu, isMobileMenuOpen = false }: TenantBottomNavProps) {
  const { currentView, setCurrentView, userRole, darkMode } = useApp();

  // Hide completely when drawer/menu is open to avoid visual competition
  if (isMobileMenuOpen) {
    return null;
  }

  const handleNav = (viewId: string) => {
    setCurrentView(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems = [
    { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
    { id: 'budgets', label: 'OS / Ordens', icon: ClipboardList },
    { id: 'technical_visits', label: 'Agenda', icon: Calendar },
    { id: 'clients', label: 'Clientes', icon: Users },
  ];

  return (
    <div className={`md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] flex items-center justify-around shadow-sm ${
      darkMode 
        ? 'bg-[#1A1C1E]/95 border-[#2D3135] text-white' 
        : 'bg-white/95 border-slate-200 text-slate-800'
    }`}>
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentView === item.id;
        return (
          <button
            key={item.id}
            onClick={() => handleNav(item.id)}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all cursor-pointer ${
              isActive 
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold' 
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-emerald-600 dark:text-emerald-400 scale-105' : 'text-slate-400 dark:text-zinc-400'}`} />
            <span className="text-[10px] tracking-tight">{item.label}</span>
          </button>
        );
      })}

      <button
        onClick={onOpenMobileMenu}
        className="flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 cursor-pointer"
      >
        <Menu className="w-5 h-5 mb-0.5 text-slate-400 dark:text-zinc-400" />
        <span className="text-[10px] tracking-tight">Menu</span>
      </button>
    </div>
  );
}
