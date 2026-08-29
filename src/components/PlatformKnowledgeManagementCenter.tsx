import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookMarked, Globe, ShieldCheck, Plus, RefreshCw, Cpu, Database, Layers,
  Search, Filter, CheckCircle2, AlertTriangle, FileText, Activity, Clock,
  HardDrive, Users, Trash2, Eye, Download, History, Lock, Edit, Save,
  X, Check, Sparkles, Folder, ArrowUpRight, ShieldAlert, FileCheck,
  AlertCircle, Play, RotateCcw, FileDigit, Workflow, UploadCloud, Tag,
  Building, Loader2, LogIn, ExternalLink, Info
} from 'lucide-react';
import { isEmbeddedPreview, getPublicAppUrl } from '../utils/previewHelper';
import {
  GlobalKnowledgeDocument,
  GlobalAuditLog,
  GlobalKnowledgeCategory,
  GlobalUserRef
} from '../types/globalKnowledge';
import {
  getGlobalDocuments,
  addGlobalDocument,
  updateGlobalDocumentWithVersion,
  archiveGlobalDocument,
  restoreGlobalDocument,
  deleteGlobalDocument,
  getGlobalAuditLogs,
  isSuperAdminOrPlatformAdmin,
  runGlobalLibraryDiagnostics,
  repairGlobalLibraryIntegrity,
  triggerDocAction,
  downloadOriginalGlobalDocument,
  GlobalLibraryDiagnosticResult
} from '../services/GlobalKnowledgeService';
import {
  processDocumentInPipeline,
  getStoredPipelineJobs,
  savePipelineJobs
} from '../services/DocumentPipelineEngine';
import { DocumentPipelineJob } from '../types/documentPipeline';
import TechnicalDocumentViewer from './TechnicalDocumentViewer';
import DocumentPipelineMonitorModal from './DocumentPipelineMonitorModal';
import BatchArchiveUploadModal from './BatchArchiveUploadModal';
import { DocumentSyncStatusBadge } from './DocumentSyncStatusBadge';
import { sanitizeDocumentForReactState, hasDocumentListChanged } from '../utils/documentMemorySanitizer';
import { cleanupLegacyBase64Metadata } from '../utils/documentFileStorage';
import { checkTenantPDFDuplicity, calculateChunkedPDFHash } from '../services/PDFUploadStreamService';
import { RealCaseService } from '../services/RealCaseService';
import { syncEventBus } from '../services/DocumentSyncEventBus';
import { appScheduler } from '../services/AppScheduler';
import { ensureFirebaseAuth, isAuthInitialized, auth, loginWithGoogle, onAuthChange, fetchFirebaseUserProfile } from '../firebase';

interface PlatformKnowledgeManagementCenterProps {
  userRole?: string;
  activeCompanyId?: string;
  companyName?: string;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  onOpenAiSpecialist?: () => void;
}

export default function PlatformKnowledgeManagementCenter({
  userRole = 'super_admin',
  activeCompanyId = 'platform_core',
  companyName = 'NexusTech Platform Core',
  onShowNotification,
  onOpenAiSpecialist
}: PlatformKnowledgeManagementCenterProps) {
  const isSuperAdmin = useMemo(() => isSuperAdminOrPlatformAdmin(userRole), [userRole]);

  // Current User Ref
  const currentUser: GlobalUserRef = useMemo(() => ({
    userId: 'superadmin_platform_01',
    userEmail: 'superadmin@nexustech.com',
    userName: 'Super Administrator NexusTech',
    userRole: 'super_admin'
  }), []);

  // Tabs
  const [activeTab, setActiveTab] = useState<'documents' | 'diagnostics' | 'queue' | 'logs'>('documents');

  // Documents & Data State
  const [globalDocs, setGlobalDocs] = useState<GlobalKnowledgeDocument[]>([]);
  const [auditLogs, setAuditLogs] = useState<GlobalAuditLog[]>([]);
  const [pipelineJobs, setPipelineJobs] = useState<DocumentPipelineJob[]>([]);
  const [diagnostics, setDiagnostics] = useState<GlobalLibraryDiagnosticResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showSyncComplete, setShowSyncComplete] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [showDiscreetLoader, setShowDiscreetLoader] = useState<boolean>(false);
  const loaderTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced connection loader (> 2 seconds duration threshold)
  useEffect(() => {
    if (isLoading) {
      if (!loaderTimerRef.current) {
        loaderTimerRef.current = setTimeout(() => {
          setShowDiscreetLoader(true);
          loaderTimerRef.current = null;
        }, 2000);
      }
    } else {
      if (loaderTimerRef.current) {
        clearTimeout(loaderTimerRef.current);
        loaderTimerRef.current = null;
      }
      setShowDiscreetLoader(false);
    }
    return () => {
      if (loaderTimerRef.current) {
        clearTimeout(loaderTimerRef.current);
        loaderTimerRef.current = null;
      }
    };
  }, [isLoading]);

  // Filters State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedEquipmentLine, setSelectedEquipmentLine] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedErrorCode, setSelectedErrorCode] = useState<string>('');
  const [selectedSizeRange, setSelectedSizeRange] = useState<string>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<string>('all');

  // Modals State
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [activeViewerDoc, setActiveViewerDoc] = useState<GlobalKnowledgeDocument | null>(null);
  const [activePipelineModal, setActivePipelineModal] = useState<{ job: DocumentPipelineJob; doc: GlobalKnowledgeDocument } | null>(null);
  const [editDocModal, setEditDocModal] = useState<GlobalKnowledgeDocument | null>(null);
  const [replaceFileModalDoc, setReplaceFileModalDoc] = useState<GlobalKnowledgeDocument | null>(null);

  // Edit Doc Form State
  const [editNome, setEditNome] = useState('');
  const [editFabricante, setEditFabricante] = useState('');
  const [editModelo, setEditModelo] = useState('');
  const [editLinha, setEditLinha] = useState('');
  const [editCategoria, setEditCategoria] = useState<GlobalKnowledgeCategory>('manuals');
  const [editDescricao, setEditDescricao] = useState('');
  const [editTags, setEditTags] = useState('');

  // Upload Single Form State
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadManufacturer, setUploadManufacturer] = useState('');
  const [uploadModel, setUploadModel] = useState('');
  const [uploadEquipmentLine, setUploadEquipmentLine] = useState('Lavadoras');
  const [uploadCategory, setUploadCategory] = useState<GlobalKnowledgeCategory>('manuals');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isSubmittingUpload, setIsSubmittingUpload] = useState(false);

  // Replace File State
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceChangelog, setReplaceChangelog] = useState('');
  const [isSubmittingReplace, setIsSubmittingReplace] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [authInitialized, setAuthInitialized] = useState<boolean>(() => isAuthInitialized());
  const [currentUserObj, setCurrentUserObj] = useState<any>(() => auth.currentUser);
  const initialAuthenticatedLoadRef = useRef<boolean>(false);

  const handleAuthenticatedLoad = async (user: any) => {
    if (!user) return;
    if (!initialAuthenticatedLoadRef.current) {
      initialAuthenticatedLoadRef.current = true;
      console.log('[BOOT] Usuário autenticado. Carregando perfil Firebase do usuário...');
      await fetchFirebaseUserProfile(user.uid);
      console.log('[BOOT] Perfil do usuário carregado. Executando loadData()...');
      await loadData();
    } else {
      await loadData();
    }
  };

  // Boot Auth Sequence
  useEffect(() => {
    let isMounted = true;
    ensureFirebaseAuth().then((u) => {
      if (!isMounted) return;
      setAuthInitialized(true);
      setCurrentUserObj(u || auth.currentUser);
      const activeUser = u || auth.currentUser;
      if (activeUser) {
        handleAuthenticatedLoad(activeUser);
      }
    }).catch(() => {
      if (!isMounted) return;
      setAuthInitialized(true);
    });

    const unsub = onAuthChange((user) => {
      if (!isMounted) return;
      setAuthInitialized(true);
      setCurrentUserObj(user);
      if (user) {
        handleAuthenticatedLoad(user);
      } else {
        initialAuthenticatedLoadRef.current = false;
        setGlobalDocs([]);
      }
    });

    return () => { 
      isMounted = false; 
      unsub();
    };
  }, []);

  const isLoadingRef = useRef<boolean>(false);
  const prevDocsRef = useRef<GlobalKnowledgeDocument[]>([]);

  // Trigger legacy Base64 metadata cleanup migration on mount
  useEffect(() => {
    cleanupLegacyBase64Metadata().catch(console.warn);
  }, []);

  // Load All Global Data
  const loadData = async () => {
    if (isLoadingRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!authInitialized && !isAuthInitialized()) return;
    if (!auth.currentUser) return;

    isLoadingRef.current = true;
    const isInitial = globalDocs.length === 0;

    if (isInitial) {
      setIsInitialLoading(true);
      setIsLoading(true);
    } else {
      setIsSyncing(true);
    }
    setConnectionError(null);

    try {
      const rawDocs = await getGlobalDocuments();
      const docs = sanitizeDocumentForReactState(rawDocs);

      if (docs && docs.length > 0) {
        if (hasDocumentListChanged(prevDocsRef.current, docs) || globalDocs.length === 0) {
          prevDocsRef.current = docs;
          setGlobalDocs(docs);
        }
      } else if (rawDocs && rawDocs.length === 0 && isInitial) {
        prevDocsRef.current = [];
        setGlobalDocs([]);
      }

      const logs = await getGlobalAuditLogs(100);
      setAuditLogs(logs);

      const jobs = getStoredPipelineJobs();
      setPipelineJobs(jobs);

      if (!isInitial) {
        setShowSyncComplete(true);
        setTimeout(() => setShowSyncComplete(false), 3000);
      }
    } catch (e: any) {
      console.error(`[DASHBOARD-RELOAD] Erro ao carregar dados:`, e);
      if (globalDocs.length === 0) {
        setConnectionError(e?.message || 'Falha ao conectar ao banco de dados Firestore.');
      } else {
        setSyncNotice('Não foi possível atualizar agora. Exibindo última versão carregada.');
        setTimeout(() => setSyncNotice(null), 4000);
      }
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
      setIsInitialLoading(false);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!authInitialized || !auth.currentUser) return;

    loadData();

    // Register 30s background refresh in AppScheduler
    appScheduler.registerTask({
      id: 'global-library-refresh',
      name: 'Atualização do Acervo Global',
      intervalMs: 30000,
      enabled: true,
      requiresAuth: true,
      runWhenOffline: false,
      runWhenHidden: false,
      priority: 'normal',
      execute: async () => {
        if (!authInitialized || !auth.currentUser) return;
        await loadData();
      }
    });

    // Register 5-min background diagnostics in AppScheduler
    appScheduler.registerTask({
      id: 'global-library-diagnostics',
      name: 'Diagnósticos da Biblioteca Global',
      intervalMs: 300000,
      enabled: true,
      requiresAuth: true,
      runWhenOffline: false,
      runWhenHidden: false,
      priority: 'low',
      execute: async () => {
        if (!authInitialized || !auth.currentUser) return;
        const diag = await runGlobalLibraryDiagnostics(prevDocsRef.current);
        setDiagnostics(diag);
      }
    });

    let eventDebounceTimer: NodeJS.Timeout | null = null;
    const triggerDebouncedLoad = () => {
      if (eventDebounceTimer) clearTimeout(eventDebounceTimer);
      eventDebounceTimer = setTimeout(() => {
        if (!authInitialized || !auth.currentUser) return;
        loadData();
      }, 500);
    };

    const unsubQueue = syncEventBus.on('QueueUpdated', triggerDebouncedLoad);
    const unsubSynced = syncEventBus.on('DocumentSynced', triggerDebouncedLoad);
    const unsubFailed = syncEventBus.on('DocumentFailed', triggerDebouncedLoad);

    return () => {
      if (eventDebounceTimer) clearTimeout(eventDebounceTimer);
      unsubQueue();
      unsubSynced();
      unsubFailed();
      appScheduler.unregisterTask('global-library-refresh');
      appScheduler.unregisterTask('global-library-diagnostics');
    };
  }, [authInitialized, currentUserObj]);

  // Available Filter Options
  const availableManufacturers = useMemo(() => {
    const set = new Set<string>();
    globalDocs.forEach(d => {
      if (d.status !== 'deleted' && d.status !== 'archived' && d.fabricante && d.fabricante.trim()) {
        set.add(d.fabricante.trim());
      }
    });
    return Array.from(set).sort();
  }, [globalDocs]);

  const availableModels = useMemo(() => {
    const set = new Set<string>();
    globalDocs.forEach(d => {
      if (d.status !== 'deleted' && d.status !== 'archived') {
        if (d.modelo && d.modelo.trim()) set.add(d.modelo.trim());
        if (Array.isArray(d.modelosCompativeis)) {
          d.modelosCompativeis.forEach(m => {
            if (m && m.trim()) set.add(m.trim());
          });
        }
      }
    });
    return Array.from(set).sort();
  }, [globalDocs]);

  const availableEquipmentLines = useMemo(() => {
    const set = new Set<string>();
    globalDocs.forEach(d => { if (d.linha) set.add(d.linha); });
    return Array.from(set).sort();
  }, [globalDocs]);

  // Filtered Global Documents
  const filteredDocs = useMemo(() => {
    const res = globalDocs.filter(doc => {
      let removeReason = '';
      if (doc.status === 'deleted') {
        removeReason = 'status deleted';
      } else if (selectedCategory !== 'all' && doc.categoria !== selectedCategory) {
        removeReason = `categoria mismatch (${doc.categoria} != ${selectedCategory})`;
      } else if (selectedManufacturer !== 'all' && doc.fabricante !== selectedManufacturer) {
        removeReason = `fabricante mismatch (${doc.fabricante} != ${selectedManufacturer})`;
      } else if (selectedModel !== 'all' && doc.modelo !== selectedModel) {
        removeReason = `modelo mismatch (${doc.modelo} != ${selectedModel})`;
      } else if (selectedEquipmentLine !== 'all' && doc.linha !== selectedEquipmentLine) {
        removeReason = `linha mismatch (${doc.linha} != ${selectedEquipmentLine})`;
      } else if (selectedFileType !== 'all' && doc.tipoArquivo !== selectedFileType) {
        removeReason = `tipoArquivo mismatch (${doc.tipoArquivo} != ${selectedFileType})`;
      } else if (selectedStatus !== 'all') {
        if (selectedStatus === 'disponivel' && doc.status !== 'published') removeReason = 'status not published';
        else if (selectedStatus === 'pendente' && doc.status !== 'draft') removeReason = 'status not draft';
        else if (selectedStatus === 'arquivado' && doc.status !== 'archived') removeReason = 'status not archived';
        else if (selectedStatus === 'ocr' && !doc.ocrProcessed) removeReason = 'ocr not processed';
        else if (selectedStatus === 'embeddings' && !doc.embeddingsIndexed) removeReason = 'embeddings not indexed';
      } else if (selectedSizeRange !== 'all') {
        const mb = doc.tamanhoMb || 0;
        if (selectedSizeRange === 'small' && mb >= 1) removeReason = 'size >= 1MB';
        else if (selectedSizeRange === 'medium' && (mb < 1 || mb > 5)) removeReason = 'size not 1-5MB';
        else if (selectedSizeRange === 'large' && (mb <= 5 || mb > 20)) removeReason = 'size not 5-20MB';
        else if (selectedSizeRange === 'huge' && mb <= 20) removeReason = 'size <= 20MB';
      } else if (selectedErrorCode.trim()) {
        const codeTerm = selectedErrorCode.toLowerCase().trim();
        const hasCode = doc.codigoErro?.toLowerCase().includes(codeTerm) ||
          doc.palavrasChave?.some(k => k.toLowerCase().includes(codeTerm)) ||
          doc.modeloPlaca?.toLowerCase().includes(codeTerm);
        if (!hasCode) removeReason = `codigoErro mismatch (${codeTerm})`;
      } else if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          doc.nome.toLowerCase().includes(q) ||
          doc.fabricante.toLowerCase().includes(q) ||
          doc.modelo.toLowerCase().includes(q) ||
          (doc.descricao && doc.descricao.toLowerCase().includes(q)) ||
          (doc.palavrasChave && doc.palavrasChave.some(k => k.toLowerCase().includes(q)));
        if (!matches) removeReason = `searchQuery mismatch (${q})`;
      }

      if (removeReason) {
        console.log(`[TRACE-REMOVED]\nDocumento removido:\nID: ${doc.id}\nTítulo: ${doc.nome}\nEtapa: filteredDocs\nMotivo: ${removeReason}`);
        return false;
      }

      return true;
    });

    console.log(`[TRACE-08]\nfilteredDocs\nQuantidade: ${res.length}\nIDs:`, res.map(d => d.id));
    return res;
  }, [
    globalDocs,
    selectedCategory,
    selectedManufacturer,
    selectedModel,
    selectedEquipmentLine,
    selectedFileType,
    selectedStatus,
    selectedSizeRange,
    selectedErrorCode,
    searchQuery
  ]);

  if (activeTab === 'documents') {
    console.log(`[TRACE-09]\nRenderização\nQuantidade: ${filteredDocs.length}\nIDs:`, filteredDocs.map(d => d.id));
  }

  // Dynamic Last Indexed Calculation KPI
  const lastIndexedFormatted = useMemo(() => {
    if (!globalDocs || globalDocs.length === 0) return 'Nunca';

    let maxTimestamp = 0;

    for (const doc of globalDocs) {
      if (doc.status === 'deleted') continue;

      let rawDate: string | undefined = undefined;
      if (doc.pipelineCompletedAt) {
        rawDate = doc.pipelineCompletedAt;
      } else if (doc.dataAtualizacao) {
        rawDate = doc.dataAtualizacao;
      } else if (doc.dataUpload) {
        rawDate = doc.dataUpload;
      }

      if (rawDate) {
        const parsed = new Date(rawDate);
        const time = parsed.getTime();
        if (!isNaN(time) && time > maxTimestamp) {
          maxTimestamp = time;
        }
      }
    }

    if (maxTimestamp === 0) return 'Nunca';

    const latestDate = new Date(maxTimestamp);
    const now = new Date();

    const isToday =
      latestDate.getDate() === now.getDate() &&
      latestDate.getMonth() === now.getMonth() &&
      latestDate.getFullYear() === now.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      latestDate.getDate() === yesterday.getDate() &&
      latestDate.getMonth() === yesterday.getMonth() &&
      latestDate.getFullYear() === yesterday.getFullYear();

    const hours = String(latestDate.getHours()).padStart(2, '0');
    const minutes = String(latestDate.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    if (isToday) {
      return `Hoje, ${timeStr}`;
    }

    if (isYesterday) {
      return `Ontem, ${timeStr}`;
    }

    const day = String(latestDate.getDate()).padStart(2, '0');
    const month = String(latestDate.getMonth() + 1).padStart(2, '0');
    const year = latestDate.getFullYear();

    return `${day}/${month}/${year} ${timeStr}`;
  }, [globalDocs]);

  // Official Active Documents KPI (non-deleted, non-archived)
  const officialDocs = useMemo(() => {
    const seenIds = new Set<string>();
    return globalDocs.filter(d => {
      if (d.status === 'deleted' || d.status === 'archived') return false;
      if (seenIds.has(d.id)) return false;
      seenIds.add(d.id);
      return true;
    });
  }, [globalDocs]);

  const totalDocs = officialDocs.length;

  // Total Indexed Pages KPI (only count pages from OCR/pipeline processed docs)
  const totalPages = useMemo(() => {
    return globalDocs.reduce((acc, d) => {
      if (d.status === 'deleted' || d.status === 'archived') return acc;
      if (d.ocrProcessed || d.embeddingsIndexed || d.pipelineStatus === 'completed') {
        const pageCount = d.quantidadePaginas || d.extractedPages?.length || 0;
        return acc + pageCount;
      }
      return acc;
    }, 0);
  }, [globalDocs]);

  const totalManufacturers = availableManufacturers.length;
  const totalModels = availableModels.length;

  // Real Cases Count KPI
  const totalRealCases = useMemo(() => {
    try {
      const cases = RealCaseService.getAllRealCases(activeCompanyId);
      return cases.length;
    } catch {
      return 0;
    }
  }, [activeCompanyId]);

  // Storage Used KPI
  const totalMb = useMemo(() => {
    return globalDocs.reduce((acc, d) => {
      if (d.status === 'deleted') return acc;
      const mb = d.tamanhoMb || (d.tamanhoBytes ? d.tamanhoBytes / (1024 * 1024) : 0);
      return acc + mb;
    }, 0);
  }, [globalDocs]);

  // Processing Documents KPI
  const processingDocs = useMemo(() => {
    const processingStatuses = new Set([
      'processing', 'uploading', 'syncing', 'pipeline_running',
      'PREPARING', 'UPLOADING_STORAGE', 'PROCESSING_PIPELINE', 'PROCESSING', 'RUNNING'
    ]);
    return globalDocs.filter(d => 
      d.status !== 'deleted' && (
        processingStatuses.has(d.status) ||
        processingStatuses.has(d.syncStatus || '') ||
        d.pipelineStatus === 'running'
      )
    );
  }, [globalDocs]);

  const processingCount = processingDocs.length;

  // Pending Documents KPI
  const pendingDocs = useMemo(() => {
    const pendingStatuses = new Set([
      'queued', 'pending', 'pending_retry', 'PENDING', 'QUEUED', 'WAITING_FIRESTORE', 'draft'
    ]);
    const processingStatuses = new Set([
      'processing', 'uploading', 'syncing', 'pipeline_running',
      'PREPARING', 'UPLOADING_STORAGE', 'PROCESSING_PIPELINE', 'PROCESSING', 'RUNNING'
    ]);

    return globalDocs.filter(d => 
      d.status !== 'deleted' &&
      !processingStatuses.has(d.status) &&
      !processingStatuses.has(d.syncStatus || '') &&
      d.pipelineStatus !== 'running' && (
        pendingStatuses.has(d.status) ||
        pendingStatuses.has(d.syncStatus || '') ||
        d.pipelineStatus === 'queued'
      )
    );
  }, [globalDocs]);

  const pendingCount = pendingDocs.length;

  // Error Documents KPI
  const errorDocs = useMemo(() => {
    const errorStatuses = new Set([
      'failed', 'pipeline_failed', 'sync_failed', 'retry_exceeded', 'FAILED', 'ERROR'
    ]);

    return globalDocs.filter(d => 
      d.status !== 'deleted' && (
        errorStatuses.has(d.status) ||
        errorStatuses.has(d.syncStatus || '') ||
        d.pipelineStatus === 'failed_needs_review'
      )
    );
  }, [globalDocs]);

  const errorCount = useMemo(() => {
    const docErrors = errorDocs.length;
    const diagCount = diagnostics?.totalIssuesCount || 0;
    return Math.max(docErrors, diagCount);
  }, [errorDocs, diagnostics]);

  // Worker Stats KPI
  const workerStats = useMemo(() => {
    const totalWorkers = typeof navigator !== 'undefined' && navigator.hardwareConcurrency 
      ? Math.max(2, Math.min(navigator.hardwareConcurrency, 8))
      : 4;
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const onlineWorkers = isOnline ? totalWorkers : 0;
    const busyWorkers = Math.min(processingCount, totalWorkers);

    return {
      totalWorkers,
      onlineWorkers,
      busyWorkers,
      idleWorkers: onlineWorkers - busyWorkers,
      isOnline
    };
  }, [processingCount]);

  // Auto Repair Handler
  const handleRunAutoRepair = async () => {
    setIsRepairing(true);
    try {
      const res = await repairGlobalLibraryIntegrity(currentUser);
      await loadData();
      if (onShowNotification) {
        onShowNotification(res.report, 'success');
      }
    } catch (e) {
      console.error(e);
      if (onShowNotification) onShowNotification('Erro ao executar reparo automático.', 'error');
    } finally {
      setIsRepairing(false);
    }
  };

  // Doc Action Handler (Reindex, OCR, Embeddings, Knowledge Graph, RAG)
  const handleDocAction = async (docId: string, actionType: 'reindex' | 'ocr' | 'embeddings' | 'knowledge_graph' | 'rag') => {
    if (onShowNotification) {
      onShowNotification(`Executando ${actionType.toUpperCase()} no documento...`, 'info');
    }
    const updated = await triggerDocAction(docId, actionType, currentUser);
    if (updated) {
      await loadData();
      if (onShowNotification) {
        onShowNotification(`Operação ${actionType.toUpperCase()} concluída com sucesso!`, 'success');
      }
    }
  };

  // Open Pipeline Modal
  const handleOpenPipeline = async (gDoc: GlobalKnowledgeDocument) => {
    let job = pipelineJobs.find(j => j.documentId === gDoc.id);
    if (!job) {
      if (onShowNotification) {
        onShowNotification(`Iniciando Pipeline Document AI (17 etapas) para "${gDoc.nome}"...`, 'info');
      }
      job = await processDocumentInPipeline(gDoc, currentUser, (updatedJob) => {
        setPipelineJobs(prev => [updatedJob, ...prev.filter(j => j.id !== updatedJob.id)]);
      });
      setPipelineJobs(prev => [job, ...prev.filter(j => j.id !== job.id)]);
    }
    setActivePipelineModal({ job, doc: gDoc });
  };

  // Handle Create Single Document
  const handleCreateDocumentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim() || !uploadManufacturer.trim() || !uploadModel.trim()) {
      if (onShowNotification) onShowNotification('Preencha título, fabricante e modelo.', 'warning');
      return;
    }

    const titleNorm = uploadTitle.trim().toLowerCase();
    const fileNameNorm = uploadFile ? uploadFile.name.trim().toLowerCase() : '';

    const existingDoc = globalDocs.find(d => 
      d.status !== 'deleted' && (
        d.nome.trim().toLowerCase() === titleNorm || 
        (fileNameNorm && d.nomeArquivoOriginal?.trim().toLowerCase() === fileNameNorm)
      )
    );

    if (existingDoc) {
      const confirmReplace = window.confirm(
        `Atenção: Já existe um documento com o nome "${existingDoc.nome}" na Base Oficial.\n\nDeseja substituir o arquivo existente e atualizar para uma nova versão?`
      );

      if (!confirmReplace) {
        return;
      }

      setIsSubmittingUpload(true);
      try {
        await updateGlobalDocumentWithVersion(
          existingDoc.id,
          {
            nome: uploadTitle.trim(),
            fabricante: uploadManufacturer.trim(),
            modelo: uploadModel.trim(),
            linha: uploadEquipmentLine,
            categoria: uploadCategory,
            descricao: uploadDescription.trim()
          },
          currentUser,
          `Substituição de documento duplicado (${uploadFile ? uploadFile.name : 'novo arquivo'})`,
          uploadFile || undefined
        );

        await loadData();
        setShowUploadModal(false);
        setIsSubmittingUpload(false);

        setUploadTitle('');
        setUploadManufacturer('');
        setUploadModel('');
        setUploadDescription('');
        setUploadTags('');
        setUploadFile(null);

        if (onShowNotification) {
          onShowNotification(`Documento "${existingDoc.nome}" substituído e versão atualizada com sucesso!`, 'success');
        }
        return;
      } catch (err) {
        console.error('Erro ao substituir documento:', err);
        setIsSubmittingUpload(false);
        if (onShowNotification) onShowNotification('Erro ao substituir documento existente.', 'error');
        return;
      }
    }

    setIsSubmittingUpload(true);
    try {
      const newDoc = await addGlobalDocument(
        {
          nome: uploadTitle.trim(),
          fabricante: uploadManufacturer.trim(),
          modelo: uploadModel.trim(),
          linha: uploadEquipmentLine,
          categoria: uploadCategory,
          tipoEquipamento: uploadEquipmentLine,
          tipoArquivo: uploadFile ? (uploadFile.name.split('.').pop() || 'pdf') : 'pdf',
          nomeArquivoOriginal: uploadFile ? uploadFile.name : `${uploadTitle}.pdf`,
          tamanhoBytes: uploadFile ? uploadFile.size : 1024 * 1024,
          tamanhoMb: uploadFile ? +(uploadFile.size / (1024 * 1024)).toFixed(2) : 1.0,
          descricao: uploadDescription.trim(),
          urlStorage: '',
          idioma: 'pt-BR',
          submetidoPor: currentUser
        },
        currentUser,
        uploadFile || undefined
      );

      await loadData();
      setShowUploadModal(false);
      setIsSubmittingUpload(false);

      // Reset
      setUploadTitle('');
      setUploadManufacturer('');
      setUploadModel('');
      setUploadDescription('');
      setUploadTags('');
      setUploadFile(null);

      if (onShowNotification) {
        onShowNotification('Documento enviado com sucesso. Processando em segundo plano.', 'success');
      }
    } catch (err) {
      console.error('Erro ao cadastrar documento:', err);
      setIsSubmittingUpload(false);
      if (onShowNotification) onShowNotification('Erro ao criar documento na Base Oficial.', 'error');
    }
  };

  // Open Edit Doc Modal
  const handleOpenEditModal = (doc: GlobalKnowledgeDocument) => {
    setEditDocModal(doc);
    setEditNome(doc.nome);
    setEditFabricante(doc.fabricante);
    setEditModelo(doc.modelo);
    setEditLinha(doc.linha || '');
    setEditCategoria(doc.categoria);
    setEditDescricao(doc.descricao || '');
    setEditTags(doc.palavrasChave ? doc.palavrasChave.join(', ') : '');
  };

  // Save Edit Metadata
  const handleSaveEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDocModal) return;

    try {
      await updateGlobalDocumentWithVersion(
        editDocModal.id,
        {
          nome: editNome.trim(),
          fabricante: editFabricante.trim(),
          modelo: editModelo.trim(),
          linha: editLinha.trim(),
          categoria: editCategoria,
          descricao: editDescricao.trim(),
          palavrasChave: editTags.split(',').map(t => t.trim()).filter(Boolean)
        },
        currentUser,
        'Atualização de metadados oficiais pelo SuperAdmin'
      );

      await loadData();
      setEditDocModal(null);
      if (onShowNotification) onShowNotification('Metadados do documento atualizados!', 'success');
    } catch (err) {
      console.error(err);
      if (onShowNotification) onShowNotification('Erro ao atualizar documento.', 'error');
    }
  };

  // Submit Replace File
  const handleReplaceFileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceFileModalDoc || !replaceChangelog.trim()) {
      if (onShowNotification) onShowNotification('Informe o motivo/changelog da substituição.', 'warning');
      return;
    }

    setIsSubmittingReplace(true);
    try {
      await updateGlobalDocumentWithVersion(
        replaceFileModalDoc.id,
        {},
        currentUser,
        replaceChangelog.trim(),
        replaceFile || undefined
      );

      await loadData();
      setReplaceFileModalDoc(null);
      setReplaceFile(null);
      setReplaceChangelog('');
      setIsSubmittingReplace(false);
      if (onShowNotification) onShowNotification('Arquivo do documento substituído e nova versão gerada!', 'success');
    } catch (err) {
      console.error(err);
      setIsSubmittingReplace(false);
      if (onShowNotification) onShowNotification('Erro ao substituir arquivo.', 'error');
    }
  };

  // Delete / Archive Handler
  const handleDeleteDoc = async (doc: GlobalKnowledgeDocument) => {
    if (!confirm(`Tem certeza que deseja excluir da Base Oficial o documento "${doc.nome}"?`)) return;
    try {
      setGlobalDocs(prev => prev.filter(d => d.id !== doc.id));
      await deleteGlobalDocument(doc.id, currentUser);
      await loadData();
      if (onShowNotification) onShowNotification(`Documento "${doc.nome}" excluído com sucesso da Base Oficial.`, 'info');
    } catch (err) {
      console.error('Erro ao excluir documento:', err);
      if (onShowNotification) onShowNotification(`Erro ao excluir o documento "${doc.nome}".`, 'error');
      await loadData();
    }
  };

  // Auth Check: If not initialized yet, show "Autenticando..."
  if (!authInitialized) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4 text-center my-12 bg-[#1A1C1E] rounded-2xl border border-indigo-500/20 max-w-md mx-auto">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        <span className="text-sm font-semibold text-zinc-300">Autenticando...</span>
      </div>
    );
  }

  // Auth Check: If initialized but no user logged in, prompt Google Login
  if (!currentUserObj && !auth.currentUser) {
    const isEmbedded = isEmbeddedPreview();
    const publicUrl = getPublicAppUrl();

    return (
      <div className="flex flex-col items-center justify-center p-8 sm:p-10 space-y-6 text-center bg-[#1A1C1E] rounded-2xl border border-indigo-500/30 max-w-md mx-auto my-12 shadow-2xl">
        <div className="p-4 bg-indigo-500/10 rounded-full border border-indigo-500/20 text-indigo-400">
          <LogIn className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-white">Faça login com Google</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Acesso restrito à Base Oficial do NexusTech OS. Entre com sua conta Google para continuar.
          </p>
        </div>

        {isEmbedded ? (
          <div className="w-full p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs space-y-3 text-left">
            <div className="flex items-start space-x-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-300">Preview Incorporado Detectado</p>
                <p className="text-amber-200/80 leading-relaxed text-[11px] mt-1">
                  O login com Google não pode ser concluído dentro do Preview incorporado. Abra o aplicativo em uma nova guia para entrar com segurança.
                </p>
              </div>
            </div>
            {publicUrl ? (
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-md transition-all active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir aplicativo em nova guia</span>
              </a>
            ) : (
              <p className="text-[11px] text-amber-400/90 italic border-t border-amber-500/20 pt-2">
                Abra o aplicativo em uma nova guia do navegador ou em um domínio autorizado para testar o login Google.
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={async () => {
              try {
                await loginWithGoogle();
              } catch (e: any) {
                console.error("Erro no login Google:", e);
                alert(e?.message || "Falha na autenticação do Google.");
              }
            }}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-3 shadow-lg shadow-indigo-600/30 transition-all active:scale-95 cursor-pointer w-full"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>Entrar com Google</span>
          </button>
        )}
      </div>
    );
  }

  // Security Guard for Non-SuperAdmin
  if (!isSuperAdmin) {
    return (
      <div className="p-8 bg-[#1A1C1E] rounded-2xl border border-rose-500/30 text-center space-y-4 max-w-2xl mx-auto my-12">
        <ShieldAlert className="w-16 h-16 text-rose-500 mx-auto animate-bounce" />
        <h2 className="text-xl font-black text-white">Acesso Restrito ao Super Administrator</h2>
        <p className="text-sm text-zinc-400">
          O Centro de Gestão da Plataforma NexusTech é exclusivo para administradores globais. Os Tenants têm acesso à Base Oficial apenas através do Nexus Knowledge Engine.
        </p>
        <div className="text-xs font-mono text-zinc-500 bg-zinc-950 p-3 rounded-xl border border-zinc-800">
          Tentativa de acesso não autorizada registrada no Log de Segurança Global.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER BANNER */}
      <div className="bg-[#1A1C1E] p-6 rounded-2xl border border-indigo-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-2xl relative overflow-hidden">
        <div className="space-y-1.5 z-10">
          <div className="flex items-center gap-2">
            <span className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-inner">
              <BookMarked className="w-6 h-6" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-white">
              Centro de Gestão da Plataforma NexusTech
            </h1>
            <span className="text-[10px] font-black uppercase px-3 py-1 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Exclusivo SuperAdmin
            </span>
          </div>
          <p className="text-xs text-zinc-400 max-w-3xl">
            Ambiente centralizado de controle, gestão, ingestão de PDFs, extração OCR Multimodal Gemini, geração de Embeddings Vetoriais e sintonia do Knowledge Graph da Base Oficial.
          </p>
          <div className="text-[11px] font-mono text-zinc-500 pt-0.5 flex items-center gap-2">
            <span>Escopo do Servidor: <strong className="text-indigo-400">/platform/knowledge/global_base</strong></span>
            <span>•</span>
            <span className="text-emerald-400 flex items-center gap-1">
              <Activity className="w-3 h-3" /> Workers Pipeline {workerStats.onlineWorkers}/{workerStats.totalWorkers} Ativos
            </span>
          </div>
        </div>

        {/* HEADER TOP ACTIONS */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 z-10">
          {isSyncing && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 shadow-sm animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin shrink-0" />
              <span>Sincronizando...</span>
            </div>
          )}
          {showSyncComplete && !isSyncing && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm transition-all">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Sincronizado</span>
            </div>
          )}
          {syncNotice && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-sm transition-all">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{syncNotice}</span>
            </div>
          )}
          {showDiscreetLoader && !isSyncing && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 shadow-sm transition-all">
              <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin shrink-0" />
              <span>Conectando...</span>
            </div>
          )}

          <DocumentSyncStatusBadge />

          {onOpenAiSpecialist && (
            <button
              type="button"
              onClick={onOpenAiSpecialist}
              className="px-3.5 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition-all active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-indigo-200 animate-pulse" />
              <span>Especialista IA</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowBatchModal(true)}
            className="px-3.5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-xs flex items-center gap-2 border border-zinc-700 shadow-md transition-all cursor-pointer"
          >
            <UploadCloud className="w-4 h-4 text-indigo-400" />
            <span>Importação em Lote (Batch)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Importar PDF Oficial</span>
          </button>
        </div>
      </div>

      {/* PAINEL PRINCIPAL — 11 INDICADORES DA BASE OFICIAL */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Documentos Oficiais</span>
            <FileText className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black text-white">{totalDocs}</div>
          <p className="text-[9px] text-zinc-500">Base Nacional Unificada</p>
        </div>

        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Páginas Indexadas</span>
            <BookMarked className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white">{totalPages}</div>
          <p className="text-[9px] text-zinc-500">OCR Gemini Multimodal</p>
        </div>

        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Fabricantes</span>
            <Building className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">{totalManufacturers}</div>
          <p className="text-[9px] text-zinc-500">Multimarcas Mapeadas</p>
        </div>

        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Modelos Catalagados</span>
            <Layers className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-300">{totalModels}</div>
          <p className="text-[9px] text-zinc-500">Linha Branca e HVAC</p>
        </div>

        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Casos Reais Oficiais</span>
            <FileCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-300">{totalRealCases}</div>
          <p className="text-[9px] text-zinc-500">Acervo Validado</p>
        </div>

        <div className="bg-[#1A1C1E] p-3.5 rounded-2xl border border-zinc-800 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-[10px] font-semibold">
            <span>Espaço Utilizado</span>
            <HardDrive className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-blue-300">{totalMb.toFixed(1)} MB</div>
          <p className="text-[9px] text-zinc-500">Firebase Storage + IDB</p>
        </div>
      </div>

      {/* SECONDARY STATUS KPI BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-[#1A1C1E] p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-zinc-400 block font-semibold">Última Indexação</span>
            <span className="text-xs font-black text-white">{lastIndexedFormatted}</span>
          </div>
          <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
        </div>

        <div className="bg-[#1A1C1E] p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-zinc-400 block font-semibold">Em Processamento</span>
            <span className="text-xs font-black text-amber-400">{processingCount} Documentos</span>
          </div>
          <Workflow className="w-4 h-4 text-amber-400 shrink-0 animate-spin-slow" />
        </div>

        <div className="bg-[#1A1C1E] p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-zinc-400 block font-semibold">Documentos com Erro</span>
            <span className={`text-xs font-black ${errorCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {errorCount} Alertas
            </span>
          </div>
          {errorCount > 0 ? <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
        </div>

        <div className="bg-[#1A1C1E] p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-zinc-400 block font-semibold">Documentos Pendentes</span>
            <span className="text-xs font-black text-indigo-300">{pendingCount} Pendentes</span>
          </div>
          <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
        </div>

        <div className="bg-[#1A1C1E] p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-zinc-400 block font-semibold">Estado dos Workers</span>
            <span className="text-xs font-black text-emerald-400">
              {workerStats.onlineWorkers}/{workerStats.totalWorkers} On-line ({workerStats.isOnline ? '100%' : '0%'})
            </span>
          </div>
          <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
        </div>
      </div>

      {/* NAVIGATION TABS FOR SUPERADMIN PLATFORM MANAGEMENT */}
      <div className="bg-[#1A1C1E] p-2 rounded-2xl border border-zinc-800 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'documents'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
            }`}
          >
            <BookMarked className="w-4 h-4 text-indigo-300" />
            <span>Gestão de Documentos</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-black">
              {filteredDocs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('diagnostics')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'diagnostics'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
            }`}
          >
            <Activity className="w-4 h-4 text-amber-400" />
            <span>Painel de Diagnóstico</span>
            {diagnostics && diagnostics.totalIssuesCount > 0 && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-black animate-pulse">
                {diagnostics.totalIssuesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
            }`}
          >
            <Workflow className="w-4 h-4 text-cyan-400" />
            <span>Fila de Processamento IA</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-black">
              {pipelineJobs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'logs'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
            }`}
          >
            <History className="w-4 h-4 text-purple-400" />
            <span>Histórico & Logs</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-black">
              {auditLogs.length}
            </span>
          </button>
        </div>

        <div className="text-[11px] font-mono text-zinc-500 hidden xl:block">
          Plataforma Core v2.5 • Nexus Knowledge Engine
        </div>
      </div>

      {/* TAB 1: GESTÃO DE DOCUMENTOS & FILTROS COMPLETO */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          {/* FILTERS BAR */}
          <div className="bg-[#1A1C1E] p-4 rounded-2xl border border-zinc-800 space-y-3 shadow-lg">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <span className="text-xs font-black uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-indigo-400" />
                Filtros Avançados da Base Oficial
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedManufacturer('all');
                  setSelectedModel('all');
                  setSelectedCategory('all');
                  setSelectedEquipmentLine('all');
                  setSelectedFileType('all');
                  setSelectedStatus('all');
                  setSelectedErrorCode('');
                  setSelectedSizeRange('all');
                }}
                className="text-[11px] font-bold text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Limpar Filtros
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
              {/* Search Title / Query */}
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Nome, título ou palavra-chave..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white pl-9 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Fabricante */}
              <select
                value={selectedManufacturer}
                onChange={e => setSelectedManufacturer(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todos os Fabricantes</option>
                {availableManufacturers.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>

              {/* Modelo */}
              <select
                value={selectedModel}
                onChange={e => setSelectedModel(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todos os Modelos</option>
                {availableModels.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>

              {/* Linha / Tipo */}
              <select
                value={selectedEquipmentLine}
                onChange={e => setSelectedEquipmentLine(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todas as Linhas / Equipamentos</option>
                {availableEquipmentLines.map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>

              {/* Categoria */}
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todas as Categorias</option>
                <option value="manuals">Manuais de Serviço</option>
                <option value="diagrams">Esquemas Elétricos</option>
                <option value="exploded_views">Vistas Explodidas</option>
                <option value="technical_bulletins">Boletins Técnicos</option>
                <option value="error_codes">Códigos de Erro</option>
                <option value="troubleshooting">Guia de Defeitos</option>
              </select>

              {/* Código de Erro / Placa */}
              <div className="relative">
                <Tag className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={selectedErrorCode}
                  onChange={e => setSelectedErrorCode(e.target.value)}
                  placeholder="Código de Erro / Placa..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white pl-9 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Status */}
              <select
                value={selectedStatus}
                onChange={e => setSelectedStatus(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todos os Status</option>
                <option value="disponivel">Disponível (Publicado)</option>
                <option value="pendente">Pendente / Processando</option>
                <option value="ocr">OCR Processado</option>
                <option value="embeddings">Embeddings Vetoriais</option>
                <option value="arquivado">Arquivado</option>
              </select>

              {/* Tamanho */}
              <select
                value={selectedSizeRange}
                onChange={e => setSelectedSizeRange(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Qualquer Tamanho</option>
                <option value="small">Pequeno (&lt; 1MB)</option>
                <option value="medium">Médio (1MB - 5MB)</option>
                <option value="large">Grande (5MB - 20MB)</option>
                <option value="huge">Muito Grande (&gt; 20MB)</option>
              </select>

              {/* Formato */}
              <select
                value={selectedFileType}
                onChange={e => setSelectedFileType(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Todos os Formatos</option>
                <option value="pdf">PDF (.pdf)</option>
                <option value="docx">DOCX</option>
                <option value="png">PNG / Imagem</option>
                <option value="zip">ZIP / Pacote</option>
              </select>
            </div>
          </div>

          {/* DOCUMENT CARDS GRID */}
          {isLoading && globalDocs.length === 0 ? (
            <div className="bg-[#1A1C1E] p-12 rounded-2xl border border-indigo-500/20 text-center space-y-4 my-4">
              <Loader2 className="w-10 h-10 text-indigo-400 animate-spin mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-zinc-200">Consultando Base Oficial no Firestore...</h3>
                <p className="text-xs text-zinc-400">Autenticado como SuperAdmin. Reconciliando registros e índice.</p>
              </div>
            </div>
          ) : connectionError && globalDocs.length === 0 ? (
            <div className="bg-[#1A1C1E] p-10 rounded-2xl border border-rose-500/30 text-center space-y-4 my-4 shadow-2xl">
              <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto animate-bounce" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-white">
                  {connectionError.includes('permission') || connectionError.includes('AUTH_REQUIRED')
                    ? 'Acesso Bloqueado por Regras de Segurança (Permission Denied)'
                    : typeof navigator !== 'undefined' && !navigator.onLine
                    ? 'Modo Offline - Conexão Indisponível'
                    : 'Falha na Consulta do Firestore'}
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {connectionError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadData()}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar Novamente</span>
              </button>
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="bg-[#1A1C1E] p-12 rounded-2xl border border-zinc-800 text-center space-y-3">
              <Globe className="w-12 h-12 text-indigo-400 mx-auto animate-pulse" />
              <h3 className="text-sm font-bold text-zinc-300">Consulta bem-sucedida. 0 documentos encontrados</h3>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                A consulta autenticada ao Firestore foi concluída com sucesso e a coleção está vazia ou nenhum documento atende aos filtros atuais.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedManufacturer('all');
                  setSelectedModel('all');
                  setSelectedCategory('all');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Limpar Filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocs.map(gdoc => (
                <div
                  key={gdoc.id}
                  className="bg-[#1A1C1E] hover:bg-zinc-900/90 border border-indigo-500/30 hover:border-indigo-400/70 p-5 rounded-2xl transition-all space-y-3.5 flex flex-col justify-between shadow-xl relative overflow-hidden group"
                >
                  {/* Top Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
                      <Folder className="w-3 h-3 text-indigo-400" />
                      {gdoc.categoria}
                    </span>

                    {/* STATUS BADGES */}
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                        v{gdoc.versao}
                      </span>
                      {gdoc.status === 'published' && (
                        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Disponível
                        </span>
                      )}
                      {gdoc.ocrProcessed && (
                        <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                          OCR
                        </span>
                      )}
                      {gdoc.embeddingsIndexed && (
                        <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                          Embeddings
                        </span>
                      )}
                    </div>
                  </div>

                  {/* TITLE */}
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors leading-snug line-clamp-2">
                      {gdoc.nome}
                    </h4>

                    {/* METADATA CHIPS */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 bg-zinc-950 text-emerald-400 border border-zinc-800 rounded font-semibold">
                        Fab: {gdoc.fabricante}
                      </span>
                      <span className="px-2 py-0.5 bg-zinc-950 text-sky-400 border border-zinc-800 rounded font-semibold">
                        Mod: {gdoc.modelo}
                      </span>
                      {gdoc.linha && (
                        <span className="px-2 py-0.5 bg-zinc-950 text-amber-400 border border-zinc-800 rounded font-semibold">
                          Linha: {gdoc.linha}
                        </span>
                      )}
                    </div>

                    {gdoc.descricao && (
                      <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-800/80">
                        {gdoc.descricao}
                      </p>
                    )}
                  </div>

                  {/* DOCUMENT ACTION BUTTONS GRID */}
                  <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveViewerDoc(gdoc)}
                        className="px-2 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        title="Visualizar documento em tela cheia com OCR e busca"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadOriginalGlobalDocument(gdoc)}
                        className="px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-[11px] flex items-center justify-center gap-1 border border-zinc-700 cursor-pointer"
                        title="Baixar arquivo original"
                      >
                        <Download className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Baixar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenPipeline(gdoc)}
                        className="px-2 py-1.5 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        title="Abrir Pipeline AI 17 Etapas"
                      >
                        <Cpu className="w-3.5 h-3.5" />
                        <span>Pipeline</span>
                      </button>
                    </div>

                    {/* SUPERADMIN SPECIFIC MAINTENANCE ACTIONS */}
                    <div className="bg-zinc-950 p-2 rounded-xl border border-zinc-800/80 flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] font-mono text-zinc-500 pl-1">Ações de Gestão:</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(gdoc)}
                          className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Editar Metadados do Documento"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReplaceFileModalDoc(gdoc);
                            setReplaceChangelog('');
                          }}
                          className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Substituir Arquivo / Atualizar Versão"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDocAction(gdoc.id, 'ocr')}
                          className="p-1.5 text-zinc-400 hover:text-purple-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Reprocessar OCR Gemini"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDocAction(gdoc.id, 'embeddings')}
                          className="p-1.5 text-zinc-400 hover:text-blue-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Reprocessar Embeddings 1536d"
                        >
                          <Database className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDocAction(gdoc.id, 'knowledge_graph')}
                          className="p-1.5 text-zinc-400 hover:text-cyan-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Atualizar Knowledge Graph"
                        >
                          <Workflow className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(gdoc)}
                          className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                          title="Excluir da Base Oficial"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PAINEL TÉCNICO DE DIAGNÓSTICO & BOTÃO CORRIGIR AUTOMATICAMENTE */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-4">
          <div className="bg-[#1A1C1E] p-6 rounded-2xl border border-amber-500/30 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                  <Activity className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Painel Técnico de Diagnóstico e Integridade</h3>
                  <p className="text-xs text-zinc-400">
                    Varredura automática de integridade da Base Oficial de Conhecimento NexusTech.
                  </p>
                </div>
              </div>

              {/* ACTION BUTTON: CORRIGIR AUTOMATICAMENTE */}
              <button
                type="button"
                onClick={handleRunAutoRepair}
                disabled={isRepairing}
                className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-black rounded-xl text-xs flex items-center gap-2 shadow-xl shadow-emerald-600/30 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRepairing ? 'animate-spin' : ''}`} />
                <span>Corrigir Automaticamente</span>
              </button>
            </div>

            {/* DIAGNOSTICS CHECKS GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">PDFs sem Arquivo Físico</span>
                <div className="text-xl font-black text-white">{diagnostics?.pdfsWithoutPhysicalFile || 0}</div>
                <span className="text-[9px] text-zinc-500">Sem binário/URL</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">PDFs Órfãos</span>
                <div className="text-xl font-black text-white">{diagnostics?.orphanedPdfs || 0}</div>
                <span className="text-[9px] text-zinc-500">Sem metadados</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">PDFs Duplicados</span>
                <div className="text-xl font-black text-amber-400">{diagnostics?.duplicatePdfs || 0}</div>
                <span className="text-[9px] text-zinc-500">Duplicidade SHA-256</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">OCR Ausente</span>
                <div className="text-xl font-black text-purple-300">{diagnostics?.missingOcr || 0}</div>
                <span className="text-[9px] text-zinc-500">Extração pendente</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Embeddings Ausentes</span>
                <div className="text-xl font-black text-blue-300">{diagnostics?.missingEmbeddings || 0}</div>
                <span className="text-[9px] text-zinc-500">Vetores RAG 1536d</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Índices Quebrados</span>
                <div className="text-xl font-black text-white">{diagnostics?.brokenIndices || 0}</div>
                <span className="text-[9px] text-zinc-500">Palavras-chave vazias</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Referências Inválidas</span>
                <div className="text-xl font-black text-white">{diagnostics?.invalidReferences || 0}</div>
                <span className="text-[9px] text-zinc-500">Conexões desfeitas</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Arquivos Corrompidos</span>
                <div className="text-xl font-black text-emerald-400">{diagnostics?.corruptedFiles || 0}</div>
                <span className="text-[9px] text-zinc-500">Byte length zerado</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Falhas de Upload</span>
                <div className="text-xl font-black text-white">{diagnostics?.uploadFailures || 0}</div>
                <span className="text-[9px] text-zinc-500">Interrupções</span>
              </div>

              <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1">
                <span className="text-[10px] text-zinc-400 block font-semibold">Falhas de Sincronização</span>
                <div className="text-xl font-black text-white">{diagnostics?.syncFailures || 0}</div>
                <span className="text-[9px] text-zinc-500">Storage vs IndexedDB</span>
              </div>
            </div>

            {/* ITEMIZED DETAILS TABLE */}
            <div className="space-y-2 pt-2">
              <span className="text-xs font-black uppercase tracking-wider text-zinc-300">
                Detalhamento dos Itens de Integridade
              </span>
              <div className="bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden divide-y divide-zinc-800">
                {diagnostics?.details && diagnostics.details.length > 0 ? (
                  diagnostics.details.map((item, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-white block">{item.docTitle || 'Documento Global'}</span>
                        <p className="text-zinc-400 text-[11px]">{item.description}</p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 uppercase font-extrabold">
                        {item.type}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-emerald-400 flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Nenhuma inconsistência detectada na biblioteca. Todos os documentos estão com integridade 100%.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FILA DE PROCESSAMENTO IA */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="bg-[#1A1C1E] p-6 rounded-2xl border border-zinc-800 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <Workflow className="w-5 h-5 text-cyan-400 animate-spin-slow" />
                <h3 className="text-sm font-black text-white">Fila de Processamento Inteligente (Pipeline 17 Etapas)</h3>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                Capacidade: 4 Workers Concorrentes
              </span>
            </div>

            <div className="space-y-3">
              {pipelineJobs.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 space-y-2 bg-zinc-950 rounded-xl border border-zinc-800">
                  <Workflow className="w-8 h-8 text-zinc-600 mx-auto" />
                  <p>A fila de processamento está vazia no momento.</p>
                </div>
              ) : (
                pipelineJobs.map(job => {
                  const percent = Math.round(((job.currentStepIndex + 1) / 17) * 100);
                  return (
                    <div key={job.id} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-2">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-black text-white">{job.documentTitle}</span>
                          <div className="text-[10px] text-zinc-500 font-mono">
                            Etapa {job.currentStepIndex + 1} de 17 • ID: {job.id.substring(0, 8)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {job.status}
                          </span>
                          <button
                            onClick={() => {
                              const updated = pipelineJobs.filter(j => j.id !== job.id);
                              setPipelineJobs(updated);
                              savePipelineJobs(updated);
                            }}
                            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold rounded-lg border border-zinc-700 cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden border border-zinc-800">
                          <div
                            className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
                          <span>Progresso: {percent}%</span>
                          <span>Etapa Atual: Ingestão / Extração OCR</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: HISTÓRICO COMPLETO & LOGS DE AUDITORIA */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="bg-[#1A1C1E] p-6 rounded-2xl border border-zinc-800 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-purple-400" />
                <h3 className="text-sm font-black text-white">Histórico Completo de Auditoria da Base Oficial</h3>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                {auditLogs.length} Registros Gravados
              </span>
            </div>

            <div className="bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden divide-y divide-zinc-800">
              {auditLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  Nenhum evento registrado no histórico de auditoria.
                </div>
              ) : (
                auditLogs.map(log => (
                  <div key={log.id} className="p-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{log.documentoNome || 'Base Oficial'}</span>
                        <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-black">
                          {log.acao}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Responsável: <strong className="text-zinc-300">{log.usuario.userName}</strong> ({log.usuario.userEmail})
                      </p>
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {new Date(log.data).toLocaleString('pt-BR')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SINGLE UPLOAD DOCUMENT */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1C1E] border border-zinc-800 rounded-2xl p-6 w-full max-w-xl space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                Cadastrar PDF na Base Oficial NexusTech
              </h3>
              <button onClick={() => setShowUploadModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDocumentSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Título do Documento *</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={e => setUploadTitle(e.target.value)}
                  placeholder="Ex: Manual de Serviço Lava e Seca Samsung WD11M"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Fabricante *</label>
                  <input
                    type="text"
                    required
                    value={uploadManufacturer}
                    onChange={e => setUploadManufacturer(e.target.value)}
                    placeholder="Ex: Samsung, Brastemp, Electrolux"
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Modelo *</label>
                  <input
                    type="text"
                    required
                    value={uploadModel}
                    onChange={e => setUploadModel(e.target.value)}
                    placeholder="Ex: WD11M4453JW"
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Linha do Equipamento</label>
                  <select
                    value={uploadEquipmentLine}
                    onChange={e => setUploadEquipmentLine(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Lavadoras">Lavadoras / Lava e Seca</option>
                    <option value="Refrigeração">Refrigeração (Geladeiras/Freezers)</option>
                    <option value="Ar Condicionado">Ar Condicionado / HVAC</option>
                    <option value="Lava-Louças">Lava-Louças</option>
                    <option value="Micro-ondas">Micro-ondas / Fornos</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Categoria</label>
                  <select
                    value={uploadCategory}
                    onChange={e => setUploadCategory(e.target.value as GlobalKnowledgeCategory)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                  >
                    <option value="manuals">Manuais de Serviço</option>
                    <option value="diagrams">Esquemas Elétricos</option>
                    <option value="exploded_views">Vistas Explodidas</option>
                    <option value="technical_bulletins">Boletins Técnicos</option>
                    <option value="error_codes">Códigos de Erro</option>
                    <option value="troubleshooting">Guia de Defeitos</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Palavras-Chave (separadas por vírgula)</label>
                <input
                  type="text"
                  value={uploadTags}
                  onChange={e => setUploadTags(e.target.value)}
                  placeholder="Ex: placa_principal, erro_3e, inverter, sensor"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Arquivo PDF Oficial</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.png,.jpg"
                  onChange={e => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 p-2 rounded-xl"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold rounded-xl text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUpload}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-indigo-600/30"
                >
                  {isSubmittingUpload ? 'Publicando...' : 'Publicar na Base Oficial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT METADATA */}
      {editDocModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1C1E] border border-zinc-800 rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Edit className="w-5 h-5 text-indigo-400" />
                Editar Metadados - {editDocModal.nome}
              </h3>
              <button onClick={() => setEditDocModal(null)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Título</label>
                <input
                  type="text"
                  value={editNome}
                  onChange={e => setEditNome(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Fabricante</label>
                  <input
                    type="text"
                    value={editFabricante}
                    onChange={e => setEditFabricante(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Modelo</label>
                  <input
                    type="text"
                    value={editModelo}
                    onChange={e => setEditModelo(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditDocModal(null)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REPLACE FILE */}
      {replaceFileModalDoc && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1C1E] border border-zinc-800 rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-amber-400" />
                Substituir Arquivo Físico - {replaceFileModalDoc.nome}
              </h3>
              <button onClick={() => setReplaceFileModalDoc(null)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReplaceFileSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Novo Arquivo PDF / Imagem *</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.png,.jpg"
                  onChange={e => setReplaceFile(e.target.files?.[0] || null)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-400 p-2 rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1">Motivo / Changelog da Versão *</label>
                <textarea
                  required
                  rows={3}
                  value={replaceChangelog}
                  onChange={e => setReplaceChangelog(e.target.value)}
                  placeholder="Ex: Correção de esquema elétrico da placa principal e atualização de tabela de resistências"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplaceFileModalDoc(null)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReplace}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl"
                >
                  {isSubmittingReplace ? 'Substituindo...' : 'Substituir & Criar Versão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BATCH UPLOAD */}
      {showBatchModal && (
        <BatchArchiveUploadModal
          isOpen={showBatchModal}
          onClose={() => setShowBatchModal(false)}
          currentUser={currentUser}
          onSuccess={() => loadData()}
          onShowNotification={onShowNotification}
        />
      )}

      {/* MODAL: DOCUMENT VIEWER */}
      {activeViewerDoc && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-2 md:p-6">
          <div className="relative w-full max-w-7xl h-[94vh] bg-[#121316] rounded-2xl border border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
            <button
              onClick={() => setActiveViewerDoc(null)}
              className="absolute top-4 right-4 z-50 p-2 text-zinc-400 hover:text-white rounded-xl bg-zinc-900 border border-zinc-700 shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <TechnicalDocumentViewer
              document={activeViewerDoc}
              currentUser={currentUser}
              onClose={() => setActiveViewerDoc(null)}
              onShowNotification={onShowNotification}
            />
          </div>
        </div>
      )}

      {/* MODAL: PIPELINE MONITOR */}
      {activePipelineModal && (
        <DocumentPipelineMonitorModal
          job={activePipelineModal.job}
          documentItem={activePipelineModal.doc}
          onClose={() => setActivePipelineModal(null)}
          onShowNotification={onShowNotification}
        />
      )}
    </div>
  );
}
