import React, { useState, useEffect, useRef } from 'react';
import { documentSyncEngine } from '../services/DocumentSyncEngine';
import { documentSyncMonitor } from '../services/DocumentSyncMonitor';
import { syncEventBus } from '../services/DocumentSyncEventBus';
import { SyncMetrics } from '../types/documentSync';
import {
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  WifiOff
} from 'lucide-react';
import { DocumentSyncMonitorModal } from './DocumentSyncMonitorModal';

export const DocumentSyncStatusBadge: React.FC = () => {
  const [metrics, setMetrics] = useState<SyncMetrics>({
    pendingCount: 0,
    syncedCount: 0,
    errorCount: 0,
    retryingCount: 0,
    totalQueue: 0,
    lastSyncTime: null,
    avgSyncDurationMs: 0
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Debounced syncing state to avoid flickering on rapid/short syncs (< 2s)
  const [displaySyncing, setDisplaySyncing] = useState(false);
  const syncingStartTimeRef = useRef<number | null>(null);
  const showTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hideTimerRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = async () => {
    const m = await documentSyncMonitor.getMetrics();
    setMetrics(m);
  };

  useEffect(() => {
    documentSyncEngine.init();
    loadData();

    const unsubQueue = syncEventBus.on('QueueUpdated', () => loadData());
    const unsubLog = syncEventBus.on('SyncLogAdded', () => loadData());
    const unsubSynced = syncEventBus.on('DocumentSynced', () => loadData());
    const unsubFailed = syncEventBus.on('DocumentFailed', () => loadData());

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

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

  const rawIsSyncing = isOnline && (metrics.pendingCount > 0 || metrics.retryingCount > 0);

  useEffect(() => {
    if (rawIsSyncing) {
      if (!displaySyncing && !showTimerRef.current) {
        // Delay showing "Sincronizando..." by 800ms to ignore short blips
        showTimerRef.current = setTimeout(() => {
          setDisplaySyncing(true);
          syncingStartTimeRef.current = Date.now();
          showTimerRef.current = null;
        }, 800);
      }
    } else {
      if (showTimerRef.current) {
        clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }

      if (displaySyncing) {
        const elapsed = syncingStartTimeRef.current ? Date.now() - syncingStartTimeRef.current : 0;
        const remaining = Math.max(0, 1200 - elapsed);

        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => {
          setDisplaySyncing(false);
          syncingStartTimeRef.current = null;
          hideTimerRef.current = null;
        }, remaining);
      }
    }

    return () => {
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [rawIsSyncing, displaySyncing]);

  // Badge Status logic (BUILD UX-SYNC-01)
  let badgeColor = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20';
  let badgeIcon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />;
  let badgeLabel = 'Sincronizado';

  if (!isOnline) {
    badgeColor = 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20 hover:bg-slate-500/20';
    badgeIcon = <WifiOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />;
    badgeLabel = 'Offline';
  } else if (displaySyncing) {
    badgeColor = 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20 hover:bg-sky-500/20';
    badgeIcon = <RefreshCw className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 animate-spin shrink-0" />;
    badgeLabel = 'Sincronizando...';
  } else if (metrics.errorCount > 0) {
    badgeColor = 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 hover:bg-rose-500/20';
    badgeIcon = <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />;
    badgeLabel = `Erro Sync (${metrics.errorCount})`;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title="Monitor de Sincronização - NEXUSTECH OS"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer select-none ${badgeColor}`}
      >
        {badgeIcon}
        <span>{badgeLabel}</span>
      </button>

      {isOpen && (
        <DocumentSyncMonitorModal onClose={() => setIsOpen(false)} />
      )}
    </>
  );
};


