import React from 'react';
import PlatformSidebar from './PlatformSidebar';
import { useApp } from '../contexts/AppContext';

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
}: PlatformLayoutProps) {
  const { darkMode } = useApp();

  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#09090b] text-[#fafafa]' : 'bg-slate-100 text-slate-900'}`}>
      <PlatformSidebar />
      <div className={`flex-1 flex flex-col min-w-0 min-h-screen relative overflow-hidden transition-colors duration-200 ${darkMode ? 'bg-[#0d0e12]' : 'bg-slate-50'}`}>
        {children}
      </div>
    </div>
  );
}
