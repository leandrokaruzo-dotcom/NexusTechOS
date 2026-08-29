import React, { useState, useEffect } from 'react';
import { 
  TechnicalContribution, 
  TechnicalComment, 
  TechnicianReputation, 
  ContributionType, 
  ContributionStatus, 
  CommentType,
  ReplacedComponentItem,
  ContributionAttachment
} from '../types/collaborativeNetwork';
import { CollaborativeNetworkService } from '../services/CollaborativeNetworkService';
import { 
  Users, ShieldCheck, Sparkles, Plus, Search, Filter, CheckCircle2, 
  Clock, AlertTriangle, MessageSquare, ThumbsUp, ThumbsDown, Award, 
  FileText, Image, Video, Cpu, Wrench, GitBranch, History, Eye, X, 
  Send, RefreshCw, Shield, Trash2, ArrowUpRight, Lock, Check, FileCheck,
  Zap, Database, Share2, Layers, ChevronRight, Tag, BookOpen, HardDrive
} from 'lucide-react';

interface CollaborativeNetworkViewProps {
  currentUserId?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  companyId: string;
  companyName: string;
  userRole?: string;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  onOpenDocumentViewer?: (docUrl: string, title: string) => void;
}

export default function CollaborativeNetworkView({
  currentUserId = 'usr-tech-01',
  currentUserName = 'Técnico Especialista',
  currentUserEmail = 'tecnico@empresa.com.br',
  companyId,
  companyName,
  userRole = 'super_admin',
  onShowNotification,
  onOpenDocumentViewer
}: CollaborativeNetworkViewProps) {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'feed' | 'my_contributions' | 'moderation' | 'reputation' | 'graph'>('feed');

  // State Collections
  const [contributions, setContributions] = useState<TechnicalContribution[]>([]);
  const [leaderboard, setLeaderboard] = useState<TechnicianReputation[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('Todos');
  const [equipmentFilter, setEquipmentFilter] = useState('Todos');
  const [typeFilter, setTypeFilter] = useState<string>('Todos');

  // Modal States
  const [selectedContribution, setSelectedContribution] = useState<TechnicalContribution | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingContribution, setEditingContribution] = useState<TechnicalContribution | null>(null);

  // Comment Input
  const [newCommentContent, setNewCommentContent] = useState('');
  const [newCommentType, setNewCommentType] = useState<CommentType>('complement');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Moderation Feedback Input
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);

  // Form Fields State
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<ContributionType>('resolved_case');
  const [formCategory, setFormCategory] = useState('Lava e Seca');
  const [formEquipmentType, setFormEquipmentType] = useState('Lava e Seca');
  const [formBrand, setFormBrand] = useState('Electrolux');
  const [formModelCode, setFormModelCode] = useState('');
  const [formBoardCode, setFormBoardCode] = useState('');
  const [formFirmwareVersion, setFormFirmwareVersion] = useState('');
  const [formErrorCode, setFormErrorCode] = useState('');
  const [formSymptom, setFormSymptom] = useState('');
  const [formSolution, setFormSolution] = useState('');
  const [formToolsUsed, setFormToolsUsed] = useState('');
  const [formRepairTime, setFormRepairTime] = useState('45');
  const [formTags, setFormTags] = useState('');
  const [formComponents, setFormComponents] = useState<ReplacedComponentItem[]>([]);
  const [formAttachments, setFormAttachments] = useState<ContributionAttachment[]>([]);
  const [newCompName, setNewCompName] = useState('');
  const [newCompCode, setNewCompCode] = useState('');
  const [newCompValue, setNewCompValue] = useState('');
  const [newAttName, setNewAttName] = useState('');
  const [newAttUrl, setNewAttUrl] = useState('');
  const [newAttType, setNewAttType] = useState<'photo' | 'video' | 'pdf' | 'diagram' | 'firmware' | 'document'>('photo');

  // Load Initial Data
  const loadData = async () => {
    setLoading(true);
    try {
      const allContribs = await CollaborativeNetworkService.getAllContributions();
      const allRanks = await CollaborativeNetworkService.getLeaderboard();
      setContributions(allContribs);
      setLeaderboard(allRanks);
    } catch (e) {
      console.error('Erro ao carregar dados da rede colaborativa:', e);
      onShowNotification('Erro ao carregar contribuições técnicas.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [companyId]);

  // Filtered Contributions List
  const publishedList = contributions.filter(c => c.status === 'published');
  const myList = contributions.filter(c => c.authorCompanyId === companyId || c.authorId === currentUserId);
  const moderationQueue = contributions.filter(c => c.status === 'submitted' || c.status === 'under_review');

  const getActiveTabList = () => {
    if (activeTab === 'my_contributions') return myList;
    if (activeTab === 'moderation') return moderationQueue;
    return publishedList;
  };

  const filteredContributions = getActiveTabList().filter(item => {
    const matchesSearch = 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.modelCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.errorCode && item.errorCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
      item.symptom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.solution.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.authorName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesBrand = brandFilter === 'Todos' || item.brand.toLowerCase() === brandFilter.toLowerCase();
    const matchesEquipment = equipmentFilter === 'Todos' || item.equipmentType.toLowerCase() === equipmentFilter.toLowerCase();
    const matchesType = typeFilter === 'Todos' || item.type === typeFilter;

    return matchesSearch && matchesBrand && matchesEquipment && matchesType;
  });

  // Open Add Modal
  const handleOpenAddForm = () => {
    setEditingContribution(null);
    setFormTitle('');
    setFormType('resolved_case');
    setFormCategory('Lava e Seca');
    setFormEquipmentType('Lava e Seca');
    setFormBrand('Electrolux');
    setFormModelCode('');
    setFormBoardCode('');
    setFormFirmwareVersion('');
    setFormErrorCode('');
    setFormSymptom('');
    setFormSolution('');
    setFormToolsUsed('Multímetro, Chave Philips, Estação de Solda');
    setFormRepairTime('45');
    setFormTags('Placa, Sensor, Erro');
    setFormComponents([]);
    setFormAttachments([]);
    setShowFormModal(true);
  };

  // Open Edit/New Version Modal
  const handleOpenEditForm = (item: TechnicalContribution) => {
    setEditingContribution(item);
    setFormTitle(item.title);
    setFormType(item.type);
    setFormCategory(item.category);
    setFormEquipmentType(item.equipmentType);
    setFormBrand(item.brand);
    setFormModelCode(item.modelCode);
    setFormBoardCode(item.boardCode || '');
    setFormFirmwareVersion(item.firmwareVersion || '');
    setFormErrorCode(item.errorCode || '');
    setFormSymptom(item.symptom);
    setFormSolution(item.solution);
    setFormToolsUsed(item.toolsUsed.join(', '));
    setFormRepairTime(item.repairTimeMinutes.toString());
    setFormTags(item.tags.join(', '));
    setFormComponents(item.replacedComponents || []);
    setFormAttachments(item.attachments || []);
    setShowFormModal(true);
  };

  // Add Component to Form
  const handleAddComponent = () => {
    if (!newCompName.trim()) return;
    setFormComponents(prev => [
      ...prev,
      { name: newCompName.trim(), code: newCompCode.trim(), nominalValue: newCompValue.trim() }
    ]);
    setNewCompName('');
    setNewCompCode('');
    setNewCompValue('');
  };

  // Add Attachment to Form
  const handleAddAttachment = () => {
    if (!newAttName.trim() || !newAttUrl.trim()) return;
    setFormAttachments(prev => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        name: newAttName.trim(),
        type: newAttType,
        url: newAttUrl.trim(),
        sizeMb: 1.5
      }
    ]);
    setNewAttName('');
    setNewAttUrl('');
  };

  // Save Contribution
  const handleSaveContributionForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formBrand.trim() || !formModelCode.trim() || !formSymptom.trim() || !formSolution.trim()) {
      onShowNotification('Preencha todos os campos obrigatórios (*).', 'error');
      return;
    }

    try {
      if (editingContribution && editingContribution.status === 'published') {
        // Create new version
        await CollaborativeNetworkService.createNewVersion(
          editingContribution.id,
          {
            title: formTitle,
            type: formType,
            category: formCategory,
            equipmentType: formEquipmentType,
            brand: formBrand,
            modelCode: formModelCode,
            boardCode: formBoardCode,
            firmwareVersion: formFirmwareVersion,
            errorCode: formErrorCode,
            symptom: formSymptom,
            solution: formSolution,
            replacedComponents: formComponents,
            toolsUsed: formToolsUsed.split(',').map(s => s.trim()).filter(Boolean),
            repairTimeMinutes: parseInt(formRepairTime) || 30,
            tags: formTags.split(',').map(s => s.trim()).filter(Boolean),
            attachments: formAttachments
          },
          { userId: currentUserId, userName: currentUserName, companyId },
          'Atualização técnica de campo e novos detalhes de diagnóstico'
        );
        onShowNotification('Nova versão enviada para moderação técnica com sucesso!', 'success');
      } else {
        // New contribution or draft update
        const newContrib: TechnicalContribution = {
          id: editingContribution ? editingContribution.id : `contrib-${Date.now()}`,
          uuid: editingContribution ? editingContribution.uuid : `uuid-${Date.now()}`,
          title: formTitle,
          type: formType,
          authorId: currentUserId,
          authorName: currentUserName,
          authorEmail: currentUserEmail,
          authorCompanyId: companyId,
          authorCompanyName: companyName,
          authorRole: userRole,
          createdAt: editingContribution ? editingContribution.createdAt : new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          equipmentType: formEquipmentType,
          brand: formBrand,
          modelCode: formModelCode,
          boardCode: formBoardCode,
          firmwareVersion: formFirmwareVersion,
          errorCode: formErrorCode,
          symptom: formSymptom,
          solution: formSolution,
          replacedComponents: formComponents,
          toolsUsed: formToolsUsed.split(',').map(s => s.trim()).filter(Boolean),
          repairTimeMinutes: parseInt(formRepairTime) || 30,
          attachments: formAttachments,
          tags: formTags.split(',').map(s => s.trim()).filter(Boolean),
          category: formCategory,
          status: 'submitted', // Envia para a fila de moderação
          version: editingContribution ? editingContribution.version : 1,
          qualityScore: 90,
          privacySanitized: true,
          knowledgeGraphConnected: false,
          comments: editingContribution ? editingContribution.comments : [],
          upvotes: editingContribution ? editingContribution.upvotes : 0,
          downvotes: editingContribution ? editingContribution.downvotes : 0,
          viewsCount: editingContribution ? editingContribution.viewsCount : 0
        };

        await CollaborativeNetworkService.saveContribution(newContrib);
        onShowNotification('Contribuição enviada para a fila de moderação técnica!', 'success');
      }

      setShowFormModal(false);
      await loadData();
    } catch (err: any) {
      console.error(err);
      onShowNotification(err.message || 'Erro ao salvar contribuição.', 'error');
    }
  };

  // Moderation Approval Handler
  const handleApproveContribution = async (item: TechnicalContribution) => {
    try {
      await CollaborativeNetworkService.approveAndPublish(item.id, {
        userId: currentUserId,
        userName: currentUserName,
        role: userRole,
        companyId
      });
      onShowNotification(`Contribuição "${item.title}" APROVADA e vinculada ao Knowledge Graph!`, 'success');
      setShowDetailModal(false);
      await loadData();
    } catch (e: any) {
      onShowNotification(e.message || 'Erro ao aprovar contribuição.', 'error');
    }
  };

  // Moderation Reject Handler
  const handleRejectContribution = async (item: TechnicalContribution) => {
    if (!rejectionReasonInput.trim()) {
      onShowNotification('Informe o motivo da rejeição para feedback ao técnico.', 'error');
      return;
    }

    try {
      await CollaborativeNetworkService.rejectContribution(item.id, rejectionReasonInput.trim(), {
        userId: currentUserId,
        userName: currentUserName,
        companyId
      });
      onShowNotification('Contribuição devolvida com justificativa técnica.', 'error');
      setShowRejectForm(false);
      setRejectionReasonInput('');
      setShowDetailModal(false);
      await loadData();
    } catch (e: any) {
      onShowNotification(e.message || 'Erro ao rejeitar contribuição.', 'error');
    }
  };

  // Submit Comment Handler
  const handleAddComment = async () => {
    if (!selectedContribution || !newCommentContent.trim()) return;
    setIsSubmittingComment(true);

    try {
      await CollaborativeNetworkService.addComment(
        selectedContribution.id,
        newCommentType,
        newCommentContent.trim(),
        {
          userId: currentUserId,
          userName: currentUserName,
          companyName,
          companyId
        }
      );

      onShowNotification('Comentário técnico registrado com auditoria!', 'success');
      setNewCommentContent('');

      // Refresh selected item
      const updated = (await CollaborativeNetworkService.getAllContributions()).find(c => c.id === selectedContribution.id);
      if (updated) setSelectedContribution(updated);

      await loadData();
    } catch (e: any) {
      onShowNotification('Erro ao publicar comentário.', 'error');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Upvote / Downvote Handler
  const handleVote = async (item: TechnicalContribution, voteType: 'up' | 'down') => {
    try {
      const updated = await CollaborativeNetworkService.voteContribution(item.id, currentUserId, voteType);
      if (selectedContribution && selectedContribution.id === item.id) {
        setSelectedContribution(updated);
      }
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 text-zinc-100 font-sans pb-12">
      {/* HEADER HERO BANNER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-950 via-zinc-900 to-purple-950 border border-indigo-500/30 p-6 shadow-2xl">
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-black uppercase tracking-wider">
                NexusTech OS v2.5 • Redes Técnicas
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400" /> Multi-Tenant Seguro
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              <Users className="w-8 h-8 text-indigo-400" />
              Rede Técnica Colaborativa & Comunidade
            </h1>
            <p className="text-xs md:text-sm text-zinc-300 max-w-3xl leading-relaxed">
              Compartilhamento de diagnósticos de campo, medições, procedimentos e soluções validadas. Todo conteúdo passa por validação técnica, sanitização de PII e conecta-se automaticamente ao <strong>Knowledge Graph</strong> e <strong>IA Especialista</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleOpenAddForm}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Contribuição Técnica</span>
            </button>

            <button
              type="button"
              onClick={loadData}
              className="p-3 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 rounded-xl transition-all cursor-pointer"
              title="Atualizar dados"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* METRICS DASHBOARD STRIP */}
        <div className="mt-6 pt-5 border-t border-zinc-800/80 grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
            <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
              <span>Soluções Publicadas</span>
              <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="text-lg font-black text-white mt-1">{publishedList.length} <span className="text-xs text-zinc-500 font-normal">casos</span></div>
            <p className="text-[10px] text-zinc-500 mt-0.5">Integradas à Biblioteca Global</p>
          </div>

          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
            <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
              <span>Fila de Moderação</span>
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-lg font-black text-amber-400 mt-1">{moderationQueue.length} <span className="text-xs text-zinc-500 font-normal">pendentes</span></div>
            <p className="text-[10px] text-zinc-500 mt-0.5">Aguardando auditoria</p>
          </div>

          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
            <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
              <span>Relações no Knowledge Graph</span>
              <GitBranch className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-lg font-black text-emerald-400 mt-1">
              {publishedList.reduce((acc, curr) => acc + (curr.knowledgeGraphTriplesCount || 4), 0)} <span className="text-xs text-zinc-500 font-normal">triples</span>
            </div>
            <p className="text-[10px] text-zinc-500 mt-0.5">Mapeamento em tempo real</p>
          </div>

          <div className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
            <div className="flex items-center justify-between text-zinc-400 text-[11px] font-semibold">
              <span>Reputação Acumulada</span>
              <Award className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <div className="text-lg font-black text-purple-300 mt-1">
              {leaderboard.find(t => t.userId === currentUserId)?.points || 850} <span className="text-xs text-zinc-500 font-normal">pontos</span>
            </div>
            <p className="text-[10px] text-purple-400 font-bold mt-0.5">
              {leaderboard.find(t => t.userId === currentUserId)?.rankTitle || 'Mestre em Diagnóstico'}
            </p>
          </div>
        </div>
      </div>

      {/* TOP NAVIGATION TABS */}
      <div className="bg-[#18191C] p-2 rounded-2xl border border-zinc-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'feed'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Feed da Comunidade</span>
            <span className="px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 text-[10px] font-mono">
              {publishedList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('my_contributions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'my_contributions'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Minhas Contribuições</span>
            <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-300 text-[10px] font-mono">
              {myList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('moderation')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'moderation'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <span>Fila de Moderação</span>
            {moderationQueue.length > 0 && (
              <span className="px-2 py-0.2 rounded-full bg-amber-500 text-zinc-950 font-black text-[10px] animate-pulse">
                {moderationQueue.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reputation')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'reputation'
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <Award className="w-4 h-4 text-purple-300" />
            <span>Ranking & Reputação</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('graph')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'graph'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
            }`}
          >
            <GitBranch className="w-4 h-4 text-emerald-300" />
            <span>Knowledge Graph</span>
          </button>
        </div>

        <div className="text-[11px] text-zinc-500 font-mono hidden xl:block pr-2">
          Sanitização PII Ativa • Privacidade Garantida
        </div>
      </div>

      {/* SEARCH AND FILTERS BAR (Only for Feed, My Contributions, Moderation) */}
      {(activeTab === 'feed' || activeTab === 'my_contributions' || activeTab === 'moderation') && (
        <div className="bg-[#18191C] p-4 rounded-2xl border border-zinc-800 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Pesquisar por fabricante, modelo (ex: LFE11), erro (ex: LE, E4), defeito, componente ou solução..."
                className="w-full bg-zinc-950 border border-zinc-800 text-xs text-white pl-10 pr-4 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 placeholder-zinc-500 shadow-inner"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Brand Filter */}
              <select
                value={brandFilter}
                onChange={e => setBrandFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="Todos">Todas as Marcas</option>
                <option value="Electrolux">Electrolux</option>
                <option value="Brastemp">Brastemp</option>
                <option value="Consul">Consul</option>
                <option value="Samsung">Samsung</option>
                <option value="LG">LG</option>
                <option value="Midea">Midea</option>
                <option value="Panasonic">Panasonic</option>
              </select>

              {/* Equipment Filter */}
              <select
                value={equipmentFilter}
                onChange={e => setEquipmentFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="Todos">Todos os Equipamentos</option>
                <option value="Lava e Seca">Lava e Seca</option>
                <option value="Lavadora Superior">Lavadora Superior</option>
                <option value="Refrigerador Frost Free">Refrigerador Frost Free</option>
                <option value="Ar Condicionado Inverter">Ar Condicionado Inverter</option>
                <option value="Lava-Louças">Lava-Louças</option>
                <option value="Micro-ondas / Forno">Micro-ondas / Forno</option>
              </select>

              {/* Type Filter */}
              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 px-3 py-2.5 rounded-xl focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="Todos">Todos os Tipos</option>
                <option value="resolved_case">Casos Resolvidos</option>
                <option value="procedure">Procedimentos Técnicos</option>
                <option value="measurement">Medições & Parâmetros</option>
                <option value="diagram">Diagramas / Esquemas</option>
                <option value="bulletin">Boletins de Serviços</option>
                <option value="firmware">Firmwares & BINs</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 1: FEED DA COMUNIDADE & MINHAS CONTRIBUIÇÕES & MODERAÇÃO */}
      {(activeTab === 'feed' || activeTab === 'my_contributions' || activeTab === 'moderation') && (
        <div>
          {loading ? (
            <div className="p-12 text-center space-y-3 bg-[#18191C] rounded-2xl border border-zinc-800">
              <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
              <p className="text-xs text-zinc-400">Carregando soluções validadas da comunidade...</p>
            </div>
          ) : filteredContributions.length === 0 ? (
            <div className="p-12 text-center space-y-3 bg-[#18191C] rounded-2xl border border-zinc-800">
              <FileText className="w-10 h-10 text-zinc-600 mx-auto" />
              <h3 className="text-sm font-bold text-white">Nenhuma contribuição encontrada</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Não foram encontrados registros para os filtros selecionados. Tente ajustar os termos de pesquisa ou crie uma nova contribuição técnica.
              </p>
              <button
                type="button"
                onClick={handleOpenAddForm}
                className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Criar Contribuição
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredContributions.map(item => (
                <div
                  key={item.id}
                  className="bg-[#18191C] hover:bg-[#1C1D21] border border-zinc-800 hover:border-indigo-500/50 rounded-2xl p-5 space-y-4 transition-all duration-200 flex flex-col justify-between shadow-lg group relative overflow-hidden"
                >
                  {/* Status Ribbon Indicator */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-[10px] font-black uppercase tracking-wider">
                        {item.brand}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-zinc-800 text-zinc-300 text-[10px] font-mono">
                        {item.modelCode}
                      </span>
                      {item.errorCode && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold font-mono">
                          {item.errorCode}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {item.status === 'published' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-extrabold uppercase flex items-center gap-1 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Publicado
                        </span>
                      )}
                      {item.status === 'submitted' && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-extrabold uppercase flex items-center gap-1 border border-amber-500/30">
                          <Clock className="w-3 h-3 text-amber-400" /> Moderação
                        </span>
                      )}
                      {item.status === 'rejected' && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-extrabold uppercase flex items-center gap-1 border border-rose-500/30">
                          <AlertTriangle className="w-3 h-3 text-rose-400" /> Rejeitado
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Title and Symptom Snippet */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-3 leading-relaxed">
                      <strong className="text-zinc-300">Sintoma:</strong> {item.symptom}
                    </p>
                  </div>

                  {/* Component Replacements Badges */}
                  {item.replacedComponents && item.replacedComponents.length > 0 && (
                    <div className="p-2.5 bg-zinc-950/80 rounded-xl border border-zinc-800/80 space-y-1">
                      <span className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider block">
                        Componentes Substituídos:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.replacedComponents.map((comp, idx) => (
                          <span key={idx} className="px-2 py-0.5 bg-indigo-950/60 text-indigo-300 border border-indigo-800/60 rounded text-[10px] font-mono">
                            {comp.name} {comp.code ? `(${comp.code})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Author Footer & Actions */}
                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-zinc-200 truncate text-[11px]">
                        {item.authorName}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate">
                        {item.authorCompanyName} • v{item.version}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Voting Buttons */}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleVote(item, 'up'); }}
                        className="px-2 py-1 bg-zinc-800 hover:bg-indigo-900/50 hover:text-indigo-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{item.upvotes}</span>
                      </button>

                      {/* View Details Modal Trigger */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedContribution(item);
                          setShowDetailModal(true);
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver Solução</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT 2: RANKING DE REPUTAÇÃO TÉCNICA */}
      {activeTab === 'reputation' && (
        <div className="bg-[#18191C] rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-zinc-800">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-purple-400" />
                Sistema de Reputação & Ranking Colaborativo
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                A pontuação reconhece a qualidade das soluções de campo publicadas, correções aceitas e engajamento da equipe técnica na plataforma.
              </p>
            </div>

            <div className="p-3 bg-purple-950/40 border border-purple-800/50 rounded-xl text-xs space-y-1">
              <span className="font-bold text-purple-300">Como acumular pontos:</span>
              <div className="text-[11px] text-zinc-300 space-y-0.5">
                <div>• Solução Aprovada na Biblioteca: <strong>+50 pts</strong></div>
                <div>• Correção / Complemento Aceito: <strong>+25 pts</strong></div>
                <div>• Voto Positivo de Colega (+1): <strong>+5 pts</strong></div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {leaderboard.map((tech, idx) => (
              <div
                key={tech.userId}
                className="bg-zinc-950/80 p-4 rounded-xl border border-zinc-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl font-black text-sm flex items-center justify-center shrink-0 ${
                    idx === 0 ? 'bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/30' :
                    idx === 1 ? 'bg-zinc-300 text-zinc-950' :
                    idx === 2 ? 'bg-amber-800 text-amber-100' :
                    'bg-zinc-800 text-zinc-400'
                  }`}>
                    #{idx + 1}
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      {tech.userName}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {tech.rankTitle}
                      </span>
                    </h4>
                    <p className="text-xs text-zinc-400">{tech.companyName}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <div className="text-center">
                    <span className="text-[10px] text-zinc-500 uppercase block font-extrabold">Publicações</span>
                    <span className="font-bold text-white">{tech.approvedContributionsCount}</span>
                  </div>
                  <div className="text-center">
                    <span className="text-[10px] text-zinc-500 uppercase block font-extrabold">Correções</span>
                    <span className="font-bold text-white">{tech.acceptedCorrectionsCount}</span>
                  </div>
                  <div className="text-center bg-indigo-950/60 px-3 py-1.5 rounded-lg border border-indigo-800/60">
                    <span className="text-[10px] text-indigo-400 uppercase block font-extrabold">Pontos</span>
                    <span className="text-sm font-black text-indigo-200">{tech.points} pts</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB CONTENT 3: KNOWLEDGE GRAPH EXPLORER */}
      {activeTab === 'graph' && (
        <div className="bg-[#18191C] rounded-2xl border border-zinc-800 p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-emerald-400" />
                Mapeamento do Knowledge Graph
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Visualização estruturada das conexões entre Equipamentos, Placas, Erros e Soluções da Comunidade.
              </p>
            </div>
            <span className="px-3 py-1 bg-emerald-950/80 text-emerald-300 border border-emerald-800/80 rounded-lg text-xs font-bold font-mono">
              Base Graph Ativa
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {publishedList.map(item => (
              <div key={item.id} className="bg-zinc-950/90 p-4 rounded-xl border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider">Grafo de Solução</span>
                  <span className="text-[10px] text-zinc-500 font-mono">v{item.version}</span>
                </div>

                <div className="text-xs font-bold text-white line-clamp-1">{item.title}</div>

                <div className="space-y-1.5 text-[11px] font-mono text-zinc-300 pt-2 border-t border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Equipamento:</span>
                    <span className="text-indigo-300 font-bold">{item.brand} {item.modelCode}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Erro Mapeado:</span>
                    <span className="text-rose-400 font-bold">{item.errorCode || 'N/A'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500">Placa:</span>
                    <span className="text-purple-300 font-bold">{item.boardCode || 'Principal'}</span>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-[10px] text-emerald-400 font-bold">
                  <span>Conexões: {item.knowledgeGraphTriplesCount || 6} triples</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DETAIL & MODERATION MODAL */}
      {showDetailModal && selectedContribution && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-6 animate-fade-in">
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-[#121316] rounded-2xl border border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-zinc-900 to-indigo-950 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-black uppercase rounded">
                    {selectedContribution.brand} {selectedContribution.modelCode}
                  </span>
                  {selectedContribution.errorCode && (
                    <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold rounded font-mono">
                      Erro {selectedContribution.errorCode}
                    </span>
                  )}
                  <span className="text-[10px] text-zinc-400 font-mono">
                    Versão v{selectedContribution.version}
                  </span>
                </div>
                <h2 className="text-base font-black text-white">{selectedContribution.title}</h2>
              </div>

              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="p-2 text-zinc-400 hover:text-white rounded-lg bg-zinc-800/80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Author & Status Banner */}
              <div className="p-4 bg-zinc-950 rounded-xl border border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-zinc-500 block text-[10px] uppercase font-bold">Autor e Empresa</span>
                  <span className="font-bold text-white">{selectedContribution.authorName}</span>
                  <span className="text-zinc-400 text-[11px] block">{selectedContribution.authorCompanyName}</span>
                </div>

                <div>
                  <span className="text-zinc-500 block text-[10px] uppercase font-bold">Privacidade</span>
                  <span className="font-bold text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Sanitizado PII
                  </span>
                </div>

                <div>
                  <span className="text-zinc-500 block text-[10px] uppercase font-bold">Tempo de Reparo</span>
                  <span className="font-bold text-indigo-300">{selectedContribution.repairTimeMinutes} minutos</span>
                </div>
              </div>

              {/* Symptom & Solution */}
              <div className="space-y-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-black uppercase tracking-wider text-rose-400">Sintoma Constatado:</h4>
                  <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs text-zinc-300 leading-relaxed">
                    {selectedContribution.symptom}
                  </div>
                </div>

                <div className="space-y-1">
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400">Solução e Diagnóstico Validado:</h4>
                  <div className="p-4 bg-zinc-950 rounded-xl border border-zinc-800 text-xs text-zinc-200 leading-relaxed font-sans whitespace-pre-line">
                    {selectedContribution.solution}
                  </div>
                </div>
              </div>

              {/* Attachments & Files */}
              {selectedContribution.attachments && selectedContribution.attachments.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-indigo-400">Anexos e Documentos:</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedContribution.attachments.map(att => (
                      <div key={att.id} className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 flex items-center justify-between text-xs">
                        <span className="font-bold text-white truncate pr-2">{att.name}</span>
                        {att.url && onOpenDocumentViewer && (
                          <button
                            type="button"
                            onClick={() => onOpenDocumentViewer(att.url, att.name)}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded cursor-pointer shrink-0"
                          >
                            Abrir
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Moderation Controls (For SUPER_ADMIN / Moderadores) */}
              {selectedContribution.status === 'submitted' && (
                <div className="p-4 bg-amber-950/40 border border-amber-800/60 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-amber-300 font-black text-xs">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Ação de Moderação Técnica (SUPER_ADMIN)</span>
                  </div>

                  {!showRejectForm ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproveContribution(selectedContribution)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl cursor-pointer flex items-center gap-1.5 shadow-lg shadow-emerald-600/20"
                      >
                        <Check className="w-4 h-4" /> Aprovar e Publicar no Knowledge Graph
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowRejectForm(true)}
                        className="px-4 py-2 bg-rose-600/80 hover:bg-rose-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Devolver com Justificativa
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <textarea
                        value={rejectionReasonInput}
                        onChange={e => setRejectionReasonInput(e.target.value)}
                        placeholder="Informe a justificativa técnica para devolução ao autor..."
                        className="w-full bg-zinc-950 border border-zinc-700 text-xs text-white p-3 rounded-xl focus:outline-none focus:border-rose-500"
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRejectContribution(selectedContribution)}
                          className="px-4 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl cursor-pointer"
                        >
                          Confirmar Devolução
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRejectForm(false)}
                          className="px-3 py-2 bg-zinc-800 text-zinc-300 text-xs rounded-xl cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Technical Comments Section */}
              <div className="space-y-3 pt-4 border-t border-zinc-800">
                <h4 className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-indigo-400" />
                  Comentários e Complementos Técnicos ({selectedContribution.comments.length})
                </h4>

                {/* Comment Input */}
                <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={newCommentType}
                      onChange={e => setNewCommentType(e.target.value as CommentType)}
                      className="bg-zinc-900 border border-zinc-700 text-[11px] text-zinc-200 px-2.5 py-1 rounded-lg focus:outline-none"
                    >
                      <option value="complement">Complemento de Campo</option>
                      <option value="correction">Correção Técnica</option>
                      <option value="new_measurement">Nova Medição</option>
                      <option value="compatibility">Compatibilidade</option>
                    </select>
                  </div>

                  <textarea
                    value={newCommentContent}
                    onChange={e => setNewCommentContent(e.target.value)}
                    placeholder="Adicione observações, medições complementares ou correções técnicas com auditoria..."
                    className="w-full bg-zinc-900 border border-zinc-800 text-xs text-white p-2.5 rounded-lg focus:outline-none focus:border-indigo-500"
                    rows={2}
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleAddComment}
                      disabled={isSubmittingComment}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Comentar
                    </button>
                  </div>
                </div>

                {/* Comment List */}
                <div className="space-y-2">
                  {selectedContribution.comments.map(comment => (
                    <div key={comment.id} className="p-3 bg-zinc-950 rounded-xl border border-zinc-800/80 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-indigo-300">{comment.authorName} ({comment.authorCompany})</span>
                        <span className="text-zinc-500 font-mono">{new Date(comment.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-zinc-300">{comment.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NEW / EDIT FORM MODAL */}
      {showFormModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-6 animate-fade-in">
          <div className="relative w-full max-w-3xl max-h-[92vh] bg-[#121316] rounded-2xl border border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-zinc-900 to-indigo-950 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                {editingContribution ? `Editar Versão (v${editingContribution.version + 1})` : 'Nova Contribuição Técnica'}
              </h2>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-2 text-zinc-400 hover:text-white rounded-lg bg-zinc-800/80 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContributionForm} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="block text-zinc-300 font-bold mb-1">Título da Contribuição *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={e => setFormTitle(e.target.value)}
                  placeholder="Ex: Solução Definitiva para Erro LE e Sensor Hall na Lava e Seca LFE11"
                  className="w-full bg-zinc-950 border border-zinc-800 text-white p-3 rounded-xl focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-300 font-bold mb-1">Fabricante *</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={e => setFormBrand(e.target.value)}
                    placeholder="Ex: Electrolux, Brastemp"
                    className="w-full bg-zinc-950 border border-zinc-800 text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">Modelo Equipamento *</label>
                  <input
                    type="text"
                    value={formModelCode}
                    onChange={e => setFormModelCode(e.target.value)}
                    placeholder="Ex: LFE11, BWK12"
                    className="w-full bg-zinc-950 border border-zinc-800 text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-bold mb-1">Código do Erro</label>
                  <input
                    type="text"
                    value={formErrorCode}
                    onChange={e => setFormErrorCode(e.target.value)}
                    placeholder="Ex: LE, E4, Er"
                    className="w-full bg-zinc-950 border border-zinc-800 text-white p-2.5 rounded-xl focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 font-bold mb-1">Sintoma / Defeito Observado *</label>
                <textarea
                  value={formSymptom}
                  onChange={e => setFormSymptom(e.target.value)}
                  placeholder="Descreva o comportamento do aparelho e o problema reportado..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-white p-3 rounded-xl focus:outline-none focus:border-indigo-500"
                  rows={2}
                  required
                />
              </div>

              <div>
                <label className="block text-zinc-300 font-bold mb-1">Solução Passo a Passo *</label>
                <textarea
                  value={formSolution}
                  onChange={e => setFormSolution(e.target.value)}
                  placeholder="Descreva detalhadamente o procedimento de testes, medições de componentes e a solução final..."
                  className="w-full bg-zinc-950 border border-zinc-800 text-white p-3 rounded-xl focus:outline-none focus:border-indigo-500 font-mono"
                  rows={4}
                  required
                />
              </div>

              {/* Live Privacy Sanitizer Banner */}
              <div className="p-3 bg-emerald-950/40 border border-emerald-800/50 rounded-xl text-[11px] text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>Sanitização Automática Ativa: Dados de clientes, números de OS, telefones e CPF serão omitidos automaticamente ao publicar.</span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl cursor-pointer shadow-lg shadow-indigo-600/30"
                >
                  Enviar para Moderação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
