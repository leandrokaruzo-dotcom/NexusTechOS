import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, Search, Filter, Star, History, Sparkles, Plus, Trash2, Edit, Save, X, 
  HelpCircle, ShieldAlert, Clipboard, Wrench, Layers, Tag, Database, FileText, CheckCircle, 
  AlertTriangle, ArrowRight, Download, Upload, Info, ExternalLink, RefreshCw, ChevronRight, User, Calendar
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useApp } from '../contexts/AppContext';
import { 
  Manufacturer, TechnicalCategory, TechnicalModel, TechnicalComponent, 
  TechnicalPart, TechnicalProcedure, TechnicalSymptom, TechnicalDefect, 
  TechnicalSolution, TechnicalErrorCode, TechnicalTool, TechnicalDocumentation,
  Receipt
} from '../types';
import { TechnicalDatabase } from '../data/technicalDatabase';

// Unique storage keys for Phase 17 Knowledge Base Pro
const KB_STORAGE_KEY = 'multirecibo_knowledge_base_entries_f17';
const DEFECTS_STORAGE_KEY = 'multirecibo_recurrent_defects_f17';
const ERRORS_STORAGE_KEY = 'multirecibo_error_codes_f17';
const PROCEDURES_STORAGE_KEY = 'multirecibo_procedures_f17';
const FAVORITES_STORAGE_KEY = 'multirecibo_kb_favorites_f17';
const QUERY_HISTORY_STORAGE_KEY = 'multirecibo_kb_history_f17';

// Types for custom entries
export interface KnowledgeBaseEntry {
  id: string;
  manufacturer: string;
  category: string;
  model: string;
  relatedSystem: 'Elétrico' | 'Mecânico' | 'Refrigeração' | 'Eletrônico' | string;
  component: string;
  symptom: string;
  confirmedDefect: string;
  solution: string;
  procedure: string;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  averageTime: string;
  reliability: 'Baixo' | 'Médio' | 'Alto';
  infoSource: string;
  lastRevision: string;
  createdAt: string;
}

export interface RecurrentDefectEntry {
  id: string;
  modelCode: string;
  defectName: string;
  rootCause: string;
  symptoms: string;
  necessaryTests: string;
  recommendedSolution: string;
  replacedParts: string;
  importantObservations?: string;
  createdAt: string;
}

export interface RichErrorCodeEntry {
  id: string;
  code: string;
  description: string;
  probableCauses: string;
  recommendedTests: string;
  correctionProcedure: string;
  relatedComponents: string;
  createdAt: string;
}

export interface RichProcedureEntry {
  id: string;
  title: string;
  type: 'substituicao' | 'eletrico' | 'eletronico' | 'mecanico' | 'refrigeracao' | 'carga_gas' | 'limpeza' | 'calibracao' | string;
  steps: string; // Markdown or newline separated
  tools: string;
  safetyPrecautions: string;
  estimatedTime: string;
  mediaUrls?: string;
  documentUrls?: string;
  createdAt: string;
}

export interface FavoriteItem {
  id: string;
  type: 'kb' | 'defect' | 'error' | 'procedure' | 'model';
  title: string;
  subtitle: string;
  addedAt: string;
}

export interface QueryHistoryLog {
  id: string;
  query: string;
  timestamp: string;
  receiptId?: string;
  receiptNumber?: string;
  technicianName: string;
}

interface TechnicalKnowledgeBaseProps {
  techDb: TechnicalDatabase;
  setTechDb: React.Dispatch<React.SetStateAction<TechnicalDatabase>>;
  receipts: Receipt[];
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  loggedEmployeeId?: string;
  employees?: any[];
}

// Initial Data for KB
const INITIAL_KB_ENTRIES: KnowledgeBaseEntry[] = [
  {
    id: 'kb_1',
    manufacturer: 'Brastemp',
    category: 'Lavadora',
    model: 'BWH11A',
    relatedSystem: 'Eletrônico',
    component: 'Placa de Potência',
    symptom: 'Painel totalmente apagado, máquina não liga na tomada',
    confirmedDefect: 'Resistor de surto e CI LNK306PN da fonte primária queimados por sobretensão na rede elétrica',
    solution: 'Substituição do CI LNK306PN, do resistor limitador de fiação de 22 Ohms 3W e do diodo retificador de entrada',
    procedure: '1. Desconecte o equipamento da tomada elétrica.\n2. Retire o painel superior removendo os parafusos traseiros.\n3. Retire a placa de potência de dentro do alojamento plástico protetor.\n4. Utilize estação de solda regulada em 350°C para remover o CI LNK306 avariado e o resistor fusível.\n5. Solde o novo CI utilizando solda de boa qualidade e limpe os resíduos com álcool isopropílico.\n6. Realize o teste em bancada com lâmpada em série de 60W para certificar que a fonte regulou 5V e 12V DC.',
    difficulty: 'Médio',
    averageTime: '45 minutos',
    reliability: 'Alto',
    infoSource: 'Boletim de Engenharia de Fábrica Whirlpool v2.4',
    lastRevision: '2026-07-15',
    createdAt: '2026-07-01T12:00:00Z'
  },
  {
    id: 'kb_2',
    manufacturer: 'Electrolux',
    category: 'Geladeira',
    model: 'DF50',
    relatedSystem: 'Refrigeração',
    component: 'Sensor de Degelo (10k Ohms)',
    symptom: 'Bloqueio de gelo no evaporador, não gela a parte inferior (refrigerador)',
    confirmedDefect: 'Descalibração térmica do sensor de degelo (NTC) indicando temperatura errônea para a placa de controle',
    solution: 'Substituição do sensor de degelo NTC de 10k por um novo original e termofusível de segurança',
    procedure: '1. Desligue o refrigerador da tomada elétrica.\n2. Remova as prateleiras e a tampa traseira plástica do freezer.\n3. Utilize um secador ou soprador térmico com cuidado para derreter o gelo acumulado.\n4. Localize o sensor de degelo fixado na tubulação de retorno do evaporador.\n5. Corte os cabos do sensor antigo e faça a emenda do novo utilizando espaguete termoretrátil com resina interna para vedação contra umidade.\n6. Meça a resistência ôhmica do novo sensor na placa principal para garantir continuidade (aprox. 10k Ohms a 25°C).',
    difficulty: 'Fácil',
    averageTime: '35 minutos',
    reliability: 'Alto',
    infoSource: 'Experiência de Bancada - Caso #4421',
    lastRevision: '2026-07-10',
    createdAt: '2026-07-02T14:30:00Z'
  },
  {
    id: 'kb_3',
    manufacturer: 'Samsung',
    category: 'Lava e Seca',
    model: 'WD10M44530S',
    relatedSystem: 'Elétrico',
    component: 'Resistência de Secagem',
    symptom: 'Roupas saem molhadas e frias, ciclo de secagem finaliza sem aquecer',
    confirmedDefect: 'Termostato bimetálico de segurança rearmável disparado ou filamento interno da resistência de secagem aberto',
    solution: 'Rearme do termostato manual de segurança na carcaça do duto ou troca completa do duto aquecedor de 1600W',
    procedure: '1. Retire o plugue da tomada e feche o registro de água.\n2. Remova a tampa superior da lavadora desparafusando os encaixes traseiros.\n3. Localize o duto de alumínio de secagem na parte superior traseira da cuba.\n4. Pressione o botão vermelho pequeno no centro do termostato bimetálico de segurança para rearmá-lo (ouça o clique).\n5. Use um multímetro na escala de resistência para medir os terminais da resistência de secagem (deve indicar cerca de 28 a 35 Ohms).\n6. Se indicar aberto, afrouxe as abraçadeiras e parafusos de sustentação do duto e realize a troca da resistência.',
    difficulty: 'Difícil',
    averageTime: '60 minutos',
    reliability: 'Médio',
    infoSource: 'Manual de Serviço Samsung WD10M',
    lastRevision: '2026-06-28',
    createdAt: '2026-07-03T09:15:00Z'
  }
];

const INITIAL_DEFECTS: RecurrentDefectEntry[] = [
  {
    id: 'def_1',
    modelCode: 'BWH11A',
    defectName: 'Erro de Transbordo (Cargas Ativas Simultâneas)',
    rootCause: 'Curto-circuito interno no triac da eletrobomba na placa principal, mantendo a válvula aberta e acionando dreno simultaneamente.',
    symptoms: 'Aparelho enche sem parar mesmo ao atingir nível e drena a água logo em seguida, piscando leds do painel.',
    necessaryTests: 'Testar com multímetro a saída do conector da eletrobomba de drenagem na placa de potência em relação ao neutro AC (não deve apresentar tensão constante ao ligar na tomada).',
    recommendedSolution: 'Substituição do Triac de acionamento (geralmente ACS108 ou similar) na placa lógica ou substituição total da placa de potência.',
    replacedParts: 'Placa de Controle de Potência ou Triac ACS1086S',
    importantObservations: 'Sempre substitua a eletrobomba de drenagem juntamente com a placa, pois a queima do triac costuma ser provocada por bobina da bomba superaquecida ou em curto parcial.',
    createdAt: '2026-07-01T12:00:00Z'
  },
  {
    id: 'def_2',
    modelCode: 'DF50',
    defectName: 'Bloqueio total de gelo no evaporador após 7 dias',
    rootCause: 'Queima da resistência de degelo tubular do evaporador ou quebra do fusível térmico (fusível abre a 72°C por pico de sobretemperatura).',
    symptoms: 'Ventilador do freezer faz barulho de batida no gelo, refrigeração no freezer reduz e para totalmente de gelar embaixo após alguns dias de funcionamento.',
    necessaryTests: '1. Medir resistência da tubular de alumínio (esperado de 70 a 110 Ohms).\n2. Testar continuidade do termofusível (esperado bip/0 Ohms).\n3. Forçar degelo via rotina de teste rápido no console dianteiro.',
    recommendedSolution: 'Trocar conjunto termofusível + Sensor NTC 10k + Resistência tubular metálica.',
    replacedParts: 'Resistência de Degelo Metálica, Termofusível de Proteção 72°C',
    importantObservations: 'Certificar-se de posicionar a nova resistência perfeitamente encaixada nas aletas do evaporador para evitar deformação na calha plástica inferior de escoamento de água.',
    createdAt: '2026-07-02T12:00:00Z'
  }
];

const INITIAL_ERRORS: RichErrorCodeEntry[] = [
  {
    id: 'err_1',
    code: 'F1',
    description: 'Falha de comunicação ou erro no sensor de pressão linear (Pressostato)',
    probableCauses: 'Mangueira de nível furada, bocal da cuba entupido com resíduos de sabão, fiação rompida ou pressostato eletrônico com defeito no cristal oscilador interno.',
    recommendedTests: '1. Verificar tensão de 5V DC alimentando o pressostato eletrônico.\n2. Soprar levemente a mangueira em direção ao pressostato e checar se há alteração na frequência de saída (deve variar de 21kHz a 27kHz).\n3. Verificar continuidade do chicote de fios entre o pressostato e os pinos CN3 da placa.',
    correctionProcedure: 'Substitua o pressostato linear por um original. Se a fiação estiver perfeita e o erro persistir, o circuito integrado comparador na placa principal está danificado.',
    relatedComponents: 'Pressostato Eletrônico, Mangueira de Nível, Placa Lógica de Controle',
    createdAt: '2026-07-01T12:00:00Z'
  },
  {
    id: 'err_2',
    code: 'dH',
    description: 'Falha no aquecimento de degelo (Defrost Heating Failure)',
    probableCauses: 'Resistência de degelo queimada, relé de acionamento de degelo colado na placa principal, ou fiação do termofusível rompida por vibração.',
    recommendedTests: '1. Testar resistência diretamente nos conectores principais do painel traseiro.\n2. Medir se chega 127V/220V nos terminais da resistência durante o autoteste forçado.',
    correctionProcedure: 'Trocar a resistência de degelo avariada. Limpar o duto de drenagem para garantir que a água do degelo não acumule e volte a congelar na calha térmica.',
    relatedComponents: 'Resistência Metálica, Relé de Degelo da Placa, Fusível Térmico',
    createdAt: '2026-07-02T12:00:00Z'
  }
];

const INITIAL_PROCEDURES: RichProcedureEntry[] = [
  {
    id: 'proc_1',
    title: 'Procedimento Geral de Carga de Gás Ecológico (R600a / R134a)',
    type: 'refrigeracao',
    steps: '1. **Instalação da Válvula:** Instale a válvula perfuradora ou solde uma válvula schrader no duto de serviço do compressor.\n2. **Vácuo no Sistema:** Conecte a bomba de vácuo de duplo estágio ao manifold e execute o vácuo por no mínimo 30 minutos, até atingir 30 polegadas de mercúrio (Hg) ou menos de 500 microns no vacuômetro.\n3. **Teste de Estanqueidade:** Feche o manifold, desligue a bomba e aguarde 15 minutos para assegurar que o ponteiro não sobe, indicando ausência de vazamentos no circuito de tubulação.\n4. **Carga de Gás por Peso (Balança):** Purgue as mangueiras. Coloque a garrafa de refrigerante na balança digital de precisão e zere o peso. Libere o gás lentamente na fase líquida (se R600a) ou vapor, respeitando exatamente as gramas especificadas na etiqueta do fabricante (ex: 45g de R600a).\n5. **Acompanhamento Térmico:** Ligue o motor e acompanhe a pressão de retorno e a temperatura do filtro secador e do congelador até estabilizar.',
    tools: 'Bomba de Vácuo (5 a 7 CFM), Manifold Analógico/Digital, Balança Digital de Precisão, Maçarico de Oxigênio/GLP, Cortador de Tubos e Válvula Schrader.',
    safetyPrecautions: 'O gás R600a é extremamente inflamável (Isobutano). NUNCA utilize maçarico perto de sistemas com vazamento suspeito sem antes purgar todo o sistema com nitrogênio seco. Mantenha o ambiente ventilado.',
    estimatedTime: '50 minutos',
    createdAt: '2026-07-01T12:00:00Z'
  },
  {
    id: 'proc_2',
    title: 'Procedimento de Substituição do Compressor de Geladeira',
    type: 'mecanico',
    steps: '1. **Coleta de Fluido:** Recolha o refrigerante antigo ou faça a exaustão segura em local aberto.\n2. **Corte da Tubulação:** Utilize cortador de tubos para separar a tubulação de alta (descarga), baixa (sucção) e duto de processo. Nunca use serra para evitar limalhas no circuito.\n3. **Remoção do Compressor:** Remova as travas mecânicas/parafusos da base de borracha do compressor avariado.\n4. **Limpeza do Sistema com R141b:** Injete fluido de limpeza R141b com nitrogênio nas tubulações para remover óleo queimado e umidade residual.\n5. **Substituição do Filtro Secador:** Solde obrigatoriamente um novo filtro secador com silical gel para evitar retenção de umidade.\n6. **Brasagem do Novo Compressor:** Posicione o novo compressor, realize a brasagem das conexões com fluxo adequado e verifique com espelho de solda se as juntas ficaram perfeitas.',
    tools: 'Maçarico a Gás MAP, Nitrogênio com Regulador de Pressão, Filtro Secador Novo, Fluido R141b, Válvula Schrader e Óculos de Proteção.',
    safetyPrecautions: 'Use óculos de proteção durante a brasagem. A fumaça gerada pelo fluxo de brasagem é tóxica, trabalhe com ventilação ativa.',
    estimatedTime: '90 minutos',
    createdAt: '2026-07-02T12:00:00Z'
  }
];

export default function TechnicalKnowledgeBase({
  techDb,
  setTechDb,
  receipts,
  onShowNotification,
  loggedEmployeeId = '',
  employees = []
}: TechnicalKnowledgeBaseProps) {
  const { activeCompanyId } = useApp();

  // Navigation Subtabs within KB Pro
  const [activeTab, setActiveTab] = useState<'kb' | 'defects' | 'errors' | 'procedures' | 'favorites_history' | 'admin'>('kb');

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Selected categories/manufacturer filters
  const [selectedManufacturer, setSelectedManufacturer] = useState<string>('Todos');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [selectedSystem, setSelectedSystem] = useState<string>('Todos');

  // Dynamic Data States
  const [entries, setEntries] = useState<KnowledgeBaseEntry[]>(() => {
    const saved = localStorage.getItem(KB_STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_KB_ENTRIES;
  });

  const [defects, setDefects] = useState<RecurrentDefectEntry[]>(() => {
    const saved = localStorage.getItem(DEFECTS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_DEFECTS;
  });

  const [errorCodes, setErrorCodes] = useState<RichErrorCodeEntry[]>(() => {
    const saved = localStorage.getItem(ERRORS_STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_ERRORS;
  });

  const [procedures, setProcedures] = useState<RichProcedureEntry[]>(() => {
    const saved = localStorage.getItem(PROCEDURES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_PROCEDURES;
  });

  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => {
    const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  const [history, setHistory] = useState<QueryHistoryLog[]>(() => {
    const saved = localStorage.getItem(QUERY_HISTORY_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  });

  // Selected Items for Detailed Modal or Row Expand
  const [expandedKbId, setExpandedKbId] = useState<string | null>(null);
  const [expandedDefectId, setExpandedDefectId] = useState<string | null>(null);
  const [expandedErrorId, setExpandedErrorId] = useState<string | null>(null);
  const [expandedProcedureId, setExpandedProcedureId] = useState<string | null>(null);

  // Active OS Selection for history linkage
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>('');

  // Editing/Adding Forms Modal or Accordion
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  // Administrative dynamic lists derived from technicalDatabase
  const manufacturersList = useMemo(() => {
    const fromDb = techDb.manufacturers.map(m => m.name);
    const fromKb = entries.map(e => e.manufacturer);
    return Array.from(new Set(['Todos', ...fromDb, ...fromKb])).filter(Boolean);
  }, [techDb.manufacturers, entries]);

  const categoriesList = useMemo(() => {
    const fromDb = techDb.categories.map(c => c.name);
    const fromKb = entries.map(e => e.category);
    return Array.from(new Set(['Todos', ...fromDb, ...fromKb])).filter(Boolean);
  }, [techDb.categories, entries]);

  const systemsList = ['Todos', 'Elétrico', 'Mecânico', 'Refrigeração', 'Eletrônico', 'Hidráulico', 'Outros'];

  // Current logged technician
  const currentTechnician = useMemo(() => {
    const emp = employees.find(e => e.id === loggedEmployeeId);
    return emp ? emp.name : 'Técnico de Bancada';
  }, [employees, loggedEmployeeId]);

  // Sync to local storage
  useEffect(() => {
    localStorage.setItem(KB_STORAGE_KEY, JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    localStorage.setItem(DEFECTS_STORAGE_KEY, JSON.stringify(defects));
  }, [defects]);

  useEffect(() => {
    localStorage.setItem(ERRORS_STORAGE_KEY, JSON.stringify(errorCodes));
  }, [errorCodes]);

  useEffect(() => {
    localStorage.setItem(PROCEDURES_STORAGE_KEY, JSON.stringify(procedures));
  }, [procedures]);

  useEffect(() => {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem(QUERY_HISTORY_STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  // Log Search to history automatically
  const logSearchToHistory = (query: string) => {
    if (!query || query.trim().length < 3) return;
    const activeOS = receipts.find(r => r.id === selectedReceiptId);
    
    const newLog: QueryHistoryLog = {
      id: `hist_${Date.now()}`,
      query: query.trim(),
      timestamp: new Date().toISOString(),
      receiptId: activeOS?.id,
      receiptNumber: activeOS?.receiptNumber,
      technicianName: currentTechnician
    };

    setHistory(prev => [newLog, ...prev].slice(0, 50)); // cap at 50 logs
  };

  // Debounced search logging
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery) {
        logSearchToHistory(searchQuery);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Favorite toggle helper
  const toggleFavorite = (id: string, type: 'kb' | 'defect' | 'error' | 'procedure' | 'model', title: string, subtitle: string) => {
    const isFav = favorites.some(f => f.id === id && f.type === type);
    if (isFav) {
      setFavorites(prev => prev.filter(f => !(f.id === id && f.type === type)));
      onShowNotification('Item removido dos Favoritos.', 'success');
    } else {
      const newItem: FavoriteItem = {
        id,
        type,
        title,
        subtitle,
        addedAt: new Date().toISOString()
      };
      setFavorites(prev => [newItem, ...prev]);
      onShowNotification('Item adicionado aos Favoritos!', 'success');
    }
  };

  // Filtered lists
  const filteredKbEntries = useMemo(() => {
    return entries.filter(e => {
      const matchesSearch = searchQuery === '' || 
        e.manufacturer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.component.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.symptom.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.confirmedDefect.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.solution.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesManufacturer = selectedManufacturer === 'Todos' || e.manufacturer === selectedManufacturer;
      const matchesCategory = selectedCategory === 'Todos' || e.category === selectedCategory;
      const matchesSystem = selectedSystem === 'Todos' || e.relatedSystem === selectedSystem;

      return matchesSearch && matchesManufacturer && matchesCategory && matchesSystem;
    });
  }, [entries, searchQuery, selectedManufacturer, selectedCategory, selectedSystem]);

  const filteredDefects = useMemo(() => {
    return defects.filter(d => {
      const matchesSearch = searchQuery === '' || 
        d.modelCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.defectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.rootCause.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.symptoms.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.recommendedSolution.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [defects, searchQuery]);

  const filteredErrorCodes = useMemo(() => {
    return errorCodes.filter(err => {
      const matchesSearch = searchQuery === '' || 
        err.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        err.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        err.probableCauses.toLowerCase().includes(searchQuery.toLowerCase()) ||
        err.relatedComponents.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [errorCodes, searchQuery]);

  const filteredProcedures = useMemo(() => {
    return procedures.filter(p => {
      const matchesSearch = searchQuery === '' || 
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.steps.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.tools.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [procedures, searchQuery]);

  // Add / Edit Entry Handlers
  const [kbForm, setKbForm] = useState<Partial<KnowledgeBaseEntry>>({});
  const [defectForm, setDefectForm] = useState<Partial<RecurrentDefectEntry>>({});
  const [errorCodeForm, setErrorCodeForm] = useState<Partial<RichErrorCodeEntry>>({});
  const [procForm, setProcForm] = useState<Partial<RichProcedureEntry>>({});

  const handleSaveKbEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbForm.manufacturer || !kbForm.category || !kbForm.model || !kbForm.component) {
      onShowNotification('Por favor, preencha todos os campos obrigatórios.', 'error');
      return;
    }

    if (editingEntryId) {
      setEntries(prev => prev.map(item => item.id === editingEntryId ? { ...item, ...kbForm } as KnowledgeBaseEntry : item));
      onShowNotification('Registro atualizado com sucesso!', 'success');
    } else {
      const newEntry: KnowledgeBaseEntry = {
        id: `kb_${Date.now()}`,
        manufacturer: kbForm.manufacturer,
        category: kbForm.category,
        model: kbForm.model,
        relatedSystem: kbForm.relatedSystem || 'Eletrônico',
        component: kbForm.component,
        symptom: kbForm.symptom || '',
        confirmedDefect: kbForm.confirmedDefect || '',
        solution: kbForm.solution || '',
        procedure: kbForm.procedure || '',
        difficulty: kbForm.difficulty || 'Médio',
        averageTime: kbForm.averageTime || '30 min',
        reliability: kbForm.reliability || 'Alto',
        infoSource: kbForm.infoSource || 'Experiência Técnica',
        lastRevision: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString()
      };
      setEntries(prev => [newEntry, ...prev]);
      onShowNotification('Novo registro incluído na Base de Conhecimento!', 'success');
    }

    setIsAddingEntry(false);
    setEditingEntryId(null);
    setKbForm({});
  };

  const handleSaveDefectEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!defectForm.modelCode || !defectForm.defectName || !defectForm.rootCause) {
      onShowNotification('Preencha os campos obrigatórios.', 'error');
      return;
    }

    const newDef: RecurrentDefectEntry = {
      id: `def_${Date.now()}`,
      modelCode: defectForm.modelCode,
      defectName: defectForm.defectName,
      rootCause: defectForm.rootCause,
      symptoms: defectForm.symptoms || '',
      necessaryTests: defectForm.necessaryTests || '',
      recommendedSolution: defectForm.recommendedSolution || '',
      replacedParts: defectForm.replacedParts || '',
      importantObservations: defectForm.importantObservations || '',
      createdAt: new Date().toISOString()
    };

    setDefects(prev => [newDef, ...prev]);
    onShowNotification('Novo defeito recorrente cadastrado!', 'success');
    setDefectForm({});
  };

  const handleSaveErrorCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!errorCodeForm.code || !errorCodeForm.description) {
      onShowNotification('Preencha os campos obrigatórios.', 'error');
      return;
    }

    const newErr: RichErrorCodeEntry = {
      id: `err_${Date.now()}`,
      code: errorCodeForm.code,
      description: errorCodeForm.description,
      probableCauses: errorCodeForm.probableCauses || '',
      recommendedTests: errorCodeForm.recommendedTests || '',
      correctionProcedure: errorCodeForm.correctionProcedure || '',
      relatedComponents: errorCodeForm.relatedComponents || '',
      createdAt: new Date().toISOString()
    };

    setErrorCodes(prev => [newErr, ...prev]);
    onShowNotification('Código de erro registrado com sucesso!', 'success');
    setErrorCodeForm({});
  };

  const handleSaveProcedure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procForm.title || !procForm.steps) {
      onShowNotification('Preencha os campos obrigatórios.', 'error');
      return;
    }

    const newProc: RichProcedureEntry = {
      id: `proc_${Date.now()}`,
      title: procForm.title,
      type: procForm.type || 'outros',
      steps: procForm.steps,
      tools: procForm.tools || '',
      safetyPrecautions: procForm.safetyPrecautions || '',
      estimatedTime: procForm.estimatedTime || '30 min',
      createdAt: new Date().toISOString()
    };

    setProcedures(prev => [newProc, ...prev]);
    onShowNotification('Procedimento operacional padronizado criado!', 'success');
    setProcForm({});
  };

  const handleDeleteEntry = (id: string, type: 'kb' | 'defect' | 'error' | 'procedure') => {
    if (!window.confirm('Tem certeza de que deseja excluir este registro da base técnica?')) return;
    
    if (type === 'kb') {
      setEntries(prev => prev.filter(e => e.id !== id));
    } else if (type === 'defect') {
      setDefects(prev => prev.filter(d => d.id !== id));
    } else if (type === 'error') {
      setErrorCodes(prev => prev.filter(e => e.id !== id));
    } else if (type === 'procedure') {
      setProcedures(prev => prev.filter(p => p.id !== id));
    }
    
    setFavorites(prev => prev.filter(f => !(f.id === id && f.type === type)));
    onShowNotification('Registro excluído com sucesso!', 'success');
  };

  // Export database as JSON
  const handleExportJSON = () => {
    const fullDb = {
      knowledgeBase: entries,
      recurrentDefects: defects,
      errorCodes,
      procedures,
      favorites
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullDb, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `centro_tecnico_conhecimento_f17_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    onShowNotification('Backup da Base de Conhecimento exportado com sucesso!', 'success');
  };

  // Import database from JSON
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    const file = e.target.files?.[0];
    if (!file) return;

    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.knowledgeBase) setEntries(parsed.knowledgeBase);
        if (parsed.recurrentDefects) setDefects(parsed.recurrentDefects);
        if (parsed.errorCodes) setErrorCodes(parsed.errorCodes);
        if (parsed.procedures) setProcedures(parsed.procedures);
        if (parsed.favorites) setFavorites(parsed.favorites);
        
        onShowNotification('Base de Conhecimento importada e mesclada com sucesso!', 'success');
      } catch (err) {
        onShowNotification('Erro ao processar o arquivo de backup. Certifique-se de que é um JSON válido.', 'error');
      }
    };
    fileReader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <BookOpen className="w-32 h-32 text-indigo-400" />
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest block">
              Módulo de Inteligência Técnica - Fase 17 Pro
            </span>
            <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-indigo-400" />
              Central de Conhecimento Técnico
            </h2>
            <p className="text-xs text-zinc-400 max-w-2xl">
              Gerencie manuais, procedimentos, bibliotecas de códigos de falhas e diagnósticos estruturados em uma interface profissional de engenharia integrada.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportJSON}
              className="bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-zinc-700/60 transition flex items-center gap-2 cursor-pointer"
              title="Exportar base completa em formato JSON para backup"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Base</span>
            </button>
            <label className="bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-zinc-700/60 transition flex items-center gap-2 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Base</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>
          </div>
        </div>

        {/* Global Toolbar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-zinc-800/80">
          <div className="relative col-span-1 md:col-span-2">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
            <input
              type="text"
              placeholder="Pesquisa instantânea em toda a biblioteca (marca, defeito, código...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-10 pr-4 py-3 text-xs font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/50"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-3.5 text-zinc-500 hover:text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div>
            <select
              value={selectedReceiptId}
              onChange={(e) => setSelectedReceiptId(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl px-4 py-3 text-xs font-bold text-zinc-300 focus:outline-none cursor-pointer"
            >
              <option value="">Nenhuma Ordem de Serviço Vinculada</option>
              {receipts.filter(r => !r.deleted).map(r => (
                <option key={r.id} value={r.id}>
                  {r.receiptNumber} - {r.clientName} ({r.equipment})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-400 bg-zinc-950/45 px-3.5 py-2 rounded-2xl border border-zinc-800/40">
            <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <div className="truncate">
              <span className="block text-zinc-500 text-[8px] uppercase tracking-wider leading-none">Operador Autenticado</span>
              <span className="text-zinc-300 font-black">{currentTechnician}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Switcher */}
      <div className="flex border-b border-zinc-800/60 pb-px overflow-x-auto scrollbar-none gap-2">
        {[
          { id: 'kb', label: 'Base de Conhecimento', icon: BookOpen },
          { id: 'defects', label: 'Biblioteca de Defeitos', icon: AlertTriangle },
          { id: 'errors', label: 'Códigos de Erro', icon: ShieldAlert },
          { id: 'procedures', label: 'Procedimentos Operacionais', icon: Clipboard },
          { id: 'favorites_history', label: 'Favoritos & Histórico', icon: Star },
          { id: 'admin', label: 'Novas Entidades / Cadastros', icon: Plus }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setExpandedKbId(null);
                setExpandedDefectId(null);
                setExpandedErrorId(null);
                setExpandedProcedureId(null);
              }}
              className={`flex items-center gap-2 px-5 py-3.5 text-xs font-black uppercase tracking-wider rounded-t-2xl transition-all border-b-2 cursor-pointer shrink-0 ${
                isActive 
                  ? 'bg-zinc-900 border-indigo-500 text-indigo-400 font-extrabold'
                  : 'text-zinc-450 hover:text-zinc-200 border-transparent hover:bg-zinc-900/45'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENTS */}

      {/* TAB 1: BASE DE CONHECIMENTO */}
      {activeTab === 'kb' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="flex flex-wrap gap-3 bg-zinc-900/30 p-4 rounded-2xl border border-zinc-800/50">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 mr-2">
              <Filter className="w-4 h-4 text-zinc-500" />
              <span>Filtros Rápidos:</span>
            </div>

            {/* Manufacturer Filter */}
            <div className="space-y-1">
              <select
                value={selectedManufacturer}
                onChange={(e) => setSelectedManufacturer(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="Todos">Fabricante: Todos</option>
                {manufacturersList.filter(m => m !== 'Todos').map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div className="space-y-1">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="Todos">Categoria: Todas</option>
                {categoriesList.filter(c => c !== 'Todos').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* System Filter */}
            <div className="space-y-1">
              <select
                value={selectedSystem}
                onChange={(e) => setSelectedSystem(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-300 focus:outline-none cursor-pointer"
              >
                <option value="Todos">Sistema: Todos</option>
                {systemsList.filter(s => s !== 'Todos').map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => {
                setSelectedManufacturer('Todos');
                setSelectedCategory('Todos');
                setSelectedSystem('Todos');
                setSearchQuery('');
              }}
              className="bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-bold px-3 py-1.5 rounded-xl border border-zinc-750 transition ml-auto cursor-pointer"
            >
              Limpar Tudo
            </button>
          </div>

          {/* List of Entries */}
          <div className="space-y-4">
            {filteredKbEntries.length === 0 ? (
              <div className="text-center py-12 bg-zinc-900/10 rounded-2xl border border-zinc-800 border-dashed">
                <HelpCircle className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
                <h4 className="text-sm font-black text-zinc-300">Nenhum registro de conhecimento localizado</h4>
                <p className="text-xs text-zinc-500 mt-1">Experimente alterar os filtros de fabricante/categoria ou pesquise outro termo.</p>
              </div>
            ) : (
              filteredKbEntries.map(entry => {
                const isExpanded = expandedKbId === entry.id;
                const isFav = favorites.some(f => f.id === entry.id && f.type === 'kb');
                return (
                  <div 
                    key={entry.id} 
                    className={`bg-zinc-900 border rounded-2xl transition-all duration-200 ${
                      isExpanded ? 'border-indigo-500/40 shadow-lg shadow-indigo-500/2' : 'border-zinc-800/80 hover:border-zinc-700/60'
                    }`}
                  >
                    {/* Collapsed view header */}
                    <div 
                      onClick={() => setExpandedKbId(isExpanded ? null : entry.id)}
                      className="p-5 flex items-start gap-4 cursor-pointer select-none"
                    >
                      <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800 shrink-0">
                        <BookOpen className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">
                            {entry.manufacturer} &bull; {entry.category}
                          </span>
                          <span className="bg-zinc-950 text-indigo-400 text-[9px] font-black uppercase px-2 py-0.5 rounded-md border border-zinc-850">
                            Mod: {entry.model}
                          </span>
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border ${
                            entry.difficulty === 'Fácil' 
                              ? 'bg-emerald-500/5 text-emerald-400 border-emerald-500/10'
                              : entry.difficulty === 'Médio'
                                ? 'bg-amber-500/5 text-amber-400 border-amber-500/10'
                                : 'bg-rose-500/5 text-rose-400 border-rose-500/10'
                          }`}>
                            Grau: {entry.difficulty}
                          </span>
                        </div>
                        <h3 className="text-sm font-black text-white leading-tight">
                          Sintoma: <span className="text-zinc-200 font-bold">{entry.symptom}</span>
                        </h3>
                        <p className="text-xs text-zinc-450 line-clamp-1 mt-0.5">
                          <strong>Solução Recomendada:</strong> {entry.solution}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => toggleFavorite(entry.id, 'kb', `${entry.manufacturer} ${entry.model}`, entry.symptom)}
                          className={`p-2 rounded-xl transition cursor-pointer ${
                            isFav ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-950 hover:bg-zinc-850 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Star className="w-4 h-4 fill-current" />
                        </button>
                        <button
                          onClick={() => handleDeleteEntry(entry.id, 'kb')}
                          className="p-2 rounded-xl bg-zinc-950 hover:bg-rose-950/20 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Expanded details container */}
                    {isExpanded && (
                      <div className="p-6 border-t border-zinc-800/80 bg-zinc-950/40 rounded-b-2xl space-y-5 animate-in fade-in duration-200">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800">
                            <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1">Componente Vinculado</span>
                            <span className="text-white font-bold">{entry.component}</span>
                          </div>
                          <div className="bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800">
                            <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1">Sistema Físico</span>
                            <span className="text-white font-bold">{entry.relatedSystem}</span>
                          </div>
                          <div className="bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800">
                            <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1">Tempo e Confiabilidade</span>
                            <span className="text-white font-bold">{entry.averageTime} &bull; Confiabilidade: {entry.reliability}</span>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <h4 className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-amber-400" />
                            Defeito Confirmado Mapeado:
                          </h4>
                          <p className="text-xs text-zinc-200 bg-zinc-900/50 p-4 rounded-xl border border-zinc-800 leading-relaxed font-semibold">
                            {entry.confirmedDefect}
                          </p>
                        </div>

                        <div className="space-y-2.5">
                          <h4 className="text-xs font-black text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                            <Clipboard className="w-4 h-4 text-emerald-400" />
                            Roteiro / Procedimento Operacional Passo a Passo:
                          </h4>
                          <div className="text-xs text-zinc-300 bg-zinc-900/50 p-5 rounded-xl border border-zinc-800 leading-relaxed space-y-2 font-medium">
                            <ReactMarkdown>{entry.procedure}</ReactMarkdown>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-3 border-t border-zinc-800/50">
                          <span>Última Revisão Oficial: {entry.lastRevision}</span>
                          <span>Fonte: <strong className="text-indigo-400">{entry.infoSource}</strong></span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BIBLIOTECA DE DEFEITOS */}
      {activeTab === 'defects' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/40 p-5 rounded-2xl border border-zinc-800/60">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Biblioteca de Defeitos Recorrentes
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Catálogo de anomalias repetitivas e crônicas de modelos de linha branca, incluindo causa raiz, testes necessários e soluções diretas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Form to Add New Defect */}
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-4 self-start">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2.5 border-b border-zinc-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-400" />
                Novo Defeito Recorrente
              </h4>
              <form onSubmit={handleSaveDefectEntry} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Código do Modelo *</label>
                  <input
                    type="text"
                    placeholder="Ex: BWH11A, DF50, WD10"
                    required
                    value={defectForm.modelCode || ''}
                    onChange={(e) => setDefectForm(prev => ({ ...prev, modelCode: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Nome do Defeito *</label>
                  <input
                    type="text"
                    placeholder="Ex: Não centrifuga intermitente"
                    required
                    value={defectForm.defectName || ''}
                    onChange={(e) => setDefectForm(prev => ({ ...prev, defectName: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Causa Raiz *</label>
                  <textarea
                    placeholder="Ex: Quebra do atuador mecânico por vibração..."
                    required
                    rows={2}
                    value={defectForm.rootCause || ''}
                    onChange={(e) => setDefectForm(prev => ({ ...prev, rootCause: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Testes de Bancada Recomendados</label>
                  <textarea
                    placeholder="Ex: Testar fiação da eletrobomba e conector..."
                    rows={2}
                    value={defectForm.necessaryTests || ''}
                    onChange={(e) => setDefectForm(prev => ({ ...prev, necessaryTests: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Peças Substituídas</label>
                  <input
                    type="text"
                    placeholder="Ex: Atuador de freio original"
                    value={defectForm.replacedParts || ''}
                    onChange={(e) => setDefectForm(prev => ({ ...prev, replacedParts: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-xs py-3 rounded-xl cursor-pointer transition shadow-lg shadow-indigo-600/15"
                >
                  Cadastrar Defeito
                </button>
              </form>
            </div>

            {/* List of Recurrent Defects */}
            <div className="col-span-2 space-y-4">
              {filteredDefects.length === 0 ? (
                <div className="text-center py-12 bg-zinc-900/10 rounded-2xl border border-zinc-850 border-dashed">
                  <HelpCircle className="w-12 h-12 text-zinc-650 mx-auto mb-2" />
                  <h4 className="text-sm font-black text-zinc-400">Nenhum defeito catalogado para este modelo</h4>
                  <p className="text-xs text-zinc-550 mt-1">Insira um novo registro na coluna à esquerda.</p>
                </div>
              ) : (
                filteredDefects.map(defect => {
                  const isExpanded = expandedDefectId === defect.id;
                  const isFav = favorites.some(f => f.id === defect.id && f.type === 'defect');
                  return (
                    <div 
                      key={defect.id} 
                      className="bg-zinc-900 border border-zinc-800 rounded-2xl hover:border-zinc-700/60 overflow-hidden"
                    >
                      <div 
                        onClick={() => setExpandedDefectId(isExpanded ? null : defect.id)}
                        className="p-4.5 flex items-center justify-between gap-3 cursor-pointer select-none bg-zinc-900/65"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="bg-zinc-950 text-indigo-400 border border-zinc-800 px-2 py-0.5 rounded text-[9px] font-black uppercase">
                              Mód: {defect.modelCode}
                            </span>
                          </div>
                          <h4 className="text-sm font-black text-white">{defect.defectName}</h4>
                        </div>

                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => toggleFavorite(defect.id, 'defect', `Defeito: ${defect.modelCode}`, defect.defectName)}
                            className={`p-2 rounded-xl transition cursor-pointer ${
                              isFav ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-950 hover:bg-zinc-850 text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(defect.id, 'defect')}
                            className="p-2 rounded-xl bg-zinc-950 hover:bg-rose-950/20 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-5 border-t border-zinc-800/80 bg-zinc-950/50 space-y-4 animate-in fade-in duration-200 text-xs">
                          <div className="space-y-1.5">
                            <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none">Causa Raiz Provável</span>
                            <p className="text-zinc-200 font-bold bg-zinc-900/40 p-3 rounded-lg border border-zinc-800">{defect.rootCause}</p>
                          </div>
                          {defect.necessaryTests && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none">Roteiro de Testes Críticos</span>
                              <p className="text-zinc-300 bg-zinc-900/40 p-3 rounded-lg border border-zinc-800 font-semibold">{defect.necessaryTests}</p>
                            </div>
                          )}
                          {defect.replacedParts && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none">Componentes Substituídos Frequentemente</span>
                              <p className="text-zinc-300 bg-zinc-900/40 p-3 rounded-lg border border-zinc-800 font-bold flex items-center gap-1.5">
                                <Wrench className="w-3.5 h-3.5 text-zinc-500" />
                                {defect.replacedParts}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BIBLIOTECA DE CÓDIGOS DE ERRO */}
      {activeTab === 'errors' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/40 p-5 rounded-2xl border border-zinc-800/60">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Biblioteca de Códigos de Erro (Display & Alarmes)
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Consulte códigos de display, alarmes sonoros e LEDs piscantes fornecidos pelos principais fabricantes do mercado de linha branca.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Add Error Code */}
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-4 self-start">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2.5 border-b border-zinc-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-rose-400" />
                Registrar Código de Erro
              </h4>
              <form onSubmit={handleSaveErrorCode} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Código de Erro *</label>
                  <input
                    type="text"
                    placeholder="Ex: F1, dE, 4E, OE, dH"
                    required
                    value={errorCodeForm.code || ''}
                    onChange={(e) => setErrorCodeForm(prev => ({ ...prev, code: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Descrição Completa *</label>
                  <input
                    type="text"
                    placeholder="Ex: Falha no escoamento de água"
                    required
                    value={errorCodeForm.description || ''}
                    onChange={(e) => setErrorCodeForm(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Possíveis Causas</label>
                  <textarea
                    placeholder="Ex: Bomba travada, mangueira de drenagem obstruída..."
                    rows={2}
                    value={errorCodeForm.probableCauses || ''}
                    onChange={(e) => setErrorCodeForm(prev => ({ ...prev, probableCauses: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Roteiro de Correção</label>
                  <textarea
                    placeholder="Ex: Desobstruir válvula de saída, testar bobina..."
                    rows={2}
                    value={errorCodeForm.correctionProcedure || ''}
                    onChange={(e) => setErrorCodeForm(prev => ({ ...prev, correctionProcedure: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-xs py-3 rounded-xl cursor-pointer transition shadow-lg shadow-rose-600/15"
                >
                  Salvar Código
                </button>
              </form>
            </div>

            {/* List of Error Codes */}
            <div className="col-span-2 space-y-4">
              {filteredErrorCodes.length === 0 ? (
                <div className="text-center py-12 bg-zinc-900/10 rounded-2xl border border-zinc-850 border-dashed">
                  <HelpCircle className="w-12 h-12 text-zinc-650 mx-auto mb-2" />
                  <h4 className="text-sm font-black text-zinc-400">Nenhum código cadastrado</h4>
                  <p className="text-xs text-zinc-550 mt-1">Crie seu primeiro código no formulário ao lado.</p>
                </div>
              ) : (
                filteredErrorCodes.map(err => {
                  const isExpanded = expandedErrorId === err.id;
                  const isFav = favorites.some(f => f.id === err.id && f.type === 'error');
                  return (
                    <div 
                      key={err.id} 
                      className="bg-zinc-900 border border-zinc-800 rounded-2xl hover:border-zinc-700/60 overflow-hidden"
                    >
                      <div 
                        onClick={() => setExpandedErrorId(isExpanded ? null : err.id)}
                        className="p-4.5 flex items-center justify-between gap-3 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/25 flex items-center justify-center font-black text-sm">
                            {err.code}
                          </span>
                          <div>
                            <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest leading-none">Código do Fabricante</h4>
                            <p className="text-sm font-black text-white mt-1">{err.description}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => toggleFavorite(err.id, 'error', `Código: ${err.code}`, err.description)}
                            className={`p-2 rounded-xl transition cursor-pointer ${
                              isFav ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-950 hover:bg-zinc-850 text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(err.id, 'error')}
                            className="p-2 rounded-xl bg-zinc-950 hover:bg-rose-950/20 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-5 border-t border-zinc-800/80 bg-zinc-950/50 space-y-4 animate-in fade-in duration-200 text-xs">
                          {err.probableCauses && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-rose-400 uppercase tracking-widest leading-none">Possíveis Causas da Falha</span>
                              <p className="text-zinc-200 font-bold bg-zinc-900/40 p-3 rounded-lg border border-zinc-800">{err.probableCauses}</p>
                            </div>
                          )}
                          {err.correctionProcedure && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-rose-400 uppercase tracking-widest leading-none">Roteiro de Correção Física</span>
                              <p className="text-zinc-300 bg-zinc-900/40 p-3 rounded-lg border border-zinc-800 font-semibold">{err.correctionProcedure}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BIBLIOTECA DE PROCEDIMENTOS */}
      {activeTab === 'procedures' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/40 p-5 rounded-2xl border border-zinc-800/60">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Clipboard className="w-4 h-4 text-emerald-400" />
              Procedimentos Operacionais Padronizados (POP)
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Consulte e cadastre roteiros técnicos passo a passo para execução segura de solda, desmontagem mecânica, testes eletrônicos e cargas de gás.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Add Procedure */}
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-5 space-y-4 self-start">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2.5 border-b border-zinc-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-400" />
                Criar Procedimento Padronizado
              </h4>
              <form onSubmit={handleSaveProcedure} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Título do Procedimento *</label>
                  <input
                    type="text"
                    placeholder="Ex: Teste Ôhmico do Compressor"
                    required
                    value={procForm.title || ''}
                    onChange={(e) => setProcForm(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Tipo do Procedimento</label>
                  <select
                    value={procForm.type || 'substituicao'}
                    onChange={(e) => setProcForm(prev => ({ ...prev, type: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="refrigeracao">Refrigeração & Gás</option>
                    <option value="mecanico">Desmontagem Mecânica</option>
                    <option value="eletronico">Eletrônica & Solda</option>
                    <option value="eletrico">Elétrica Básica</option>
                    <option value="limpeza">Limpeza Técnica</option>
                    <option value="calibracao">Calibração</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Passo a Passo Descrito *</label>
                  <textarea
                    placeholder="Use Markdown ou enumere: 1. Desconectar fiação... 2. Limpar terminais..."
                    required
                    rows={4}
                    value={procForm.steps || ''}
                    onChange={(e) => setProcForm(prev => ({ ...prev, steps: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none resize-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Ferramentas Necessárias</label>
                  <input
                    type="text"
                    placeholder="Ex: Multímetro, Alicate..."
                    value={procForm.tools || ''}
                    onChange={(e) => setProcForm(prev => ({ ...prev, tools: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Cuidados de Segurança</label>
                  <input
                    type="text"
                    placeholder="Ex: Isolar rede elétrica, usar luvas térmicas..."
                    value={procForm.safetyPrecautions || ''}
                    onChange={(e) => setProcForm(prev => ({ ...prev, safetyPrecautions: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs py-3 rounded-xl cursor-pointer transition shadow-lg shadow-emerald-600/15"
                >
                  Salvar Procedimento
                </button>
              </form>
            </div>

            {/* List of Procedures */}
            <div className="col-span-2 space-y-4">
              {filteredProcedures.length === 0 ? (
                <div className="text-center py-12 bg-zinc-900/10 rounded-2xl border border-zinc-850 border-dashed">
                  <HelpCircle className="w-12 h-12 text-zinc-650 mx-auto mb-2" />
                  <h4 className="text-sm font-black text-zinc-400">Nenhum roteiro operacional localizado</h4>
                  <p className="text-xs text-zinc-550 mt-1">Crie um roteiro utilizando a coluna à esquerda.</p>
                </div>
              ) : (
                filteredProcedures.map(proc => {
                  const isExpanded = expandedProcedureId === proc.id;
                  const isFav = favorites.some(f => f.id === proc.id && f.type === 'procedure');
                  return (
                    <div 
                      key={proc.id} 
                      className="bg-zinc-900 border border-zinc-800 rounded-2xl hover:border-zinc-700/60 overflow-hidden"
                    >
                      <div 
                        onClick={() => setExpandedProcedureId(isExpanded ? null : proc.id)}
                        className="p-4.5 flex items-center justify-between gap-3 cursor-pointer select-none"
                      >
                        <div className="min-w-0">
                          <span className="text-[9px] font-black uppercase text-indigo-400 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800 tracking-wider">
                            {proc.type?.toUpperCase()}
                          </span>
                          <h4 className="text-sm font-black text-white mt-1.5">{proc.title}</h4>
                        </div>

                        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => toggleFavorite(proc.id, 'procedure', `Roteiro: ${proc.title}`, proc.type)}
                            className={`p-2 rounded-xl transition cursor-pointer ${
                              isFav ? 'bg-amber-500/10 text-amber-400' : 'bg-zinc-950 hover:bg-zinc-850 text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(proc.id, 'procedure')}
                            className="p-2 rounded-xl bg-zinc-950 hover:bg-rose-950/20 text-zinc-500 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-5 border-t border-zinc-800/80 bg-zinc-950/50 space-y-4 animate-in fade-in duration-200 text-xs">
                          <div className="space-y-1.5">
                            <span className="block text-[9px] font-black text-emerald-400 uppercase tracking-widest leading-none">Roteiro Técnico</span>
                            <div className="text-zinc-200 leading-relaxed font-semibold bg-zinc-900/40 p-4 rounded-lg border border-zinc-800 space-y-2">
                              <ReactMarkdown>{proc.steps}</ReactMarkdown>
                            </div>
                          </div>
                          {proc.tools && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-emerald-400 uppercase tracking-widest leading-none">Ferramental Requerido</span>
                              <p className="text-zinc-300 bg-zinc-900/40 p-3 rounded-lg border border-zinc-800 font-bold">{proc.tools}</p>
                            </div>
                          )}
                          {proc.safetyPrecautions && (
                            <div className="space-y-1.5">
                              <span className="block text-[9px] font-black text-rose-400 uppercase tracking-widest leading-none flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3 text-rose-400" /> Prevenção de Acidentes & Segurança
                              </span>
                              <p className="text-rose-350 bg-rose-950/10 p-3 rounded-lg border border-rose-900/25 font-bold">{proc.safetyPrecautions}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FAVORITOS E HISTÓRICO DE CONSULTAS */}
      {activeTab === 'favorites_history' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Favorites List */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-5">
            <h3 className="text-sm font-black text-white uppercase tracking-wider pb-3 border-b border-zinc-800 flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-400 fill-current" />
              Favoritos Salvos
            </h3>

            {favorites.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <Star className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
                <p className="text-xs font-bold">Nenhum favorito salvo no momento.</p>
                <p className="text-[10px] text-zinc-600 mt-1">Clique na estrela ao lado de qualquer item da biblioteca.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {favorites.map(fav => (
                  <div key={`${fav.id}_${fav.type}`} className="bg-zinc-950 border border-zinc-850/80 p-4 rounded-2xl flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[8px] font-black uppercase text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                        {fav.type?.toUpperCase()}
                      </span>
                      <h4 className="text-xs font-black text-white mt-1.5 truncate">{fav.title}</h4>
                      <p className="text-[10px] text-zinc-550 mt-0.5 truncate">{fav.subtitle}</p>
                    </div>
                    <button
                      onClick={() => {
                        setFavorites(prev => prev.filter(f => !(f.id === fav.id && f.type === fav.type)));
                        onShowNotification('Item removido dos favoritos.', 'success');
                      }}
                      className="text-zinc-500 hover:text-rose-400 p-2 rounded-xl bg-zinc-900 hover:bg-rose-950/15 transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search/Query History */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                <History className="w-4 h-4 text-sky-400" />
                Histórico Operacional de Consultas
              </h3>
              {history.length > 0 && (
                <button
                  onClick={() => {
                    if (window.confirm('Excluir histórico de buscas?')) setHistory([]);
                  }}
                  className="text-[10px] font-bold text-rose-450 hover:text-rose-300 underline cursor-pointer"
                >
                  Limpar Tudo
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <History className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
                <p className="text-xs font-bold">Nenhum histórico gravado.</p>
                <p className="text-[10px] text-zinc-600 mt-1">Faça buscas ou consulte modelos para povoar o histórico.</p>
              </div>
            ) : (
              <div className="space-y-3.5 max-h-[400px] overflow-y-auto pr-1">
                {history.map(log => (
                  <div key={log.id} className="bg-zinc-950/80 p-3.5 rounded-2xl border border-zinc-850">
                    <div className="flex items-center justify-between text-[9px] text-zinc-500 mb-1">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-zinc-500" />
                        {new Date(log.timestamp).toLocaleDateString()} &bull; {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {log.receiptNumber && (
                        <span className="bg-indigo-600/10 text-indigo-400 border border-indigo-500/25 px-1.5 py-0.5 rounded font-bold">
                          OS: {log.receiptNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-zinc-200">
                      Pesquisado: <span className="text-white font-extrabold">&ldquo;{log.query}&rdquo;</span>
                    </p>
                    <span className="block text-[8px] text-zinc-500 mt-1 font-semibold uppercase tracking-wider">
                      Consultado por: {log.technicianName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: GERENCIADOR DE ENTIDADES DINÂMICAS */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          <div className="bg-zinc-900/40 p-5 rounded-2xl border border-zinc-800/60">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              Gestão de Novas Entidades & Atualização da Base
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Cadastre novos fabricantes, categorias e modelos diretamente nas listas ativas sem necessidade de alteração de código ou de arquitetura do sistema.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Form to Add Manufacturer */}
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-zinc-850">Cadastrar Novo Fabricante</h4>
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const nameInput = form.elements.namedItem('mfgName') as HTMLInputElement;
                  if (!nameInput.value.trim()) return;

                  const newMfg: Manufacturer = {
                    id: `mfg_${Date.now()}`,
                    name: nameInput.value.trim(),
                    brands: [nameInput.value.trim()],
                    createdAt: new Date().toISOString()
                  };

                  setTechDb(prev => ({
                    ...prev,
                    manufacturers: [...prev.manufacturers, newMfg]
                  }));

                  onShowNotification(`Fabricante ${nameInput.value.trim()} adicionado à base!`, 'success');
                  form.reset();
                }}
                className="space-y-3 text-xs"
              >
                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-400 font-bold uppercase">Nome da Marca / Fabricante</label>
                  <input 
                    name="mfgName" 
                    type="text" 
                    required 
                    placeholder="Ex: LG, Bosch, Panasonic" 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100" 
                  />
                </div>
                <button type="submit" className="bg-zinc-800 hover:bg-zinc-700 text-white font-black uppercase text-[10px] tracking-wider px-4 py-2.5 rounded-xl border border-zinc-750 cursor-pointer">
                  Criar Fabricante
                </button>
              </form>
            </div>

            {/* Form to Add Category */}
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-zinc-850">Cadastrar Nova Categoria</h4>
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const catInput = form.elements.namedItem('catName') as HTMLInputElement;
                  if (!catInput.value.trim()) return;

                  const newCat: TechnicalCategory = {
                    id: `cat_${Date.now()}`,
                    name: catInput.value.trim(),
                    createdAt: new Date().toISOString()
                  };

                  setTechDb(prev => ({
                    ...prev,
                    categories: [...prev.categories, newCat]
                  }));

                  onShowNotification(`Categoria ${catInput.value.trim()} adicionada!`, 'success');
                  form.reset();
                }}
                className="space-y-3 text-xs"
              >
                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-400 font-bold uppercase">Nome da Categoria</label>
                  <input 
                    name="catName" 
                    type="text" 
                    required 
                    placeholder="Ex: Micro-ondas, Adega, Purificador de Água" 
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100" 
                  />
                </div>
                <button type="submit" className="bg-zinc-800 hover:bg-zinc-700 text-white font-black uppercase text-[10px] tracking-wider px-4 py-2.5 rounded-xl border border-zinc-750 cursor-pointer">
                  Criar Categoria
                </button>
              </form>
            </div>

            {/* Form to Add Model */}
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl p-5 space-y-4 col-span-1 md:col-span-2">
              <h4 className="text-xs font-black text-white uppercase tracking-wider pb-2 border-b border-zinc-850">Cadastrar Novo Modelo Técnico de Linha Branca</h4>
              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const brand = (form.elements.namedItem('modelBrand') as HTMLSelectElement).value;
                  const code = (form.elements.namedItem('modelCode') as HTMLInputElement).value.trim();
                  const type = (form.elements.namedItem('modelType') as HTMLSelectElement).value;
                  const desc = (form.elements.namedItem('modelDesc') as HTMLInputElement).value.trim();

                  if (!brand || !code) return;

                  const newModel: TechnicalModel = {
                    id: `mod_${Date.now()}`,
                    brand,
                    model: code,
                    type,
                    description: desc || `${type} ${brand} modelo ${code}`,
                    componentIds: [],
                    partIds: [],
                    procedureIds: [],
                    symptomIds: [],
                    errorCodeIds: [],
                    documentationIds: [],
                    createdAt: new Date().toISOString()
                  };

                  setTechDb(prev => ({
                    ...prev,
                    models: [...prev.models, newModel]
                  }));

                  onShowNotification(`Modelo técnico ${brand} ${code} cadastrado no Banco de Peças!`, 'success');
                  form.reset();
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 font-bold uppercase">Fabricante correspondente</label>
                    <select name="modelBrand" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300">
                      {manufacturersList.filter(m => m !== 'Todos').map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 font-bold uppercase">Código do Modelo (PNC/SKU)</label>
                    <input name="modelCode" required type="text" placeholder="Ex: LTE12, BWH15, WD14" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 font-bold uppercase">Categoria de Eletrodoméstico</label>
                    <select name="modelType" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300">
                      {categoriesList.filter(c => c !== 'Todos').map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-zinc-400 font-bold uppercase">Descrição Curta ou Nome Comercial</label>
                  <input name="modelDesc" type="text" placeholder="Ex: Lavadora Turbo Secagem 12kg" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100" />
                </div>

                <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-xs px-5 py-3 rounded-xl transition cursor-pointer shadow-md">
                  Cadastrar Modelo Técnico
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Adding/Editing Main Form for Knowledge Base Tab */}
      {isAddingEntry && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-400" />
                {editingEntryId ? 'Editar Registro Técnico' : 'Adicionar Novo Registro de Conhecimento'}
              </h3>
              <button 
                onClick={() => {
                  setIsAddingEntry(false);
                  setEditingEntryId(null);
                  setKbForm({});
                }} 
                className="text-zinc-400 hover:text-white p-1 rounded-lg bg-zinc-950"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveKbEntry} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Fabricante *</label>
                  <select
                    value={kbForm.manufacturer || ''}
                    onChange={(e) => setKbForm(prev => ({ ...prev, manufacturer: e.target.value }))}
                    required
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="">Selecione...</option>
                    {manufacturersList.filter(m => m !== 'Todos').map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Categoria *</label>
                  <select
                    value={kbForm.category || ''}
                    onChange={(e) => setKbForm(prev => ({ ...prev, category: e.target.value }))}
                    required
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="">Selecione...</option>
                    {categoriesList.filter(c => c !== 'Todos').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Modelo Código *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: BWH11A"
                    value={kbForm.model || ''}
                    onChange={(e) => setKbForm(prev => ({ ...prev, model: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Sistema Relacionado</label>
                  <select
                    value={kbForm.relatedSystem || 'Eletrônico'}
                    onChange={(e) => setKbForm(prev => ({ ...prev, relatedSystem: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    {systemsList.filter(s => s !== 'Todos').map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Componente Vinculado *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Placa Lógica, Compressor..."
                    value={kbForm.component || ''}
                    onChange={(e) => setKbForm(prev => ({ ...prev, component: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 placeholder-zinc-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Sintoma Apresentado</label>
                <input
                  type="text"
                  placeholder="Ex: Compressor não arranca e emite som intermitente"
                  value={kbForm.symptom || ''}
                  onChange={(e) => setKbForm(prev => ({ ...prev, symptom: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Defeito Confirmado</label>
                <textarea
                  placeholder="Ex: Bobina auxiliar do estator queimada ou capacitor rompido..."
                  rows={2}
                  value={kbForm.confirmedDefect || ''}
                  onChange={(e) => setKbForm(prev => ({ ...prev, confirmedDefect: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Solução Técnica</label>
                <textarea
                  placeholder="Ex: Substituição completa do motor compressor por um de igual capacidade..."
                  rows={2}
                  value={kbForm.solution || ''}
                  onChange={(e) => setKbForm(prev => ({ ...prev, solution: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Procedimento de Conserto Completo</label>
                <textarea
                  placeholder="Descreva o passo a passo de forma detalhada..."
                  rows={4}
                  value={kbForm.procedure || ''}
                  onChange={(e) => setKbForm(prev => ({ ...prev, procedure: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Dificuldade</label>
                  <select
                    value={kbForm.difficulty || 'Médio'}
                    onChange={(e) => setKbForm(prev => ({ ...prev, difficulty: e.target.value as any }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="Fácil">Fácil</option>
                    <option value="Médio">Médio</option>
                    <option value="Difícil">Difícil</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Tempo Estimado</label>
                  <input
                    type="text"
                    placeholder="Ex: 1 hora, 30 min"
                    value={kbForm.averageTime || ''}
                    onChange={(e) => setKbForm(prev => ({ ...prev, averageTime: e.target.value }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase">Nível de Confiabilidade</label>
                  <select
                    value={kbForm.reliability || 'Alto'}
                    onChange={(e) => setKbForm(prev => ({ ...prev, reliability: e.target.value as any }))}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-300 focus:outline-none cursor-pointer"
                  >
                    <option value="Alto">Alto</option>
                    <option value="Médio">Médio</option>
                    <option value="Baixo">Baixo</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-400 uppercase">Fonte de Informação</label>
                <input
                  type="text"
                  placeholder="Ex: Manual de Serviço Oficial Whirlpool, Caso Prático"
                  value={kbForm.infoSource || ''}
                  onChange={(e) => setKbForm(prev => ({ ...prev, infoSource: e.target.value }))}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 font-bold text-zinc-100 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase text-xs py-3.5 rounded-xl cursor-pointer transition shadow-lg"
              >
                {editingEntryId ? 'Salvar Alterações' : 'Salvar Registro na Base'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Trigger Add Form Float Button */}
      {activeTab === 'kb' && !isAddingEntry && (
        <div className="flex justify-end pt-4">
          <button
            onClick={() => {
              setKbForm({});
              setEditingEntryId(null);
              setIsAddingEntry(true);
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase px-6 py-4 rounded-2xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2 cursor-pointer active:scale-95 ml-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Ficha de Conhecimento</span>
          </button>
        </div>
      )}
    </div>
  );
}
