import { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import Sidebar from './Sidebar';
import PWAInstallModal from './PWAInstallModal';
import ViewDispatcher from './ViewDispatcher';
import UniversalSearchModal from './UniversalSearchModal';

import { 
  Search, Sun, Moon, Sparkles, Smartphone, Download, X, 
  AlertCircle, CheckCircle, Calendar, Clock, MapPin, 
  Navigation, Map, Copy, Check, Phone 
} from 'lucide-react';

import { CURRENT_APP_VERSION, CHANGELOG_ENTRIES } from '../utils/changelog';

export default function Layout() {
  const {
    currentView, setCurrentView,
    companies,
    activeCompanyId, handleActiveCompanyChange,
    employees,
    loggedEmployeeId, handleLoggedEmployeeIdChange,
    handleLinkDeviceToEmployee,
    handleUnlinkDeviceForEmployee,
    isSyncing,
    cloudConnectionStatus,
    isFinanceUnlocked,
    financePassword,
    handleLockFinance,
    userRole, handleUserRoleChange,
    viewMode, setViewMode,
    isSupportMode, handleExitTenantSupport,
    darkMode, setDarkMode,
    showChangelogModal, setShowChangelogModal,
    showInstallInstructionsModal, setShowInstallInstructionsModal,
    isLegacyRedirect,
    redirectUrl,
    redirectCountdown,
    notification, setNotification,
    newBudgetAlert, setNewBudgetAlert,
    newTechnicalVisitAlert, setNewTechnicalVisitAlert,
    deferredPrompt,
    showPWAInstallBanner, setShowPWAInstallBanner,
    isStandalone,
    handleInstallApp,
    clients,
    receipts,
    spareParts,
    setEditingReceipt
  } = useApp();

  const [alertCopied, setAlertCopied] = useState(false);
  const [alertVisitCopied, setAlertVisitCopied] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Global key event handler for Ctrl+K
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row antialiased transition-colors duration-200 ${darkMode ? 'dark bg-[#09090b] text-[#fafafa]' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Dynamic automatic redirection screen for legacy domain */}
      {isLegacyRedirect && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#09090b] text-white p-6 md:p-12 font-sans overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />
          
          <div className="max-w-md w-full text-center relative z-10 flex flex-col items-center">
            {/* Elegant spinning logo/loader */}
            <div className="relative mb-8">
              <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-indigo-400 animate-pulse" />
              </div>
            </div>

            <span className="text-[10px] font-black tracking-widest uppercase text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-full mb-4">
              Endereço Atualizado
            </span>
            
            <h2 className="text-2xl font-black tracking-tight text-white mb-3">
              MultiRecibo ER
            </h2>
            
            <p className="text-sm text-zinc-400 leading-relaxed mb-8 max-w-sm">
              Você está acessando o sistema pelo link legado. Estamos te redirecionando automaticamente para o endereço novo e mais rápido!
            </p>

            {/* Countdown / URL details */}
            <div className="w-full bg-zinc-900/60 backdrop-blur-sm border border-zinc-800/80 rounded-2xl p-4 mb-8 text-left">
              <div className="flex justify-between items-center text-xs text-zinc-500 mb-2">
                <span>Destino:</span>
                <span className="font-mono text-[10px] text-zinc-400 select-all">{redirectUrl}</span>
              </div>
              <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-1000 ease-linear"
                  style={{ width: `${(redirectCountdown / 4) * 100}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-zinc-500 mt-2">
                <span>Status: Redirecionando...</span>
                <span className="font-bold text-indigo-400">em {redirectCountdown}s</span>
              </div>
            </div>

            {/* Manual Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <button
                onClick={() => window.location.replace(redirectUrl)}
                className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-xs font-extrabold text-white rounded-xl transition-all shadow-lg shadow-indigo-600/10 cursor-pointer"
              >
                Ir Imediatamente
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(redirectUrl);
                    setNotification({ message: 'Link copiado para a área de transferência!', type: 'success' });
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="py-3 px-4 bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-xs font-bold text-zinc-300 rounded-xl transition-all border border-zinc-700/50 cursor-pointer"
              >
                Copiar Novo Link
              </button>
            </div>
          </div>
        </div>
      )}
      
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
            style={{
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 50px rgba(99, 102, 241, 0.2)'
            }}
          >
            {/* Header */}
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

            {/* Content Body */}
            <div className="p-6 space-y-5">
              {/* Main value & number badge */}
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

              {/* Patient/Client and Equipment Details */}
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

              {/* Action Buttons inside popup */}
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

            {/* Footer Close */}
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

      {/* Central Modal Popup Notification for New Technical Visits */}
      {newTechnicalVisitAlert && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in"
          id="new-technical-visit-modal-container"
        >
          <div 
            className="bg-white text-slate-800 rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col animate-scale-up"
            id="new-technical-visit-modal-content"
            style={{
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 50px rgba(16, 185, 129, 0.2)'
            }}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-6 py-5 flex items-center justify-between shadow-md">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-white/10 rounded-xl animate-pulse">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight tracking-tight uppercase">🚨 Visita Técnica Agendada</h3>
                  <p className="text-[11px] text-emerald-100 mt-0.5 font-semibold">Novo agendamento criado em tempo real</p>
                </div>
              </div>
              <button 
                onClick={() => setNewTechnicalVisitAlert(null)}
                className="text-white/80 hover:text-white p-1.5 hover:bg-white/15 rounded-full transition-all cursor-pointer active:scale-95"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Date, Time & Tech Badge */}
              <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    {newTechnicalVisitAlert.date ? newTechnicalVisitAlert.date.split('-').reverse().join('/') : ''}
                  </span>
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    {newTechnicalVisitAlert.timePeriod === 'morning' && 'Manhã'}
                    {newTechnicalVisitAlert.timePeriod === 'afternoon' && 'Tarde'}
                    {newTechnicalVisitAlert.timePeriod === 'full_day' && 'Dia Todo'}
                    {newTechnicalVisitAlert.timePeriod === 'scheduled_time' && (newTechnicalVisitAlert.scheduledTime || 'Hora agendada')}
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-100/60 flex items-center justify-between text-xs">
                  <span className="text-gray-500 uppercase tracking-wider text-[10px] font-extrabold">Técnico Designado:</span>
                  <span className="font-extrabold text-slate-800 bg-white border border-emerald-100 px-2 py-0.5 rounded-lg shadow-sm">
                    {newTechnicalVisitAlert.technicianName}
                  </span>
                </div>
              </div>

              {/* Client Details */}
              <div className="space-y-3 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="flex items-start gap-2 pb-2 border-b border-slate-200/60">
                  <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Cliente:</span>
                  <span className="font-bold text-slate-800 break-words flex-1">{newTechnicalVisitAlert.clientName}</span>
                </div>

                <div className="flex items-start gap-2 pb-2 border-b border-slate-200/60">
                  <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Telefone:</span>
                  <span className="font-bold text-slate-800 font-mono flex-1">{newTechnicalVisitAlert.clientPhone}</span>
                </div>

                {newTechnicalVisitAlert.equipment && (
                  <div className="flex items-start gap-2 pb-2 border-b border-slate-200/60">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Aparelho:</span>
                    <span className="font-extrabold text-slate-700 flex-1">{newTechnicalVisitAlert.equipment}</span>
                  </div>
                )}

                {newTechnicalVisitAlert.defect && (
                  <div className="flex items-start gap-2 pb-2 border-b border-slate-200/60">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider shrink-0 w-16 text-[10px]">Defeito:</span>
                    <span className="font-bold text-slate-600 flex-1">{newTechnicalVisitAlert.defect}</span>
                  </div>
                )}

                <div className="flex items-start gap-2 pt-1">
                  <MapPin className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="font-extrabold text-slate-400 uppercase tracking-wider text-[10px] block mb-0.5">Endereço de Atendimento:</span>
                    <p className="text-slate-700 font-bold leading-relaxed">{newTechnicalVisitAlert.clientAddress}</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons inside popup */}
              <div className="space-y-3 pt-1">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Traçar Rota no Celular:</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(newTechnicalVisitAlert.clientAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-extrabold text-xs transition-all shadow-sm active:scale-95 cursor-pointer text-center"
                  >
                    <Navigation className="w-4 h-4 rotate-45" />
                    <span>Google Rota</span>
                  </a>
                  <a
                    href={`https://waze.com/ul?q=${encodeURIComponent(newTechnicalVisitAlert.clientAddress)}&navigate=yes`}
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
                        await navigator.clipboard.writeText(newTechnicalVisitAlert.clientAddress);
                        setAlertVisitCopied(true);
                        setTimeout(() => setAlertVisitCopied(false), 2000);
                      } catch (err) {
                        console.error('Erro ao copiar endereço:', err);
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 border-2 border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-800 rounded-xl text-xs font-extrabold transition-all cursor-pointer bg-white"
                  >
                    {alertVisitCopied ? (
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
                      const alert = newTechnicalVisitAlert;
                      const techPhone = alert.technicianPhone || '';
                      
                      const timePeriodText = 
                        alert.timePeriod === 'morning' ? 'Manhã' :
                        alert.timePeriod === 'afternoon' ? 'Tarde' :
                        alert.timePeriod === 'full_day' ? 'Dia Todo' :
                        alert.timePeriod === 'scheduled_time' ? (alert.scheduledTime || 'Hora agendada') : 'Não definido';

                      const message = `*🚨 AVISO DE VISITA TÉCNICA - ELETROREFRIGERAÇÃO*\n\n` +
                        `*Técnico:* ${alert.technicianName || 'Não designado'}\n` +
                        `*Cliente:* ${alert.clientName}\n` +
                        `*Telefone:* ${alert.clientPhone}\n` +
                        `*Endereço:* ${alert.clientAddress}\n` +
                        `*Data:* ${alert.date ? alert.date.split('-').reverse().join('/') : ''}\n` +
                        `*Período/Hora:* ${timePeriodText}\n` +
                        `*Equipamento:* ${alert.equipment || 'Não informado'}\n` +
                        `*Sintoma:* ${alert.defect || 'Não descrito'}\n` +
                        (alert.observations ? `*Observações:* ${alert.observations}\n` : '') +
                        `\n*Traçar Rota (GPS):*\n` +
                        `Google Maps: https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(alert.clientAddress)}\n` +
                        `Waze: https://waze.com/ul?q=${encodeURIComponent(alert.clientAddress)}&navigate=yes`;

                      const cleanPhone = techPhone ? techPhone.replace(/\D/g, '') : '';
                      let finalPhone = cleanPhone;
                      if (cleanPhone && !cleanPhone.startsWith('55') && (cleanPhone.length === 10 || cleanPhone.length === 11)) {
                        finalPhone = '55' + cleanPhone;
                      }

                      const encoded = encodeURIComponent(message);
                      window.open(`https://wa.me/${finalPhone}?text=${encoded}`, '_blank');
                      setNotification({ message: `Aviso enviado para o WhatsApp do Técnico!`, type: 'success' });
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer text-center"
                  >
                    <Phone className="w-4 h-4 text-white" />
                    <span>Aviso ao Técnico</span>
                  </button>
                </div>

                <div className="w-full">
                  <button
                    onClick={() => {
                      setCurrentView('technical_visits');
                      setNewTechnicalVisitAlert(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer text-center"
                  >
                    Ver no Sistema
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Close */}
            <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setNewTechnicalVisitAlert(null)}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer active:scale-95"
              >
                Dispensar Notificação
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary responsive sidebar shell */}
      <Sidebar
        currentView={currentView}
        onViewChange={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        companies={companies}
        activeCompanyId={activeCompanyId}
        onActiveCompanyChange={handleActiveCompanyChange}
        isSyncing={isSyncing}
        cloudConnectionStatus={cloudConnectionStatus}
        isFinanceUnlocked={isFinanceUnlocked}
        financePassword={financePassword}
        onLockFinance={handleLockFinance}
        userRole={userRole}
        onUserRoleChange={handleUserRoleChange}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isSupportMode={isSupportMode}
        onExitSupportMode={handleExitTenantSupport}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        appVersion={CURRENT_APP_VERSION}
        onOpenChangelog={() => setShowChangelogModal(true)}
        onOpenInstallModal={() => setShowInstallInstructionsModal(true)}
        employees={employees}
        loggedEmployeeId={loggedEmployeeId}
        onLoggedEmployeeIdChange={handleLoggedEmployeeIdChange}
        onLinkDeviceToEmployee={handleLinkDeviceToEmployee}
        onUnlinkDeviceForEmployee={handleUnlinkDeviceForEmployee}
      />

      {/* Right Content Area containing Header + Main Panel */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen relative overflow-hidden">
        {/* Support Mode Warning Banner */}
        {isSupportMode && (
          <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-6 py-2.5 flex items-center justify-between shadow-lg sticky top-0 z-40 animate-pulse">
            <div className="flex items-center space-x-3">
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-black/30 border border-white/20">
                MODO SUPORTE ATIVO
              </span>
              <p className="text-xs font-bold">
                Super Administrador em acesso temporário para auditoria e suporte neste Tenant.
              </p>
            </div>
            <button
              onClick={handleExitTenantSupport}
              className="px-3 py-1 bg-black/40 hover:bg-black/60 active:scale-95 text-white font-extrabold text-xs rounded-lg transition-all border border-white/20 cursor-pointer"
            >
              Encerrar Suporte & Voltar ao Platform Core
            </button>
          </div>
        )}

        {/* Modern Premium Header */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-white/75 dark:bg-[#121214]/75 backdrop-blur-md border-b border-slate-200/60 dark:border-zinc-800/80 sticky top-0 z-30 transition-colors duration-150">
          {/* View Title */}
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-800 dark:text-zinc-100">
              {viewMode === 'platform_core' ? (
                currentView === 'saas_companies' ? 'Central de Empresas & Tenants' :
                currentView === 'saas_plans' ? 'Planos, Licenças & Cobranças' :
                currentView === 'saas_users' ? 'Gestão de Usuários Globais' :
                currentView === 'saas_marketplace' ? 'Marketplace Global' :
                currentView === 'saas_audit' ? 'Auditoria & Logs Globais' :
                currentView === 'saas_monitoring' ? 'Monitoramento & Saúde' :
                currentView === 'saas_bi' ? 'Business Intelligence Global' :
                currentView === 'saas_integrations' ? 'Integrações Globais' :
                currentView === 'saas_updates' ? 'Release Center' :
                currentView === 'saas_validation' ? 'Validação E2E de Plataforma' : 'Platform Core — NexusTech OS'
              ) : (
                currentView === 'dashboard' ? 'Painel Operacional do Tenant' : 
                currentView === 'receipts' ? 'Emissão de Recibos' : 
                currentView === 'budgets' ? 'Ordens de Serviço (OS)' : 
                currentView === 'label_generator' ? 'Gerador de Etiquetas' : 
                currentView === 'technical_visits' ? 'Visitas Técnicas / Agenda' : 
                currentView === 'used_sales' ? 'Vendas de Usados' : 
                currentView === 'spare_parts' ? 'Estoque de Peças' : 
                currentView === 'appliance_expert' ? 'IA Especialista' : 
                currentView === 'technical_library' ? 'Biblioteca Técnica' : 
                currentView === 'clients' ? 'Cadastro de Clientes' : 
                currentView === 'employees' || currentView === 'users' ? 'Gestão de Usuários e Equipe' : 
                currentView === 'companies' ? 'Configurações da Empresa' : 
                currentView === 'reports' ? 'Relatórios Operacionais' : 'Tenant Operational'
              )}
            </h1>
            <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium">
              {viewMode === 'platform_core' ? 'NexusTech OS • Plataforma SaaS Multitenant' : 'Tenant Isolado • Gestão Operacional'}
            </p>
          </div>

          {/* Search box & controls */}
          <div className="flex items-center space-x-6">
            {/* Quick search input */}
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-zinc-500" />
              <input
                id="global-search-input"
                type="text"
                readOnly
                onClick={() => setIsSearchOpen(true)}
                placeholder="Pesquisar (Ctrl+K)..."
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

            {/* Profile access indicator */}
            <div className="flex items-center space-x-3 pl-4 border-l border-slate-200/60 dark:border-zinc-800/80">
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 capitalize">
                  {userRole === 'super_admin' ? 'Super Admin' : userRole === 'admin' ? 'Admin Tenant' : userRole === 'employee' ? 'Funcionário' : 'Cliente'}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                  {userRole === 'super_admin' ? 'SUPER_ADMIN' : userRole === 'admin' ? 'TENANT_ADMIN' : 'MEMBER'}
                </span>
              </div>
              <div className={`p-2 rounded-xl text-white shadow-sm transition-transform ${userRole === 'super_admin' ? 'bg-purple-600' : userRole === 'admin' ? 'bg-indigo-600' : 'bg-amber-600'}`}>
                <Sparkles className="w-4 h-4" />
              </div>
            </div>
          </div>
        </header>

        {/* Main operational panel */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 overflow-y-auto max-w-full">
          <ViewDispatcher />
        </main>
      </div>

      {/* PWA Installation Floating Banner */}
      {showPWAInstallBanner && !isStandalone && (
        <div className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 bg-slate-950/95 backdrop-blur-md text-white p-4 rounded-2xl shadow-2xl border border-zinc-800 z-50 animate-scale-up">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shrink-0 shadow-lg shadow-indigo-500/20">
              <Smartphone className="w-5 h-5 animate-pulse" />
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-black uppercase tracking-wider text-indigo-400">Aplicativo Oficial</span>
                <Sparkles className="w-3 h-3 text-amber-400 fill-amber-400" />
              </div>
              <h4 className="font-extrabold text-xs text-slate-100 mt-0.5">Instalar EletroRefrigeração</h4>
              <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                Rode o sistema em tela cheia com visual nativo, super leve e inicialização instantânea.
              </p>
              
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={deferredPrompt ? handleInstallApp : () => setShowInstallInstructionsModal(true)}
                  className="flex-1 py-1.5 px-3 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 active:scale-95 text-[11px] font-extrabold text-white rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-500/10 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Instalar Agora
                </button>
                <button
                  onClick={() => setShowPWAInstallBanner(false)}
                  className="py-1.5 px-3 bg-slate-800 hover:bg-slate-700 active:scale-95 text-[11px] font-bold text-slate-300 rounded-xl transition-all cursor-pointer"
                >
                  Mais Tarde
                </button>
              </div>
            </div>

            <button
              onClick={() => setShowPWAInstallBanner(false)}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PWA Step-by-Step Installation Modal */}
      <PWAInstallModal
        isOpen={showInstallInstructionsModal}
        onClose={() => setShowInstallInstructionsModal(false)}
        onTriggerNativeInstall={handleInstallApp}
        hasNativePrompt={!!deferredPrompt}
      />

      {/* Changelog & Version Info Modal */}
      {showChangelogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A1C1E] rounded-2xl max-w-xl w-full border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scale-up">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-500/20">
                  <Sparkles className="w-5 h-5 animate-pulse text-white animate-bounce" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 dark:text-zinc-100 flex items-center gap-1.5">
                    Central de Atualizações
                  </h3>
                  <p className="text-[10px] text-indigo-500 dark:text-indigo-400 font-bold uppercase tracking-wider mt-0.5">
                    Histórico de Novidades & Melhorias
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowChangelogModal(false);
                  localStorage.setItem('multirecibo_viewed_version', CURRENT_APP_VERSION);
                }}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-slate-700 dark:text-zinc-300">
              {/* Highlight Banner */}
              <div className="p-4 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 rounded-xl">
                <h4 className="font-bold text-xs text-indigo-800 dark:text-indigo-400 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-indigo-500" />
                  Nova Versão Carregada com Sucesso!
                </h4>
                <p className="text-[11px] text-indigo-600 dark:text-indigo-300 mt-1 leading-relaxed font-medium">
                  Este painel ajuda você a confirmar que o Preview do AI Studio atualizou corretamente. Veja abaixo todas as novidades que acabamos de implantar no sistema.
                </p>
              </div>

              {/* Version History List */}
              <div className="space-y-6">
                {CHANGELOG_ENTRIES.map((entry, index) => (
                  <div key={entry.version} className="relative pl-6 border-l-2 border-slate-200 dark:border-zinc-800 last:pb-0 pb-2">
                    {/* Timeline dot */}
                    <span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full border-2 border-white dark:border-[#1A1C1E] ${index === 0 ? 'bg-indigo-500 ring-4 ring-indigo-500/15' : 'bg-slate-300 dark:bg-zinc-700'}`} />
                    
                    {/* Version & Date Header */}
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${index === 0 ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'}`}>
                        v{entry.version}
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium">
                        {entry.date}
                      </span>
                    </div>

                    <h5 className="font-bold text-xs text-slate-800 dark:text-zinc-100 mt-2">
                      {entry.title}
                    </h5>

                    {/* Bullet List */}
                    <ul className="mt-2 space-y-1.5">
                      {entry.changes.map((change, cIdx) => (
                        <li key={cIdx} className="text-xs leading-relaxed flex items-start gap-1.5">
                          <span className={`text-[8px] font-extrabold tracking-widest px-1.5 py-0.5 rounded uppercase mt-0.5 shrink-0 ${
                            change.category === 'add' ? 'bg-emerald-500/10 text-emerald-500' :
                            change.category === 'fix' ? 'bg-rose-500/10 text-rose-500' :
                            'bg-sky-500/10 text-sky-500'
                          }`}>
                            {change.category === 'add' ? 'Novidade' :
                             change.category === 'fix' ? 'Correção' :
                             'Melhoria'}
                          </span>
                          <span className="text-slate-600 dark:text-zinc-400">{change.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Troubleshooting / Force Reload Section */}
              <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h5 className="font-extrabold text-[11px] text-amber-500 uppercase tracking-wider">
                      Não consegue ver as mudanças no Preview?
                    </h5>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">
                      Seu navegador pode estar mantendo uma versão antiga em cache. Clique no botão abaixo para forçar a limpeza do cache de versão e atualizar a página.
                    </p>
                    <button
                      onClick={() => {
                        localStorage.removeItem('multirecibo_viewed_version');
                        window.location.reload();
                      }}
                      className="mt-3 py-1.5 px-3 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-bold text-[10px] rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/15"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      Forçar Atualização de Cache
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/30 text-right">
              <button
                onClick={() => {
                  setShowChangelogModal(false);
                  localStorage.setItem('multirecibo_viewed_version', CURRENT_APP_VERSION);
                }}
                className="py-2 px-5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-500/15 transition-all cursor-pointer"
              >
                Entendi, Tudo Certo!
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Universal Search Modal (Fase 15) */}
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
