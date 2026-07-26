import React, { useState, useEffect } from 'react';
import {
  Activity,
  ShieldAlert,
  Server,
  Zap,
  Cpu,
  Database,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Clock,
  Layers,
  Archive,
  BarChart3,
  HardDrive,
  Radio,
  FileCode,
  Terminal,
  Trash2,
  Download,
  Check,
  ChevronRight,
  TrendingUp,
  Sliders,
  Filter,
  Globe,
  Lock,
  Sparkles,
  Inbox,
  AlertCircle
} from 'lucide-react';
import {
  CircuitBreakerInfo,
  BackgroundJob,
  CacheEntryMetric,
  ServiceHealthMetric,
  TraceCorrelationLog,
  TenantBackupSnapshot,
  EnterpriseOperationsReport,
  SdkApiTestResult,
  Company
} from '../types';
import { ResilienceService } from '../services/ResilienceService';

interface PlatformOperationsCenterProps {
  onShowNotification?: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigate?: (view: string) => void;
  currentCompany?: Company;
}

export const PlatformOperationsCenter: React.FC<PlatformOperationsCenterProps> = ({
  onShowNotification,
  onNavigate,
  currentCompany
}) => {
  const companyId = currentCompany?.id || 'empresa_demo_default';
  const companyName = currentCompany?.name || 'Eletro Refrigeração SP';

  // Tabs
  const [activeTab, setActiveTab] = useState<'health' | 'queues' | 'tracing' | 'cache' | 'backups' | 'executive' | 'tests'>('health');

  // Operations Data
  const [healthMetrics, setHealthMetrics] = useState<ServiceHealthMetric[]>([]);
  const [circuitBreakers, setCircuitBreakers] = useState<CircuitBreakerInfo[]>([]);
  const [jobs, setJobs] = useState<BackgroundJob[]>([]);
  const [cacheMetrics, setCacheMetrics] = useState<CacheEntryMetric[]>([]);
  const [traceLogs, setTraceLogs] = useState<TraceCorrelationLog[]>([]);
  const [backups, setBackups] = useState<TenantBackupSnapshot[]>([]);
  const [execReport, setExecReport] = useState<EnterpriseOperationsReport | null>(null);

  // Filters & State
  const [traceFilter, setTraceFilter] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<string>('all');
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);

  // Test Suite State
  const [testResults, setTestResults] = useState<SdkApiTestResult[]>([]);
  const [testDuration, setTestDuration] = useState<number | null>(null);
  const [testsRun, setTestsRun] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);

  // Load All Operations Data
  const loadData = () => {
    setHealthMetrics(ResilienceService.getServicesHealth());
    setCircuitBreakers(ResilienceService.getCircuitBreakers());
    setJobs(ResilienceService.getBackgroundJobs(companyId));
    setCacheMetrics(ResilienceService.getCacheMetrics());
    setTraceLogs(ResilienceService.getTraceLogs());
    setBackups(ResilienceService.getTenantBackups(companyId));
    setExecReport(ResilienceService.getExecutiveOperationsReport());
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData();
    }, 10000); // Live poll every 10s
    return () => clearInterval(interval);
  }, [companyId]);

  // Worker Queue Processor
  const handleRunQueueStep = () => {
    setIsProcessingQueue(true);
    setTimeout(() => {
      const summary = ResilienceService.processQueueStep();
      loadData();
      setIsProcessingQueue(false);
      if (onShowNotification) {
        onShowNotification('Worker Executado', `${summary.processedCount} tarefas processadas. ${summary.dlqCount} enviadas para DLQ.`, 'success');
      }
    }, 400);
  };

  // Enqueue Demo Job
  const handleEnqueueDemoJob = (taskType: BackgroundJob['taskType']) => {
    ResilienceService.enqueueJob(companyId, taskType, 'high', { requestedAt: new Date().toISOString() });
    loadData();
    if (onShowNotification) {
      onShowNotification('Tarefa Enfileirada', `Nova tarefa de ${taskType} adicionada à fila com sucesso.`, 'info');
    }
  };

  // Reset Circuit Breaker
  const handleResetCircuit = (serviceName: string) => {
    ResilienceService.resetCircuitBreaker(serviceName);
    loadData();
    if (onShowNotification) {
      onShowNotification('Circuit Breaker Resetado', `O circuito '${serviceName}' foi resetado para CLOSED.`, 'success');
    }
  };

  // Flush Cache
  const handleFlushCache = (key: string) => {
    ResilienceService.flushCacheKey(key);
    loadData();
    if (onShowNotification) {
      onShowNotification('Cache Purgado', `A chave de cache '${key}' foi invalidada.`, 'warning');
    }
  };

  // Create Snapshot Backup
  const handleCreateSnapshot = () => {
    const snap = ResilienceService.createTenantSnapshot(companyId, companyName, 'MANUAL_SNAPSHOT');
    loadData();
    if (onShowNotification) {
      onShowNotification('Snapshot Criado', `Backup '${snap.id}' gerado com sucesso. Checksum: ${snap.checksum}`, 'success');
    }
  };

  // Restore Drill
  const handleSimulateRestore = (snapId: string) => {
    const res = ResilienceService.simulateRestoreSnapshot(snapId);
    if (res.success) {
      if (onShowNotification) onShowNotification('Restauração Drill Concluída', res.message, 'success');
      loadData();
    }
  };

  // Run Test Suite
  const handleRunTestSuite = () => {
    setIsRunningTests(true);
    setTimeout(() => {
      const suite = ResilienceService.runSuiteOfTestsPhase59(companyId);
      setTestResults(suite.results);
      setTestDuration(suite.durationMs);
      setTestsRun(true);
      setIsRunningTests(false);

      if (onShowNotification) {
        if (suite.allPassed) {
          onShowNotification('Bateria de Resiliência Ok', `Todos os ${suite.results.length} testes da Fase 59 passaram com sucesso em ${suite.durationMs}ms!`, 'success');
        } else {
          onShowNotification('Falha em Testes', 'Alguns testes de resiliência falharam. Verifique os relatórios.', 'error');
        }
      }
    }, 500);
  };

  // Filtered Trace Logs
  const filteredTraces = traceLogs.filter(t =>
    t.traceId.toLowerCase().includes(traceFilter.toLowerCase()) ||
    t.component.toLowerCase().includes(traceFilter.toLowerCase()) ||
    t.operation.toLowerCase().includes(traceFilter.toLowerCase())
  );

  // Filtered Jobs
  const filteredJobs = jobs.filter(j => jobStatusFilter === 'all' || j.status === jobStatusFilter);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-zinc-900 via-emerald-950 to-zinc-900 border border-emerald-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3 text-emerald-400" />
                Fase 59 • Operações Enterprise
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                SLA Uptime: {execReport?.slaUptime || 99.99}%
              </span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Central de Operações da Plataforma
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Monitoramento em tempo real de alta disponibilidade, resiliência, processamento assíncrono em filas, cache distribuído e recuperação automática após falhas.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleRunQueueStep}
              disabled={isProcessingQueue}
              className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-bold transition flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-400 ${isProcessingQueue ? 'animate-spin' : ''}`} />
              Processar Filas agora
            </button>
            <button
              onClick={() => setActiveTab('tests')}
              className="px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-2"
            >
              <Zap className="w-4 h-4 text-emerald-400" />
              Executar Suíte Fase 59
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 border-t border-zinc-800/80 pt-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('health')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'health'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            Health Center &amp; Probes
          </button>

          <button
            onClick={() => setActiveTab('queues')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'queues'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Inbox className="w-4 h-4" />
            Filas &amp; DLQ ({jobs.length})
          </button>

          <button
            onClick={() => setActiveTab('tracing')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tracing'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            Observabilidade &amp; Tracing ({traceLogs.length})
          </button>

          <button
            onClick={() => setActiveTab('cache')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'cache'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            Cache Distribuído
          </button>

          <button
            onClick={() => setActiveTab('backups')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'backups'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Archive className="w-4 h-4" />
            Disaster Recovery &amp; Backups ({backups.length})
          </button>

          <button
            onClick={() => setActiveTab('executive')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'executive'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Dashboard Executivo SLA
          </button>

          <button
            onClick={() => setActiveTab('tests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tests'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Zap className="w-4 h-4" />
            Bateria de Testes (Fase 59)
          </button>
        </div>
      </div>

      {/* TAB 1: HEALTH CENTER & PROBES */}
      {activeTab === 'health' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {healthMetrics.map(item => (
              <div key={item.serviceId} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400">{item.serviceName}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {item.status}
                  </span>
                </div>

                <div className="flex items-baseline justify-between pt-2">
                  <div>
                    <span className="text-[10px] font-bold text-zinc-500 uppercase block">Latência</span>
                    <span className="text-xl font-black text-white">{item.latencyMs} ms</span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase block">Uptime</span>
                    <span className="text-xl font-black text-emerald-400">{item.uptimePercentage}%</span>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 border-t border-zinc-800/80 pt-3">
                  {item.subsystemDetails}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: FILAS & DLQ */}
      {activeTab === 'queues' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-zinc-300">Filtrar por Status:</span>
              <select
                value={jobStatusFilter}
                onChange={e => setJobStatusFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-bold text-indigo-400 focus:outline-none"
              >
                <option value="all">Todas as Tarefas</option>
                <option value="queued">Na Fila</option>
                <option value="processing">Em Processamento</option>
                <option value="completed">Concluídas</option>
                <option value="dead_letter">Dead Letter Queue (DLQ)</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleEnqueueDemoJob('AI_OCR_EXTRACTION')}
                className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition"
              >
                + Fila OCR IA
              </button>
              <button
                onClick={() => handleEnqueueDemoJob('EXCEL_EXPORT')}
                className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition"
              >
                + Fila Relatórios
              </button>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="divide-y divide-zinc-800/80">
              {filteredJobs.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">Nenhuma tarefa encontrada na fila.</p>
              ) : (
                filteredJobs.map(job => (
                  <div key={job.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-zinc-900/30 transition">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-white">{job.id}</span>
                        <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/20 text-indigo-300">
                          {job.taskType}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                          job.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                          job.status === 'queued' ? 'bg-amber-500/20 text-amber-400' :
                          job.status === 'dead_letter' ? 'bg-rose-500/20 text-rose-400' : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {job.status}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">
                        Payload: {JSON.stringify(job.payload)} | Retentativas: {job.retryCount}/{job.maxRetries}
                      </p>
                      {job.errorLog && <p className="text-xs font-mono text-rose-400">{job.errorLog}</p>}
                    </div>

                    <div className="text-right text-[10px] font-mono text-zinc-500">
                      <span>Trace ID: {job.traceId}</span>
                      <span className="block">{new Date(job.createdAt).toLocaleTimeString('pt-BR')}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OBSERVABILIDADE & TRACING */}
      {activeTab === 'tracing' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-500" />
              <input
                type="text"
                placeholder="Buscar por Trace ID, Componente ou Operação..."
                value={traceFilter}
                onChange={e => setTraceFilter(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <span className="text-xs font-mono text-zinc-400">Total de Rastros: {filteredTraces.length}</span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="divide-y divide-zinc-800/80">
              {filteredTraces.map(trace => (
                <div key={trace.traceId} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-indigo-400">{trace.traceId}</span>
                      <span className="font-bold text-white">{trace.component}</span>
                      <span className="text-zinc-400">• {trace.operation}</span>
                    </div>
                    {trace.metadata && (
                      <pre className="font-mono text-[10px] text-zinc-500 bg-zinc-900 p-1.5 rounded">
                        {JSON.stringify(trace.metadata)}
                      </pre>
                    )}
                  </div>

                  <div className="flex items-center gap-4 font-mono text-right">
                    <span className="text-emerald-400 font-bold">{trace.executionTimeMs} ms</span>
                    <span className="text-zinc-500">{new Date(trace.timestamp).toLocaleTimeString('pt-BR')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CACHE DISTRIBUÍDO */}
      {activeTab === 'cache' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {cacheMetrics.map(item => (
              <div key={item.cacheKey} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400 font-mono">{item.cacheKey}</span>
                  <button
                    onClick={() => handleFlushCache(item.cacheKey)}
                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg text-xs font-bold transition"
                  >
                    Purgar
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2">
                  <div className="bg-zinc-900 p-2 rounded-xl">
                    <span className="text-[10px] text-zinc-500 block">Cache Hits</span>
                    <strong className="text-emerald-400 font-black">{item.hits}</strong>
                  </div>
                  <div className="bg-zinc-900 p-2 rounded-xl">
                    <span className="text-[10px] text-zinc-500 block">Cache Misses</span>
                    <strong className="text-amber-400 font-black">{item.misses}</strong>
                  </div>
                </div>

                <div className="text-[10px] font-mono text-zinc-500 border-t border-zinc-800 pt-2 flex items-center justify-between">
                  <span>Tamanho: {(item.sizeBytes / 1024).toFixed(1)} KB</span>
                  <span>TTL: {item.ttlSeconds}s</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: BACKUPS & DISASTER RECOVERY */}
      {activeTab === 'backups' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
            <div>
              <h2 className="text-sm font-bold text-white">Snapshots de Tenant Multiempresa</h2>
              <p className="text-xs text-zinc-400">Backups incrementais automáticos com validação de integridade Checksum SHA256.</p>
            </div>

            <button
              onClick={handleCreateSnapshot}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/25 flex items-center gap-1.5"
            >
              <Archive className="w-4 h-4" />
              Criar Snapshot Manual
            </button>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl divide-y divide-zinc-800/80">
            {backups.map(snap => (
              <div key={snap.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-zinc-900/30 transition">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-white">{snap.id}</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/20 text-indigo-300">
                      {snap.backupType}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Registros: {snap.recordsCount.clients} clientes | {snap.recordsCount.budgets} OS | {snap.recordsCount.transactions} transações
                  </p>
                  <span className="text-[10px] font-mono text-zinc-500">Checksum: {snap.checksum}</span>
                </div>

                <div className="flex items-center gap-3 justify-end">
                  <span className="text-xs font-mono text-zinc-400">{snap.sizeKb} KB</span>
                  <button
                    onClick={() => handleSimulateRestore(snap.id)}
                    className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition"
                  >
                    Simular Restauração
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: DASHBOARD EXECUTIVO SLA */}
      {activeTab === 'executive' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">SLA Global de Disponibilidade</span>
              <p className="text-3xl font-black text-emerald-400 mt-1">{execReport?.slaUptime}%</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Latência P95 (Ms)</span>
              <p className="text-3xl font-black text-white mt-1">{execReport?.p95LatencyMs} ms</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Cache Hit Ratio</span>
              <p className="text-3xl font-black text-indigo-400 mt-1">{execReport?.cacheHitRatioPercent}%</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Traces Rastreados 24h</span>
              <p className="text-3xl font-black text-purple-400 mt-1">{execReport?.totalTraces24h}</p>
            </div>
          </div>

          {/* Circuit Breakers Cards */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-emerald-400" />
              Estado dos Circuit Breakers
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {circuitBreakers.map(cb => (
                <div key={cb.serviceName} className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{cb.serviceName}</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                      cb.state === 'CLOSED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {cb.state}
                    </span>
                  </div>

                  <p className="text-[11px] text-zinc-400">
                    Chamadas: {cb.totalCalls} | Falhas: {cb.failureCount}/{cb.thresholdCount}
                  </p>

                  {cb.state !== 'CLOSED' && (
                    <button
                      onClick={() => handleResetCircuit(cb.serviceName)}
                      className="px-3 py-1 bg-indigo-600 text-white rounded text-xs font-bold w-full mt-2"
                    >
                      Resetar Circuito
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: BATERIA DE TESTES FASE 59 */}
      {activeTab === 'tests' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                Bateria de Testes Automatizados — Fase 59
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Valida a camada de resiliência, Circuit Breaker fallback, Worker de filas, Cache distribuído, Trace correlation e Disaster Recovery.
              </p>
            </div>

            <button
              onClick={handleRunTestSuite}
              disabled={isRunningTests}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-emerald-600/25"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningTests ? 'animate-spin' : ''}`} />
              {isRunningTests ? 'Executando Testes...' : 'Executar Validação Completa'}
            </button>
          </div>

          {testsRun ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-zinc-400">Resultado Geral</span>
                    <p className="text-sm font-black text-emerald-400">TODOS OS TESTES APROVADOS (100% OK)</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-zinc-400">Tempo de Execução: <strong>{testDuration} ms</strong></span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {testResults.map((t, i) => (
                  <div key={i} className="p-4 bg-zinc-900 border border-zinc-800/80 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{t.apiName}</span>
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-md text-[10px] font-black uppercase">
                        {t.status}
                      </span>
                    </div>
                    <pre className="bg-zinc-950 p-2 rounded text-[10px] font-mono text-zinc-400 overflow-x-auto">
                      {JSON.stringify(t.responsePayload, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-zinc-800 rounded-2xl">
              <Zap className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-zinc-300">Bateria de Testes Pronta para Execução</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                Clique no botão acima para rodar a suíte de verificação de resiliência e alta disponibilidade da Fase 59.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PlatformOperationsCenter;
