import React from 'react';
import { LayoutDashboard, ClipboardList, Calendar, Users, Menu, FileText, PlusCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface TenantBottomNavProps {
  onOpenMobileMenu?: () => void;
}

export default function TenantBottomNav({ onOpenMobileMenu }: TenantBottomNavProps) {
  const { currentView, setCurrentView, userRole } = useApp();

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
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1A1C1E]/95 backdrop-blur-md border-t border-[#2D3135] px-2 py-1.5 flex items-center justify-around shadow-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentView === item.id;
        return (
          <button
            key={item.id}
            onClick={() => handleNav(item.id)}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl transition-all ${
              isActive 
                ? 'text-emerald-400 font-extrabold' 
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-emerald-400 scale-110' : 'text-zinc-400'}`} />
            <span className="text-[10px] tracking-tight">{item.label}</span>
          </button>
        );
      })}

      <button
        onClick={onOpenMobileMenu}
        className="flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-xl text-zinc-400 hover:text-zinc-200"
      >
        <Menu className="w-5 h-5 mb-0.5 text-zinc-400" />
        <span className="text-[10px] tracking-tight">Menu</span>
      </button>
    </div>
  );
}
