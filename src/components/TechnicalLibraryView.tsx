import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Folder, Upload, Search, Filter, Sparkles, Trash2, Download,
  Eye, FileText, CheckCircle2, AlertTriangle, ShieldCheck, Database,
  FileCode, Image as ImageIcon, Layers, Tag, X, Plus, RefreshCw, Cpu,
  Check, ChevronRight, HelpCircle, ArrowRight, MessageSquare, BookMarked
} from 'lucide-react';
import {
  KnowledgeDocument, KnowledgeCategory, KNOWLEDGE_CATEGORIES_CONFIG,
  NexusTechAiQueryResult
} from '../types/knowledge';
import {
  getTenantDocuments, addTenantKnowledgeDocument, deleteTenantKnowledgeDocument,
  filterTenantDocuments, askNexusTechKnowledgeAI, seedDefaultTenantKnowledge,
  getTenantKnowledgePath, processDocumentUploadWithAI
} from '../services/TenantKnowledgeService';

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
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<string>('all');

  // Modals & Drawers
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<KnowledgeDocument | null>(null);
  const [previewTab, setPreviewTab] = useState<'index' | 'errors' | 'tables' | 'diagrams' | 'parts' | 'text'>('index');
  const [docToDelete, setDocToDelete] = useState<KnowledgeDocument | null>(null);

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
  }, [activeCompanyId]);

  const loadDocuments = () => {
    const docs = getTenantDocuments(activeCompanyId);
    setDocuments(docs);
  };

  // Filtered documents
  const filteredDocs = useMemo(() => {
    return filterTenantDocuments(activeCompanyId, {
      category: selectedCategory,
      manufacturer: selectedManufacturer,
      model: selectedModel,
      fileType: selectedFileType,
      searchQuery
    });
  }, [documents, activeCompanyId, selectedCategory, selectedManufacturer, selectedModel, selectedFileType, searchQuery]);

  // Unique manufacturers and models in tenant library
  const availableManufacturers = useMemo(() => {
    const set = new Set<string>();
    documents.forEach(d => {
      if (d.metadata?.manufacturer) set.add(d.metadata.manufacturer);
    });
    return Array.from(set).sort();
  }, [documents]);

  const availableModels = useMemo(() => {
    const set = new Set<string>();
    documents.forEach(d => {
      if (d.metadata?.model) set.add(d.metadata.model);
    });
    return Array.from(set).sort();
  }, [documents]);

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

  // Execute Upload with deep AI indexing
  const handleConfirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      if (onShowNotification) onShowNotification('O título do documento é obrigatório.', 'warning');
      return;
    }

    setIsProcessingUpload(true);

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

      if (selectedFile.type.startsWith('image/')) {
        try {
          fileDataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (evt) => resolve((evt.target?.result as string) || '');
            reader.readAsDataURL(selectedFile);
          });
        } catch (e) {
          console.warn('Base64 read error:', e);
        }
      }
    }

    try {
      await processDocumentUploadWithAI(activeCompanyId, {
        title: uploadTitle,
        category: uploadCategory,
        fileType: fType,
        fileName: fName,
        fileSizeMb: fileSize,
        fileDataUrl,
        rawTextContent: uploadTextContent,
        manufacturer: uploadManufacturer,
        model: uploadModel,
        tags: uploadTags,
        description: uploadDescription,
        uploadedBy: userRole === 'admin' ? 'Administrador' : 'Técnico de Campo'
      });

      loadDocuments();
      setIsProcessingUpload(false);
      setShowUploadModal(false);

      // Reset form
      setUploadTitle('');
      setUploadCategory('manuals');
      setUploadManufacturer('');
      setUploadModel('');
      setUploadTags('');
      setUploadDescription('');
      setUploadTextContent('');
      setSelectedFile(null);

      if (onShowNotification) {
        onShowNotification(`Documento "${uploadTitle}" analisado pela IA e indexado com sucesso!`, 'success');
      }
    } catch (err) {
      console.error('Error processing upload:', err);
      setIsProcessingUpload(false);
      if (onShowNotification) {
        onShowNotification('Erro no upload. O documento foi salvo com o índice padrão.', 'warning');
      }
    }
  };

  // Delete document
  const handleConfirmDelete = () => {
    if (!docToDelete) return;
    deleteTenantKnowledgeDocument(activeCompanyId, docToDelete.id);
    loadDocuments();
    if (onShowNotification) {
      onShowNotification(`Documento "${docToDelete.title}" removido da biblioteca.`, 'info');
    }
    setDocToDelete(null);
  };

  // Seed default demo docs if empty or requested
  const handleSeedDemoDocs = () => {
    seedDefaultTenantKnowledge(activeCompanyId, companyName);
    loadDocuments();
    if (onShowNotification) {
      onShowNotification('Acervo inicial de manuais e boletins técnicos carregado com sucesso!', 'success');
    }
  };

  // Execute AI Technical Assistant query
  const handleRunAiQuery = async (queryToRun?: string) => {
    const q = (queryToRun || aiQuery).trim();
    if (!q) {
      if (onShowNotification) onShowNotification('Digite uma dúvida técnica para consultar a IA.', 'warning');
      return;
    }

    setAiLoading(true);
    setShowAiPanel(true);
    setAiQuery(q);

    try {
      const res = await askNexusTechKnowledgeAI(activeCompanyId, q, companyName);
      setAiResult(res);
    } catch (err) {
      console.error('Erro na consulta da IA:', err);
      if (onShowNotification) onShowNotification('Erro ao processar consulta da IA.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 bg-[#121416] text-white min-h-screen">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#1A1C1E] p-5 rounded-2xl border border-zinc-800 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <BookMarked className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-black tracking-tight text-white">
              Biblioteca Técnica & Base de Conhecimento
            </h1>
            <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              Tenant Isolado
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            Acervo privado e exclusivo de manuais, esquemas e procedimentos da empresa <strong className="text-white font-bold">{companyName}</strong>.
          </p>
          <div className="text-[10px] font-mono text-zinc-500 pt-0.5">
            Estrutura no Servidor: <span className="text-indigo-400 font-bold">{getTenantKnowledgePath(activeCompanyId)}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAiPanel(true)}
            className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/20 transition-all active:scale-95 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-200 animate-pulse" />
            <span>Assistente IA Especialista</span>
          </button>

          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Upload de Arquivo</span>
          </button>

          {documents.length === 0 && (
            <button
              type="button"
              onClick={handleSeedDemoDocs}
              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
              title="Restaurar manuais técnicos iniciais de demonstração para esta empresa"
            >
              <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
              <span>Restaurar Demo</span>
            </button>
          )}
        </div>
      </div>

      {/* METRIC STATS SUMMARY */}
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

      {/* NEXUSTECH KNOWLEDGE AI ASSISTANT PANEL */}
      {showAiPanel && (
        <div className="bg-gradient-to-br from-indigo-950/60 via-zinc-900 to-zinc-900 p-5 rounded-2xl border border-indigo-500/40 shadow-2xl space-y-4 animate-fade-in relative overflow-hidden">
          <button
            onClick={() => setShowAiPanel(false)}
            className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-white rounded-lg bg-zinc-800/60"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                Assistente IA de Conhecimento
                <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Engine RAG Multi-Tenant
                </span>
              </h3>
              <p className="text-xs text-zinc-300">
                Pesquisa prioritária e exclusiva nos documentos da pasta <code className="text-indigo-300 font-mono">tenants/{activeCompanyId}/knowledge/</code>
              </p>
            </div>
          </div>

          {/* Prompt Input Box */}
          <div className="flex gap-2">
            <input
              type="text"
              value={aiQuery}
              onChange={e => setAiQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleRunAiQuery(); }}
              placeholder="Digite a dúvida técnica (ex: Como testar o erro LE na lava e seca LFE11 ou códigos da BWK12?)..."
              className="flex-1 bg-zinc-950 border border-zinc-700 text-xs text-white px-4 py-3 rounded-xl focus:outline-none focus:border-indigo-500 placeholder-zinc-500 shadow-inner"
            />
            <button
              type="button"
              onClick={() => handleRunAiQuery()}
              disabled={aiLoading}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-lg shadow-indigo-600/20"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-200" />
                  <span>Analisando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Consultar IA</span>
                </>
              )}
            </button>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider mr-1">Sugestões Rápidas:</span>
            {[
              "Códigos de erro da Brastemp BWK12",
              "Como testar o Sensor Hall na Electrolux LFE11?",
              "Procedimento de teste de degelo na Consul CRM54",
              "Pressão e carga de gás do R600a na balança"
            ].map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleRunAiQuery(q)}
                className="px-2.5 py-1 bg-zinc-800/80 hover:bg-indigo-900/60 hover:text-indigo-200 border border-zinc-700/80 rounded-lg text-[11px] text-zinc-300 transition-all cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Result Output */}
          {aiResult && (
            <div className="mt-4 p-4 bg-zinc-950/90 border border-zinc-800 rounded-xl space-y-3">
              {/* RAG Status Banner */}
              <div className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                aiResult.usedPrivateKnowledge
                  ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
                  : 'bg-amber-950/50 border-amber-800 text-amber-300'
              }`}>
                <div className="flex items-center gap-2">
                  {aiResult.usedPrivateKnowledge ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="font-bold">
                    {aiResult.usedPrivateKnowledge
                      ? `Fonte Privada Utilizada (${aiResult.sourceDocuments.length} documento(s) da empresa ${companyName})`
                      : `Nenhum documento privado específico encontrado para esta busca na biblioteca do Tenant. Utilizando Base Pública Global.`
                    }
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400 font-mono">{aiResult.searchedAt}</span>
              </div>

              {/* Cited Documents List */}
              {aiResult.sourceDocuments.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                    Documentos da Biblioteca Consultados pelo RAG:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {aiResult.sourceDocuments.map(doc => (
                      <div key={doc.id} className="p-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs flex items-center justify-between">
                        <div className="min-w-0 pr-2">
                          <span className="font-bold text-white block truncate">{doc.title}</span>
                          <span className="text-[10px] text-indigo-400 block truncate">{doc.subfolder}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold rounded cursor-pointer shrink-0"
                        >
                          Ver Doc
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Answer Markdown Body */}
              <div className="pt-2 text-xs text-zinc-200 leading-relaxed font-sans whitespace-pre-line border-t border-zinc-800/80">
                {aiResult.answer}
              </div>
            </div>
          )}
        </div>
      )}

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
          {/* Search Query */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por título, modelo, erro ou palavra-chave..."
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
            <option value="pdf">PDF</option>
            <option value="docx">DOCX / Word</option>
            <option value="xlsx">XLSX / Excel</option>
            <option value="txt">TXT / Texto</option>
            <option value="png">PNG / Imagem</option>
            <option value="jpg">JPG / Foto</option>
            <option value="zip">ZIP / Compactado</option>
          </select>
        </div>
      </div>

      {/* DOCUMENT GRID */}
      {filteredDocs.length === 0 ? (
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

                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-zinc-950 text-zinc-400 border border-zinc-800">
                      .{doc.fileType} • {doc.fileSizeMb} MB
                    </span>
                  </div>

                  {/* Document Title */}
                  <h4 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors leading-snug line-clamp-2">
                    {doc.title}
                  </h4>

                  {/* Metadata Chips */}
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 bg-zinc-950 text-emerald-400 border border-zinc-800 rounded font-semibold">
                      Fab: {doc.metadata?.manufacturer || 'Multimarcas'}
                    </span>
                    <span className="px-2 py-0.5 bg-zinc-950 text-sky-400 border border-zinc-800 rounded font-semibold">
                      Mod: {doc.metadata?.model || 'Geral'}
                    </span>
                    {doc.metadata?.version && (
                      <span className="px-2 py-0.5 bg-zinc-950 text-amber-400 border border-zinc-800 rounded font-semibold">
                        {doc.metadata.version}
                      </span>
                    )}
                  </div>

                  {/* Subfolder Path */}
                  <div className="p-2 bg-zinc-950 rounded-lg border border-zinc-800/80 text-[10px] font-mono text-zinc-400 truncate">
                    📁 {doc.subfolder}{doc.fileName}
                  </div>

                  {/* Tags */}
                  {doc.metadata?.tags && doc.metadata.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {doc.metadata.tags.slice(0, 4).map((tag, tIdx) => (
                        <span key={tIdx} className="text-[9px] font-bold text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-md">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <div className="text-[10px] text-zinc-500 font-medium">
                    {new Date(doc.uploadedAt).toLocaleDateString('pt-BR')}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition-all cursor-pointer"
                      title="Visualizar e Ler Documento"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRunAiQuery(`Consultar o documento "${doc.title}" para ${doc.metadata?.model || 'este modelo'}`)}
                      className="p-1.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-lg transition-all cursor-pointer"
                      title="Perguntar à IA sobre este documento"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDocToDelete(doc)}
                      className="p-1.5 bg-rose-500/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/30 rounded-lg transition-all cursor-pointer"
                      title="Excluir documento da biblioteca do tenant"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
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
    </div>
  );
}
