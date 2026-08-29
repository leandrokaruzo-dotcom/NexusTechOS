import React, { useState } from 'react';
import TenantSidebar from './TenantSidebar';
import TenantBottomNav from './TenantBottomNav';
import { useApp } from '../contexts/AppContext';

interface TenantLayoutProps {
  children: React.ReactNode;
  activeCompanyName?: string;
  isSupportMode?: boolean;
  onExitSupportMode?: () => void;
}

export default function TenantLayout({
  children,
  activeCompanyName = 'Tenant Operacional',
  isSupportMode = false,
  onExitSupportMode
}: TenantLayoutProps) {
  const { darkMode } = useApp();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  React.useEffect(() => {
    console.log('[TENANTLAYOUT-MOUNT]', 'TenantLayout montou');
    return () => {
      console.log('[TENANTLAYOUT-UNMOUNT]', 'TenantLayout desmontou');
    };
  }, []);

  return (
    <div data-testid="tenant-layout" className={`min-h-[100dvh] font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#0b0f19] text-[#f8fafc]' : 'bg-slate-100 text-slate-900'}`}>
      {/* Support Mode Alert Bar */}
      {isSupportMode && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-4 py-2 flex items-center justify-between text-xs font-bold shadow-lg">
          <div className="flex items-center space-x-2">
            <span className="px-2 py-0.5 rounded bg-black/40 text-[10px] tracking-wider uppercase font-black">
              SUPORTE PLATAFORMA
            </span>
            <span className="truncate">Acesso de auditoria e suporte ativo para {activeCompanyName}</span>
          </div>
          {onExitSupportMode && (
            <button
              onClick={onExitSupportMode}
              className="px-3 py-1 bg-black/50 hover:bg-black/70 text-white rounded-lg transition-colors cursor-pointer text-xs"
            >
              Encerrar Suporte
            </button>
          )}
        </div>
      )}

      {/* Desktop & Mobile Responsive Sidebar */}
      <TenantSidebar 
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onToggleMobile={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      {/* Main Operational Container */}
      <div className={`flex-1 flex flex-col min-w-0 min-h-[100dvh] relative overflow-hidden transition-colors duration-200 ${darkMode ? 'bg-[#0b0f19]' : 'bg-slate-50'} ${isSupportMode ? 'pt-10' : ''}`}>
        <main className="flex-1 p-3 sm:p-5 md:p-8 pb-24 md:pb-8 overflow-y-auto max-w-full">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <TenantBottomNav 
        isMobileMenuOpen={isMobileMenuOpen}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)} 
      />
    </div>
  );
}
