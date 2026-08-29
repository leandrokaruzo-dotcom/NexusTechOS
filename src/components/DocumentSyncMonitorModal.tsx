import React, { useState, useEffect } from 'react';
import { documentSyncEngine } from '../services/DocumentSyncEngine';
import { documentSyncMonitor } from '../services/DocumentSyncMonitor';
import { documentSyncQueueManager } from '../services/DocumentSyncQueue';
import { syncEventBus } from '../services/DocumentSyncEventBus';
import { appScheduler } from '../services/AppScheduler';
import { DocumentSyncQueueItem, SyncLogEntry, SyncMetrics } from '../types/documentSync';
import {
  X,
  CloudUpload,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Activity,
  FileText,
  Database,
  HardDrive,
  Cpu,
  RotateCcw,
  WifiOff,
  Wifi,
  Play,
  Layers,
  ChevronRight,
  Info
} from 'lucide-react';

interface DocumentSyncMonitorModalProps {
  onClose: () => void;
}

export const DocumentSyncMonitorModal: React.FC<DocumentSyncMonitorModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'queue' | 'storage' | 'firestore' | 'indexeddb' | 'pipeline' | 'retry' | 'logs'>('queue');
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

  const [queue, setQueue] = useState<DocumentSyncQueueItem[]>([]);
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isReconciling, setIsReconciling] = useState<boolean>(false);

  const loadAllData = async () => {
    const q = await documentSyncQueueManager.getAll();
    const m = await documentSyncMonitor.getMetrics();
    const l = await documentSyncMonitor.getLogs(100);
    setQueue(q);
    setMetrics(m);
    setLogs(l);
  };

  useEffect(() => {
    documentSyncEngine.init();
    loadAllData();

    appScheduler.registerTask({
      id: 'sync-monitor-refresh',
      name: 'Atualização do Monitor de Sincronização',
      intervalMs: 5000,
      enabled: true,
      requiresAuth: false,
      runWhenOffline: true,
      runWhenHidden: false,
      priority: 'low',
      execute: async () => {
        setNowTick(Date.now());
        await loadAllData();
      }
    });
    appScheduler.enableTask('sync-monitor-refresh');

    const unsubQueue = syncEventBus.on('QueueUpdated', () => loadAllData());
    const unsubLog = syncEventBus.on('SyncLogAdded', () => loadAllData());
    const unsubSynced = syncEventBus.on('DocumentSynced', () => loadAllData());
    const unsubFailed = syncEventBus.on('DocumentFailed', () => loadAllData());

    const handleOnline = () => {
      setIsOnline(true);
      loadAllData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      loadAllData();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      appScheduler.disableTask('sync-monitor-refresh');
      unsubQueue();
      unsubLog();
      unsubSynced();
      unsubFailed();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleForceResume = async () => {
    setIsSyncing(true);
    await documentSyncEngine.resume();
    await loadAllData();
    setIsSyncing(false);
  };

  const handleForceReconcile = async () => {
    setIsReconciling(true);
    await documentSyncEngine.reconcile();
    await loadAllData();
    setIsReconciling(false);
  };

  const [nowTick, setNowTick] = useState<number>(Date.now());

  const getStatusBadge = (item: DocumentSyncQueueItem) => {
    const st = String(item.status || item.syncStatus).toLowerCase();

    if (!isOnline && st !== 'synced') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-700/80 text-slate-300 border border-slate-600">
          ⚪ Offline
        </span>
      );
    }

    if (st === 'synced') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          🟢 Sincronizado
        </span>
      );
    }

    if (st === 'failed' || st === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
          🔴 Falhou ({item.attempts || 10}/10)
        </span>
      );
    }

    if (st === 'retrying' || st === 'pending_retry') {
      const secondsLeft = Math.max(0, Math.ceil(((item.nextAttemptTime || 0) - nowTick) / 1000));
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
          🟡 Reagendando ({item.attempts || item.retryCount || 1}/10) {secondsLeft > 0 ? `(${secondsLeft}s)` : ''}
        </span>
      );
    }

    if (st === 'uploading' || st === 'uploading_storage' || st === 'preparing') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30 animate-pulse">
          🔵 Sincronizando
        </span>
      );
    }

    if (st === 'processing' || st === 'processing_pipeline' || st === 'waiting_firestore') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 animate-pulse">
          🔵 Sincronizando (IA)
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
        🟡 Pendente
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-6xl max-h-[92vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <CloudUpload className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Status da Sincronização
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono font-semibold">
                  BUILD SYNC-01
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Monitoramento transparente em tempo real para toda a Biblioteca Técnica do NexusTech OS
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Control & Metrics Panel */}
        <div className="p-6 border-b border-slate-800/80 bg-slate-950/30 space-y-4">
          
          {/* Panel Metrics Cards Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 lg:grid-cols-9 gap-2.5">
            
            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Total</div>
              <div className="text-lg font-bold text-white font-mono mt-0.5">
                {metrics.totalDocuments || (metrics.syncedCount + queue.length)}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Na Fila</div>
              <div className="text-lg font-bold text-amber-400 font-mono mt-0.5">
                {queue.length}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Ativos</div>
              <div className="text-lg font-bold text-blue-400 font-mono mt-0.5">
                {metrics.activeUploads || 0}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Concluídos</div>
              <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                {metrics.syncedCount}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Pendentes</div>
              <div className="text-lg font-bold text-amber-300 font-mono mt-0.5">
                {metrics.pendingCount}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Falhos</div>
              <div className="text-lg font-bold text-rose-400 font-mono mt-0.5">
                {metrics.errorCount}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Retentativas</div>
              <div className="text-lg font-bold text-orange-400 font-mono mt-0.5">
                {metrics.retryingCount}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Último Sync</div>
              <div className="text-xs font-bold text-slate-200 mt-1 truncate">
                {metrics.lastSyncTime ? new Date(metrics.lastSyncTime).toLocaleTimeString() : 'N/A'}
              </div>
            </div>

            <div className="p-2.5 bg-slate-800/40 border border-slate-700/50 rounded-xl text-center">
              <div className="text-[10px] text-slate-400 font-semibold uppercase">Tempo Médio</div>
              <div className="text-xs font-bold text-indigo-300 mt-1 font-mono">
                {metrics.avgSyncDurationMs > 0 ? `${metrics.avgSyncDurationMs}ms` : 'Instantâneo'}
              </div>
            </div>

          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="font-semibold text-slate-300">Rede:</span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                isOnline ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}>
                {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-slate-400" />}
                {isOnline ? 'Online (Conectado)' : 'Offline (Aguardando Reconexão)'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleForceReconcile}
                disabled={isReconciling}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
                <span>Reconciliar Fila</span>
              </button>

              <button
                onClick={handleForceResume}
                disabled={isSyncing || !isOnline}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <Play className={`w-3.5 h-3.5 fill-current ${isSyncing ? 'animate-spin' : ''}`} />
                <span>SINCRONIZAR AGORA</span>
              </button>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-1 border-b border-slate-800 pb-1 overflow-x-auto text-xs font-semibold">
            <button
              onClick={() => setActiveTab('queue')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'queue'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Documentos e Fila ({queue.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('storage')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'storage'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <CloudUpload className="w-4 h-4" />
              <span>Storage</span>
            </button>

            <button
              onClick={() => setActiveTab('firestore')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'firestore'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>Firestore</span>
            </button>

            <button
              onClick={() => setActiveTab('indexeddb')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'indexeddb'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              <span>IndexedDB (Local)</span>
            </button>

            <button
              onClick={() => setActiveTab('pipeline')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'pipeline'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>Pipeline IA</span>
            </button>

            <button
              onClick={() => setActiveTab('retry')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'retry'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry</span>
            </button>

            <button
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-2 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'logs'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Logs Tecnicos ({logs.length})</span>
            </button>
          </div>

        </div>

        {/* Tab Content Container */}
        <div className="flex-1 overflow-y-auto p-6">
          
          {/* TAB 1: QUEUE & DOCUMENTS */}
          {activeTab === 'queue' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  Monitoramento por Documento
                </h4>
                <span className="text-xs text-slate-400">
                  Etapas: Preparando → Enviando Storage → Gravando Firestore → Processando IA → Atualizando Cache → Sincronizado
                </span>
              </div>

              {queue.length === 0 ? (
                <div className="p-8 bg-slate-950/40 border border-slate-800 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                  <p className="text-sm font-bold text-emerald-300">
                    Sincronização 100% Concluída
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Nenhum documento pendente na fila central de sincronização. Todos os manuais e relatórios técnicos estão confirmados e salvos no Firestore e Storage.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40 shadow-inner">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-slate-800/80 text-slate-400 font-semibold border-b border-slate-800">
                        <tr>
                          <th className="p-3">Documento</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Etapa & Progresso</th>
                          <th className="p-3">Tentativas</th>
                          <th className="p-3">Origem</th>
                          <th className="p-3">Destino</th>
                          <th className="p-3">Detalhes / Erro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50">
                        {queue.map(item => (
                          <tr key={item.documentId} className="hover:bg-slate-800/30 transition-colors">
                            <td className="p-3">
                              <div className="font-bold text-white text-xs truncate max-w-[180px]" title={item.fileName}>
                                {item.fileName || item.documentId}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                ID: {item.documentId.slice(0, 14)}... ({item.fileSizeMb || 0} MB)
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {getStatusBadge(item)}
                            </td>
                            <td className="p-3 w-52">
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-semibold text-slate-300">
                                  <span>{item.currentStage || 'Processando...'}</span>
                                  <span className="font-mono text-indigo-400">
                                    {item.progressPercent || (item.status === 'SYNCED' ? 100 : 25)}%
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-500 ${
                                      item.status === 'SYNCED' ? 'bg-emerald-400' :
                                      item.status === 'FAILED' || item.status === 'ERROR' ? 'bg-rose-500' :
                                      'bg-indigo-500'
                                    }`}
                                    style={{ width: `${item.progressPercent || (item.status === 'SYNCED' ? 100 : 25)}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="p-3 font-mono text-slate-300 text-center">
                              {item.attempts || item.retryCount || 0}
                            </td>
                            <td className="p-3 text-[11px] text-slate-400">
                              {item.origin || 'IndexedDB (Local)'}
                            </td>
                            <td className="p-3 text-[11px] text-slate-400">
                              {item.destination || 'Firebase Storage → Firestore → IA'}
                            </td>
                            <td className="p-3 text-xs max-w-[200px]">
                              {item.error || item.lastError ? (
                                <span className="text-rose-400 font-mono text-[10px] block truncate" title={item.error || item.lastError || ''}>
                                  ⚠ {item.error || item.lastError}
                                </span>
                              ) : (
                                <span className="text-slate-500 text-[11px]">
                                  Sincronização em andamento
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: STORAGE */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <CloudUpload className="w-4 h-4 text-blue-400" />
                Diagnóstico de Armazenamento no Firebase Storage
              </h4>
              <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-3 text-xs">
                <p className="text-slate-300">
                  Os arquivos binários dos manuais e relatórios técnicos (PDFs, imagens) são enviados diretamente ao Firebase Storage e referenciados por URL segura.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="font-bold text-white block mb-1">Caminho de Armazenamento Global:</span>
                    <code className="text-indigo-300 text-[11px] font-mono">/global_documents/&#123;category&#125;/&#123;docId&#125;/v&#123;version&#125;/&#123;filename&#125;</code>
                  </div>
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="font-bold text-white block mb-1">Caminho de Armazenamento Tenant:</span>
                    <code className="text-indigo-300 text-[11px] font-mono">/tenants/&#123;tenantId&#125;/documents/&#123;docId&#125;/&#123;filename&#125;</code>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FIRESTORE */}
          {activeTab === 'firestore' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                Diagnóstico do Firestore (Fonte Oficial de Verdade)
              </h4>
              <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-3 text-xs">
                <p className="text-slate-300">
                  NENHUM documento é considerado <strong className="text-emerald-400">SYNCED</strong> sem antes ter a confirmação oficial gravada no banco Firestore.
                </p>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg font-mono text-[11px] text-slate-400">
                  Coleção Principal: <span className="text-emerald-300 font-bold">platform_global_knowledge_base</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: INDEXEDDB */}
          {activeTab === 'indexeddb' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-indigo-400" />
                Diagnóstico de Cache Offline (IndexedDB Local)
              </h4>
              <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-3 text-xs text-slate-300">
                <p>
                  O banco local IndexedDB armazena temporariamente os binários e a fila para garantir funcionamento 100% Offline-First.
                </p>
                <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg font-mono text-[11px] text-indigo-300">
                  IndexedDB Store: <span className="text-white">NexusTechOS_OfflineCache</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PIPELINE IA */}
          {activeTab === 'pipeline' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400" />
                Pipeline de Inteligência Artificial e OCR
              </h4>
              <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-3 text-xs text-slate-300">
                <p>
                  Após confirmação no Firestore, o documento é encaminhado automaticamente ao motor de OCR e indexação vetorial da IA NexusTech.
                </p>
              </div>
            </div>
          )}

          {/* TAB 6: RETRY */}
          {activeTab === 'retry' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-amber-400" />
                  Política de Retentativas com Exponential Backoff (Até 10 tentativas)
                </h4>
                <span className="text-xs text-amber-300 font-mono">
                  Intervalos: 5s → 15s → 30s → 1m → 2m → 5m
                </span>
              </div>

              <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl space-y-3 text-xs text-slate-300">
                <p>
                  Sempre que um upload falhar por perda de conexão ou instabilidade na rede, o sistema não desiste. Ele reagenda tentativas automáticas com <strong>Exponential Backoff</strong> sem necessitar de intervenção do usuário.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-center pt-1 font-mono text-[11px]">
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">1ª tentativa</span>
                    <span className="text-amber-300 font-bold">5s</span>
                  </div>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">2ª tentativa</span>
                    <span className="text-amber-300 font-bold">15s</span>
                  </div>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">3ª tentativa</span>
                    <span className="text-amber-300 font-bold">30s</span>
                  </div>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">4ª tentativa</span>
                    <span className="text-amber-300 font-bold">1 min</span>
                  </div>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">5ª tentativa</span>
                    <span className="text-amber-300 font-bold">2 min</span>
                  </div>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg">
                    <span className="text-slate-400 block text-[10px]">6ª a 10ª tent.</span>
                    <span className="text-amber-300 font-bold">5 min</span>
                  </div>
                </div>
              </div>

              <h5 className="text-xs font-bold text-slate-300 pt-2">
                Documentos em Fila de Retentativa ({queue.filter(q => q.status === 'retrying' || q.status === 'pending_retry').length})
              </h5>

              {queue.filter(q => q.status === 'retrying' || q.status === 'pending_retry').length === 0 ? (
                <div className="p-6 bg-slate-950/40 border border-slate-800 rounded-xl text-center text-slate-400 text-xs">
                  Nenhum documento aguardando retentativa no momento.
                </div>
              ) : (
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-800/80 text-slate-400 font-semibold border-b border-slate-800">
                      <tr>
                        <th className="p-3">Documento</th>
                        <th className="p-3">Tentativa Atual</th>
                        <th className="p-3">Próximo Disparo</th>
                        <th className="p-3">Motivo / Erro</th>
                        <th className="p-3">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 font-mono text-[11px]">
                      {queue.filter(q => q.status === 'retrying' || q.status === 'pending_retry').map(item => {
                        const secLeft = Math.max(0, Math.ceil(((item.nextAttemptTime || 0) - nowTick) / 1000));
                        return (
                          <tr key={item.documentId} className="hover:bg-slate-800/20">
                            <td className="p-3 font-sans font-bold text-white">
                              {item.fileName || item.documentId}
                            </td>
                            <td className="p-3 text-amber-300 font-bold">
                              {item.attempts || item.retryCount || 1} / 10
                            </td>
                            <td className="p-3 text-indigo-300 font-bold">
                              {secLeft > 0 ? `Em ${secLeft} segundos` : 'Imediato'}
                            </td>
                            <td className="p-3 text-rose-400 truncate max-w-xs" title={item.retryReason || item.error || ''}>
                              {item.retryReason || item.error || 'Erro transitório'}
                            </td>
                            <td className="p-3">
                              <button
                                onClick={handleForceResume}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-[10px] font-bold cursor-pointer"
                              >
                                Tentar Agora
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: LOGS */}
          {activeTab === 'logs' && (
            <div className="space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-400" />
                Logs Auditáveis em Tempo Real ({logs.length})
              </h4>
              <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 max-h-96 overflow-y-auto">
                <table className="w-full text-left text-xs font-mono text-slate-300">
                  <thead className="bg-slate-800/80 text-slate-400 font-semibold border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Horário</th>
                      <th className="p-2.5">Evento</th>
                      <th className="p-2.5">Detalhes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-slate-500">
                          Nenhum log registrado ainda.
                        </td>
                      </tr>
                    ) : (
                      logs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-800/20">
                          <td className="p-2.5 text-slate-500 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="p-2.5 font-bold text-indigo-300">
                            {log.eventType}
                          </td>
                          <td className="p-2.5 text-slate-300 truncate max-w-lg" title={log.details}>
                            {log.details}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950/80 flex justify-between items-center text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>DocumentSyncEngine: Monitoramento passivo sem alteração de fluxo.</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors font-semibold cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
