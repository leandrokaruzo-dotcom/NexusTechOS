import React from 'react';
import PlatformSidebar from './PlatformSidebar';

interface PlatformLayoutProps {
  children: React.ReactNode;
  headerTitle?: string;
  headerSubTitle?: string;
  onSearchClick?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export default function PlatformLayout({
  children,
  headerTitle = 'Platform Core Control Center',
  headerSubTitle = 'NexusTech OS • Gestão Global de Plataforma SaaS',
  onSearchClick,
  darkMode,
  onToggleDarkMode
}: PlatformLayoutProps) {
  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#09090b] text-[#fafafa]' : 'bg-slate-900 text-slate-100'}`}>
      <PlatformSidebar />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen relative overflow-hidden bg-[#0d0e12]">
        {children}
      </div>
    </div>
  );
}
