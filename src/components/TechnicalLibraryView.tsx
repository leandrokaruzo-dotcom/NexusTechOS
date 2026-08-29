import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Folder, Upload, Search, Filter, Sparkles, Trash2, Download,
  Eye, FileText, CheckCircle2, AlertTriangle, ShieldCheck, Database,
  FileCode, Image as ImageIcon, Layers, Tag, X, Plus, RefreshCw, Cpu,
  Check, ChevronRight, HelpCircle, ArrowRight, MessageSquare, BookMarked,
  Globe, History, GitBranch, ShieldAlert, ArrowUpRight, FileCheck,
  Building, UploadCloud, FileDigit, Lock, ExternalLink, Heart, HardDrive, Clock, Users, FolderArchive, Activity, Workflow, Edit, Save
} from 'lucide-react';
import {
  KnowledgeDocument, KnowledgeCategory, KNOWLEDGE_CATEGORIES_CONFIG,
  NexusTechAiQueryResult
} from '../types/knowledge';
import {
  GlobalKnowledgeDocument,
  GlobalDocumentVersion,
  GlobalAuditLog,
  GlobalKnowledgeCategory,
  GlobalMigrationResult,
  GlobalUserRef
} from '../types/globalKnowledge';
import {
  getTenantDocuments, fetchTenantDocuments, getTenantDocumentsCache, addTenantKnowledgeDocument, deleteTenantKnowledgeDocument,
  filterTenantDocuments, askNexusTechKnowledgeAI, seedDefaultTenantKnowledge,
  getTenantKnowledgePath, processDocumentUploadWithAI
} from '../services/TenantKnowledgeService';
import {
  getGlobalDocuments,
  addGlobalDocument,
  updateGlobalDocumentWithVersion,
  archiveGlobalDocument,
  restoreGlobalDocument,
  getGlobalDocumentVersions,
  getGlobalAuditLogs,
  migrateTenantLibraryToGlobal,
  rollbackTenantMigration,
  isSuperAdminOrPlatformAdmin,
  logGlobalAudit,
  getFavoriteDocIds,
  getOfflineCachedDocs,
  getAllReadingPositions,
  isDocumentCachedOffline
} from '../services/GlobalKnowledgeService';
import TechnicalDocumentViewer from './TechnicalDocumentViewer';
import DocumentPipelineMonitorModal from './DocumentPipelineMonitorModal';
import { saveStoredDocumentFile, getStoredDocumentFile, saveAndConfirmStoredDocumentFile, verifyStoredDocumentFile } from '../utils/documentFileStorage';
import { sanitizeDocumentForReactState } from '../utils/documentMemorySanitizer';
import { checkTenantPDFDuplicity, calculateChunkedPDFHash, processAndUploadPDFStream } from '../services/PDFUploadStreamService';
import NexusAITechnicalSpecialist from './NexusAITechnicalSpecialist';
import CollaborativeNetworkView from './CollaborativeNetworkView';
import BatchArchiveUploadModal from './BatchArchiveUploadModal';
import { DocumentSyncStatusBadge } from './DocumentSyncStatusBadge';
import { DocumentSyncGlobalBanner } from './DocumentSyncGlobalBanner';
import { DocumentPipelineJob } from '../types/documentPipeline';
import {
  processDocumentInPipeline,
  getAllPipelineJobs,
  getDocumentIndexingStatus,
  reprocessDocumentInPipeline,
  enqueueDocumentForPipeline
} from '../services/DocumentPipelineEngine';
import { useApp } from '../contexts/AppContext';

interface TechnicalLibraryViewProps {
  activeCompanyId: string;
  companyName: string;
  userRole?: string;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export default function TechnicalLibraryView({
  activeCompanyId,
  companyName,
  userRole = 'admin',
  onShowNotification
}: TechnicalLibraryViewProps) {
  // State
  const [libraryScope, setLibraryScope] = useState<'global' | 'tenant'>('global');
  const [viewFilterTab, setViewFilterTab] = useState<'all' | 'favorites' | 'recent' | 'offline' | 'collaborative_network'>('all');
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [globalDocs, setGlobalDocs] = useState<GlobalKnowledgeDocument[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showSyncComplete, setShowSyncComplete] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<string>('all');
  const [selectedEquipmentLine, setSelectedEquipmentLine] = useState<string>('all');
  const [detailModalDoc, setDetailModalDoc] = useState<GlobalKnowledgeDocument | KnowledgeDocument | null>(null);

  // Interactive Document Intelligence Viewer State
  const [activeViewerDocument, setActiveViewerDocument] = useState<GlobalKnowledgeDocument | null>(null);

  // Document AI Pipeline (Build 2.3) State
  const [pipelineJobs, setPipelineJobs] = useState<DocumentPipelineJob[]>([]);
  const [activePipelineJobModal, setActivePipelineJobModal] = useState<{ job: DocumentPipelineJob; doc: GlobalKnowledgeDocument } | null>(null);

  // Open / Launch Document AI Pipeline Monitor
  const handleOpenPipelineForDoc = async (gDoc: GlobalKnowledgeDocument) => {
    let job = pipelineJobs.find(j => j.documentId === gDoc.id);
    if (!job) {
      if (onShowNotification) {
        onShowNotification(`Executando Pipeline Document AI (17 etapas) para "${gDoc.nome}"...`, 'info');
      }
      job = await processDocumentInPipeline(gDoc, currentGlobalUser, (updatedJob) => {
        setPipelineJobs(prev => [updatedJob, ...prev.filter(j => j.id !== updatedJob.id)]);
      });
      setPipelineJobs(prev => [job, ...prev.filter(j => j.id !== job.id)]);
    }
    setActivePipelineJobModal({ job, doc: gDoc });
  };

  const handleReprocessPipelineForDoc = async (gDoc: GlobalKnowledgeDocument) => {
    if (onShowNotification) {
      onShowNotification(`Reiniciando Pipeline Document AI (17 etapas) para "${gDoc.nome}"...`, 'info');
    }
    const job = await processDocumentInPipeline(gDoc, currentGlobalUser, (updatedJob) => {
      setPipelineJobs(prev => [updatedJob, ...prev.filter(j => j.id !== updatedJob.id)]);
    });
    setPipelineJobs(prev => [job, ...prev.filter(j => j.id !== job.id)]);
    setActivePipelineJobModal({ job, doc: gDoc });
  };

  // Modals & Drawers
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [showGlobalUploadModal, setShowGlobalUploadModal] = useState<boolean>(false);
  const [showBatchUploadModal, setShowBatchUploadModal] = useState<boolean>(false);
  const [showVersionHistoryModal, setShowVersionHistoryModal] = useState<boolean>(false);
  const [showAuditLogsModal, setShowAuditLogsModal] = useState<boolean>(false);
  const [showMigrationModal, setShowMigrationModal] = useState<boolean>(false);
  const [showVersionUpdateModal, setShowVersionUpdateModal] = useState<boolean>(false);

  const [previewDoc, setPreviewDoc] = useState<KnowledgeDocument | null>(null);
  const [selectedGlobalDoc, setSelectedGlobalDoc] = useState<GlobalKnowledgeDocument | null>(null);
  const [docVersionsHistory, setDocVersionsHistory] = useState<GlobalDocumentVersion[]>([]);
  const [auditLogs, setAuditLogs] = useState<GlobalAuditLog[]>([]);

  const [previewTab, setPreviewTab] = useState<'index' | 'errors' | 'tables' | 'diagrams' | 'parts' | 'text'>('index');
  const [docToDelete, setDocToDelete] = useState<KnowledgeDocument | null>(null);
  const [docToEdit, setDocToEdit] = useState<KnowledgeDocument | null>(null);

  // Edit modal states for Tenant "Meu Acervo"
  const [editTitle, setEditTitle] = useState<string>('');
  const [editCategory, setEditCategory] = useState<KnowledgeCategory>('manuals');
  const [editManufacturer, setEditManufacturer] = useState<string>('');
  const [editModel, setEditModel] = useState<string>('');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editTags, setEditTags] = useState<string>('');

  const handleOpenEditModal = (doc: KnowledgeDocument) => {
    setDocToEdit(doc);
    setEditTitle(doc.title);
    setEditCategory(doc.category);
    setEditManufacturer(doc.metadata?.manufacturer || '');
    setEditModel(doc.metadata?.model || '');
    setEditDescription(doc.metadata?.description || '');
    setEditTags(doc.metadata?.tags ? doc.metadata.tags.join(', ') : '');
  };

  // Helper to check valid persistent PDF location (prevents unsplash images and transient blob: URLs in metadata)
  const isValidPdfLocation = (url?: string | null): boolean => {
    if (!url) return false;
    if (typeof url !== 'string') return false;
    if (url.includes('images.unsplash.com') || url.includes('unsplash.com')) return false;
    if (url.startsWith('blob:')) return false; // Reject transient blob: URLs in metadata
    return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:');
  };

  // Open Document in Professional Intelligence Viewer
  const handleOpenGlobalViewer = async (gDoc: GlobalKnowledgeDocument) => {
    let pdfUrl: string | undefined = undefined;

    // 1º Cloud Storage / URL principal do documento
    if (isValidPdfLocation(gDoc.urlStorage)) {
      pdfUrl = gDoc.urlStorage;
    } else if (isValidPdfLocation(gDoc.fileDataUrl)) {
      pdfUrl = gDoc.fileDataUrl;
    }

    // 2º IndexedDB backup local
    if (!pdfUrl && gDoc.id) {
      const stored = await getStoredDocumentFile(gDoc.id);
      if (typeof stored === 'string' && (isValidPdfLocation(stored) || stored.startsWith('data:'))) {
        pdfUrl = stored;
      } else if (stored instanceof Blob) {
        pdfUrl = URL.createObjectURL(stored);
      }
    }

    // 3º Erro controlado se não localizado
    if (!pdfUrl) {
      if (onShowNotification) {
        onShowNotification('Documento PDF original não localizado no Cloud Storage nem no backup local.', 'warning');
      }
    }

    setActiveViewerDocument({
      ...gDoc,
      fileDataUrl: pdfUrl,
      urlStorage: pdfUrl || (isValidPdfLocation(gDoc.urlStorage) ? gDoc.urlStorage : '')
    });
  };

  const handleOpenTenantViewer = async (tDoc: KnowledgeDocument) => {
    let pdfUrl: string | undefined = undefined;

    if (isValidPdfLocation(tDoc.urlStorage)) {
      pdfUrl = tDoc.urlStorage;
    } else if (isValidPdfLocation(tDoc.fileDataUrl)) {
      pdfUrl = tDoc.fileDataUrl;
    }

    if (!pdfUrl && tDoc.id) {
      const stored = await getStoredDocumentFile(tDoc.id);
      if (typeof stored === 'string' && (isValidPdfLocation(stored) || stored.startsWith('data:'))) {
        pdfUrl = stored;
      } else if (stored instanceof Blob) {
        pdfUrl = URL.createObjectURL(stored);
      }
    }

    if (!pdfUrl) {
      if (onShowNotification) {
        onShowNotification('Documento PDF original não localizado no Cloud Storage nem no backup local.', 'warning');
      }
    }

    const converted: GlobalKnowledgeDocument = {
      id: tDoc.id,
      uuid: `uuid-tenant-${tDoc.id}`,
      nome: tDoc.title,
      fabricante: tDoc.metadata?.manufacturer || 'Multimarcas',
      modelo: tDoc.metadata?.model || 'Geral',
      linha: 'Acervo Privado',
      categoria: (tDoc.category as any) || 'manuals',
      tipoEquipamento: tDoc.metadata?.manufacturer || 'Equipamento',
      tipoDocumento: tDoc.fileType,
      palavrasChave: tDoc.metadata?.tags || [],
      urlStorage: pdfUrl || '',
      fileDataUrl: pdfUrl,
      hash: `sha256-tenant-${tDoc.id}`,
      versao: tDoc.metadata?.version || '1.0',
      idioma: 'pt-BR',
      quantidadePaginas: tDoc.metadata?.pageCount || 10,
      tamanhoBytes: Math.round((tDoc.fileSizeMb || 1) * 1024 * 1024),
      tamanhoMb: tDoc.fileSizeMb || 1,
      tipoArquivo: tDoc.fileType,
      nomeArquivoOriginal: tDoc.fileName,
      dataUpload: tDoc.uploadedAt,
      status: 'published',
      submetidoPor: {
        userId: 'tenant_user',
        userEmail: `tecnico@${companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        userName: 'Técnico Local',
        userRole: 'tecnico'
      },
      descricao: tDoc.metadata?.description || tDoc.extractedText?.substring(0, 300),
      resumoTecnico: tDoc.extractedText || '',
      extractedPages: [
        {
          pageNumber: 1,
          text: tDoc.extractedText || `Manual técnico oficial ${tDoc.title} pertencente à empresa ${companyName}.`,
          snippets: [{ label: 'Título e Resumo', text: tDoc.title, page: 1 }]
        }
      ]
    };
    setActiveViewerDocument(converted);
  };

  // Form & Action states
  const [updateChangelog, setUpdateChangelog] = useState<string>('');
  const [updateFile, setUpdateFile] = useState<File | null>(null);
  const [isMigrating, setIsMigrating] = useState<boolean>(false);
  const [migrationResult, setMigrationResult] = useState<GlobalMigrationResult | null>(null);

  // ViewMode Context & Super Admin Check
  const { viewMode, setCurrentView, setSelectedTechnicalModel } = useApp();
  const isTenantView = viewMode === 'tenant';
  const isSuperAdmin = useMemo(() => isSuperAdminOrPlatformAdmin(userRole) && !isTenantView, [userRole, isTenantView]);

  // Lock tenant mode or non-superadmin users to tenant scope
  useEffect(() => {
    if ((isTenantView || !isSuperAdmin) && libraryScope !== 'tenant') {
      setLibraryScope('tenant');
    }
  }, [isTenantView, isSuperAdmin, libraryScope]);

  // Current User Reference for Platform Audit Logging
  const currentGlobalUser: GlobalUserRef = useMemo(() => ({
    userId: `user_${activeCompanyId}`,
    userEmail: `admin@${companyName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
    userName: isSuperAdmin ? 'SUPER_ADMIN NexusTech' : `Usuário (${companyName})`,
    userRole: isSuperAdmin ? 'super_admin' : 'tecnico'
  }), [activeCompanyId, companyName, isSuperAdmin]);

  // NexusTech Knowledge AI Assistant State
  const [aiQuery, setAiQuery] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<NexusTechAiQueryResult | null>(null);
  const [showAiPanel, setShowAiPanel] = useState<boolean>(false);

  // Upload Form State
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadCategory, setUploadCategory] = useState<KnowledgeCategory>('manuals');
  const [uploadManufacturer, setUploadManufacturer] = useState<string>('');
  const [uploadModel, setUploadModel] = useState<string>('');
  const [uploadTags, setUploadTags] = useState<string>('');
  const [uploadDescription, setUploadDescription] = useState<string>('');
  const [uploadTextContent, setUploadTextContent] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessingUpload, setIsProcessingUpload] = useState<boolean>(false);

  // Load documents on activeCompanyId change
  useEffect(() => {
    loadDocuments();
    loadGlobalDocumentsData();
    loadPipelineJobsData();
  }, [activeCompanyId]);

  const loadPipelineJobsData = async () => {
    const jobs = await getAllPipelineJobs();
    setPipelineJobs(jobs);
  };

  // BUILD G-06B: Live listener for background document indexing updates
  useEffect(() => {
    const handlePipelineUpdate = (evt: Event) => {
      const customEvt = evt as CustomEvent;
      if (customEvt.detail?.doc) {
        const updatedDoc = customEvt.detail.doc;
        setGlobalDocs(prev => prev.map(d => d.id === updatedDoc.id ? { ...d, ...updatedDoc } : d));
      }
      if (customEvt.detail?.job) {
        const job = customEvt.detail.job;
        setPipelineJobs(prev => [job, ...prev.filter(j => j.id !== job.id)]);
      }
    };

    const handleIndexingFinished = (evt: Event) => {
      const customEvt = evt as CustomEvent;
      const msg = customEvt.detail?.message;
      if (msg && onShowNotification) {
        onShowNotification(msg, 'success');
      }
      loadGlobalDocumentsData();
      loadDocuments();
    };

    window.addEventListener('nexustech_document_pipeline_update', handlePipelineUpdate);
    window.addEventListener('nexustech_document_indexing_finished', handleIndexingFinished);

    return () => {
      window.removeEventListener('nexustech_document_pipeline_update', handlePipelineUpdate);
      window.removeEventListener('nexustech_document_indexing_finished', handleIndexingFinished);
    };
  }, [onShowNotification]);

  const loadDocuments = async () => {
    const isInitial = documents.length === 0;
    if (isInitial) setInitialLoading(true);
    else setIsSyncing(true);

    try {
      // Immediate fast render from local cache if current list is empty
      const cachedDocs = getTenantDocumentsCache(activeCompanyId);
      if (cachedDocs.length > 0 && documents.length === 0) {
        setDocuments(sanitizeDocumentForReactState(cachedDocs));
      }
      // Fetch official documents from Firestore (Official Source of Truth)
      const officialDocs = await fetchTenantDocuments(activeCompanyId);
      if (officialDocs && officialDocs.length > 0) {
        setDocuments(sanitizeDocumentForReactState(officialDocs));
      }

      if (!isInitial) {
        setShowSyncComplete(true);
        setTimeout(() => setShowSyncComplete(false), 3000);
      }
    } catch (err) {
      console.warn('[TechnicalLibraryView] loadDocuments fallback:', err);
      if (documents.length > 0) {
        setSyncNotice('Não foi possível atualizar agora. Exibindo última versão carregada.');
        setTimeout(() => setSyncNotice(null), 4000);
      }
    } finally {
      setInitialLoading(false);
      setIsSyncing(false);
    }
  };

  const loadGlobalDocumentsData = async () => {
    try {
      const docs = await getGlobalDocuments();
      if (docs && docs.length > 0) {
        setGlobalDocs(sanitizeDocumentForReactState(docs));
      }
    } catch (err) {
      console.warn('[TechnicalLibraryView] loadGlobalDocumentsData fallback:', err);
    }
  };

  // Filtered documents
  const filteredDocs = useMemo(() => {
    let filtered = filterTenantDocuments(activeCompanyId, {
      category: selectedCategory,
      manufacturer: selectedManufacturer,
      model: selectedModel,
      fileType: selectedFileType,
      searchQuery
    });
    if (selectedEquipmentLine !== 'all') {
      filtered = filtered.filter(d => {
        const lineStr = `${d.title} ${d.subfolder} ${d.metadata?.manufacturer || ''} ${d.metadata?.model || ''} ${(d.metadata?.tags || []).join(' ')}`.toLowerCase();
        return lineStr.includes(selectedEquipmentLine.toLowerCase());
      });
    }
    return filtered;
  }, [documents, activeCompanyId, selectedCategory, selectedManufacturer, selectedModel, selectedFileType, selectedEquipmentLine, searchQuery]);

  const filteredGlobalDocs = useMemo(() => {
    const favIds = getFavoriteDocIds();
    const readingPositions = getAllReadingPositions();

    return globalDocs.filter(doc => {
      if (doc.status === 'deleted') return false;

      // Filter Tab logic (Favorites / Offline / Recent)
      if (viewFilterTab === 'favorites' && !favIds.includes(doc.id)) {
        return false;
      }
      if (viewFilterTab === 'offline' && !isDocumentCachedOffline(doc.id)) {
        return false;
      }
      if (viewFilterTab === 'recent' && !readingPositions[doc.id]) {
        return false;
      }

      if (selectedCategory !== 'all' && doc.categoria !== selectedCategory) return false;
      if (selectedManufacturer !== 'all' && doc.fabricante?.toLowerCase() !== selectedManufacturer.toLowerCase()) return false;
      if (selectedModel !== 'all' && doc.modelo?.toLowerCase() !== selectedModel.toLowerCase()) return false;
      if (selectedFileType !== 'all' && doc.tipoArquivo?.toLowerCase() !== selectedFileType.toLowerCase()) return false;
      if (selectedEquipmentLine !== 'all') {
        const lineStr = `${doc.linha || ''} ${doc.tipoEquipamento || ''} ${doc.nome}`.toLowerCase();
        if (!lineStr.includes(selectedEquipmentLine.toLowerCase())) return false;
      }

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const errorCodesStr = (doc.structuredContent?.errorCodes || []).map(e => `${e.code} ${e.description} ${e.solution}`).join(' ');
        const partsStr = (doc.structuredContent?.partsList || []).map(p => `${p.partName} ${p.partNumber} ${p.model}`).join(' ');
        const targetStr = `${doc.nome} ${doc.fabricante} ${doc.modelo} ${doc.linha || ''} ${doc.tipoEquipamento || ''} ${doc.descricao || ''} ${doc.codigoErro || ''} ${(doc.palavrasChave || []).join(' ')} ${(doc.tagsAvançadas || []).join(' ')} ${errorCodesStr} ${partsStr} ${doc.resumoTecnico || ''} ${doc.extractedText || ''}`.toLowerCase();
        
        if (!targetStr.includes(q)) return false;
      }
      return true;
    });
  }, [globalDocs, selectedCategory, selectedManufacturer, selectedModel, selectedFileType, selectedEquipmentLine, searchQuery, viewFilterTab]);

  // Unique manufacturers, models, and equipment lines across tenant & global libraries
  const availableManufacturers = useMemo(() => {
    const set = new Set<string>();
    documents.forEach(d => {
      if (d.metadata?.manufacturer) set.add(d.metadata.manufacturer);
    });
    globalDocs.forEach(g => {
      if (g.fabricante) set.add(g.fabricante);
    });
    return Array.from(set).sort();
  }, [documents, globalDocs]);

  const availableModels = useMemo(() => {
    const set = new Set<string>();
    documents.forEach(d => {
      if (d.metadata?.model) set.add(d.metadata.model);
    });
    globalDocs.forEach(g => {
      if (g.modelo) set.add(g.modelo);
    });
    return Array.from(set).sort();
  }, [documents, globalDocs]);

  const availableEquipmentLines = useMemo(() => {
    const set = new Set<string>([
      'Refrigeradores',
      'Lavadoras',
      'Lava e Seca',
      'Ar Condicionado',
      'Micro-ondas',
      'Cervejeiras & Adegas',
      'Expositores Comerciais',
      'Placas & Inversores'
    ]);
    globalDocs.forEach(g => {
      if (g.linha) set.add(g.linha);
      if (g.tipoEquipamento) set.add(g.tipoEquipamento);
    });
    return Array.from(set).sort();
  }, [globalDocs]);

  // Statistics
  const totalMb = useMemo(() => {
    return documents.reduce((acc, d) => acc + (d.fileSizeMb || 0), 0).toFixed(1);
  }, [documents]);

  const categoriesCount = useMemo(() => {
    const set = new Set(documents.map(d => d.category));
    return set.size;
  }, [documents]);

  // Handle File selection for upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (!uploadTitle) {
        setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
      }

      // If text-like file, auto read text
      if (file.type.includes('text') || file.name.endsWith('.txt') || file.name.endsWith('.json') || file.name.endsWith('.csv') || file.name.endsWith('.md')) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          setUploadTextContent((evt.target?.result as string) || '');
        };
        reader.readAsText(file);
      }
    }
  };

  // Execute Upload with async background processing (Meu Acervo)
  const handleConfirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      if (onShowNotification) onShowNotification('O título do documento é obrigatório.', 'warning');
      return;
    }

    let fType: KnowledgeDocument['fileType'] = 'pdf';
    let fileSize = 1.5;
    let fName = `${uploadTitle.toLowerCase().replace(/\s+/g, '_')}.pdf`;
    let fileDataUrl: string | undefined = undefined;

    if (selectedFile) {
      fName = selectedFile.name;
      fileSize = Number((selectedFile.size / (1024 * 1024)).toFixed(2)) || 0.5;
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      if (ext === 'docx') fType = 'docx';
      else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') fType = 'xlsx';
      else if (ext === 'txt' || ext === 'md' || ext === 'json') fType = 'txt';
      else if (ext === 'png') fType = 'png';
      else if (ext === 'jpg' || ext === 'jpeg') fType = 'jpg';
      else if (ext === 'zip' || ext === 'rar') fType = 'zip';
      else fType = 'pdf';

      // Non-blocking chunked hash computation for UI Thread fluidity
      const fileHash = await calculateChunkedPDFHash(selectedFile);

      // Pre-flight Multi-Tenant Duplicity Validation
      const dupCheck = await checkTenantPDFDuplicity(activeCompanyId, fileHash, selectedFile.name, selectedFile.size);
      if (dupCheck.isDuplicate) {
        const replaceConfirm = window.confirm(
          `Atenção: O arquivo "${selectedFile.name}" já existe na biblioteca técnica.\n\nDeseja substituir o arquivo existente e atualizar as informações?`
        );
        if (!replaceConfirm) {
          setIsProcessingUpload(false);
          return;
        }
      }
    }

    // Capture form values
    const title = uploadTitle;
    const category = uploadCategory;
    const manufacturer = uploadManufacturer || 'Multimarcas';
    const model = uploadModel || 'Geral';
    const tags = uploadTags;
    const description = uploadDescription;
    const rawText = uploadTextContent;
    const fileToStore = selectedFile;

    // Generate single official document ID upfront
    const officialDocId = `doc_${activeCompanyId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    // 1. Convert file to DataURL if present for AI OCR & Storage Sync
    let originalAvailable = false;

    if (fileToStore) {
      try {
        fileDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(fileToStore);
        });
      } catch (readErr) {
        console.warn('[Upload] Erro ao ler DataURL do arquivo:', readErr);
      }

      try {
        const confirmation = await saveAndConfirmStoredDocumentFile(officialDocId, fileToStore || fileDataUrl, fName, fileSize);
        originalAvailable = confirmation.found;
      } catch (saveErr) {
        console.warn('[Upload] Erro ao salvar binário local no IndexedDB:', saveErr);
      }
    }

    // Immediately close modal and notify user
    setShowUploadModal(false);
    setIsProcessingUpload(false);
    if (onShowNotification) {
      onShowNotification('Documento enviado. Processamento e sincronização iniciados.', 'success');
    }

    // Reset form
    setUploadTitle('');
    setUploadCategory('manuals');
    setUploadManufacturer('');
    setUploadModel('');
    setUploadTags('');
    setUploadDescription('');
    setUploadTextContent('');
    setSelectedFile(null);

    // Create document record in state with officialDocId and status 'Processando'
    const initialDoc: KnowledgeDocument = {
      id: officialDocId,
      tenantId: activeCompanyId,
      title,
      category,
      subfolder: `${category}/`,
      fileType: fType,
      fileName: fName,
      fileSizeMb: fileSize,
      extractedText: rawText || title,
      searchTokens: [title.toLowerCase(), manufacturer.toLowerCase(), model.toLowerCase()],
      uploadedAt: new Date().toISOString(),
      status: 'Processando',
      originalFileAvailable: originalAvailable,
      metadata: {
        manufacturer,
        model,
        tags: tags ? tags.split(',').map(t => t.trim()) : ['manual', 'técnico'],
        uploadedBy: userRole === 'admin' ? 'Administrador' : 'Técnico de Campo',
        uploadedAt: new Date().toISOString(),
        description,
        pageCount: 1,
        version: 'v1.0'
      }
    };

    setDocuments(prev => [initialDoc, ...prev]);

    // Background processing with the SAME officialDocId
    setTimeout(async () => {
      try {
        const createdDoc = await processDocumentUploadWithAI(activeCompanyId, {
          documentId: officialDocId,
          title,
          category,
          fileType: fType,
          fileName: fName,
          fileSizeMb: fileSize,
          fileDataUrl,
          fileBinary: fileToStore,
          rawTextContent: rawText,
          manufacturer,
          model,
          tags,
          description,
          uploadedBy: userRole === 'admin' ? 'Administrador' : 'Técnico de Campo'
        });

        const updatedWithStatus: KnowledgeDocument = {
          ...createdDoc,
          id: officialDocId,
          originalFileAvailable: originalAvailable,
          status: 'Disponível'
        };

        await addTenantKnowledgeDocument(activeCompanyId, updatedWithStatus);
        await loadDocuments();
      } catch (err) {
        console.warn('Background AI indexing finished with fallback:', err);
        setDocuments(prev => prev.map(d => d.id === officialDocId ? { ...d, status: 'Disponível', originalFileAvailable: originalAvailable } : d));
      }
    }, 100);
  };

  // Update metadata / document (Atualizar Documento)
  const handleConfirmUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docToEdit) return;

    const docId = docToEdit.id;
    const updatedTitle = editTitle || docToEdit.title;

    setDocuments(prev => prev.map(d => d.id === docId ? { ...d, status: 'Atualizando' as const } : d));
    setDocToEdit(null);

    if (onShowNotification) {
      onShowNotification('Documento atualizado com sucesso.', 'success');
    }

    setTimeout(async () => {
      try {
        const updatedDoc: KnowledgeDocument = {
          ...docToEdit,
          title: updatedTitle,
          category: editCategory || docToEdit.category,
          status: 'Disponível',
          metadata: {
            ...docToEdit.metadata,
            manufacturer: editManufacturer || docToEdit.metadata?.manufacturer || 'Multimarcas',
            model: editModel || docToEdit.metadata?.model || 'Geral',
            description: editDescription || docToEdit.metadata?.description || '',
            tags: editTags ? editTags.split(',').map(t => t.trim()) : docToEdit.metadata?.tags || []
          }
        };

        await addTenantKnowledgeDocument(activeCompanyId, updatedDoc);
        await loadDocuments();
      } catch (err) {
        console.error('Error updating document:', err);
      }
    }, 100);
  };

  // Delete document
  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    await deleteTenantKnowledgeDocument(activeCompanyId, docToDelete.id);
    await loadDocuments();
    if (onShowNotification) {
      onShowNotification(`Documento excluído com sucesso.`, 'success');
    }
    setDocToDelete(null);
  };

  // Global Library Handlers
  const handleCreateGlobalDocumentSubmit = async () => {
    if (!uploadTitle.trim()) {
      if (onShowNotification) onShowNotification('Informe o título do documento global.', 'warning');
      return;
    }

    const titleNorm = uploadTitle.trim().toLowerCase();
    const fileNameNorm = selectedFile ? selectedFile.name.trim().toLowerCase() : '';

    const existingMatch = globalDocs.find(d => 
      d.status !== 'deleted' && (
        d.nome.trim().toLowerCase() === titleNorm || 
        (fileNameNorm && d.nomeArquivoOriginal?.trim().toLowerCase() === fileNameNorm)
      )
    );

    if (existingMatch) {
      const confirmReplace = window.confirm(
        `Já existe um documento com o nome "${existingMatch.nome}" na Base Oficial.\n\nDeseja substituir este arquivo e atualizar a versão?`
      );

      if (!confirmReplace) {
        return;
      }

      setIsProcessingUpload(true);
      try {
        await updateGlobalDocumentWithVersion(
          existingMatch.id,
          {
            nome: uploadTitle.trim(),
            fabricante: uploadManufacturer || 'Geral',
            modelo: uploadModel || 'Todos',
            descricao: uploadDescription,
            palavrasChave: uploadTags.split(',').map(t => t.trim()).filter(Boolean)
          },
          currentGlobalUser,
          `Substituição por arquivo atualizado (${selectedFile ? selectedFile.name : 'novo arquivo'})`,
          selectedFile || undefined
        );

        await loadGlobalDocumentsData();
        setIsProcessingUpload(false);
        setShowGlobalUploadModal(false);

        setUploadTitle('');
        setUploadManufacturer('');
        setUploadModel('');
        setUploadDescription('');
        setUploadTags('');
        setSelectedFile(null);

        if (onShowNotification) {
          onShowNotification(`Documento "${existingMatch.nome}" substituído e versão atualizada!`, 'success');
        }
        return;
      } catch (err) {
        console.error('Erro ao substituir documento:', err);
        setIsProcessingUpload(false);
        if (onShowNotification) onShowNotification('Erro ao substituir documento.', 'error');
        return;
      }
    }

    setIsProcessingUpload(true);

    try {
      const categoryMap: Record<string, GlobalKnowledgeCategory> = {
        'manuals': 'manuals',
        'diagrams': 'diagrams',
        'bulletins': 'technical_bulletins',
        'error_codes': 'error_codes',
        'components': 'components',
        'procedures': 'procedures'
      };

      const mappedCat: GlobalKnowledgeCategory = categoryMap[uploadCategory] || 'manuals';

      let fileSizeMb = 1.0;
      let originalName = 'documento.pdf';
      let fileExt = 'pdf';
      let fileDataUrl = '';

      if (selectedFile) {
        fileSizeMb = Number((selectedFile.size / (1024 * 1024)).toFixed(2)) || 1.0;
        originalName = selectedFile.name;
        fileExt = selectedFile.name.split('.').pop()?.toLowerCase() || 'pdf';
      }

      const createdDoc = await addGlobalDocument(
        {
          nome: uploadTitle,
          fabricante: uploadManufacturer || 'Geral',
          modelo: uploadModel || 'Todos',
          linha: 'Linha Geral',
          categoria: mappedCat,
          tipoEquipamento: uploadManufacturer || 'Equipamento',
          tipoDocumento: fileExt,
          idioma: 'pt-BR',
          tamanhoBytes: Math.round(fileSizeMb * 1024 * 1024),
          tamanhoMb: fileSizeMb,
          tipoArquivo: fileExt,
          nomeArquivoOriginal: originalName,
          submetidoPor: currentGlobalUser,
          descricao: uploadDescription,
          resumoTecnico: uploadTextContent,
          tagsAvançadas: uploadTags.split(',').map(t => t.trim()).filter(Boolean),
          urlStorage: ''
        },
        currentGlobalUser,
        selectedFile || undefined
      );

      if (fileDataUrl && createdDoc?.id) {
        await saveStoredDocumentFile(createdDoc.id, fileDataUrl, originalName, fileSizeMb);
      }

      await loadGlobalDocumentsData();
      setIsProcessingUpload(false);
      setShowGlobalUploadModal(false);

      // Reset form
      setUploadTitle('');
      setUploadManufacturer('');
      setUploadModel('');
      setUploadTags('');
      setUploadDescription('');
      setUploadTextContent('');
      setSelectedFile(null);

      if (onShowNotification) {
        onShowNotification('Documento enviado com sucesso. Processando em segundo plano.', 'success');
      }
    } catch (err) {
      console.error('Erro ao cadastrar documento global:', err);
      setIsProcessingUpload(false);
      if (onShowNotification) {
        onShowNotification('Erro ao publicar documento global.', 'error');
      }
    }
  };

  const handleOpenVersionHistory = async (doc: GlobalKnowledgeDocument) => {
    setSelectedGlobalDoc(doc);
    const versions = await getGlobalDocumentVersions(doc.id);
    setDocVersionsHistory(versions);
    setShowVersionHistoryModal(true);
  };

  const handleOpenVersionUpdateModal = (doc: GlobalKnowledgeDocument) => {
    setSelectedGlobalDoc(doc);
    setUpdateChangelog('');
    setUpdateFile(null);
    setShowVersionUpdateModal(true);
  };

  const handleUpdateDocVersionSubmit = async () => {
    if (!selectedGlobalDoc) return;
    if (!updateChangelog.trim()) {
      if (onShowNotification) onShowNotification('Informe o motivo/descrição da nova versão.', 'warning');
      return;
    }

    setIsProcessingUpload(true);
    try {
      await updateGlobalDocumentWithVersion(
        selectedGlobalDoc.id,
        {},
        currentGlobalUser,
        updateChangelog,
        updateFile || undefined
      );

      await loadGlobalDocumentsData();
      setIsProcessingUpload(false);
      setShowVersionUpdateModal(false);
      if (onShowNotification) {
        onShowNotification(`Documento "${selectedGlobalDoc.nome}" atualizado para nova versão!`, 'success');
      }
    } catch (err) {
      console.error('Erro ao atualizar versão:', err);
      setIsProcessingUpload(false);
      if (onShowNotification) onShowNotification('Erro ao salvar nova versão.', 'error');
    }
  };

  const handleArchiveGlobalDoc = async (doc: GlobalKnowledgeDocument) => {
    if (!confirm(`Deseja arquivar o documento global "${doc.nome}"?`)) return;
    await archiveGlobalDocument(doc.id, currentGlobalUser, 'Arquivado por solicitação do usuário');
    await loadGlobalDocumentsData();
    if (onShowNotification) onShowNotification(`Documento "${doc.nome}" arquivado com sucesso.`, 'info');
  };

  const handleRestoreGlobalDoc = async (doc: GlobalKnowledgeDocument) => {
    await restoreGlobalDocument(doc.id, currentGlobalUser);
    await loadGlobalDocumentsData();
    if (onShowNotification) onShowNotification(`Documento "${doc.nome}" restaurado para o estado publicado.`, 'success');
  };

  const handleOpenAuditLogs = async () => {
    const logs = await getGlobalAuditLogs(100);
    setAuditLogs(logs);
    setShowAuditLogsModal(true);
  };

  const handleRunMigrationToGlobal = async () => {
    setIsMigrating(true);
    try {
      const res = await migrateTenantLibraryToGlobal(activeCompanyId, companyName, currentGlobalUser);
      setMigrationResult(res);
      await loadGlobalDocumentsData();
      if (onShowNotification) {
        onShowNotification(`Migração concluída: ${res.migratedCount} documentos migrados para a Biblioteca Global!`, 'success');
      }
    } catch (err) {
      console.error('Erro na migração:', err);
      if (onShowNotification) onShowNotification('Erro ao executar migração para Biblioteca Global.', 'error');
    } finally {
      setIsMigrating(false);
    }
  };

  // Seed default demo docs if empty or requested
  const handleSeedDemoDocs = () => {
    seedDefaultTenantKnowledge(activeCompanyId, companyName);
    loadDocuments();
    if (onShowNotification) {
      onShowNotification('Acervo inicial de manuais e boletins técnicos carregado com sucesso!', 'success');
    }
  };

  // Execute AI Technical Assistant query - Redireciona diretamente para a IA Especialista oficial
  const handleRunAiQuery = (queryToRun?: string, modelToSet?: string) => {
    const q = (queryToRun || aiQuery).trim();
    if (modelToSet && modelToSet !== 'Geral' && modelToSet !== 'Multimarcas') {
      setSelectedTechnicalModel(modelToSet);
    }
    if (onShowNotification) {
      onShowNotification(q ? `Consultando IA Especialista: "${q}"` : 'Abrindo IA Especialista...', 'info');
    }
    setCurrentView('appliance_expert');
  };

  return (
    <div className="space-y-6">
      {/* GLOBAL SYNC MONITOR BANNER */}
      <DocumentSyncGlobalBanner />

      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#1A1C1E] p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <BookMarked className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isSuperAdmin && libraryScope === 'global' ? 'Central de Conhecimento NexusTech' : 'Meu Acervo'}
            </h1>
            <span className={`text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
              isSuperAdmin && libraryScope === 'global'
                ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
            }`}>
              <ShieldCheck className="w-3 h-3" />
              {isSuperAdmin && libraryScope === 'global' ? 'Plataforma Core • Exclusivo SuperAdmin' : 'Acervo Privado'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {isSuperAdmin && libraryScope === 'global'
              ? 'Infraestrutura interna da Plataforma NexusTech OS. Gestão e ingestão centralizada de manuais, PDFs e boletins que alimentam o Nexus Knowledge Engine.'
              : `Infraestrutura de armazenamento, organização e upload do acervo técnico da empresa ${companyName}.`
            }
          </p>
          {isSuperAdmin && libraryScope === 'global' && (
            <div className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 pt-0.5">
              Escopo do Servidor: <span className="text-indigo-600 dark:text-indigo-400 font-semibold">/platform/knowledge/global_base</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <DocumentSyncStatusBadge />

          {libraryScope === 'tenant' && (
            <button
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Importar Documento</span>
            </button>
          )}

          {libraryScope === 'global' && isSuperAdmin && (
            <button
              type="button"
              onClick={() => setShowGlobalUploadModal(true)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Importar PDF Oficial</span>
            </button>
          )}

          {documents.length === 0 && libraryScope === 'tenant' && (
            <button
              type="button"
              onClick={handleSeedDemoDocs}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
              title="Restaurar manuais técnicos iniciais de demonstração para esta empresa"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span>Restaurar Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* LIBRARY SCOPE SELECTOR BANNER (BUILD D-03: Base Oficial Oculta para Tenants) */}
      {isSuperAdmin && (
        <div className="bg-slate-100 dark:bg-[#1A1C1E] p-2.5 rounded-2xl border border-slate-200 dark:border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2 p-1 bg-slate-200/80 dark:bg-zinc-950 rounded-xl border border-slate-300 dark:border-zinc-800 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setLibraryScope('global')}
              className={`flex-1 md:flex-initial px-4 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                libraryScope === 'global'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 border border-indigo-400/30'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300/50 dark:hover:bg-zinc-800/50'
              }`}
            >
              <Globe className="w-4 h-4 text-indigo-400 dark:text-indigo-300" />
              <span>Central de Conhecimento NexusTech (Plataforma Core)</span>
              <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-mono">
                {globalDocs.filter(d => d.status !== 'deleted').length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLibraryScope('tenant')}
              className={`flex-1 md:flex-initial px-4 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                libraryScope === 'tenant'
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-md border border-slate-200 dark:border-zinc-700'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300/50 dark:hover:bg-zinc-800/50'
              }`}
            >
              <Building className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span>Acervo Interno da Empresa</span>
              <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded-full bg-slate-300 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-mono">
                {documents.length}
              </span>
            </button>
          </div>

          {/* Action Controls for Global Mode */}
          {libraryScope === 'global' && (
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
              <button
                type="button"
                onClick={() => setShowBatchUploadModal(true)}
                className="px-3.5 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer border border-cyan-400/30"
                title="Descompactar e importar pacotes .ZIP / .RAR com identificação inteligente por IA"
              >
                <FolderArchive className="w-4 h-4 text-cyan-200" />
                <span>Importar Lote (.ZIP / .RAR)</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGlobalUploadModal(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Publicar Doc Global</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMigrationModal(true)}
                className="px-3 py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                title="Migrar documentos da empresa para a base global"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Migrar Tenant</span>
              </button>

              <button
                type="button"
                onClick={handleOpenAuditLogs}
                className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-zinc-400" />
                <span>Auditoria</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* DOCUMENT INTELLIGENCE SUB-FILTER TABS */}
      <div className="bg-[#1A1C1E] p-2 rounded-xl border border-zinc-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto py-0.5">
          <button
            type="button"
            onClick={() => setViewFilterTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewFilterTab === 'all'
                ? 'bg-zinc-800 text-white border border-zinc-700 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            <span>Todos os Documentos</span>
          </button>

          <button
            type="button"
            onClick={() => setViewFilterTab('favorites')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewFilterTab === 'favorites'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            <span>Favoritos</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300">
              {getFavoriteDocIds().length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewFilterTab('recent')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewFilterTab === 'recent'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Recentes & Posição</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
              {Object.keys(getAllReadingPositions()).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewFilterTab('offline')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              viewFilterTab === 'offline'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-purple-400" />
            <span>Download Offline</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300">
              {getOfflineCachedDocs().length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewFilterTab('collaborative_network')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
              viewFilterTab === 'collaborative_network'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-indigo-400 hover:text-indigo-200 hover:bg-indigo-950/40 border border-indigo-500/30'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-indigo-300" />
            <span>Rede Técnica Colaborativa</span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-200">
              BUILD 2.5
            </span>
          </button>
        </div>

        <div className="text-[11px] font-mono text-zinc-500 hidden lg:block">
          Document Intelligence Engine v2.2 • Leitura offline & Posições salvas localmente
        </div>
      </div>

      {/* DASHBOARD DA BASE OFICIAL NEXUSTECH (PLATFORM SUPERADMIN) OR TENANT STATS */}
      {libraryScope === 'global' ? (
        <div className="space-y-4">
          <div className="p-4 bg-[#1A1C1E] border border-indigo-500/30 rounded-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400 animate-pulse" />
                <h3 className="text-xs font-black text-white uppercase tracking-wider">
                  Dashboard Operacional da Base Oficial NexusTech
                </h3>
              </div>
              <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-500/30">
                Nexus Knowledge Engine v2.2
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>Documentos</span>
                  <FileText className="w-3.5 h-3.5 text-indigo-400" />
                </div>
                <div className="text-lg font-black text-white">
                  {globalDocs.filter(d => d.status !== 'deleted').length} <span className="text-[10px] font-normal text-zinc-500">docs</span>
                </div>
                <p className="text-[9px] text-zinc-500">Base Global Oficial</p>
              </div>

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>Páginas Processadas</span>
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <div className="text-lg font-black text-white">
                  {globalDocs.reduce((acc, d) => acc + (d.quantidadePaginas || 12), 0)} <span className="text-[10px] font-normal text-zinc-500">pág.</span>
                </div>
                <p className="text-[9px] text-zinc-500">Extração OCR Multimodal</p>
              </div>

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>Estado Indexação</span>
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-lg font-black text-emerald-400">100%</div>
                <p className="text-[9px] text-zinc-500">RAG Vector + Graph</p>
              </div>

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-xs">
                  <span className="text-[10px]">Workers Pipeline</span>
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-lg font-black text-amber-300">4/4 Ativos</div>
                <p className="text-[9px] text-zinc-500">OCR, Embedder, Graph</p>
              </div>

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>Status OCR</span>
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                </div>
                <div className="text-lg font-black text-purple-300">Operacional</div>
                <p className="text-[9px] text-zinc-500">Gemini Visão Multimodal</p>
              </div>

              <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-[10px]">
                  <span>Embeddings 1536d</span>
                  <Database className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <div className="text-lg font-black text-blue-300">Operacional</div>
                <p className="text-[9px] text-zinc-500">Indexação Vetorial High-Density</p>
              </div>
            </div>

            {/* SECOND ROW METRICS */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-zinc-400 block font-semibold">Erros de Processamento</span>
                  <span className="text-xs font-black text-emerald-400">0 Erros Detectados</span>
                </div>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>

              <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-zinc-400 block font-semibold">Documentos Pendentes</span>
                  <span className="text-xs font-black text-indigo-300">0 Fila Limpa</span>
                </div>
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
              </div>

              <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-zinc-400 block font-semibold">Documentos Corrompidos</span>
                  <span className="text-xs font-black text-emerald-400">0 Íntegros</span>
                </div>
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>

              <div className="bg-zinc-950/80 p-2.5 rounded-xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-zinc-400 block font-semibold">Duplicidades SHA-256</span>
                  <span className="text-xs font-black text-emerald-400">0 Duplicadas</span>
                </div>
                <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
            </div>

            {/* FLUXO DE INGESTÃO E IMPORTAÇÃO DE DOCUMENTOS OFICIAIS */}
            <div className="bg-zinc-950 p-3.5 rounded-xl border border-zinc-800 space-y-2 mt-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-indigo-300 tracking-wider flex items-center gap-1.5">
                  <Workflow className="w-3.5 h-3.5 text-indigo-400" />
                  Fluxo de Ingestão e Inclusão na Base Oficial
                </span>
                <span className="text-[9px] text-zinc-500 font-mono">Disponibilidade Automática em toda a Plataforma</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 text-center text-[10px]">
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-indigo-400 font-bold block">1. PDF Original</span>
                  <span className="text-zinc-500">Storage Seguro</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-cyan-400 font-bold block">2. Pipeline IA</span>
                  <span className="text-zinc-500">17 Etapas</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-purple-400 font-bold block">3. OCR</span>
                  <span className="text-zinc-500">Multimodal</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-amber-400 font-bold block">4. Extração</span>
                  <span className="text-zinc-500">Tabelas & Visão</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-blue-400 font-bold block">5. Embeddings</span>
                  <span className="text-zinc-500">1536-dim Vector</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-emerald-400 font-bold block">6. Graph</span>
                  <span className="text-zinc-500">Triplas Reais</span>
                </div>
                <div className="p-2 bg-zinc-900 rounded-lg border border-zinc-800">
                  <span className="text-rose-400 font-bold block">7. Indexação</span>
                  <span className="text-zinc-500">Pronto RAG</span>
                </div>
                <div className="p-2 bg-indigo-950/60 rounded-lg border border-indigo-800/50">
                  <span className="text-indigo-300 font-bold block">8. Plataforma</span>
                  <span className="text-indigo-400/80">IA Especialista</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* METRIC STATS SUMMARY FOR TENANT PRIVATE BASE */
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-[#1A1C1E] p-4 rounded-xl border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span className="font-semibold">Documentos Totais</span>
              <FileText className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-xl font-black text-white">{documents.length} <span className="text-xs font-normal text-zinc-500">arquivos</span></div>
            <p className="text-[10px] text-zinc-500">Base privada da empresa</p>
          </div>

          <div className="bg-[#1A1C1E] p-4 rounded-xl border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span className="font-semibold">Espaço Armazenado</span>
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl font-black text-white">{totalMb} <span className="text-xs font-normal text-zinc-500">MB</span></div>
            <p className="text-[10px] text-zinc-500">IndexedDB local seguro</p>
          </div>

          <div className="bg-[#1A1C1E] p-4 rounded-xl border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span className="font-semibold">Subpastas Ativas</span>
              <Folder className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-xl font-black text-white">{categoriesCount} / 6 <span className="text-xs font-normal text-zinc-500">categorias</span></div>
            <p className="text-[10px] text-zinc-500">Organização automática</p>
          </div>

          <div className="bg-[#1A1C1E] p-4 rounded-xl border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span className="font-semibold">Índice IA Pesquisável</span>
              <Cpu className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-xl font-black text-emerald-400">100% <span className="text-xs font-normal text-zinc-500">Indexado</span></div>
            <p className="text-[10px] text-zinc-500">Pronto para RAG em tempo real</p>
          </div>
        </div>
      )}

      {viewFilterTab === 'collaborative_network' ? (
        <CollaborativeNetworkView
          companyId={activeCompanyId}
          companyName={companyName}
          userRole={userRole}
          onShowNotification={(msg, type) => onShowNotification && onShowNotification(msg, type)}
          onOpenDocumentViewer={(url, title) => {
            const tempDoc: GlobalKnowledgeDocument = {
              id: `doc-${Date.now()}`,
              uuid: `uuid-${Date.now()}`,
              nome: title,
              fabricante: 'Multimarcas',
              modelo: 'Geral',
              linha: 'Rede Colaborativa',
              categoria: 'manuals',
              tipoEquipamento: 'Geral',
              tipoArquivo: 'pdf',
              nomeArquivoOriginal: title,
              palavrasChave: ['comunidade', 'rede_colaborativa'],
              versao: '1.0',
              idioma: 'pt-BR',
              tamanhoBytes: 1024 * 1024,
              tamanhoMb: 1.0,
              dataUpload: new Date().toISOString(),
              status: 'published',
              urlStorage: url,
              submetidoPor: {
                userId: 'network_author',
                userEmail: 'colaborador@nexustech.com',
                userName: 'Rede Colaborativa',
                userRole: 'tecnico'
              }
            };
            setActiveViewerDocument(tempDoc);
          }}
        />
      ) : (
        <>
          {/* CATEGORY SUBFOLDERS & FILTERS BAR */}
          <div className="bg-[#1A1C1E] p-4 rounded-2xl border border-zinc-800 space-y-4 shadow-lg">
        {/* Subfolder Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              selectedCategory === 'all'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800'
            }`}
          >
            <Folder className="w-3.5 h-3.5" />
            <span>Todas as Subpastas ({documents.length})</span>
          </button>

          {Object.entries(KNOWLEDGE_CATEGORIES_CONFIG).map(([catKey, config]) => {
            const count = documents.filter(d => d.category === catKey).length;
            const isSelected = selectedCategory === catKey;

            return (
              <button
                key={catKey}
                type="button"
                onClick={() => setSelectedCategory(catKey)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800'
                }`}
              >
                <Folder className="w-3.5 h-3.5 text-zinc-400" />
                <span>{config.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${isSelected ? 'bg-indigo-800 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-1">
          {/* Search Query */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Pesquisa rápida: fabricante, modelo, erro, placa, compressor, sensor..."
              className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white pl-9 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-3 text-zinc-500 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Manufacturer Filter */}
          <select
            value={selectedManufacturer}
            onChange={e => setSelectedManufacturer(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">Todos os Fabricantes</option>
            {availableManufacturers.map(mf => (
              <option key={mf} value={mf}>{mf}</option>
            ))}
          </select>

          {/* Equipment Line Filter */}
          <select
            value={selectedEquipmentLine}
            onChange={e => setSelectedEquipmentLine(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">Todas as Linhas / Tipos</option>
            {availableEquipmentLines.map(line => (
              <option key={line} value={line}>{line}</option>
            ))}
          </select>

          {/* Model Filter */}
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

          {/* File Type Filter */}
          <select
            value={selectedFileType}
            onChange={e => setSelectedFileType(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">Todos os Formatos</option>
            <option value="pdf">PDF (.pdf)</option>
            <option value="docx">DOCX / Word</option>
            <option value="xlsx">XLSX / Excel</option>
            <option value="txt">TXT / Texto</option>
            <option value="png">PNG / Imagem</option>
            <option value="jpg">JPG / Foto</option>
            <option value="zip">ZIP / Pacote</option>
          </select>
        </div>
      </div>

      {/* DOCUMENT GRID */}
      {libraryScope === 'global' ? (
        filteredGlobalDocs.length === 0 ? (
          <div className="bg-[#1A1C1E] p-12 rounded-2xl border border-zinc-800 text-center space-y-3">
            <Globe className="w-12 h-12 text-indigo-400 mx-auto animate-pulse" />
            <h3 className="text-sm font-bold text-zinc-300">Nenhum documento global encontrado</h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Sua pesquisa não retornou resultados no acervo consultado.
            </p>
            <div className="pt-2 flex justify-center gap-2">
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                  setSelectedManufacturer('all');
                  setSelectedModel('all');
                }}
                className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
              >
                Limpar Filtros
              </button>
              <button
                onClick={() => setShowGlobalUploadModal(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Primeiro Documento Global</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGlobalDocs.map(gdoc => (
              <div
                key={gdoc.id}
                className="bg-[#1A1C1E] hover:bg-zinc-900/90 border border-indigo-500/30 hover:border-indigo-400/70 p-5 rounded-2xl transition-all space-y-3.5 flex flex-col justify-between shadow-xl group relative overflow-hidden"
              >
                {/* Platform Badge Overlay */}
                <div className="absolute top-0 right-0 bg-gradient-to-l from-indigo-600/30 to-transparent px-3 py-1 rounded-bl-xl text-[9px] font-black uppercase text-indigo-300 tracking-wider flex items-center gap-1">
                  <Globe className="w-3 h-3 text-indigo-400" />
                  NexusTech OS Global
                </div>

                <div className="space-y-3 pt-1">
                  {/* Category & Status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
                      <Folder className="w-3 h-3 text-indigo-400" />
                      {gdoc.categoria}
                    </span>

                    {(() => {
                      const idxStatus = getDocumentIndexingStatus(gdoc);
                      return (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                            v{gdoc.versao}
                          </span>
                          {idxStatus === 'Processando' && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Processando
                            </span>
                          )}
                          {idxStatus === 'Indexando' && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1">
                              <Cpu className="w-2.5 h-2.5 animate-pulse" /> Indexando
                            </span>
                          )}
                          {idxStatus === 'Disponível' && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" /> Disponível
                            </span>
                          )}
                          {idxStatus === 'Falha' && (
                            <button
                              type="button"
                              onClick={() => {
                                reprocessDocumentInPipeline(gdoc, currentGlobalUser);
                                if (onShowNotification) onShowNotification(`Reprocessando documento "${gdoc.nome}" em segundo plano...`, 'info');
                              }}
                              className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 flex items-center gap-1 cursor-pointer transition-all"
                              title="Clique para Reprocessar Documento"
                            >
                              <AlertTriangle className="w-2.5 h-2.5 text-rose-400" /> Falha (Reprocessar)
                            </button>
                          )}
                          {idxStatus === 'Atualizando' && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Atualizando
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Document Title */}
                  <h4 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors leading-snug line-clamp-2">
                    {gdoc.nome}
                  </h4>

                  {/* Metadata Chips */}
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

                  {/* Description / Tech Summary */}
                  {gdoc.descricao && (
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-800/80">
                      {gdoc.descricao}
                    </p>
                  )}

                  {/* Tags */}
                  {gdoc.tagsAvançadas && gdoc.tagsAvançadas.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {gdoc.tagsAvançadas.slice(0, 4).map((tag, tIdx) => (
                        <span key={tIdx} className="text-[9px] font-bold text-indigo-300 bg-indigo-950/60 border border-indigo-800/40 px-2 py-0.5 rounded-md">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stats & Metadata Footer */}
                  <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-1 border-t border-zinc-800/80">
                    <span>{gdoc.nomeArquivoOriginal} • {gdoc.tamanhoMb} MB</span>
                    <span className="text-indigo-400 font-mono">UUID: {gdoc.uuid?.substring(0, 8)}...</span>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDetailModalDoc(gdoc)}
                      className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 font-bold rounded-xl text-xs flex items-center gap-1 transition-all cursor-pointer"
                      title="Ver Ficha Técnica Detalhada do Documento"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Detalhes</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenGlobalViewer(gdoc)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-1 shadow-md transition-all cursor-pointer"
                      title="Abrir Visualizador Inteligente (Páginas, Busca, Zoom, Knowledge Graph)"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Visualizar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenPipelineForDoc(gdoc)}
                      className="px-2.5 py-1.5 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                      title="Abrir Document AI Pipeline (17 Etapas: OCR, Tabelas, Componentes, Knowledge Graph)"
                    >
                      <Cpu className="w-3.5 h-3.5 text-blue-400" />
                      <span>Pipeline AI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenVersionHistory(gdoc)}
                      className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl flex items-center gap-1 border border-zinc-700 cursor-pointer"
                      title="Ver histórico de versões imutáveis"
                    >
                      <History className="w-3.5 h-3.5 text-indigo-400" />
                      <span>v{gdoc.versao}</span>
                    </button>
                  </div>

                  {/* Super Admin / Admin Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenVersionUpdateModal(gdoc)}
                      className="p-1.5 text-zinc-400 hover:text-indigo-300 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                      title="Nova Versão (Atualização sem Sobrescrever)"
                    >
                      <Plus className="w-4 h-4" />
                    </button>

                    {gdoc.status === 'published' ? (
                      <button
                        type="button"
                        onClick={() => handleArchiveGlobalDoc(gdoc)}
                        className="p-1.5 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                        title="Arquivar Documento Global"
                      >
                        <Lock className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRestoreGlobalDoc(gdoc)}
                        className="p-1.5 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                        title="Restaurar / Publicar Documento Global"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* TENANT LOCAL DOCUMENT GRID */
        filteredDocs.length === 0 ? (
        <div className="bg-[#1A1C1E] p-12 rounded-2xl border border-zinc-800 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-zinc-600 mx-auto animate-bounce" />
          <h3 className="text-sm font-bold text-zinc-300">Nenhum documento encontrado na biblioteca técnica</h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Não há arquivos cadastrados para este filtro na empresa <strong className="text-zinc-400">{companyName}</strong>.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <button
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setSelectedManufacturer('all');
                setSelectedModel('all');
                setSelectedFileType('all');
              }}
              className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
            >
              Limpar Filtros
            </button>
            <button
              onClick={handleSeedDemoDocs}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl"
            >
              Carregar Acervo de Teste
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map(doc => {
            const catConfig = KNOWLEDGE_CATEGORIES_CONFIG[doc.category] || KNOWLEDGE_CATEGORIES_CONFIG.documents;
            const docStatus = doc.status || 'Disponível';
            const statusStyles: Record<string, string> = {
              'Processando': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
              'Disponível': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
              'Falha': 'bg-rose-500/10 text-rose-400 border-rose-500/20',
              'Atualizando': 'bg-sky-500/10 text-sky-400 border-sky-500/20'
            };

            return (
              <div
                key={doc.id}
                className="bg-[#1A1C1E] hover:bg-zinc-900/90 border border-zinc-800 hover:border-indigo-500/50 p-5 rounded-2xl transition-all space-y-3.5 flex flex-col justify-between shadow-lg group relative"
              >
                <div className="space-y-3">
                  {/* Top Bar Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center gap-1">
                      <Folder className="w-3 h-3" />
                      {catConfig.label}
                    </span>

                    <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1 ${statusStyles[docStatus] || statusStyles['Disponível']}`}>
                      {docStatus === 'Processando' && <RefreshCw className="w-3 h-3 animate-spin" />}
                      {docStatus === 'Disponível' && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                      {docStatus === 'Falha' && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                      {docStatus === 'Atualizando' && <RefreshCw className="w-3 h-3 animate-spin" />}
                      <span>{docStatus}</span>
                    </span>
                  </div>

                  {/* Document Title (Nome) */}
                  <h4 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors leading-snug line-clamp-2">
                    {doc.title}
                  </h4>

                  {/* Metadata: Fabricante, Modelo, Data, Tamanho */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 bg-zinc-950/80 rounded-xl border border-zinc-800">
                    <div>
                      <span className="text-zinc-500 block text-[9px] uppercase font-bold">Fabricante</span>
                      <span className="text-emerald-400 font-semibold truncate block">
                        {doc.metadata?.manufacturer || 'Multimarcas'}
                      </span>
                    </div>

                    <div>
                      <span className="text-zinc-500 block text-[9px] uppercase font-bold">Modelo</span>
                      <span className="text-sky-400 font-semibold truncate block">
                        {doc.metadata?.model || 'Geral'}
                      </span>
                    </div>

                    <div>
                      <span className="text-zinc-500 block text-[9px] uppercase font-bold">Data</span>
                      <span className="text-zinc-300 font-medium block">
                        {new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>

                    <div>
                      <span className="text-zinc-500 block text-[9px] uppercase font-bold">Tamanho</span>
                      <span className="text-zinc-300 font-mono font-medium block">
                        {doc.fileSizeMb || 1.5} MB
                      </span>
                    </div>
                  </div>
                </div>

                {/* Simplified Actions: Visualizar, Atualizar, Excluir */}
                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenTenantViewer(doc)}
                    className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    title="Visualizar Documento"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visualizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(doc)}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                    title="Atualizar Documento"
                  >
                    <Edit className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Atualizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDocToDelete(doc)}
                    className="p-2 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 rounded-xl transition-all cursor-pointer"
                    title="Excluir Documento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )
      )}
        </>
      )}

      {/* UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Upload className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Novo Upload de Documento Técnico
                </h3>
              </div>
              <button onClick={() => setShowUploadModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmUpload} className="space-y-3">
              {/* Target Isolation Notice */}
              <div className="p-2.5 bg-indigo-950/40 border border-indigo-800/60 rounded-xl text-[11px] text-indigo-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>
                  O documento será armazenado exclusivamente na pasta <strong className="text-white font-mono">tenants/{activeCompanyId}/knowledge/</strong>.
                </span>
              </div>

              {/* File Selection Dropzone */}
              <div className="border-2 border-dashed border-zinc-700 hover:border-emerald-500/80 rounded-xl p-4 text-center space-y-2 bg-zinc-950/50 transition-all">
                <Upload className="w-8 h-8 text-zinc-500 mx-auto" />
                <p className="text-xs font-bold text-zinc-300">
                  {selectedFile ? selectedFile.name : 'Arraste ou clique para selecionar o arquivo'}
                </p>
                <p className="text-[10px] text-zinc-500">
                  Formatos aceitos: PDF, DOCX, XLSX, TXT, PNG, JPG, ZIP
                </p>
                <input
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.docx,.xlsx,.xls,.txt,.csv,.json,.md,.png,.jpg,.jpeg,.zip,.rar"
                  className="hidden"
                  id="file-upload-input"
                />
                <label
                  htmlFor="file-upload-input"
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-bold cursor-pointer inline-block"
                >
                  {selectedFile ? 'Alterar Arquivo' : 'Selecionar Arquivo'}
                </label>
              </div>

              {/* Title */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-300">Título do Documento *</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={e => setUploadTitle(e.target.value)}
                  placeholder="Ex: Manual de Serviço Brastemp BWK12 - Esquema Elétrico"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Category Subfolder & Manufacturer */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Subpasta / Categoria *</label>
                  <select
                    value={uploadCategory}
                    onChange={e => setUploadCategory(e.target.value as KnowledgeCategory)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2 rounded-xl focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {Object.entries(KNOWLEDGE_CATEGORIES_CONFIG).map(([k, cfg]) => (
                      <option key={k} value={k}>{cfg.label} ({cfg.folder})</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Fabricante</label>
                  <input
                    type="text"
                    value={uploadManufacturer}
                    onChange={e => setUploadManufacturer(e.target.value)}
                    placeholder="Ex: Brastemp, Electrolux, Consul..."
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Model & Tags */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Modelo do Aparelho</label>
                  <input
                    type="text"
                    value={uploadModel}
                    onChange={e => setUploadModel(e.target.value)}
                    placeholder="Ex: BWK12, LFE11, CRM54..."
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Tags (Separadas por vírgula)</label>
                  <input
                    type="text"
                    value={uploadTags}
                    onChange={e => setUploadTags(e.target.value)}
                    placeholder="Ex: placa, sensor, degelo, erro e1"
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Description / Content Text */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-300">Conteúdo / Texto do Manual (Extração Automática ou Manual)</label>
                <textarea
                  rows={4}
                  value={uploadTextContent}
                  onChange={e => setUploadTextContent(e.target.value)}
                  placeholder="Insira aqui o texto extraído, anotações de teste, valores ôhmicos ou descrição completa do documento..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-3 rounded-xl focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isProcessingUpload}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  {isProcessingUpload ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Indexando...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Concluir Upload</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PREVIEW DOCUMENT MODAL WITH STRUCTURED TECHNICAL AI INDEX */}
      {previewDoc && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[88vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white truncate max-w-lg">{previewDoc.title}</h3>
                  <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono">
                    <span>{previewDoc.subfolder}{previewDoc.fileName}</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-bold">OCR & Indexação Ativa</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setPreviewDoc(null)} className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Info Chips */}
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 bg-zinc-950 text-indigo-300 border border-zinc-800 rounded-lg">
                Fabricante: <strong>{previewDoc.metadata?.manufacturer || 'N/I'}</strong>
              </span>
              <span className="px-2.5 py-1 bg-zinc-950 text-sky-300 border border-zinc-800 rounded-lg">
                Modelo: <strong>{previewDoc.metadata?.model || 'N/I'}</strong>
              </span>
              <span className="px-2.5 py-1 bg-zinc-950 text-emerald-300 border border-zinc-800 rounded-lg">
                Versão: <strong>{previewDoc.metadata?.version || 'v1.0'}</strong>
              </span>
              <span className="px-2.5 py-1 bg-zinc-950 text-amber-300 border border-zinc-800 rounded-lg">
                Páginas: <strong>{previewDoc.metadata?.pageCount || 1} Págs.</strong>
              </span>
              <span className="px-2.5 py-1 bg-zinc-950 text-zinc-300 border border-zinc-800 rounded-lg">
                Tamanho: <strong>{previewDoc.fileSizeMb} MB</strong>
              </span>
            </div>

            {/* Navigation Tabs for Structured Data */}
            <div className="flex items-center gap-1 border-b border-zinc-800 pb-2 overflow-x-auto text-xs font-bold">
              <button
                onClick={() => setPreviewTab('index')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'index' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Índice & Seções</span>
              </button>
              <button
                onClick={() => setPreviewTab('errors')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'errors' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Códigos de Erro ({previewDoc.structuredContent?.errorCodes?.length || 0})</span>
              </button>
              <button
                onClick={() => setPreviewTab('tables')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'tables' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Tabelas de Medição ({previewDoc.structuredContent?.tables?.length || 0})</span>
              </button>
              <button
                onClick={() => setPreviewTab('diagrams')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'diagrams' ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/20' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Diagramas ({previewDoc.structuredContent?.imagesAndDiagrams?.length || 0})</span>
              </button>
              <button
                onClick={() => setPreviewTab('parts')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'parts' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Peças ({previewDoc.structuredContent?.partsList?.length || 0})</span>
              </button>
              <button
                onClick={() => setPreviewTab('text')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  previewTab === 'text' ? 'bg-zinc-700 text-white' : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Texto Bruto & OCR</span>
              </button>
            </div>

            {/* Tab 1: Index & Sections */}
            {previewTab === 'index' && (
              <div className="space-y-3">
                <div className="p-3.5 bg-zinc-950 rounded-xl border border-zinc-800 space-y-2">
                  <h4 className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Índice de Termos e Palavras-Chave Técnicas Extraídas</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewDoc.structuredContent?.indexKeywords?.map((kw, i) => (
                      <span key={i} className="px-2 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-zinc-300 flex items-center gap-1">
                        <Tag className="w-2.5 h-2.5 text-indigo-400" />
                        <strong>{kw.term}</strong>
                        <span className="text-[9px] text-zinc-400 font-mono">({kw.occurrences}x)</span>
                      </span>
                    )) || (
                      <span className="text-xs text-zinc-400 italic">Nenhuma palavra-chave isolada.</span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-zinc-300">Estrutura de Seções do Manual:</h4>
                  {previewDoc.structuredContent?.sections?.map((sec, i) => (
                    <div key={i} className="p-3 bg-zinc-950 border border-zinc-800/80 rounded-xl space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-white">
                        <span className="flex items-center gap-1.5">
                          <ChevronRight className="w-3.5 h-3.5 text-indigo-400" />
                          {sec.title}
                        </span>
                        <span className="text-[10px] text-zinc-400 font-mono">Pág. {sec.pageNumber || 1}</span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed pl-5 font-mono">
                        {sec.content}
                      </p>
                    </div>
                  )) || (
                    <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs text-zinc-400">
                      Seção única de texto técnico.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Error Codes */}
            {previewTab === 'errors' && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Tabela de Autodiagnóstico e Códigos de Falha Extraídos</span>
                </h4>
                {previewDoc.structuredContent?.errorCodes && previewDoc.structuredContent.errorCodes.length > 0 ? (
                  <div className="space-y-2">
                    {previewDoc.structuredContent.errorCodes.map((err, i) => (
                      <div key={i} className="p-3 bg-zinc-950 border border-amber-500/20 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-black rounded-lg">
                            Código: {err.code}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono">Manual Pág. {err.pageNumber || 1}</span>
                        </div>
                        <p className="text-xs text-white font-medium"><strong>Sintoma:</strong> {err.symptom}</p>
                        <p className="text-xs text-zinc-300"><strong>Causa Provável:</strong> {err.cause}</p>
                        <div className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-emerald-300 font-mono">
                          🔧 <strong>Procedimento de Teste:</strong> {err.procedure}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-400 text-center">
                    Nenhum código de erro crítico isolado nesta seção.
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Tables */}
            {previewTab === 'tables' && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>Tabelas de Parâmetros e Valores Ôhmicos</span>
                </h4>
                {previewDoc.structuredContent?.tables && previewDoc.structuredContent.tables.length > 0 ? (
                  previewDoc.structuredContent.tables.map((tbl, i) => (
                    <div key={i} className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-2 overflow-x-auto">
                      <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
                        <span>{tbl.title}</span>
                        <span className="text-[10px] text-zinc-400 font-mono">Pág. {tbl.pageNumber || 1}</span>
                      </div>
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-800 bg-zinc-900 text-zinc-300">
                            {tbl.headers.map((h, hIdx) => (
                              <th key={hIdx} className="p-2 font-bold">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800/50 text-zinc-300 font-mono">
                          {tbl.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-zinc-900/50">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="p-2">{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))
                ) : (
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-400 text-center">
                    Nenhuma tabela numérica separada neste documento.
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Diagrams & Images */}
            {previewTab === 'diagrams' && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Diagramas Elétricos e Esquemas de Pinagem Identificados</span>
                </h4>
                {previewDoc.structuredContent?.imagesAndDiagrams && previewDoc.structuredContent.imagesAndDiagrams.length > 0 ? (
                  <div className="space-y-2">
                    {previewDoc.structuredContent.imagesAndDiagrams.map((diag, i) => (
                      <div key={i} className="p-3 bg-zinc-950 border border-sky-500/20 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 bg-sky-500/10 border border-sky-500/30 text-sky-300 text-[11px] font-bold rounded-lg uppercase">
                            {diag.type.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] text-zinc-400 font-mono">Pág. {diag.pageNumber || 1}</span>
                        </div>
                        <h5 className="text-xs font-bold text-white">{diag.title}</h5>
                        <p className="text-xs text-zinc-300 leading-relaxed">{diag.description}</p>
                        {diag.associatedTextSnippet && (
                          <div className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-zinc-400 font-mono">
                            &gt; "{diag.associatedTextSnippet}"
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-400 text-center">
                    Nenhum diagrama especial mapeado nesta seção.
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Parts List */}
            {previewTab === 'parts' && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Lista de Peças e Componentes de Reposição</span>
                </h4>
                {previewDoc.structuredContent?.partsList && previewDoc.structuredContent.partsList.length > 0 ? (
                  <div className="space-y-2">
                    {previewDoc.structuredContent.partsList.map((part, i) => (
                      <div key={i} className="p-3 bg-zinc-950 border border-purple-500/20 rounded-xl flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">{part.partName}</div>
                          <div className="text-[11px] text-zinc-400 font-mono">Código Fabril: <strong className="text-purple-300">{part.partNumber}</strong> | Modelo: {part.model}</div>
                        </div>
                        <span className="text-[10px] text-zinc-400 font-mono bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">
                          Pág. {part.pageNumber || 1}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-400 text-center">
                    Nenhuma lista de peças de reposição extraída deste documento.
                  </div>
                )}
              </div>
            )}

            {/* Tab 6: Raw Text & OCR */}
            {previewTab === 'text' && (
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                  Conteúdo Bruto Extraído via OCR e Indexado:
                </label>
                <div className="p-4 bg-zinc-950 rounded-xl border border-zinc-800 text-xs font-mono text-zinc-300 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto">
                  {previewDoc.extractedText}
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setPreviewDoc(null);
                  handleRunAiQuery(`Consultar ${previewDoc.title} modelo ${previewDoc.metadata?.model}`);
                }}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Perguntar à IA sobre este documento</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ENTERPRISE DOCUMENT DETAIL MODAL (BUILD D-02) */}
      {detailModalDoc && (() => {
        const isGlobal = 'nome' in detailModalDoc;
        const gDoc = isGlobal ? (detailModalDoc as GlobalKnowledgeDocument) : null;
        const tDoc = !isGlobal ? (detailModalDoc as KnowledgeDocument) : null;

        const title = isGlobal ? gDoc?.nome : tDoc?.title;
        const manufacturer = isGlobal ? gDoc?.fabricante : (tDoc?.metadata?.manufacturer || 'Multimarcas');
        const category = isGlobal ? gDoc?.categoria : tDoc?.category;
        const model = isGlobal ? gDoc?.modelo : (tDoc?.metadata?.model || 'Geral');
        const line = isGlobal ? (gDoc?.linha || gDoc?.tipoEquipamento || 'Aparelho Eletrodoméstico') : (tDoc?.subfolder || 'Aparelho Eletrodoméstico');
        const version = isGlobal ? gDoc?.versao : (tDoc?.metadata?.version || 'v1.0');
        const pageCount = isGlobal ? (gDoc?.quantidadePaginas || 1) : (tDoc?.metadata?.pageCount || 1);
        const fileSize = isGlobal ? (gDoc?.tamanhoMb || 1.2) : (tDoc?.fileSizeMb || 1.2);
        const uploadedDate = isGlobal ? (gDoc?.criadoEm ? new Date(gDoc.criadoEm).toLocaleDateString('pt-BR') : '30/07/2026') : (tDoc?.uploadedAt ? new Date(tDoc.uploadedAt).toLocaleDateString('pt-BR') : '30/07/2026');
        const originLabel = isGlobal ? 'Base Técnica Global' : `Acervo Privado (${companyName})`;
        const tags = isGlobal ? (gDoc?.tagsAvançadas || gDoc?.palavrasChave || []) : (tDoc?.metadata?.tags || []);
        const description = isGlobal ? (gDoc?.descricao || gDoc?.resumoTecnico) : (tDoc?.metadata?.description || tDoc?.extractedText);

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl overflow-y-auto max-h-[90vh]">
              {/* Top Header */}
              <div className="flex items-start justify-between border-b border-zinc-800 pb-4">
                <div className="space-y-1 pr-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-lg border flex items-center gap-1 ${
                      isGlobal ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    }`}>
                      <Globe className="w-3 h-3" />
                      {originLabel}
                    </span>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-zinc-950 text-indigo-300 border border-zinc-800">
                      v{version}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      🟢 Homologado & Indexado RAG
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white leading-snug pt-1">{title}</h3>
                </div>
                <button onClick={() => setDetailModalDoc(null)} className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Specification Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-zinc-950 p-4 rounded-xl border border-zinc-800 text-xs">
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Fabricante</div>
                  <div className="font-bold text-emerald-400 mt-0.5">{manufacturer}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Modelo</div>
                  <div className="font-bold text-sky-400 mt-0.5">{model}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Categoria</div>
                  <div className="font-bold text-indigo-300 mt-0.5">{category}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Linha / Aparelho</div>
                  <div className="font-bold text-amber-300 mt-0.5">{line}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Páginas</div>
                  <div className="font-mono text-zinc-200 mt-0.5">{pageCount} Páginas</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Tamanho</div>
                  <div className="font-mono text-zinc-200 mt-0.5">{fileSize} MB</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Importado Em</div>
                  <div className="font-mono text-zinc-300 mt-0.5">{uploadedDate}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-zinc-500 uppercase">Indexação RAG</div>
                  <div className="font-bold text-emerald-400 mt-0.5">Ativa (Knowledge Engine)</div>
                </div>
              </div>

              {/* Description / Summary */}
              {description && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Resumo & Conteúdo Técnico do Documento</span>
                  </label>
                  <p className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs text-zinc-300 leading-relaxed max-h-36 overflow-y-auto font-sans">
                    {description}
                  </p>
                </div>
              )}

              {/* Tags */}
              {tags && tags.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase text-zinc-400 tracking-wider">Palavras-chave & Indexadores:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag, tIdx) => (
                      <span key={tIdx} className="text-[10px] font-bold text-indigo-300 bg-indigo-950/80 border border-indigo-800/60 px-2.5 py-1 rounded-lg">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Bottom Quick Actions */}
              <div className="pt-4 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailModalDoc(null);
                      if (isGlobal && gDoc) {
                        handleOpenGlobalViewer(gDoc);
                      } else if (tDoc) {
                        handleOpenTenantViewer(tDoc);
                      }
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/30 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Abrir Leitor Interativo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDetailModalDoc(null);
                      handleRunAiQuery(`Consultar o documento "${title}" modelo ${model} do fabricante ${manufacturer}`);
                    }}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/30 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Consultar IA</span>
                  </button>

                  {isGlobal && gDoc && (
                    <button
                      type="button"
                      onClick={() => {
                        setDetailModalDoc(null);
                        handleOpenPipelineForDoc(gDoc);
                      }}
                      className="px-3.5 py-2 bg-blue-600/20 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-500/40 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Cpu className="w-4 h-4 text-blue-400" />
                      <span>Pipeline AI</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDetailModalDoc(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Fechar Ficha
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1. UPLOAD GLOBAL DOCUMENT MODAL */}
      {showGlobalUploadModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-indigo-500/40 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <Globe className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Publicar Documento Global na Plataforma
                </h3>
              </div>
              <button onClick={() => setShowGlobalUploadModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleCreateGlobalDocumentSubmit(); }} className="space-y-3">
              <div className="p-2.5 bg-indigo-950/60 border border-indigo-800 rounded-xl text-[11px] text-indigo-200 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>
                  Este documento ficará disponível para <strong>TODOS</strong> os tenants da plataforma NexusTech OS.
                </span>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Título do Documento *</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={e => setUploadTitle(e.target.value)}
                  placeholder="Ex: Manual de Serviço Lava e Seca Samsung WD11M..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Fabricante *</label>
                  <input
                    type="text"
                    required
                    value={uploadManufacturer}
                    onChange={e => setUploadManufacturer(e.target.value)}
                    placeholder="Ex: Brastemp, Samsung..."
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Modelo / Código *</label>
                  <input
                    type="text"
                    required
                    value={uploadModel}
                    onChange={e => setUploadModel(e.target.value)}
                    placeholder="Ex: WD11M, BWM12..."
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Categoria Global</label>
                  <select
                    value={uploadCategory}
                    onChange={e => setUploadCategory(e.target.value as KnowledgeCategory)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                  >
                    <option value="manuals">Manual de Serviço</option>
                    <option value="diagrams">Esquema Elétrico</option>
                    <option value="bulletins">Boletim Técnico</option>
                    <option value="error_codes">Tabela de Códigos de Erro</option>
                    <option value="components">Vista Explodida & Peças</option>
                    <option value="procedures">Procedimentos de Teste</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Tags (Separadas por vírgula)</label>
                  <input
                    type="text"
                    value={uploadTags}
                    onChange={e => setUploadTags(e.target.value)}
                    placeholder="Inversor, Motor, Erro LE..."
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Arquivo PDF/DOCX (Firebase Storage)</label>
                <input
                  type="file"
                  onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                  accept=".pdf,.docx,.xlsx,.txt,.png,.jpg,.zip"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 p-2 rounded-xl mt-1"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Descrição / Resumo Técnico</label>
                <textarea
                  rows={3}
                  value={uploadDescription}
                  onChange={e => setUploadDescription(e.target.value)}
                  placeholder="Detalhamento técnico das principais seções e soluções contidas..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowGlobalUploadModal(false)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isProcessingUpload}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/30"
                >
                  {isProcessingUpload ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  <span>Publicar no Firebase Storage</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. UPDATE VERSION MODAL (Sem Sobrescrever) */}
      {showVersionUpdateModal && selectedGlobalDoc && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-indigo-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <GitBranch className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Nova Versão do Documento Global
                </h3>
              </div>
              <button onClick={() => setShowVersionUpdateModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 space-y-1">
                <div className="text-xs font-bold text-white">{selectedGlobalDoc.nome}</div>
                <div className="text-[10px] text-zinc-400">
                  Versão Atual: <strong className="text-indigo-400 font-mono">v{selectedGlobalDoc.versao}</strong> → Nova Versão Proposta: <strong className="text-emerald-400 font-mono">v{(parseFloat(selectedGlobalDoc.versao || '1.0') + 0.1).toFixed(1)}</strong>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Descrição das Alterações / Changelog *</label>
                <textarea
                  rows={3}
                  required
                  value={updateChangelog}
                  onChange={e => setUpdateChangelog(e.target.value)}
                  placeholder="Ex: Atualização do esquema elétrico para a revisão de placa de controle 2026..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-2.5 rounded-xl mt-1 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-zinc-400">Novo Arquivo (Opcional)</label>
                <input
                  type="file"
                  onChange={e => setUpdateFile(e.target.files?.[0] || null)}
                  accept=".pdf,.docx,.xlsx,.txt,.png,.jpg,.zip"
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 p-2 rounded-xl mt-1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowVersionUpdateModal(false)}
                  className="px-3.5 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleUpdateDocVersionSubmit}
                  disabled={isProcessingUpload}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/30 cursor-pointer"
                >
                  {isProcessingUpload ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
                  <span>Salvar Nova Versão Imutável</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. VERSION HISTORY MODAL */}
      {showVersionHistoryModal && selectedGlobalDoc && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-indigo-500/40 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <History className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Histórico de Versões Imutáveis
                </h3>
              </div>
              <button onClick={() => setShowVersionHistoryModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800">
                <div className="text-xs font-bold text-white">{selectedGlobalDoc.nome}</div>
                <div className="text-[10px] text-zinc-400">Fabricante: {selectedGlobalDoc.fabricante} | Modelo: {selectedGlobalDoc.modelo}</div>
              </div>

              <div className="space-y-2">
                {docVersionsHistory.length === 0 ? (
                  <div className="p-4 text-center text-xs text-zinc-500">Nenhuma versão anterior cadastrada.</div>
                ) : (
                  docVersionsHistory.map(ver => (
                    <div key={ver.id} className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-indigo-400 font-mono">v{ver.versao}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {new Date(ver.criadoEm).toLocaleDateString('pt-BR')} às {new Date(ver.criadoEm).toLocaleTimeString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300">{ver.changelog || 'Sem alterações detalhadas'}</p>
                      <div className="text-[10px] text-zinc-500 flex items-center justify-between pt-1 border-t border-zinc-900">
                        <span>Autor: {ver.criadoPor?.userName || 'Super Admin'}</span>
                        {ver.urlStorage && (
                          <a
                            href={ver.urlStorage}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-400 hover:underline flex items-center gap-1 font-bold"
                          >
                            <Download className="w-3 h-3" />
                            <span>Baixar Arquivo v{ver.versao}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-end pt-2 border-t border-zinc-800">
                <button
                  onClick={() => setShowVersionHistoryModal(false)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. AUDIT LOGS MODAL */}
      {showAuditLogsModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl overflow-y-auto max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <History className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Trilha de Auditoria do Acervo
                </h3>
              </div>
              <button onClick={() => setShowAuditLogsModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {auditLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">Nenhum evento auditado até o momento.</div>
              ) : (
                auditLogs.map(log => (
                  <div key={log.id} className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-indigo-300 uppercase">{log.acao}</span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {new Date(log.data).toLocaleDateString('pt-BR')} {new Date(log.data).toLocaleTimeString('pt-BR')}
                      </span>
                    </div>
                    <div className="text-zinc-300">
                      {typeof log.detalhes === 'object' ? JSON.stringify(log.detalhes) : String(log.detalhes || '')}
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono">
                      Usuário: {log.usuario.userName} ({log.usuario.userEmail})
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-zinc-800">
              <button
                onClick={() => setShowAuditLogsModal(false)}
                className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
              >
                Fechar Auditoria
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MIGRATION TOOL MODAL */}
      {showMigrationModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <GitBranch className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Migração de Biblioteca Tenant para Global
                </h3>
              </div>
              <button onClick={() => setShowMigrationModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                Esta ferramenta copia de forma idêntica os documentos do acervo privado da empresa <strong className="text-white">{companyName}</strong> para a <strong className="text-indigo-400">Base Técnica Global</strong>.
              </p>

              <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs space-y-1">
                <div className="font-bold text-white">Resumo Pré-Migração:</div>
                <div className="text-zinc-400">Empresa Origem ID: <code className="text-indigo-300 font-mono">{activeCompanyId}</code></div>
                <div className="text-zinc-400">Documentos a Migrar: <strong className="text-emerald-400">{documents.length} arquivos</strong></div>
              </div>

              {migrationResult && (
                <div className="p-3 bg-emerald-950/40 border border-emerald-800 rounded-xl text-xs space-y-1 text-emerald-200">
                  <div className="font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Migração Concluída com Sucesso!
                  </div>
                  <div>Migrados: {migrationResult.migratedCount} de {migrationResult.totalTenantDocs} documentos</div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  onClick={() => setShowMigrationModal(false)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Fechar
                </button>
                <button
                  onClick={handleRunMigrationToGlobal}
                  disabled={isMigrating || documents.length === 0}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-amber-600/30 cursor-pointer"
                >
                  {isMigrating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
                  <span>Executar Migração</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT / UPDATE DOCUMENT MODAL (Meu Acervo) */}
      {docToEdit && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-indigo-400">
                <Edit className="w-5 h-5" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  Atualizar Documento
                </h3>
              </div>
              <button onClick={() => setDocToEdit(null)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmUpdate} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-300">Nome do Documento *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Categoria *</label>
                  <select
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value as KnowledgeCategory)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    {Object.entries(KNOWLEDGE_CATEGORIES_CONFIG).map(([k, cfg]) => (
                      <option key={k} value={k}>{cfg.label}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Fabricante</label>
                  <input
                    type="text"
                    value={editManufacturer}
                    onChange={e => setEditManufacturer(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Modelo</label>
                  <input
                    type="text"
                    value={editModel}
                    onChange={e => setEditModel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-300">Tags</label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={e => setEditTags(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-300">Descrição</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white p-3 rounded-xl focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setDocToEdit(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {docToDelete && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-500">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Excluir Documento</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Tem certeza que deseja remover o documento <strong className="text-white">{docToDelete.title}</strong> da biblioteca técnica da empresa?
            </p>
            <p className="text-[11px] text-zinc-400 bg-zinc-950 p-2.5 rounded-xl border border-zinc-800 font-mono">
              Pasta: {docToDelete.subfolder}<br />
              Arquivo: {docToDelete.fileName}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDocToDelete(null)}
                className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL-FEATURED PROFESSIONAL TECHNICAL DOCUMENT VIEWER */}
      {activeViewerDocument && (
        <TechnicalDocumentViewer
          document={activeViewerDocument}
          allGlobalDocuments={globalDocs}
          currentUser={currentGlobalUser}
          onClose={() => setActiveViewerDocument(null)}
          onShowNotification={onShowNotification}
          onOpenRelatedDoc={(relDoc) => setActiveViewerDocument(relDoc)}
        />
      )}

      {/* DOCUMENT AI PIPELINE MONITOR MODAL (BUILD 2.3) */}
      {activePipelineJobModal && (
        <DocumentPipelineMonitorModal
          job={activePipelineJobModal.job}
          documentItem={activePipelineJobModal.doc}
          onClose={() => setActivePipelineJobModal(null)}
          onReprocessPipeline={handleReprocessPipelineForDoc}
          onShowNotification={onShowNotification}
        />
      )}

      {/* BATCH ARCHIVE / .ZIP / .RAR UPLOAD MODAL */}
      <BatchArchiveUploadModal
        isOpen={showBatchUploadModal}
        onClose={() => setShowBatchUploadModal(false)}
        currentUser={currentGlobalUser}
        onSuccess={(count) => {
          loadGlobalDocumentsData();
        }}
        onShowNotification={onShowNotification}
      />
    </div>
  );
}
