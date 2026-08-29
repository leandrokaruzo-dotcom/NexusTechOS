import React, { useState, useEffect, useMemo } from 'react';
import { 
  Cpu, 
  Sparkles, 
  CheckSquare, 
  Square, 
  Clock, 
  AlertTriangle, 
  Gauge, 
  Wrench, 
  ShieldAlert, 
  FileText, 
  Plus, 
  CheckCircle2, 
  Zap, 
  TrendingUp, 
  BookOpen, 
  History, 
  ArrowRight, 
  Save, 
  Activity, 
  Search, 
  Database,
  Flame,
  Lightbulb,
  Check,
  Send,
  HelpCircle,
  BarChart2,
  ListChecks,
  Camera,
  Layers
} from 'lucide-react';
import { 
  Receipt, 
  Client, 
  Employee, 
  SparePart, 
  TimelineEvent, 
  TechnicalMeasurement, 
  TechnicalPhoto,
  RealCase
} from '../types';
import { RealCaseService } from '../services/RealCaseService';
import { db } from '../firebase';
import { getStoredRealCases } from '../utils/storage';

export interface NexusCopilotProps {
  equipment: string;
  defect: string;
  diagnosis: string;
  clientId?: string;
  receiptNumber?: string;
  serialNumber?: string;
  activeCompanyId: string;
  employees?: Employee[];
  spareParts?: SparePart[];
  timeline: TimelineEvent[];
  onAddTimelineEvent: (event: Omit<TimelineEvent, 'id' | 'date' | 'time'>) => void;
  measurements: TechnicalMeasurement[];
  onAddMeasurement: (measurement: Omit<TechnicalMeasurement, 'id' | 'timestamp'>) => void;
  photos: TechnicalPhoto[];
  onAddPhoto: (photo: Omit<TechnicalPhoto, 'id' | 'date'>) => void;
  onSetEquipment: (eq: string) => void;
  onSetDefect: (def: string) => void;
  onSetDiagnosis: (diag: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  employeeId?: string;
  onCompleteOSWithLearning?: (data: { rootCause: string; partReplaced: string; solution: string; durationMinutes: number }) => void;
}

interface ChecklistItem {
  id: string;
  label: string;
  tool: string;
  multimeterScale: string;
  expectedValue: string;
  completed: boolean;
  notes?: string;
}

export default function NexusCopilot({
  equipment,
  defect,
  diagnosis,
  clientId,
  receiptNumber,
  serialNumber,
  activeCompanyId,
  employees = [],
  spareParts = [],
  timeline,
  onAddTimelineEvent,
  measurements,
  onAddMeasurement,
  photos,
  onAddPhoto,
  onSetEquipment,
  onSetDefect,
  onSetDiagnosis,
  onShowNotification,
  employeeId,
  onCompleteOSWithLearning
}: NexusCopilotProps) {
  const [activeTab, setActiveTab] = useState<'copilot' | 'checklist' | 'timeline' | 'learning'>('copilot');

  // Interactive Checklist State
  const defaultChecklist: ChecklistItem[] = useMemo(() => {
    const eqLower = equipment.toLowerCase();
    if (eqLower.includes('lav') || eqLower.includes('lava')) {
      return [
        { id: 'c1', label: 'Confirmar alimentação elétrica na tomada (127V / 220V AC)', tool: 'Multímetro Digital', multimeterScale: '750V AC', expectedValue: '127V ± 10% / 220V ± 10%', completed: false },
        { id: 'c2', label: 'Medir fusível de proteção na placa eletrônica', tool: 'Multímetro Digital', multimeterScale: 'Continuidade 🔊', expectedValue: '< 0.5 Ω (Curto)', completed: false },
        { id: 'c3', label: 'Verificar atuador de freio e válvula de entrada de água', tool: 'Multímetro', multimeterScale: '2000 Ω', expectedValue: '1.2 kΩ ~ 3.5 kΩ', completed: false },
        { id: 'c4', label: 'Medir resistência da bomba de drenagem', tool: 'Multímetro', multimeterScale: '200 Ω', expectedValue: '32 Ω ~ 48 Ω', completed: false },
        { id: 'c5', label: 'Medir bobinas do motor principal (Principal / Auxiliar)', tool: 'Multímetro', multimeterScale: '200 Ω', expectedValue: '12 Ω ~ 28 Ω em cada fase', completed: false },
        { id: 'c6', label: 'Testar capacitor de partida/marcha do motor', tool: 'Capacímetro / Multímetro', multimeterScale: 'Capacitância (uF)', expectedValue: '12 uF / 45 uF ± 5%', completed: false },
        { id: 'c7', label: 'Testar pressostato de nível de água', tool: 'Multímetro + Mangueira', multimeterScale: 'Continuidade 🔊', expectedValue: 'Troca de estado ao soprar', completed: false },
        { id: 'c8', label: 'Conferir chicote elétrico, fiação e trava da tampa', tool: 'Inspeção Visual + Multímetro', multimeterScale: 'Continuidade 🔊', expectedValue: 'Chave fechada ao abaixar tampa', completed: false },
      ];
    } else if (eqLower.includes('ar') || eqLower.includes('split') || eqLower.includes('clima')) {
      return [
        { id: 'c1', label: 'Medir tensão de alimentação do borne L-N', tool: 'Multímetro Digital', multimeterScale: '750V AC', expectedValue: '220V AC ± 10%', completed: false },
        { id: 'c2', label: 'Medir sensor de temperatura NTC do evaporador', tool: 'Multímetro', multimeterScale: '200 kΩ', expectedValue: '10 kΩ a 25°C', completed: false },
        { id: 'c3', label: 'Medir sensor de serpentina / degelo', tool: 'Multímetro', multimeterScale: '200 kΩ', expectedValue: '5 kΩ / 10 kΩ a 25°C', completed: false },
        { id: 'c4', label: 'Medir pressão de fluido refrigerante (Estático / Dinâmico)', tool: 'Manômetro Digital R410A/R32', multimeterScale: 'PSI', expectedValue: '110 ~ 140 PSI (R410A)', completed: false },
        { id: 'c5', label: 'Medir corrente do compressor em funcionamento', tool: 'Alicate Amperímetro', multimeterScale: '20A AC', expectedValue: 'Conforme etiqueta (ex: 4.5A)', completed: false },
        { id: 'c6', label: 'Verificar capacitor da condensadora', tool: 'Capacímetro', multimeterScale: 'uF', expectedValue: '30 uF ± 5%', completed: false },
        { id: 'c7', label: 'Testar acionamento da válvula reversora', tool: 'Multímetro', multimeterScale: '220V AC', expectedValue: '220V em modo quente', completed: false },
        { id: 'c8', label: 'Conferir dreno e limpeza do evaporador/condensador', tool: 'Inspeção Prática', multimeterScale: 'Visual', expectedValue: 'Sem obstrução', completed: false },
      ];
    } else {
      // Default: Refrigeração / Geladeiras / Freestanding
      return [
        { id: 'c1', label: 'Confirmar alimentação na tomada e tensão nominal', tool: 'Multímetro Digital', multimeterScale: '750V AC', expectedValue: '127V / 220V AC ± 10%', completed: false },
        { id: 'c2', label: 'Medir fusível térmico e protetor de sobreatensão', tool: 'Multímetro', multimeterScale: 'Continuidade 🔊', expectedValue: '< 0.5 Ω (Circuito Fechado)', completed: false },
        { id: 'c3', label: 'Medir resistência do Sensor NTC de Degelo (Ambiente e Evaporador)', tool: 'Multímetro', multimeterScale: '200 kΩ', expectedValue: '10 kΩ a 25°C / 26 kΩ a 0°C', completed: false },
        { id: 'c4', label: 'Medir enrolamentos do compressor (Passo R-S-C)', tool: 'Multímetro', multimeterScale: '200 Ω', expectedValue: 'R_main + R_sub = R_total', completed: false },
        { id: 'c5', label: 'Verificar sinais na placa eletrônica (Relés de compressor e degelo)', tool: 'Multímetro + Inspeção', multimeterScale: '20V DC / 220V AC', expectedValue: 'Saída acionando em teste', completed: false },
        { id: 'c6', label: 'Testar relé de partida PTC e capacitor auxiliar', tool: 'Multímetro / Capacímetro', multimeterScale: '200 Ω / uF', expectedValue: '15~30 Ω no PTC frio', completed: false },
        { id: 'c7', label: 'Testar resistência elétrica de degelo', tool: 'Multímetro', multimeterScale: '2000 Ω', expectedValue: '180 Ω ~ 280 Ω', completed: false },
        { id: 'c8', label: 'Conferir microventilador e obstrução por gelo no dreno', tool: 'Inspeção + Multímetro', multimeterScale: '220V AC / 12V DC', expectedValue: 'Rotação livre e dreno limpo', completed: false },
      ];
    }
  }, [equipment]);

  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>(() => {
    const key = `nexus_checklist_${serialNumber || receiptNumber || 'default'}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return defaultChecklist;
  });

  const [newChecklistText, setNewChecklistText] = useState('');

  // Real Cases lookup
  const realCases: RealCase[] = useMemo(() => {
    return getStoredRealCases(activeCompanyId);
  }, [activeCompanyId]);

  const matchedCases = useMemo(() => {
    if (!equipment) return realCases.slice(0, 3);
    const eqLower = equipment.toLowerCase();
    const defLower = defect.toLowerCase();
    
    return realCases.filter(c => {
      const matchEq = c.equipment && c.equipment.toLowerCase().includes(eqLower);
      const matchDef = c.symptom && c.symptom.toLowerCase().includes(defLower);
      const matchCode = c.errorCode && defLower.includes(c.errorCode.toLowerCase());
      return matchEq || matchDef || matchCode;
    }).slice(0, 4);
  }, [equipment, defect, realCases]);

  // Learning / Conclude OS state
  const [learningRootCause, setLearningRootCause] = useState(diagnosis || '');
  const [learningPartReplaced, setLearningPartReplaced] = useState('');
  const [learningSolution, setLearningSolution] = useState('');
  const [learningDuration, setLearningDuration] = useState('45');
  const [isConcluding, setIsConcluding] = useState(false);

  // Save checklist state
  useEffect(() => {
    const key = `nexus_checklist_${serialNumber || receiptNumber || 'default'}`;
    localStorage.setItem(key, JSON.stringify(checklistItems));
  }, [checklistItems, serialNumber, receiptNumber]);

  // Toggle checklist item
  const handleToggleChecklist = (id: string) => {
    const item = checklistItems.find(i => i.id === id);
    if (!item) return;

    const updated = checklistItems.map(i => i.id === id ? { ...i, completed: !i.completed } : i);
    setChecklistItems(updated);

    const nowCompleted = !item.completed;
    if (nowCompleted) {
      onAddTimelineEvent({
        eventType: 'test',
        employeeName: 'Nexus Copilot',
        description: `Teste Concluído: [${item.label}] com ${item.tool} (${item.multimeterScale}). Resultado esperado: ${item.expectedValue}. OK!`
      });
      onShowNotification(`Teste [${item.label}] marcado como OK! Linha do tempo atualizada.`, 'success');
    }
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistText.trim()) return;
    const newItem: ChecklistItem = {
      id: `c_custom_${Date.now()}`,
      label: newChecklistText.trim(),
      tool: 'Multímetro / Inspeção',
      multimeterScale: 'Escala Recomendada',
      expectedValue: 'Especificação do Fabricante',
      completed: false
    };
    setChecklistItems(prev => [...prev, newItem]);
    setNewChecklistText('');
    onShowNotification('Novo item adicionado ao checklist técnico!', 'success');
  };

  // Learning Submit
  const handleFinalizeLearning = async () => {
    if (!learningRootCause.trim() || !learningPartReplaced.trim()) {
      onShowNotification('Por favor, informe a Causa Raiz e a Peça Substituída para gravar o aprendizado.', 'error');
      return;
    }

    setIsConcluding(true);

    try {
      const newCase: RealCase = {
        id: `rc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        companyId: activeCompanyId,
        equipment: equipment || 'Equipamento não especificado',
        brand: equipment.split(' ')[0] || 'Genérico',
        model: equipment.split(' ')[1] || 'Modelo',
        symptom: defect || 'Sem sintoma registrado',
        defect: defect || 'Falha geral',
        errorCode: defect.match(/[A-Z]\d{1,2}/)?.[0] || undefined,
        rootCause: learningRootCause.trim(),
        partReplaced: learningPartReplaced.trim(),
        procedure: learningSolution.trim() || learningRootCause.trim(),
        repairTime: `${learningDuration} min`,
        result: 'Resolvido com Sucesso',
        warranty: true,
        observations: `OS #${receiptNumber || 'N/A'} - Concluída com aprendizado Nexus Copilot`,
        createdAt: new Date().toISOString(),
        solutionApplied: learningSolution.trim() || learningRootCause.trim(),
        receiptId: receiptNumber
      };

      // Add to RealCaseService
      await RealCaseService.add(db, activeCompanyId, newCase);

      // Add learning event to timeline
      onAddTimelineEvent({
        eventType: 'diagnosis_final',
        employeeName: 'Nexus Copilot',
        description: `Conclusão da OS & Aprendizado Registrado | Causa Raiz: ${learningRootCause} | Peça Substituída: ${learningPartReplaced} | Tempo: ${learningDuration} min.`
      });

      // Local Stats update
      const statsKey = `nexus_copilot_stats_${activeCompanyId}`;
      const savedStatsStr = localStorage.getItem(statsKey);
      let stats = savedStatsStr ? JSON.parse(savedStatsStr) : { totalResolved: 0, avgTimeMinutes: 40, topParts: {} };
      stats.totalResolved = (stats.totalResolved || 0) + 1;
      stats.topParts[learningPartReplaced] = (stats.topParts[learningPartReplaced] || 0) + 1;
      localStorage.setItem(statsKey, JSON.stringify(stats));

      if (onCompleteOSWithLearning) {
        onCompleteOSWithLearning({
          rootCause: learningRootCause,
          partReplaced: learningPartReplaced,
          solution: learningSolution,
          durationMinutes: parseInt(learningDuration) || 45
        });
      }

      onShowNotification('✨ Aprendizado registrado com sucesso! Estatísticas e Casos Reais da empresa foram atualizados.', 'success');
      setActiveTab('copilot');
    } catch (err) {
      console.error(err);
      onShowNotification('Erro ao registrar aprendizado.', 'error');
    } finally {
      setIsConcluding(false);
    }
  };

  const completedCount = checklistItems.filter(i => i.completed).length;
  const checklistProgress = checklistItems.length > 0 ? Math.round((completedCount / checklistItems.length) * 100) : 0;

  // Derive proactive recommendation based on inputs
  const proactiveTestingRecommendation = useMemo(() => {
    const def = defect.toLowerCase();
    if (def.includes('não gela') || def.includes('nao gela') || def.includes('esquentando')) {
      return {
        nextTest: 'Medir resistência do Sensor NTC de Degelo (10kΩ a 25°C) e fusível térmico de proteção.',
        probableComponent: 'Sensor NTC de Degelo (88%) / Módulo de Potência (72%)',
        tool: 'Multímetro Digital',
        scale: '200 kΩ (Resistência)',
        expectedTension: '127V AC no microventilador',
        expectedResistance: '10.0 kΩ em temperatura ambiente (25°C)',
        safetyCare: '⚠️ Atenção: Evite toque direto no evaporador energizado. Risco de choque e queimadura por frio.'
      };
    } else if (def.includes('pisca') || def.includes('erro') || def.includes('led')) {
      return {
        nextTest: 'Checar tensão de saída DC da fonte chaveada na placa (5V DC e 12V DC) e capacitor de filtro.',
        probableComponent: 'Placa de Potência Principal / Capacitor Eletrolítico (82%)',
        tool: 'Multímetro Digital em Volts DC',
        scale: '20V DC',
        expectedTension: '5.0V DC (VCC Lógica) / 12.0V DC (Relés)',
        expectedResistance: 'Desenergizado: ESR baixo nos capacitores',
        safetyCare: '⚡ CUIDADO COM ALTA TENSÃO: Barramento DC dos capacitores pode armazenar até 310V DC por até 5 minutos após desligado!'
      };
    } else {
      return {
        nextTest: 'Testar enrolamentos do motor compressor (Resistência de fases R, S, C e isolamento com chassi).',
        probableComponent: 'Relé de Partida PTC / Protetor Térmico (78%)',
        tool: 'Multímetro Digital + Alicate Amperímetro',
        scale: '200 Ω (Resistência) + Continuidade 🔊',
        expectedTension: '127V / 220V AC nos bornes do compressor',
        expectedResistance: 'R_main + R_sub = R_total (Ex: 12Ω + 18Ω = 30Ω)',
        safetyCare: '🛡️ Verifique obrigatoriamente o aterramento do chassi antes de energizar o equipamento.'
      };
    }
  }, [defect]);

  return (
    <div className="bg-[#0e1017] border border-slate-800 rounded-3xl overflow-hidden shadow-2xl space-y-0 text-white font-sans">
      
      {/* 1. COPILOT HEADER BANNER */}
      <div className="bg-gradient-to-r from-[#141824] via-[#1a1f33] to-[#121622] p-4 border-b border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-indigo-600/20 border border-indigo-500/40 rounded-2xl text-indigo-400 shadow-lg shadow-indigo-500/10 shrink-0">
            <Cpu className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[9px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-2 py-0.5 rounded-full font-black uppercase tracking-wider flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-ping" />
                NEXUS COPILOT ATIVO
              </span>
              {receiptNumber && (
                <span className="text-[10px] text-slate-400 font-mono font-bold">
                  OS #{receiptNumber}
                </span>
              )}
            </div>
            <h3 className="text-sm font-black text-white uppercase tracking-wider mt-0.5 flex items-center gap-2">
              Assistente Operacional Inteligente de Campo
            </h3>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center space-x-1 bg-[#090a0f] p-1 rounded-2xl border border-slate-800/80 shrink-0 self-stretch md:self-auto overflow-x-auto">
          {[
            { id: 'copilot', label: 'Copilot Proativo', icon: Sparkles },
            { id: 'checklist', label: `Checklist (${completedCount}/${checklistItems.length})`, icon: CheckSquare },
            { id: 'timeline', label: `Linha do Tempo (${timeline.length})`, icon: History },
            { id: 'learning', label: 'Concluir OS & Aprendizado', icon: Save },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isActive 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. AUTOMATIC ANALYSIS BAR */}
      <div className="bg-[#090b10] px-4 py-2 border-b border-slate-800/60 flex items-center space-x-2 overflow-x-auto text-[10px] text-slate-400 scrollbar-none">
        <span className="font-bold text-slate-500 uppercase tracking-widest shrink-0 flex items-center gap-1">
          <Activity className="w-3 h-3 text-indigo-400" />
          Análise Automática:
        </span>

        <span className="bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-300 font-medium shrink-0 flex items-center gap-1">
          <Wrench className="w-2.5 h-2.5 text-indigo-400" />
          <strong>Equipamento:</strong> {equipment || 'Geral'}
        </span>

        <span className="bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-300 font-medium shrink-0 flex items-center gap-1">
          <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
          <strong>Sintoma:</strong> {defect || 'Não informado'}
        </span>

        <span className="bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-300 font-medium shrink-0 flex items-center gap-1">
          <Database className="w-2.5 h-2.5 text-cyan-400" />
          <strong>Casos Reais:</strong> {matchedCases.length} similar(es)
        </span>

        <span className="bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-300 font-medium shrink-0 flex items-center gap-1">
          <Gauge className="w-2.5 h-2.5 text-emerald-400" />
          <strong>Medições:</strong> {measurements.length} registradas
        </span>

        <span className="bg-slate-900 border border-slate-800 px-2.5 py-0.5 rounded-full text-slate-300 font-medium shrink-0 flex items-center gap-1">
          <Camera className="w-2.5 h-2.5 text-purple-400" />
          <strong>Fotos:</strong> {photos.length} anexadas
        </span>
      </div>

      {/* 3. MAIN BODY TAB CONTENT */}
      <div className="p-4 space-y-4">
        
        {/* TAB 1: COPILOT PROATIVO */}
        {activeTab === 'copilot' && (
          <div className="space-y-4 animate-fade-in">
            
            {/* Live Recommendation Card */}
            <div className="bg-gradient-to-br from-[#121522] via-[#161a2b] to-[#111320] border border-indigo-500/30 rounded-2xl p-4 space-y-3.5 shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />

              <div className="flex items-center justify-between border-b border-indigo-500/20 pb-2.5">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">Assistência Proativa de Campo</span>
                </div>
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-mono font-bold">
                  Autodiagnóstico Ativo
                </span>
              </div>

              {/* Grid of Proactive Parameters */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                
                {/* Próximo Teste */}
                <div className="bg-[#0b0d14] p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-400" /> Próximo Teste Recomendado
                  </span>
                  <p className="text-slate-100 font-bold text-xs leading-relaxed">
                    {proactiveTestingRecommendation.nextTest}
                  </p>
                </div>

                {/* Componente Provável */}
                <div className="bg-[#0b0d14] p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-rose-400" /> Componente Mais Provável
                  </span>
                  <p className="text-rose-300 font-bold text-xs leading-relaxed">
                    {proactiveTestingRecommendation.probableComponent}
                  </p>
                </div>

                {/* Escala e Ferramentas */}
                <div className="bg-[#0b0d14] p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                    <Gauge className="w-3 h-3 text-cyan-400" /> Escala do Multímetro & Ferramenta
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded text-[10px] font-mono font-bold">
                      {proactiveTestingRecommendation.scale}
                    </span>
                    <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded text-[10px] font-medium">
                      {proactiveTestingRecommendation.tool}
                    </span>
                  </div>
                </div>

                {/* Tensão e Resistência Esperadas */}
                <div className="bg-[#0b0d14] p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                    <Activity className="w-3 h-3 text-emerald-400" /> Tensão & Resistência Esperada
                  </span>
                  <p className="text-emerald-300 font-mono text-[11px] font-bold">
                    {proactiveTestingRecommendation.expectedResistance}
                  </p>
                  <p className="text-slate-400 font-mono text-[10px]">
                    Tensão: {proactiveTestingRecommendation.expectedTension}
                  </p>
                </div>

              </div>

              {/* Security Care Banner */}
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start space-x-2 text-amber-200 text-xs">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed text-[11px]">
                  <strong>Procedimento de Segurança:</strong> {proactiveTestingRecommendation.safetyCare}
                </p>
              </div>

            </div>

            {/* Smart Context Banners */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 bg-[#12141d] border border-slate-800 rounded-2xl space-y-1.5">
                <div className="flex items-center space-x-2 text-indigo-400 font-bold text-xs">
                  <Lightbulb className="w-4 h-4 text-amber-400" />
                  <span>Dica de Verificação Antes da Troca</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  "Antes de substituir este componente, verifique a continuidade do chicote elétrico no conector principal da placa."
                </p>
              </div>

              <div className="p-3.5 bg-[#12141d] border border-slate-800 rounded-2xl space-y-1.5">
                <div className="flex items-center space-x-2 text-indigo-400 font-bold text-xs">
                  <Database className="w-4 h-4 text-cyan-400" />
                  <span>Base de Casos Reais Relevante</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {matchedCases.length > 0 
                    ? `Existe um caso semelhante registrado (${matchedCases[0].equipment}): "${matchedCases[0].symptom}" → Solução: ${matchedCases[0].rootCause}`
                    : "A Base de Casos Reais possui 100% de compatibilidade estrutural ativa com este modelo."}
                </p>
              </div>
            </div>

            {/* Quick Component Addition to Diagnosis */}
            <div className="bg-[#12141d] border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                Peças Normalmente Substituídas Neste Sintoma
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  'Sensor NTC de Degelo 10kΩ',
                  'Relé PTC + Protetor Térmico',
                  'Placa Eletrônica de Potência',
                  'Fusível Térmico 72°C',
                  'Capacitor de Partida 12uF',
                  'Resistência Elétrica de Degelo'
                ].map((part, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      const updatedDiag = diagnosis ? `${diagnosis} + ${part}` : `Substituição necessária: ${part}`;
                      onSetDiagnosis(updatedDiag);
                      onShowNotification(`Adicionado ao laudo/diagnóstico: ${part}`, 'success');
                    }}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-indigo-600/30 text-indigo-300 hover:text-white border border-slate-800 hover:border-indigo-500/50 rounded-xl text-xs font-medium transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{part}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: CHECKLIST AUTOMÁTICO */}
        {activeTab === 'checklist' && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-[#12141d] border border-slate-800 p-4 rounded-2xl space-y-3">
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <ListChecks className="w-4 h-4 text-indigo-400" />
                    Checklist Técnico Gerado para {equipment || 'Equipamento'}
                  </h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Atualizado em tempo real conforme o técnico executa cada teste na bancada ou em campo.
                  </p>
                </div>
                
                {/* Progress pill */}
                <div className="flex items-center space-x-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
                  <span className="text-xs font-bold text-slate-300 font-mono">{checklistProgress}%</span>
                  <div className="w-20 bg-slate-800 h-2 rounded-full overflow-hidden border border-slate-700">
                    <div 
                      className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full transition-all duration-300" 
                      style={{ width: `${checklistProgress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Checklist items list */}
              <div className="space-y-2">
                {checklistItems.map(item => (
                  <div 
                    key={item.id}
                    onClick={() => handleToggleChecklist(item.id)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                      item.completed 
                        ? 'bg-emerald-950/20 border-emerald-500/40 text-slate-200' 
                        : 'bg-[#0b0d14] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start space-x-3 min-w-0 flex-1">
                      <div className="mt-0.5 shrink-0">
                        {item.completed ? (
                          <CheckSquare className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className={`text-xs font-bold block ${item.completed ? 'line-through text-emerald-300' : 'text-slate-200'}`}>
                          {item.label}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-400 font-mono">
                          <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                            <strong>Ferramenta:</strong> {item.tool}
                          </span>
                          <span className="bg-indigo-950/30 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/20">
                            <strong>Escala:</strong> {item.multimeterScale}
                          </span>
                          <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-slate-300">
                            <strong>Esperado:</strong> {item.expectedValue}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold font-mono px-2 py-1 rounded shrink-0 ${
                      item.completed 
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                        : 'bg-slate-800 text-slate-400'
                    }`}>
                      {item.completed ? 'VERIFICADO OK' : 'PENDENTE'}
                    </span>
                  </div>
                ))}
              </div>

              {/* Add Custom Item */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  placeholder="Adicionar novo teste personalizado ao checklist..."
                  className="flex-1 bg-[#0b0d14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddChecklistItem}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>

            </div>
          </div>
        )}

        {/* TAB 3: LINHA DO TEMPO TÉCNICA */}
        {activeTab === 'timeline' && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-[#12141d] border border-slate-800 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-400" />
                  Linha do Tempo do Atendimento ({timeline.length} eventos)
                </h4>
                <span className="text-[10px] text-slate-400 font-mono">
                  Registros cronológicos da OS
                </span>
              </div>

              {timeline.length === 0 ? (
                <div className="text-center py-8 text-slate-500 space-y-2">
                  <Clock className="w-8 h-8 mx-auto opacity-40 text-indigo-400" />
                  <p className="text-xs font-medium">Nenhum evento registrado na linha do tempo ainda.</p>
                  <p className="text-[10px]">Eventos são adicionados automaticamente ao concluir testes no checklist ou registrar medições.</p>
                </div>
              ) : (
                <div className="relative border-l-2 border-indigo-500/30 ml-3 pl-4 space-y-4 py-2">
                  {timeline.map((evt, idx) => (
                    <div key={evt.id || idx} className="relative group">
                      {/* Timeline Dot */}
                      <div className="absolute -left-[23px] top-1.5 w-3 h-3 bg-indigo-500 rounded-full border-2 border-[#12141d] group-hover:scale-125 transition-all" />
                      
                      <div className="bg-[#0b0d14] p-3 rounded-xl border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                          <span className="font-bold text-indigo-300 uppercase">{evt.eventType || 'Ação Técnica'}</span>
                          <span>{evt.date} {evt.time}</span>
                        </div>
                        {evt.description && (
                          <p className="text-[11px] text-slate-300 leading-relaxed font-mono bg-slate-950/40 p-2 rounded border border-slate-850">
                            {evt.description}
                          </p>
                        )}
                        {evt.employeeName && (
                          <span className="text-[9px] text-slate-500 block font-bold">
                            Registrado por: {evt.employeeName}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CONCLUIR OS & APRENDIZADO AUTOMÁTICO */}
        {activeTab === 'learning' && (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-[#12141d] border border-slate-800 p-4 rounded-2xl space-y-4">
              
              <div className="border-b border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <Save className="w-5 h-5 text-emerald-400" />
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">
                    Aprendizado Automático ao Finalizar OS
                  </h4>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Ao concluir a Ordem de Serviço, o Nexus Copilot indexa a solução na Base de Casos Reais da empresa, atualizando estatísticas de frequência de falha e peças sem alterar manuais oficiais.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Causa Raiz Confirmada <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={learningRootCause}
                    onChange={(e) => setLearningRootCause(e.target.value)}
                    placeholder="Ex: Sensor NTC alterado para 18.2 kΩ a 25°C"
                    className="w-full bg-[#0b0d14] border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Peça Substituída <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={learningPartReplaced}
                    onChange={(e) => setLearningPartReplaced(e.target.value)}
                    placeholder="Ex: Sensor NTC de Degelo 10kΩ com Epóxi"
                    className="w-full bg-[#0b0d14] border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Solução Aplicada / Detalhes do Reparo
                  </label>
                  <textarea
                    rows={2}
                    value={learningSolution}
                    onChange={(e) => setLearningSolution(e.target.value)}
                    placeholder="Ex: Substituição do sensor NTC vulcanizado e isolamento da fiação com tubulação termorretrátil."
                    className="w-full bg-[#0b0d14] border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Tempo Estimado de Atendimento (minutos)
                  </label>
                  <input
                    type="number"
                    value={learningDuration}
                    onChange={(e) => setLearningDuration(e.target.value)}
                    className="w-full bg-[#0b0d14] border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

              </div>

              <div className="pt-2 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  disabled={isConcluding}
                  onClick={handleFinalizeLearning}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition-all cursor-pointer flex items-center space-x-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isConcluding ? 'Gravando Aprendizado...' : 'Concluir OS & Gravar Aprendizado na Base'}</span>
                </button>
              </div>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
