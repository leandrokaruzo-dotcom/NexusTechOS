import React, { useState, useEffect } from 'react';
import { documentSyncEngine } from '../services/DocumentSyncEngine';
import { documentSyncMonitor } from '../services/DocumentSyncMonitor';
import { documentSyncQueueManager } from '../services/DocumentSyncQueue';
import { syncEventBus } from '../services/DocumentSyncEventBus';
import { DocumentSyncQueueItem, SyncMetrics } from '../types/documentSync';
import {
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  XCircle,
  WifiOff,
  CloudUpload,
  Play,
  Sliders,
  Wifi,
  Sparkles
} from 'lucide-react';
import { DocumentSyncMonitorModal } from './DocumentSyncMonitorModal';

interface DocumentSyncGlobalBannerProps {
  onShowDetails?: () => void;
  className?: string;
}

export const DocumentSyncGlobalBanner: React.FC<DocumentSyncGlobalBannerProps> = ({
  onShowDetails,
  className = ''
}) => {
  const [metrics, setMetrics] = useState<SyncMetrics>({
    totalDocuments: 0,
    pendingCount: 0,
    syncedCount: 0,
    syncingCount: 0,
    errorCount: 0,
    retryingCount: 0,
    activeUploads: 0,
    totalQueue: 0,
    lastSyncTime: null,
    avgSyncDurationMs: 0,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true
  });

  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showModal, setShowModal] = useState<boolean>(false);
  const [reconnectToast, setReconnectToast] = useState<boolean>(false);

  const loadMetrics = async () => {
    const m = await documentSyncMonitor.getMetrics();
    setMetrics(m);
  };

  useEffect(() => {
    loadMetrics();

    const unsubQueue = syncEventBus.on('QueueUpdated', () => loadMetrics());
    const unsubLog = syncEventBus.on('SyncLogAdded', () => loadMetrics());
    const unsubSynced = syncEventBus.on('DocumentSynced', () => loadMetrics());
    const unsubFailed = syncEventBus.on('DocumentFailed', () => loadMetrics());

    const handleOnline = () => {
      setIsOnline(true);
      setReconnectToast(true);
      setTimeout(() => setReconnectToast(false), 5000);
      loadMetrics();
    };

    const handleOffline = () => {
      setIsOnline(false);
      loadMetrics();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubQueue();
      unsubLog();
      unsubSynced();
      unsubFailed();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleSyncNow = async () => {
    setIsSyncing(true);
    await documentSyncEngine.resume();
    await loadMetrics();
    setIsSyncing(false);
  };

  const handleOpenDetails = () => {
    if (onShowDetails) {
      onShowDetails();
    } else {
      setShowModal(true);
    }
  };

  return (
    <>
      {/* Toast Notification when Internet returns */}
      {reconnectToast && (
        <div className="fixed top-4 right-4 z-[9999] flex items-center gap-3 px-4 py-3 bg-slate-900 border border-emerald-500/30 text-emerald-300 rounded-xl shadow-xl transition-all duration-300">
          <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="text-xs font-medium">
            <span className="font-semibold block text-emerald-400">Conexão restaurada</span>
            O sistema retomará a sincronização em segundo plano.
          </div>
        </div>
      )}

      {/* Global Indicator Bar (Top of Technical Library) */}
      <div className={`w-full bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-sm backdrop-blur-md ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          
          {/* Header Label & Counters */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 pr-3 border-r border-slate-800">
              <CloudUpload className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                DOCUMENTOS
              </span>
            </div>

            {/* Counter Pills */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              
              {/* ✓ Sincronizados */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sincronizados:</span>
                <span className="font-semibold font-mono">{metrics.syncedCount}</span>
              </div>

              {/* ⟳ Sincronizando */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
                (metrics.syncingCount || 0) > 0 || (metrics.activeUploads || 0) > 0 || isSyncing
                  ? 'bg-sky-500/10 text-sky-300 border border-sky-500/20'
                  : 'bg-slate-800/60 text-slate-400 border border-slate-800'
              }`}>
                <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${((metrics.syncingCount || 0) > 0 || isSyncing) ? 'animate-spin' : ''}`} />
                <span>Sincronizando:</span>
                <span className="font-semibold font-mono">{metrics.syncingCount || 0}</span>
              </div>

              {/* 🟡 Reagendando */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
                (metrics.retryingCount || 0) > 0
                  ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                  : 'bg-slate-800/60 text-slate-400 border border-slate-800'
              }`}>
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reagendando:</span>
                <span className="font-semibold font-mono">{metrics.retryingCount || 0}</span>
              </div>

              {/* ⚠ Pendentes */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
                metrics.pendingCount > 0
                  ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                  : 'bg-slate-800/60 text-slate-400 border border-slate-800'
              }`}>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Pendentes:</span>
                <span className="font-semibold font-mono">{metrics.pendingCount}</span>
              </div>

              {/* ✖ Falharam */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
                metrics.errorCount > 0
                  ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                  : 'bg-slate-800/60 text-slate-400 border border-slate-800'
              }`}>
                <XCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>Falharam:</span>
                <span className="font-semibold font-mono">{metrics.errorCount}</span>
              </div>

              {/* ☁ Offline / Online */}
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
                !isOnline
                  ? 'bg-slate-800 text-slate-400 border border-slate-700'
                  : 'bg-emerald-500/10 text-emerald-400/90 border border-emerald-500/20'
              }`}>
                {!isOnline ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-slate-400" />
                    <span>Offline</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Online</span>
                  </>
                )}
              </div>

            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing || !isOnline}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
              title="Executa DocumentSyncEngine.resume() sem duplicar documentos"
            >
              <Play className={`w-3.5 h-3.5 fill-current ${isSyncing ? 'animate-spin' : ''}`} />
              <span>SINCRONIZAR AGORA</span>
            </button>

            <button
              type="button"
              onClick={handleOpenDetails}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-slate-400" />
              <span>VER DETALHES</span>
            </button>
          </div>

        </div>
      </div>

      {/* Modal for Detailed Monitor */}
      {showModal && (
        <DocumentSyncMonitorModal onClose={() => setShowModal(false)} />
      )}
    </>
  );
};
