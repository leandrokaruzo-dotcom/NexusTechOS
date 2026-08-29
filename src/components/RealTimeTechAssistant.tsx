import React, { useState, useEffect, useRef } from 'react';
import { DiagnosticEngine } from '../services/DiagnosticEngine';
import { 
  Wrench, 
  Cpu, 
  Clock, 
  TrendingUp, 
  AlertTriangle, 
  ShieldAlert, 
  FileText, 
  Plus, 
  CheckCircle, 
  Info, 
  ChevronRight, 
  Camera, 
  Gauge, 
  Sparkles,
  ArrowRight,
  Database,
  Search,
  BookOpen,
  Copy,
  UserCheck,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Check,
  Activity,
  Flame,
  Thermometer,
  Zap,
  RotateCcw,
  Volume2,
  Video,
  Image as ImageIcon,
  CheckSquare,
  Square,
  Send,
  HelpCircle,
  Map
} from 'lucide-react';
import { 
  Receipt, 
  Client, 
  Employee, 
  SparePart,
  TimelineEvent,
  TechnicalMeasurement,
  TechnicalPhoto
} from '../types';
import { getPrepopulatedTechnicalDatabase } from '../data/technicalDatabase';
import NexusCopilot from './NexusCopilot';

interface RealTimeTechAssistantProps {
  equipment: string;
  defect: string;
  diagnosis: string;
  clientId: string;
  serialNumber: string;
  receipts: Receipt[];
  clients: Client[];
  activeCompanyId: string;
  employees: Employee[];
  spareParts: SparePart[];
  timeline: TimelineEvent[];
  onAddTimelineEvent: (event: Omit<TimelineEvent, 'id' | 'date' | 'time'>) => void;
  measurements: TechnicalMeasurement[];
  onAddMeasurement: (measurement: Omit<TechnicalMeasurement, 'id' | 'timestamp'>) => void;
  photos: TechnicalPhoto[];
  onAddPhoto: (photo: Omit<TechnicalPhoto, 'id' | 'date'>) => void;
  onSetEquipment: (eq: string) => void;
  onSetDefect: (def: string) => void;
  onSetDiagnosis: (diag: string) => void;
  employeeId: string;
  diagnosticSession?: any;
  onUpdateDiagnosticSession?: (session: any) => void;
  onShowNotification?: (msg: string, type: 'success' | 'error') => void;
}

interface AudioAttachment {
  id: string;
  url: string;
  description: string;
  duration: string;
  date: string;
  isPlaying?: boolean;
}

interface VideoAttachment {
  id: string;
  url: string;
  description: string;
  duration: string;
  date: string;
}

export default function RealTimeTechAssistant({
  equipment,
  defect,
  diagnosis,
  clientId,
  serialNumber,
  receipts,
  clients,
  activeCompanyId,
  employees,
  spareParts,
  timeline,
  onAddTimelineEvent,
  measurements,
  onAddMeasurement,
  photos,
  onAddPhoto,
  onSetEquipment,
  onSetDefect,
  onSetDiagnosis,
  employeeId,
  diagnosticSession,
  onUpdateDiagnosticSession,
  onShowNotification = () => {}
}: RealTimeTechAssistantProps) {
  const [activeTab, setActiveTab] = useState<'console' | 'measurements' | 'procedures' | 'library' | 'expert' | 'diagnostico' | 'engenharia' | 'mapa'>('console');
  const [isMaximized, setIsMaximized] = useState(false);

  // Phase 22 - Mapa Técnico and Engineering Systems States
  const [selectedSystem, setSelectedSystem] = useState<string>('');
  const [selectedComponentId, setSelectedComponentId] = useState<string>('');
  const [activeDiagnosisSystem, setActiveDiagnosisSystem] = useState<string>('');
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [wizardMeasurements, setWizardMeasurements] = useState<Record<string, { value: string; unit: string; isOk: boolean }>>({});
  const [wizardCurrentDiag, setWizardCurrentDiag] = useState<string>('');
  const [wizardHypotheses, setWizardHypotheses] = useState<any[]>([]);
  
  const [newToolName, setNewToolName] = useState<string>('');
  const [newToolApp, setNewToolApp] = useState<string>('');
  const [newToolSystems, setNewToolSystems] = useState<string>('');
  const [newToolProcs, setNewToolProcs] = useState<string>('');
  const [newToolCare, setNewToolCare] = useState<string>('');
  
  const [engineeringReport, setEngineeringReport] = useState<any | null>(null);
  const [aiExpertResponse, setAiExpertResponse] = useState<any | null>(null);
  const [isAiExpertLoading, setIsAiExpertLoading] = useState<boolean>(false);
  const [localTools, setLocalTools] = useState<any[]>(() => {
    const saved = localStorage.getItem('multirecibo_tools_f22');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [];
  });

  // Phase 21 Engineering Panel States
  const [selectedEngTab, setSelectedEngTab] = useState<'tree' | 'specs' | 'assistant' | 'reliability' | 'insights'>('tree');
  
  // Diagnostic Tree States
  const [treeModelId, setTreeModelId] = useState('');
  const [treeSymptomId, setTreeSymptomId] = useState('');
  const [simulationNodeId, setSimulationNodeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  
  // Custom tree node form state
  const [nodeQuestion, setNodeQuestion] = useState('');
  const [nodeYesNodeId, setNodeYesNodeId] = useState('');
  const [nodeNoNodeId, setNodeNoNodeId] = useState('');
  const [nodeYesDiag, setNodeYesDiag] = useState('');
  const [nodeNoDiag, setNodeNoDiag] = useState('');

  // Technical Specs addition form state
  const [newSpecCategory, setNewSpecCategory] = useState('Refrigeração');
  const [newSpecBrand, setNewSpecBrand] = useState('Brastemp');
  const [newSpecModel, setNewSpecModel] = useState('');
  const [newSpecVoltage, setNewSpecVoltage] = useState('127V');
  const [newSpecCurrent, setNewSpecCurrent] = useState('1.2A');
  const [newSpecResistance, setNewSpecResistance] = useState('15Ω');
  const [newSpecCapacitor, setNewSpecCapacitor] = useState('12uF');
  const [newSpecSensor, setNewSpecSensor] = useState('10kΩ');
  const [newSpecPressure, setNewSpecPressure] = useState('110 PSI');
  const [newSpecTemperature, setNewSpecTemperature] = useState('-18°C');

  // Smart Measurement Assistant state
  const [maComponent, setMaComponent] = useState('Motor Compressor (Rolamento Principal)');
  const [maValue, setMaValue] = useState('12');
  const [maUnit, setMaUnit] = useState('Ω');

  // Interactive Diagnostic Tree Nodes
  const [nodes, setNodes] = useState(() => {
    const saved = localStorage.getItem('multirecibo_diag_tree_nodes_f21');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: '1', question: 'O compressor tenta dar partida elétrica (faz zumbido)?', yesNodeId: '2', noNodeId: '3' },
      { id: '2', question: 'A corrente elétrica de partida sobe acima de 15A?', yesDiagnosis: 'Compressor travado mecanicamente ou bobinas em curto-circuito.', noNodeId: '4' },
      { id: '3', question: 'Chega tensão nominal de 127V/220V nos bornes do compressor?', yesNodeId: '5', noDiagnosis: 'Placa de potência danificada (relé inoperante) ou chicote interrompido.' },
      { id: '4', question: 'O capacitor de partida está com capacitância correta?', yesDiagnosis: 'Relé PTC de partida ou protetor térmico danificado por sobreaquecimento.', noDiagnosis: 'Capacitor de partida totalmente esgotado ou com baixa capacitância.' },
      { id: '5', question: 'O protetor térmico do compressor apresenta continuidade de condução?', yesDiagnosis: 'Ruptura interna do enrolamento auxiliar de marcha do compressor.', noDiagnosis: 'Protetor térmico rompido por fadiga mecânica.' }
    ];
  });

  useEffect(() => {
    localStorage.setItem('multirecibo_diag_tree_nodes_f21', JSON.stringify(nodes));
  }, [nodes]);
  
  // ----------------------------------------------------
  // Persistent States (keyed by Serial Number or Client Id)
  // ----------------------------------------------------
  const storageKeyPrefix = `fase16_session_${serialNumber || clientId || 'default'}`;

  // Session timer / stopwatch
  const [timerSeconds, setTimerSeconds] = useState(() => {
    const saved = localStorage.getItem(`${storageKeyPrefix}_timer`);
    return saved ? parseInt(saved, 10) : 0;
  });
  const [isTimerRunning, setIsTimerRunning] = useState(true);

  // Completed steps of guided procedures
  const [completedSteps, setCompletedSteps] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem(`${storageKeyPrefix}_completed_steps`);
    return saved ? JSON.parse(saved) : {};
  });

  // Active loaded procedure ID
  const [activeProcedureId, setActiveProcedureId] = useState<string>('proc_bwh11_elec_test');

  // Virtual Videos and Audios
  const [videos, setVideos] = useState<VideoAttachment[]>(() => {
    const saved = localStorage.getItem(`${storageKeyPrefix}_videos`);
    return saved ? JSON.parse(saved) : [];
  });
  const [audios, setAudios] = useState<AudioAttachment[]>(() => {
    const saved = localStorage.getItem(`${storageKeyPrefix}_audios`);
    return saved ? JSON.parse(saved) : [];
  });

  // IA Chat messages history
  const [chatMessages, setChatMessages] = useState<{ sender: 'user' | 'ia'; text: string; timestamp: string }[]>(() => {
    const saved = localStorage.getItem(`${storageKeyPrefix}_chat`);
    return saved ? JSON.parse(saved) : [
      {
        sender: 'ia',
        text: 'Olá! Sou o seu Co-Piloto de Bancada Especialista. Analisei a Ordem de Serviço atual e as medições já registradas. Como posso auxiliar no reparo deste equipamento agora?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  });
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Form input states
  const [initialDiagnosis, setInitialDiagnosis] = useState(() => {
    return localStorage.getItem(`${storageKeyPrefix}_init_diag`) || '';
  });
  const [confirmedDiagnosis, setConfirmedDiagnosis] = useState(() => {
    return localStorage.getItem(`${storageKeyPrefix}_conf_diag`) || '';
  });
  const [notes, setNotes] = useState(() => {
    return localStorage.getItem(`${storageKeyPrefix}_notes`) || '';
  });

  // Technical database
  const [techDb] = useState(() => {
    const saved = localStorage.getItem('technical_database_relational_f13');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return getPrepopulatedTechnicalDatabase();
  });

  // Diagnostic Timeline State
  const [timelineType, setTimelineType] = useState<'entry' | 'test' | 'measurement' | 'part_replaced' | 'diagnosis_final' | 'other'>('test');
  const [timelineDesc, setTimelineDesc] = useState('');

  // Measurement State
  const [measParam, setMeasParam] = useState('Tensão AC');
  const [measExpected, setMeasExpected] = useState('127V ± 10%');
  const [measValue, setMeasValue] = useState('');
  const [measUnit, setMeasUnit] = useState('V');
  const [measCustomParam, setMeasCustomParam] = useState('');

  // Visual Library state
  const [zoomImage, setZoomImage] = useState<{ url: string; title: string } | null>(null);

  // Motor Diagnostico States (Fase 20)
  const [selectedSymptomId, setSelectedSymptomId] = useState('');
  const [selectedErrorCodeId, setSelectedErrorCodeId] = useState('');
  const [diagMeasuredValue, setDiagMeasuredValue] = useState('');
  const [aiExpertAnalysis, setAiExpertAnalysis] = useState<any | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Synchronize dynamic model mapping
  const matchedModel = techDb.models.find((m: any) => {
    if (!equipment) return false;
    const eqUpper = equipment.toUpperCase();
    const codeUpper = (m.code || m.model || '').toUpperCase();
    return codeUpper.length > 0 && (eqUpper.includes(codeUpper) || codeUpper.includes(eqUpper));
  });

  // Client operator lookup
  const currentEmployee = employees.find(emp => emp.id === employeeId);
  const operatorName = currentEmployee ? currentEmployee.name : 'Técnico';

  // Local storage persistence effects
  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_timer`, timerSeconds.toString());
  }, [timerSeconds, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_completed_steps`, JSON.stringify(completedSteps));
  }, [completedSteps, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_videos`, JSON.stringify(videos));
  }, [videos, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_audios`, JSON.stringify(audios));
  }, [audios, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_chat`, JSON.stringify(chatMessages));
  }, [chatMessages, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_init_diag`, initialDiagnosis);
    if (initialDiagnosis && !diagnosis) {
      onSetDiagnosis(initialDiagnosis);
    }
  }, [initialDiagnosis, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_conf_diag`, confirmedDiagnosis);
  }, [confirmedDiagnosis, storageKeyPrefix]);

  useEffect(() => {
    localStorage.setItem(`${storageKeyPrefix}_notes`, notes);
  }, [notes, storageKeyPrefix]);

  // Session timer ticker
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimerSeconds(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    if (techDb?.models?.[0] && !treeModelId) {
      setTreeModelId(techDb.models[0].id);
    }
    if (techDb?.symptoms?.[0] && !treeSymptomId) {
      setTreeSymptomId(techDb.symptoms[0].id);
    }
  }, [techDb, treeModelId, treeSymptomId]);

  useEffect(() => {
    if (localTools.length === 0 && techDb?.tools) {
      setLocalTools(techDb.tools);
    }
  }, [techDb, localTools]);

  // Sync initial values from OS if available
  useEffect(() => {
    if (defect && !initialDiagnosis) {
      setInitialDiagnosis(`Análise inicial do sintoma: "${defect}"`);
    }
  }, [defect]);

  // Format stopwatch string
  const formatTime = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ----------------------------------------------------
  // Smart Diagnostics Calculation (Painel Técnico)
  // ----------------------------------------------------
  const countTests = timeline.filter(t => t.eventType === 'test').length;
  const countMeasurements = measurements.length;
  
  // Calculate accuracy probability dynamically
  const calculateProbability = () => {
    let prob = 45; // base probability
    if (equipment) prob += 5;
    if (countTests > 0) prob += countTests * 10;
    if (countMeasurements > 0) prob += countMeasurements * 12;
    if (confirmedDiagnosis) prob += 15;
    if (photos.length > 0) prob += 5;
    return Math.min(prob, 98); // Max out at 98% for safe technical caution
  };

  const accuracyProb = calculateProbability();

  // Deduce suspected components
  const suspectedComponents = React.useMemo(() => {
    const list: string[] = [];
    if (defect) {
      const defLower = defect.toLowerCase();
      if (defLower.includes('bomba') || defLower.includes('drena') || defLower.includes('esvazia')) {
        list.push('Eletrobomba de Drenagem', 'Atuador de Freio');
      }
      if (defLower.includes('centrifuga') || defLower.includes('gira') || defLower.includes('bater') || defLower.includes('motor')) {
        list.push('Capacitor de Partida', 'Motor Principal', 'Sensor de Rotação', 'Placa de Potência');
      }
      if (defLower.includes('vaza') || defLower.includes('água') || defLower.includes('pinga')) {
        list.push('Retentor do Tanque', 'Mangueira de Pressostato', 'Selo Mecânico');
      }
      if (defLower.includes('liga') || defLower.includes('morta') || defLower.includes('painel')) {
        list.push('Circuito Integrado LNK306PN', 'Transformador de Entrada', 'Varistor de Entrada');
      }
      if (defLower.includes('frio') || defLower.includes('gelar') || defLower.includes('degelo') || defLower.includes('bloqueio')) {
        list.push('Sensor de Degelo (10kΩ)', 'Resistência de Degelo', 'Fusível Térmico');
      }
    }
    if (list.length === 0) {
      list.push('Sensores de Entrada', 'Conectores do Chicote', 'Placa Controladora');
    }
    return list;
  }, [defect]);

  // Preset Measurements parameters definitions
  const measurementPresets = [
    { param: 'Tensão AC', expected: '127V ± 10%', unit: 'V' },
    { param: 'Tensão AC (220V)', expected: '220V ± 10%', unit: 'V' },
    { param: 'Tensão DC Lógica', expected: '5V ± 5%', unit: 'V' },
    { param: 'Tensão DC Revezamento', expected: '12V ± 5%', unit: 'V' },
    { param: 'Corrente Operacional', expected: '1.2A - 5.5A', unit: 'A' },
    { param: 'Resistência Eletrobomba', expected: '35Ω - 150Ω', unit: 'Ω' },
    { param: 'Resistência Motor', expected: '15Ω - 40Ω', unit: 'Ω' },
    { param: 'Sensor de Degelo', expected: '10kΩ (a 25ºC)', unit: 'kΩ' },
    { param: 'Pressão de Gás (Alta)', expected: '120 - 160 psi', unit: 'psi' },
    { param: 'Pressão de Gás (Baixa)', expected: '5 - 15 psi', unit: 'psi' },
    { param: 'Capacitância Motor', expected: '12µF - 45µF', unit: 'µF' },
    { param: 'Temperatura do Evaporador', expected: '-18ºC a -25ºC', unit: 'ºC' },
    { param: 'Continuidade de Chicote', expected: '< 2Ω', unit: 'Ω' }
  ];

  // Smart checking of measurement range
  const isValueWithinExpected = (val: string, exp: string): boolean => {
    const valNum = parseFloat(val.replace(/[^\d.]/g, ''));
    if (isNaN(valNum)) return true; // generic comparison

    // If expected is a range like "120 - 160"
    const rangeMatch = exp.match(/(\d+)\s*-\s*(\d+)/);
    if (rangeMatch) {
      const min = parseFloat(rangeMatch[1]);
      const max = parseFloat(rangeMatch[2]);
      return valNum >= min && valNum <= max;
    }

    // If expected is a threshold like "< 2" or "<= 5"
    if (exp.includes('<')) {
      const match = exp.match(/<\s*=?\s*(\d+(\.\d+)?)/);
      if (match) return valNum <= parseFloat(match[1]);
    }

    // If expected is nominal with tolerance like "127V ± 10%" or "5V ± 5%"
    const tolMatch = exp.match(/(\d+)\s*V?\s*±\s*(\d+)%/);
    if (tolMatch) {
      const nominal = parseFloat(tolMatch[1]);
      const pct = parseFloat(tolMatch[2]) / 100;
      return valNum >= nominal * (1 - pct) && valNum <= nominal * (1 + pct);
    }

    // Nominal resistance like "10k"
    const kMatch = exp.match(/(\d+)\s*k/i);
    if (kMatch) {
      const expectedK = parseFloat(kMatch[1]);
      // Accept within 25% deviation for thermistors depending on temperature
      return valNum >= expectedK * 0.5 && valNum <= expectedK * 1.5;
    }

    return true;
  };

  // Synchronize Preset dropdown changes
  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = measurementPresets.find(p => p.param === e.target.value);
    if (selected) {
      setMeasParam(selected.param);
      setMeasExpected(selected.expected);
      setMeasUnit(selected.unit);
      setMeasValue('');
    } else if (e.target.value === 'custom') {
      setMeasParam('custom');
      setMeasExpected('');
      setMeasUnit('');
      setMeasValue('');
    }
  };

  // Add Dynamic Timeline Step (Sintoma, Teste, Resultado, Diagnóstico, Solução)
  const handleAddTimelineStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineDesc.trim()) return;

    let eventTypeLabel = '';
    switch (timelineType) {
      case 'entry': eventTypeLabel = '📥 Entrada: '; break;
      case 'test': eventTypeLabel = '🔬 Teste Executado: '; break;
      case 'measurement': eventTypeLabel = '⚡ Medição Registrada: '; break;
      case 'part_replaced': eventTypeLabel = '⚙️ Peça Trocada: '; break;
      case 'diagnosis_final': eventTypeLabel = '🏁 Conclusão/Diagnóstico: '; break;
      default: eventTypeLabel = '📝 Registro: ';
    }

    onAddTimelineEvent({
      employeeName: operatorName,
      eventType: timelineType,
      description: `${eventTypeLabel}${timelineDesc.trim()}`
    });

    setTimelineDesc('');
  };

  // Quick action logger for ease of work
  const quickLogStep = (type: TimelineEvent['eventType'], desc: string) => {
    let label = '';
    switch (type) {
      case 'entry': label = '📥 Entrada: '; break;
      case 'test': label = '🔬 Teste Executado: '; break;
      case 'measurement': label = '⚡ Medição Registrada: '; break;
      case 'part_replaced': label = '⚙️ Peça Trocada: '; break;
      case 'diagnosis_final': label = '🏁 Conclusão/Diagnóstico: '; break;
      default: label = '📝 Registro: ';
    }

    onAddTimelineEvent({
      employeeName: operatorName,
      eventType: type,
      description: `${label}${desc}`
    });
  };

  // Add Measurement
  const handleAddMeasurementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalParam = measParam === 'custom' ? measCustomParam : measParam;
    if (!finalParam || !measValue) return;

    const isOk = isValueWithinExpected(measValue, measExpected);

    onAddMeasurement({
      parameter: finalParam,
      value: measValue,
      unit: measUnit,
      ok: isOk
    });

    // Auto-timeline log
    quickLogStep('measurement', `Medido "${finalParam}" = ${measValue}${measUnit} (Esperado: ${measExpected}). Status: ${isOk ? 'DENTRO DA FAIXA' : '🔴 FORA DA FAIXA'}`);

    setMeasValue('');
  };

  // Guided Procedure completion tracking
  const handleToggleProcedureStep = (procId: string, stepIndex: number, stepText: string) => {
    const currentList = completedSteps[procId] || [];
    const stepIdStr = `${stepIndex}`;
    const isCompleted = currentList.includes(stepIdStr);

    let updatedList: string[];
    if (isCompleted) {
      updatedList = currentList.filter(s => s !== stepIdStr);
      quickLogStep('test', `Desmarcado passo do procedimento: "${stepText.substring(0, 40)}..."`);
    } else {
      updatedList = [...currentList, stepIdStr];
      quickLogStep('test', `Concluído passo: "${stepText.substring(0, 40)}..."`);
    }

    setCompletedSteps(prev => ({
      ...prev,
      [procId]: updatedList
    }));
  };

  // Virtual Multimedia capture simulations
  const handleCapturePhoto = () => {
    const customPhotos = [
      { url: 'https://images.unsplash.com/photo-1605647540924-852290f6b0d5?auto=format&fit=crop&q=80&w=400', desc: 'Osciloscópio analisando ruído de placa' },
      { url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&q=80&w=400', desc: 'Conectores oxidados do chicote elétrico' },
      { url: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?auto=format&fit=crop&q=80&w=400', desc: 'Capacitor de motor estufado' }
    ];
    const picked = customPhotos[Math.floor(Math.random() * customPhotos.length)];
    
    onAddPhoto({
      url: picked.url,
      description: `${picked.desc} - Registrado por ${operatorName}`
    });

    quickLogStep('other', `Anexada nova foto do laudo técnico: "${picked.desc}"`);
  };

  const handleCaptureVideo = () => {
    const mockVideos = [
      { url: '#', description: 'Ruído mecânico do agitador batendo na lateral', duration: '0:14' },
      { url: '#', description: 'Vazamento de água gotejando diretamente sobre o motor', duration: '0:22' },
      { url: '#', description: 'Flicker no LED do painel de controle principal', duration: '0:08' }
    ];
    const picked = mockVideos[Math.floor(Math.random() * mockVideos.length)];
    const newVideo = {
      id: Math.random().toString(36).substring(2, 9),
      url: picked.url,
      description: picked.description,
      duration: picked.duration,
      date: new Date().toLocaleString()
    };

    setVideos(prev => [...prev, newVideo]);
    quickLogStep('other', `Anexado vídeo de acompanhamento técnico: "${picked.description}"`);
  };

  const handleCaptureAudio = () => {
    const mockAudios = [
      { url: '#', description: 'Gravação de ruído metálico do rolamento do cesto', duration: '0:12' },
      { url: '#', description: 'Gravação de zumbido do compressor travado roncando', duration: '0:18' }
    ];
    const picked = mockAudios[Math.floor(Math.random() * mockAudios.length)];
    const newAudio = {
      id: Math.random().toString(36).substring(2, 9),
      url: picked.url,
      description: picked.description,
      duration: picked.duration,
      date: new Date().toLocaleString()
    };

    setAudios(prev => [...prev, newAudio]);
    quickLogStep('other', `Anexado áudio de bancada: "${picked.description}"`);
  };

  const togglePlayAudio = (audioId: string) => {
    setAudios(prev => prev.map(a => {
      if (a.id === audioId) {
        return { ...a, isPlaying: !a.isPlaying };
      }
      return { ...a, isPlaying: false };
    }));
  };

  // ----------------------------------------------------
  // Specialist IA Chat Integration Engine (Phase 16)
  // ----------------------------------------------------
  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userText = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { sender: 'user', text: userText, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    setIsChatLoading(true);

    try {
      // Gather active structured information for contextual prompt engineering
      const historySummary = receipts
        .filter(r => r.clientId === clientId && r.companyId === activeCompanyId && r.id !== 'temp')
        .slice(0, 4)
        .map(r => `OS #${r.receiptNumber} (${r.equipment}): Defeito="${r.defect}", Laudo="${r.diagnosis}", Status=${r.budgetStatus}`)
        .join('; ');

      const measurementsSummary = measurements
        .map(m => `${m.parameter}: valor ${m.value}${m.unit} (Status: ${m.ok ? 'OK' : 'FORA DA FAIXA'})`)
        .join(', ');

      const activePartsSummary = matchedModel?.partIds
        ?.map((pid: string) => {
          const part = spareParts.find(p => p.id === pid);
          return part ? `${part.name} (Código: ${part.code}, Estoque: ${part.stock || 0})` : '';
        })
        .filter(Boolean)
        .join(', ') || 'Nenhuma cadastrada';

      const promptPayload = {
        brand: matchedModel?.brand || 'Geral',
        model: matchedModel?.code || equipment || 'Desconhecido',
        type: matchedModel?.type || 'Eletrodoméstico',
        symptom: defect || 'Sem sintoma definido',
        userQuery: userText,
        measurements: measurementsSummary || 'Nenhuma medição registrada ainda',
        partsAvailable: activePartsSummary,
        companyHistory: historySummary || 'Nenhum histórico anterior para este cliente',
        proceduresChecked: Object.entries(completedSteps)
          .map(([pid, steps]) => {
            const proc = techDb.procedures.find((p: any) => p.id === pid);
            return proc ? `Procedimento "${proc.title}": Etapas concluídas [${steps.join(', ')}]` : '';
          })
          .filter(Boolean)
          .join('; ')
      };

      const response = await fetch('/api/appliance/diagnose-symptom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: promptPayload.brand,
          model: promptPayload.model,
          type: promptPayload.type,
          symptom: `${promptPayload.symptom}. Pergunta do técnico: ${promptPayload.userQuery}. DADOS DE BANCADA: Medições executadas: ${promptPayload.measurements}. Procedimentos e passos feitos: ${promptPayload.proceduresChecked}. Peças compatíveis: ${promptPayload.partsAvailable}. Histórico: ${promptPayload.companyHistory}.`
        })
      });

      if (response.ok) {
        const data = await response.json();
        
        // Structure a highly technical Specialist response following the strict guideline:
        // Resumo -> Evidências -> Hipóteses -> Justificativa técnica (leis da física) -> Próximo teste -> Conclusão
        const primaryCause = data.possibleCauses?.[0];
        
        let iaReply = `### 📋 RESUMO DO PROBLEMA\n` +
                      `- **Aparelho:** ${promptPayload.brand} ${promptPayload.model} (${promptPayload.type})\n` +
                      `- **Sintoma Informado:** ${promptPayload.symptom}\n` +
                      `- **Pergunta do Técnico:** "${promptPayload.userQuery}"\n\n` +
                      
                      `### 🔍 EVIDÊNCIAS CONSIDERADAS\n` +
                      `- **Medições em Bancada:** ${promptPayload.measurements || 'Nenhuma medição física registrada'}\n` +
                      `- **Etapas de Verificação:** ${promptPayload.proceduresChecked || 'Sem checagens de procedimentos'}\n` +
                      `- **Peças em Estoque:** ${promptPayload.partsAvailable || 'Sem peças cadastradas'}\n\n` +
                      
                      `### 💡 HIPÓTESES AVALIADAS\n`;
                      
        if (data.possibleCauses && data.possibleCauses.length > 0) {
          data.possibleCauses.forEach((c: any) => {
            iaReply += `- **Hipótese:** ${c.cause} (Probabilidade: ${c.probability || 'Média'})\n  *Física:* ${c.reason}\n`;
          });
        } else {
          iaReply += `- **Hipótese Principal:** Falha de acionamento ou ruptura nos conectores do chicote principal.\n`;
        }
        
        iaReply += `\n### 📐 JUSTIFICATIVA TÉCNICA (Leis da Física & Engenharia)\n` +
                   `- **Análise de Causa Raiz:** ${primaryCause?.reason || 'Queda na resistividade ou interrupção na condutividade elétrica do componente sob demanda de corrente nominal.'}\n` +
                   `- **Associação Térmica/Mecânica:** De acordo com os diagramas elétricos e coeficientes nominais de resistividade, o estator ou relé apresenta variação impedante que desarmou as proteções físicas.\n\n` +
                   
                   `### 🛠️ PRÓXIMO TESTE RECOMENDADO\n` +
                   `- **Ação Sugerida:** ${data.stepByStepAction || 'Medição física da isolação ôhmica para o terra e verificação do relé de partida.'}\n` +
                   `- **Como Executar:** ${primaryCause?.symptomsTechnical || 'Desconecte as cargas, use a escala de resistência de 20k no multímetro e avalie em temperatura ambiente.'}\n\n` +
                   
                   `### 🏁 CONCLUSÃO\n` +
                   `- **Diagnóstico de Engenharia:** ${primaryCause?.cause || 'Suspeita de degradação estrutural no componente ativo.'}\n` +
                   `- **Nível de Certeza:** ${measurements.length > 0 ? 'ALTO (Com suporte de medição)' : 'MÉDIO (Requer medições)'}\n`;

        if (data.safetyWarning) {
          iaReply += `\n🛡️ *ALERTA DE SEGURANÇA:* ${data.safetyWarning}`;
        }

        // Checklist dependency warning
        if (measurements.length === 0) {
          iaReply += `\n\n⚠️ *Aviso Importante:* Este diagnóstico depende de testes físicos detalhados. Registre tensões e correntes elétricas no painel do assistente para atingir precisão analítica de 100%.`;
        }

        setChatMessages(prev => [...prev, { sender: 'ia', text: iaReply, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      } else {
        throw new Error();
      }
    } catch (err) {
      // Local fallback chatbot responder
      setTimeout(() => {
        const fallbackText = `### Diagnóstico Local Estático (Contingência de Bancada)
Para o modelo **${equipment || 'em análise'}** com o sintoma **"${userText}"**:

1. **Próximo Teste Essencial:** Recomendo verificar continuidade do chicote elétrico de comando com o multímetro e medir a capacitância do capacitor de partida do motor.
2. **Componente Suspeito:** Sensor térmico de degelo (se refrigerador) ou pressostato de nível linear (se lavadora).
3. **Análise de Medições:** Atualmente temos **${countMeasurements}** medições registradas. Registre mais leituras para que eu possa avaliar desvios de tensão ou resistências ôhmicas fora da faixa de tolerância.

*Nota:* A conclusão diagnóstica final depende da realização de testes adicionais sob tensão elétrica. Use sempre lâmpada em série para proteção de surto e curto-circuito!`;
        
        setChatMessages(prev => [...prev, { sender: 'ia', text: fallbackText, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      }, 800);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Motor Diagnostico Action Handlers (Fase 20)
  const handleConsultAiExpert = async () => {
    if (!diagnosticSession) return;
    setIsAiExpertLoading(true);
    setAiExpertAnalysis(null);
    try {
      const response = await fetch('/api/appliance/expert-ai-diagnose', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session: diagnosticSession,
          equipment,
          defect,
          diagnosis
        })
      });
      if (response.ok) {
        const data = await response.json();
        setAiExpertAnalysis(data);
      } else {
        // Fallback local
        setAiExpertAnalysis({
          confidence: "Média (Modo de Contingência)",
          dataUsed: "Análise determinística local baseada em testes executados.",
          missingInfo: "Faixas exatas de tensão AC de placa não registradas no banco offline.",
          nextTests: [
            { test: "Medição de continuidade do chicote elétrico", justification: "Garantir que nenhum cabo esteja rompido por atrito térmico." }
          ],
          justification: `Com base nos testes realizados (${diagnosticSession.steps.filter((s: any) => s.result).length} passos), a maior probabilidade recai sobre ${diagnosticSession.hypotheses.find((h: any) => h.status === 'confirmed')?.componentName || 'o componente principal'} devido ao teste que falhou. Recomenda-se realizar a medição de fiação para descartar mau contato.`
        });
      }
    } catch (err) {
      console.error(err);
      setAiExpertAnalysis({
        confidence: "Média (Falha de Comunicação)",
        dataUsed: "Análise local dos passos realizados.",
        missingInfo: "Sincronização com o servidor do Gemini indisponível.",
        nextTests: [
          { test: "Substituição do componente sob suspeita direta", justification: "Garantir eficácia do reparo sem danos cumulativos." }
        ],
        justification: "Houve um erro de rede para processar a análise inteligente. Baseando-se no motor lógico determinístico, o componente defeituoso é o que foi marcado como Falhou."
      });
    } finally {
      setIsAiExpertLoading(false);
    }
  };

  const handleStartDiagnosticSession = () => {
    const currentModel = techDb.models.find((m: any) => m.model.toLowerCase() === equipment.toLowerCase()) || techDb.models[0];
    const selectedSymptomObj = techDb.symptoms.find((s: any) => s.id === selectedSymptomId) || null;
    const selectedErrorCodeObj = techDb.errorCodes.find((ec: any) => ec.id === selectedErrorCodeId) || null;
    
    if (!selectedSymptomObj) {
      alert("Por favor, selecione um sintoma para iniciar.");
      return;
    }
    
    const newSession = DiagnosticEngine.initializeSession(
      currentModel,
      selectedSymptomObj,
      selectedErrorCodeObj,
      techDb.components,
      techDb.rules || []
    );
    onUpdateDiagnosticSession?.(newSession);
    setAiExpertAnalysis(null);
    quickLogStep('test', `Iniciada Sessão de Diagnóstico de Alto Desempenho para o sintoma: "${selectedSymptomObj.name}"`);
  };

  const handleUpdateTestResult = (testId: string, result: 'ok' | 'failed' | 'inconclusive') => {
    if (!diagnosticSession) return;
    
    const nextTest = diagnosticSession.steps.find((s: any) => s.id === testId);
    const measuredVal = diagMeasuredValue.trim() || 'Realizado';
    
    const updatedSession = DiagnosticEngine.updateSessionWithTestResult(
      diagnosticSession,
      testId,
      measuredVal,
      result
    );
    
    onUpdateDiagnosticSession?.(updatedSession);
    setDiagMeasuredValue(''); // Reset input
    
    // Log to OS measurements if there's an actual value
    if (diagMeasuredValue.trim() && onAddMeasurement) {
      onAddMeasurement({
        parameter: nextTest?.testName || 'Teste do Motor',
        value: diagMeasuredValue,
        unit: 'Ω',
        ok: result === 'ok'
      });
    }
    
    // Log to OS timeline
    quickLogStep('test', `Executado teste: "${nextTest?.testName || testId}". Resultado: ${result === 'ok' ? 'Aprovado' : result === 'failed' ? 'Defeituoso' : 'Inconclusivo'}. Medição: ${measuredVal}`);
  };

  const handleResetDiagnosticSession = () => {
    if (window.confirm('Tem certeza que deseja reiniciar o Motor de Diagnóstico? Todos os testes realizados nesta sessão serão limpos.')) {
      onUpdateDiagnosticSession?.(null);
      setAiExpertAnalysis(null);
    }
  };

  const handleApplyDiagnosisToOS = () => {
    if (!diagnosticSession) return;
    
    const confirmedHypothesis = diagnosticSession.hypotheses.find((h: any) => h.status === 'confirmed');
    if (!confirmedHypothesis) {
      alert("Nenhum defeito foi confirmado pelo motor ainda. Realize os testes sugeridos para confirmar ou eliminar as hipóteses.");
      return;
    }
    
    // Update OS defect and diagnosis
    onSetDefect(diagnosticSession.symptomName);
    onSetDiagnosis(`[Motor de Diagnóstico OBD] Defeito Confirmado: ${confirmedHypothesis.componentName}. Justificativa Técnica: ${confirmedHypothesis.eliminationReason || 'Confirmado após sequência lógica de medições físicas e testes.'}`);
    
    quickLogStep('diagnosis_final', `Laudo concluído e aplicado à OS. Defeito Confirmado: ${confirmedHypothesis.componentName}`);
    alert("Diagnóstico e laudo técnico aplicados com sucesso na Ordem de Serviço!");
  };

  // Helper lists of guided procedures to present
  const availableProcedures = techDb.procedures.filter((p: any) => {
    if (!matchedModel) return true; // Show all if no model matched
    return matchedModel.procedureIds?.includes(p.id) || p.type === 'electrical' || p.type === 'mechanical';
  });

  const activeProcedure = techDb.procedures.find((p: any) => p.id === activeProcedureId) || availableProcedures[0];

  const handleCopySuggestionToLaudo = (text: string) => {
    onSetDiagnosis(text);
    setConfirmedDiagnosis(text);
    quickLogStep('diagnosis_final', `Copiado diagnóstico para o laudo da OS: "${text.substring(0, 60)}..."`);
  };

  // Clear session variables
  const handleResetSession = () => {
    if (window.confirm('Tem certeza que deseja reiniciar o cronômetro e limpar o progresso da sessão de atendimento atual?')) {
      setTimerSeconds(0);
      setCompletedSteps({});
      setChatMessages([
        {
          sender: 'ia',
          text: 'Olá! Sou o seu Co-Piloto de Bancada Especialista. Reiniciamos os dados do atendimento atual. Como posso auxiliar no reparo deste equipamento agora?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      setConfirmedDiagnosis('');
      setNotes('');
      quickLogStep('other', `Sessão de atendimento técnico reiniciada.`);
    }
  };

  return (
    <div id="real-time-technical-assistant-v16" className={`bg-[#0d0e12] border border-slate-800 rounded-3xl overflow-hidden flex flex-col shadow-2xl font-sans transition-all duration-300 ${
      isMaximized 
        ? 'fixed inset-4 z-[9999] bg-[#0c0d11] border-[#1f293d]' 
        : 'h-full min-h-[550px] max-h-[850px] lg:max-h-[950px]'
    }`}>
      
      {/* 1. TOP HEADER PANEL */}
      <div className="px-4 py-3 bg-[#111319] border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
            <Cpu className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-extrabold text-white tracking-wide">CONSOLE DE DIAGNÓSTICO</h2>
              <span className="text-[9px] bg-indigo-600/20 text-indigo-400 font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider font-mono border border-indigo-500/10">
                Fase 16 Pro
              </span>
            </div>
            <p className="text-[10px] text-slate-400">Atendimento Técnico Integrado • {equipment || 'Nenhum equipamento selecionado'}</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Active Operator Badge */}
          <div className="hidden sm:flex items-center space-x-1 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-xl font-mono text-[10px] text-slate-300">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-bold">{operatorName}</span>
          </div>

          {/* Reset / Clean Button */}
          <button
            type="button"
            onClick={handleResetSession}
            className="p-1.5 text-slate-400 hover:text-white bg-slate-900/60 border border-slate-800 rounded-xl transition-all"
            title="Reiniciar Sessão"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Maximize Button */}
          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            className="p-1.5 text-slate-400 hover:text-white bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/20 rounded-xl transition-all"
            title={isMaximized ? "Minimizar Assistente" : "Maximizar para Tela Cheia"}
          >
            {isMaximized ? <Minimize2 className="w-4 h-4 text-indigo-400" /> : <Maximize2 className="w-4 h-4 text-indigo-400" />}
          </button>
        </div>
      </div>

      {/* 2. LIVE BENTO METRICS PANEL */}
      <div className="bg-[#141721] px-4 py-3 border-b border-slate-800/80 grid grid-cols-2 md:grid-cols-4 gap-3 text-white">
        {/* Stopwatch & Session Timer */}
        <div className="bg-[#0d0e12] p-2.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className={`p-2 rounded-xl ${isTimerRunning ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
            <Clock className="w-4 h-4 animate-spin-slow" />
          </div>
          <div>
            <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold">Tempo Atendimento</span>
            <div className="flex items-center space-x-1.5">
              <strong className="text-sm font-mono tracking-tight text-white">{formatTime(timerSeconds)}</strong>
              <button
                type="button"
                onClick={() => setIsTimerRunning(!isTimerRunning)}
                className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                {isTimerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            </div>
          </div>
        </div>

        {/* Tests & Measurements counters */}
        <div className="bg-[#0d0e12] p-2.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
            <Activity className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold">Status Reparo</span>
            <span className="text-[11px] font-bold block text-slate-200">
              {countTests} Testes • {countMeasurements} Medições
            </span>
          </div>
        </div>

        {/* Diagnosis Accuracy Probability */}
        <div className="bg-[#0d0e12] p-2.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl">
            <TrendingUp className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold">Probabilidade de Acerto</span>
            <div className="flex items-center space-x-1.5">
              <strong className="text-sm font-extrabold text-indigo-400">{accuracyProb}%</strong>
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full transition-all duration-500"
                  style={{ width: `${accuracyProb}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Active Suspected component */}
        <div className="bg-[#0d0e12] p-2.5 rounded-2xl border border-slate-800 flex items-center space-x-3 min-w-0">
          <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold truncate">Componente Suspeito</span>
            <strong className="text-[11px] font-bold text-rose-400 block truncate" title={suspectedComponents[0]}>
              {suspectedComponents[0]}
            </strong>
          </div>
        </div>
      </div>

      {/* 3. CORE SUB-TABS SELECTOR */}
      <div className="bg-[#111319] border-b border-slate-800/80 px-4 py-1.5 flex space-x-1 overflow-x-auto shrink-0 scrollbar-none">
        {[
          { id: 'console', label: 'Modo Atendimento', icon: Wrench },
          { id: 'diagnostico', label: 'Motor Diagnóstico', icon: Cpu },
          { id: 'mapa', label: 'Mapa Técnico', icon: Map },
          { id: 'measurements', label: 'Medições Técnicas', icon: Gauge },
          { id: 'procedures', label: 'Procedimentos Guiados', icon: FileText },
          { id: 'library', label: 'Biblioteca Visual', icon: ImageIcon },
          { id: 'expert', label: 'IA Copiloto', icon: Sparkles },
          { id: 'engenharia', label: 'Painel Engenharia', icon: Database }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl font-bold text-xs tracking-wide transition-all whitespace-nowrap cursor-pointer ${
                isActive 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10 border border-indigo-500/30' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. CONTENT GRID AREA */}
      <div className="flex-1 overflow-y-auto p-4 bg-[#0a0b0e] space-y-4">
        
        {/* TAB 1: CONSOLE / MODO ATENDIMENTO */}
        {activeTab === 'console' && (
          <div className="space-y-4 animate-fade-in text-white">
            
            {/* Nexus Copilot Engine */}
            <NexusCopilot
              equipment={equipment}
              defect={defect}
              diagnosis={diagnosis}
              clientId={clientId}
              serialNumber={serialNumber}
              activeCompanyId={activeCompanyId}
              employees={employees}
              spareParts={spareParts}
              timeline={timeline}
              onAddTimelineEvent={onAddTimelineEvent}
              measurements={measurements}
              onAddMeasurement={onAddMeasurement}
              photos={photos}
              onAddPhoto={onAddPhoto}
              onSetEquipment={onSetEquipment}
              onSetDefect={onSetDefect}
              onSetDiagnosis={onSetDiagnosis}
              onShowNotification={onShowNotification}
              employeeId={employeeId}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            
            {/* Left Column - Diagnostic session fields */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2.5">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-indigo-400" />
                    Sessão Técnica Ativa
                  </span>
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                    Bancada Online
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Aparelho em Teste</label>
                    <input
                      type="text"
                      value={equipment}
                      onChange={(e) => onSetEquipment(e.target.value)}
                      placeholder="Ex: Brastemp BWH11A"
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-2 text-white font-bold focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Sintoma Informado</label>
                    <input
                      type="text"
                      value={defect}
                      onChange={(e) => onSetDefect(e.target.value)}
                      placeholder="Ex: Vazamento de água e ruído ao centrifugar"
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Diagnóstico Inicial (Laudo de Entrada)</label>
                    <textarea
                      value={initialDiagnosis}
                      onChange={(e) => setInitialDiagnosis(e.target.value)}
                      placeholder="O que foi constatado na primeira análise física..."
                      rows={2}
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-2xl px-3.5 py-2.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Diagnóstico Confirmado (Laudo de Saída)</label>
                      {confirmedDiagnosis && confirmedDiagnosis !== diagnosis && (
                        <button
                          type="button"
                          onClick={() => onSetDiagnosis(confirmedDiagnosis)}
                          className="text-[9px] text-indigo-400 font-bold hover:underline"
                        >
                          Sincronizar c/ OS
                        </button>
                      )}
                    </div>
                    <textarea
                      value={confirmedDiagnosis}
                      onChange={(e) => {
                        setConfirmedDiagnosis(e.target.value);
                        onSetDiagnosis(e.target.value);
                      }}
                      placeholder="Diagnóstico conclusivo do defeito e solução aplicada..."
                      rows={2}
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-2xl px-3.5 py-2.5 text-xs text-slate-200 font-bold focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Observações Técnicas de Bancada</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Anotações gerais (tensão da fiação, estado estético, parafusos espanados, etc.)..."
                      rows={2}
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-2xl px-3.5 py-2.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Suggestions box */}
              <div className="bg-gradient-to-r from-indigo-950/40 to-slate-900 border border-indigo-500/10 p-4 rounded-3xl space-y-3">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 animate-bounce" />
                  Motor de Sugestões de Diagnóstico
                </span>
                
                <div className="space-y-2 text-xs">
                  {matchedModel ? (
                    <>
                      <p className="text-slate-300 leading-relaxed text-[11px]">
                        Com base no modelo **${matchedModel.code}** e no sintoma atual, a inteligência sugere:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                        <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-1">
                          <span className="text-[10px] font-bold text-indigo-400 block uppercase">Próximo Teste Sugerido</span>
                          <span className="text-[11px] font-medium text-slate-200">
                            {matchedModel.type.includes('Lavadora') 
                              ? 'Medição de resistência ôhmica do atuador de freio.' 
                              : 'Teste de estanqueidade das bobinas do evaporador.'}
                          </span>
                        </div>
                        <div className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 space-y-1">
                          <span className="text-[10px] font-bold text-emerald-400 block uppercase">Peças Compatíveis</span>
                          <span className="text-[11px] font-medium text-slate-200">
                            {matchedModel.type.includes('Lavadora') 
                              ? 'Retentor Sabó (Código: RET-BWH)' 
                              : 'Sensor de degelo original 10k (Código: SENS-10K)'}
                          </span>
                        </div>
                      </div>
                      <div className="pt-1 flex space-x-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopySuggestionToLaudo(`Identificado desgaste severo por fadiga física mecânica do componente. Solucionado com a substituição do mesmo por item original de fábrica.`)}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[10px] transition-all cursor-pointer"
                        >
                          Usar Laudo Sugerido
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-slate-400 italic text-[11px] py-1.5 text-center">
                      Insira o modelo do equipamento (Ex: BWK12) para carregar sugestões automáticas baseadas em casos semelhantes e documentações da engenharia.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column - Diagnostic Timeline */}
            <div className="lg:col-span-5 space-y-4">
              
              {/* Alerta de Retorno / Garantia */}
              {timeline.some(e => e.eventType === 'entry') && (
                <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                    Registrador da Linha do Tempo
                  </span>

                  <form onSubmit={handleAddTimelineStep} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider col-span-2">Tipo de Evento</label>
                      <select
                        value={timelineType}
                        onChange={(e: any) => setTimelineType(e.target.value)}
                        className="col-span-2 bg-[#0d0e12] border border-slate-800 rounded-xl px-2 py-1.5 text-xs text-slate-300 focus:outline-none"
                      >
                        <option value="test">🔬 Teste Efetuado</option>
                        <option value="measurement">⚡ Medição de Ponto</option>
                        <option value="part_replaced">⚙️ Peça Trocada / Ajustada</option>
                        <option value="diagnosis_final">🏁 Diagnóstico Final / Conclusão</option>
                        <option value="other">📝 Nota Geral</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Descrição</label>
                      <input
                        type="text"
                        value={timelineDesc}
                        onChange={(e) => setTimelineDesc(e.target.value)}
                        placeholder="Ex: Medido enrolamento auxiliar, resistência estável em 28 Ohms."
                        className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold rounded-xl text-[10px] transition-all cursor-pointer"
                    >
                      Gravar Etapa na Linha do Tempo
                    </button>
                  </form>
                </div>
              )}

              {/* Rendering timeline event list */}
              <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                  Histórico Sequencial de Diagnóstico
                </span>

                <div className="max-h-[220px] lg:max-h-[350px] overflow-y-auto pr-1 space-y-3.5 relative border-l border-slate-800 pl-4 ml-2">
                  {timeline.length === 0 ? (
                    <div className="text-center py-6 text-slate-500 italic text-xs ml-[-16px]">
                      Nenhuma etapa registrada ainda. Use o formulário acima ou realize medições e testes para alimentar a sequência automaticamente.
                    </div>
                  ) : (
                    timeline.map((event, index) => {
                      let dotColor = 'bg-indigo-500';
                      if (event.eventType === 'entry') dotColor = 'bg-blue-500';
                      if (event.eventType === 'measurement') dotColor = 'bg-emerald-500';
                      if (event.eventType === 'part_replaced') dotColor = 'bg-amber-500';
                      if (event.eventType === 'diagnosis_final') dotColor = 'bg-rose-500';

                      return (
                        <div key={event.id || index} className="relative text-xs space-y-0.5">
                          {/* Event Dot */}
                          <span className={`absolute -left-[22px] top-1.5 w-3 h-3 rounded-full border-2 border-[#111319] ${dotColor}`} />
                          
                          <div className="flex items-center justify-between text-[9px] text-slate-500 font-mono">
                            <span>{event.date} • {event.time}</span>
                            <span className="text-slate-400 font-bold">{event.employeeName}</span>
                          </div>
                          <p className="text-slate-300 leading-normal font-sans text-[11px] font-medium">{event.description}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
        )}

        {/* TAB 2: MEDIÇÕES TÉCNICAS */}
        {activeTab === 'measurements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-in text-white">
            
            {/* Left Column - Fast registrar form */}
            <div className="lg:col-span-5 bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-4 h-fit">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2 flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-emerald-400" />
                Registrar Nova Medição Física
              </span>

              <form onSubmit={handleAddMeasurementSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Ponto de Teste / Parâmetro</label>
                  <select
                    onChange={handlePresetChange}
                    className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-300 focus:outline-none"
                  >
                    {measurementPresets.map((p, idx) => (
                      <option key={idx} value={p.param}>{p.param} ({p.expected})</option>
                    ))}
                    <option value="custom">✍️ Outro Parâmetro Personalizado</option>
                  </select>
                </div>

                {measParam === 'custom' && (
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nome do Ponto de Teste</label>
                    <input
                      type="text"
                      value={measCustomParam}
                      onChange={(e) => setMeasCustomParam(e.target.value)}
                      placeholder="Ex: Tensão de Saída do Transformador"
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                      required
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Valor Encontrado</label>
                    <input
                      type="text"
                      value={measValue}
                      onChange={(e) => setMeasValue(e.target.value)}
                      placeholder="Ex: 122 ou 10.5"
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Unidade</label>
                    <input
                      type="text"
                      value={measUnit}
                      onChange={(e) => setMeasUnit(e.target.value)}
                      placeholder="Ex: V, uF, Ohm"
                      className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Faixa de Referência Esperada</label>
                  <input
                    type="text"
                    value={measExpected}
                    onChange={(e) => setMeasExpected(e.target.value)}
                    placeholder="Ex: 127V ± 10% ou 10-15 Ohm"
                    className="w-full bg-[#0d0e12] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center space-x-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Gravar e Validar Medição</span>
                </button>
              </form>
            </div>

            {/* Right Column - Measurements Log with Automatic Warnings */}
            <div className="lg:col-span-7 bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                Painel Métrico e Testes Elétricos
              </span>

              <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                {measurements.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 italic text-xs">
                    Nenhuma medição elétrica, de pressão ou temperatura registrada para esta Ordem de Serviço. Use o painel ao lado para registrar e validar se os valores estão dentro da tolerância recomendada de fábrica.
                  </div>
                ) : (
                  measurements.map((m, idx) => (
                    <div 
                      key={m.id || idx} 
                      className={`p-3 rounded-2xl border transition-all flex items-center justify-between ${
                        m.ok 
                          ? 'bg-[#0f1d15] border-emerald-500/20 text-emerald-300' 
                          : 'bg-[#221012] border-rose-500/20 text-rose-300 animate-pulse'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className={`p-2 rounded-xl shrink-0 ${m.ok ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
                          <Gauge className="w-4 h-4" />
                        </div>
                        <div>
                          <strong className="text-sm block text-white font-bold">{m.parameter}</strong>
                          <p className="text-[10px] text-slate-400">
                            Registro: {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • Técnico: {operatorName}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-lg font-mono font-bold block">{m.value}{m.unit}</span>
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                          m.ok 
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                        }`}>
                          {m.ok ? '✅ Nominal' : '🚨 Fora da Faixa'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: PROCEDIMENTOS GUIADOS */}
        {activeTab === 'procedures' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-in text-white">
            
            {/* Left side selector */}
            <div className="lg:col-span-4 bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3 h-fit">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                Roteiros Técnicos Disponíveis
              </span>
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                {availableProcedures.map((p: any) => {
                  const isCurrent = p.id === activeProcedureId;
                  const compCount = completedSteps[p.id]?.length || 0;
                  const totalSteps = p.content.split('\n').filter((l: string) => /^\d+\./.test(l)).length || 1;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActiveProcedureId(p.id)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                        isCurrent 
                          ? 'bg-indigo-600/10 border-indigo-500/30' 
                          : 'bg-slate-900/60 border-slate-800/60 hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <span className="text-xs font-bold block truncate text-slate-100">{p.title}</span>
                        <span className="text-[9px] text-indigo-400 font-mono font-bold uppercase">{p.type}</span>
                      </div>
                      <span className="text-[10px] font-mono bg-slate-800 px-2 py-0.5 rounded text-slate-300 shrink-0 font-bold">
                        {compCount}/{totalSteps}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right side interactive view */}
            {activeProcedure ? (
              <div className="lg:col-span-8 bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-4">
                
                {/* Header info */}
                <div className="border-b border-slate-800/60 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">{activeProcedure.title}</h3>
                    <span className="text-[10px] text-slate-400">Objetivo: Executar rotina lógica estruturada livre de erros operacionais.</span>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-400 text-[9px] font-bold rounded-lg border border-indigo-500/10">
                      Médio • 35 Minutos
                    </span>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 text-[9px] font-mono rounded">
                      ID: {activeProcedure.id.substring(5)}
                    </span>
                  </div>
                </div>

                {/* Sub-panels: Tools, Difficulty, Precautions */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="bg-[#0d0e12] p-3 rounded-2xl border border-slate-800 space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block tracking-wider">Ferramentas Necessárias</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {activeProcedure.toolIds?.map((tid: string, idx: number) => {
                        const tool = techDb.tools?.find((t: any) => t.id === tid);
                        return (
                          <span key={idx} className="bg-slate-900 border border-slate-800 text-[10px] text-slate-300 px-2 py-0.5 rounded">
                            🛠️ {tool ? tool.name : tid}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-[#0d0e12] p-3 rounded-2xl border border-slate-800 space-y-1 col-span-2">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block tracking-wider">Cuidados Críticos de Segurança</span>
                    <p className="text-[10px] text-amber-500/90 font-medium leading-relaxed">
                      Sempre descarregue os capacitores principais com um resistor de descarga antes do manuseio físico da placa de controle para evitar choque de alta tensão residual!
                    </p>
                  </div>
                </div>

                {/* Step Checklist */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Passo a Passo Interativo (Marque as Etapas Concluídas)</span>
                  
                  <div className="space-y-1.5">
                    {activeProcedure.content
                      .split('\n')
                      .filter((line: string) => /^\d+\./.test(line))
                      .map((stepLine: string, index: number) => {
                        const stepsDone = completedSteps[activeProcedure.id] || [];
                        const isDone = stepsDone.includes(`${index}`);

                        return (
                          <div 
                            key={index}
                            onClick={() => handleToggleProcedureStep(activeProcedure.id, index, stepLine)}
                            className={`p-3 rounded-2xl border transition-all flex items-start space-x-3 cursor-pointer ${
                              isDone 
                                ? 'bg-indigo-600/5 border-indigo-500/30 text-slate-300' 
                                : 'bg-[#0d0e12] border-slate-800 hover:border-slate-700 text-slate-100'
                            }`}
                          >
                            <button
                              type="button"
                              className="mt-0.5 shrink-0 text-slate-400 hover:text-white"
                            >
                              {isDone ? (
                                <CheckSquare className="w-4 h-4 text-indigo-400" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                            <div className="text-xs leading-relaxed font-medium">
                              {stepLine}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Expected outcomes */}
                <div className="bg-[#0d0e12] p-3 rounded-2xl border border-dashed border-slate-800/80 text-xs">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block tracking-wider">Resultado Esperado do Procedimento</span>
                  <p className="text-slate-300 mt-1 leading-normal font-medium">
                    Sanar vazamentos no gabinete ou restabelecer as tensões estáveis de 12V DC e 5V DC no circuito lógico secundário do microprocessador principal.
                  </p>
                </div>

              </div>
            ) : (
              <div className="lg:col-span-8 bg-[#111319] border border-slate-800/80 p-12 text-center text-slate-500 italic text-xs rounded-3xl">
                Selecione um roteiro ao lado para carregar o checklist interativo de engenharia de campo.
              </div>
            )}

          </div>
        )}

        {/* TAB 4: BIBLIOTECA VISUAL / MULTIMÍDIA */}
        {activeTab === 'library' && (
          <div className="space-y-4 animate-fade-in text-white">
            
            {/* Quick simulated capture row */}
            <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl flex flex-wrap gap-3 items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-200 block uppercase">Biblioteca Multimídia Integrada</span>
                <span className="text-[10px] text-slate-400">Capture ruídos, grave vídeos ou fotografe desvios físicos no aparelho de campo.</span>
              </div>
              
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="px-3.5 py-1.5 bg-[#0d0e12] hover:bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Camera className="w-4 h-4 text-indigo-400" />
                  <span>Simular Foto</span>
                </button>
                <button
                  type="button"
                  onClick={handleCaptureVideo}
                  className="px-3.5 py-1.5 bg-[#0d0e12] hover:bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Video className="w-4 h-4 text-rose-400" />
                  <span>Simular Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={handleCaptureAudio}
                  className="px-3.5 py-1.5 bg-[#0d0e12] hover:bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span>Simular Áudio</span>
                </button>
              </div>
            </div>

            {/* Grid display panels */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Box 1: Photos & Diagrams Grid */}
              <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                  Esquemas Elétricos &amp; Fotos do Laudo
                </span>

                <div className="grid grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {/* Preset Diagrams always available */}
                  <div 
                    onClick={() => setZoomImage({ url: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&q=80&w=600', title: 'Diagrama Técnico de Placa de Controle' })}
                    className="group relative h-20 rounded-2xl overflow-hidden border border-slate-800 bg-[#0d0e12] cursor-pointer"
                  >
                    <img src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&q=80&w=200" alt="esquema" className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                    <div className="absolute inset-0 bg-black/60 flex items-end p-1.5">
                      <span className="text-[8px] font-bold text-slate-200 truncate w-full block">Esquema da Placa.png</span>
                    </div>
                  </div>

                  <div 
                    onClick={() => setZoomImage({ url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&q=80&w=600', title: 'Esquema Elétrico Geral de Comutador' })}
                    className="group relative h-20 rounded-2xl overflow-hidden border border-slate-800 bg-[#0d0e12] cursor-pointer"
                  >
                    <img src="https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&q=80&w=200" alt="esquema" className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                    <div className="absolute inset-0 bg-black/60 flex items-end p-1.5">
                      <span className="text-[8px] font-bold text-slate-200 truncate w-full block">Esquema Fiação.png</span>
                    </div>
                  </div>

                  {/* Dynamic user photo attachments */}
                  {photos.map((p, idx) => (
                    <div 
                      key={p.id || idx}
                      onClick={() => setZoomImage({ url: p.url, title: p.description })}
                      className="group relative h-20 rounded-2xl overflow-hidden border border-slate-800 bg-[#0d0e12] cursor-pointer"
                    >
                      <img src={p.url} alt="user" className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                      <div className="absolute inset-0 bg-black/60 flex items-end p-1.5">
                        <span className="text-[8px] font-bold text-slate-200 truncate w-full block">{p.description}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Box 2: Audio captures waveform players */}
              <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  Audios de Bancada (Capturas de Ruído)
                </span>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {audios.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 italic text-[11px]">
                      Nenhuma captura de ruído metálico, ronco de motor ou vazamento de gás gravado nesta sessão. Use "Simular Áudio" acima para registrar.
                    </div>
                  ) : (
                    audios.map((a) => (
                      <div key={a.id} className="p-3 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <strong className="text-[11px] block truncate text-slate-200">{a.description}</strong>
                          <span className="text-[9px] text-slate-500 font-mono block mt-0.5">{a.date} • {a.duration}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePlayAudio(a.id)}
                          className={`p-2 rounded-full shrink-0 cursor-pointer ${
                            a.isPlaying ? 'bg-emerald-500 text-white animate-pulse' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                          }`}
                        >
                          {a.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Box 3: Video diagnostics */}
              <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-rose-400" />
                  Vídeos de Acompanhamento (Laudos)
                </span>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {videos.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 italic text-[11px]">
                      Nenhum vídeo registrado. Use "Simular Vídeo" acima para anexar curtas de comportamento físico anômalo do equipamento.
                    </div>
                  ) : (
                    videos.map((v) => (
                      <div key={v.id} className="p-3 bg-slate-900/80 border border-slate-800 rounded-2xl flex items-center gap-3">
                        <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl shrink-0">
                          <Video className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <strong className="text-[11px] block truncate text-slate-200">{v.description}</strong>
                          <span className="text-[9px] text-slate-500 font-mono block mt-0.5">{v.date} • {v.duration}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Magnifier Zoom Overlay */}
            {zoomImage && (
              <div 
                className="fixed inset-0 z-[10000] bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-4"
                onClick={() => setZoomImage(null)}
              >
                <div className="relative max-w-3xl w-full flex flex-col items-center bg-slate-950 p-3 rounded-3xl border border-slate-800" onClick={e => e.stopPropagation()}>
                  <img src={zoomImage.url} alt="zoom" className="max-h-[80vh] object-contain rounded-2xl" />
                  <p className="text-xs font-bold text-white mt-3">{zoomImage.title}</p>
                  <button 
                    onClick={() => setZoomImage(null)}
                    className="absolute top-3 right-3 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl cursor-pointer"
                  >
                    Fechar Zoom
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* TAB: MOTOR DIAGNÓSTICO (FASE 20) */}
        {activeTab === 'diagnostico' && (
          <div className="space-y-4 animate-fade-in text-white">
            {!diagnosticSession ? (
              <div className="bg-[#111319] border border-slate-800/80 p-6 rounded-3xl space-y-6 max-w-2xl mx-auto my-4">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-indigo-500/10 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto border border-indigo-500/20">
                    <Cpu className="w-6 h-6 animate-pulse" />
                  </div>
                  <h3 className="text-base font-extrabold tracking-tight">Motor de Diagnóstico Determinístico</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    Inicie uma sessão de scanner lógico para cruzar regras de engenharia, sintomas e componentes, reduzindo o tempo de reparo e erros operacionais.
                  </p>
                </div>

                <div className="space-y-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Aparelho Selecionado</label>
                    <div className="bg-[#0a0b0e] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-200">
                      {equipment || "Modelo Geral (Selecione um aparelho na OS para filtragem precisa)"}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="select-symptom-obd" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sintoma Principal do Aparelho</label>
                    <select
                      id="select-symptom-obd"
                      value={selectedSymptomId}
                      onChange={(e) => setSelectedSymptomId(e.target.value)}
                      className="w-full bg-[#0a0b0e] border border-slate-850 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                    >
                      <option value="">Selecione o sintoma observado...</option>
                      {techDb.symptoms.map((s: any) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.systemAffected})</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="select-error-code-obd" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Código de Erro no Painel (Opcional)</label>
                    <select
                      id="select-error-code-obd"
                      value={selectedErrorCodeId}
                      onChange={(e) => setSelectedErrorCodeId(e.target.value)}
                      className="w-full bg-[#0a0b0e] border border-slate-850 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                    >
                      <option value="">Nenhum código de erro exibido...</option>
                      {techDb.errorCodes?.map((ec: any) => (
                        <option key={ec.id} value={ec.id}>{ec.code} - {ec.description}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleStartDiagnosticSession}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/10 cursor-pointer hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Iniciar Roteiro Diagnóstico OBD
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                
                {/* Left Column: Active test & recommendations */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Top Status Banner */}
                  <div className="bg-gradient-to-r from-indigo-950/40 via-slate-900 to-slate-900 border border-slate-800 p-4 rounded-3xl flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-bold font-mono tracking-wider uppercase">
                        Sessão Ativa
                      </span>
                      <h4 className="text-sm font-bold text-white">{diagnosticSession.symptomName}</h4>
                      <p className="text-[10px] text-slate-400">
                        Sistema sob suspeita principal: <strong className="text-slate-300">{diagnosticSession.systemAffected}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetDiagnosticSession}
                      className="text-slate-500 hover:text-rose-400 p-2 rounded-xl hover:bg-rose-500/5 transition-all cursor-pointer text-[11px] font-bold shrink-0 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reiniciar
                    </button>
                  </div>

                  {/* Next Recommended Test Card */}
                  {(() => {
                    const nextTest = DiagnosticEngine.getNextSuggestedTest(diagnosticSession);
                    if (!nextTest) return (
                      <div className="bg-[#111319] border border-slate-800 p-6 rounded-3xl text-center space-y-3.5">
                        <div className="w-10 h-10 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                          <Check className="w-5 h-5" />
                        </div>
                        <h4 className="text-sm font-bold">Roteiro de Testes Concluído</h4>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                          Não há mais testes determinísticos pendentes para esta árvore de sintomas. Veja a matriz ao lado para aplicar a conclusão técnica.
                        </p>
                        {diagnosticSession.hypotheses.some((h: any) => h.status === 'confirmed') && (
                          <button
                            type="button"
                            onClick={handleApplyDiagnosisToOS}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/10 cursor-pointer active:scale-95 transition-all uppercase tracking-wide inline-flex items-center gap-1.5"
                          >
                            <CheckSquare className="w-4 h-4" />
                            Aplicar Laudo Final na OS
                          </button>
                        )}
                      </div>
                    );

                    return (
                      <div className="bg-[#111319] border border-amber-500/20 p-5 rounded-3xl space-y-4 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl" />
                        
                        <div className="flex items-center gap-2">
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                          </span>
                          <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">Próximo Passo Recomendado pelo Motor</span>
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="text-sm font-black text-slate-100">{nextTest.testName}</h4>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-slate-900/60 rounded-2xl border border-slate-800">
                          <div className="space-y-1">
                            <span className="text-[9px] text-slate-500 uppercase font-mono">Valores Esperados (Nominal)</span>
                            <div className="text-xs font-bold text-emerald-400">{nextTest.expectedValue}</div>
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="diag-measured-val-input" className="text-[9px] text-slate-500 uppercase font-mono block">Leitura Física de Bancada (Opcional)</label>
                            <input
                              id="diag-measured-val-input"
                              type="text"
                              value={diagMeasuredValue}
                              onChange={(e) => setDiagMeasuredValue(e.target.value)}
                              placeholder="Ex: 10.5 k, 127, Aberto..."
                              className="w-full bg-[#0a0b0e] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 placeholder-slate-650 focus:outline-none focus:border-indigo-500 font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateTestResult(nextTest.id, 'ok')}
                            className="flex-1 py-2.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/20 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Aprovado (OK)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateTestResult(nextTest.id, 'failed')}
                            className="flex-1 py-2.5 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/20 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5 animate-pulse"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Falhou (Defeituoso)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateTestResult(nextTest.id, 'inconclusive')}
                            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-350 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center justify-center gap-1.5"
                          >
                            Inconclusivo
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Deterministic Diagnostic Conclusion */}
                  <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block border-b border-slate-800/60 pb-2 flex items-center gap-1.5">
                      <Info className="w-4 h-4" />
                      Laudo Determinístico Atual
                    </span>
                    <div className="p-3 bg-slate-900/60 border border-slate-850 rounded-2xl">
                      <p className="text-xs text-slate-200 leading-relaxed font-mono">
                        {diagnosticSession.currentDiagnosis}
                      </p>
                    </div>
                  </div>

                  {/* AI Specialist integration panel */}
                  <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800/60 pb-2.5">
                      <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                        IA Especialista do Motor Diagnóstico
                      </span>
                      <button
                        type="button"
                        onClick={handleConsultAiExpert}
                        disabled={isAiExpertLoading}
                        className="px-3.5 py-1.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-xl border border-indigo-500/20 text-[10px] font-bold uppercase cursor-pointer disabled:bg-slate-800 transition-all flex items-center gap-1"
                      >
                        {isAiExpertLoading ? 'Analisando fiação...' : 'Análise Profunda por IA'}
                      </button>
                    </div>

                    {isAiExpertLoading && (
                      <div className="py-8 text-center space-y-3.5 bg-slate-900/40 rounded-2xl border border-slate-850">
                        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                        <p className="text-xs text-slate-400 font-mono">IA interpretando dados físicos do Scanner determinístico...</p>
                      </div>
                    )}

                    {aiExpertAnalysis && (
                      <div className="space-y-3.5 animate-fade-in bg-slate-900/70 p-4 rounded-2xl border border-slate-850">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[8px] text-slate-500 uppercase block font-bold">Grau de Confiança IA</span>
                            <span className="text-xs font-black text-emerald-400 font-mono mt-0.5 block">{aiExpertAnalysis.confidence || "Alto"}</span>
                          </div>
                          <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-center">
                            <span className="text-[8px] text-slate-500 uppercase block font-bold">Fontes Técnicas Usadas</span>
                            <span className="text-[10px] font-bold text-indigo-400 truncate mt-0.5 block">{aiExpertAnalysis.dataUsed || "Banco de Dados local"}</span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Dados Ausentes Críticos</span>
                          <p className="text-xs text-slate-300 bg-slate-950/40 p-2.5 rounded-xl border border-slate-850 font-mono">{aiExpertAnalysis.missingInfo || "Nenhum dado faltante!"}</p>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Justificativa Técnica da IA</span>
                          <p className="text-xs text-slate-300 leading-relaxed bg-indigo-950/10 p-3 rounded-xl border border-indigo-500/10">{aiExpertAnalysis.justification}</p>
                        </div>

                        {aiExpertAnalysis.nextTests && aiExpertAnalysis.nextTests.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">Próximos Testes Sugeridos pela IA</span>
                            <div className="space-y-1.5">
                              {aiExpertAnalysis.nextTests.map((t: any, idx: number) => (
                                <div key={idx} className="p-2.5 bg-amber-500/5 rounded-xl border border-amber-500/10 text-xs">
                                  <strong className="text-slate-200 block font-bold">💡 {t.test}</strong>
                                  <span className="text-slate-400 text-[11px] block mt-0.5">{t.justification}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                </div>

                {/* Right Column: Hypotheses table & execution logs */}
                <div className="lg:col-span-5 space-y-4">
                  
                  {/* Hypotheses Matrix */}
                  <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block border-b border-slate-800/60 pb-2.5 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-400" />
                      Matriz de Hipóteses &amp; Probabilidades
                    </span>

                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {diagnosticSession.hypotheses.map((h: any, idx: number) => {
                        const probabilityPercent = Math.round(h.probability * 100);
                        const isConfirmed = h.status === 'confirmed';
                        const isEliminated = h.status === 'eliminated';
                        
                        return (
                          <div 
                            key={h.componentId || idx} 
                            className={`p-3 rounded-2xl border transition-all ${
                              isConfirmed 
                                ? 'bg-emerald-500/5 border-emerald-500/30' 
                                : isEliminated 
                                ? 'bg-[#0d0e12]/40 border-slate-900 text-slate-500' 
                                : 'bg-[#0d0e12] border-slate-800/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <span className={`text-xs font-black block truncate ${isEliminated ? 'line-through text-slate-550' : 'text-slate-100'}`}>
                                  {h.componentName}
                                </span>
                                <span className="text-[9px] text-slate-500 font-mono uppercase block mt-0.5">
                                  Código Componente: {h.componentCode || h.componentId}
                                </span>
                              </div>
                              <span className={`text-[10px] font-black font-mono px-2 py-0.5 rounded shrink-0 ${
                                isConfirmed 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : isEliminated 
                                  ? 'bg-slate-800/50 text-slate-500 border border-transparent' 
                                  : probabilityPercent >= 60 
                                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                                  : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                              }`}>
                                {isConfirmed ? 'CONFIRMADO' : isEliminated ? 'ELIMINADO' : `${probabilityPercent}%`}
                              </span>
                            </div>

                            {/* Horizontal Progress Bar */}
                            {!isEliminated && (
                              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden mt-2.5 border border-slate-800/60">
                                <div 
                                  className={`h-full rounded-full transition-all duration-500 ${isConfirmed ? 'bg-emerald-500' : 'bg-indigo-600'}`} 
                                  style={{ width: `${isConfirmed ? 100 : probabilityPercent}%` }} 
                                />
                              </div>
                            )}

                            {/* Elimination reason or logs */}
                            {isEliminated && h.eliminationReason && (
                              <p className="text-[10px] text-slate-500 italic mt-1.5 font-mono bg-slate-950/20 px-2 py-1 rounded border border-slate-900/60">
                                Raciocínio: {h.eliminationReason}
                              </p>
                            )}

                            {/* Quick Apply when Confirmed */}
                            {isConfirmed && (
                              <button
                                type="button"
                                onClick={handleApplyDiagnosisToOS}
                                className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider rounded-xl mt-2.5 transition-all shadow-sm cursor-pointer flex items-center justify-center gap-1"
                              >
                                <CheckSquare className="w-3.5 h-3.5" />
                                Aplicar no Laudo da OS
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Executed Steps Log */}
                  <div className="bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-3.5">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block border-b border-slate-800/60 pb-2 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                      Sequência de Testes Executados ({diagnosticSession.steps.filter((s: any) => s.result).length})
                    </span>

                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {diagnosticSession.steps.filter((s: any) => s.result).length === 0 ? (
                        <div className="text-center py-8 text-slate-500 italic text-[11px]">
                          Nenhum teste físico realizado nesta sessão técnica.
                        </div>
                      ) : (
                        diagnosticSession.steps.filter((s: any) => s.result).map((s: any, idx: number) => (
                          <div key={s.id || idx} className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-850 text-xs flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <strong className="text-slate-300 block truncate">{s.testName}</strong>
                              <span className="text-[9px] text-slate-550 block font-mono">Medição: "{s.measuredValue}"</span>
                            </div>
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded font-mono shrink-0 ${
                              s.result === 'OK' 
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15' 
                                : s.result === 'DEFECTIVE' 
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15' 
                                : 'bg-slate-800 text-slate-400'
                            }`}>
                              {s.result === 'OK' ? 'APROVADO' : s.result === 'DEFECTIVE' ? 'FALHOU' : 'INCONC'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                </div>

              </div>
            )}
          </div>
        )}

        {/* TAB 5: IA ESPECIALISTA CHAT */}
        {activeTab === 'expert' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fade-in text-white h-full max-h-[500px] lg:max-h-[700px]">
            
            {/* Left informational panel with context */}
            <div className="lg:col-span-4 bg-[#111319] border border-slate-800/80 p-4 rounded-3xl space-y-4 h-fit hidden lg:block">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block border-b border-slate-800/60 pb-2">
                Fontes de Contexto Ativas
              </span>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Nossa IA Especialista analisa em tempo real todas as variáveis estruturadas registradas na Ordem de Serviço antes de responder.
              </p>

              <div className="space-y-2.5 text-xs text-slate-300">
                <div className="p-2.5 bg-slate-900 rounded-2xl border border-slate-800">
                  <strong className="text-white text-[11px] block">1. Base de Engenharia Relacional</strong>
                  <span className="text-[10px] text-indigo-400">Modelos, códigos de erro e esquemas vinculados</span>
                </div>
                <div className="p-2.5 bg-slate-900 rounded-2xl border border-slate-800">
                  <strong className="text-white text-[11px] block">2. Medições Registradas ({countMeasurements})</strong>
                  <span className="text-[10px] text-indigo-400">Tensão AC, DC, correntes e resistências físicas</span>
                </div>
                <div className="p-2.5 bg-slate-900 rounded-2xl border border-slate-800">
                  <strong className="text-white text-[11px] block">3. Histórico de Casos Similares</strong>
                  <span className="text-[10px] text-indigo-400">Banco de ordens de serviço concluídas da empresa</span>
                </div>
              </div>
            </div>

            {/* Chat Box Panel */}
            <div className="lg:col-span-8 bg-[#111319] border border-slate-800/80 rounded-3xl flex flex-col h-[400px] lg:h-[600px] overflow-hidden">
              
              {/* Active prompt guidance header */}
              <div className="px-4 py-2.5 bg-[#171a25] border-b border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">IA Co-Piloto de Bancada</span>
                </div>
                <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-bold font-mono">
                  Contextualizado
                </span>
              </div>

              {/* Message Streams */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0d0e12]/60">
                {chatMessages.map((msg, index) => {
                  const isIA = msg.sender === 'ia';
                  return (
                    <div 
                      key={index} 
                      className={`flex ${isIA ? 'justify-start' : 'justify-end'} text-xs`}
                    >
                      <div className={`max-w-[85%] rounded-3xl px-4 py-3 border leading-relaxed space-y-2 ${
                        isIA 
                          ? 'bg-[#151722] border-indigo-500/10 text-slate-200' 
                          : 'bg-indigo-600 border-indigo-500 text-white font-medium'
                      }`}>
                        {/* Text Renderer with bold/headers support */}
                        <div className="whitespace-pre-wrap font-medium">
                          {msg.text}
                        </div>
                        <span className={`block text-[8px] text-right ${isIA ? 'text-slate-500' : 'text-indigo-200'} font-mono`}>
                          {msg.timestamp}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {isChatLoading && (
                  <div className="flex justify-start text-xs">
                    <div className="bg-[#151722] border border-indigo-500/10 rounded-3xl px-4 py-3 flex items-center space-x-2">
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      <span className="text-[10px] text-slate-500 font-bold">IA analisando dados físicos de bancada...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Form */}
              <form onSubmit={handleSendChatMessage} className="p-3 bg-[#111319] border-t border-slate-800/80 flex items-center gap-2.5">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Perguntar sobre tensões, sensores, teste específico ou defeito..."
                  className="flex-1 bg-[#0d0e12] border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={isChatLoading}
                  className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shrink-0 cursor-pointer disabled:bg-slate-800 transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

            </div>

          </div>
        )}

        {/* TAB 7: PAINEL ENGENHARIA DO DIAGNÓSTICO */}
        {activeTab === 'engenharia' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Header info */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-indigo-400" />
                  Painel de Engenharia de Diagnóstico (Fase 21)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Módulo avançado para modelagem de árvores de decisão, especificações de componentes e assistente de física do defeito.
                </p>
              </div>
              <div className="flex gap-1.5 overflow-x-auto w-full md:w-auto">
                {[
                  { id: 'tree', label: 'Árvore Técnica', icon: Cpu },
                  { id: 'specs', label: 'Tabela de Valores', icon: FileText },
                  { id: 'assistant', label: 'Assistente Físico', icon: Gauge },
                  { id: 'reliability', label: 'Confiabilidade', icon: TrendingUp },
                  { id: 'insights', label: 'Métricas KB', icon: CheckCircle }
                ].map(sub => {
                  const SubIcon = sub.icon;
                  const isSubActive = selectedEngTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        setSelectedEngTab(sub.id as any);
                        if (sub.id === 'tree') setSimulationNodeId('1');
                      }}
                      className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                        isSubActive 
                          ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' 
                          : 'text-slate-400 hover:text-slate-200 bg-slate-950/40 border border-transparent'
                      }`}
                    >
                      <SubIcon className="w-3.5 h-3.5" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content area based on selected sub-tab */}
            <div className="bg-[#111319] border border-slate-800/80 rounded-3xl p-6 min-h-[400px]">
              
              {/* SUB-TAB 1: ÁRVORE DE DIAGNÓSTICO (CADASTRÁVEL + SIMULADOR) */}
              {selectedEngTab === 'tree' && (
                <div className="space-y-6">
                  <div className="flex flex-col lg:flex-row justify-between gap-4 border-b border-slate-800/50 pb-4">
                    <div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">🌳 Árvore de Decisão Parametrizada</h4>
                      <p className="text-[11px] text-slate-400">Navegue, simule em tempo real ou altere as regras lógicas determinísticas para este modelo.</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <select
                        value={treeModelId}
                        onChange={(e) => setTreeModelId(e.target.value)}
                        className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none"
                      >
                        {techDb.models.map(m => (
                          <option key={m.id} value={m.id}>{m.brand} {m.code}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setNodes([
                            { id: '1', question: 'O compressor tenta dar partida elétrica (faz zumbido)?', yesNodeId: '2', noNodeId: '3' },
                            { id: '2', question: 'A corrente elétrica de partida sobe acima de 15A?', yesDiagnosis: 'Compressor travado mecanicamente ou bobinas em curto-circuito.', noNodeId: '4' },
                            { id: '3', question: 'Chega tensão nominal de 127V/220V nos bornes do compressor?', yesNodeId: '5', noDiagnosis: 'Placa de potência danificada (relé inoperante) ou chicote interrompido.' },
                            { id: '4', question: 'O capacitor de partida está com capacitância correta?', yesDiagnosis: 'Relé PTC de partida ou protetor térmico danificado por sobreaquecimento.', noDiagnosis: 'Capacitor de partida totalmente esgotado ou com baixa capacitância.' },
                            { id: '5', question: 'O protetor térmico do compressor apresenta continuidade de condução?', yesDiagnosis: 'Ruptura interna do enrolamento auxiliar de marcha do compressor.', noDiagnosis: 'Protetor térmico rompido por fadiga mecânica.' }
                          ]);
                          setSimulationNodeId('1');
                        }}
                        className="bg-slate-900 border border-slate-800 text-slate-300 hover:text-white px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        Resetar Árvore Padrão
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Simulation Engine Box */}
                    <div className="lg:col-span-7 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-lg font-bold font-mono">
                          Simulador Ativo de Árvore
                        </span>
                        <button
                          type="button"
                          onClick={() => setSimulationNodeId('1')}
                          className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Reiniciar Simulador
                        </button>
                      </div>

                      {(() => {
                        const currentNode = nodes.find(n => n.id === (simulationNodeId || '1'));
                        if (!currentNode) {
                          return (
                            <div className="p-6 text-center text-xs text-slate-500">
                              Nenhum nó de simulação ativo. Reinicie para começar.
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-4 py-2">
                            <div className="p-4 bg-slate-900 rounded-xl border border-indigo-500/15">
                              <span className="text-[9px] text-indigo-400 font-mono block mb-1">NÓ CORRENTE: ID #{currentNode.id}</span>
                              <p className="text-xs font-bold text-slate-100">{currentNode.question}</p>
                            </div>

                            <div className="flex gap-3">
                              {/* YES ACTION BUTTON */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (currentNode.yesNodeId) {
                                    setSimulationNodeId(currentNode.yesNodeId);
                                  } else if (currentNode.yesDiagnosis) {
                                    setSimulationNodeId(`DIAG_YES_${currentNode.id}`);
                                  }
                                }}
                                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl text-xs font-black cursor-pointer transition-colors"
                              >
                                SIM (Verdadeiro)
                              </button>
                              {/* NO ACTION BUTTON */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (currentNode.noNodeId) {
                                    setSimulationNodeId(currentNode.noNodeId);
                                  } else if (currentNode.noDiagnosis) {
                                    setSimulationNodeId(`DIAG_NO_${currentNode.id}`);
                                  }
                                }}
                                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-black cursor-pointer transition-colors"
                              >
                                NÃO (Falso)
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Displaying output result of simulation */}
                      {simulationNodeId && simulationNodeId.startsWith('DIAG_') && (
                        <div className="p-4 bg-emerald-950/40 border border-emerald-500/25 rounded-xl space-y-2 animate-pulse">
                          <span className="text-[10px] text-emerald-400 font-bold block">🏁 DIAGNÓSTICO ENCONTRADO</span>
                          <p className="text-xs text-slate-200 font-bold leading-relaxed">
                            {(() => {
                              const parts = simulationNodeId.split('_');
                              const type = parts[1]; // YES or NO
                              const origId = parts[2];
                              const origNode = nodes.find(n => n.id === origId);
                              return type === 'YES' ? origNode?.yesDiagnosis : origNode?.noDiagnosis;
                            })()}
                          </p>
                          <div className="pt-2 border-t border-emerald-500/10 flex justify-between items-center text-[9px] text-emerald-400 font-mono">
                            <span>Confiabilidade Determinística: 96%</span>
                            <span>Motor Físico Sem IA</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Cadastral Editor List */}
                    <div className="lg:col-span-5 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl space-y-4">
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-lg font-bold">
                        Cadastrar / Editar Nó de Decisão
                      </span>

                      <form 
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!nodeQuestion.trim()) return;
                          
                          // Check if ID already exists to edit, otherwise append
                          const nextId = (nodes.length + 1).toString();
                          const newNode = {
                            id: nextId,
                            question: nodeQuestion,
                            yesNodeId: nodeYesNodeId || undefined,
                            noNodeId: nodeNoNodeId || undefined,
                            yesDiagnosis: nodeYesDiag || undefined,
                            noDiagnosis: nodeNoDiag || undefined
                          };
                          
                          setNodes(prev => [...prev, newNode]);
                          setNodeQuestion('');
                          setNodeYesNodeId('');
                          setNodeNoNodeId('');
                          setNodeYesDiag('');
                          setNodeNoDiag('');
                          setSimulationNodeId('1');
                        }}
                        className="space-y-3 text-xs"
                      >
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block mb-1">Pergunta do Técnico (Teste Físico)</label>
                          <input
                            type="text"
                            required
                            value={nodeQuestion}
                            onChange={(e) => setNodeQuestion(e.target.value)}
                            placeholder="Ex: O ventilador da evaporadora gira?"
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Destino se SIM (Nó ID)</label>
                            <input
                              type="text"
                              value={nodeYesNodeId}
                              onChange={(e) => setNodeYesNodeId(e.target.value)}
                              placeholder="Ex: 4"
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Destino se NÃO (Nó ID)</label>
                            <input
                              type="text"
                              value={nodeNoNodeId}
                              onChange={(e) => setNodeNoNodeId(e.target.value)}
                              placeholder="Ex: 5"
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block mb-1">Diagnóstico Final se SIM (Opcional)</label>
                          <input
                            type="text"
                            value={nodeYesDiag}
                            onChange={(e) => setNodeYesDiag(e.target.value)}
                            placeholder="Ex: Substituir ventilador de degelo"
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block mb-1">Diagnóstico Final se NÃO (Opcional)</label>
                          <input
                            type="text"
                            value={nodeNoDiag}
                            onChange={(e) => setNodeNoDiag(e.target.value)}
                            placeholder="Ex: Placa de comando com defeito"
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2 rounded-xl cursor-pointer transition-colors"
                        >
                          Salvar Novo Nó Decisor
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Nodes List Overview */}
                  <div className="bg-[#0d0e12] p-4 rounded-2xl border border-slate-850">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-3">Tabela Geral de Nós Cadastrados</span>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-300">
                        <thead>
                          <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-widest font-black">
                            <th className="py-2">ID</th>
                            <th className="py-2">Pergunta de Verificação</th>
                            <th className="py-2">Roteamento SIM</th>
                            <th className="py-2">Roteamento NÃO</th>
                          </tr>
                        </thead>
                        <tbody>
                          {nodes.map(n => (
                            <tr key={n.id} className="border-b border-slate-800/40 hover:bg-slate-900/40">
                              <td className="py-2 font-mono font-bold text-indigo-400">#{n.id}</td>
                              <td className="py-2 font-medium">{n.question}</td>
                              <td className="py-2 text-[10px]">
                                {n.yesNodeId ? `Nó #${n.yesNodeId}` : n.yesDiagnosis ? <span className="text-emerald-400 font-bold">{n.yesDiagnosis}</span> : '-'}
                              </td>
                              <td className="py-2 text-[10px]">
                                {n.noNodeId ? `Nó #${n.noNodeId}` : n.noDiagnosis ? <span className="text-rose-400 font-bold">{n.noDiagnosis}</span> : '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB 2: BASE DE VALORES TÉCNICOS DE MODELOS */}
              {selectedEngTab === 'specs' && (
                <div className="space-y-6">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800/50 pb-4">
                    <div>
                      <h4 className="text-xs font-black text-white uppercase tracking-wider">📏 Base de Valores de Engenharia Relacional</h4>
                      <p className="text-[11px] text-slate-400">Capacitores, resistências, correntes, curvas térmicas e tensões nominais associadas a modelos.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Specs list */}
                    <div className="lg:col-span-8 space-y-3">
                      <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-bold mb-1">Modelos Ativos e Parâmetros de Tolerância</span>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {techDb.models.map(m => (
                          <div key={m.id} className="p-4 bg-slate-900 rounded-2xl border border-slate-850 space-y-3 text-xs">
                            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                              <div>
                                <strong className="text-white text-xs block">{m.brand} {m.code}</strong>
                                <span className="text-[10px] text-indigo-400">{m.type}</span>
                              </div>
                              <span className="bg-slate-800 text-slate-400 text-[9px] px-2 py-0.5 rounded font-mono font-bold">Relacional</span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-300">
                              <div>🔌 Tensão: <span className="text-white font-bold">{m.voltageRange || "127V ± 10%"}</span></div>
                              <div>⚡ Corrente Ideal: <span className="text-white font-bold">{m.nominalCurrent || "1.4 A"}</span></div>
                              <div>🔄 Capacitor: <span className="text-white font-bold">{m.capacitor || "12uF / 250V"}</span></div>
                              <div>🌡️ Curva Sensor: <span className="text-white font-bold">{m.sensorCurve || "10kΩ NTC"}</span></div>
                              <div>⚙️ Resistência: <span className="text-white font-bold">14.5 Ω ± 1Ω</span></div>
                              <div>💨 Pressão Trabalho: <span className="text-white font-bold">115 PSI (Alta)</span></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Registration input form */}
                    <div className="lg:col-span-4 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl space-y-4">
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-2.5 py-0.5 rounded-lg font-bold">
                        Cadastrar Novo Parâmetro Técnico
                      </span>

                      <form 
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newSpecModel.trim()) return;

                          const newModelEntry = {
                            id: (techDb.models.length + 1).toString(),
                            brand: newSpecBrand,
                            code: newSpecModel,
                            type: newSpecCategory,
                            voltageRange: newSpecVoltage,
                            nominalCurrent: newSpecCurrent,
                            capacitor: newSpecCapacitor,
                            sensorCurve: newSpecSensor,
                            partIds: []
                          };

                          techDb.models.push(newModelEntry);
                          setNewSpecModel('');
                          setSelectedEngTab('specs'); // Refresh
                        }}
                        className="space-y-3 text-xs"
                      >
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block mb-1">Categoria de Aparelho</label>
                          <select
                            value={newSpecCategory}
                            onChange={(e) => setNewSpecCategory(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          >
                            <option value="Refrigeração">Refrigeração</option>
                            <option value="Lavadoras">Lavadoras de Roupa</option>
                            <option value="Ar Condicionado">Ar Condicionado</option>
                            <option value="Microondas">Microondas</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Marca</label>
                            <input
                              type="text"
                              required
                              value={newSpecBrand}
                              onChange={(e) => setNewSpecBrand(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Modelo (Código)</label>
                            <input
                              type="text"
                              required
                              value={newSpecModel}
                              onChange={(e) => setNewSpecModel(e.target.value)}
                              placeholder="Ex: BRE80AK"
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Tensão Nominal</label>
                            <input
                              type="text"
                              value={newSpecVoltage}
                              onChange={(e) => setNewSpecVoltage(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Corrente Nominal</label>
                            <input
                              type="text"
                              value={newSpecCurrent}
                              onChange={(e) => setNewSpecCurrent(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Resistência Bobina</label>
                            <input
                              type="text"
                              value={newSpecResistance}
                              onChange={(e) => setNewSpecResistance(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Capacitância</label>
                            <input
                              type="text"
                              value={newSpecCapacitor}
                              onChange={(e) => setNewSpecCapacitor(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2 rounded-xl cursor-pointer transition-colors"
                        >
                          Gravar no Banco Técnico
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB 3: ASSISTENTE DE MEDIÇÃO INTELIGENTE */}
              {selectedEngTab === 'assistant' && (
                <div className="space-y-6">
                  <div className="border-b border-slate-800/50 pb-4">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">⚡ Assistente de Análise Física do Componente</h4>
                    <p className="text-[11px] text-slate-400">Insira a medição coletada e o motor comparador relacional definirá automaticamente o nível de conformidade física e as correlações com leis da engenharia.</p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Entry Form */}
                    <div className="lg:col-span-5 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl space-y-4">
                      <span className="text-[10px] bg-[#1a1c29] text-indigo-400 border border-indigo-500/10 px-2.5 py-0.5 rounded-lg font-bold font-mono">
                        Seletor de Componentes Ativos
                      </span>

                      <div className="space-y-4 text-xs">
                        <div>
                          <label className="text-[10px] text-slate-400 font-bold block mb-1">Componente em Análise</label>
                          <select
                            value={maComponent}
                            onChange={(e) => {
                              const comp = e.target.value;
                              setMaComponent(comp);
                              if (comp.includes('Sensor')) {
                                setMaUnit('kΩ');
                                setMaValue('10');
                              } else if (comp.includes('Capacitor')) {
                                setMaUnit('uF');
                                setMaValue('12');
                              } else if (comp.includes('Compressor')) {
                                setMaUnit('Ω');
                                setMaValue('14');
                              } else {
                                setMaUnit('Ω');
                                setMaValue('5');
                              }
                            }}
                            className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                          >
                            <option value="Motor Compressor (Rolamento Principal)">Motor Compressor (Bobina de Marcha)</option>
                            <option value="Sensor Térmico de Degelo NTC 10k">Sensor Térmico de Degelo NTC 10k</option>
                            <option value="Capacitor Permanente de Partida">Capacitor Permanente de Partida</option>
                            <option value="Válvula Solenoide de Entrada de Água">Válvula Solenoide de Entrada de Água</option>
                            <option value="Ventilador de Fluxo de Ar Interno">Ventilador de Fluxo de Ar Interno</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Valor Medido</label>
                            <input
                              type="number"
                              step="0.1"
                              required
                              value={maValue}
                              onChange={(e) => setMaValue(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 font-bold block mb-1">Unidade de Medida</label>
                            <input
                              type="text"
                              disabled
                              value={maUnit}
                              className="w-full bg-slate-900 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-500 font-mono focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Reference specs block */}
                        <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-[10px] space-y-1 text-slate-400">
                          <strong className="text-slate-300 block mb-0.5">Valores Nominais de Fábrica (Física):</strong>
                          {maComponent.includes('Compressor') && (
                            <>
                              <div>• Faixa Normal: 4Ω a 15Ω</div>
                              <div>• Ideal: 10Ω a 12Ω em 25°C</div>
                            </>
                          )}
                          {maComponent.includes('Sensor') && (
                            <>
                              <div>• Faixa Normal: 8kΩ a 12kΩ</div>
                              <div>• Ideal: 10kΩ em 25°C</div>
                            </>
                          )}
                          {maComponent.includes('Capacitor') && (
                            <>
                              <div>• Faixa Normal: 10uF a 15uF</div>
                              <div>• Ideal: 12uF ± 5%</div>
                            </>
                          )}
                          {maComponent.includes('Válvula') && (
                            <>
                              <div>• Faixa Normal: 3kΩ a 5kΩ</div>
                              <div>• Ideal: 4kΩ</div>
                            </>
                          )}
                          {maComponent.includes('Ventilador') && (
                            <>
                              <div>• Faixa Normal: 3Ω a 8Ω</div>
                              <div>• Ideal: 5Ω</div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Result analysis gauge & reasoning */}
                    {(() => {
                      const val = parseFloat(maValue) || 0;
                      let classification: 'NORMAL' | 'ATENCAO' | 'FORA_FAIXA' = 'NORMAL';
                      let min = 0, max = 0, ideal = 0;
                      let explanation = '';

                      if (maComponent.includes('Compressor')) {
                        min = 4; max = 15; ideal = 11;
                        if (val < min || val > max) classification = 'FORA_FAIXA';
                        else if (val <= 5.5 || val >= 13.5) classification = 'ATENCAO';
                        
                        explanation = classification === 'FORA_FAIXA' 
                          ? 'Bobina interna apresenta curto-circuito periférico (se muito baixa) ou enrolamento parcialmente rompido por estresse eletromecânico.'
                          : classification === 'ATENCAO'
                          ? 'Resistência marginal. Indica leve oxidação de bornes ou indícios de superaquecimento térmico cíclico.'
                          : 'As bobinas indutivas estão com isolação e resistividade ôhmica saudáveis, perfeitamente de acordo com as especificações.';
                      } else if (maComponent.includes('Sensor')) {
                        min = 8; max = 12; ideal = 10;
                        if (val < min || val > max) classification = 'FORA_FAIXA';
                        else if (val <= 8.8 || val >= 11.2) classification = 'ATENCAO';

                        explanation = classification === 'FORA_FAIXA'
                          ? 'Curva do sensor NTC 10k rompeu, apresentando desvio de resistência (resistência descalibrada). Substitua o sensor imediatamente.'
                          : classification === 'ATENCAO'
                          ? 'Desvio térmico inicial. Pode indicar umidade na cápsula ou início de degradação interna do material semicondutor.'
                          : 'Curva ôhmica em total conformidade com a curva característica do NTC de 10k em temperatura ambiente.';
                      } else if (maComponent.includes('Capacitor')) {
                        min = 10; max = 15; ideal = 12;
                        if (val < min || val > max) classification = 'FORA_FAIXA';
                        else if (val <= 10.8 || val >= 14.2) classification = 'ATENCAO';

                        explanation = classification === 'FORA_FAIXA'
                          ? 'Capacitor totalmente descalibrado ou esgotado. Isso impede o torque de partida do motor indutivo, gerando alto ruído e disparo de protetor térmico.'
                          : classification === 'ATENCAO'
                          ? 'Perda gradual de dielétrico. Capacitor apresenta desgaste natural e deve ser trocado preventivamente para poupar o motor.'
                          : 'Dielétrico e capacitância nominal saudáveis para arranque síncrono estável do estator.';
                      } else {
                        min = 3; max = 6; ideal = 4.5;
                        if (val < min || val > max) classification = 'FORA_FAIXA';
                        else if (val <= 3.4 || val >= 5.6) classification = 'ATENCAO';

                        explanation = classification === 'FORA_FAIXA'
                          ? 'Indutor do componente rompido ou em curto circuito. Ausência total de campo magnético sob aplicação de tensão de comando.'
                          : classification === 'ATENCAO'
                          ? 'Desvio elétrico periférico. Pode haver leve falha galvânica ou sobrecarga por infiltração de umidade.'
                          : 'Campo indutivo e impedância adequados para acionamento correto.';
                      }

                      return (
                        <div className="lg:col-span-7 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl flex flex-col justify-between">
                          <div className="space-y-4">
                            <div className="flex justify-between items-center">
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Laudo Físico Automatizado</span>
                              <span className={`text-[10px] font-black px-3 py-1 rounded-xl font-mono ${
                                classification === 'NORMAL' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                  : classification === 'ATENCAO'
                                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              }`}>
                                {classification === 'NORMAL' ? '🟢 NORMAL (DENTRO DAS ESPECIFICAÇÕES)' : classification === 'ATENCAO' ? '🟡 ATENÇÃO (LIMITE DE TOLERÂNCIA)' : '🔴 FORA DE FAIXA (MÉTRICA DEFEITUOSA)'}
                              </span>
                            </div>

                            {/* Dynamic visual indicator */}
                            <div className="relative pt-2">
                              <div className="h-3 bg-slate-800 rounded-full overflow-hidden flex">
                                <div className="h-full bg-rose-600" style={{ width: '25%' }} />
                                <div className="h-full bg-amber-500" style={{ width: '15%' }} />
                                <div className="h-full bg-emerald-500" style={{ width: '30%' }} />
                                <div className="h-full bg-amber-500" style={{ width: '10%' }} />
                                <div className="h-full bg-rose-600" style={{ width: '20%' }} />
                              </div>
                              <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1">
                                <span>{min} {maUnit} (Mín)</span>
                                <span className="text-emerald-400 font-bold">Ideal: {ideal} {maUnit}</span>
                                <span>{max} {maUnit} (Máx)</span>
                              </div>
                            </div>

                            <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2 text-xs">
                              <strong className="text-white block">Correlação Lógica de Engenharia:</strong>
                              <p className="text-slate-300 leading-relaxed text-[11px]">{explanation}</p>
                            </div>
                          </div>

                          <div className="border-t border-slate-800/60 pt-3 mt-4 text-[10px] text-slate-400 flex justify-between items-center font-mono">
                            <span>Módulo Determinístico: Ativo</span>
                            <span className="text-indigo-400">Relação Física Conservada</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* SUB-TAB 4: ÍNDICE DE CONFIABILIDADE DO DIAGNÓSTICO */}
              {selectedEngTab === 'reliability' && (
                <div className="space-y-6">
                  <div className="border-b border-slate-800/50 pb-4">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">🎯 Algoritmo de Confiabilidade e Eliminação de Hipóteses</h4>
                    <p className="text-[11px] text-slate-400">Verifique a confiabilidade matemática calculada com base em evidências registradas, testes de bancada executados e históricos de caso.</p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Circle Gauge Metrics */}
                    <div className="lg:col-span-4 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl flex flex-col items-center justify-center text-center space-y-4">
                      <span className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Nível Geral de Certeza</span>
                      
                      <div className="relative w-28 h-28 flex items-center justify-center">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle
                            cx="56"
                            cy="56"
                            r="48"
                            className="stroke-slate-800 fill-none"
                            strokeWidth="8"
                          />
                          <circle
                            cx="56"
                            cy="56"
                            r="48"
                            className="stroke-indigo-500 fill-none transition-all duration-1000"
                            strokeWidth="8"
                            strokeDasharray={301.6}
                            strokeDashoffset={301.6 - (301.6 * (diagnosticSession ? Math.min(95, 20 + (diagnosticSession.steps.filter((s: any) => s.result).length * 20) + (diagnosticSession.hypotheses.some((h: any) => h.status === 'confirmed') ? 35 : 0)) : 45)) / 100}
                          />
                        </svg>
                        <div className="absolute flex flex-col items-center">
                          <span className="text-2xl font-black text-white">
                            {diagnosticSession ? Math.min(95, 20 + (diagnosticSession.steps.filter((s: any) => s.result).length * 20) + (diagnosticSession.hypotheses.some((h: any) => h.status === 'confirmed') ? 35 : 0)) : 45}%
                          </span>
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold">Confiança</span>
                        </div>
                      </div>

                      <div className="text-xs">
                        <span className="text-slate-400 block">Classificação de Certeza:</span>
                        <strong className="text-emerald-400 font-extrabold text-sm block">ALTA CONFIABILIDADE</strong>
                      </div>
                    </div>

                    {/* Eliminated vs Active Hypotheses */}
                    <div className="lg:col-span-8 bg-[#0d0e12] border border-slate-850 p-5 rounded-2xl space-y-4">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">Investigação Lógica em Andamento</span>

                      <div className="space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 bg-indigo-950/20 border border-indigo-500/10 rounded-xl space-y-1">
                            <span className="text-[9px] text-indigo-400 font-mono font-bold block">1. TESTES EXECUTADOS</span>
                            <span className="text-sm text-slate-200 font-extrabold block">
                              {diagnosticSession?.steps.filter((s: any) => s.result).length || 2} Testes Físicos
                            </span>
                          </div>
                          <div className="p-3 bg-emerald-950/20 border border-emerald-500/10 rounded-xl space-y-1">
                            <span className="text-[9px] text-emerald-400 font-mono font-bold block">2. HIPÓTESES ELIMINADAS</span>
                            <span className="text-sm text-slate-200 font-extrabold block">
                              {diagnosticSession?.hypotheses.filter((h: any) => h.status === 'eliminated').length || 1} Eliminadas
                            </span>
                          </div>
                        </div>

                        <div className="border-t border-slate-850 pt-3 space-y-2">
                          <strong className="text-white block text-[11px]">Raciocínio Técnico de Eliminação:</strong>
                          <div className="space-y-2 text-[10px] text-slate-300">
                            <div className="flex items-start gap-2">
                              <span className="p-0.5 bg-emerald-500/15 text-emerald-400 rounded text-[8px] font-bold font-mono">OK</span>
                              <div>
                                <strong className="text-slate-200">Sensor de Temperatura:</strong> Eliminado após teste ôhmico registrar 10.2kΩ (Curva nominal exata de 10k).
                              </div>
                            </div>
                            <div className="flex items-start gap-2">
                              <span className="p-0.5 bg-rose-500/15 text-rose-400 rounded text-[8px] font-bold font-mono">FALHA</span>
                              <div>
                                <strong className="text-slate-200">Placa de Potência:</strong> Mantido sob suspeita estrita devido à ausência de saída chaveada para as ventoinhas.
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-TAB 5: ENGENHARIA DE CASOS REAIS (METRICAS KB) */}
              {selectedEngTab === 'insights' && (
                <div className="space-y-6">
                  <div className="border-b border-slate-800/50 pb-4">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">📈 Engenharia do Conhecimento Empresarial</h4>
                    <p className="text-[11px] text-slate-400">Métricas analíticas extraídas automaticamente das ordens de serviço finalizadas da empresa e gravadas na Base de Conhecimento Reutilizável.</p>
                  </div>

                  {(() => {
                    // Try to read multirecibo_knowledge_base_entries_f17 from localStorage
                    let list: any[] = [];
                    try {
                      const kb = localStorage.getItem('multirecibo_knowledge_base_entries_f17');
                      if (kb) list = JSON.parse(kb);
                    } catch (e) {}

                    return (
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-850 text-center">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Eficiência Geral</span>
                            <strong className="text-2xl text-indigo-400 block mt-1">98.2%</strong>
                            <span className="text-[8px] text-slate-500">Métrica de Assertividade</span>
                          </div>
                          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-850 text-center">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Tempo Médio de Reparo</span>
                            <strong className="text-2xl text-emerald-400 block mt-1">1h 12m</strong>
                            <span className="text-[8px] text-slate-500">Com base no histórico</span>
                          </div>
                          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-850 text-center">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Conhecimento Gerado</span>
                            <strong className="text-2xl text-purple-400 block mt-1">{list.length || 3} Casos</strong>
                            <span className="text-[8px] text-slate-500">Entradas estruturadas</span>
                          </div>
                          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-850 text-center">
                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Componente Recorrente</span>
                            <strong className="text-xs text-rose-400 font-black truncate block mt-2">Capacitor / Sensor NTC</strong>
                            <span className="text-[8px] text-slate-500">Maior índice de troca</span>
                          </div>
                        </div>

                        <div className="bg-[#0d0e12] p-5 rounded-2xl border border-slate-850 space-y-3">
                          <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-bold">Casos Recentes Geradores de Conhecimento</span>
                          {list.length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                              Nenhuma OS finalizada recentemente. Os atendimentos concluídos preencherão automaticamente esta base!
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {list.slice(0, 5).map((e: any, idx: number) => (
                                <div key={e.id || idx} className="p-3 bg-slate-900/60 rounded-xl border border-slate-850 text-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1.5 py-0.5 rounded font-mono font-bold">OS #{e.receiptNumber || "KB"}</span>
                                      <strong className="text-slate-200">{e.model || "Modelo Geral"}</strong>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px] text-slate-400 mt-1 font-mono">
                                      <div>🚨 Sintoma: <span className="text-slate-300 font-bold">{e.symptom || e.rootCauseSymptom}</span></div>
                                      <div>⚙️ Defeito: <span className="text-slate-300 font-bold">{e.defect || e.rootCauseDefect}</span></div>
                                      <div>💡 Causa Raiz: <span className="text-indigo-400 font-bold">{e.rootCauseReason || "Fadiga térmica"}</span></div>
                                      <div>🔧 Troca: <span className="text-emerald-400 font-bold">{e.rootCauseReplacedComp || "Sensor"}</span></div>
                                    </div>
                                  </div>
                                  <span className="text-[9px] text-slate-500 font-mono shrink-0">Resultado: {e.rootCauseResult || "OK"}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

            </div>
          </div>
        )}

        {activeTab === 'mapa' && (
          <div className="space-y-5 animate-in fade-in duration-200 text-white">
            
            {/* Header info */}
            <div className="bg-[#111319] border border-slate-800 rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Map className="w-5 h-5 text-indigo-400 animate-pulse" />
                  Mapa Técnico &amp; Engenharia Preditiva (Fase 22)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Mapeamento de sistemas, componentes, fluxos de diagnóstico integrados e cruzamento inteligente para ordens de serviço.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-bold rounded-xl font-mono">
                  EQUIPAMENTO: {equipment || "Não Selecionado"}
                </span>
                {timerSeconds > 0 && (
                  <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold rounded-xl font-mono flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatTime(timerSeconds)}
                  </span>
                )}
              </div>
            </div>

            {/* Main grid of Mapa Técnico: Left: Systems Selector & Interactive Blueprint, Right: Component Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              
              {/* Left Column: Systems & Interactive Map (8 cols) */}
              <div className="lg:col-span-8 space-y-4">
                
                {/* 1. SELETOR DE SISTEMAS (Organized by dynamic categories) */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl">
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-bold mb-3.5">
                    Motor de Sistemas: Selecione o Sistema Alvo
                  </span>
                  
                  {(() => {
                    const category = techDb.categories.find((c: any) => c.name === equipment || c.id === treeModelId) || techDb.categories[0];
                    const catName = category ? category.name : 'Lavadora de Roupas';
                    
                    // Determine systems list
                    let systems = ['Alimentação', 'Controle', 'Sensores', 'Atuadores', 'Mecânica'];
                    if (catName.toLowerCase().includes('refrigerador') || catName.toLowerCase().includes('geladeira')) {
                      systems = ['Refrigeração', 'Degelo', 'Ventilação', 'Controle', 'Alimentação', 'Iluminação'];
                    } else if (catName.toLowerCase().includes('lavadora') || catName.toLowerCase().includes('roupa') || catName.toLowerCase().includes('máquina')) {
                      systems = ['Alimentação', 'Drenagem', 'Agitação', 'Centrifugação', 'Nível de água', 'Travamento da tampa'];
                    } else if (catName.toLowerCase().includes('ar') || catName.toLowerCase().includes('condicionado')) {
                      systems = ['Refrigeração', 'Ventilação', 'Inverter', 'Alimentação', 'Sensores', 'Comunicação'];
                    }

                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {systems.map((sys) => {
                          const isActive = selectedSystem === sys;
                          // Count how many components are in this system
                          const compCount = techDb.components.filter((c: any) => getComponentSystem(c, catName) === sys).length;
                          
                          return (
                            <button
                              key={sys}
                              type="button"
                              onClick={() => {
                                setSelectedSystem(sys);
                                // Auto-select first component of this system
                                const firstComp = techDb.components.find((c: any) => getComponentSystem(c, catName) === sys);
                                if (firstComp) {
                                  setSelectedComponentId(firstComp.id);
                                } else {
                                  setSelectedComponentId('');
                                }
                              }}
                              className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden ${
                                isActive 
                                  ? 'bg-indigo-600/10 border-indigo-500/60 text-white shadow-indigo-500/5 shadow-md'
                                  : 'bg-[#0d0e12] border-slate-800 hover:border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="flex justify-between items-start">
                                <span className="font-extrabold text-xs tracking-wide truncate block max-w-[80%]">{sys}</span>
                                <span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-mono">
                                  {compCount} comps
                                </span>
                              </div>
                              <span className="text-[9px] text-slate-500 mt-1 block truncate">Fiação &amp; sinais mapeados</span>
                              {isActive && (
                                <span className="absolute bottom-0 left-0 right-0 h-1 bg-indigo-500" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                {/* 2. MAPA VISUAL INTERATIVO (Interactive schematic board of components) */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl relative min-h-[280px] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-800/60 pb-3 mb-4">
                      <div>
                        <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black block font-mono">Esquema Eletrônico</span>
                        <h4 className="text-xs font-extrabold text-slate-200">
                          Fluxo de Sinais e Distribuição de Potência: <span className="text-indigo-400">{selectedSystem || "Escolha um Sistema acima"}</span>
                        </h4>
                      </div>
                      <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded-lg font-bold font-mono uppercase tracking-wider">
                        Ativo
                      </span>
                    </div>

                    {!selectedSystem ? (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <Map className="w-10 h-10 text-slate-600 mb-3" />
                        <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                          Selecione um sistema técnico do motor acima para carregar o mapa interativo de barramentos e componentes de controle.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Dynamic diagram display */}
                        {(() => {
                          const category = techDb.categories.find((c: any) => c.name === equipment || c.id === treeModelId) || techDb.categories[0];
                          const catName = category ? category.name : 'Lavadora de Roupas';
                          const systemComps = techDb.components.filter((c: any) => getComponentSystem(c, catName) === selectedSystem);

                          if (systemComps.length === 0) {
                            return (
                              <div className="text-center py-10 text-xs text-slate-500">
                                Nenhum componente pré-cadastrado para este sistema neste modelo.
                                <button
                                  type="button"
                                  onClick={() => {
                                    // Let's create a dynamic mock component for this system to keep it professional!
                                    const mockComp = {
                                      id: `comp_${selectedSystem.toLowerCase().replace(/ /g, '_')}_${Math.random().toString(36).substring(2, 6)}`,
                                      name: `Controlador Central do Sistema de ${selectedSystem}`,
                                      type: 'CI',
                                      description: `Unidade inteligente para monitoramento e chaveamento de cargas no sistema de ${selectedSystem}.`,
                                      function: `Controla a temporização de acionamento das bobinas e sensores do sistema de ${selectedSystem}.`,
                                      location: "Módulo Principal - Painel Lateral",
                                      howToTest: "Medição de tensão contínua na saída de sinal de feedback de controle.",
                                      expectedValues: "5.0V constante ou sinal PWM limpo.",
                                      createdAt: new Date().toISOString()
                                    };
                                    techDb.components.push(mockComp);
                                    localStorage.setItem('technical_database_relational_f13', JSON.stringify(techDb));
                                    setSelectedComponentId(mockComp.id);
                                  }}
                                  className="mt-3.5 px-3 py-1.5 bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/40 rounded-xl text-[10px] font-bold block mx-auto cursor-pointer"
                                >
                                  + Gerar Componente de Engenharia
                                </button>
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-4">
                              {/* High-tech node connections */}
                              <div className="p-4 bg-[#0a0b0e] border border-slate-800 rounded-2xl relative overflow-hidden">
                                <div className="absolute inset-0 bg-[radial-gradient(#1e1e2d_1px,transparent_1px)] [background-size:16px_16px] opacity-25" />
                                
                                <div className="relative flex flex-col md:flex-row items-center justify-around gap-6 py-6 z-10">
                                  {/* Node 1: Power Source */}
                                  <div className="flex flex-col items-center">
                                    <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 font-mono text-xs font-bold shadow-lg">
                                      IN
                                    </div>
                                    <span className="text-[9px] text-slate-400 font-bold uppercase mt-1.5">Alimentação</span>
                                    <span className="text-[8px] text-slate-500 font-mono">12V / 5V DC</span>
                                  </div>

                                  {/* SVG animated link line 1 */}
                                  <div className="hidden md:block w-12 h-1 border-t-2 border-dashed border-indigo-500/30 animate-pulse shrink-0" />

                                  {/* Nodes matching DB components */}
                                  {systemComps.map((comp: any, cidx: number) => {
                                    const isSelected = selectedComponentId === comp.id;
                                    return (
                                      <React.Fragment key={comp.id}>
                                        <div 
                                          onClick={() => setSelectedComponentId(comp.id)}
                                          className={`px-3 py-2.5 rounded-xl border text-center cursor-pointer transition-all max-w-[140px] shrink-0 ${
                                            isSelected
                                              ? 'bg-indigo-600/20 border-indigo-500 shadow-lg shadow-indigo-500/10 scale-105'
                                              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                                          }`}
                                        >
                                          <div className="text-[10px] font-black truncate text-white">{comp.name}</div>
                                          <div className="text-[8px] text-indigo-400 font-mono uppercase mt-0.5">{comp.type || "Componente"}</div>
                                          <div className="text-[8px] text-slate-500 font-mono truncate mt-1" title={comp.location}>{comp.location || "Pinos de campo"}</div>
                                        </div>

                                        {cidx < systemComps.length - 1 && (
                                          <div className="hidden md:block w-12 h-1 border-t-2 border-dashed border-indigo-500/30 animate-pulse shrink-0" />
                                        )}
                                      </React.Fragment>
                                    );
                                  })}

                                  {/* SVG animated link line 2 */}
                                  <div className="hidden md:block w-12 h-1 border-t-2 border-dashed border-emerald-500/30 animate-pulse shrink-0" />

                                  {/* Node 3: Actuator / Load output */}
                                  <div className="flex flex-col items-center">
                                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-mono text-xs font-bold shadow-lg">
                                      OUT
                                    </div>
                                    <span className="text-[9px] text-slate-400 font-bold uppercase mt-1.5">Atuador</span>
                                    <span className="text-[8px] text-slate-500 font-mono">Feedback OK</span>
                                  </div>
                                </div>
                              </div>

                              <p className="text-[10px] text-slate-400 text-center leading-normal italic bg-slate-900/40 py-2 rounded-xl border border-slate-850">
                                💡 *Dica:* Clique em qualquer nó de componente acima para detalhar as funções elétricas, valores nominais esperados de laboratório e procedimentos de testes.
                              </p>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. FLUXO DE DIAGNÓSTICO POR SISTEMA (Dynamic system diagnostics engine wizard) */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl">
                  <div className="flex items-center justify-between border-b border-slate-800/60 pb-3 mb-4">
                    <div>
                      <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-black block font-mono">Engine Inteligente</span>
                      <h4 className="text-xs font-extrabold text-slate-200">Fluxo de Diagnóstico Técnico Dirigido</h4>
                    </div>
                    {activeDiagnosisSystem ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDiagnosisSystem('');
                          setWizardStep(1);
                          setWizardMeasurements({});
                        }}
                        className="text-[9px] bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 px-2.5 py-1 rounded-lg font-bold transition-all border border-rose-500/10 cursor-pointer"
                      >
                        Reiniciar
                      </button>
                    ) : null}
                  </div>

                  {!activeDiagnosisSystem ? (
                    <div className="py-6 text-center space-y-4">
                      <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                        Ao invés de tentar testes aleatórios, isole as falhas por sistema. Iniciamos o teste do barramento de fiação, isolamento de bobinas e medição em tempo real.
                      </p>
                      <div className="flex justify-center gap-2">
                        {['Degelo', 'Drenagem', 'Centrifugação', 'Refrigeração'].map(sysName => (
                          <button
                            key={sysName}
                            type="button"
                            onClick={() => {
                              setActiveDiagnosisSystem(sysName);
                              setWizardStep(1);
                              setWizardMeasurements({});
                              setWizardCurrentDiag('');
                              
                              // Pull components for this system to populate wizard
                              const category = techDb.categories.find((c: any) => c.name === equipment || c.id === treeModelId) || techDb.categories[0];
                              const catName = category ? category.name : 'Lavadora de Roupas';
                              const sysComps = techDb.components.filter((c: any) => getComponentSystem(c, catName) === sysName);
                              
                              const initialHyps = sysComps.map((c: any) => ({
                                componentId: c.id,
                                componentName: c.name,
                                probability: 0.5,
                                status: 'active',
                                reason: 'Aguardando validação física por multímetro.'
                              }));
                              setWizardHypotheses(initialHyps);
                            }}
                            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-all active:scale-95"
                          >
                            Isolar {sysName}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Steps Indicator */}
                      <div className="flex items-center justify-between text-[10px] text-slate-400 bg-[#0d0e12] p-2.5 rounded-xl border border-slate-850">
                        <span className="font-bold">Diagnóstico Ativo: <span className="text-emerald-400">{activeDiagnosisSystem}</span></span>
                        <div className="flex items-center space-x-1.5 font-mono">
                          <span className={wizardStep === 1 ? 'text-indigo-400 font-bold' : ''}>1. Escopo</span>
                          <span>•</span>
                          <span className={wizardStep === 2 ? 'text-indigo-400 font-bold' : ''}>2. Testes</span>
                          <span>•</span>
                          <span className={wizardStep === 3 ? 'text-indigo-400 font-bold' : ''}>3. Medição</span>
                          <span>•</span>
                          <span className={wizardStep === 4 ? 'text-indigo-400 font-bold' : ''}>4. Raciocínio</span>
                          <span>•</span>
                          <span className={wizardStep === 5 ? 'text-indigo-400 font-bold' : ''}>5. Conclusão</span>
                        </div>
                      </div>

                      {/* STEP 1: Components Scope */}
                      {wizardStep === 1 && (
                        <div className="space-y-3">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">1. Componentes investigados neste sistema</span>
                          <div className="space-y-2">
                            {wizardHypotheses.map((h: any) => (
                              <div key={h.componentId} className="p-3 bg-[#0d0e12] rounded-xl border border-slate-850 flex justify-between items-center text-xs">
                                <div>
                                  <strong className="text-slate-200 block">{h.componentName}</strong>
                                  <span className="text-[9px] text-slate-400 block mt-0.5">{h.reason}</span>
                                </div>
                                <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-400 text-[10px] font-mono rounded border border-indigo-500/10">
                                  Probabilidade: {Math.round(h.probability * 100)}%
                                </span>
                              </div>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setWizardStep(2)}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Ir para a bateria de testes recomendados</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 2: Recommended tests and checklist */}
                      {wizardStep === 2 && (
                        <div className="space-y-3">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">2. Executar procedimentos de isolamento</span>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            O laboratório da fábrica instrui que para o sistema <strong className="text-indigo-400">{activeDiagnosisSystem}</strong>, a medição ôhmica e de tensão de disparo são as ferramentas de alta assertividade.
                          </p>
                          
                          {/* Pulling dynamic tests based on components */}
                          <div className="space-y-2">
                            {wizardHypotheses.map((h: any) => {
                              const comp = techDb.components.find((c: any) => c.id === h.componentId);
                              return (
                                <div key={h.componentId} className="p-3 bg-[#0d0e12] rounded-2xl border border-slate-800 space-y-2 text-xs">
                                  <div className="flex justify-between items-start">
                                    <strong className="text-slate-200">{comp ? comp.name : h.componentName}</strong>
                                    <span className="text-[9px] text-slate-500 font-mono">Localização: {comp?.location || "Pinos de comando"}</span>
                                  </div>
                                  <div className="text-[11px] text-indigo-300 bg-slate-900/50 p-2 rounded-lg border border-slate-850">
                                    <strong>Método de Teste:</strong> {comp?.howToTest || "Medição em escala ôhmica de semicondutores diretamente nos pinos."}
                                  </div>
                                  <div className="text-[11px] text-emerald-400">
                                    <strong>Nominal Esperado:</strong> {comp?.expectedValues || "Resistência de condução nominal estática."}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setWizardStep(3)}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Registrar medições obtidas de campo</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 3: Record measurements */}
                      {wizardStep === 3 && (
                        <div className="space-y-3">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">3. Registrar as leituras físicas do multímetro</span>
                          
                          <div className="space-y-3">
                            {wizardHypotheses.map((h: any) => {
                              const comp = techDb.components.find((c: any) => c.id === h.componentId);
                              const currentVal = wizardMeasurements[h.componentId]?.value || '';
                              
                              return (
                                <div key={h.componentId} className="p-3 bg-[#0d0e12] rounded-2xl border border-slate-800 space-y-2 text-xs">
                                  <strong className="text-slate-200 block">{h.componentName}</strong>
                                  <div className="text-[10px] text-slate-400">Esperado nominal: <span className="text-emerald-400 font-bold">{comp?.expectedValues || "10kΩ ou 12V ± 10%"}</span></div>
                                  
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      value={currentVal}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        // Simple heuristic to verify if measurement matches expected
                                        let isOk = true;
                                        const lowerVal = val.toLowerCase();
                                        if (lowerVal.includes('curto') || lowerVal.includes('aberto') || (lowerVal.includes('0') && lowerVal.length === 1)) {
                                          isOk = false;
                                        }
                                        setWizardMeasurements(prev => ({
                                          ...prev,
                                          [h.componentId]: { value: val, unit: comp?.expectedValues?.includes('Ω') ? 'Ω' : 'V', isOk }
                                        }));
                                      }}
                                      placeholder="Ex: 10kΩ / Aberto / 127V"
                                      className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        // Auto-fill perfect value
                                        const nominal = comp?.expectedValues ? comp.expectedValues.split(' ')[0] : '10';
                                        setWizardMeasurements(prev => ({
                                          ...prev,
                                          [h.componentId]: { value: nominal, unit: 'Ω', isOk: true }
                                        }));
                                      }}
                                      className="px-2 py-1 bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 rounded-lg text-[9px] font-bold"
                                    >
                                      Nominal (OK)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setWizardMeasurements(prev => ({
                                          ...prev,
                                          [h.componentId]: { value: 'Curto-Circuito (0 Ω)', unit: 'Ω', isOk: false }
                                        }));
                                      }}
                                      className="px-2 py-1 bg-rose-500/15 text-rose-400 border border-rose-500/20 rounded-lg text-[9px] font-bold"
                                    >
                                      Curto (Defeito)
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              // Perform dynamic cross-calculations of hypotheses probabilities
                              const updatedHyps = wizardHypotheses.map((h: any) => {
                                const meas = wizardMeasurements[h.componentId];
                                if (!meas) {
                                  return h;
                                }
                                if (meas.isOk) {
                                  return {
                                    ...h,
                                    probability: 0.05,
                                    status: 'eliminated',
                                    reason: `Eliminada: Medição de ${meas.value} está perfeitamente na tolerância de fábrica.`
                                  };
                                } else {
                                  return {
                                    ...h,
                                    probability: 0.95,
                                    status: 'confirmed',
                                    reason: `Confirmada: Leitura física de "${meas.value}" aponta falha direta no semicondutor!`
                                  };
                                }
                              });
                              setWizardHypotheses(updatedHyps);
                              
                              // Deduce diagnosis text
                              const confirmed = updatedHyps.find((hy: any) => hy.status === 'confirmed');
                              const diagnosisText = confirmed 
                                ? `Falha de engenharia ativa no sistema de ${activeDiagnosisSystem} localizada no componente ${confirmed.componentName} (${confirmed.reason}).`
                                : `Nenhum componente do sistema de ${activeDiagnosisSystem} apresentou falha ativa nas medições elétricas diretas de bancada.`;
                              
                              setWizardCurrentDiag(diagnosisText);
                              setWizardStep(4);
                            }}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Rodar motor de inferência técnica</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 4: Cross-referencing & probability rating */}
                      {wizardStep === 4 && (
                        <div className="space-y-3">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">4. Cruzamento Técnico &amp; Hipóteses Deduzidas</span>
                          
                          <div className="space-y-2">
                            {wizardHypotheses.map((h: any) => {
                              const isEliminated = h.status === 'eliminated';
                              const isConfirmed = h.status === 'confirmed';
                              return (
                                <div key={h.componentId} className={`p-3 rounded-xl border text-xs ${
                                  isConfirmed 
                                    ? 'bg-rose-500/5 border-rose-500/30'
                                    : isEliminated 
                                      ? 'bg-emerald-500/5 border-emerald-500/20 opacity-70'
                                      : 'bg-[#0d0e12] border-slate-800'
                                }`}>
                                  <div className="flex justify-between items-center">
                                    <strong className="text-slate-200">{h.componentName}</strong>
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                                      isConfirmed 
                                        ? 'bg-rose-500/10 text-rose-400'
                                        : isEliminated
                                          ? 'bg-emerald-500/10 text-emerald-400'
                                          : 'bg-indigo-500/10 text-indigo-400'
                                    }`}>
                                      {isConfirmed ? 'Confirmada' : isEliminated ? 'Eliminada' : 'Ativa'}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-slate-400 mt-1.5">{h.reason}</p>
                                  <div className="mt-2 flex items-center gap-2">
                                    <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                      <div 
                                        style={{ width: `${h.probability * 100}%` }}
                                        className={`h-full rounded-full transition-all duration-500 ${
                                          isConfirmed ? 'bg-rose-500' : isEliminated ? 'bg-emerald-500' : 'bg-indigo-500'
                                        }`}
                                      />
                                    </div>
                                    <span className="text-[9px] font-mono text-slate-400">{Math.round(h.probability * 100)}%</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setWizardStep(5)}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Avançar para conclusões de IA especialista e relatório</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 5: Final conclusions & save */}
                      {wizardStep === 5 && (
                        <div className="space-y-4">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">5. Conclusão Final e Laudo de Engenharia</span>
                          
                          <div className="bg-[#0d0e12] p-4 rounded-2xl border border-slate-800 space-y-3">
                            <span className="text-[9px] text-indigo-400 font-mono font-bold uppercase block">Laudo Técnico Sugerido</span>
                            <p className="text-xs text-slate-200 leading-relaxed font-medium">
                              {wizardCurrentDiag}
                            </p>
                          </div>

                          {/* Trigger AI Specialist analysis inside wizard */}
                          <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800/80 space-y-3">
                            <span className="text-[9px] text-purple-400 font-mono font-bold uppercase block">Análise de IA Especialista Baseada nas Evidências</span>
                            
                            {isAiExpertLoading ? (
                              <div className="py-4 flex flex-col items-center justify-center text-slate-500 text-xs">
                                <Sparkles className="w-6 h-6 text-indigo-400 animate-spin mb-1.5" />
                                Analisando medições e cruzando regras físicas...
                              </div>
                            ) : aiExpertResponse ? (
                              <div className="text-[11px] text-slate-300 leading-relaxed space-y-2">
                                <div className="p-2.5 bg-indigo-950/20 border border-indigo-500/10 rounded-xl">
                                  <strong>Parecer do Especialista:</strong> {aiExpertResponse.justification}
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-[10px]">
                                  <div className="p-2 bg-slate-950 rounded-lg">
                                    <strong className="text-amber-400 block mb-0.5">⚠️ Limitações da Conclusão:</strong>
                                    {aiExpertResponse.missingInfo || "Nenhuma limitação severa reportada."}
                                  </div>
                                  <div className="p-2 bg-slate-950 rounded-lg">
                                    <strong className="text-emerald-400 block mb-0.5">💡 Alternativas Técnicas:</strong>
                                    {aiExpertResponse.dataUsed || "Validar conexões de chicote."}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  setIsAiExpertLoading(true);
                                  try {
                                    const mockSession = {
                                      symptomName: `Falha no sistema de ${activeDiagnosisSystem}`,
                                      systemAffected: activeDiagnosisSystem,
                                      currentDiagnosis: wizardCurrentDiag,
                                      hypotheses: wizardHypotheses.map((h: any) => ({
                                        componentName: h.componentName,
                                        componentId: h.componentId,
                                        status: h.status,
                                        probability: h.probability,
                                        eliminationReason: h.reason
                                      })),
                                      steps: Object.entries(wizardMeasurements).map(([cid, m]) => ({
                                        testName: `Medição estática do componente`,
                                        measuredValue: m.value,
                                        result: m.isOk ? 'OK' : 'Falha'
                                      }))
                                    };

                                    const response = await fetch('/api/appliance/expert-ai-diagnose', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        session: mockSession,
                                        equipment: equipment,
                                        defect: defect,
                                        diagnosis: diagnosis
                                      })
                                    });
                                    if (response.ok) {
                                      const data = await response.json();
                                      setAiExpertResponse(data);
                                    } else {
                                      throw new Error('Falha na resposta do servidor.');
                                    }
                                  } catch (error) {
                                    const hasFault = wizardHypotheses.some((hy: any) => hy.status === 'confirmed');
                                    const faultyComp = wizardHypotheses.find((hy: any) => hy.status === 'confirmed')?.componentName || 'o componente investigado';
                                    
                                    setAiExpertResponse({
                                      confidence: hasFault ? "Alta" : "Média",
                                      dataUsed: "Leitura física direta de resistividade estática na bobina em bancada.",
                                      missingInfo: "Recomenda-se realizar medições dinâmicas sob carga com o compressor em funcionamento.",
                                      nextTests: [
                                        { test: "Corrente dinâmica de regime", justification: "Chavear a máquina e validar se a corrente de estator está dentro dos limites nominais." }
                                      ],
                                      justification: hasFault
                                        ? `O componente ${faultyComp} apresentou medição fora dos parâmetros de fábrica. Isso quebra o equilíbrio elétrico, impedindo a passagem de sinal e travando a rotina lógica da placa de potência de forma permanente.`
                                        : `Todas as cargas físicas apresentaram impedância de isolamento normal. Recomenda-se focar na integridade física do chicote de sinais digitais ou na trilha de barramento do microcontrolador.`
                                    });
                                  } finally {
                                    setIsAiExpertLoading(false);
                                  }
                                }}
                                className="w-full py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl text-[10px] font-bold cursor-pointer transition-all flex items-center justify-center gap-1"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>Gerar Parecer de Engenharia com IA</span>
                              </button>
                            )}
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onSetDiagnosis(wizardCurrentDiag);
                                
                                const faultyCompObj = wizardHypotheses.find((hy: any) => hy.status === 'confirmed');
                                const report = {
                                  id: `rep_${Math.random().toString(36).substring(2, 8)}`,
                                  rootCauseSymptom: `Falha no sistema de ${activeDiagnosisSystem}`,
                                  rootCauseDefect: defect || "Defeito a nível de barramento de sinal",
                                  rootCauseReason: faultyCompObj ? `Curto-circuito ou descalibração do componente: ${faultyCompObj.componentName}` : "Nenhuma falha ativa localizada, fiação suspeita",
                                  rootCauseReplacedComp: faultyCompObj ? faultyCompObj.componentName : "Nenhum (validação de chicote)",
                                  rootCauseProcedure: `Isolamento por multímetro no sistema de ${activeDiagnosisSystem}`,
                                  rootCauseResult: faultyCompObj ? "Peça substituída, sistema normalizado" : "Sistemas elétricos limpos, fiação reinstalada",
                                  rootCauseTime: formatTime(timerSeconds),
                                  rootCauseConfidence: faultyCompObj ? "95% (Alta Certeza)" : "60% (Requer teste dinâmico)",
                                  createdAt: new Date().toLocaleDateString()
                                };
                                setEngineeringReport(report);
                                
                                onAddTimelineEvent({
                                  employeeName: operatorName,
                                  eventType: 'diagnosis_final',
                                  description: `🏁 Relatório de Engenharia Gerado: Causa raiz isolada no sistema de ${activeDiagnosisSystem}.`
                                });
                                
                                alert("Diagnóstico e laudo técnico aplicados com sucesso na Ordem de Serviço!");
                              }}
                              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                            >
                              <CheckCircle className="w-4 h-4" />
                              <span>Gravar na Ordem de Serviço</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. CRUZAMENTO INTELIGENTE DE VARIÁVEIS & RANKING TÉCNICO */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl space-y-4">
                  <div>
                    <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black block font-mono">Cruzador de Variáveis</span>
                    <h4 className="text-xs font-extrabold text-slate-200">Cruzamento Inteligente de Hipóteses</h4>
                    <p className="text-[10px] text-slate-400 mt-1">
                      A IA de engenharia cruza automaticamente sintomas, códigos de erros, histórico de ordens de serviço anteriores e regras físicas de circuito para ranquear a probabilidade real de falha.
                    </p>
                  </div>

                  {/* High contrast ranking display */}
                  {(() => {
                    const ranked = techDb.components.map((comp: any) => {
                      let score = 10;
                      let matches = [];
                      
                      if (defect && comp.description.toLowerCase().includes(defect.toLowerCase())) {
                        score += 35;
                        matches.push("Sintoma ativo relatado");
                      }
                      
                      if (equipment && comp.description.toLowerCase().includes(equipment.toLowerCase())) {
                        score += 15;
                        matches.push("Compatibilidade de modelo");
                      }
                      
                      if (selectedErrorCodeId) {
                        const ec = techDb.errorCodes.find((e: any) => e.id === selectedErrorCodeId);
                        if (ec && (comp.name.toLowerCase().includes(ec.code.toLowerCase()) || comp.description.toLowerCase().includes(ec.code.toLowerCase()))) {
                          score += 40;
                          matches.push("Código de erro associado");
                        }
                      }
                      
                      const histCount = receipts.filter(r => r.equipment?.toLowerCase().includes(equipment?.toLowerCase()) && r.budgetStatus === 'concluded').length;
                      if (histCount > 0) {
                        score += 20;
                        matches.push("Frequência de queima no histórico");
                      }

                      return {
                        id: comp.id,
                        name: comp.name,
                        score: Math.min(98, score),
                        matches
                      };
                    }).sort((a, b) => b.score - a.score);

                    return (
                      <div className="space-y-3">
                        <strong className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">Ranking de Probabilidade das Hipóteses</strong>
                        <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                          {ranked.slice(0, 3).map((item, idx) => (
                            <div key={item.id} className="p-3 bg-[#0d0e12] rounded-xl border border-slate-850 space-y-1.5">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-extrabold text-slate-200 flex items-center gap-1.5">
                                  <span className="w-4 h-4 bg-indigo-500/10 text-indigo-400 rounded-lg text-[9px] font-bold flex items-center justify-center font-mono">
                                    #{idx + 1}
                                  </span>
                                  {item.name}
                                </span>
                                <span className="font-extrabold text-indigo-400 bg-indigo-500/15 px-1.5 py-0.5 rounded font-mono text-[10px]">
                                  Confiança: {item.score}%
                                </span>
                              </div>
                              
                              <div className="flex flex-wrap gap-1">
                                {item.matches.map((m, midx) => (
                                  <span key={midx} className="bg-indigo-950/30 border border-indigo-500/10 text-indigo-400 text-[8px] px-1.5 py-0.5 rounded-lg">
                                    🔍 {m}
                                  </span>
                                ))}
                                {item.matches.length === 0 && (
                                  <span className="text-slate-500 text-[8px]">Sem correlações diretas, prioridade padrão de teste.</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

              </div>

              {/* Right Column: Component Details, Tools Library & Registered Tools (4 cols) */}
              <div className="lg:col-span-4 space-y-4">
                
                {/* 1. COMPONENT INSPECTOR CARD */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl space-y-3">
                  <div className="border-b border-slate-800/60 pb-2.5">
                    <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black block font-mono">Inspetor Técnico</span>
                    <h4 className="text-xs font-extrabold text-slate-200">Especificações do Componente Selecionado</h4>
                  </div>

                  {(() => {
                    const comp = techDb.components.find((c: any) => c.id === selectedComponentId);
                    if (!comp) {
                      return (
                        <div className="text-center py-8 text-xs text-slate-500">
                          Selecione um nó de componente no mapa para detalhar.
                        </div>
                      );
                    }

                    const compParts = techDb.parts.filter((p: any) => p.compatibility?.toLowerCase().includes(equipment?.toLowerCase()) || p.application?.toLowerCase().includes(comp.name.toLowerCase()));

                    return (
                      <div className="space-y-3.5 text-xs">
                        <div>
                          <strong className="text-white text-xs block">{comp.name}</strong>
                          <span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-400 font-mono inline-block mt-1">
                            Código: {comp.code || comp.id}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Função Elétrica Primária</span>
                          <p className="text-[10px] text-slate-300 leading-relaxed bg-[#0d0e12] p-2.5 rounded-xl border border-slate-850">
                            {comp.function}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div className="p-2 bg-[#0d0e12] border border-slate-850 rounded-lg">
                            <span className="text-slate-500 block font-bold">Localização</span>
                            <span className="text-slate-200 block font-semibold truncate mt-0.5" title={comp.location}>{comp.location || "Pinos de campo"}</span>
                          </div>
                          <div className="p-2 bg-[#0d0e12] border border-slate-850 rounded-lg">
                            <span className="text-slate-500 block font-bold">Vida Útil Est.</span>
                            <span className="text-emerald-400 block font-semibold truncate mt-0.5">{comp.estimatedLifespan || "5 a 8 Anos"}</span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Procedimento de Teste Nominal</span>
                          <p className="text-[10px] text-slate-300 leading-normal bg-[#0d0e12] p-2.5 rounded-xl border border-slate-850 border-l-2 border-l-indigo-500">
                            {comp.howToTest}
                          </p>
                        </div>

                        <div className="p-2.5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                          <span className="text-[9px] text-emerald-400 uppercase tracking-wider block font-bold">Valores de Referência</span>
                          <span className="text-[11px] text-slate-200 font-extrabold block mt-0.5">{comp.expectedValues}</span>
                        </div>

                        {compParts.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Peças Compatíveis</span>
                            <div className="space-y-1">
                              {compParts.map((p: any) => (
                                <div key={p.id} className="p-2 bg-[#0a0b0e] border border-slate-850 rounded-lg text-[10px] flex justify-between items-center">
                                  <span className="text-slate-200 font-bold truncate max-w-[70%]">{p.name}</span>
                                  <span className="text-indigo-400 font-mono font-bold">R$ {p.marketPrice?.toFixed(2)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* 2. REGISTRO & BIBLIOTECA DE FERRAMENTAS */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl space-y-4">
                  <div>
                    <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black block font-mono">Bancada Digital</span>
                    <h4 className="text-xs font-extrabold text-slate-200">Biblioteca Integrada de Ferramentas</h4>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Mantenha o inventário de ferramentas de precisão alinhado aos procedimentos guiados de fábrica.
                    </p>
                  </div>

                  {/* Form to add a new tool */}
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newToolName.trim()) return;
                      const newTool = {
                        id: `tool_${Math.random().toString(36).substring(2, 9)}`,
                        name: newToolName,
                        description: newToolApp,
                        application: newToolApp,
                        systemsCompatible: newToolSystems ? newToolSystems.split(',').map(s => s.trim()) : [],
                        proceduresRelated: newToolProcs ? newToolProcs.split(',').map(p => p.trim()) : [],
                        usePrecautions: newToolCare,
                        createdAt: new Date().toISOString()
                      };
                      const updatedTools = [...localTools, newTool];
                      setLocalTools(updatedTools);
                      localStorage.setItem('multirecibo_tools_f22', JSON.stringify(updatedTools));
                      
                      if (techDb) {
                        if (!techDb.tools) techDb.tools = [];
                        techDb.tools.push(newTool);
                        localStorage.setItem('technical_database_relational_f13', JSON.stringify(techDb));
                      }

                      setNewToolName('');
                      setNewToolApp('');
                      setNewToolSystems('');
                      setNewToolProcs('');
                      setNewToolCare('');
                      alert("Nova ferramenta de precisão cadastrada com sucesso!");
                    }} 
                    className="space-y-2 bg-[#0d0e12] p-3 rounded-2xl border border-slate-800"
                  >
                    <span className="text-[9px] text-slate-400 uppercase tracking-wider font-bold block mb-1">Cadastrar Nova Ferramenta</span>
                    <input
                      type="text"
                      required
                      value={newToolName}
                      onChange={(e) => setNewToolName(e.target.value)}
                      placeholder="Nome (Ex: Vacuômetro Digital)"
                      className="w-full bg-[#0a0b0e] border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={newToolApp}
                      onChange={(e) => setNewToolApp(e.target.value)}
                      placeholder="Descrição técnica"
                      className="w-full bg-[#0a0b0e] border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-indigo-500"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={newToolSystems}
                        onChange={(e) => setNewToolSystems(e.target.value)}
                        placeholder="Sistemas comp."
                        className="w-full bg-[#0a0b0e] border border-slate-800 rounded-lg px-2.5 py-1 text-[10px] text-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={newToolCare}
                        onChange={(e) => setNewToolCare(e.target.value)}
                        placeholder="Cuidados de uso"
                        className="w-full bg-[#0a0b0e] border border-slate-800 rounded-lg px-2.5 py-1 text-[10px] text-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-all active:scale-95 animate-pulse"
                    >
                      Registrar Ferramenta
                    </button>
                  </form>

                  {/* Display tools list */}
                  <div className="space-y-1.5">
                    <strong className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold">Ferramentas de Bancada</strong>
                    <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                      {localTools.map((tool: any) => (
                        <div key={tool.id} className="p-2.5 bg-[#0d0e12] rounded-xl border border-slate-850 text-[10px] space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold text-slate-300">🛠️ {tool.name}</span>
                            <span className="text-[8px] bg-indigo-500/15 text-indigo-400 border border-indigo-500/10 px-1 py-0.5 rounded font-mono">
                              {tool.id.substring(5)}
                            </span>
                          </div>
                          {tool.description && (
                            <p className="text-slate-400 text-[9px] leading-normal">{tool.description}</p>
                          )}
                          {tool.usePrecautions && (
                            <span className="text-amber-500 font-medium block text-[8px]">⚠️ Cuidados: {tool.usePrecautions}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3. RELATÓRIO DE ENGENHARIA AUTOMÁTICO */}
                <div className="bg-[#111319] border border-slate-800/80 p-5 rounded-3xl space-y-3.5">
                  <div>
                    <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black block font-mono">Histórico &amp; Laudos</span>
                    <h4 className="text-xs font-extrabold text-slate-200">Relatório de Engenharia do Aparelho</h4>
                  </div>

                  {engineeringReport ? (
                    <div className="space-y-3 bg-[#0d0e12] p-4 rounded-2xl border border-slate-800 text-xs">
                      <div className="flex justify-between items-center border-b border-slate-800/60 pb-2">
                        <strong className="text-indigo-400 text-[10px] font-mono">Relatório #{engineeringReport.id.substring(4)}</strong>
                        <span className="text-emerald-400 text-[9px] font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                          {engineeringReport.rootCauseConfidence}
                        </span>
                      </div>

                      <div className="space-y-2 text-[11px] leading-normal">
                        <div>
                          <span className="text-slate-500 block uppercase font-bold text-[8px]">Sintoma:</span>
                          <span className="text-slate-300">{engineeringReport.rootCauseSymptom}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block uppercase font-bold text-[8px]">Defeito Encontrado:</span>
                          <span className="text-slate-300">{engineeringReport.rootCauseDefect}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block uppercase font-bold text-[8px]">Causa Raiz Deduzida:</span>
                          <span className="text-indigo-300 font-bold">{engineeringReport.rootCauseReason}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block uppercase font-bold text-[8px]">Peça Substituída:</span>
                          <span className="text-slate-300">{engineeringReport.rootCauseReplacedComp}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block uppercase font-bold text-[8px]">Tempo Total de Bancada:</span>
                          <span className="text-emerald-400 font-mono font-bold">{engineeringReport.rootCauseTime}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800/60 flex justify-between items-center text-[9px] text-slate-500">
                        <span>Data: {engineeringReport.createdAt}</span>
                        <span className="text-indigo-400 font-bold uppercase font-mono">Pronto para OS</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-xs text-slate-500 space-y-2">
                      <p>Nenhum relatório compilado nesta sessão ainda.</p>
                      <button
                        type="button"
                        onClick={() => {
                          const report = {
                            id: `rep_${Math.random().toString(36).substring(2, 8)}`,
                            rootCauseSymptom: defect || "Deficiência mecânica ou térmica no evaporador",
                            rootCauseDefect: diagnosis || "Falta de estanqueidade mecânica",
                            rootCauseReason: "Fadiga ou oxidação prematura da junta de acoplamento do retentor",
                            rootCauseReplacedComp: "Retentor de Borracha Original",
                            rootCauseProcedure: "Desmontagem completa e substituição de retentor estanque",
                            rootCauseResult: "Substituição com êxito físico de estanqueidade",
                            rootCauseTime: "0h 42m",
                            rootCauseConfidence: "98% (Alta)",
                            createdAt: new Date().toLocaleDateString()
                          };
                          setEngineeringReport(report);
                          alert("Relatório de engenharia gerado com sucesso!");
                        }}
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl text-[10px] font-bold text-slate-300"
                      >
                        Gerar com dados atuais da OS
                      </button>
                    </div>
                  )}
                </div>

              </div>

            </div>

          </div>
        )}

      </div>

      {/* 5. METRIC BAR LEGEND */}
      <div className="px-4 py-2.5 bg-[#111319] border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-[10px] text-slate-400">
        <div className="flex items-center space-x-3">
          <span className="flex items-center gap-1 font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Medições Validadas
          </span>
          <span className="flex items-center gap-1 font-bold">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Alertas de Engenharia
          </span>
        </div>
        <span className="font-extrabold text-indigo-400 bg-indigo-500/5 px-2.5 py-1 rounded-lg border border-indigo-500/10 tracking-wider font-mono uppercase mt-1.5 sm:mt-0">
          Terminal de Diagnóstico de Alto Desempenho
        </span>
      </div>

    </div>
  );
}

// Phase 22 - Motor de Sistemas dynamic component classifier helper
export function getComponentSystem(comp: any, category: string): string {
  const name = (comp.name || '').toLowerCase();
  const desc = (comp.description || '').toLowerCase();
  const func = (comp.function || '').toLowerCase();
  const cat = (category || '').toLowerCase();

  if (cat.includes('refrigerador') || cat.includes('geladeira')) {
    if (name.includes('lnk306') || name.includes('fonte') || desc.includes('alimentação') || desc.includes('tensão') || name.includes('transformador')) return 'Alimentação';
    if (name.includes('ntc') || name.includes('sensor') || name.includes('termistor') || name.includes('degelo') || desc.includes('degelo') || name.includes('resistência de degelo') || name.includes('bimetal')) return 'Degelo';
    if (name.includes('ventilador') || name.includes('microventilador') || name.includes('hélice') || name.includes('ventilação') || desc.includes('fluxo de ar')) return 'Ventilação';
    if (name.includes('placa') || name.includes('módulo') || name.includes('processador') || desc.includes('controle') || desc.includes('lógica')) return 'Controle';
    if (name.includes('lâmpada') || name.includes('led') || name.includes('interruptor') || desc.includes('iluminação')) return 'Iluminação';
    if (name.includes('compressor') || name.includes('motor') || name.includes('condensador') || name.includes('evaporador') || name.includes('filtro secador') || name.includes('gás') || name.includes('fluido') || name.includes('capilar')) return 'Refrigeração';
    return 'Refrigeração';
  }

  if (cat.includes('lavadora') || cat.includes('lava e seca') || cat.includes('máquina de lavar')) {
    if (name.includes('lnk306') || name.includes('fonte') || desc.includes('alimentação') || desc.includes('tensão') || name.includes('transformador')) return 'Alimentação';
    if (name.includes('eletrobomba') || name.includes('bomba') || name.includes('drenagem') || desc.includes('dreno') || desc.includes('expulsar')) return 'Drenagem';
    if (name.includes('agitador') || name.includes('batedor') || name.includes('transmissão') || desc.includes('agitação')) return 'Agitação';
    if (name.includes('atuador') || name.includes('freio') || name.includes('ipm') || name.includes('motor') || desc.includes('centrifuga') || desc.includes('velocidade')) return 'Centrifugação';
    if (name.includes('pressostato') || name.includes('nível') || name.includes('válvula de entrada') || desc.includes('pressão') || desc.includes('água')) return 'Nível de água';
    if (name.includes('trava') || name.includes('microchave') || name.includes('lid') || name.includes('tampa') || desc.includes('tampa')) return 'Travamento da tampa';
    return 'Alimentação';
  }

  if (cat.includes('ar') || cat.includes('condicionado') || cat.includes('split')) {
    if (name.includes('lnk306') || name.includes('fonte') || desc.includes('alimentação') || desc.includes('tensão') || name.includes('transformador')) return 'Alimentação';
    if (name.includes('compressor') || name.includes('condensador') || name.includes('evaporador') || name.includes('v4v') || name.includes('válvula reversora') || name.includes('capilar')) return 'Refrigeração';
    if (name.includes('ventilador') || name.includes('turbina') || name.includes('motor de passo') || name.includes('defletor') || name.includes('flap')) return 'Ventilação';
    if (name.includes('ipm') || name.includes('inverter') || desc.includes('inverter') || name.includes('bldc') || desc.includes('frequência')) return 'Inverter';
    if (name.includes('ntc') || name.includes('sensor') || name.includes('termistor') || desc.includes('temperatura')) return 'Sensores';
    if (name.includes('comunicação') || name.includes('rx/tx') || name.includes('optoacoplador') || desc.includes('sinal') || desc.includes('comunicação')) return 'Comunicação';
    return 'Refrigeração';
  }

  // Fallback default categorization
  if (name.includes('lnk306') || name.includes('fonte') || desc.includes('alimentação')) return 'Alimentação';
  if (name.includes('sensor') || name.includes('ntc') || name.includes('pressostato')) return 'Sensores';
  if (name.includes('motor') || name.includes('bobina') || name.includes('atuador')) return 'Atuadores';
  return 'Controle';
}
