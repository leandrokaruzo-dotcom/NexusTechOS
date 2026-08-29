import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Search, MessageSquare, Plus, Trash2, Cpu,
  CheckCircle2, AlertTriangle, ChevronRight, ArrowRight,
  RefreshCw, BookOpen, Clock, Activity, Zap, ShieldCheck, ShieldAlert,
  Send, Camera, Eye, X, Wrench, RotateCcw, Stethoscope, Copy
} from 'lucide-react';
import {
  SpecialistAiMessage,
  SpecialistChatConversation,
  CitedDocumentRef,
  DiagnosticConclusion,
  AssistedDiagnosticSession,
  TechnicalQualitySummary
} from '../types/nexusAiSpecialist';
import {
  queryNexusAITechnicalSpecialist,
  getSpecialistConversations,
  createNewSpecialistConversation,
  addMessageToConversation,
  deleteSpecialistConversation,
  startAssistedDiagnosis
} from '../services/NexusAITechnicalSpecialistService';
import { GlobalKnowledgeDocument, GlobalUserRef } from '../types/globalKnowledge';
import { getGlobalDocuments } from '../services/GlobalKnowledgeService';
import { RealCaseService } from '../services/RealCaseService';
import { CandidateCuratorService } from '../services/CandidateCuratorService';
import { TechnicalQualityIntelligenceService } from '../services/TechnicalQualityIntelligenceService';

// Modular UI Components
import { SpecialistHeader } from './specialist/SpecialistHeader';
import { QuickActionChips } from './specialist/QuickActionChips';
import { EquipmentContextBadge } from './specialist/EquipmentContextBadge';
import { ExpertAnswerCard } from './specialist/ExpertAnswerCard';
import { ExpertQueryComposer } from './specialist/ExpertQueryComposer';

interface NexusAITechnicalSpecialistProps {
  currentUser?: GlobalUserRef;
  tenantId?: string;
  onOpenDocument?: (doc: GlobalKnowledgeDocument, pageNumber?: number) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const QUICK_PROMPTS = [
  "BRE57AB placa de uma Electrolux DF52 serve?",
  "Placa de potência da BWK12 serve na BWK14?",
  "Quais modelos têm maior taxa de retorno em garantia?",
  "Quais componentes mais geraram retrabalho nos últimos 90 dias?",
  "Mostrar indicadores de qualidade e taxa de 1ª visita",
  "Qual componente controla a bomba de drenagem?",
  "Onde está localizado o relé principal na placa?",
  "Existe diagrama elétrico para o modelo BWH11A?",
  "Qual é a sequência do modo de teste de fábrica?",
  "Existe firmware atualizado para lavadoras Inverter?",
  "Qual o valor da resistência nominal do sensor NTC?",
  "Qual capacitor devo medir na fonte da placa?",
  "Esta placa de potência possui EEPROM integrada?",
  "Qual componente costuma falhar na lavadora LAC12?",
  "Existe boletim técnico recente para geladeiras Frost Free?",
  "Mostrar procedimentos completos de medição em bancada"
];

export default function NexusAITechnicalSpecialist({
  currentUser = { userId: 'usr-default', userName: 'Técnico Especialista', userEmail: 'tecnico@nexustech.os', userRole: 'admin' },
  tenantId,
  onOpenDocument,
  onShowNotification
}: NexusAITechnicalSpecialistProps) {
  // Mode Selection
  const [activeMode, setActiveMode] = useState<'chat' | 'assisted_diag' | 'multimodal_search' | 'quality_intelligence'>('chat');

  // Conversations State
  const [conversations, setConversations] = useState<SpecialistChatConversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [inputText, setInputText] = useState<string>('');
  const [isQuerying, setIsQuerying] = useState<boolean>(false);
  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState<boolean>(false);

  // FASE 5 — Sinais de Qualidade & Inteligência Preventiva States
  const [qualityTimeRange, setQualityTimeRange] = useState<number>(90);
  const [qualityLevelFilter, setQualityLevelFilter] = useState<'ALL' | 'REVIEW_RECOMMENDED' | 'ATTENTION' | 'INFO'>('ALL');
  const [qualitySummary, setQualitySummary] = useState<TechnicalQualitySummary | null>(null);

  useEffect(() => {
    const summary = TechnicalQualityIntelligenceService.getQualitySummary(tenantId || 'comp-1', qualityTimeRange);
    setQualitySummary(summary);
  }, [tenantId, qualityTimeRange]);

  // BUILD F-04 — Image Selection State (Motor de Inteligência Visual)
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      if (onShowNotification) onShowNotification('Por favor, selecione um arquivo de imagem válido (JPG, PNG, WEBP).', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      if (onShowNotification) onShowNotification('A imagem deve ter no máximo 10MB.', 'warning');
      return;
    }

    setImageFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setSelectedImage(base64);
      if (onShowNotification) onShowNotification('Imagem anexada com sucesso. Pronto para consultar!', 'info');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImageFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Filters State for Multimodal Search
  const [filterBrand, setFilterBrand] = useState<string>('');
  const [filterModel, setFilterModel] = useState<string>('');
  const [filterOemCode, setFilterOemCode] = useState<string>('');

  // All Global Documents (for launching Document Viewer)
  const [allGlobalDocs, setAllGlobalDocs] = useState<GlobalKnowledgeDocument[]>([]);

  // Assisted Diagnosis State
  const [diagSession, setDiagSession] = useState<AssistedDiagnosticSession | null>(null);
  const [diagEquipType, setDiagEquipType] = useState<string>('Lavadora de Roupas');
  const [diagBrand, setDiagBrand] = useState<string>('Brastemp');
  const [diagModelCode, setDiagModelCode] = useState<string>('BWH11A');
  const [diagSymptom, setDiagSymptom] = useState<string>('Não gela / Não refrigera');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initial Load
  useEffect(() => {
    const loadedChats = getSpecialistConversations();
    if (loadedChats.length === 0) {
      const firstChat = createNewSpecialistConversation('Boas-vindas ao Especialista IA');
      // Add initial greeting message
      const initialAssistantMessage: SpecialistAiMessage = {
        id: 'msg-init-1',
        role: 'assistant',
        timestamp: new Date().toISOString(),
        text: 'Olá! Sou o **Especialista Técnico Inteligente do NexusTech OS** (RAG + Knowledge Graph + OCR).\n\nPosso responder dúvidas sobre **placas eletrônicas, esquemas elétricos, códigos de erro, firmware, boletins técnicos e medições de componentes**.\n\nMinhas respostas são **exclusivamente fundamentadas na Biblioteca Técnica Global**. Como posso ajudar na sua bancada hoje?',
        technicalAnswer: 'Especialista Técnico RAG inicializado e pronto para consultas.',
        summary: 'Sistema de Inteligência Técnica operacional.',
        explanation: 'Todas as respostas do assistente são cruzadas com o Knowledge Graph, OCR de manuais e acervo homologado.',
        confidence: 'Alta',
        confidenceReason: 'Especialista configurado com protocolo de Grounding estrito.',
        documentsCount: 0,
        sourcesCount: 0,
        insufficientData: false
      };
      firstChat.messages.push(initialAssistantMessage);
      setConversations([firstChat]);
      setActiveChatId(firstChat.id);
    } else {
      setConversations(loadedChats);
      setActiveChatId(loadedChats[0].id);
    }

    // Load Global Documents for Viewer Lookup
    getGlobalDocuments().then(docs => setAllGlobalDocs(docs));
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeChatId, isQuerying]);

  const activeChat = conversations.find(c => c.id === activeChatId) || conversations[0];

  // Handle New Chat
  const handleCreateNewChat = () => {
    const newChat = createNewSpecialistConversation('Nova Consulta Técnica');
    const greetingMsg: SpecialistAiMessage = {
      id: `msg-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toISOString(),
      text: 'Nova consulta técnica iniciada. Digite seu código OEM, sintoma, número da placa ou pergunta sobre o equipamento.',
      technicalAnswer: 'Consulta técnica pronta.',
      summary: 'Sessão RAG redefinida.',
      explanation: 'Digite uma dúvida específica ou selecione uma das sugestões rápidas acima.',
      confidence: 'Alta',
      confidenceReason: 'Especialista pronto.'
    };
    newChat.messages.push(greetingMsg);
    setConversations(prev => [newChat, ...prev.filter(c => c.id !== newChat.id)]);
    setActiveChatId(newChat.id);
    setIsMobileHistoryOpen(false);
  };

  // Handle Delete Chat
  const handleDeleteChat = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteSpecialistConversation(chatId);
    setConversations(updated);
    if (activeChatId === chatId) {
      if (updated.length > 0) setActiveChatId(updated[0].id);
      else handleCreateNewChat();
    }
  };

  // Handle Send Query
  const handleSendQuery = async (queryTextOverride?: string) => {
    const queryToExecute = (queryTextOverride || inputText).trim();
    const imageToSend = selectedImage;

    if ((!queryToExecute && !imageToSend) || isQuerying) return;

    const actualQueryText = queryToExecute || 'Analise a imagem enviada do equipamento/placa/etiqueta e forneça o laudo visual e diagnóstico de bancada.';

    if (!queryTextOverride) setInputText('');
    setSelectedImage(null);
    setImageFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsQuerying(true);

    const userMsg: SpecialistAiMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      timestamp: new Date().toISOString(),
      text: actualQueryText,
      attachedImage: imageToSend || undefined
    };

    // Optimistically push user message
    if (activeChat) {
      activeChat.messages.push(userMsg);
      setConversations([...conversations]);
    }

    try {
      const assistantMsg = await queryNexusAITechnicalSpecialist(
        actualQueryText,
        activeChat ? activeChat.messages : [],
        currentUser,
        tenantId,
        activeChat?.sessionMemory,
        imageToSend || undefined,
        activeChat?.guidedSession,
        activeChat?.linkedOsId
      );

      if (activeChat) {
        if (assistantMsg.sessionMemory) {
          activeChat.sessionMemory = assistantMsg.sessionMemory;
        }
        if (assistantMsg.guidedSession) {
          activeChat.guidedSession = assistantMsg.guidedSession;
          activeChat.guidedSessionId = assistantMsg.guidedSession.id;
        }
        const updatedChats = addMessageToConversation(activeChat.id, userMsg, assistantMsg);
        setConversations(updatedChats);
      }
    } catch (err) {
      console.error('[SpecialistUI] Query error:', err);
      if (onShowNotification) {
        onShowNotification('Erro ao processar consulta técnica no Especialista IA.', 'error');
      }
    } finally {
      setIsQuerying(false);
    }
  };

  // Quick response selection for technician during guided diagnosis
  const handleSelectQuickOption = (optionText: string) => {
    handleSendQuery(optionText);
  };

  // Reset Guided Diagnostic Session
  const handleResetDiagnosticSession = () => {
    if (activeChat) {
      activeChat.guidedSession = undefined;
      activeChat.guidedSessionId = undefined;
      activeChat.sessionMemory = undefined;
      setConversations([...conversations]);
      if (onShowNotification) {
        onShowNotification('Sessão de diagnóstico guiado reiniciada. Pronto para nova consulta!', 'info');
      }
    }
  };

  // Save / Copy Diagnostic Conclusion to OS
  const handleSaveDiagnosticToOs = (conclusion: DiagnosticConclusion) => {
    const measText = conclusion.determiningMeasurements?.map(m => `${m.target}: ${m.value !== undefined ? `${m.value}${m.unit || ''}` : m.result}`).join(' | ') || 'Realizadas em bancada';
    const summaryText = `[LAUDO TÉCNICO NEXUSTECH - DIAGNÓSTICO GUIADO]
Equipamento: ${activeChat?.guidedSession?.equipment.manufacturer || ''} ${activeChat?.guidedSession?.equipment.model || ''}
Defeito Confirmado: ${conclusion.rootCause}
Componente Afetado: ${conclusion.affectedComponent || 'Não especificado'}
Procedimento Recomendado: ${conclusion.recommendedProcedure}
${conclusion.partNumber ? `Part Number OEM: ${conclusion.partNumber}` : ''}
Grau de Confirmação: ${conclusion.classification === 'CONFIRMED' ? 'Confirmado por Evidência / Medição' : 'Fortemente Suportado'}
Medições Determinantes: ${measText}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summaryText);
    }
    if (onShowNotification) {
      onShowNotification('Laudo técnico estruturado copiado para a área de transferência e pronto para vincular à OS!', 'success');
    }
  };

  // Clear active session memory upon completing diagnostic and save to Base de Casos Reais
  const handleClearSessionMemory = () => {
    if (activeChat) {
      if (
        activeChat.sessionMemory &&
        (activeChat.sessionMemory.equipamento ||
          activeChat.sessionMemory.modelo ||
          activeChat.sessionMemory.codigoErro ||
          (activeChat.sessionMemory.sintomas && activeChat.sessionMemory.sintomas.length > 0))
      ) {
        try {
          const autoCase = RealCaseService.convertSessionMemoryToRealCase(activeChat.sessionMemory, tenantId || 'comp-1');
          RealCaseService.add(undefined, tenantId || 'comp-1', autoCase);
        } catch (err) {
          console.warn('[RealCase] Auto conversion error:', err);
        }
      }
      activeChat.sessionMemory = undefined;
      setConversations([...conversations]);
      if (onShowNotification) {
        onShowNotification('Atendimento finalizado! Registro estruturado salvo na Base de Casos Reais.', 'success');
      }
    }
  };

  // Helper to open document in viewer
  const handleLaunchDocumentViewer = (citedDoc: CitedDocumentRef) => {
    const matchedDoc = allGlobalDocs.find(d => d.id === citedDoc.id || d.nome.toLowerCase() === citedDoc.nome.toLowerCase());
    if (matchedDoc && onOpenDocument) {
      onOpenDocument(matchedDoc, citedDoc.pageNumber || 1);
    } else if (onShowNotification) {
      onShowNotification(`Abrindo documento "${citedDoc.nome}" na página ${citedDoc.pageNumber || 1}...`, 'info');
    }
  };

  // Curadoria Assistida (Human-in-the-loop)
  const handleApproveCandidate = async (candidateId: string) => {
    const reviewer: GlobalUserRef = {
      userId: currentUser?.userId || 'usr-default',
      userName: currentUser?.userName || 'Curador Técnico',
      userEmail: currentUser?.userEmail || 'curador@nexustech.os',
      userRole: currentUser?.userRole || 'admin'
    };

    const res = await CandidateCuratorService.approveCandidateToGlobal(candidateId, reviewer);
    if (res.success) {
      if (onShowNotification) onShowNotification('Sugestão técnica aprovada e catalogada no acervo oficial com sucesso!', 'success');
      setConversations(prev => [...prev]);
      getGlobalDocuments().then(docs => setAllGlobalDocs(docs));
    } else {
      if (onShowNotification) onShowNotification(res.error || 'Erro ao aprovar candidato.', 'error');
    }
  };

  const handleRejectCandidate = (candidateId: string) => {
    CandidateCuratorService.updateCandidateStatus(candidateId, 'REJECTED', {
      userId: currentUser?.userId || 'usr-default',
      userName: currentUser?.userName || 'Curador Técnico'
    });
    if (onShowNotification) onShowNotification('Sugestão rejeitada e mantida no histórico de curadoria.', 'info');
    setConversations(prev => [...prev]);
  };

  // Start Assisted Diagnosis Flow
  const handleStartAssistedDiagnosisFlow = () => {
    const session = startAssistedDiagnosis(diagEquipType, diagBrand, diagModelCode, diagSymptom);
    setDiagSession(session);
    setActiveMode('assisted_diag');
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-72px)] sm:h-[calc(100vh-80px)] bg-[#121316] text-white overflow-hidden rounded-2xl border border-zinc-800 shadow-2xl relative">
      
      {/* 1. Specialized Mobile-Optimized Header */}
      <SpecialistHeader
        activeMode={activeMode}
        onSelectMode={(mode) => setActiveMode(mode)}
        sessionMemory={activeChat?.sessionMemory}
        guidedSession={activeChat?.guidedSession}
        onClearSession={handleClearSessionMemory}
        onToggleHistory={() => setIsMobileHistoryOpen(!isMobileHistoryOpen)}
        isHistoryOpen={isMobileHistoryOpen}
        conversationsCount={conversations.length}
      />

      {/* 2. Quick Action Chips (Only in Chat mode) */}
      {activeMode === 'chat' && (
        <QuickActionChips
          onSelectPrompt={(prefix) => {
            setInputText(prefix);
          }}
          disabled={isQuerying}
        />
      )}

      {/* 3. Main Workspace Area */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Desktop Sidebar: Conversation List & Quick Prompts */}
        <div className="w-72 lg:w-80 bg-[#16181B] border-r border-zinc-800 flex-col shrink-0 hidden md:flex">
          {/* New Conversation Button */}
          <div className="p-3 border-b border-zinc-800">
            <button
              type="button"
              onClick={handleCreateNewChat}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer min-h-[40px] active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Consulta Técnica</span>
            </button>
          </div>

          {/* Quick Prompts Suggestions */}
          <div className="p-3 border-b border-zinc-800 bg-zinc-900/40">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Sugestões de Bancada</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            </p>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1 scrollbar-none">
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveMode('chat');
                    handleSendQuery(prompt);
                  }}
                  className="w-full text-left p-2 rounded-lg bg-zinc-800/40 hover:bg-indigo-600/20 hover:border-indigo-500/40 border border-zinc-800 text-[11px] text-zinc-300 hover:text-indigo-200 font-medium truncate transition-all cursor-pointer block active:scale-98"
                  title={prompt}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Conversation History List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5 scrollbar-none">
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-wider px-1 pb-1">
              Atendimentos Recentes
            </p>
            {conversations.map((chat) => {
              const isActive = chat.id === activeChat?.id;
              return (
                <div
                  key={chat.id}
                  onClick={() => setActiveChatId(chat.id)}
                  className={`group flex items-center justify-between p-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all border ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-indigo-400' : 'text-zinc-500'}`} />
                    <span className="truncate">{chat.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteChat(chat.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition-opacity cursor-pointer"
                    title="Excluir histórico"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile History Drawer / Slide-Over */}
        {isMobileHistoryOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex flex-col bg-black/80 backdrop-blur-xs">
            <div className="flex-1 bg-[#16181B] flex flex-col max-w-sm w-full border-r border-zinc-800 shadow-2xl p-4 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <span className="font-extrabold text-sm text-white">Histórico de Consultas</span>
                <button
                  type="button"
                  onClick={() => setIsMobileHistoryOpen(false)}
                  className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleCreateNewChat}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 text-white font-extrabold text-xs rounded-xl shadow-md min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Consulta Técnica</span>
              </button>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {conversations.map((chat) => {
                  const isActive = chat.id === activeChat?.id;
                  return (
                    <div
                      key={chat.id}
                      onClick={() => {
                        setActiveChatId(chat.id);
                        setIsMobileHistoryOpen(false);
                      }}
                      className={`flex items-center justify-between p-3 rounded-xl text-xs font-semibold cursor-pointer border ${
                        isActive
                          ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500/40'
                          : 'text-zinc-400 bg-zinc-900/60 border-zinc-800'
                      }`}
                    >
                      <span className="truncate">{chat.title}</span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteChat(chat.id, e)}
                        className="p-1 text-zinc-500 hover:text-rose-400 ml-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex-1" onClick={() => setIsMobileHistoryOpen(false)} />
          </div>
        )}

        {/* Center Main Content Area */}
        <div className="flex-1 flex flex-col bg-[#121316] overflow-hidden min-w-0">
          
          {/* ===================== MODE 1: CHAT RAG ===================== */}
          {activeMode === 'chat' && (
            <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
              
              {/* Active Equipment Context Badge */}
              <EquipmentContextBadge
                sessionMemory={activeChat?.sessionMemory}
                guidedSession={activeChat?.guidedSession}
              />

              {/* Messages Display Stream */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-6 space-y-4 sm:space-y-6 min-w-0">
                {activeChat?.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} w-full min-w-0`}
                    >
                      {/* User Bubble */}
                      {isUser ? (
                        <div className="max-w-[85%] sm:max-w-xl bg-indigo-600 text-white rounded-2xl rounded-tr-none p-3.5 sm:p-4 shadow-lg text-xs sm:text-sm font-medium space-y-2">
                          {msg.attachedImage && (
                            <div className="rounded-xl overflow-hidden border border-indigo-400/40 bg-black/40">
                              <img
                                src={msg.attachedImage}
                                alt="Anexo de Imagem"
                                className="max-w-full max-h-48 object-contain mx-auto"
                              />
                            </div>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed break-words">{msg.text}</p>
                          <span className="text-[10px] text-indigo-200 block text-right font-mono">
                            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ) : (
                        /* Assistant Bubble / Expert Answer Card */
                        <ExpertAnswerCard
                          message={msg}
                          onOpenDocument={handleLaunchDocumentViewer}
                          onSelectOption={handleSelectQuickOption}
                          onSaveToOs={handleSaveDiagnosticToOs}
                          onResetSession={handleResetDiagnosticSession}
                          onApproveCandidate={handleApproveCandidate}
                          onRejectCandidate={handleRejectCandidate}
                          isQuerying={isQuerying}
                        />
                      )}
                    </div>
                  );
                })}

                {/* Querying Loading Indicator */}
                {isQuerying && (
                  <div className="flex items-center gap-3 p-3.5 bg-zinc-900/90 border border-indigo-500/30 rounded-2xl w-fit shadow-lg">
                    <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                    <span className="text-xs text-zinc-300 font-bold">
                      Consultando RAG, OCR de manuais e Knowledge Graph...
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Bar Composer */}
              <ExpertQueryComposer
                inputText={inputText}
                onInputChange={setInputText}
                onSubmit={() => handleSendQuery()}
                selectedImage={selectedImage}
                imageFileName={imageFileName}
                onImageSelect={handleImageSelect}
                onRemoveImage={handleRemoveImage}
                isQuerying={isQuerying}
              />
            </div>
          )}

          {/* ===================== MODE 2: ASSISTED DIAGNOSIS ===================== */}
          {activeMode === 'assisted_diag' && (
            <div className="flex-1 p-3.5 sm:p-6 overflow-y-auto space-y-4">
              <div className="bg-[#18191D] border border-purple-500/30 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/40 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-white">Roteiro Guiado de Diagnóstico</h2>
                    <p className="text-[11px] sm:text-xs text-zinc-400">Roteiro de testes fundamentado na Biblioteca Técnica</p>
                  </div>
                </div>

                {!diagSession ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-zinc-800">
                    <div>
                      <label className="text-xs font-bold text-zinc-400 block mb-1">Tipo de Equipamento</label>
                      <select
                        value={diagEquipType}
                        onChange={(e) => setDiagEquipType(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                      >
                        <option value="Lavadora de Roupas">Lavadora de Roupas</option>
                        <option value="Refrigerador Frost Free">Refrigerador Frost Free</option>
                        <option value="Lava e Seca Inverter">Lava e Seca Inverter</option>
                        <option value="Ar Condicionado Split">Ar Condicionado Split</option>
                        <option value="Placa Eletrônica">Placa Eletrônica / Módulo</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-zinc-400 block mb-1">Marca / Fabricante</label>
                      <input
                        type="text"
                        value={diagBrand}
                        onChange={(e) => setDiagBrand(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-zinc-400 block mb-1">Modelo / Código da Placa</label>
                      <input
                        type="text"
                        value={diagModelCode}
                        onChange={(e) => setDiagModelCode(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-zinc-400 block mb-1">Sintoma Inicial / Código de Erro</label>
                      <input
                        type="text"
                        value={diagSymptom}
                        onChange={(e) => setDiagSymptom(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                      />
                    </div>

                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="button"
                        onClick={handleStartAssistedDiagnosisFlow}
                        className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[44px] active:scale-98"
                      >
                        <Zap className="w-4 h-4" />
                        <span>Iniciar Roteiro Guiado</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 pt-3 border-t border-zinc-800">
                    <div className="flex items-center justify-between p-3 bg-zinc-900 rounded-xl border border-zinc-800">
                      <div>
                        <span className="text-xs font-bold text-purple-300">{diagSession.brand} {diagSession.modelCode}</span>
                        <p className="text-[11px] text-zinc-400">Sintoma: {diagSession.initialSymptom}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDiagSession(null)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Reiniciar
                      </button>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-black uppercase text-zinc-400">Hipóteses Identificadas</h3>
                      {diagSession.possibleCauses.map((cause, idx) => (
                        <div key={idx} className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-zinc-200">{cause.cause}</span>
                            <span className="text-xs font-extrabold text-purple-400">{cause.probabilityPct}%</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">Componente: {cause.component}</p>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveMode('chat');
                        handleSendQuery(`Diagnóstico guiado para ${diagSession.brand} ${diagSession.modelCode}: ${diagSession.initialSymptom}`);
                      }}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer min-h-[44px]"
                    >
                      <span>Abrir no Chat de Diagnóstico Interativo</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================== MODE 3: MULTIMODAL SEARCH ===================== */}
          {activeMode === 'multimodal_search' && (
            <div className="flex-1 p-3.5 sm:p-6 overflow-y-auto space-y-4">
              <div className="bg-[#18191D] border border-emerald-500/30 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-white">Pesquisa Técnica Multimodal</h2>
                    <p className="text-[11px] sm:text-xs text-zinc-400">Consulte diretamente por Marca, Modelo ou Código OEM</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-zinc-800">
                  <div>
                    <label className="text-xs font-bold text-zinc-400 block mb-1">Fabricante</label>
                    <input
                      type="text"
                      placeholder="Ex: Brastemp, Electrolux"
                      value={filterBrand}
                      onChange={(e) => setFilterBrand(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-400 block mb-1">Modelo</label>
                    <input
                      type="text"
                      placeholder="Ex: BWH11A, LAC12"
                      value={filterModel}
                      onChange={(e) => setFilterModel(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-zinc-400 block mb-1">Código OEM / Part Number</label>
                    <input
                      type="text"
                      placeholder="Ex: W10531315"
                      value={filterOemCode}
                      onChange={(e) => setFilterOemCode(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 text-white rounded-xl p-2.5 text-xs focus:outline-hidden min-h-[40px]"
                    />
                  </div>

                  <div className="sm:col-span-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const query = `${filterBrand} ${filterModel} ${filterOemCode}`.trim();
                        if (query) {
                          setActiveMode('chat');
                          handleSendQuery(`Consultar documentação técnica para ${query}`);
                        }
                      }}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer min-h-[44px] active:scale-98"
                    >
                      <Search className="w-4 h-4" />
                      <span>Executar Consulta Multimodal</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== MODE 4: QUALITY INTELLIGENCE ===================== */}
          {activeMode === 'quality_intelligence' && (
            <div className="flex-1 p-3.5 sm:p-6 overflow-y-auto space-y-4">
              <div className="bg-[#18191D] border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                        <span>Qualidade Técnica & Alertas</span>
                      </h2>
                      <p className="text-[11px] sm:text-xs text-zinc-400">
                        Análise de recorrência de falhas e retorno em garantia
                      </p>
                    </div>
                  </div>

                  {/* Time Range Filter */}
                  <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setQualityTimeRange(30)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                        qualityTimeRange === 30 ? 'bg-amber-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      30 Dias
                    </button>
                    <button
                      type="button"
                      onClick={() => setQualityTimeRange(90)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                        qualityTimeRange === 90 ? 'bg-amber-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      90 Dias
                    </button>
                    <button
                      type="button"
                      onClick={() => setQualityTimeRange(0)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                        qualityTimeRange === 0 ? 'bg-amber-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Tudo
                    </button>
                  </div>
                </div>

                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                  <div className="p-3 bg-zinc-900/90 border border-zinc-800 rounded-xl space-y-0.5">
                    <span className="text-[11px] text-zinc-400 font-bold block truncate">Atendimentos</span>
                    <span className="text-xl font-black text-white">{qualitySummary?.completedCases || 0}</span>
                  </div>

                  <div className="p-3 bg-emerald-950/20 border border-emerald-500/20 rounded-xl space-y-0.5">
                    <span className="text-[11px] text-emerald-400 font-bold block truncate">1ª Visita</span>
                    <span className="text-xl font-black text-emerald-300">{qualitySummary?.firstVisitResolutionText || '0%'}</span>
                  </div>

                  <div className="p-3 bg-amber-950/20 border border-amber-500/20 rounded-xl space-y-0.5">
                    <span className="text-[11px] text-amber-400 font-bold block truncate">Garantia</span>
                    <span className="text-xl font-black text-amber-300">{qualitySummary?.returnRateText || '0%'}</span>
                  </div>

                  <div className="p-3 bg-rose-950/20 border border-rose-500/20 rounded-xl space-y-0.5">
                    <span className="text-[11px] text-rose-400 font-bold block truncate">Retrabalho</span>
                    <span className="text-xl font-black text-rose-300">{qualitySummary?.reworkRateText || '0%'}</span>
                  </div>
                </div>
              </div>

              {/* Signals List */}
              {qualitySummary?.signals && qualitySummary.signals.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-black uppercase text-amber-400 tracking-wider">
                    Sinais de Atenção Identificados ({qualitySummary.signals.length})
                  </h3>
                  {qualitySummary.signals.map((sig) => (
                    <div key={sig.id} className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <strong className="text-zinc-100 font-bold">{sig.title}</strong>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/40 text-amber-300 border border-amber-500/30">
                          {sig.frequencyText}
                        </span>
                      </div>
                      <p className="text-zinc-300 text-[11px]">{sig.description}</p>
                      {sig.recommendationText && (
                        <p className="text-amber-300/90 text-[11px] bg-zinc-950 p-2 rounded-lg border border-zinc-850">
                          💡 {sig.recommendationText}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
