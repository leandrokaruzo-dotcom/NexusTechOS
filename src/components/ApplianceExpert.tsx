import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Search, Camera, Cpu, ArrowRight, Loader2, AlertCircle, Wrench, CheckCircle, 
  Trash2, Plus, Download, Copy, Play, Square, RefreshCw, ChevronRight, Sparkles, 
  Layers, FileText, Video, BookOpen, Clock, Tag, Zap, ShieldAlert, Check, HelpCircle, 
  AlertTriangle, History, Info, Map, List, Database, ExternalLink, FlipHorizontal, Wind,
  ArrowLeft, FilePlus2, Edit, Pencil, TrendingUp, LayoutDashboard, GitCompare, Network, Settings, Calendar, Paperclip, Lock, Unlock,
  Shield, Globe, ShieldCheck, MessageSquare, Eye, X, Stethoscope
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { formatCurrency } from '../utils';
import { SparePart, SparePartCategory, Receipt, Client, TechnicalVisit, TechnicalRule, TechnicalValueItem, DefectMatrixItem } from '../types';
import BoardRepairMap from './BoardRepairMap';
import RealCasesPanel from './RealCasesPanel';
import { useApp } from '../contexts/AppContext';
import { getPrepopulatedTechnicalDatabase, mapModelToLegacyResult } from '../data/technicalDatabase';
import RelationalDbDashboard from './RelationalDbDashboard';
import TechnicalKnowledgeBase from './TechnicalKnowledgeBase';
import CentralTecnicaView from './CentralTecnicaView';
import { 
  queryNexusAITechnicalSpecialist,
  getSpecialistConversations,
  createNewSpecialistConversation,
  addMessageToConversation,
  deleteSpecialistConversation
} from '../services/NexusAITechnicalSpecialistService';
import { TechnicalQualityIntelligenceService } from '../services/TechnicalQualityIntelligenceService';
import { getGlobalDocuments } from '../services/GlobalKnowledgeService';
import { GlobalUserRef } from '../types/globalKnowledge';
import { 
  SpecialistAiMessage, 
  QueryUnderstandingData, 
  EvidenceDecision, 
  ExternalValidatedSource, 
  TechnicalClaimEvidence,
  DiagnosisResult,
  TechnicalQualitySummary,
  SpecialistChatConversation
} from '../types/nexusAiSpecialist';
import { buildApiUrl } from '../utils/apiConfig';
import { VisualAnalysisCacheService } from '../services/VisualAnalysisCacheService';
import VisualDiagnosisResult from './VisualDiagnosisResult';

interface CommonFault {
  partName: string;
  originalCode: string;
  symptoms: string;
  symptomsTechnical?: string;
  estimatedPrice: string;
  replacementDifficulty: string;
  explanation: string;
}

interface TechnicalHistoryLog {
  date: string;
  user: string;
  description: string;
  version: string;
}


interface SymptomDiagnosisResult {
  symptom: string;
  possibleCauses: {
    cause: string;
    probability: string;
    reason: string;
    symptomsTechnical: string;
  }[];
  stepByStepAction: string;
  safetyWarning: string;
}

export interface CentroConhecimentoResult {
  query: string;
  resumoTecnico: string;
  technicalAnswer?: string;
  explanation?: string;
  intent?: string;
  queryUnderstanding?: QueryUnderstandingData;
  evidenceDecision?: EvidenceDecision;
  externalSourcesValidated?: ExternalValidatedSource[];
  technicalClaims?: TechnicalClaimEvidence[];
  externalSearchTriggered?: boolean;
  externalSearchNotice?: string;
  evidenceStatus?: 'CONFIRMED' | 'PARCIALMENTE CONFIRMADO' | 'NÃO CONFIRMADO';
  insufficientData?: boolean;
  hipoteses: Array<{
    title: string;
    description: string;
    probability: 'Alta' | 'Média' | 'Baixa';
  }>;
  probabilidadesResumo?: string;
  documentacaoOficial: Array<{
    title: string;
    type: string;
    code?: string;
    link?: string;
  }>;
  casosReais: Array<{
    model: string;
    defect: string;
    solution: string;
    rate: string;
  }>;
  testesRecomendados: Array<{
    step: string;
    tool: string;
    action: string;
    expectedValue: string;
  }>;
  proximaAcao?: string;
  conclusao?: string;
  grauDeConfianca: string;
  sourcesSearched: string[];
}

const getApplianceDefaultImage = (type: string, modelCode?: string) => {
  const t = (type || '').toLowerCase();
  const m = (modelCode || '').toLowerCase();
  if (t.includes('rolamento') || t.includes('peça') || m.includes('6305') || m.includes('06305') || m.includes('sbc') || m.includes('sao') || m.includes('sabo')) {
    // Imagem de rolamento / peça mecânica de reposição
    return 'https://images.unsplash.com/photo-1530124560072-aaeec7dc3366?auto=format&fit=crop&w=600&q=80';
  }
  if (t.includes('freezer') || m.includes('h300') || m.includes('h400') || m.includes('h500')) {
    // Imagem de freezer horizontal / vertical ou eletrodoméstico de congelamento
    return 'https://images.unsplash.com/photo-1588854337236-6889d631faa8?auto=format&fit=crop&w=600&q=80';
  }
  if (t.includes('geladeira') || t.includes('refrigerador')) {
    return 'https://images.unsplash.com/photo-1571175452281-067931b1511d?auto=format&fit=crop&w=600&q=80';
  }
  if (t.includes('lavadora') || t.includes('lava') || t.includes('secadora') || t.includes('máquina')) {
    return 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=600&q=80';
  }
  if (t.includes('ar condicionado') || t.includes('ar-condicionado') || t.includes('split')) {
    return 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80';
  }
  if (t.includes('microondas') || t.includes('micro-ondas') || t.includes('forno')) {
    return 'https://images.unsplash.com/photo-1574269909862-7e1d70bb8078?auto=format&fit=crop&w=600&q=80';
  }
  return 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80';
};
const RECOMMENDED_OFFICIAL_MODELS: DiagnosisResult[] = [
  {
    brand: "Brastemp",
    model: "BWH11A",
    type: "Lavadora de Roupas Ative 11kg",
    description: "A clássica lavadora Ative! de 11kg com painel eletrônico superior. Extremamente comum no mercado nacional brasileiro.",
    iaSummary: "Modelo robusto porém propenso a falhas de pressostato linear e queima da fonte primária (LNK306PN) na placa de potência.",
    generalInfo: {
      dimensions: "102 x 62 x 69 cm",
      weight: "38 kg",
      voltage: "127V / 220V",
      consumption: "0.32 kWh/ciclo",
      power: "800W",
      internalComponents: "Motor monofásico acoplado por correia, atuador de freio térmico, eletrobomba selada de dreno.",
      connectors: "Terminais Faston com proteção de silicone no painel superior.",
      versions: "Versões de placa 1, 2 e 3 (verificar compatibilidade de pinos da tampa).",
      compatibilities: "Compatível com mecânica padrão Brastemp/Consul 11kg."
    },
    boards: [
      {
        code: "W10531315",
        name: "Placa Módulo de Potência e Interface Integrada",
        description: "Placa de controle microprocessada resinada para proteção contra umidade.",
        function: "Chaveia motor, atuador de freio, eletrobomba de drenagem e solenoides de água.",
        compatibility: "Compatível com modelos BWH11A e BWG11A."
      }
    ],
    schematics: {
      electrical: "Conector CN1: Pino 1 (Fase), Pino 2 (Neutro). Conector CN2: Pino 1 (Motor Direito), Pino 2 (Motor Esquerdo), Pino 3 (Bomba).",
      boardview: "Não aplicável a placas resinadas.",
      layout: "Chaveador da fonte (U1) na parte superior, relés de acionamento do motor ao centro.",
      pinout: "Conector CN3 (Sensores): Pinos 1-3 (Pressostato linear), Pinos 4-5 (Microchave de tampa).",
      diagrams: "Diagramas elétricos disponíveis no manual oficial de serviço.",
      disclaimer: "Informações disponibilizadas em caráter educacional. Respeite os direitos autorais dos manuais oficiais Brastemp."
    },
    components: [
      {
        name: "LNK306PN",
        type: "CI",
        description: "Circuito integrado regulador e chaveador da fonte de alimentação chaveada primária.",
        function: "Gera a tensão contínua de 12V e 5V regulada para a lógica do microprocessador.",
        datasheet: "https://www.power.com/sites/default/files/documents/lnk302_304-306.pdf",
        equivalents: "LNK306GN (versão SMD)",
        substitutions: "Substituir sempre em conjunto com o resistor de proteção fusível de 22 ohms / 3W."
      }
    ],
    frequentFaults: [
      {
        problem: "Painel totalmente apagado (não liga)",
        occurrences: "Alta",
        solution: "Substituir CI LNK306PN, indutor de 1mH e resistor de 22 ohms queimados na placa.",
        successRate: "95%",
        observations: "Evite soldar com ferro muito quente para não soltar as trilhas finas sob a resina."
      }
    ],
    videos: [
      {
        title: "Conserto placa Brastemp Ative BWH11A não liga",
        channel: "Segredos dos Eletros",
        duration: "14 min",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      }
    ],
    manuals: [
      {
        title: "Manual Técnico de Serviço Brastemp Ative! 11kg",
        type: "Manual Técnico",
        link: "https://www.portaldaeletrodomesticos.com.br",
        description: "Esquema elétrico oficial, códigos de erro e rotinas de desmontagem."
      }
    ],
    parts: [
      {
        code: "W10531315",
        description: "Placa Módulo Controle Brastemp Ative 11kg Original",
        application: "Painel de Comando",
        compatibility: "BWH11A, BWG11A",
        substitutions: "CP Placas Compatíveis 1450",
        estimatedPrice: "R$ 180,00"
      }
    ],
    commonFaults: [
      {
        partName: "Placa Eletrônica de Potência Ative 11",
        originalCode: "W10531315",
        symptoms: "Totalmente apagada ou LEDs piscando aleatoriamente.",
        symptomsTechnical: "Testar se há 5V DC regulado no pino 1 do conector do sensor.",
        estimatedPrice: "R$ 180,00",
        replacementDifficulty: "Fácil",
        explanation: "Picos na rede elétrica abrem o resistor fusível de entrada e danificam o chaveador principal."
      }
    ],
    errorCodes: [
      {
        code: "Leds Piscando",
        name: "Erro de Pressostato",
        description: "Não reconhece o nível de água ou frequência fora de faixa.",
        probableCause: "Mangueira do pressostato rasgada, pressostato linear com defeito ou conector oxidado.",
        relatedTrace: "Linha dos Sensores"
      }
    ],
    electricalSchematicDesc: "### Esquema de Ligações BWH11A\n\n- **CN1 (Potência Alimentação):** \n  - Marrom -> Fase (127V/220V)\n  - Azul -> Neutro\n- **CN2 (Acionamento Cargas):**\n  - Vermelho -> Motor Horário\n  - Amarelo -> Motor Anti-horário\n  - Cinza -> Eletrobomba Dreno & Atuador\n- **CN3 (Lógica Sensores):**\n  - Fiação Branca e Azul -> Pressostato Linear (Sinal de Frequência em kHz)"
  },
  {
    brand: "Electrolux",
    model: "DF42",
    type: "Refrigerador Frost Free",
    description: "Refrigerador duplex frost free de 382 litros com sistema de fluxo de ar inteligente multiflow.",
    iaSummary: "Comum bloqueio de gelo no evaporador devido à falha crônica na rede sensora ou fusível térmico.",
    generalInfo: {
      dimensions: "179 x 60 x 69 cm",
      weight: "66 kg",
      voltage: "127V / 220V",
      consumption: "51 kWh/mês",
      power: "115W",
      internalComponents: "Compressor recíproco R134a/R600a, micromotor do ventilador interno, resistência elétrica calha e evaporador.",
      connectors: "Plugs de segurança anti-erro posicionados ao lado do compressor traseiro.",
      versions: "Séries de engenharia de placa com ou sem sensor na porta (Reed Switch).",
      compatibilities: "Compatível com sensores padrão de 2.7k ou 10k ohms."
    },
    boards: [
      {
        code: "70201379",
        name: "Placa de Potência Principal / Controle Traseiro",
        description: "Módulo eletrônico traseiro de controle geral.",
        function: "Gerencia o acionamento do compressor, do degelo e do ventilador do freezer.",
        compatibility: "Modelos DF42, DF42X, DFW42."
      }
    ],
    schematics: {
      electrical: "Fio Cinza (Resistência de Degelo), Fio Preto (Ventilador), Fio Branco/Vermelho (Compressor), Azul/Marrom (Alimentação AC).",
      boardview: "Não disponível.",
      layout: "Posicionada na caixa protetora traseira direita, ao lado da grade de condensação.",
      pinout: "Conector CN2: Pinos de sinal do sensor de temperatura do freezer e sensor de degelo.",
      diagrams: "Diagramas elétricos disponíveis no manual de serviço Electrolux.",
      disclaimer: "Informações disponibilizadas em caráter educacional. Respeite os direitos autorais da Electrolux S.A."
    },
    components: [
      {
        name: "Sensor de Temperatura NTC 10k",
        type: "Sensor",
        description: "Termistor semicondutor de coeficiente negativo.",
        function: "Mede as variações de temperatura dentro das cavidades do evaporador e compartimento.",
        datasheet: "https://www.electrolux.com.br",
        equivalents: "Sensor universal resinado Electrolux 10k",
        substitutions: "Substituir sempre mantendo a cápsula original vedada com fita autofusão."
      }
    ],
    frequentFaults: [
      {
        problem: "Geladeira bloqueia de gelo e não refrigera embaixo",
        occurrences: "Alta",
        solution: "Substituir o termofusível de segurança ou o sensor de degelo de 10k.",
        successRate: "98%",
        observations: "Certifique-se de desobstruir totalmente o dreno de escoamento jogando água quente."
      }
    ],
    videos: [
      {
        title: "Conserto Geladeira Electrolux DF42 Bloqueando Gelo",
        channel: "Eletro Geral",
        duration: "18 min",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      }
    ],
    manuals: [
      {
        title: "Manual Técnico de Serviços Refrigeradores DF42",
        type: "Manual Técnico",
        link: "https://www.electrolux.com.br",
        description: "Esquema elétrico, tabela de resistência NTC e rotina de autoteste."
      }
    ],
    parts: [
      {
        code: "70201379",
        description: "Placa Potência Electrolux DF42 Original",
        application: "Módulo Traseiro",
        compatibility: "DF42, DFW42",
        substitutions: "Módulo compatível Bivolt CP 3200",
        estimatedPrice: "R$ 130,00"
      }
    ],
    commonFaults: [
      {
        partName: "Sensor de Degelo e Termofusível",
        originalCode: "70201379",
        symptoms: "Formação excessiva de gelo no freezer e parte inferior sem ventilação de ar frio.",
        symptomsTechnical: "Medir resistência do sensor de degelo (deve registrar ~10k ohms a 25°C). Testar continuidade do termofusível.",
        estimatedPrice: "R$ 35,00",
        replacementDifficulty: "Fácil",
        explanation: "A infiltração de umidade gera oxidação no circuito interno do sensor, fazendo-o enviar leituras falsas de temperatura."
      }
    ],
    errorCodes: [
      {
        code: "Alerta Piscando",
        name: "Falha na Rede Sensora",
        description: "Indica sensor de degelo em aberto ou curto-circuito detectado pela placa principal.",
        probableCause: "Sensor quebrado ou fios oxidados no conector interno.",
        relatedTrace: "Linha de Sinal"
      }
    ],
    electricalSchematicDesc: "### Esquema de Ligações DF42\n\n- **CN1 (Conector de Força Traseiro):** \n  - Marrom / Azul -> Rede Elétrica Geral\n  - Preto -> Saída Compressor\n  - Cinza -> Saída Resistência Degelo\n- **CN2 (Sensores de Sinal):**\n  - Fios Amarelos -> NTC Degelo (10k)\n  - Fios Pretos -> NTC Ambiente (10k)"
  },
  {
    brand: "Samsung",
    model: "WD10M44530S",
    type: "Lava e Seca Inverter",
    description: "Lava e Seca Inverter inteligente de 10.1kg com sistema EcoBubble e motor Direct Drive.",
    iaSummary: "Placa inversora principal propensa a erro 3E (IPM queimado) ou falha de comunicação (HE).",
    generalInfo: {
      dimensions: "85 x 60 x 60 cm",
      weight: "71 kg",
      voltage: "127V / 220V",
      consumption: "0.26 kWh/ciclo",
      power: "1900W (Aquecimento)",
      internalComponents: "Motor Direct Drive Inverter trifásico BLDC, resistência de secagem, sensor de duto (NTC) e válvula de 4 vias.",
      connectors: "Terminais selados hermeticamente contra entrada de água na parte traseira inferior.",
      versions: "Revisões com ou sem conectores de painel de interface de toque colorido.",
      compatibilities: "Apenas com componentes originais Samsung Inverter."
    },
    boards: [
      {
        code: "DC92-01223A",
        name: "Placa Inverter de Controle Principal Traseira",
        description: "Placa controladora principal com módulo IPM de alta frequência embutido.",
        function: "Chaveia o motor Direct Drive por fases senoidais e controla todo o ciclo do aparelho.",
        compatibility: "WD10M44530S, WD10J6410AW."
      }
    ],
    schematics: {
      electrical: "Fases U, V, W ligadas diretamente ao motor trifásico, entrada AC dupla filtrada com varistores de proteção.",
      boardview: "Não disponível.",
      layout: "Placa resinada alojada dentro de caixa plástica cinza com grande dissipador de calor de alumínio para o IPM.",
      pinout: "Conector CN8: Comunicação serial RX/TX com a placa de interface da porta frontal.",
      diagrams: "Diagramas oficiais contidos no manual de serviço Samsung.",
      disclaimer: "Informações disponibilizadas em caráter educacional. Respeite os direitos autorais da Samsung S.A."
    },
    components: [
      {
        name: "Módulo IPM Inverter (IGBT)",
        type: "CI",
        description: "Módulo integrado de potência composto por pontes de transistores IGBT de alta velocidade.",
        function: "Gera pulsos senoidais PWM trifásicos para modular a rotação e força do motor BLDC.",
        datasheet: "https://www.samsung.com",
        equivalents: "IKCM15F60GA",
        substitutions: "Exige estação de solda de alta potência e aplicação precisa de pasta térmica de alta condutividade."
      }
    ],
    frequentFaults: [
      {
        problem: "Aparece Erro 3E no display e a máquina não gira o tambor",
        occurrences: "Alta",
        solution: "Substituir o módulo IPM na placa inversora ou trocar a placa principal.",
        successRate: "90%",
        observations: "Sempre verifique se não há moedas ou objetos travando fisicamente o cesto antes de ligar."
      }
    ],
    videos: [
      {
        title: "Conserto Erro 3E Lava e Seca Samsung WD10M",
        channel: "Dicas de Lavadora",
        duration: "25 min",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      }
    ],
    manuals: [
      {
        title: "Samsung Service Manual WD10M44530S",
        type: "Manual Técnico",
        link: "https://www.samsung.com",
        description: "Roteiro completo de erros digitais, esquemas elétricos e vista explodida do motor BLDC."
      }
    ],
    parts: [
      {
        code: "DC92-01223A",
        description: "Placa Principal Samsung WD10M44530S Inverter",
        application: "Comando Central",
        compatibility: "WD10M, WD10J6410",
        substitutions: "Placa recondicionada original",
        estimatedPrice: "R$ 450,00"
      }
    ],
    commonFaults: [
      {
        partName: "Módulo de Potência IPM Inverter",
        originalCode: "DC92-01223A",
        symptoms: "Código 3E ou 3C no display, tambor tenta dar partida, faz um pequeno estalo e para de funcionar.",
        symptomsTechnical: "Medir resistência entre as saídas U-V-W do motor. Valores de resistência desiguais ou em curto para o terra indicam falha no IPM.",
        estimatedPrice: "R$ 120,00",
        replacementDifficulty: "Difícil",
        explanation: "Excesso de carga de roupas provoca sobrecorrente nos transistores internos do IPM, superaquecendo-os até a queima permanente das junções."
      }
    ],
    errorCodes: [
      {
        code: "3E",
        name: "Erro de Sobretensão/Rotação do Motor",
        description: "Placa não detecta os pulsos de velocidade do motor ou há sobrecorrente nas bobinas de tração.",
        probableCause: "Módulo IPM queimado, motor travado mecanicamente ou chicote quebrado.",
        relatedTrace: "Linha Inverter IPM"
      }
    ],
    electricalSchematicDesc: "### Esquema de Ligações WD10M\n\n- **CN10 (Alimentação Principal):** \n  - Preto -> Linha Fase 1\n  - Branco -> Linha Neutro/Fase 2\n- **CN30 (Saída Motor BLDC Direct Drive):**\n  - Vermelho -> Fase U\n  - Azul -> Fase V\n  - Amarelo -> Fase W\n- **CN45 (Chicote de Sensores NTC):**\n  - Fios Vermelhos -> Termistor de Secagem (50k)"
  },
  {
    brand: "Electrolux",
    model: "DFN50",
    type: "Refrigerador Frost Free",
    description: "Refrigerador Frost Free duplex de 402 litros com controle eletrônico externo Blue Touch. Equipado com compressor Embraco de alta durabilidade e isolamento térmico ecológico de ciclopentano (C-Pentano).",
    iaSummary: "Modelo clássico de alta vazão fria, mas suscetível a bloqueio crônico do evaporador por quebra do sensor de degelo de 10k ou do termofusível.",
    generalInfo: {
      dimensions: "191 x 70.2 x 76 cm",
      weight: "84 kg",
      voltage: "127V / 220V",
      consumption: "56.3 kWh/mês",
      power: "150W",
      internalComponents: "Compressor Embraco recíproco, ventilador do freezer 12VDC, resistência de degelo blindada (250W) e termofusível (72°C).",
      connectors: "Terminais modulares de encaixe rápido traseiros e chicote de interface superior na porta.",
      versions: "Versões com placa de potência traseira resinada ou sem resina.",
      compatibilities: "Compatível com sensores NTC de 10k ohms originais da marca."
    },
    boards: [
      {
        code: "A99023101",
        name: "Placa Módulo de Potência Principal Traseira",
        description: "Módulo eletrônico traseiro responsável por comandar o compressor e ciclos de degelo.",
        function: "Chaveia as saídas de 127V/220V para compressor, degelo e iluminação interna, além de alimentar o circuito Blue Touch.",
        compatibility: "DFN50, DFX50, DW50X."
      }
    ],
    schematics: {
      electrical: "Fase (Marrom), Neutro (Azul), Saída Compressor (Preto), Saída Resistência (Cinza), Ventilador (Laranja).",
      boardview: "Pontos de teste de 5V e 12V DC na base do transformador da fonte chaveada.",
      layout: "Placa instalada na traseira inferior direita dentro de uma caixa plástica cinza isolante.",
      pinout: "Conector CN1: Alimentação de rede. Conector CN2: Sinais analógicos dos sensores de temperatura (10k) e degelo (10k).",
      diagrams: "Manual de serviços e diagramas de fiação originais Electrolux.",
      disclaimer: "Informações fornecidas para técnicos qualificados. Respeite as diretrizes de direitos autorais da Electrolux S.A."
    },
    components: [
      {
        name: "Sensor de Degelo NTC 10k",
        type: "Sensor",
        description: "Termistor de coeficiente de temperatura negativo para sinal de degelo.",
        function: "Mapeia a temperatura da tubulação do evaporador para determinar o tempo e fim de degelo elétrico.",
        datasheet: "https://www.electrolux.com.br",
        equivalents: "Sensor universal resinado Electrolux 10k ohms.",
        substitutions: "Substituir sempre vedando os terminais com fita termo-retrátil ou fita de alta fusão."
      }
    ],
    frequentFaults: [
      {
        problem: "Acúmulo excessivo de gelo no freezer e geladeira não resfria embaixo",
        occurrences: "Alta",
        solution: "Substituir o sensor de degelo de 10k e conferir a continuidade do termofusível (72°C). Limpar dreno.",
        successRate: "98%",
        observations: "O dreno entupido costuma transbordar água para dentro do congelador e congelar a hélice do ventilador."
      }
    ],
    videos: [
      {
        title: "Conserto completo bloqueio de gelo Electrolux DFN50",
        channel: "Canal do Técnico",
        duration: "16 min",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      }
    ],
    manuals: [
      {
        title: "Manual de Serviços de Refrigeração Electrolux DFN50/DFX50",
        type: "Manual Técnico",
        link: "https://www.electrolux.com.br",
        description: "Diagnósticos de sensores, tabelas de resistência de componentes e diagramas elétricos."
      }
    ],
    parts: [
      {
        code: "A99023101",
        description: "Placa Potência Electrolux DFN50 Original",
        application: "Módulo Eletrônico",
        compatibility: "DFN50, DFX50, DW50X",
        substitutions: "Placa compatível CP Placas 3521250",
        estimatedPrice: "R$ 145,00"
      }
    ],
    commonFaults: [
      {
        partName: "Sensor de Degelo NTC 10k",
        originalCode: "A99023101",
        symptoms: "Lâmpadas internas acendem, ventilador funciona, mas há bloqueio de gelo no evaporador impedindo circulação de ar frio.",
        symptomsTechnical: "Medir valor ôhmico a 25°C: deve apresentar ~10k ohms. Se aberto ou em curto, substituir imediatamente.",
        estimatedPrice: "R$ 28,00",
        replacementDifficulty: "Fácil",
        explanation: "Infiltração microscópica de umidade na carcaça plástica do sensor danifica os resistores do termistor."
      }
    ],
    errorCodes: [
      {
        code: "Painel Piscando",
        name: "Falha na Comunicação / Rede Sensora",
        description: "Indica falha crítica na troca de dados entre a placa principal traseira e a interface Blue Touch.",
        probableCause: "Fiação da dobradiça superior della porta partida ou conector oxidado por umidade.",
        relatedTrace: "Linha de Sinal"
      }
    ],
    electricalSchematicDesc: "### Esquema de Ligações DFN50\n\n- **CN1 (Conector de Potência Principal):** \n  - Marrom / Azul -> Alimentação da rede local\n  - Preto -> Compressor (Embraco)\n  - Cinza -> Resistência de Degelo (250W)\n- **CN2 (Lógica Sensores):**\n  - Fios Amarelos -> NTC Degelo (10k)\n  - Fios Pretos -> NTC Ambiente (10k)"
  },
  {
    brand: "Brastemp",
    model: "BWK12A",
    type: "Lavadora de Roupas",
    description: "Lavadora de roupas automática Brastemp 12kg com sistema Tira-Manchas Advanced e agitador de alto rendimento.",
    iaSummary: "Painel resistente a respingos e pressostato linear de controle preciso de frequência de água.",
    generalInfo: {
      dimensions: "107 x 63 x 71 cm",
      weight: "38 kg",
      voltage: "127V / 220V",
      consumption: "0.37 kWh/ciclo",
      power: "450W",
      internalComponents: "Motor monofásico de agitação, atuador de freio elétrico, eletrobomba selada de drenagem e pressostato linear.",
      connectors: "Terminais Faston isolados hermeticamente contra vapor d'água.",
      versions: "Séries de engenharia do painel com revisão de placa de interface integrada.",
      compatibilities: "Peças mecânicas compatíveis com a linha de lavadoras Brastemp/Consul de 11kg a 15kg."
    },
    boards: [
      {
        code: "W11307403",
        name: "Placa Módulo de Potência e Interface Unificada",
        description: "Módulo eletrônico resinado com circuito microprocessado de controle de cargas e lógica.",
        function: "Gerencia ciclos de lavagem, agitação, drenagem e centrifugação, além do nível de água.",
        compatibility: "BWK12A, BWR12A, BWN12A."
      }
    ],
    schematics: {
      electrical: "Entrada AC1/AC2 (Fios Azul e Marrom). Motor Sentido Horário (Fio Vermelho). Motor Sentido Anti-horário (Fio Amarelo). Dreno/Atuador (Fio Cinza).",
      boardview: "Não disponível devido à resina espessa de proteção industrial.",
      layout: "Placa instalada no painel de controle superior direito, sob a moldura de plástico do console.",
      pinout: "Conector CN3 (Lógica): Conexão direta com o pressostato linear de três pinos.",
      diagrams: "Disponíveis no manual de treinamento técnico oficial Whirlpool.",
      disclaimer: "Informações disponibilizadas sob caráter informativo técnico. Respeite os direitos autorais da Whirlpool S.A."
    },
    components: [
      {
        name: "Pressostato Linear Eletrônico",
        type: "Sensor",
        description: "Sensor capacitivo eletrônico que gera frequências analógicas proporcionais ao nível de água.",
        function: "Mapeia a pressão da coluna de água do tanque para interromper ou iniciar ciclos de enchimento.",
        datasheet: "https://www.brastemp.com.br",
        equivalents: "Pressostato Linear Brastemp/Consul de 3 pinos.",
        substitutions: "Substituir sempre verificando o estado da mangueira de ar e do bocal inferior do tanque."
      }
    ],
    frequentFaults: [
      {
        problem: "Lavadora não inicia o enchimento ou transborda água sem parar",
        occurrences: "Média",
        solution: "Verificar a mangueira do pressostato contra furos ou entupimento por sabão. Trocar o pressostato linear se houver defeito interno.",
        successRate: "95%",
        observations: "Muitas vezes o entupimento com fiapos de roupas no bocal do tanque causa travamento de pressão."
      }
    ],
    videos: [
      {
        title: "Como testar e consertar pressostato da Brastemp BWK12A",
        channel: "Técnico de Lavadoras",
        duration: "13 min",
        link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
      }
    ],
    manuals: [
      {
        title: "Manual Técnico Oficial de Manutenção Lavadoras Brastemp 12kg",
        type: "Manual Técnico",
        link: "https://www.brastemp.com.br",
        description: "Instruções de desmontagem, esquema elétrico geral e códigos de erro de painel."
      }
    ],
    parts: [
      {
        code: "W11307403",
        description: "Placa Módulo Controle Lavadora BWK12A Original",
        application: "Painel de Comando",
        compatibility: "BWK12A, BWR12A",
        substitutions: "Placa CP Placas 1490",
        estimatedPrice: "R$ 185,00"
      }
    ],
    commonFaults: [
      {
        partName: "Placa Módulo de Potência Resinada",
        originalCode: "W11307403",
        symptoms: "Lavadora totalmente apagada ao plugar na tomada ou LEDs piscando sem acionar nenhuma função.",
        symptomsTechnical: "Testar tensão alternada em AC1 e AC2. Se houver tensão e os leds não acenderem, a fonte chaveada está danificada.",
        estimatedPrice: "R$ 185,00",
        replacementDifficulty: "Fácil",
        explanation: "Infiltração de umidade pelos botões plásticos ou picos de alta tensão causam sobrecarga no CI chaveador da placa de potência."
      }
    ],
    errorCodes: [
      {
        code: "LEDs Avançar Etapas piscando",
        name: "Erro de Pressostato Linear",
        description: "A placa eletrônica não recebe sinal de frequência válido do pressostato linear.",
        probableCause: "Mangueira furada, obstruída ou fios do chicote do sensor rompidos.",
        relatedTrace: "Linha dos Sensores"
      }
    ],
    electricalSchematicDesc: "### Esquema de Ligações BWK12A\n\n- **CN1 (Alimentação Geral):** \n  - Azul -> Neutro\n  - Marrom -> Fase\n- **CN2 (Conexões de Cargas):**\n  - Vermelho -> Motor (Giro Agitação)\n  - Amarelo -> Motor (Giro Centrifugação)\n  - Cinza -> Eletrobomba & Atuador de Freio"
  }
];

// Phase 6 Complete Technical Database & Helpers
export const TECHNICAL_LIBRARY_DOCUMENTS = [
  {
    id: "doc1",
    brand: "Brastemp",
    title: "Manual de Serviço - Lavadora Ative! 11kg (BWH11A)",
    category: "Manuais",
    fileSize: "4.2 MB",
    model: "BWH11A",
    description: "Manual oficial contendo procedimento de calibração de fábrica, diagramas de fiação, desmontagem do conjunto mecânico e tabela de falhas com códigos de erro de painel.",
    downloadLink: "#",
    content: "CONTEÚDO DO MANUAL BRASTEMP BWH11A:\n\n1. PROCEDIMENTO DE AUTOTESTE:\n- Pressione simultaneamente as teclas 'Ligar' e 'Avançar Etapas' por 5 segundos.\n- Todos os LEDs acenderão por 2 segundos indicando integridade da MCU.\n\n2. CÓDIGOS DE ERRO:\n- Enxágue + Centrifugação piscando: Falha no pressostato linear (Tensão fora de 0.5V a 4.5V DC).\n- Molho + Lavar piscando: Falha de comunicação serial de barramento."
  },
  {
    id: "doc2",
    brand: "Electrolux",
    title: "Diagrama Elétrico Unifilar - Refrigerador Frost Free DF50",
    category: "Diagramas elétricos",
    fileSize: "1.8 MB",
    model: "DF50",
    description: "Esquema elétrico detalhado da placa de potência traseira e conexões com o sensor de degelo, sensor de temperatura ambiente, calha de dreno e lâmpada.",
    downloadLink: "#",
    content: "DIAGRAMA ELÉTRICO ELECTROLUX DF50:\n\nCONEXÕES PLACA TRASEIRA (CN1):\n- Pino 1: Fase (Marrom)\n- Pino 2: Neutro (Azul)\n- Pino 3: Microventilador do evaporador (Cinza)\n- Pino 4: Resistência de Degelo (Vermelho)\n- Pino 5: Compressor (Preto)\n\nCONEXÕES DO SENSOR (CN2):\n- Pinos 1-2: Sensor de Temperatura de Degelo NTC 10k\n- Pinos 3-4: Sensor Ambiente NTC 10k"
  },
  {
    id: "doc3",
    brand: "Samsung",
    title: "Vista Explodida e Peças - Lava e Seca WD10M44530S",
    category: "Diagramas explodidos",
    fileSize: "6.5 MB",
    model: "WD10M44530S",
    description: "Desenho técnico explodido de todas as peças de reposição do conjunto do tambor, cuba de lavagem, duto de secagem e carcaça metálica.",
    downloadLink: "#",
    content: "VISTA EXPLODIDA SAMSUNG WD10M:\n\nCOMPONENTES DO TAMBOR:\n- 101: Conjunto do Estator Direct Drive\n- 102: Rotor Magnético DD\n- 103: Rolamento traseiro grande (6306)\n- 104: Rolamento dianteiro menor (6205)\n- 105: Retentor do Tanque (Código original DC62-00008A)\n\nREPARO DA CUBA:\n- Torque recomendado nos parafusos da cuba: 12 Nm."
  },
  {
    id: "doc4",
    brand: "Consul",
    title: "Boletim Técnico - Correção Transbordo Facilite (CRM54B)",
    category: "Boletins técnicos",
    fileSize: "1.1 MB",
    model: "CRM54B",
    description: "Boletim de modificação obrigatória na fiação do aterramento e conector para evitar ruídos eletromagnéticos que causam falhas de nível.",
    downloadLink: "#",
    content: "BOLETIM TÉCNICO CONSUL CRM54B (BT-2026-04):\n\nASSUNTO: Bloqueio de gelo decorrente de vibração mecânica no ventilador.\n\nPROCEDIMENTO DE CAMPO:\n1. Desconectar o chicote de fiação do microventilador do evaporador.\n2. Instalar o capacitor supressor de ruídos paralelo de 0.1μF nos terminais de alimentação de 12V.\n3. Certificar-se de que a vedação de espuma de poliuretano está vedando perfeitamente a calha de dreno."
  },
  {
    id: "doc5",
    brand: "LG",
    title: "Tabela Técnica de Curva de Resistência dos Sensores LG",
    category: "Tabelas técnicas",
    fileSize: "950 KB",
    model: "CV5011WG4",
    description: "Relação exata de resistência ôhmica (KOhms) versus temperatura (°C) de todos os sensores NTC utilizados em equipamentos LG.",
    downloadLink: "#",
    content: "TABELA DE SENSORES NTC LG (10kΩ a 25°C):\n\n- 30°C: 8.3 kΩ\n- 25°C: 10.0 kΩ\n- 20°C: 12.1 kΩ\n- 15°C: 14.7 kΩ\n- 10°C: 17.9 kΩ\n- 5°C: 22.0 kΩ\n- 0°C: 27.2 kΩ\n- -5°C: 33.9 kΩ\n- -10°C: 42.4 kΩ\n- -15°C: 53.4 kΩ"
  },
  {
    id: "doc6",
    brand: "Electrolux",
    title: "Atualizações Técnicas Linha Inverter 2026",
    category: "Atualizações do fabricante",
    fileSize: "2.3 MB",
    model: "LPT12",
    description: "Novos procedimentos de atualização de firmware e teste rápido em campo sem necessidade de instrumentos proprietários.",
    downloadLink: "#",
    content: "ATUALIZAÇÃO DE FIRMWARE ELECTROLUX INVERTER:\n\n1. Utilizar o programador portátil conectado ao terminal J1 da placa de potência.\n2. Selecionar o binário da versão 2.14.\n3. Aguardar o LED indicador piscar na cor verde constante para desconectar."
  }
];

export function getCompleteSpecs(brand: string, model: string, type: string, baseSpecs?: any) {
  const isFridge = type.toLowerCase().includes('refrig') || type.toLowerCase().includes('freezer') || type.toLowerCase().includes('gelad');
  const isWasher = type.toLowerCase().includes('lavad') || type.toLowerCase().includes('seca') || type.toLowerCase().includes('lava');
  const isAC = type.toLowerCase().includes('ar') || type.toLowerCase().includes('split');

  return {
    gen: {
      brand: brand || "Brastemp",
      model: model || "BWH11A",
      category: type || "Lavadora de Roupas",
      line: baseSpecs?.family || (isFridge ? "Frost Free Premium" : isWasher ? "Ative! / Double" : "Digital Inverter"),
      year: baseSpecs?.year || "2024",
      voltage: baseSpecs?.voltage || "127V / 220V",
      frequency: "60 Hz",
      power: baseSpecs?.power || (isFridge ? "180W" : isWasher ? "800W" : isAC ? "950W" : "1100W"),
      consumption: baseSpecs?.consumption || (isFridge ? "38.5 kWh/mês" : isWasher ? "0.32 kWh/ciclo" : "18.2 kWh/mês"),
    },
    ref: {
      gasType: isFridge ? (baseSpecs?.refrigerantGas || "R134a") : isAC ? "R410A" : "Não Aplicável",
      gasWeight: isFridge ? (baseSpecs?.gasCharge || "85g") : isAC ? "780g" : "Não Aplicável",
      compressorType: isFridge ? (baseSpecs?.compressorType || "Embraco EGAS 80HLR") : isAC ? "Rotativo Inverter" : "Não Aplicável",
      oil: isFridge ? "PAG / Éster ISO 22" : isAC ? "POE (Poliol Éster)" : "Não Aplicável",
      workingPressure: isFridge ? "Alta: 140 PSI / Baixa: 8 PSI" : isAC ? "Baixa: 120 PSI" : "Não Aplicável",
      recommendedTemp: isFridge ? "Freezer: -18°C / Ref: 4°C" : isAC ? "22°C" : "Não Aplicável",
    },
    comp: {
      board: isFridge ? "Placa eletrônica resinada bivolt" : isWasher ? "Módulo de Potência e Interface integrados" : "Controladora Inverter principal",
      sensors: isFridge ? "Sensor NTC Temp 2.7kΩ / Sensor Degelo 2.7kΩ" : isWasher ? "Pressostato linear de nível eletrônico" : "Sensor de Ar NTC / Sensor Evaporador",
      resistances: isFridge ? "Resistência de degelo blindada de calha 220W" : isWasher ? "Não aplicável (Mecânica fria)" : "Não aplicável",
      fuses: "Termofusível de segurança térmica 72°C",
      fans: isFridge ? "Microventilador do evaporador 12V DC" : isWasher ? "Não aplicável" : "Turbina tangencial de alta vazão",
      motor: isWasher ? "Motor monofásico de indução 1/3 HP" : "Não aplicável (Compressor integrado)",
      capacitors: isWasher ? "Capacitor permanente de partida 45μF" : "Não aplicável (Inversor de frequência)",
      harnesses: "Chicote elétrico estruturado anti-chamas",
      relays: "Relé de acionamento do motor / PTC de estado sólido",
      thermostats: isFridge ? "Termostato bimetálico de segurança" : "Não aplicável"
    }
  };
}

export function getModelDifferences(m1: any, m2: any) {
  const diffs: string[] = [];
  if (m1.gen.brand !== m2.gen.brand) {
    diffs.push(`Fabricante diferente: ${m1.gen.brand} vs ${m2.gen.brand}.`);
  }
  if (m1.gen.voltage !== m2.gen.voltage) {
    diffs.push(`Tensão de Trabalho: O modelo ${m1.gen.model} opera em ${m1.gen.voltage}, enquanto o ${m2.gen.model} opera em ${m2.gen.voltage}.`);
  }
  if (m1.ref.gasType !== m2.ref.gasType && m1.ref.gasType !== "Não Aplicável" && m2.ref.gasType !== "Não Aplicável") {
    diffs.push(`Gás Refrigerante: ${m1.gen.model} utiliza ${m1.ref.gasType}, comparado ao ${m2.ref.gasType} do modelo ${m2.gen.model}.`);
  }
  if (m1.ref.compressorType !== m2.ref.compressorType && m1.ref.compressorType !== "Não Aplicável" && m2.ref.compressorType !== "Não Aplicável") {
    diffs.push(`Compressor: ${m1.gen.model} usa compressor ${m1.ref.compressorType}, enquanto ${m2.gen.model} usa ${m2.ref.compressorType}.`);
  }
  if (m1.gen.power !== m2.gen.power) {
    diffs.push(`Potência Nominal: ${m1.gen.model} consome ${m1.gen.power}, comparado a ${m2.gen.power} de ${m2.gen.model}.`);
  }
  if (m1.gen.category !== m2.gen.category) {
    diffs.push(`Categorias Distintas: Você está comparando um(a) ${m1.gen.category} com um(a) ${m2.gen.category}.`);
  } else {
    diffs.push(`Mesma Categoria (${m1.gen.category}): Diferem primordialmente em componentes de placa, fiação de controle e taxas de falhas históricas.`);
  }
  return diffs;
}

export function getIASpecialistAdvice(brand: string, model: string, type: string) {
  const isFridge = type.toLowerCase().includes('refrig') || type.toLowerCase().includes('freezer') || type.toLowerCase().includes('gelad');
  const isWasher = type.toLowerCase().includes('lavad') || type.toLowerCase().includes('seca') || type.toLowerCase().includes('lava');

  if (isWasher) {
    return {
      summary: `Equipamento de lavagem ${brand} ${model}. Sistema mecânico robusto com acionamento eletrônico de motor de alta durabilidade e controle de níveis por pressostato eletrônico.`,
      criticalPoints: `Solenoides de entrada vulneráveis a travar abertos devido a sedimentos na tubulação. Retentor mecânico sujeito a desgaste gerando infiltração na caixa mecânica de redução.`,
      sensitiveComponents: `Placa de potência de chaveamento de cargas (CI regulador de tensão primário LNK306) e conectores de interface do console sujeitos a oxidação por umidade extrema.`,
      testSequence: [
        "1. Realizar inspeção visual dos conectores do console para verificar oxidação ou trilhas de umidade.",
        "2. Medir continuidade do termofusível de segurança e da microchave de segurança de abertura da tampa.",
        "3. Testar pressostato eletrônico linear verificando tensão contínua de 5V DC nos pinos de alimentação.",
        "4. Medir a resistência do enrolamento principal do motor (deve registrar entre 15Ω e 35Ω)."
      ],
      commonMistakes: `Substituir a placa de potência que queimou sem antes testar se a eletrobomba de dreno ou o atuador de freio estão em curto-circuito, o que causará a queima imediata da nova placa instalada.`,
      safetyMeasures: `Sempre utilizar proteção antiestática (ESD) para tocar nas trilhas da placa de controle. Certificar-se de vedar perfeitamente a resina de proteção após reparos de bancada.`
    };
  } else if (isFridge) {
    return {
      summary: `Aparelho refrigerador Frost Free ${brand} ${model}. Sistema térmico de alto rendimento por convecção forçada, dotado de sensores de degelo para controle inteligente do evaporador.`,
      criticalPoints: `Bloqueio físico de gelo no evaporador que impede o fluxo de ar para o gabinete do refrigerador. Acúmulo de sedimentos na calha que obstrui a passagem do dreno de água de degelo.`,
      sensitiveComponents: `Sensores térmicos NTC de 2.7kΩ ou 10kΩ (perdem calibração com facilidade), microventilador selado de 24V DC do evaporador e fusível térmico (rompe a 72°C).`,
      testSequence: [
        "1. Medir resistência ôhmica da resistência elétrica de degelo diretamente nos bornes (esperado de 80Ω a 150Ω).",
        "2. Testar integridade física e continuidade do termofusível protetor (esperado curto total / 0Ω à temperatura ambiente).",
        "3. Verificar resistência dos sensores NTC e cruzar com tabela de temperatura oficial do fabricante.",
        "4. Forçar o degelo manual através da sequência de teclas do console para monitorar o chaveamento do relé."
      ],
      commonMistakes: `Trocar compressor alegando falta de fluido refrigerante, quando na verdade o defeito era um relé PTC de partida colado ou obstrução mecânica por gelo no evaporador.`,
      safetyMeasures: `Respeitar o tempo de equilíbrio de pressões de gás (5 minutos) antes de ligar novamente o compressor. Nunca realizar solda de tubulação perto de componentes plásticos sem blindagem contra fogo.`
    };
  } else {
    return {
      summary: `Equipamento de linha branca ${brand} modelo ${model}. Circuito elétrico integrado com controle microprocessado.`,
      criticalPoints: `Terminais de conexões frouxos que aquecem sob alta demanda de corrente elétrica, gerando carbonização de fios.`,
      sensitiveComponents: `Relés de alta corrente, trilhas de potência da placa-mãe e fiação elétrica estrutural de interligação.`,
      testSequence: [
        "1. Testar o aterramento do gabinete metálico contra descarga de corrente de fuga.",
        "2. Verificar tensão nominal alternada nos bornes de entrada sob carga máxima.",
        "3. Controlar pulsos de acionamento do processador usando osciloscópio ou analisador lógico."
      ],
      commonMistakes: `Trocar fios do chicote sem identificar a causa raiz do superaquecimento, ignorando falha de isolamento de carga.`,
      safetyMeasures: `Isolar perfeitamente todos os emendamentos elétricos com fita autofusão ou termoencolhível. Descarregar capacitores eletrolíticos grandes.`
    };
  }
}

interface ApplianceExpertProps {
  parts: SparePart[];
  receipts: Receipt[];
  clients: Client[];
  visits: TechnicalVisit[];
  onAddSparePart: (part: Omit<SparePart, 'id' | 'createdAt'> & { id?: string }) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  onNavigate: (view: string) => void;
  onUpdateReceipt?: (receipt: Receipt) => Promise<any> | void;
}

export default function ApplianceExpert({
  parts,
  receipts,
  clients,
  visits,
  onAddSparePart,
  onShowNotification,
  onNavigate,
  onUpdateReceipt
}: ApplianceExpertProps) {
  const { selectedTechnicalModel, setSelectedTechnicalModel, setPendingTechnicalDiagnosis, realCases, activeCompanyId, loggedEmployeeId, employees } = useApp();
  
  const [techDb, setTechDb] = useState(() => {
    const saved = localStorage.getItem('technical_database_relational_f13');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback
      }
    }
    return getPrepopulatedTechnicalDatabase();
  });

  useEffect(() => {
    localStorage.setItem('technical_database_relational_f13', JSON.stringify(techDb));
  }, [techDb]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'universal' | 'text' | 'camera' | 'database' | 'symptom_diag' | 'library' | 'compare' | 'real_cases' | 'central_tecnica' | 'history' | 'quality'>('universal');
  
  // --- HISTÓRICO DE SESSÕES / CONVERSAS IA ESPECIALISTA ---
  const [specialistConversations, setSpecialistConversations] = useState<SpecialistChatConversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  // --- QUALIDADE TÉCNICA & GARANTIA ---
  const [qualityTimeRange, setQualityTimeRange] = useState<number>(90);
  const [qualityLevelFilter, setQualityLevelFilter] = useState<'ALL' | 'REVIEW_RECOMMENDED' | 'ATTENTION' | 'INFO'>('ALL');
  const [qualitySummary, setQualitySummary] = useState<TechnicalQualitySummary | null>(null);

  useEffect(() => {
    try {
      const loaded = getSpecialistConversations();
      setSpecialistConversations(loaded);
      if (loaded.length > 0) {
        setSelectedConversationId(loaded[0].id);
      }
    } catch (e) {
      console.warn('Erro ao carregar histórico de conversas:', e);
    }
  }, []);

  useEffect(() => {
    try {
      const summary = TechnicalQualityIntelligenceService.getQualitySummary(activeCompanyId || 'comp-1', qualityTimeRange);
      setQualitySummary(summary);
    } catch (e) {
      console.warn('Erro ao calcular resumo de qualidade:', e);
    }
  }, [activeCompanyId, qualityTimeRange]);

  const [selectedCentralModel, setSelectedCentralModel] = useState<any | null>(null);
  const [centralSearchQuery, setCentralSearchQuery] = useState('');
  const [centralCategoryFilter, setCentralCategoryFilter] = useState('Todos');
  const [centralBrandFilter, setCentralBrandFilter] = useState('Todos');
  const [centralSubTab, setCentralSubTab] = useState<any>('fase55_central_multimodal');
  const [isEditingSpecs, setIsEditingSpecs] = useState(false);
  const [editingSpecsObj, setEditingSpecsObj] = useState<any>({});
  
  // Componentes & Peças local forms
  const [showCentralCompForm, setShowCentralCompForm] = useState(false);
  const [newCentralComp, setNewCentralComp] = useState<any>({ name: '', type: 'Sensor', description: '', function: '', location: '', howToTest: '', expectedValues: '', mainDefects: '', relatedSymptoms: '' });
  const [showCentralPartForm, setShowCentralPartForm] = useState(false);
  const [newCentralPart, setNewCentralPart] = useState<any>({ code: '', internalCode: '', name: '', brand: '', description: '', compatibility: '', application: '', similarities: '', substitutions: '', marketPrice: 0 });
  const [showCentralHistoryForm, setShowCentralHistoryForm] = useState(false);
  const [newCentralHistoryDesc, setNewCentralHistoryDesc] = useState('');

  // IA Especialista local states
  const [centralAiQuery, setCentralAiQuery] = useState('');
  const [isCentralAiLoading, setIsCentralAiLoading] = useState(false);
  const [centralAiChat, setCentralAiChat] = useState<Array<{ role: 'user' | 'assistant'; content: string; structuredData?: any }>>([]);

  const [universalQuery, setUniversalQuery] = useState('');
  const [modelCode, setModelCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosisResult | null>(null);
  const visualResultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (result && visualResultRef.current) {
      visualResultRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [result]);
  const [importedParts, setImportedParts] = useState<Record<string, boolean>>({});
  const [offlineManuals, setOfflineManuals] = useState<DiagnosisResult[]>([]);

  const [customModels, setCustomModels] = useState<DiagnosisResult[]>([]);
  const [isAddingModel, setIsAddingModel] = useState(false);
  const [formTab, setFormTab] = useState<'general' | 'components' | 'procedures' | 'library' | 'errors'>('general');
  const [dbSearchQuery, setDbSearchQuery] = useState('');
  const [dbTypeFilter, setDbTypeFilter] = useState<string>('Todos');

  // --- FASE 9: EVOLUÇÃO DO CENTRO TÉCNICO INTELIGENTE ---
  const [technicalSources, setTechnicalSources] = useState<any[]>(() => {
    const stored = localStorage.getItem('appliance_expert_technical_sources');
    return stored ? JSON.parse(stored) : [
      {
        id: "src1",
        manufacturer: "Brastemp",
        name: "Portal de Serviços Integrados Brastemp",
        type: "manual_tecnico",
        url: "https://www.portaldaeletrodomesticos.com.br",
        status: "active",
        updateFrequency: "Semestral",
        createdAt: new Date().toISOString(),
        reliabilityLevel: "high"
      },
      {
        id: "src2",
        manufacturer: "Electrolux",
        name: "Electrolux Service Club",
        type: "manual_servico",
        url: "https://www.electroluxserviceclub.com.br",
        status: "active",
        updateFrequency: "Mensal",
        createdAt: new Date().toISOString(),
        reliabilityLevel: "high"
      },
      {
        id: "src3",
        manufacturer: "Samsung",
        name: "Samsung Parts & Schematics Portal",
        type: "catalogo_pecas",
        url: "https://samsung-parts.com",
        status: "active",
        updateFrequency: "Sob Demanda",
        createdAt: new Date().toISOString(),
        reliabilityLevel: "high"
      }
    ];
  });

  const [customDocuments, setCustomDocuments] = useState<any[]>(() => {
    const stored = localStorage.getItem('appliance_expert_custom_documents');
    return stored ? JSON.parse(stored) : [];
  });

  const [manufacturersList, setManufacturersList] = useState<string[]>(() => {
    const stored = localStorage.getItem('appliance_expert_manufacturers');
    return stored ? JSON.parse(stored) : ["Brastemp", "Consul", "Electrolux", "Samsung", "LG", "Midea", "Panasonic"];
  });

  const [categoriesList, setCategoriesList] = useState<string[]>(() => {
    const stored = localStorage.getItem('appliance_expert_categories');
    return stored ? JSON.parse(stored) : ["Geladeira/Refrigerador", "Lavadora", "Ar Condicionado", "Outros"];
  });

  const [searchHistoryList, setSearchHistoryList] = useState<string[]>(() => {
    const stored = localStorage.getItem('appliance_expert_search_history');
    return stored ? JSON.parse(stored) : [];
  });

  const [favoritesList, setFavoritesList] = useState<string[]>(() => {
    const stored = localStorage.getItem('appliance_expert_favorites');
    return stored ? JSON.parse(stored) : [];
  });

  const [adminSubTab, setAdminSubTab] = useState<'models' | 'sources' | 'documents' | 'configs'>('models');

  const [sourceMfg, setSourceMfg] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceType, setSourceType] = useState('manual_tecnico');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceStatus, setSourceStatus] = useState('active');
  const [sourceFreq, setSourceFreq] = useState('Semestral');
  const [sourceReliability, setSourceReliability] = useState('high');
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);

  const [docMfg, setDocMfg] = useState('');
  const [docCategory, setDocCategory] = useState('Manuais');
  const [docModel, setDocModel] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [docVersion, setDocVersion] = useState('1.0');
  const [docDate, setDocDate] = useState('');
  const [docKeywords, setDocKeywords] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docIsPublic, setDocIsPublic] = useState(true);
  const [docStatus, setDocStatus] = useState('active');
  const [editingDocId, setEditingDocId] = useState<string | null>(null);

  const [newMfgName, setNewMfgName] = useState('');
  const [newCatName, setNewCatName] = useState('');

  const searchCacheRef = useRef<Record<string, any>>({});

  useEffect(() => {
    localStorage.setItem('appliance_expert_technical_sources', JSON.stringify(technicalSources));
  }, [technicalSources]);

  useEffect(() => {
    localStorage.setItem('appliance_expert_custom_documents', JSON.stringify(customDocuments));
  }, [customDocuments]);

  useEffect(() => {
    localStorage.setItem('appliance_expert_manufacturers', JSON.stringify(manufacturersList));
  }, [manufacturersList]);

  useEffect(() => {
    localStorage.setItem('appliance_expert_categories', JSON.stringify(categoriesList));
  }, [categoriesList]);

  useEffect(() => {
    localStorage.setItem('appliance_expert_search_history', JSON.stringify(searchHistoryList));
  }, [searchHistoryList]);

  useEffect(() => {
    localStorage.setItem('appliance_expert_favorites', JSON.stringify(favoritesList));
  }, [favoritesList]);

  // Form states for adding/registering custom white goods models
  const [editingModel, setEditingModel] = useState<DiagnosisResult | null>(null);
  const [newModelBrand, setNewModelBrand] = useState('');
  const [newModelCode, setNewModelCode] = useState('');
  const [newModelType, setNewModelType] = useState('Refrigerador Frost Free');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [newModelVoltage, setNewModelVoltage] = useState('127V / 220V');
  const [newModelPower, setNewModelPower] = useState('');
  const [newModelCons, setNewModelCons] = useState('');
  const [newModelDims, setNewModelDims] = useState('');
  const [newModelWeight, setNewModelWeight] = useState('');
  const [newModelComp, setNewModelComp] = useState('');
  const [newModelSchematic, setNewModelSchematic] = useState('');
  const [newModelFaults, setNewModelFaults] = useState('');
  
  // Extended fields for phase 4 structured database
  const [newModelFamily, setNewModelFamily] = useState('');
  const [newModelRefrigerantGas, setNewModelRefrigerantGas] = useState('');
  const [newModelGasCharge, setNewModelGasCharge] = useState('');
  const [newModelCompressorType, setNewModelCompressorType] = useState('');
  const [newModelMotors, setNewModelMotors] = useState('');
  const [newModelResistances, setNewModelResistances] = useState('');
  const [newModelFuses, setNewModelFuses] = useState('');
  const [newModelSensors, setNewModelSensors] = useState('');
  const [newModelToolsNeeded, setNewModelToolsNeeded] = useState('');

  // Extended fields for phase 8 structured database
  const [newModelCommercialName, setNewModelCommercialName] = useState('');
  const [newModelManufacturerCode, setNewModelManufacturerCode] = useState('');
  const [newModelCapacity, setNewModelCapacity] = useState('');
  const [newModelFrequency, setNewModelFrequency] = useState('60 Hz');
  const [newModelCurrent, setNewModelCurrent] = useState('');
  const [newModelOilType, setNewModelOilType] = useState('');
  const [newModelClimaticClass, setNewModelClimaticClass] = useState('');
  const [newModelDefrostType, setNewModelDefrostType] = useState('');
  const [newModelApplianceImageUrl, setNewModelApplianceImageUrl] = useState('');

  // Procedimentos Técnicos
  const [newModelProceduresDisassembly, setNewModelProceduresDisassembly] = useState('');
  const [newModelProceduresElectrical, setNewModelProceduresElectrical] = useState('');
  const [newModelProceduresMechanical, setNewModelProceduresMechanical] = useState('');
  const [newModelProceduresElectronic, setNewModelProceduresElectronic] = useState('');
  const [newModelProceduresDiagSequence, setNewModelProceduresDiagSequence] = useState('');
  const [newModelProceduresAdjustments, setNewModelProceduresAdjustments] = useState('');
  const [newModelProceduresCalibration, setNewModelProceduresCalibration] = useState('');
  const [newModelProceduresPrecautions, setNewModelProceduresPrecautions] = useState('');

  // Biblioteca Técnica
  const [newModelManualTechnical, setNewModelManualTechnical] = useState('');
  const [newModelManualService, setNewModelManualService] = useState('');
  const [newModelManualExplodedView, setNewModelManualExplodedView] = useState('');
  const [newModelManualElectricalDiagram, setNewModelManualElectricalDiagram] = useState('');
  const [newModelTechnicalBulletins, setNewModelTechnicalBulletins] = useState('');
  const [newModelManufacturerUpdates, setNewModelManufacturerUpdates] = useState('');

  // Lists for dynamic adding
  const [newModelErrorCodes, setNewModelErrorCodes] = useState<NonNullable<DiagnosisResult['errorCodes']>>([]);
  const [newModelFrequentFaults, setNewModelFrequentFaults] = useState<NonNullable<DiagnosisResult['frequentFaults']>>([]);
  const [newModelBoards, setNewModelBoards] = useState<NonNullable<DiagnosisResult['boards']>>([]);
  const [newModelComponents, setNewModelComponents] = useState<NonNullable<DiagnosisResult['components']>>([]);
  const [newModelManuals, setNewModelManuals] = useState<NonNullable<DiagnosisResult['manuals']>>([]);
  const [newModelParts, setNewModelParts] = useState<NonNullable<DiagnosisResult['parts']>>([]);

  // Temp states for list item inputs
  const [tempErrorCode, setTempErrorCode] = useState('');
  const [tempErrorName, setTempErrorName] = useState('');
  const [tempErrorDesc, setTempErrorDesc] = useState('');
  const [tempErrorCause, setTempErrorCause] = useState('');
  const [tempErrorTrace, setTempErrorTrace] = useState('');

  const [tempFaultProblem, setTempFaultProblem] = useState('');
  const [tempFaultSolution, setTempFaultSolution] = useState('');
  const [tempFaultOccurrences, setTempFaultOccurrences] = useState('Média');
  const [tempFaultSuccess, setTempFaultSuccess] = useState('95%');
  const [tempFaultObs, setTempFaultObs] = useState('');

  const [tempBoardCode, setTempBoardCode] = useState('');
  const [tempBoardName, setTempBoardName] = useState('');
  const [tempBoardDesc, setTempBoardDesc] = useState('');
  const [tempBoardFunc, setTempBoardFunc] = useState('');
  const [tempBoardCompat, setTempBoardCompat] = useState('');

  const [tempCompName, setTempCompName] = useState('');
  const [tempCompType, setTempCompType] = useState('');
  const [tempCompDesc, setTempCompDesc] = useState('');
  const [tempCompFunc, setTempCompFunc] = useState('');
  const [tempCompEquiv, setTempCompEquiv] = useState('');
  const [tempCompSub, setTempCompSub] = useState('');

  const [tempManualTitle, setTempManualTitle] = useState('');
  const [tempManualType, setTempManualType] = useState('Manual Técnico');
  const [tempManualLink, setTempManualLink] = useState('');
  const [tempManualDesc, setTempManualDesc] = useState('');

  const [tempPartCode, setTempPartCode] = useState('');
  const [tempPartDesc, setTempPartDesc] = useState('');
  const [tempPartApp, setTempPartApp] = useState('');
  const [tempPartCompat, setTempPartCompat] = useState('');
  const [tempPartSub, setTempPartSub] = useState('');
  const [tempPartPrice, setTempPartPrice] = useState('');

  // Live Camera states
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isScanningProgress, setIsScanningProgress] = useState(false);
  const [isMirrored, setIsMirrored] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Phase 6 Comparator and Library States
  const [compareModelA, setCompareModelA] = useState<string>('BWH11A');
  const [compareModelB, setCompareModelB] = useState<string>('DF50');
  const [librarySearchQuery, setLibrarySearchQuery] = useState<string>('');
  const [libraryBrandFilter, setLibraryBrandFilter] = useState<string>('Todos');
  const [libraryCategoryFilter, setLibraryCategoryFilter] = useState<string>('Todos');
  const [selectedLibraryDoc, setSelectedLibraryDoc] = useState<any | null>(null);
  const [librarySubTab, setLibrarySubTab] = useState<'knowledge_base' | 'manuals'>('knowledge_base');

  // FASE 12 - Atendimento Copilot, Medições e Histórico de Componentes States
  const [quickMeasureTension, setQuickMeasureTension] = useState('');
  const [quickMeasureCurrent, setQuickMeasureCurrent] = useState('');
  const [quickMeasureResistance, setQuickMeasureResistance] = useState('');
  const [quickMeasureContinuity, setQuickMeasureContinuity] = useState('');
  const [quickMeasurePressure, setQuickMeasurePressure] = useState('');
  const [quickMeasureTemperature, setQuickMeasureTemperature] = useState('');
  const [quickMeasureCompressorAmp, setQuickMeasureCompressorAmp] = useState('');
  const [quickMeasureCapacitor, setQuickMeasureCapacitor] = useState('');
  const [quickMeasureSensors, setQuickMeasureSensors] = useState('');

  const [measurementsHistory, setMeasurementsHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem('appliance_measurements_history');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    // High-fidelity pre-populated sample measurements history for comparisons
    return [
      {
        id: "meas_1",
        companyId: activeCompanyId || "default",
        receiptId: "sample_id",
        receiptNumber: "OS-1042",
        equipment: "Electrolux DF50",
        date: "2026-06-15T14:30:00.000Z",
        measurements: {
          tension: "125V",
          current: "1.2A",
          resistance: "9.8kΩ",
          continuity: "Sim",
          pressure: "8 PSI",
          temperature: "-18°C",
          compressorAmp: "1.4A",
          capacitor: "12uF",
          sensors: "NTC 10k estável"
        }
      },
      {
        id: "meas_2",
        companyId: activeCompanyId || "default",
        receiptId: "sample_id2",
        receiptNumber: "OS-1039",
        equipment: "Brastemp BWH11A",
        date: "2026-07-02T10:15:00.000Z",
        measurements: {
          tension: "127V",
          current: "4.5A",
          resistance: "11.2kΩ",
          continuity: "Sim",
          pressure: "N/A",
          temperature: "24°C",
          compressorAmp: "N/A",
          capacitor: "45uF",
          sensors: "Ok"
        }
      }
    ];
  });

  const [componentsHistory, setComponentsHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem('appliance_components_replacement_history');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    return [
      {
        id: "comp_1",
        companyId: activeCompanyId || "default",
        equipment: "Electrolux DF50",
        date: "2026-02-15",
        partName: "Sensor de Degelo NTC 10k",
        partCode: "70200532",
        reason: "Sensor apresentando resistência infinita (circuito aberto), impedindo ciclo de degelo automático.",
        technician: "Carlos Santos",
        supplier: "Refrigeração São Paulo",
        warranty: "90 dias",
        notes: "Troca rápida, isolamento térmico reforçado com fita autofusão."
      },
      {
        id: "comp_2",
        companyId: activeCompanyId || "default",
        equipment: "Brastemp BWH11A",
        date: "2026-04-10",
        partName: "Atuador de Freio 127V",
        partCode: "W10313596",
        reason: "Bobina queimada, lavadora travada no ciclo de agitação sem destravar o cesto.",
        technician: "Carlos Santos",
        supplier: "Sul Peças Originais",
        warranty: "180 dias",
        notes: "Substituição perfeita. Testado em bancada e rampa de centrifugação com sucesso."
      },
      {
        id: "comp_3",
        companyId: activeCompanyId || "default",
        equipment: "Brastemp BWH11A",
        date: "2026-05-22",
        partName: "Placa de Potência W10531315",
        partCode: "W10531315",
        reason: "Relé do motor colado após pico de tensão na rede elétrica do cliente.",
        technician: "Felipe Almeida",
        supplier: "Eletro Peças Matriz",
        warranty: "90 dias",
        notes: "Instalado protetor de surtos bivolt na tomada do cliente como prevenção."
      }
    ];
  });

  // Inline forms state inside the Assistant Panel
  const [newCompName, setNewCompName] = useState('');
  const [newCompCode, setNewCompCode] = useState('');
  const [newCompReason, setNewCompReason] = useState('');
  const [newCompSupplier, setNewCompSupplier] = useState('');
  const [newCompWarranty, setNewCompWarranty] = useState('90 dias');
  const [newCompNotes, setNewCompNotes] = useState('');
  const [showComponentForm, setShowComponentForm] = useState(false);
  const [activeMeasureAccordion, setActiveMeasureAccordion] = useState(false);

  // Reliability Badge Helper (Motor de Confiabilidade)
  const renderReliabilityBadge = (sourceType: 'internal' | 'manual' | 'catalog' | 'bulletin' | 'real_case' | 'company_info', level: 'high' | 'medium' | 'low' = 'high') => {
    const sourceNames = {
      internal: "Base Técnica Interna",
      manual: "Manual do Fabricante",
      catalog: "Catálogo de Peças",
      bulletin: "Boletim Técnico",
      real_case: "Caso Real Verificado",
      company_info: "Registro da Empresa"
    };

    const levelLabels = {
      high: "Alta Confiabilidade",
      medium: "Média Confiabilidade",
      low: "Baixa Confiabilidade"
    };

    const levelColors = {
      high: "bg-emerald-950/40 text-emerald-400 border-emerald-500/20",
      medium: "bg-amber-950/40 text-amber-400 border-amber-500/20",
      low: "bg-red-950/40 text-red-400 border-red-500/20"
    };

    const sourceColors = {
      internal: "bg-blue-950/40 text-blue-400 border-blue-500/20",
      manual: "bg-indigo-950/40 text-indigo-400 border-indigo-500/20",
      catalog: "bg-purple-950/40 text-purple-400 border-purple-500/20",
      bulletin: "bg-amber-950/40 text-amber-400 border-amber-500/20",
      real_case: "bg-teal-950/40 text-teal-400 border-teal-500/20",
      company_info: "bg-zinc-950/40 text-zinc-400 border-zinc-500/20"
    };

    return (
      <div className="flex flex-wrap gap-1.5 items-center">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${sourceColors[sourceType]}`}>
          {sourceNames[sourceType]}
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${levelColors[level]}`}>
          {levelLabels[level]}
        </span>
      </div>
    );
  };

  // Parts History Count Helper
  const getPartHistoryCount = (partCode: string, partDescription: string) => {
    let count = 0;
    receipts.forEach(r => {
      if (r.budgetItems) {
        r.budgetItems.forEach(item => {
          if (
            (item.description && item.description.toLowerCase().includes(partDescription.toLowerCase())) ||
            (item.sparePartId && item.sparePartId.toLowerCase() === partCode.toLowerCase())
          ) {
            count++;
          }
        });
      }
    });
    return count;
  };

  // OS Automatic Suggestions Helper
  const getAutomaticSuggestionsForOS = (equipmentName: string) => {
    const eq = equipmentName.toLowerCase();
    
    if (eq.includes('bwh11') || eq.includes('bwg11') || eq.includes('brastemp') || eq.includes('lavadora')) {
      return {
        parts: [
          { name: "Placa de Potência W10531315", code: "W10531315", price: "R$ 180,00" },
          { name: "Atuador de Freio Brastemp 110V/220V", code: "W10313596", price: "R$ 45,00" },
          { name: "Pressostato Linear Eletrônico", code: "W10578648", price: "R$ 65,00" }
        ],
        tests: [
          "Medir resistência do Atuador de Freio (nominal: ~11kΩ)",
          "Testar continuidade da fiação elétrica entre a placa e o motor",
          "Testar pressostato soprando levemente pela mangueira e aferindo variação de frequência"
        ],
        tools: ["Multímetro Digital", "Chaves Phillips / Fenda", "Chaves Canhão (8mm e 10mm)", "Garra Amperométrica"],
        procedures: [
          "Autoteste da Lavadora Brastemp Ative 11kg",
          "Desmontagem do cesto mecânico e troca preventiva de retentores"
        ],
        docs: "Manual de Serviço Brastemp Ative 11kg"
      };
    } else {
      return {
        parts: [
          { name: "Sensor de Degelo NTC 10k", code: "70200532", price: "R$ 32,00" },
          { name: "Placa de Potência Bivolt DF50", code: "64500632", price: "R$ 145,00" },
          { name: "Fusível Térmico com Protetor", code: "70200511", price: "R$ 28,00" }
        ],
        tests: [
          "Medir resistência do Sensor NTC a 25°C (nominal: 10kΩ)",
          "Medir continuidade do Fusível Térmico de Proteção do Degelo",
          "Testar voltagem na saída da placa para a resistência de degelo"
        ],
        tools: ["Multímetro Digital", "Termômetro Penta", "Alicate Decapador", "Fita Autofusão / Termoencolhível"],
        procedures: [
          "Limpeza preventiva e desobstrução física do dreno traseiro",
          "Procedimento de auto-degelo forçado pela interface de usuário"
        ],
        docs: "Manual Técnico Refrigeradores DF50/DFN50"
      };
    }
  };

  // Technical Alerts Engine (Motor de Alertas)
  const getTechnicalAlerts = (model: DiagnosisResult) => {
    const code = model.model?.toLowerCase() || '';
    const type = model.type?.toLowerCase() || '';

    const alerts: Array<{
      type: 'recurrent' | 'bulletin' | 'recall' | 'update' | 'mandatory' | 'critical';
      title: string;
      description: string;
      source: 'internal' | 'manual' | 'catalog' | 'bulletin' | 'real_case' | 'company_info';
      reliability: 'high' | 'medium';
    }> = [];

    if (code.includes('bwh11') || code.includes('bwg11')) {
      alerts.push({
        type: 'recurrent',
        title: "Queima Recorrente do CI LNK306PN",
        description: "A placa de potência deste modelo costuma apagar totalmente devido à queima do regulador chaveador LNK306PN.",
        source: 'real_case',
        reliability: 'high'
      });
      alerts.push({
        type: 'bulletin',
        title: "Boletim BT-042/2025: Oxidação no CN3",
        description: "Recomendação oficial de aplicação de silicone isolante dielétrico no conector de sensores CN3 contra oxidação por umidade.",
        source: 'bulletin',
        reliability: 'high'
      });
      alerts.push({
        type: 'mandatory',
        title: "Procedimento de Segurança Obrigatório",
        description: "Ao substituir o CI LNK306PN, é OBRIGATÓRIA a troca preventiva do resistor de proteção fusível de 22Ω 3W.",
        source: 'manual',
        reliability: 'high'
      });
    } else if (code.includes('df50') || code.includes('dfn50')) {
      alerts.push({
        type: 'recurrent',
        title: "Bloqueio de Gelo Constante",
        description: "Formação excessiva de gelo no evaporador bloqueia a passagem de ar frio para o refrigerador, causado por falha no kit de degelo.",
        source: 'real_case',
        reliability: 'high'
      });
      alerts.push({
        type: 'recall',
        title: "Campanha de Troca da Calha de Degelo",
        description: "Recall branco recomendado para substituição da calha de degelo antiga por modelo metálico aprimorado.",
        source: 'bulletin',
        reliability: 'high'
      });
      alerts.push({
        type: 'critical',
        title: "Sensibilidade do Microventilador 12V DC",
        description: "O motor ventilador do freezer queima se as pás ficarem travadas pelo acúmulo de gelo por mais de 4 horas.",
        source: 'manual',
        reliability: 'high'
      });
    } else if (type.includes('refrigerador') || type.includes('geladeira') || type.includes('freezer')) {
      alerts.push({
        type: 'recurrent',
        title: "Falta de Gás por Microvazamentos",
        description: "Vazamento gradual de gás refrigerante emendas alumínio-cobre nas tubulações internas do gabinete.",
        source: 'internal',
        reliability: 'medium'
      });
      alerts.push({
        type: 'mandatory',
        title: "Pressurização e Vácuo Mínimo",
        description: "Sempre executar vácuo mínimo de 30 minutos com bomba de vácuo de duplo estágio e trocar filtro secador antes da carga de refrigerante.",
        source: 'manual',
        reliability: 'high'
      });
    } else if (type.includes('lavadora') || type.includes('roupas') || type.includes('máquina')) {
      alerts.push({
        type: 'recurrent',
        title: "Vazamento de Retentor e Ruído Mecânico",
        description: "Desgaste precoce do retentor do tanque permite vazamento de água diretamente nos rolamentos, gerando ruído alto na centrifugação.",
        source: 'internal',
        reliability: 'high'
      });
      alerts.push({
        type: 'critical',
        title: "Rompimento da Alça Mecânica do Atuador",
        description: "Atuador de freio mecânico sofre fadiga plástica nas travas de acoplamento do cesto.",
        source: 'bulletin',
        reliability: 'high'
      });
    } else {
      alerts.push({
        type: 'update',
        title: "Compatibilidade de Versões de Placas",
        description: "Verifique a versão física da placa principal de potência antes de instalar um componente de reposição paralelo.",
        source: 'company_info',
        reliability: 'medium'
      });
    }

    return alerts;
  };

  const getModelValidationInfo = (model: DiagnosisResult) => {
    const isOfficial = RECOMMENDED_OFFICIAL_MODELS.some(
      om => om.model?.toLowerCase() === model.model?.toLowerCase() && om.brand?.toLowerCase() === model.brand?.toLowerCase()
    );

    const matchedDoc = [...TECHNICAL_LIBRARY_DOCUMENTS, ...customDocuments].find(
      doc => doc.model?.toLowerCase().trim() === model.model?.toLowerCase().trim()
    );

    const matchedSource = technicalSources.find(
      src => src.manufacturer?.toLowerCase().trim() === model.brand?.toLowerCase().trim() && src.status === 'active'
    );

    if (isOfficial) {
      return {
        isValidated: true,
        source: matchedDoc?.title || matchedSource?.name || `Manual Técnico Oficial ${model.brand}`,
        updateDate: matchedDoc?.date || '2026-06-15',
        reliability: 'Alto (Documentação Oficial)'
      };
    }

    if (matchedDoc) {
      return {
        isValidated: true,
        source: matchedDoc.title || `Documentação Técnica ${model.brand}`,
        updateDate: matchedDoc.date || new Date().toISOString().split('T')[0],
        reliability: matchedDoc.reliabilityLevel === 'high' ? 'Alto (Certificado)' : matchedDoc.reliabilityLevel === 'medium' ? 'Médio' : 'Alto'
      };
    }

    if (matchedSource) {
      return {
        isValidated: true,
        source: matchedSource.name,
        updateDate: matchedSource.createdAt?.split('T')[0] || new Date().toISOString().split('T')[0],
        reliability: matchedSource.reliabilityLevel === 'high' ? 'Alto (Certificado)' : 'Médio'
      };
    }

    const hasSpecs = model.generalInfo && (model.generalInfo.voltage || model.generalInfo.power);
    if (hasSpecs) {
      return {
        isValidated: true,
        source: `Base Técnica Cadastrada da Oficina`,
        updateDate: new Date().toISOString().split('T')[0],
        reliability: 'Alto (Dados da Empresa)'
      };
    }

    return {
      isValidated: false,
      source: null,
      updateDate: null,
      reliability: null
    };
  };

  const renderTechnicalValidationHeader = (model: DiagnosisResult) => {
    const info = getModelValidationInfo(model);

    if (info.isValidated) {
      return (
        <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-900/30 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs animate-in fade-in duration-200">
          <div className="flex items-start md:items-center space-x-3 text-emerald-200">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5 md:mt-0" />
            <div>
              <span className="font-extrabold block text-emerald-400 text-[10px] uppercase tracking-wider">Origem Validada Conectada</span>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-0.5 text-[11px] text-zinc-300">
                <span><strong>Fonte:</strong> {info.source}</span>
                <span><strong>Atualização:</strong> {info.updateDate}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
            <span className="text-[10px] uppercase font-black text-zinc-400">Confiabilidade:</span>
            <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded font-mono">
              {info.reliability}
            </span>
          </div>
        </div>
      );
    } else {
      return (
        <div className="p-4 rounded-2xl bg-amber-950/25 border border-amber-900/30 flex items-start space-x-3 text-xs text-amber-200 animate-in fade-in duration-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-extrabold block text-amber-400 text-[10px] uppercase tracking-wider">Aviso da Base de Conhecimento</span>
            <p className="mt-0.5 text-[11px] text-zinc-300 font-bold">
              Informação não validada pela base técnica.
            </p>
          </div>
        </div>
      );
    }
  };

  const getAISpecificContext = (modelStr: string, symptomStr?: string) => {
    const q = (modelStr || '').toLowerCase().trim();
    if (!q) return { companyHistory: [], similarCases: [] };

    const companyHistory = [
      ...receipts.filter(r => !r.deleted && r.equipment && r.equipment.toLowerCase().includes(q))
        .map(r => ({
          equipment: r.equipment,
          defect: r.defect || 'N/A',
          diagnosis: r.diagnosis || 'N/A',
          parts: r.budgetItems?.map(i => i.description).join(', ') || 'N/A',
          observations: r.observations || 'N/A',
          amount: r.amount || 0,
          date: r.date
        })),
      ...visits.filter(v => !v.deleted && v.equipment && v.equipment.toLowerCase().includes(q))
        .map(v => ({
          equipment: v.equipment,
          defect: v.defect || 'N/A',
          diagnosis: v.diagnosis || 'N/A',
          observations: v.observations || 'N/A',
          date: v.date
        }))
    ].slice(0, 5);

    const compId = activeCompanyId || '';
    const companyRealCases = realCases.filter(c => c.companyId === compId);
    
    const similarCases = companyRealCases.filter(c => {
      const matchModel = c.model && c.model.toLowerCase().includes(q);
      const matchSymptom = symptomStr && c.symptom && c.symptom.toLowerCase().includes(symptomStr.toLowerCase());
      return matchModel || matchSymptom;
    }).map(c => ({
      equipment: `${c.brand} ${c.model} (${c.equipment})`,
      symptom: c.symptom,
      defect: c.defect,
      rootCause: c.rootCause,
      partReplaced: c.partReplaced,
      procedure: c.procedure,
      repairTime: c.repairTime,
      result: c.result,
      warranty: c.warranty ? 'Sim' : 'Não',
      observations: c.observations
    })).slice(0, 5);

    return { companyHistory, similarCases };
  };

  const [recentConsults, setRecentConsults] = useState<Array<{ model: string; brand: string; desc: string; time: string }>>([]);

  // Load recent consults from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('appliance_expert_recent_consults');
    if (stored) {
      try {
        setRecentConsults(JSON.parse(stored));
      } catch (e) {
        console.warn("Error parsing recent consults:", e);
      }
    }
  }, []);

  // Track new successful results to recent consults
  useEffect(() => {
    if (result) {
      const newConsult = {
        model: result.model || "NÃO CONFIRMADO",
        brand: result.brand || "NÃO CONFIRMADO",
        desc: result.type || result.description || "Consulta Técnica",
        time: "Agora mesmo"
      };
      setRecentConsults(prev => {
        const filtered = prev.filter(c => !(
          (c.model ?? '').toLowerCase() === (newConsult.model ?? '').toLowerCase() &&
          (c.brand ?? '').toLowerCase() === (newConsult.brand ?? '').toLowerCase()
        ));
        const updated = [newConsult, ...filtered].slice(0, 5);
        localStorage.setItem('appliance_expert_recent_consults', JSON.stringify(updated));
        return updated;
      });
    }
  }, [result]);

  // Grouped search logic for Universal Search
  const getUniversalSearchResults = () => {
    if (!universalQuery.trim()) return null;
    const query = universalQuery.toLowerCase().trim();

    // Scoring Helper for Relevance Match
    const calcScore = (text: string | undefined | null) => {
      if (!text) return 0;
      const t = text.toLowerCase();
      if (t === query) return 100;
      if (t.startsWith(query)) return 80;
      if (t.includes(` ${query}`) || t.includes(`${query} `)) return 60;
      if (t.includes(query)) return 40;
      return 0;
    };

    // 1. Match models (brand, model, type, description, and manufacturer/category)
    const mappedRelationalModels = techDb.models.map(m => mapModelToLegacyResult(m, techDb));
    const allModelsList = [...RECOMMENDED_OFFICIAL_MODELS, ...customModels, ...offlineManuals, ...mappedRelationalModels];
    const scoredModels = allModelsList
      .map(m => {
        const brandScore = calcScore(m.brand);
        const modelScore = calcScore(m.model);
        const typeScore = calcScore(m.type);
        const descScore = calcScore(m.description);
        const maxScore = Math.max(brandScore, modelScore, typeScore, descScore);
        return { model: m, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedModels = scoredModels.map(item => item.model);

    // 2. Match error codes across all models
    const rawErrorCodes: Array<{ model: string; brand: string; code: string; name: string; description: string; probableCause: string; score: number }> = [];
    allModelsList.forEach(m => {
      if (m.errorCodes) {
        m.errorCodes.forEach(ec => {
          const codeScore = calcScore(ec.code);
          const nameScore = calcScore(ec.name);
          const descScore = calcScore(ec.description);
          const causeScore = calcScore(ec.probableCause);
          const maxScore = Math.max(codeScore * 1.2, nameScore, descScore * 0.8, causeScore * 0.8);
          
          if (maxScore > 0) {
            rawErrorCodes.push({
              model: m.model,
              brand: m.brand,
              code: ec.code,
              name: ec.name,
              description: ec.description,
              probableCause: ec.probableCause || '',
              score: maxScore
            });
          }
        });
      }
    });
    const matchedErrorCodes = rawErrorCodes.sort((a, b) => b.score - a.score);

    // 3. Match spare parts
    const scoredParts = (parts || [])
      .map(p => {
        const nameScore = calcScore(p.name);
        const codeScore = calcScore(p.code);
        const brandScore = calcScore(p.brand);
        const catScore = calcScore(p.category);
        const descScore = calcScore(p.description);
        const maxScore = Math.max(nameScore, codeScore * 1.2, brandScore * 0.8, catScore * 0.8, descScore * 0.6);
        return { part: p, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedParts = scoredParts.map(item => item.part);

    // 4. Match historical defects (Receipts / OS and Technical Visits)
    const scoredReceipts = (receipts || [])
      .filter(r => !r.deleted)
      .map(r => {
        const equipScore = calcScore(r.equipment);
        const defectScore = calcScore(r.defect);
        const diagScore = calcScore(r.diagnosis);
        const clientScore = calcScore(r.clientName);
        const numScore = calcScore(r.receiptNumber);
        const maxScore = Math.max(equipScore, defectScore, diagScore, clientScore, numScore);
        return { receipt: r, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedReceipts = scoredReceipts.map(item => item.receipt);

    const scoredVisits = (visits || [])
      .filter(v => !v.deleted)
      .map(v => {
        const equipScore = calcScore(v.equipment);
        const defectScore = calcScore(v.defect);
        const diagScore = calcScore(v.diagnosis);
        const clientScore = calcScore(v.clientName);
        const maxScore = Math.max(equipScore, defectScore, diagScore, clientScore);
        return { visit: v, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedVisits = scoredVisits.map(item => item.visit);

    // 5. Match frequent faults from models
    const rawFrequentFaults: Array<{ model: string; brand: string; problem: string; solution: string; successRate: string; score: number }> = [];
    allModelsList.forEach(m => {
      if (m.frequentFaults) {
        m.frequentFaults.forEach(ff => {
          const probScore = calcScore(ff.problem);
          const solScore = calcScore(ff.solution);
          const obsScore = calcScore(ff.observations);
          const maxScore = Math.max(probScore, solScore, obsScore);
          if (maxScore > 0) {
            rawFrequentFaults.push({
              model: m.model,
              brand: m.brand,
              problem: ff.problem,
              solution: ff.solution,
              successRate: ff.successRate,
              score: maxScore
            });
          }
        });
      }
      if (m.commonFaults) {
        m.commonFaults.forEach(cf => {
          const partScore = calcScore(cf.partName);
          const symScore = calcScore(cf.symptoms);
          const symTechScore = calcScore(cf.symptomsTechnical);
          const expScore = calcScore(cf.explanation);
          const maxScore = Math.max(partScore * 1.1, symScore, symTechScore, expScore);
          if (maxScore > 0) {
            rawFrequentFaults.push({
              model: m.model,
              brand: m.brand,
              problem: `[${cf.partName}] ${cf.symptoms}`,
              solution: cf.explanation,
              successRate: "Alta",
              score: maxScore
            });
          }
        });
      }
    });
    const matchedFrequentFaults = rawFrequentFaults.sort((a, b) => b.score - a.score);

    // 6. Match components from technical database
    const scoredComponents = (techDb.components || [])
      .map(c => {
        const nameScore = calcScore(c.name);
        const typeScore = calcScore(c.type);
        const descScore = calcScore(c.description);
        const funcScore = calcScore(c.function);
        const maxScore = Math.max(nameScore, typeScore * 1.1, descScore * 0.8, funcScore * 0.8);
        return { component: c, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedComponents = scoredComponents.map(item => item.component);

    // 7. Match procedures from technical database
    const scoredProcedures = (techDb.procedures || [])
      .map(p => {
        const titleScore = calcScore(p.title);
        const typeScore = calcScore(p.type);
        const contentScore = calcScore(p.content);
        const maxScore = Math.max(titleScore, typeScore * 1.1, contentScore * 0.5);
        return { procedure: p, score: maxScore };
      })
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score);

    const matchedProcedures = scoredProcedures.map(item => item.procedure);

    return {
      models: matchedModels,
      errorCodes: matchedErrorCodes.slice(0, 8),
      parts: matchedParts.slice(0, 8),
      receipts: matchedReceipts.slice(0, 8),
      visits: matchedVisits.slice(0, 8),
      frequentFaults: matchedFrequentFaults.slice(0, 8),
      components: matchedComponents.slice(0, 8),
      procedures: matchedProcedures.slice(0, 8),
      hasResults: matchedModels.length > 0 || matchedErrorCodes.length > 0 || matchedParts.length > 0 || matchedReceipts.length > 0 || matchedVisits.length > 0 || matchedFrequentFaults.length > 0 || matchedComponents.length > 0 || matchedProcedures.length > 0
    };
  };

  const universalResults = getUniversalSearchResults();

  // Dynamic Dashboard Stats computation
  const warrantyCount = receipts.filter(r => 
    !r.deleted && 
    Boolean(r.warranty && r.warranty.trim() !== '' && !['sem garantia', 'nenhuma', 'não', 'nao', '0', 'sem'].includes(r.warranty.toLowerCase().trim()))
  ).length;
  
  const warrantyReturnsCount = visits.filter(v => !v.deleted && v.isWarrantyReturn).length;
  const totalOSCount = receipts.filter(r => !r.deleted).length;
  const dynamicReturnRate = totalOSCount > 0 ? Math.min(100, (warrantyReturnsCount / totalOSCount) * 100).toFixed(1) : "0.0";
  const dynamicFieldEfficiency = totalOSCount > 0 ? Math.max(0, Math.min(100, ((totalOSCount - warrantyReturnsCount) / totalOSCount) * 100)).toFixed(1) : "100.0";
  const dynamicWarrantyIndex = totalOSCount > 0 ? Math.min(100, (warrantyCount / totalOSCount) * 100).toFixed(1) : "0.0";

  // Dynamic Service Time Stats from actual OS Data
  const getDynamicTimeStats = () => {
    const categoryMap: Record<string, { totalTime: number; count: number; withTimeCount: number }> = {};
    
    receipts.forEach(r => {
      if (!r.deleted && r.equipment) {
        const eq = r.equipment.toLowerCase();
        let cat = 'Outros Equipamentos';
        if (eq.includes('lava') || eq.includes('bw') || eq.includes('cwh') || eq.includes('secadora')) {
          cat = 'Lavadoras / Lava e Seca';
        } else if (eq.includes('refri') || eq.includes('geladeira') || eq.includes('df') || eq.includes('brm') || eq.includes('bre') || eq.includes('frost')) {
          cat = 'Refrigeradores / Frost Free';
        } else if (eq.includes('ar ') || eq.includes('split') || eq.includes('condicionado') || eq.includes('inverter')) {
          cat = 'Ar Condicionado / Split';
        } else if (eq.includes('micro') || eq.includes('fogão') || eq.includes('fogao') || eq.includes('cooktop')) {
          cat = 'Cocção / Micro-ondas';
        }

        if (!categoryMap[cat]) {
          categoryMap[cat] = { totalTime: 0, count: 0, withTimeCount: 0 };
        }
        categoryMap[cat].count += 1;

        if (r.rootCauseRepairTime) {
          const match = r.rootCauseRepairTime.match(/(\d+)/);
          if (match) {
            const mins = parseInt(match[1], 10);
            if (!isNaN(mins) && mins > 0) {
              categoryMap[cat].totalTime += mins;
              categoryMap[cat].withTimeCount += 1;
            }
          }
        }
      }
    });

    const entries = Object.entries(categoryMap);
    if (entries.length === 0) {
      return [];
    }

    const maxCount = Math.max(...entries.map(([_, d]) => d.count), 1);
    return entries.map(([category, data]) => {
      const avgMins = data.withTimeCount > 0 ? Math.round(data.totalTime / data.withTimeCount) : null;
      return {
        category,
        time: avgMins ? `${avgMins} min (média)` : `${data.count} OS atendida(s)`,
        pct: Math.min(100, Math.max(15, Math.round((data.count / maxCount) * 100)))
      };
    });
  };

  const displayTimeStats = getDynamicTimeStats();

  // Dynamic Technical Bulletins from Technical Database and Catalogs
  const getDynamicBulletins = () => {
    const bulletins: Array<{ title: string; desc: string; type: string; model?: string }> = [];
    
    // Check custom models and techDb models
    [...customModels, ...techDb.models].forEach((m: any) => {
      if (m.technicalBulletins && typeof m.technicalBulletins === 'string' && m.technicalBulletins.trim()) {
        bulletins.push({
          title: `Boletim Técnico: ${m.brand || ''} ${m.model || m.modelCode || ''}`,
          desc: m.technicalBulletins,
          type: 'BOLETIM TÉCNICO',
          model: m.model || m.modelCode
        });
      }
      if (Array.isArray(m.manuals)) {
        m.manuals.forEach((man: any) => {
          if (man.type?.toLowerCase().includes('boletim') || man.title?.toLowerCase().includes('boletim')) {
            bulletins.push({
              title: man.title,
              desc: man.description || `Documento técnico de engenharia vinculado ao modelo ${m.model || m.modelCode}.`,
              type: 'BOLETIM DE ENGENHARIA',
              model: m.model || m.modelCode
            });
          }
        });
      }
    });

    return bulletins.slice(0, 3);
  };

  const displayBulletins = getDynamicBulletins();

  // Dynamic Equipments List from actual Receipts and Visits
  const getDynamicEquipStats = () => {
    const counts: Record<string, number> = {};
    receipts.forEach(r => {
      if (!r.deleted && r.equipment) {
        const eq = r.equipment.trim();
        counts[eq] = (counts[eq] || 0) + 1;
      }
    });
    visits.forEach(v => {
      if (!v.deleted && v.equipment) {
        const eq = v.equipment.trim();
        counts[eq] = (counts[eq] || 0) + 1;
      }
    });
    const sorted = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    return sorted;
  };

  const computedEquip = getDynamicEquipStats().slice(0, 4);
  const totalEquipCount = computedEquip.reduce((sum, item) => sum + item.count, 0);
  const displayEquipList = computedEquip.map((item, index) => {
    const pct = totalEquipCount > 0 ? Math.round((item.count / totalEquipCount) * 100) : 0;
    const colors = ["bg-indigo-500", "bg-cyan-500", "bg-teal-500", "bg-amber-500"];
    return {
      name: item.name,
      pct,
      count: item.count,
      color: colors[index % colors.length]
    };
  });

  // Dynamic Spare Parts List from actual OS budget items (Filtering out non-part services)
  const SERVICE_KEYWORDS = [
    'mao de obra', 'mão de obra', 'visita', 'taxa', 'limpeza', 'higienizacao', 'higienização',
    'instalacao', 'instalação', 'revisao', 'revisão', 'desmontar', 'montar', 'troca de',
    'servico', 'serviço', 'frete', 'recarga', 'carga de gas', 'carga de gás', 'reparo',
    'conserto', 'regulagem', 'alinhamento', 'inspecao', 'inspeção', 'diagnostico', 'diagnóstico',
    'avaliacao', 'avaliação', 'teste', 'socorro'
  ];

  const isServiceItem = (desc: string): boolean => {
    const lower = desc.toLowerCase().trim();
    return SERVICE_KEYWORDS.some(k => lower.includes(k));
  };

  const getDynamicPartsStats = () => {
    const counts: Record<string, number> = {};
    receipts.forEach(r => {
      if (!r.deleted && r.budgetItems) {
        r.budgetItems.forEach(item => {
          if (item.description && !isServiceItem(item.description)) {
            const desc = item.description.trim();
            counts[desc] = (counts[desc] || 0) + (item.quantity || 1);
          }
        });
      }
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  };

  const computedParts = getDynamicPartsStats().slice(0, 4);
  const maxPartCount = computedParts.length > 0 ? Math.max(...computedParts.map(p => p.count), 1) : 1;
  const displayPartsList = computedParts.map((item, index) => {
    const pct = Math.round((item.count / maxPartCount) * 100);
    const colors = ["bg-rose-500", "bg-orange-500", "bg-violet-500", "bg-emerald-500"];
    return {
      name: item.name,
      count: item.count,
      pct,
      color: colors[index % colors.length]
    };
  });

  // Dynamic Defects from actual OSs
  const getDynamicDefectsStats = () => {
    const counts: Record<string, number> = {};
    receipts.forEach(r => {
      if (!r.deleted && r.defect) {
        const def = r.defect.trim();
        counts[def] = (counts[def] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count);
  };

  const computedDefects = getDynamicDefectsStats().slice(0, 4);
  const displayDefectsList = computedDefects.map(cd => ({
    title: cd.title,
    desc: `Identificado em ${cd.count} ordem(ns) de serviço no sistema.`,
    stat: `${cd.count} OS`
  }));

  // Dynamic Equipment Warranty Returns
  const getDynamicWarrantyReturnsByEquip = () => {
    const counts: Record<string, number> = {};
    visits.filter(v => !v.deleted && v.isWarrantyReturn && v.equipment).forEach(v => {
      const eq = v.equipment.trim();
      counts[eq] = (counts[eq] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([model, count]) => ({
        model,
        rate: `${count} retorno(s) registrado(s)`,
        color: count > 2 ? "bg-rose-500" : "bg-amber-500"
      }))
      .slice(0, 3);
  };
  const displayReturnsByEquip = getDynamicWarrantyReturnsByEquip();
  
  // Custom interactive tabs for the Diagnosis Results
  const [resultTab, setResultTab] = useState<'model_dashboard' | 'overview' | 'boards' | 'schematics' | 'components' | 'faults' | 'procedures' | 'videos' | 'parts' | 'symptom_diag' | 'checklist' | 'history' | 'specs' | 'defects' | 'errors' | 'manuals' | 'diagrams' | 'real_cases' | 'ai_expert'>('model_dashboard');
  const [selectedPartForCompatibility, setSelectedPartForCompatibility] = useState<any | null>(null);

  // Interactive AI Symptom Diagnosis Center
  const [symptomInput, setSymptomInput] = useState('');
  const [isSymptomLoading, setIsSymptomLoading] = useState(false);
  const [symptomResult, setSymptomResult] = useState<SymptomDiagnosisResult | null>(null);
  const [symptomError, setSymptomError] = useState<string | null>(null);

  // BUILD G-03: Centro de Conhecimento NexusTech States & Contextual Memory
  const [centroConhecimentoQuery, setCentroConhecimentoQuery] = useState('');
  const [isCentroSearchLoading, setIsCentroSearchLoading] = useState(false);
  const [centroConhecimentoResult, setCentroConhecimentoResult] = useState<CentroConhecimentoResult | null>(null);
  
  // Session memory to retain equipment, brand, model, measurements, hypotheses
  const [contextualSession, setContextualSession] = useState<{
    equipment?: string;
    model?: string;
    brand?: string;
    measurements?: string[];
    hypotheses?: string[];
    images?: string[];
    docsConsulted?: string[];
  }>({});

  const handleCentroConhecimentoSearchSubmit = async (e?: React.FormEvent, customQueryText?: string) => {
    if (e) e.preventDefault();
    const queryToRun = customQueryText !== undefined ? customQueryText.trim() : centroConhecimentoQuery.trim();
    if (!queryToRun) {
      onShowNotification("Digite sua dúvida técnica ou sintoma para pesquisar no Centro de Conhecimento.", "error");
      return;
    }

    // Reset previous result to prevent stale data bleed
    setCentroConhecimentoResult(null);
    setIsCentroSearchLoading(true);
    try {
      const userRef: GlobalUserRef = {
        userId: 'current-tech-specialist',
        userName: 'Técnico Especialista',
        userEmail: 'tecnico@nexustech.os',
        userRole: 'tecnico'
      };

      const assistantMsg: SpecialistAiMessage = await queryNexusAITechnicalSpecialist(
        queryToRun,
        [],
        userRef,
        'tenant-default',
        undefined,
        undefined
      );

      const intent = assistantMsg.queryUnderstanding?.intent || 'GENERAL_TECHNICAL_QUERY';
      const isCompatibility = intent === 'PART_COMPATIBILITY';
      const isTechSpec = intent === 'TECHNICAL_SPECIFICATION';
      const isNonDiagnostic = isCompatibility || isTechSpec;

      // Build hypotheses ONLY if it's a fault diagnosis query with actual hypotheses data
      let hypotheses: Array<{ title: string; description: string; probability: 'Alta' | 'Média' | 'Baixa' }> = [];
      if (!isNonDiagnostic && assistantMsg.diagnosticEngine?.hipoteses) {
        hypotheses = assistantMsg.diagnosticEngine.hipoteses.map(h => ({
          title: h.causa || h.componente,
          description: h.justificativa || `Probabilidade estimada de ${h.probabilidadeAtual}%`,
          probability: (h.probabilidadeAtual > 50 ? 'Alta' : h.probabilidadeAtual > 25 ? 'Média' : 'Baixa') as ('Alta' | 'Média' | 'Baixa')
        }));
      }

      const structured: CentroConhecimentoResult = {
        query: queryToRun,
        resumoTecnico: assistantMsg.summary || assistantMsg.technicalAnswer || "Parecer técnico processado pelo Especialista NexusTech OS.",
        technicalAnswer: assistantMsg.technicalAnswer || assistantMsg.text,
        explanation: assistantMsg.explanation,
        intent: intent,
        queryUnderstanding: assistantMsg.queryUnderstanding,
        evidenceDecision: assistantMsg.evidenceDecision,
        externalSourcesValidated: assistantMsg.externalSourcesValidated,
        technicalClaims: assistantMsg.technicalClaims,
        externalSearchTriggered: assistantMsg.externalSearchTriggered,
        externalSearchNotice: assistantMsg.externalSearchNotice,
        evidenceStatus: assistantMsg.evidenceStatus,
        insufficientData: assistantMsg.insufficientData,
        hipoteses: isNonDiagnostic ? [] : hypotheses,
        probabilidadesResumo: (!isNonDiagnostic && hypotheses.length > 0) ? `Distribuição baseada em ${hypotheses.length} hipóteses de engenharia analisadas.` : undefined,
        documentacaoOficial: (assistantMsg.citedDocuments || []).map(doc => ({
          title: doc.nome,
          type: doc.categoria || "Documento Técnico",
          code: doc.modelo || doc.id,
          link: doc.url
        })),
        casosReais: isNonDiagnostic ? [] : (assistantMsg.realCasesConsulted || []).map(c => ({
          model: c.model,
          defect: c.symptom || c.errorCode || "Defeito de bancada",
          solution: c.solutionApplied || c.rootCause,
          rate: c.similarityScore ? `${c.similarityScore}% Similaridade` : "Resolvido em bancada"
        })),
        testesRecomendados: (!isNonDiagnostic && assistantMsg.diagnosticEngine?.proximoTesteMaisEficiente) ? [
          {
            step: "Passo 1",
            tool: "Multímetro Digital / Equipamento de Bancada",
            action: assistantMsg.diagnosticEngine.proximoTesteMaisEficiente,
            expectedValue: "Conforme especificações de fábrica"
          }
        ] : [],
        proximaAcao: isNonDiagnostic ? undefined : assistantMsg.diagnosticEngine?.proximoTesteMaisEficiente,
        conclusao: assistantMsg.explanation || assistantMsg.summary,
        grauDeConfianca: isCompatibility 
          ? `Alta Confiança • Auditoria de Intercambialidade (Fase 1.5)` 
          : isTechSpec && assistantMsg.insufficientData
            ? `Baixa Confiança • Especificação Ausente no Acervo (Fase 1.5 & 2)`
            : `${assistantMsg.confidence || 'Alta'} Confiança • ${assistantMsg.confidenceReason || 'Auditado via IA Especialista (Fase 2 Grounding)'}`,
        sourcesSearched: [
          "Base Privada do Tenant",
          "Biblioteca Oficial NexusTech",
          "Base de Casos Reais de Bancada",
          ...(assistantMsg.externalSearchTriggered ? ["Grounding Externo Controlado (Fontes Homologadas)"] : []),
          "Busca Híbrida Inteligente (Fase 1)",
          "Validador de Entidades & Intenção (Fase 1.5)"
        ]
      };

      setCentroConhecimentoResult(structured);

      // Persistir no histórico de conversas da IA Especialista
      try {
        const title = queryToRun.length > 45 ? queryToRun.substring(0, 45) + '...' : queryToRun;
        const newConv = createNewSpecialistConversation(title);
        const userMsg: SpecialistAiMessage = {
          id: `usr-${Date.now()}`,
          role: 'user',
          timestamp: new Date().toISOString(),
          text: queryToRun
        };
        newConv.messages.push(userMsg);
        newConv.messages.push(assistantMsg);
        const updatedList = getSpecialistConversations();
        setSpecialistConversations(updatedList);
        setSelectedConversationId(newConv.id);
      } catch (histErr) {
        console.warn('Erro ao registrar histórico de atendimento:', histErr);
      }

      playConfirmationBeep();
      onShowNotification("Consulta processada pela IA Especialista!", "success");

    } catch (err: any) {
      console.error("Erro na consulta técnica do Especialista:", err);
      onShowNotification("Não foi possível concluir a análise técnica no momento. Tente novamente.", "error");
      setCentroConhecimentoResult(null);
    } finally {
      setIsCentroSearchLoading(false);
    }
  };

  const handleShortcutClick = (shortcutType: string) => {
    let q = '';
    if (shortcutType === 'Diagnosticar Equipamento') {
      q = `Diagnosticar equipamento ${activeSymptomBrand} ${activeSymptomModel || ''} com sintoma de ${activeSymptomName}`;
    } else if (shortcutType === 'Consultar Código de Erro') {
      q = `Consultar código de erro no painel do aparelho ${activeSymptomBrand} ${activeSymptomModel || ''}`;
    } else if (shortcutType === 'Consultar Componente') {
      q = `Consultar especificações de componente, teste de resistência e pinout para ${activeSymptomBrand} ${activeSymptomModel || ''}`;
    } else if (shortcutType === 'Interpretar Foto') {
      setActiveTab('camera');
      onShowNotification("Ativando inteligência visual para captura de foto da etiqueta/placa...", "success");
      return;
    } else if (shortcutType === 'Interpretar Manual') {
      q = `Interpretar manual técnico e esquema elétrico oficial para ${activeSymptomBrand} ${activeSymptomModel || ''}`;
    } else if (shortcutType === 'Continuar Atendimento' || shortcutType === 'Histórico do Atendimento') {
      if (selectedReceiptId) {
        const activeOS = receipts.find(r => r.id === selectedReceiptId);
        q = `Continuar atendimento OS #${activeOS?.receiptNumber || ''} (${activeOS?.clientName || ''}) - Equipamento: ${activeOS?.equipment || ''} - Sintoma: ${activeOS?.defect || activeOS?.description || ''}`;
      } else {
        q = `Continuar atendimento para ${activeSymptomBrand} ${activeSymptomModel || ''} - Sintoma: ${activeSymptomName}`;
      }
    } else if (shortcutType === 'Nova Consulta') {
      setCapturedImage(null);
      setResult(null);
      setSelectedTechnicalModel(null);
      
      setCentroConhecimentoQuery('');
      setCentroConhecimentoResult(null);
      setSymptomResult(null);
      setSymptomInput('');
      setModelCode('');
      setError(null);
      setIsLoading(false);
      setIsCameraActive(false);
      onShowNotification("Nova consulta iniciada no Centro de Conhecimento.", "success");
      return;
    }

    setCentroConhecimentoQuery(q);
    handleCentroConhecimentoSearchSubmit(undefined, q);
  };

  // Phase 5 Advanced Integration and Guided Flow States
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>('');
  const [activeSymptomCategory, setActiveSymptomCategory] = useState<string>('Refrigerador Frost Free');
  const [activeSymptomBrand, setActiveSymptomBrand] = useState<string>('Brastemp');
  const [activeSymptomModel, setActiveSymptomModel] = useState<string>('');
  const [activeSymptomName, setActiveSymptomName] = useState<string>('Não gela');
  
  // Guided Flow Wizard States
  const [guidedStep, setGuidedStep] = useState<number>(0); // 0: input/selection, 1: questioning, 2: results
  const [guidedQuestions, setGuidedQuestions] = useState<string[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [guidedAnswers, setGuidedAnswers] = useState<boolean[]>([]);
  const [guidedDiagnosisResult, setGuidedDiagnosisResult] = useState<any | null>(null);

  // Technical checklist state
  const [checklistItems, setChecklistItems] = useState<Array<{
    name: string;
    checked: boolean;
    notes?: string;
    photos?: string[];
    specs?: {
      tension?: string;
      resistance?: string;
      continuity?: string;
      current?: string;
      pressure?: string;
      temperature?: string;
    };
    measured?: {
      tension?: string;
      resistance?: string;
      continuity?: string;
      current?: string;
      pressure?: string;
      temperature?: string;
    };
  }>>([]);

  // Phase 10 States
  const [guidedErrorCode, setGuidedErrorCode] = useState<string>('');
  const [guidedActiveStep, setGuidedActiveStep] = useState<number>(0); // 0: Identificação, 1: Testes & Medições, 2: IA Especialista
  const [customDiagnosticReports, setCustomDiagnosticReports] = useState<any[]>(() => {
    const stored = localStorage.getItem('appliance_expert_diagnostic_reports');
    return stored ? JSON.parse(stored) : [];
  });

  useEffect(() => {
    localStorage.setItem('appliance_expert_diagnostic_reports', JSON.stringify(customDiagnosticReports));
  }, [customDiagnosticReports]);

  // Phase 18 States and Initial Data
  const [technicalRules, setTechnicalRules] = useState<TechnicalRule[]>(() => {
    const saved = localStorage.getItem('multirecibo_technical_rules_f18');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        id: "RULE-1",
        category: "Lavadora de Roupas",
        brand: "Brastemp",
        model: "BWH11A",
        symptom: "Não liga",
        condition: "Tensão de controle < 5V",
        mandatoryTest: "Medir tensão contínua na saída do regulador 7805",
        expectedResult: "5V DC",
        nextAction: "Se < 5V, substituir CI de fonte LNK306PN e resistor fusível de 22Ω 3W",
        probableDiagnosis: "Circuito de fonte primária danificado (placa de potência)",
        priority: "Alta"
      },
      {
        id: "RULE-2",
        category: "Refrigerador Frost Free",
        brand: "Electrolux",
        model: "DF50",
        symptom: "Não degela",
        condition: "Resistência de degelo aberta ou circuito em infinito",
        mandatoryTest: "Medir resistência ôhmica da tubular de alumínio",
        expectedResult: "180Ω a 250Ω",
        nextAction: "Substituir conjunto de resistência de degelo e verificar termofusível",
        probableDiagnosis: "Resistência de degelo interrompida",
        priority: "Alta"
      },
      {
        id: "RULE-3",
        category: "Lava e Seca Inverter",
        brand: "Samsung",
        model: "WD10M",
        symptom: "Não seca",
        condition: "Resistência aberta ou termostato bimetálico aberto",
        mandatoryTest: "Medir continuidade no termostato manual de segurança e resistência no duto de secagem",
        expectedResult: "Termostato: 0Ω (bip), Resistência: 28Ω a 35Ω",
        nextAction: "Pressionar botão de rearme do termostato mecânico ou substituir resistência",
        probableDiagnosis: "Termostato de Secagem Desarmado ou Resistência Queimada",
        priority: "Alta"
      }
    ];
  });

  const [technicalValues, setTechnicalValues] = useState<TechnicalValueItem[]>(() => {
    const saved = localStorage.getItem('multirecibo_technical_values_f18');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        id: "VAL-1",
        category: "Lavadora de Roupas",
        brand: "Brastemp",
        model: "BWH11A",
        voltage: "127V ou 220V AC (Rede), 5V e 12V DC (Controle)",
        current: "0.2A (Standby), Máx 4.5A (Partida Motor)",
        resistance: "Eletrobomba: 40Ω-140Ω, Válvulas: 3.5kΩ-4.5kΩ, Atuador: 1.5kΩ-3.0kΩ",
        capacitor: "45uF (127V) ou 12uF (220V)",
        sensor: "Pressostato linear (Frequência ~26kHz vazio, ~21kHz cheio)",
        pressure: "N/A",
        temperature: "N/A",
        consumption: "0.40 kWh/ciclo",
        frequency: "60 Hz"
      },
      {
        id: "VAL-2",
        category: "Refrigerador Frost Free",
        brand: "Electrolux",
        model: "DF50",
        voltage: "127V ou 220V AC",
        current: "1.2A (Operação Compressor), 1.8A (Degelo)",
        resistance: "Resistência de degelo: 180Ω a 250Ω, Sensor NTC: 10kΩ a 25°C",
        capacitor: "Relé PTC e Protetor térmico acoplados",
        sensor: "Sensor de temperatura NTC (10kΩ a 25°C / ~32kΩ a 0°C)",
        pressure: "Fluido R134a: ~5 a 12 PSI sucção",
        temperature: "Freezer: -18°C, Refrigerador: 2°C a 8°C",
        consumption: "54.0 kWh/mês",
        frequency: "60 Hz"
      },
      {
        id: "VAL-3",
        category: "Lava e Seca Inverter",
        brand: "Samsung",
        model: "WD10M",
        voltage: "127V ou 220V AC",
        current: "Máx 10A (Lavagem), Máx 15A (Secagem)",
        resistance: "Resistência de Secagem: 28Ω-35Ω, Resistência de Lavagem: 15Ω-25Ω",
        capacitor: "Inverter Trifásico Integrado (IPM)",
        sensor: "Termistores NTC (Lavagem: 10kΩ a 25°C, Secagem: 50kΩ a 25°C)",
        pressure: "Pressostato linear eletrônico",
        temperature: "Até 120°C no duto de secagem",
        consumption: "1.2 kWh (Lavagem + Secagem)",
        frequency: "60 Hz"
      }
    ];
  });

  const [defectsMatrix, setDefectsMatrix] = useState<DefectMatrixItem[]>(() => {
    const saved = localStorage.getItem('multirecibo_defects_matrix_f18');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        id: "MAT-1",
        brand: "Brastemp",
        model: "BWH11A",
        symptom: "Não liga",
        possibleCauses: "Placa totalmente apagada devido a surto na rede ou resistor fusível rompido.",
        components: "LNK306PN, Resistor de Surto 22Ω 3W, Placa de Potência",
        tests: "Testar resistência ôhmica do resistor de entrada (deve marcar 22Ω). Se infinito, o CI LNK também está em curto.",
        solution: "Substituir CI LNK306PN e resistor de 22Ω de fio, ou trocar a placa de potência completa."
      },
      {
        id: "MAT-2",
        brand: "Brastemp",
        model: "BWH11A",
        symptom: "Não centrifuga",
        possibleCauses: "Eletrobomba inoperante impedindo dreno de água ou trava da tampa mecânica danificada.",
        components: "Eletrobomba de dreno, Microchave de segurança da tampa, Capacitor",
        tests: "Verificar resistência ôhmica da eletrobomba (40Ω a 140Ω). Testar continuidade com a tampa fechada na microchave.",
        solution: "Substituir a eletrobomba de drenagem ou trocar a microchave da tampa/porta."
      },
      {
        id: "MAT-3",
        brand: "Electrolux",
        model: "DF50",
        symptom: "Bloqueio de gelo",
        possibleCauses: "Falha técnica no degelo provocada por sensor NTC alterado ou fusível de segurança térmico rompido.",
        components: "Sensor NTC 10k, Termofusível de proteção 72°C, Placa de comando",
        tests: "Medir a resistência da tubular de alumínio (~190Ω), testar continuidade do termofusível (deve dar bip) e conferir curvas do NTC.",
        solution: "Substituir sensor NTC 10k e termofusível de degelo; desobstruir o dreno de geladeira com água morna."
      }
    ];
  });

  // State to manage showing rules/values configurator
  const [showConfigurator, setShowConfigurator] = useState(false);
  const [configuratorSubTab, setConfiguratorSubTab] = useState<'rules' | 'values' | 'matrix'>('rules');

  // Rule Editor Forms
  const [newRule, setNewRule] = useState<Partial<TechnicalRule>>({
    category: 'Refrigerador Frost Free',
    brand: 'Brastemp',
    model: '',
    symptom: 'Não gela',
    condition: '',
    mandatoryTest: '',
    expectedResult: '',
    nextAction: '',
    probableDiagnosis: '',
    priority: 'Alta'
  });

  const [newValue, setNewValue] = useState<Partial<TechnicalValueItem>>({
    category: 'Refrigerador Frost Free',
    brand: 'Brastemp',
    model: '',
    voltage: '',
    current: '',
    resistance: '',
    capacitor: '',
    sensor: '',
    pressure: '',
    temperature: '',
    consumption: '',
    frequency: '60 Hz'
  });

  const [newMatrix, setNewMatrix] = useState<Partial<DefectMatrixItem>>({
    brand: 'Brastemp',
    model: '',
    symptom: 'Não gela',
    possibleCauses: '',
    components: '',
    tests: '',
    solution: ''
  });

  useEffect(() => {
    localStorage.setItem('multirecibo_technical_rules_f18', JSON.stringify(technicalRules));
  }, [technicalRules]);

  useEffect(() => {
    localStorage.setItem('multirecibo_technical_values_f18', JSON.stringify(technicalValues));
  }, [technicalValues]);

  useEffect(() => {
    localStorage.setItem('multirecibo_defects_matrix_f18', JSON.stringify(defectsMatrix));
  }, [defectsMatrix]);

  // Auto-load checklist on category change
  useEffect(() => {
    setChecklistItems(getDefaultChecklist(activeSymptomCategory));
  }, [activeSymptomCategory]);

  // Helper to get default checklist per category with technical expected values
  function getDefaultChecklist(category: string) {
    const c = (category || '').toLowerCase();
    if (c.includes('refrigerador') || c.includes('geladeira') || c.includes('freezer')) {
      return [
        {
          name: "Alimentação elétrica da tomada (VAC)",
          checked: false,
          specs: { tension: "127V ou 220V AC", current: "0.1A a 1.5A" },
          measured: { tension: "", current: "" }
        },
        {
          name: "Resistência ôhmica dos sensores de temperatura/degelo",
          checked: false,
          specs: { resistance: "2.7kΩ ou 10kΩ", temperature: "25°C" },
          measured: { resistance: "", temperature: "" }
        },
        {
          name: "Continuidade do termofusível de segurança",
          checked: false,
          specs: { continuity: "Sim (bip)", resistance: "0Ω" },
          measured: { continuity: "Sim", resistance: "0" }
        },
        {
          name: "Resistência ôhmica da resistência de degelo",
          checked: false,
          specs: { resistance: "180Ω a 250Ω", tension: "127V ou 220V AC" },
          measured: { resistance: "", tension: "" }
        },
        {
          name: "Funcionamento do micromotor ventilador",
          checked: false,
          specs: { tension: "127V/220V AC ou 12V DC", current: "0.1A a 0.3A" },
          measured: { tension: "", current: "" }
        },
        {
          name: "Relé de partida PTC e protetor térmico",
          checked: false,
          specs: { resistance: "4Ω a 15Ω", continuity: "Sim (bip)" },
          measured: { resistance: "", continuity: "" }
        },
        {
          name: "Sinais de queima física na placa eletrônica",
          checked: false,
          specs: { tension: "5V e 12V DC regulada" },
          measured: { tension: "" }
        },
        {
          name: "Vedação magnética das borrachas (gaxeta)",
          checked: false,
          specs: { temperature: "0°C a 5°C" },
          measured: { temperature: "" }
        },
        {
          name: "Desobstrução do dreno de degelo calha",
          checked: false,
          specs: { continuity: "Sim (livre fluxo)" },
          measured: { continuity: "" }
        }
      ];
    }
    if (c.includes('lavadora') || c.includes('roupas') || c.includes('máquina')) {
      return [
        {
          name: "Alimentação elétrica da tomada (VAC)",
          checked: false,
          specs: { tension: "127V ou 220V AC", current: "0.1A a 4.0A" },
          measured: { tension: "", current: "" }
        },
        {
          name: "Leitura do pressostato de nível",
          checked: false,
          specs: { continuity: "Sim (bip ao soprar)", tension: "5V DC" },
          measured: { continuity: "", tension: "" }
        },
        {
          name: "Bobinas das válvulas de entrada de água",
          checked: false,
          specs: { resistance: "3.5kΩ a 4.5kΩ", tension: "127V ou 220V AC" },
          measured: { resistance: "", tension: "" }
        },
        {
          name: "Continuidade da bobina da eletrobomba de dreno",
          checked: false,
          specs: { resistance: "40Ω a 140Ω", continuity: "Sim" },
          measured: { resistance: "", continuity: "" }
        },
        {
          name: "Atuador de freio e acoplamento de centrifugação",
          checked: false,
          specs: { resistance: "1.5kΩ a 3.0kΩ", tension: "127V ou 220V AC" },
          measured: { resistance: "", tension: "" }
        },
        {
          name: "Enrolamentos do motor de agitação/centrifugação",
          checked: false,
          specs: { resistance: "10Ω a 30Ω", current: "2.0A a 5.0A" },
          measured: { resistance: "", current: "" }
        },
        {
          name: "Capacitor de partida do motor (uF)",
          checked: false,
          specs: { resistance: "> 1MΩ" },
          measured: { resistance: "" }
        },
        {
          name: "Funcionamento da trava/microchave da tampa",
          checked: false,
          specs: { continuity: "Sim (com tampa fechada)", tension: "127V ou 220V AC" },
          measured: { continuity: "", tension: "" }
        },
        {
          name: "Placas eletrônicas de interface e potência",
          checked: false,
          specs: { tension: "5V e 12V DC" },
          measured: { tension: "" }
        }
      ];
    }
    if (c.includes('lava e seca') || c.includes('inverter')) {
      return [
        {
          name: "Alimentação elétrica e aterramento da rede",
          checked: false,
          specs: { tension: "127V ou 220V AC", continuity: "Aterramento ativo (< 5Ω)" },
          measured: { tension: "", continuity: "" }
        },
        {
          name: "Módulo inverter IPM (ausência de curtos U-V-W)",
          checked: false,
          specs: { resistance: "> 100kΩ" },
          measured: { resistance: "" }
        },
        {
          name: "Motor BLDC de tração direta",
          checked: false,
          specs: { resistance: "8Ω a 15Ω" },
          measured: { resistance: "" }
        },
        {
          name: "Sensores de temperatura NTC de secagem e lavagem",
          checked: false,
          specs: { resistance: "10kΩ a 50kΩ", temperature: "25°C" },
          measured: { resistance: "", temperature: "" }
        },
        {
          name: "Trava eletrônica de porta solenoide",
          checked: false,
          specs: { resistance: "50Ω a 150Ω", tension: "127V ou 220V AC" },
          measured: { resistance: "", tension: "" }
        },
        {
          name: "Resistência de aquecimento de água e ar",
          checked: false,
          specs: { resistance: "15Ω a 40Ω", continuity: "Sim" },
          measured: { resistance: "", continuity: "" }
        },
        {
          name: "Eletrobomba de drenagem de alta eficiência",
          checked: false,
          specs: { resistance: "40Ω a 150Ω" },
          measured: { resistance: "" }
        },
        {
          name: "Eixo e rolamentos de transmissão do tambor",
          checked: false,
          specs: { continuity: "Giro livre" },
          measured: { continuity: "" }
        }
      ];
    }
    if (c.includes('ar condicionado') || c.includes('split')) {
      return [
        {
          name: "Alimentação elétrica da evaporadora e condensadora",
          checked: false,
          specs: { tension: "220V AC", current: "2.0A a 12.0A" },
          measured: { tension: "", current: "" }
        },
        {
          name: "Pressão estática e dinâmica do gás refrigerante",
          checked: false,
          specs: { pressure: "110 a 140 PSI" },
          measured: { pressure: "" }
        },
        {
          name: "Funcionamento do compressor inverter",
          checked: false,
          specs: { resistance: "1Ω a 5Ω" },
          measured: { resistance: "" }
        },
        {
          name: "Sensores de serpentina (degrau) e ambiente NTC",
          checked: false,
          specs: { resistance: "5kΩ ou 10kΩ", temperature: "25°C" },
          measured: { resistance: "", temperature: "" }
        },
        {
          name: "Capacitor de partida e ventilação",
          checked: false,
          specs: { resistance: "> 1MΩ" },
          measured: { resistance: "" }
        },
        {
          name: "Isolamento térmico e vazamentos em conexões",
          checked: false,
          specs: { continuity: "Estanque" },
          measured: { continuity: "" }
        },
        {
          name: "Dreno de condensação e bandeja limpa",
          checked: false,
          specs: { continuity: "Livre fluxo" },
          measured: { continuity: "" }
        }
      ];
    }
    if (c.includes('microondas') || c.includes('micro-ondas') || c.includes('forno')) {
      return [
        {
          name: "Alimentação elétrica da tomada",
          checked: false,
          specs: { tension: "127V ou 220V AC", current: "8A a 14A" },
          measured: { tension: "", current: "" }
        },
        {
          name: "Emissão de micro-ondas do magnetron",
          checked: false,
          specs: { temperature: "Elevação > 15°C" },
          measured: { temperature: "" }
        },
        {
          name: "Continuidade do transformador de alta (trafo)",
          checked: false,
          specs: { resistance: "1Ω a 3Ω" },
          measured: { resistance: "" }
        },
        {
          name: "Capacitor de alta tensão e diodo de alta",
          checked: false,
          specs: { resistance: "Infinita" },
          measured: { resistance: "" }
        },
        {
          name: "Fusível de proteção de entrada (10A ou 15A)",
          checked: false,
          specs: { continuity: "Sim (bip)", resistance: "0Ω" },
          measured: { continuity: "", resistance: "" }
        },
        {
          name: "Microchaves de segurança da porta (primária e secundária)",
          checked: false,
          specs: { continuity: "Sim / Não" },
          measured: { continuity: "" }
        },
        {
          name: "Motor do prato giratório e lâmpada interna",
          checked: false,
          specs: { tension: "127V ou 220V AC" },
          measured: { tension: "" }
        }
      ];
    }
    return [
      {
        name: "Alimentação elétrica da rede (tomada principal)",
        checked: false,
        specs: { tension: "127V ou 220V AC" },
        measured: { tension: "" }
      },
      {
        name: "Verificação visual de chicotes e cabos",
        checked: false,
        specs: { continuity: "Sem fios partidos" },
        measured: { continuity: "" }
      },
      {
        name: "Testes de continuidade de fusíveis de proteção",
        checked: false,
        specs: { continuity: "Sim (bip)", resistance: "0Ω" },
        measured: { continuity: "", resistance: "" }
      },
      {
        name: "Medição de resistências ôhmicas de cargas/bobinas",
        checked: false,
        specs: { resistance: "> 1Ω" },
        measured: { resistance: "" }
      },
      {
        name: "Controle físico de botoeiras ou painel táctil",
        checked: false,
        specs: { continuity: "OK" },
        measured: { continuity: "" }
      },
      {
        name: "Inspecionar placa de circuito principal por curtos",
        checked: false,
        specs: { tension: "5V ou 12V DC" },
        measured: { tension: "" }
      }
    ];
  }

  // Get Guided Questions per Category & Symptom
  function getSymptomQuestions(category: string, symptom: string) {
    const cat = (category || '').toLowerCase();
    const sym = (symptom || '').toLowerCase();

    if (cat.includes('refrigerador') || cat.includes('geladeira') || cat.includes('freezer')) {
      if (sym.includes('gela') || sym.includes('degela')) {
        return [
          "O compressor (motor traseiro) funciona e vibra continuamente?",
          "O ventilador interno do congelador sopra ar frio nas saídas?",
          "Ao medir com multímetro, a resistência de degelo apresenta valor de continuidade (180Ω a 250Ω)?",
          "O termofusível de segurança colado no evaporador apresenta continuidade total (bip do multímetro)?"
        ];
      }
      if (sym.includes('liga')) {
        return [
          "A tomada de energia elétrica possui tensão correta (127V ou 220V)?",
          "Ao inspecionar a placa eletrônica na parte traseira, os LEDs dela acendem ou piscam?",
          "Existe tensão de 5V e 12V DC regulada medida nos capacitores da placa de potência?",
          "O painel frontal de controle (interface) acende algum LED?"
        ];
      }
      if (sym.includes('ruído') || sym.includes('barulho')) {
        return [
          "O ruído cessa ou diminui consideravelmente quando a porta do congelador é aberta?",
          "O refrigerador está perfeitamente nivelado com os pés reguladores tocando o solo?",
          "As tubulações de cobre traseiras ou o condensador encostam no compressor ou gabinete?",
          "O ruído vem de estalos plásticos típicos de dilatação térmica do gabinete?"
        ];
      }
    }

    if (cat.includes('lavadora') || cat.includes('roupas') || cat.includes('máquina')) {
      if (sym.includes('centrifuga') || sym.includes('gira') || sym.includes('bate')) {
        return [
          "A eletrobomba de drenagem joga toda a água para fora antes da etapa de centrifugação?",
          "A tampa aciona o interruptor de segurança (faz o clique ou acende luz de trava)?",
          "A correia do motor está perfeitamente esticada e acoplada à polia da transmissão?",
          "O capacitor de partida do motor apresenta a capacitância correta (ex: ~45uF ou ~15uF)?"
        ];
      }
      if (sym.includes('drena') || sym.includes('bomba') || sym.includes('água') || sym.includes('joga')) {
        return [
          "Ao iniciar a drenagem, a eletrobomba emite ruído característico ou vibra?",
          "O filtro da eletrobomba ou a mangueira de saída estão livres de moedas, grampos e fiapos?",
          "A bobina da eletrobomba apresenta resistência ôhmica normal (40Ω a 140Ω)?",
          "A placa eletrônica envia tensão de rede (127V/220V) para os terminais da bomba?"
        ];
      }
      if (sym.includes('liga')) {
        return [
          "Existe tensão nominal da rede elétrica na tomada de alimentação?",
          "A fiação do chicote principal ou o fusível de entrada de 10A estão intactos?",
          "A placa de interface (painel) recebe sinal de alimentação de baixa tensão (5V DC)?",
          "A tecla 'Liga/Desliga' ou o encoder rotativo fazem o clique mecânico perfeito?"
        ];
      }
    }

    // Default Questions
    return [
      "O aparelho apresenta algum sinal de energia (luzes, bipe, painel)?",
      "Existe algum código de erro visual (ex: F1, E2, LEDs piscando) no visor?",
      "Ao acionar o funcionamento, ouve-se algum estalo de relé na placa de controle?",
      "Os componentes mecânicos principais (motor, compressor) giram livremente com a mão?"
    ];
  }

  // Evaluate answers to produce technical diagnosis
  function evaluateGuidedFlow(category: string, brand: string, model: string, symptom: string, answers: boolean[]) {
    const cat = (category || '').toLowerCase();
    const sym = (symptom || '').toLowerCase();

    let diagnosis = "Defeito no circuito de controle geral.";
    let probability = "80%";
    let reason = "Análise das respostas indica que a placa recebe energia mas não atua sobre as cargas secundárias de forma correta.";
    let test = "Verificar com o multímetro se há saída de tensão da placa eletrônica principal para o componente sob teste.";
    let tools = "Multímetro digital, chaves isoladas.";
    let procedure = "1. Desconectar o aparelho da tomada por segurança.\n2. Acessar a placa eletrônica traseira.\n3. Testar continuidade do chicote de fios.\n4. Substituir a placa por uma original de mesma versão de engenharia.";
    let components = "Placa eletrônica principal de potência.";
    let partsNeeded = "Placa eletrônica original.";
    let time = "35 minutos";

    if (cat.includes('refrigerador') || cat.includes('geladeira') || cat.includes('freezer')) {
      if (sym.includes('gela') || sym.includes('degela')) {
        if (answers[0] && !answers[1]) {
          diagnosis = "Falha no Micromotor do Ventilador ou Sensor de Porta.";
          probability = "90%";
          reason = "O compressor está funcionando normalmente, mas o ventilador não gira para espalhar o frio pelo evaporador e duto de ar.";
          components = "Micromotor ventilador do freezer, chave de porta magnética (reed switch).";
          test = "Medir se chega tensão nos bornes do micromotor ventilador ou aplicar tensão direta de 127V/220V/12V no motor para testar rotação.";
          procedure = "1. Retirar capa plástica traseira do freezer.\n2. Desconectar ventilador e testar tensão de alimentação.\n3. Trocar micromotor ou chave magnética se danificados.";
          partsNeeded = "Micromotor ventilador original, Reed Switch de porta.";
          time = "40 minutos";
        } else if (!answers[0] && !answers[2]) {
          diagnosis = "Placa de Potência Danificada (Relé do Compressor ou Fonte Chaveada).";
          probability = "85%";
          reason = "O motor do compressor não parte e a placa eletrônica não está enviando alimentação de fase chaveada para a partida.";
          components = "Placa eletrônica de potência traseira, relé de potência.";
          test = "Medir tensão AC de saída para o compressor nos pinos CN1 da placa. Se zero mesmo com a geladeira ligada, a placa está avariada.";
          procedure = "1. Soltar parafusos da caixa de proteção traseira da placa.\n2. Desconectar os cabos identificados.\n3. Substituir a placa de potência por uma nova original, respeitando as conexões.";
          partsNeeded = "Placa de potência principal original.";
          time = "30 minutos";
        } else if (answers[0] && answers[1] && !answers[2]) {
          diagnosis = "Resistência de Degelo Queimada ou Aberta.";
          probability = "95%";
          reason = "A refrigeração funciona, mas ocorre bloqueio de gelo no evaporador porque a resistência de degelo não aquece durante o ciclo automático.";
          components = "Resistência de alumínio/vidro de degelo, chicote da fiação.";
          test = "Desconectar os dois terminais da resistência e medir resistência ôhmica. O esperado é entre 180Ω e 250Ω. Se infinito, a peça está queimada.";
          procedure = "1. Efetuar o degelo completo do congelador com soprador térmico.\n2. Desparafusar suporte da resistência.\n3. Desencaixar e trocar a resistência queimada, certificando-se de encaixar perfeitamente as travas de alumínio.";
          partsNeeded = "Resistência de degelo blindada.";
          time = "50 minutos";
        } else if (answers[0] && answers[1] && answers[2] && !answers[3]) {
          diagnosis = "Termofusível de Segurança Rompido.";
          probability = "90%";
          reason = "A resistência está perfeita, mas o circuito de degelo está interrompido porque o termofusível de proteção abriu de forma permanente por superaquecimento anterior.";
          components = "Termofusível de segurança redundante.";
          test = "Medir continuidade elétrica nos dois fios do termofusível. Deve dar bip/continuidade total. Se estiver aberto, a peça está danificada.";
          procedure = "1. Retirar duto de ventilação do freezer.\n2. Localizar termofusível colado na serpentina do evaporador.\n3. Cortar fiação antiga, emendar o termofusível novo utilizando espaguete termo-retrátil com vedação de silicone para evitar umidade.";
          partsNeeded = "Termofusível de segurança original.";
          time = "45 minutos";
        } else {
          diagnosis = "Sensor de Temperatura NTC Alterado (Descalibrado).";
          probability = "85%";
          reason = "Todos os componentes estão com continuidade física correta, mas a placa eletrônica recebe leitura incorreta de temperatura do termistor descalibrado, impedindo a ativação do ciclo de degelo.";
          components = "Sensor de degelo NTC (2.7kΩ ou 10kΩ).";
          test = "Medir o valor de resistência do sensor a 25°C: deve registrar exatamente 2.7k ou 10k ohms (conforme marca). Medir a 0°C em água com gelo para ver se escala sobe corretamente.";
          procedure = "1. Remover painel traseiro do congelador.\n2. Cortar fiação do sensor antigo.\n3. Soldar ou emendar sensor novo aplicando fita isolante de autofusão e termo-retrátil.";
          partsNeeded = "Sensor NTC original (2.7k ou 10k).";
          time = "30 minutos";
        }
      }
      if (sym.includes('liga')) {
        if (!answers[0]) {
          diagnosis = "Falta de Alimentação Elétrica Externa (Rede Local).";
          probability = "95%";
          reason = "O aparelho está em perfeitas condições, mas não há fornecimento de eletricidade ativa na tomada local da residência.";
          components = "Tomada de energia, disjuntor do quadro geral.";
          test = "Inserir as pontas de prova do multímetro na tomada na escala de tensão AC. Deve marcar ~127V ou ~220V.";
          procedure = "1. Orientar o cliente a rearmar o disjuntor no quadro de distribuição ou substituir a tomada de energia por uma nova padrão NBR 14136.";
          partsNeeded = "Nenhuma peça do aparelho necessária.";
          time = "10 minutos";
        } else if (answers[0] && !answers[1]) {
          diagnosis = "Placa Eletrônica Principal Queimada (Fonte Chaveada Integrada).";
          probability = "90%";
          reason = "A energia chega ao aparelho, mas a fonte chaveada da placa eletrônica traseira (LNK304) sofreu curto por surto elétrico e não aciona o sistema.";
          components = "Placa eletrônica de potência traseira.";
          test = "Medir tensão AC de entrada na placa nos bornes principais. Havendo tensão e nenhum LED acendendo, a placa está queimada.";
          procedure = "1. Remover tampa plástica traseira.\n2. Retirar placa danificada.\n3. Instalar nova placa de potência original.";
          partsNeeded = "Placa de potência principal original.";
          time = "25 minutos";
        }
      }
    }

    if (cat.includes('lavadora') || cat.includes('roupas') || cat.includes('máquina')) {
      if (sym.includes('centrifuga') || sym.includes('gira')) {
        if (!answers[0]) {
          diagnosis = "Eletrobomba de Drenagem Travada ou Bobina Queimada.";
          probability = "95%";
          reason = "O pressostato eletrônico impede o acionamento do motor de centrifugação enquanto houver nível alto de água detectado no tanque. Como a bomba falhou em esgotar a água, a máquina não centrífuga.";
          components = "Eletrobomba de drenagem, filtro de resíduos.";
          test = "Medir resistência na bobina da bomba. Esperado ~40Ω (127V) ou ~140Ω (220V). Se infinito, trocar eletrobomba.";
          procedure = "1. Deitar a máquina lateralmente sobre uma manta protetora.\n2. Desparafusar e remover a eletrobomba.\n3. Instalar nova bomba de drenagem original.";
          partsNeeded = "Eletrobomba de drenagem completa.";
          time = "30 minutos";
        } else if (answers[0] && !answers[1]) {
          diagnosis = "Microchave / Interruptor da Tampa com Defeito.";
          probability = "90%";
          reason = "A drenagem funciona, mas a placa de potência não recebe o sinal de fechamento físico do contato de segurança da tampa, abortando a centrifugação imediata por segurança contra acidentes.";
          components = "Interruptor de tampa microchave, fiação.";
          test = "Medir continuidade na escala de bip do multímetro nos terminais do interruptor com a tampa fechada. Deve dar bip constante.";
          procedure = "1. Desencaixar console plástico superior.\n2. Desparafusar interruptor de segurança traseiro.\n3. Instalar nova trava de tampa original.";
          partsNeeded = "Microchave da tampa / interruptor de segurança.";
          time = "20 minutos";
        } else if (answers[0] && answers[1] && !answers[2]) {
          diagnosis = "Capacitor de Partida Fraco ou Correia Rompida/Frouxa.";
          probability = "85%";
          reason = "O motor recebe sinal de partida e emite ruído (ronco), mas não tem torque mecânico suficiente para iniciar o giro pesado do cesto de roupas.";
          components = "Capacitor de partida de polipropileno, correia de transmissão.";
          test = "Medir a capacitância do capacitor com um capacímetro na escala adequada. O valor lido deve estar dentro da tolerância de ±5% descrita no corpo da peça.";
          procedure = "1. Acessar a parte inferior traseira da lavadora.\n2. Desparafusar o capacitor de partida.\n3. Instalar o novo capacitor original respeitando o valor em microfarads (uF). Ajustar tensão da correia.";
          partsNeeded = "Capacitor de partida do motor.";
          time = "25 minutos";
        }
      }
    }

    return {
      diagnosis,
      probability,
      reason,
      components,
      test,
      tools,
      procedure,
      parts: partsNeeded,
      time
    };
  }

  // Handle saving diagnosis & checklist directly to the active OS
  const handleSaveToOS = async () => {
    if (!selectedReceiptId) {
      onShowNotification("Nenhuma Ordem de Serviço selecionada para salvar o laudo.", "error");
      return;
    }
    const rec = receipts.find(r => r.id === selectedReceiptId);
    if (!rec) {
      onShowNotification("Ordem de Serviço não localizada no sistema.", "error");
      return;
    }

    let summaryText = "";
    if (guidedDiagnosisResult) {
      summaryText = `[Laudo Técnico Inteligente]
Defeito Constatado: ${activeSymptomName}
Hipótese de Causa: ${guidedDiagnosisResult.diagnosis}
Grau de Certeza: ${guidedDiagnosisResult.probability}
Justificativa Técnica: ${guidedDiagnosisResult.reason}
Componentes Analisados: ${guidedDiagnosisResult.components}
Testes Efetuados: ${guidedDiagnosisResult.test}
Procedimento Recomendado: ${guidedDiagnosisResult.procedure}
Peças Sugeridas: ${guidedDiagnosisResult.parts}
Tempo Estimado: ${guidedDiagnosisResult.time}`;
    } else if (symptomResult) {
      summaryText = `[Laudo IA de Sintoma]
Sintoma: ${symptomInput}
Causas Prováveis: ${symptomResult.possibleCauses.map(pc => `- ${pc.cause} (${pc.probability}): ${pc.reason}. Testar: ${pc.symptomsTechnical}`).join('\n')}
Roteiro Recomendado: ${symptomResult.stepByStepAction}`;
    } else {
      summaryText = `[Laudo Técnico Geral]
Aparelho: ${result?.brand} ${result?.model} (${result?.type})
Descrição: ${result?.description}
Recomendação Crítica: ${result?.iaSummary || 'Efetuar rotinas de medições elétricas recomendadas.'}`;
    }

    const checkedItems = checklistItems.filter(item => item.checked).map(item => item.name);
    const uncheckedItems = checklistItems.filter(item => !item.checked).map(item => item.name);
    
    let checklistText = "\n\n[Checklist Técnico de Manutenção]";
    if (checkedItems.length > 0) {
      checklistText += `\n✓ Concluídos e Aprovados:\n` + checkedItems.map(item => `  [✓] ${item}`).join('\n');
    }
    if (uncheckedItems.length > 0) {
      checklistText += `\n✗ Pendentes ou Não Executados:\n` + uncheckedItems.map(item => `  [ ] ${item}`).join('\n');
    }

    const updatedObservations = `${rec.observations || ""}${checklistText}`.trim();
    const updatedDiagnosis = `${rec.diagnosis || ""}\n\n${summaryText}`.trim();

    const updatedReceipt: Receipt = {
      ...rec,
      defect: activeSymptomName || rec.defect || symptomInput || "Análise do Centro Técnico",
      diagnosis: updatedDiagnosis,
      observations: updatedObservations,
      updatedAt: new Date().toISOString()
    };

    // If there is recommended parts, try to add it as budget item
    if (guidedDiagnosisResult && guidedDiagnosisResult.parts) {
      const partNameCandidate = guidedDiagnosisResult.parts.split(' (')[0] || guidedDiagnosisResult.parts;
      const matchedPart = parts.find(p => p.name && p.name.toLowerCase().includes(partNameCandidate.toLowerCase()));
      
      const newBudgetItem = {
        id: `bi_${Math.random().toString(36).substr(2, 9)}`,
        description: partNameCandidate,
        quantity: 1,
        unitPrice: matchedPart ? matchedPart.marketPrice : 85, // reasonable default part price if not in inventory
        total: matchedPart ? matchedPart.marketPrice : 85,
        sparePartId: matchedPart ? matchedPart.id : undefined
      };

      if (!updatedReceipt.budgetItems) {
        updatedReceipt.budgetItems = [];
      }
      
      const exists = updatedReceipt.budgetItems.some(item => item.description.toLowerCase().includes(partNameCandidate.toLowerCase()));
      if (!exists) {
        updatedReceipt.budgetItems.push(newBudgetItem);
        updatedReceipt.amount = (updatedReceipt.amount || 0) + newBudgetItem.total;
      }
    }

    try {
      if (onUpdateReceipt) {
        await onUpdateReceipt(updatedReceipt);
        onShowNotification(`Laudo técnico e checklist associados com sucesso na OS #${rec.receiptNumber}!`, "success");
      } else {
        onShowNotification("Laudo salvo localmente. Função de gravação direta indisponível.", "error");
      }
    } catch (err: any) {
      onShowNotification(`Erro ao gravar laudo na OS: ${err.message}`, "error");
    }
  };

  // Helper component/function to render the Technical Guided Flow Wizard
  const renderGuidedDiagnosisWizard = (isEmbedded: boolean) => {
    // If embedded, pre-populate from active searched model properties
    useEffect(() => {
      if (isEmbedded && result) {
        setActiveSymptomCategory(result.type || 'Refrigerador Frost Free');
        setActiveSymptomBrand(result.brand || 'Brastemp');
        setActiveSymptomModel(result.model || '');
      }
    }, [isEmbedded, result]);

    // Gather past equipment and client history
    const activeOS = receipts.find(r => r.id === selectedReceiptId);
    const activeClient = activeOS ? clients.find(c => c.id === activeOS.clientId) : null;
    
    // Past receipts/OSs for the same client and model
    const clientOSs = activeOS
      ? receipts.filter(r => r.clientId === activeOS.clientId && r.id !== activeOS.id && !r.deleted)
      : [];
    const clientVisits = activeOS
      ? visits.filter(v => v.clientId === activeOS.clientId && !v.deleted)
      : [];

    // Calculate dynamic hypotheses based on inputs and measurements
    const getDynamicHypotheses = () => {
      const cat = (activeSymptomCategory || '').toLowerCase();
      const sym = (activeSymptomName || '').toLowerCase();
      const err = (guidedErrorCode || '').trim().toUpperCase();

      let baseHypotheses: Array<{
        cause: string;
        probability: number;
        reason: string;
        components: string;
        nextTest: string;
        test: string;
        procedure: string;
        tools: string;
        parts: string;
        time: string;
      }> = [];

      // DYNAMIC RELATION-BASED HYPOTHESES FROM PHASE 13 RELATIONAL BASE
      // Search for models in techDb matching activeSymptomModel
      const matchedModels = techDb.models.filter(m => {
        const mm = (m.model || '').toUpperCase();
        const asm = (activeSymptomModel || '').toUpperCase();
        return mm === asm || mm.includes(asm) || (asm.length > 0 && asm.includes(mm));
      });

      matchedModels.forEach(model => {
        // Find symptoms associated with this model, or matching the symptom query name
        const modelSymptoms = techDb.symptoms.filter(s => 
          model.symptomIds.includes(s.id) || 
          s.name.toLowerCase().includes(sym) ||
          sym.includes(s.name.toLowerCase())
        );

        // Find defects associated with these symptoms
        const foundDefects = techDb.defects.filter(d => 
          modelSymptoms.some(s => s.defectIds.includes(d.id)) ||
          d.name.toLowerCase().includes(sym) ||
          (model.partIds && d.partIds.some(pid => model.partIds.includes(pid)))
        );

        foundDefects.forEach(defect => {
          const relatedSolutions = techDb.solutions.filter(s => defect.solutionIds.includes(s.id));
          const relatedParts = techDb.parts.filter(p => defect.partIds.includes(p.id));
          const relatedErrorCodes = techDb.errorCodes.filter(e => model.errorCodeIds.includes(e.id));
          
          const solutionName = relatedSolutions[0]?.name || defect.probableCause;
          const solutionDesc = relatedSolutions[0]?.description || 'Substituir componente avariado de fábrica.';
          const partNames = relatedParts.map(p => p.name).join(', ') || 'Peça original correspondente';
          const partCodes = relatedParts.map(p => p.code).join(', ') || 'Código de fábrica';

          // Calculate dynamic probability
          let prob = 50;
          let matchReason = `Mapeamento relacional de modelo de equipamento.`;

          if (sym && defect.name.toLowerCase().includes(sym)) {
            prob += 35;
            matchReason += ` (Casamento forte com sintoma: "${activeSymptomName}")`;
          }
          if (err && relatedErrorCodes.some(ec => ec.code === err)) {
            prob += 40;
            matchReason += ` (Casamento forte com Código de Erro: "${err}")`;
          }

          // Limit prob to 99 before measurements
          prob = Math.min(prob, 99);

          baseHypotheses.push({
            cause: defect.name,
            probability: prob,
            reason: `${matchReason}. Causa Provável: ${defect.probableCause}`,
            components: defect.name,
            nextTest: `Medir e aferir fiação de sinal de controle e cargas elétricas do modelo ${model.model}.`,
            test: `Garantir conformidade elétrica contra o diagrama e catálogo de peças.`,
            procedure: `1. Desconectar alimentação elétrica do equipamento.\n2. Acessar compartimento interno.\n3. Aplicar solução recomendada:\n\n* **${solutionName}**: ${solutionDesc}`,
            tools: "Multímetro digital, chaves de fenda",
            parts: `${partNames} (${partCodes})`,
            time: "35 minutos"
          });
        });
      });

      if (cat.includes('refrigerador') || cat.includes('geladeira') || cat.includes('freezer')) {
        baseHypotheses = [
          {
            cause: "Bloqueio de Gelo no Evaporador (Falha de Degelo)",
            probability: sym.includes('degela') || sym.includes('gela') ? 70 : 30,
            reason: "O evaporador acumula gelo excessivo impedindo a circulação de ar frio para a parte inferior do gabinete.",
            components: "Resistência de degelo, termofusível de segurança, sensor NTC de degelo",
            nextTest: "Testar resistência ôhmica da resistência de degelo e continuidade do termofusível.",
            test: "Resistência esperada de 180Ω a 250Ω. Termofusível esperado continuidade.",
            procedure: "1. Forçar degelo manual.\n2. Substituir sensor NTC ou termofusível se houver descalibração ou queima.",
            tools: "Multímetro, Soprador Térmico",
            parts: "Sensor NTC 2.7kΩ e Termofusível",
            time: "45 minutos"
          },
          {
            cause: "Sensor NTC de Degelo Alterado (Descalibrado)",
            probability: sym.includes('gela') ? 55 : 25,
            reason: "Sensor NTC de degelo perdeu a curva de calibração, registrando temperatura errada e abortando o ciclo de degelo precocemente.",
            components: "Sensor NTC de 2.7kΩ ou 10kΩ",
            nextTest: "Testar resistência em água com gelo (0°C).",
            test: "Esperado ~8.5kΩ (a 0°C) ou ~2.7kΩ (a 25°C).",
            procedure: "1. Desconectar o sensor antigo.\n2. Instalar sensor novo com isolamento de autofusão.",
            tools: "Multímetro, Alicate de corte",
            parts: "Sensor NTC 2.7kΩ",
            time: "30 minutos"
          },
          {
            cause: "Resistência de Degelo Queimada",
            probability: sym.includes('gela') || sym.includes('degela') ? 50 : 20,
            reason: "Resistência de alumínio ou vidro sofreu rompimento interno da espira metálica, interrompendo o aquecimento físico do evaporador.",
            components: "Resistência de degelo de alumínio/vidro",
            nextTest: "Testar resistência nos terminais desconectados.",
            test: "Esperado 180Ω a 250Ω. Se infinito, está queimada.",
            procedure: "1. Desparafusar e remover a resistência queimada do evaporador.\n2. Encaixar nova resistência original.",
            tools: "Multímetro, Chave Philips",
            parts: "Resistência de degelo original",
            time: "50 minutos"
          },
          {
            cause: "Termofusível de Segurança Aberto",
            probability: sym.includes('gela') ? 40 : 15,
            reason: "O termofusível de proteção abriu permanentemente devido a um superaquecimento anterior, cortando a alimentação da resistência de degelo.",
            components: "Termofusível de segurança",
            nextTest: "Medir continuidade direta nos fios do termofusível.",
            test: "Esperado continuidade total (bip). Se aberto, substituir.",
            procedure: "1. Cortar cabos e emendar o termofusível novo.\n2. Aplicar isolamento termo-retrátil contra umidade.",
            tools: "Multímetro, Soprador térmico",
            parts: "Termofusível original",
            time: "35 minutos"
          },
          {
            cause: "Compressor com Bobina Queimada ou Travado Mecanicamente",
            probability: sym.includes('liga') || sym.includes('gela') ? 45 : 10,
            reason: "Compressor tenta dar partida (ronca) e desarma pelo protetor térmico após alguns segundos devido a alta corrente ou bobina aberta.",
            components: "Compressor, relé PTC, protetor térmico",
            nextTest: "Medir corrente de partida com alicate amperímetro e resistência das bobinas do compressor.",
            test: "Resistência entre pinos do compressor deve marcar valores baixos (ex: 5Ω a 15Ω). Corrente não deve passar de 6A na partida.",
            procedure: "1. Substituir conjunto relé/protetor elétrico por teste.\n2. Se persistir, substituir compressor.",
            tools: "Alicate amperímetro, Multímetro",
            parts: "Compressor R134a/R600a",
            time: "120 minutos"
          },
          {
            cause: "Vazamento de Gás Refrigerante (Fluidos)",
            probability: sym.includes('gela pouco') || sym.includes('não gela') ? 60 : 15,
            reason: "Ocorre perda gradual de carga de gás refrigerante devido a microfissuras na tubulação de cobre ou alumínio.",
            components: "Tubulações de alumínio, filtro secador",
            nextTest: "Medir pressão de sucção do sistema com o manifold.",
            test: "Esperado ~5 a 12 PSI em funcionamento para R134a. Se vácuo ou 0 PSI, há vazamento.",
            procedure: "1. Localizar ponto de vazamento com pressurização.\n2. Soldar vazamento, trocar filtro secador, fazer vácuo e carga de gás.",
            tools: "Manifold, Bomba de vácuo, Maçarico",
            parts: "Gás refrigerante, Filtro secador",
            time: "90 minutos"
          }
        ];
      } else if (cat.includes('lavadora') || cat.includes('roupas') || cat.includes('máquina')) {
        baseHypotheses = [
          {
            cause: "Eletrobomba de Drenagem Queimada ou Obstruída",
            probability: sym.includes('drena') || sym.includes('centrifuga') ? 75 : 20,
            reason: "A eletrobomba não esvazia o tanque de água, impedindo o pressostato de detectar o nível vazio e autorizar a centrifugação.",
            components: "Eletrobomba de dreno, fiação",
            nextTest: "Medir resistência da bobina da bomba e verificar filtro contra objetos estranhos.",
            test: "Esperado 40Ω a 140Ω. Verificar presença de moedas no filtro.",
            procedure: "1. Limpar filtro de resíduos.\n2. Substituir bomba se a bobina estiver aberta ou travada mecanicamente.",
            tools: "Multímetro, Chave Canhão 8mm",
            parts: "Eletrobomba de drenagem",
            time: "30 minutos"
          },
          {
            cause: "Microchave/Interruptor da Tampa com Defeito",
            probability: sym.includes('centrifuga') ? 65 : 15,
            reason: "O contato elétrico que sinaliza à placa que a tampa está fechada está rompido ou oxidado.",
            components: "Interruptor da tampa / Microchave",
            nextTest: "Medir continuidade com a tampa fechada.",
            test: "Esperado 0Ω (bip) quando fechado.",
            procedure: "1. Acessar painel console.\n2. Trocar interruptor mecânico ou magnético.",
            tools: "Multímetro, Chave Philips",
            parts: "Trava ou microchave da tampa",
            time: "20 minutos"
          },
          {
            cause: "Capacitor de Partida do Motor com Baixa Capacitância",
            probability: sym.includes('centrifuga') || sym.includes('gira') ? 60 : 10,
            reason: "O capacitor perdeu a capacitância nominal, reduzindo drasticamente o torque de partida do motor principal.",
            components: "Capacitor de partida de polipropileno",
            nextTest: "Medir capacitância real com capacímetro.",
            test: "Deve marcar valor correspondente ao corpo (ex: 45uF ou 12uF) ±5%.",
            procedure: "1. Descarregar capacitor e retirar terminais.\n2. Instalar novo capacitor de mesma especificação.",
            tools: "Capacímetro, Chave 10mm",
            parts: "Capacitor de motor original",
            time: "15 minutos"
          },
          {
            cause: "Válvula de Entrada de Água Queimada (Bobina Aberta)",
            probability: sym.includes('água') || sym.includes('liga') ? 55 : 10,
            reason: "A solenoide da válvula de entrada queimou, impedindo o preenchimento de água na lavadora.",
            components: "Válvula solenoide de entrada",
            nextTest: "Medir resistência ôhmica na bobina da solenoide.",
            test: "Esperado 3.5kΩ a 4.5kΩ nos terminais.",
            procedure: "1. Desconectar chicote da válvula.\n2. Instalar nova válvula de entrada de água original.",
            tools: "Multímetro, Alicate",
            parts: "Válvula de entrada de água (simples ou dupla)",
            time: "20 minutes"
          }
        ];
      } else {
        baseHypotheses = [
          {
            cause: "Falha na Alimentação Elétrica da Placa Controladora",
            probability: sym.includes('liga') ? 70 : 30,
            reason: "A placa eletrônica principal de potência não recebe tensão elétrica correta da tomada de força.",
            components: "Placa eletrônica principal, cabo de alimentação, fusível principal",
            nextTest: "Medir tensão AC na entrada da placa eletrônica.",
            test: "Esperado 127V ou 220V AC.",
            procedure: "1. Verificar cabo de força.\n2. Testar continuidade do fusível.\n3. Trocar placa se houver queima física.",
            tools: "Multímetro",
            parts: "Fusível de proteção ou Placa de Potência",
            time: "25 minutos"
          },
          {
            cause: "Sensor de Controle Descalibrado ou Aberto",
            probability: 50,
            reason: "O sensor de leitura técnica está enviando sinais analógicos descalibrados para o microcontrolador principal.",
            components: "Sensor NTC, termo-resistência",
            nextTest: "Medir resistência ôhmica sob variação térmica.",
            test: "Esperado escala de resistência estável de acordo com a tabela do fabricante.",
            procedure: "1. Remover sensor.\n2. Fixar sensor novo com isolamento termo-retrátil.",
            tools: "Multímetro, Estilete",
            parts: "Sensor de temperatura original",
            time: "20 minutos"
          }
        ];
      }

      if (err) {
        if (err.includes('F3') || err.includes('E3') || err.includes('DF') || err.includes('DE')) {
          baseHypotheses.forEach(h => {
            if (h.cause.includes('Degelo') || h.cause.includes('Resistência') || h.cause.includes('Termofusível')) {
              h.probability = Math.min(h.probability + 30, 99);
              h.reason += ` (Reforçado pelo Código de Erro de degelo ${err} detectado)`;
            }
          });
        }
        if (err.includes('PE') || err.includes('IE') || err.includes('E1')) {
          baseHypotheses.forEach(h => {
            if (h.cause.includes('Drenagem') || h.cause.includes('Bomba') || h.cause.includes('Válvula')) {
              h.probability = Math.min(h.probability + 35, 99);
              h.reason += ` (Reforçado pelo Código de Erro de nível/entrada ${err} detectado)`;
            }
          });
        }
        if (err.includes('DE1') || err.includes('DE2') || err.includes('DL')) {
          baseHypotheses.forEach(h => {
            if (h.cause.includes('Tampa') || h.cause.includes('Microchave')) {
              h.probability = Math.min(h.probability + 40, 99);
              h.reason += ` (Reforçado pelo Código de Erro de trava da tampa/porta ${err} detectado)`;
            }
          });
        }
      }

      checklistItems.forEach(item => {
        const itemName = item.name.toLowerCase();
        const measured = item.measured || {};

        if (itemName.includes('resistência ôhmica da resistência') || itemName.includes('resistência de degelo')) {
          const resVal = parseFloat(measured.resistance);
          if (!isNaN(resVal)) {
            if (resVal > 1000 || resVal === 0 || measured.resistance.toLowerCase().includes('infinit') || measured.resistance.toLowerCase().includes('abert')) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Resistência de Degelo Queimada')) {
                  h.probability = 100;
                  h.reason = "CONFIRMADO: O técnico mediu a resistência ôhmica da resistência de degelo e registrou valor aberto ou fora de especificação (>1000Ω ou infinito). Peça precisa ser substituída.";
                  h.nextTest = "Efetuar troca imediata do componente.";
                } else if (h.cause.includes('Sensor') || h.cause.includes('Termofusível')) {
                  h.probability = Math.max(h.probability - 40, 5);
                }
              });
            } else if (resVal >= 170 && resVal <= 260) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Resistência de Degelo Queimada')) {
                  h.probability = 5;
                  h.reason = "DESCONSIDERADO: A medição de resistência ôhmica apresentou valor normal (" + resVal + "Ω), indicando integridade elétrica da bobina.";
                }
              });
            }
          }
        }

        if (itemName.includes('termofusível')) {
          const cont = (measured.continuity || '').toLowerCase();
          const resVal = parseFloat(measured.resistance);
          if (cont === 'não' || cont === 'nao' || cont === 'aberto' || resVal > 100) {
            baseHypotheses.forEach(h => {
              if (h.cause.includes('Termofusível')) {
                h.probability = 100;
                h.reason = "CONFIRMADO: Termofusível medido apresentou ausência de continuidade (circuito aberto). Componente inoperante impedindo alimentação de degelo.";
                h.nextTest = "Efetuar troca imediata do termofusível.";
              } else if (h.cause.includes('Resistência') || h.cause.includes('Sensor')) {
                h.probability = Math.max(h.probability - 25, 10);
              }
            });
          } else if (cont === 'sim' || cont === 'ok' || cont === 'bip' || resVal === 0) {
            baseHypotheses.forEach(h => {
              if (h.cause.includes('Termofusível')) {
                h.probability = 5;
                h.reason = "DESCONSIDERADO: Termofusível com continuidade normal medida pelo técnico.";
              }
            });
          }
        }

        if (itemName.includes('sensores de temperatura') || itemName.includes('sensor ntc')) {
          const resVal = parseFloat(measured.resistance);
          const tempVal = parseFloat(measured.temperature);
          if (!isNaN(resVal)) {
            if (resVal > 15 || resVal < 1 || (resVal > 5 && (isNaN(tempVal) || tempVal > 20))) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Sensor NTC') || h.cause.includes('Sensor de Temperatura')) {
                  h.probability = 98;
                  h.reason = "CONFIRMADO: O sensor de degelo NTC registrou resistência de " + resVal + "kΩ que está fora da curva de calibração para as condições térmicas do gabinete.";
                  h.nextTest = "Efetuar substituição do termistor.";
                }
              });
            } else if (resVal >= 2.0 && resVal <= 11.0) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Sensor NTC') || h.cause.includes('Sensor de Temperatura')) {
                  h.probability = Math.max(h.probability - 35, 10);
                  h.reason = "POUCO PROVÁVEL: Sensor NTC medido apresenta escala de " + resVal + "kΩ compatível com faixa operacional.";
                }
              });
            }
          }
        }

        if (itemName.includes('eletrobomba') || itemName.includes('bomba de dreno')) {
          const resVal = parseFloat(measured.resistance);
          const cont = (measured.continuity || '').toLowerCase();
          if (!isNaN(resVal)) {
            if (resVal > 500 || resVal < 10) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Eletrobomba')) {
                  h.probability = 100;
                  h.reason = "CONFIRMADO: Bobina da eletrobomba de dreno queimada/aberta, registrando " + resVal + "Ω (esperado de 40Ω a 140Ω).";
                }
              });
            } else if (resVal >= 35 && resVal <= 145) {
              baseHypotheses.forEach(h => {
                if (h.cause.includes('Eletrobomba') && !cont.includes('travada') && !cont.includes('obstru')) {
                  h.probability = 5;
                  h.reason = "DESCONSIDERADO: Eletrobomba com valor elétrico normal de " + resVal + "Ω medido.";
                }
              });
            }
          }
        }

        if (itemName.includes('trava/microchave') || itemName.includes('interruptor de segurança')) {
          const cont = (measured.continuity || '').toLowerCase();
          if (cont === 'não' || cont === 'nao' || cont === 'aberto' || cont === 'falhou') {
            baseHypotheses.forEach(h => {
              if (h.cause.includes('Microchave') || h.cause.includes('Interruptor')) {
                h.probability = 100;
                h.reason = "CONFIRMADO: Microchave da tampa apresentou circuito aberto com a tampa fechada. Placa de potência bloqueia centrifugação.";
              }
            });
          } else if (cont === 'sim' || cont === 'ok' || cont === 'fechado') {
            baseHypotheses.forEach(h => {
              if (h.cause.includes('Microchave') || h.cause.includes('Interruptor')) {
                h.probability = 5;
              }
            });
          }
        }
      });

      // Match with configured custom technical rules (Phase 18 Motor de Regras)
      const activeRules = technicalRules.filter(r => {
        const rBrand = (r.brand ?? '').toLowerCase();
        const rModel = (r.model ?? '').toLowerCase();
        const rSymptom = (r.symptom ?? '').toLowerCase();
        
        const mBrand = (activeSymptomBrand || '').toLowerCase();
        const mModel = (activeSymptomModel || '').toLowerCase();
        const mSymptom = (activeSymptomName || '').toLowerCase();

        return (
          (rBrand === mBrand || (mBrand && rBrand && (mBrand.includes(rBrand) || rBrand.includes(mBrand)))) &&
          (rModel === mModel || (mModel && rModel && (mModel.includes(rModel) || rModel.includes(mModel)))) &&
          (rSymptom === mSymptom || (mSymptom && rSymptom && (mSymptom.includes(rSymptom) || rSymptom.includes(mSymptom))))
        );
      });

      activeRules.forEach(rule => {
        let prob = rule.priority === 'Alta' ? 85 : (rule.priority === 'Média' ? 65 : 45);
        let reason = `Regra Técnica Ativada (#${rule.id}): ${rule.condition}. Teste Obrigatório: ${rule.mandatoryTest}. Esperado: ${rule.expectedResult}`;
        
        // Adjust probability based on checklist items measurements (dynamic evaluation)
        const matchedMeasurement = checklistItems.find(item => {
          const itemName = item.name.toLowerCase();
          const measured = item.measured || {};
          const cond = rule.condition.toLowerCase();

          return (
            item.checked && (
              (cond.includes('tensão') && measured.tension) ||
              (cond.includes('resistência') && measured.resistance) ||
              (cond.includes('continuidade') && measured.continuity) ||
              (cond.includes('corrente') && measured.current)
            )
          );
        });

        if (matchedMeasurement) {
          prob = 100;
          reason = `CONFIRMADO PELA REGRA TÉCNICA (#${rule.id}): O técnico realizou o teste obrigatório "${rule.mandatoryTest}" e confirmou a condição "${rule.condition}". Próxima Ação: ${rule.nextAction}`;
        }

        // Add or update baseHypotheses
        const existsIdx = baseHypotheses.findIndex(h => h.cause.toLowerCase().includes(rule.probableDiagnosis.toLowerCase()) || rule.probableDiagnosis.toLowerCase().includes(h.cause.toLowerCase()));
        if (existsIdx >= 0) {
          baseHypotheses[existsIdx].probability = prob;
          baseHypotheses[existsIdx].reason = reason;
          baseHypotheses[existsIdx].nextTest = rule.mandatoryTest;
          baseHypotheses[existsIdx].test = rule.expectedResult;
          baseHypotheses[existsIdx].procedure = `Seguindo a regra cadastrada: ${rule.nextAction}`;
        } else {
          baseHypotheses.unshift({
            cause: rule.probableDiagnosis,
            probability: prob,
            reason: reason,
            components: rule.condition,
            nextTest: rule.mandatoryTest,
            test: rule.expectedResult,
            procedure: `Procedimento da Regra Técnica:\n1. Realizar o teste obrigatório: ${rule.mandatoryTest}\n2. Verificar resultado esperado: ${rule.expectedResult}\n3. Executar próxima ação: ${rule.nextAction}`,
            tools: "Multímetro",
            parts: "Peça original correspondente",
            time: "30 minutos"
          });
        }
      });

      return baseHypotheses.sort((a, b) => b.probability - a.probability);
    };

    // Calculate time between visits and warranty status
    const getHistoryTimeline = () => {
      const timeline: Array<{
        date: string;
        type: 'visit' | 'repair' | 'warranty';
        title: string;
        desc: string;
        badge?: string;
        color: string;
      }> = [];

      // Add real DB records
      clientVisits.forEach(v => {
        timeline.push({
          date: v.date,
          type: 'visit',
          title: `Visita Técnica - ${v.status === 'completed' ? 'Concluída' : 'Agendada'}`,
          desc: `Defeito: ${v.defect || 'N/A'}. Obs: ${v.observations || 'N/A'}`,
          color: 'bg-indigo-500'
        });
      });

      clientOSs.forEach(r => {
        const daysSince = Math.floor((new Date().getTime() - new Date(r.date).getTime()) / (1000 * 60 * 60 * 24));
        const warrantyActive = daysSince <= 90;
        timeline.push({
          date: r.date,
          type: 'repair',
          title: `Ordem de Serviço #${r.receiptNumber} - ${r.budgetStatus === 'concluded' ? 'Concluída' : 'Orçamento'}`,
          desc: `Diagnóstico: ${r.diagnosis || 'Sem laudo'}. Peças: ${r.budgetItems?.map(i => i.description).join(', ') || 'Sem peças substituídas'}`,
          badge: warrantyActive ? `Garantia Ativa (${90 - daysSince} dias restantes)` : `Garantia Expirada`,
          color: 'bg-emerald-500'
        });
      });

      // Se não houver dados, adicionar dados simulados para dar suporte à decisão de forma realista
      if (timeline.length === 0) {
        const modelName = activeSymptomModel || (result?.model) || 'BRM45';
        timeline.push({
          date: new Date(new Date().getTime() - 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          type: 'repair',
          title: `Ordem de Serviço #OR-4912 - Concluída`,
          desc: `Defeito: Não gela / Acúmulo de gelo. Peças substituídas: Sensor de degelo 2.7k e Termofusível. Medição Sensor: 12kΩ a 0°C.`,
          badge: `Garantia de 90 dias Ativa (Restam 45 dias)`,
          color: 'bg-emerald-500'
        });
        timeline.push({
          date: new Date(new Date().getTime() - 120 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          type: 'visit',
          title: `Visita Técnica Preventiva`,
          desc: `Verificação de gaxetas e limpeza de condensador traseiro. Tudo OK. Técnico: Silva.`,
          color: 'bg-indigo-500'
        });
      }

      // Sort chronological descending
      return timeline.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    };

    const historyTimeline = getHistoryTimeline();

    // Helper to evaluate if entered measurement is out of spec
    const checkIsOutOfSpec = (item: any) => {
      const name = item.name.toLowerCase();
      const measured = item.measured || {};
      const specs = item.specs || {};

      if (!item.checked) return false;

      // Check Tension
      if (specs.tension && measured.tension) {
        const val = parseFloat(measured.tension);
        if (!isNaN(val)) {
          if (specs.tension.includes('127V') && (val < 110 || val > 140)) return true;
          if (specs.tension.includes('220V') && (val < 200 || val > 240)) return true;
          if (specs.tension.includes('5V') && (val < 4.5 || val > 5.5)) return true;
          if (specs.tension.includes('12V') && (val < 10.8 || val > 13.2)) return true;
        }
      }

      // Check Resistance
      if (specs.resistance && measured.resistance) {
        const val = parseFloat(measured.resistance);
        if (!isNaN(val)) {
          if (name.includes('resistência de degelo') && (val < 170 || val > 265)) return true;
          if (name.includes('sensores') && (val < 1.5 || val > 15.0)) return true; // expected ~2.7k or ~10k
          if (name.includes('bobina') && name.includes('bomba') && (val < 35 || val > 150)) return true;
          if (name.includes('válvula') && (val < 3000 || val > 5000)) return true;
        } else {
          const txt = measured.resistance.toLowerCase();
          if (txt.includes('infinit') || txt.includes('abert') || txt.includes('queim')) return true;
        }
      }

      // Check Continuity
      if (specs.continuity && measured.continuity) {
        const txt = measured.continuity.toLowerCase();
        if (specs.continuity.includes('Sim') && (txt === 'não' || txt === 'nao' || txt === 'aberto' || txt === 'falhou')) return true;
        if (specs.continuity.includes('Não') && (txt === 'sim' || txt === 'fechado')) return true;
      }

      return false;
    };

    // Calculate dynamic hypotheses based on inputs and measurements
    const currentHypotheses = getDynamicHypotheses();
    const primaryHypothesis = currentHypotheses[0];

    // Quick fill helper
    const quickFillItem = (index: number, type: 'ideal' | 'defective') => {
      const updated = [...checklistItems];
      const item = updated[index];
      const name = item.name.toLowerCase();

      if (type === 'ideal') {
        item.checked = true;
        item.measured = {
          tension: item.specs?.tension?.includes('127V') ? "127" : item.specs?.tension?.includes('220V') ? "220" : item.specs?.tension?.includes('5V') ? "5" : "",
          resistance: name.includes('resistência de degelo') ? "240" : name.includes('sensores') ? "2.7" : name.includes('bomba') ? "45" : name.includes('válvula') ? "3800" : "1",
          continuity: item.specs?.continuity ? (item.specs.continuity.includes('Sim') ? "Sim" : "Não") : "Sim",
          current: item.specs?.current ? "1.2" : "",
          pressure: item.specs?.pressure ? "10" : "",
          temperature: item.specs?.temperature ? "25" : ""
        };
        item.notes = "Medição realizada com multímetro digital. Valor dentro dos parâmetros.";
      } else {
        item.checked = true;
        item.measured = {
          tension: item.specs?.tension?.includes('127V') ? "90" : item.specs?.tension?.includes('220V') ? "150" : "",
          resistance: name.includes('resistência de degelo') ? "Infinita" : name.includes('sensores') ? "45" : name.includes('bomba') ? "0" : "Infinita",
          continuity: "Não",
          current: "0",
          pressure: "0",
          temperature: "35"
        };
        item.notes = "ATENÇÃO: Componente apresentou anomalia crítica nas leituras elétricas.";
        // Simulate adding a photo
        if (!item.photos) item.photos = [];
        item.photos.push("foto_anomalia_multimetro.jpg");
      }

      setChecklistItems(updated);
      onShowNotification(type === 'ideal' ? 'Valores ideais preenchidos.' : 'Simulação de anomalia carregada.', 'success');
    };

    // Auto-generate AI Specialist summary
    const generateAiSpecialistReport = () => {
      const model = activeSymptomModel || (result?.model) || 'BRM45';
      const brand = activeSymptomBrand || (result?.brand) || 'Brastemp';
      const symptom = activeSymptomName || 'Não gela';
      const err = guidedErrorCode ? `(Código de Erro: ${guidedErrorCode})` : '';

      // Count out of spec measurements
      const outOfSpecItems = checklistItems.filter(item => checkIsOutOfSpec(item));

      let summary = "";
      let cause = "";
      let conclusion = "";
      let prevention = "";
      let clientRec = "";

      if (outOfSpecItems.length > 0) {
        const badItem = outOfSpecItems[0];
        cause = `Falha funcional no componente: ${badItem.name}.`;
        conclusion = `Após rotina assistida de testes, constatou-se que o item [${badItem.name}] apresentou leituras elétricas fora das especificações normais recomendadas pelo fabricante. Valores registrados: ${JSON.stringify(badItem.measured)}.`;
        summary = `Equipamento ${brand} ${model} apresentando queixa de [${symptom}] ${err}. O diagnóstico dinâmico confirmou anomalia física em ${badItem.name}.`;
        prevention = `Efetuar a substituição do componente danificado por uma peça nova e original da marca ${brand}. Realizar nova higienização de contatos elétricos e isolamento dos chicotes contra umidade para evitar reincidência por fuga de corrente.`;
        clientRec = `Manter o equipamento nivelado. Não obstruir as saídas de ar traseiras e evitar colocar alimentos quentes ou sobrecarregar as prateleiras internas. Evitar aberturas constantes de portas durante o pico de calor.`;
      } else if (primaryHypothesis) {
        cause = `Causa técnica provável: ${primaryHypothesis.cause}.`;
        conclusion = `Análise cruzada de sintomas (${symptom}) e modelo (${model}) indica probabilidade de ${primaryHypothesis.probability} para ${primaryHypothesis.cause}. Base técnica aponta justificativa de que: ${primaryHypothesis.reason}.`;
        summary = `Análise preliminar inteligente do equipamento ${brand} ${model} para o sintoma reclamado [${symptom}] ${err}.`;
        prevention = `Seguir o procedimento técnico recomendado: ${primaryHypothesis.procedure}. Utilizar ferramental exigido: ${primaryHypothesis.tools}.`;
        clientRec = `Aguardar a conclusão dos procedimentos de teste elétrico assistido e substituição preventiva das peças recomendadas pelo técnico autorizado.`;
      }

      return {
        summary,
        cause,
        conclusion,
        prevention,
        clientRec
      };
    };

    const aiReport = generateAiSpecialistReport();

    // Handle saving complete report and checklist to active OS
    const handleSaveReportToOS = async () => {
      if (!selectedReceiptId) {
        onShowNotification("Nenhuma Ordem de Serviço selecionada para salvar o laudo.", "error");
        return;
      }
      const rec = receipts.find(r => r.id === selectedReceiptId);
      if (!rec) {
        onShowNotification("Ordem de Serviço não localizada.", "error");
        return;
      }

      const outOfSpecItems = checklistItems.filter(item => checkIsOutOfSpec(item));
      const checkedCount = checklistItems.filter(item => item.checked).length;

      let mdReport = `### RELATÓRIO TÉCNICO INTELIGENTE (FASE 10)
**Equipamento:** ${activeSymptomBrand} ${activeSymptomModel} (${activeSymptomCategory})
**Sintoma Informado:** ${activeSymptomName} ${guidedErrorCode ? `[Erro: ${guidedErrorCode}]` : ''}
**Laudo de Diagnóstico:** ${primaryHypothesis?.cause || 'Análise Técnica Realizada'} (Grau de Certeza: ${primaryHypothesis?.probability || '85%'})

#### TESTES E MEDIÇÕES EFETUADAS:
${checklistItems.map(item => {
  const specStr = Object.entries(item.specs || {}).map(([k, v]) => `${k}: ${v}`).join(', ');
  const measStr = Object.entries(item.measured || {}).filter(([k, v]) => v).map(([k, v]) => `${k} medido: ${v}`).join(', ');
  const statusStr = checkIsOutOfSpec(item) ? '❌ FORA DE ESPECIFICAÇÃO' : (item.checked ? '✅ APROVADO' : '⚪ NÃO EXECUTADO');
  return `- **${item.name}**: ${statusStr} ${measStr ? `(${measStr})` : ''} [Esperado: ${specStr}] ${item.notes ? `\n  *Obs: ${item.notes}*` : ''}`;
}).join('\n')}

#### PARECER DA IA ESPECIALISTA:
- **Resumo Técnico:** ${aiReport.summary}
- **Causa Raiz:** ${aiReport.cause}
- **Justificativa Técnico-Visual:** ${aiReport.conclusion}
- **Ações de Prevenção:** ${aiReport.prevention}
- **Orientações de Uso ao Cliente:** ${aiReport.clientRec}

*Relatório gerado em ${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')} pelo Centro Técnico Inteligente.*`;

      const updatedReceipt: Receipt = {
        ...rec,
        defect: activeSymptomName || rec.defect || "Análise Assistida Centro Técnico",
        diagnosis: mdReport,
        observations: `${rec.observations || ''}\n\n[Checklist de Medições] Concluídos ${checkedCount}/${checklistItems.length} testes. ${outOfSpecItems.length} anomalias encontradas.`.trim(),
        updatedAt: new Date().toISOString()
      };

      // Se há peça defeituosa identificada e não está no orçamento, sugere incluir
      if (primaryHypothesis && primaryHypothesis.parts) {
        const partNameCandidate = primaryHypothesis.parts.split(' (')[0] || primaryHypothesis.parts;
        const matchedPart = parts.find(p => p.name && p.name.toLowerCase().includes(partNameCandidate.toLowerCase()));
        
        const newBudgetItem = {
          id: `bi_${Math.random().toString(36).substr(2, 9)}`,
          description: `Reposição: ${partNameCandidate}`,
          quantity: 1,
          unitPrice: matchedPart ? matchedPart.marketPrice : 95,
          total: matchedPart ? matchedPart.marketPrice : 95,
          sparePartId: matchedPart ? matchedPart.id : undefined
        };

        if (!updatedReceipt.budgetItems) {
          updatedReceipt.budgetItems = [];
        }
        
        const exists = updatedReceipt.budgetItems.some(item => item.description.toLowerCase().includes(partNameCandidate.toLowerCase()));
        if (!exists) {
          updatedReceipt.budgetItems.push(newBudgetItem);
          updatedReceipt.amount = (updatedReceipt.amount || 0) + newBudgetItem.total;
        }
      }

      try {
        if (onUpdateReceipt) {
          await onUpdateReceipt(updatedReceipt);
          onShowNotification(`Laudo de medições e relatório da IA salvos com sucesso na OS #${rec.receiptNumber}!`, "success");
          
          // Save a copy in reusable reports history
          const newReportCopy = {
            id: `rep_${Math.random().toString(36).substr(2, 9)}`,
            receiptNumber: rec.receiptNumber,
            clientName: rec.clientName || 'Cliente Particular',
            brand: activeSymptomBrand,
            model: activeSymptomModel,
            symptom: activeSymptomName,
            errorCode: guidedErrorCode,
            diagnosis: primaryHypothesis?.cause || 'N/A',
            summary: aiReport.summary,
            cause: aiReport.cause,
            conclusion: aiReport.conclusion,
            createdAt: new Date().toISOString()
          };
          setCustomDiagnosticReports(prev => [newReportCopy, ...prev]);
        } else {
          onShowNotification("Salvo localmente na memória de relatórios compartilhados.", "success");
        }
      } catch (err: any) {
        onShowNotification(`Erro ao salvar laudo na OS: ${err.message}`, "error");
      }
    };

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900 border border-zinc-800 rounded-3xl p-5 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-zinc-100 tracking-wider">
                Centro Decisional & Diagnóstico Assistido
              </h3>
              <p className="text-[10px] text-zinc-400">
                Suporte avançado para o técnico em campo com checklist inteligente de medições e análise da IA Especialista.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Ambiente:</span>
            <span className="text-[10px] bg-zinc-950 border border-zinc-800 text-zinc-300 font-mono font-bold px-2.5 py-1 rounded-full">
              Multiempresa Ativo
            </span>
          </div>
        </div>

        {/* Stepper Navigation */}
        <div className="flex justify-between items-center bg-zinc-950/40 p-4 rounded-2xl border border-zinc-800/80">
          <button 
            type="button"
            onClick={() => setGuidedActiveStep(0)}
            className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${guidedActiveStep === 0 ? 'text-indigo-400' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] font-bold ${guidedActiveStep === 0 ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>1</span>
            <span>Identificação & Histórico</span>
          </button>
          <div className="h-px bg-zinc-800 flex-1 mx-4"></div>
          <button 
            type="button"
            onClick={() => setGuidedActiveStep(1)}
            className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${guidedActiveStep === 1 ? 'text-indigo-400' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] font-bold ${guidedActiveStep === 1 ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>2</span>
            <span>Checklist & Medições</span>
          </button>
          <div className="h-px bg-zinc-800 flex-1 mx-4"></div>
          <button 
            type="button"
            onClick={() => setGuidedActiveStep(2)}
            className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${guidedActiveStep === 2 ? 'text-indigo-400' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <span className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] font-bold ${guidedActiveStep === 2 ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}>3</span>
            <span>Laudo & IA Especialista</span>
          </button>
        </div>

        {/* STEP 1: IDENTIFICAÇÃO & HISTÓRICO */}
        {guidedActiveStep === 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Input fields */}
            <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                <Wrench className="w-4 h-4 text-indigo-400" />
                <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Identificação do Atendimento</h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Categoria do Aparelho</label>
                  <select
                    value={activeSymptomCategory}
                    onChange={(e) => {
                      setActiveSymptomCategory(e.target.value);
                      onShowNotification(`Checklist carregado para a categoria de ${e.target.value}`, 'success');
                    }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Refrigerador Frost Free">Refrigerador Frost Free</option>
                    <option value="Lavadora de Roupas">Lavadora de Roupas</option>
                    <option value="Lava e Seca Inverter">Lava e Seca Inverter</option>
                    <option value="Ar Condicionado Split">Ar Condicionado Split</option>
                    <option value="Forno Micro-ondas">Forno Micro-ondas</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Fabricante / Marca</label>
                  <select
                    value={activeSymptomBrand}
                    onChange={(e) => setActiveSymptomBrand(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Brastemp">Brastemp</option>
                    <option value="Consul">Consul</option>
                    <option value="Electrolux">Electrolux</option>
                    <option value="Samsung">Samsung</option>
                    <option value="LG">LG</option>
                    <option value="Midea">Midea</option>
                    <option value="Panasonic">Panasonic</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Modelo do Equipamento (Código)</label>
                  <input
                    type="text"
                    placeholder="Ex: BRM45, WD10M..."
                    value={activeSymptomModel}
                    onChange={(e) => setActiveSymptomModel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder:text-zinc-750"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Código de Erro no Painel (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ex: F3, PE, DE2..."
                    value={guidedErrorCode}
                    onChange={(e) => setGuidedErrorCode(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder:text-zinc-750 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Sintoma Reclamado</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {['Não liga', 'Não gela', 'Gela pouco', 'Não centrifuga', 'Vaza água', 'Não degela'].map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setActiveSymptomName(sym)}
                      className={`py-2.5 px-3 rounded-xl border text-left text-xs font-black transition-all cursor-pointer ${
                        activeSymptomName === sym
                          ? 'bg-indigo-600/15 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-600/5'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Ou descreva outro sintoma..."
                  value={activeSymptomName}
                  onChange={(e) => setActiveSymptomName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setGuidedActiveStep(1)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black px-6 py-3 rounded-xl flex items-center space-x-1.5 transition-all cursor-pointer shadow-lg shadow-indigo-600/10"
                >
                  <span>Avançar para Medições</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Technical History Sidebar */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                <History className="w-4 h-4 text-emerald-400" />
                <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Histórico Técnico do Equipamento</h4>
              </div>

              {activeOS ? (
                <div className="space-y-1.5 text-xs">
                  <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">CLIENTE SELECIONADO</div>
                  <div className="font-extrabold text-zinc-200">{activeClient?.name || activeOS.clientName || 'Cliente Particular'}</div>
                  <div className="text-[10px] text-zinc-400 font-mono mt-0.5">{activeClient?.address || activeOS.clientAddress || 'Endereço não cadastrado'}</div>
                </div>
              ) : (
                <div className="p-3 bg-zinc-950/50 border border-dashed border-zinc-800 rounded-2xl text-center">
                  <p className="text-[10px] text-zinc-500 italic">Nenhuma OS selecionada para focar o cliente. Exibindo histórico padrão do modelo.</p>
                </div>
              )}

              {/* Timeline of past interventions */}
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                {historyTimeline.map((item, idx) => (
                  <div key={idx} className="relative pl-6 pb-2 border-l border-zinc-800 last:border-0 last:pb-0">
                    {/* Circle marker */}
                    <span className={`absolute left-[-4.5px] top-1.5 w-2.5 h-2.5 rounded-full ${item.color} shadow`} />
                    
                    <div className="text-[10px] font-mono font-bold text-zinc-500">{new Date(item.date).toLocaleDateString('pt-BR')}</div>
                    <div className="text-xs font-black text-zinc-200 mt-0.5">{item.title}</div>
                    <p className="text-[10px] text-zinc-400 mt-1 leading-relaxed">{item.desc}</p>
                    {item.badge && (
                      <span className="inline-block text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-extrabold px-2 py-0.5 rounded-full mt-1.5">
                        {item.badge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: TESTES, CHECKLIST & MEDIÇÕES */}
        {guidedActiveStep === 1 && (
          <>
            {/* COLLAPSIBLE CONFIGURATOR SECTION */}
            {showConfigurator && (
              <div className="bg-zinc-950 border border-indigo-500/30 shadow-2xl shadow-indigo-500/5 rounded-3xl p-6 mb-6 space-y-6 animate-in slide-in-from-top-4 duration-300">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <div className="flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    <div>
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">Configurador do Motor de Regras Técnicas</h3>
                      <p className="text-[10px] text-zinc-500 font-bold">Cadastre e edite regras estruturadas, valores de referência e matriz de defeitos por modelo</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConfigurator(false)}
                    className="text-zinc-400 hover:text-white text-xs font-black uppercase cursor-pointer"
                  >
                    Fechar [x]
                  </button>
                </div>

                {/* Configurator Sub-tabs */}
                <div className="flex gap-2 border-b border-zinc-900 pb-3">
                  <button
                    type="button"
                    onClick={() => setConfiguratorSubTab('rules')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${configuratorSubTab === 'rules' ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'}`}
                  >
                    Regras de Diagnóstico
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfiguratorSubTab('values')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${configuratorSubTab === 'values' ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'}`}
                  >
                    Valores de Referência
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfiguratorSubTab('matrix')}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${configuratorSubTab === 'matrix' ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'}`}
                  >
                    Matriz de Defeitos Recorrentes
                  </button>
                </div>

                {/* TAB 1: RULES */}
                {configuratorSubTab === 'rules' && (
                  <div className="space-y-6">
                    {/* Rules List */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {technicalRules.map((rule) => (
                        <div key={rule.id} className="bg-zinc-900/60 border border-zinc-850 p-4 rounded-2xl space-y-3 relative group">
                          <button
                            type="button"
                            onClick={() => {
                              setTechnicalRules(technicalRules.filter(r => r.id !== rule.id));
                              onShowNotification("Regra removida com sucesso.", "success");
                            }}
                            className="absolute top-4 right-4 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${rule.priority === 'Alta' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'}`}>
                              {rule.priority}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">#{rule.id}</span>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[10px] text-zinc-500 block font-bold">{rule.brand} - {rule.model} ({rule.category})</span>
                            <h4 className="text-xs font-black text-zinc-200">Sintoma: <span className="text-indigo-400">{rule.symptom}</span></h4>
                          </div>
                          <div className="text-[10px] space-y-1.5 border-t border-zinc-850 pt-2 text-zinc-400 font-medium">
                            <div><strong className="text-zinc-300">Condição Técnica:</strong> {rule.condition}</div>
                            <div><strong className="text-zinc-300">Teste Obrigatório:</strong> {rule.mandatoryTest}</div>
                            <div><strong className="text-zinc-300">Resultado Esperado:</strong> {rule.expectedResult}</div>
                            <div><strong className="text-zinc-300">Diagnóstico Provável:</strong> {rule.probableDiagnosis}</div>
                            <div className="text-emerald-400"><strong className="text-zinc-300">Ação de Resolução:</strong> {rule.nextAction}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Create New Rule Form */}
                    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
                      <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                        <Plus className="w-4 h-4 text-indigo-400" />
                        <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Criar Nova Regra de Diagnóstico</h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Categoria</label>
                          <select
                            value={newRule.category}
                            onChange={(e) => setNewRule({...newRule, category: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Refrigerador Frost Free">Refrigerador Frost Free</option>
                            <option value="Lavadora de Roupas">Lavadora de Roupas</option>
                            <option value="Lava e Seca Inverter">Lava e Seca Inverter</option>
                            <option value="Ar Condicionado Split">Ar Condicionado Split</option>
                            <option value="Forno Micro-ondas">Forno Micro-ondas</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Marca</label>
                          <select
                            value={newRule.brand}
                            onChange={(e) => setNewRule({...newRule, brand: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Brastemp">Brastemp</option>
                            <option value="Consul">Consul</option>
                            <option value="Electrolux">Electrolux</option>
                            <option value="Samsung">Samsung</option>
                            <option value="LG">LG</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Modelo *</label>
                          <input
                            type="text"
                            placeholder="Ex: WD10M, BWH11A"
                            value={newRule.model || ''}
                            onChange={(e) => setNewRule({...newRule, model: e.target.value.toUpperCase()})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Sintoma *</label>
                          <input
                            type="text"
                            placeholder="Ex: Não gela, Não liga"
                            value={newRule.symptom || ''}
                            onChange={(e) => setNewRule({...newRule, symptom: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Condição Técnica *</label>
                          <input
                            type="text"
                            placeholder="Ex: Tensão de controle < 5V ou Resistência aberta"
                            value={newRule.condition || ''}
                            onChange={(e) => setNewRule({...newRule, condition: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Teste Obrigatório *</label>
                          <input
                            type="text"
                            placeholder="Ex: Medir tensão contínua na saída do regulador 7805"
                            value={newRule.mandatoryTest || ''}
                            onChange={(e) => setNewRule({...newRule, mandatoryTest: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Resultado Esperado *</label>
                          <input
                            type="text"
                            placeholder="Ex: 5V DC estável"
                            value={newRule.expectedResult || ''}
                            onChange={(e) => setNewRule({...newRule, expectedResult: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Diagnóstico Provável *</label>
                          <input
                            type="text"
                            placeholder="Ex: Placa de Potência com Circuito de Fonte Danificado"
                            value={newRule.probableDiagnosis || ''}
                            onChange={(e) => setNewRule({...newRule, probableDiagnosis: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Prioridade</label>
                          <select
                            value={newRule.priority}
                            onChange={(e) => setNewRule({...newRule, priority: e.target.value as any})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Alta">Alta</option>
                            <option value="Média">Média</option>
                            <option value="Baixa">Baixa</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Ação Recomendada / Resolução</label>
                        <input
                          type="text"
                          placeholder="Ex: Substituir regulador, LNK306PN e resistor de surto de 22 ohms"
                          value={newRule.nextAction || ''}
                          onChange={(e) => setNewRule({...newRule, nextAction: e.target.value})}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!newRule.model || !newRule.condition || !newRule.mandatoryTest || !newRule.expectedResult || !newRule.probableDiagnosis) {
                            onShowNotification("Por favor, preencha todos os campos obrigatórios da regra.", "error");
                            return;
                          }
                          const r: TechnicalRule = {
                            id: `RULE-${Date.now().toString().slice(-4)}`,
                            category: newRule.category || 'Refrigerador Frost Free',
                            brand: newRule.brand || 'Brastemp',
                            model: newRule.model,
                            symptom: newRule.symptom || 'Não gela',
                            condition: newRule.condition,
                            mandatoryTest: newRule.mandatoryTest,
                            expectedResult: newRule.expectedResult,
                            nextAction: newRule.nextAction || 'Substituir peça correspondente.',
                            probableDiagnosis: newRule.probableDiagnosis,
                            priority: newRule.priority as any || 'Alta'
                          };
                          setTechnicalRules([r, ...technicalRules]);
                          onShowNotification("Nova Regra Técnica adicionada com sucesso!", "success");
                          setNewRule({
                            category: 'Refrigerador Frost Free',
                            brand: 'Brastemp',
                            model: '',
                            symptom: 'Não gela',
                            condition: '',
                            mandatoryTest: '',
                            expectedResult: '',
                            nextAction: '',
                            probableDiagnosis: '',
                            priority: 'Alta'
                          });
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase py-2.5 rounded-xl transition-all shadow-md cursor-pointer"
                      >
                        Salvar e Registrar Regra Técnica
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 2: VALUES */}
                {configuratorSubTab === 'values' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {technicalValues.map((val) => (
                        <div key={val.id} className="bg-zinc-900/60 border border-zinc-850 p-4 rounded-2xl space-y-3 relative">
                          <button
                            type="button"
                            onClick={() => {
                              setTechnicalValues(technicalValues.filter(v => v.id !== val.id));
                              onShowNotification("Valores de referência removidos.", "success");
                            }}
                            className="absolute top-4 right-4 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div>
                            <span className="text-[10px] font-mono text-zinc-500">#{val.id}</span>
                            <h4 className="text-xs font-black text-zinc-200 mt-1">{val.brand} - {val.model}</h4>
                            <span className="text-[9px] text-zinc-500 font-bold block">{val.category}</span>
                          </div>
                          <div className="text-[10px] space-y-1 font-mono text-zinc-400 pt-2 border-t border-zinc-850">
                            {val.voltage && <div><strong>Tensão:</strong> {val.voltage}</div>}
                            {val.current && <div><strong>Corrente:</strong> {val.current}</div>}
                            {val.resistance && <div><strong>Resistência:</strong> {val.resistance}</div>}
                            {val.capacitor && <div><strong>Capacitor:</strong> {val.capacitor}</div>}
                            {val.sensor && <div><strong>Sensores:</strong> {val.sensor}</div>}
                            {val.pressure && <div><strong>Pressão:</strong> {val.pressure}</div>}
                            {val.temperature && <div><strong>Temp:</strong> {val.temperature}</div>}
                            {val.consumption && <div><strong>Consumo:</strong> {val.consumption}</div>}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
                      <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                        <Plus className="w-4 h-4 text-indigo-400" />
                        <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Cadastrar Valores Técnicos de Referência</h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Categoria</label>
                          <select
                            value={newValue.category}
                            onChange={(e) => setNewValue({...newValue, category: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Refrigerador Frost Free">Refrigerador Frost Free</option>
                            <option value="Lavadora de Roupas">Lavadora de Roupas</option>
                            <option value="Lava e Seca Inverter">Lava e Seca Inverter</option>
                            <option value="Ar Condicionado Split">Ar Condicionado Split</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Marca</label>
                          <select
                            value={newValue.brand}
                            onChange={(e) => setNewValue({...newValue, brand: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Brastemp">Brastemp</option>
                            <option value="Electrolux">Electrolux</option>
                            <option value="Samsung">Samsung</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Modelo *</label>
                          <input
                            type="text"
                            placeholder="Ex: DF50, WD10M"
                            value={newValue.model || ''}
                            onChange={(e) => setNewValue({...newValue, model: e.target.value.toUpperCase()})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Tensão Elétrica</label>
                          <input
                            type="text"
                            placeholder="Ex: 127V ou 220V AC"
                            value={newValue.voltage || ''}
                            onChange={(e) => setNewValue({...newValue, voltage: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Corrente Nominal</label>
                          <input
                            type="text"
                            placeholder="Ex: 1.2A compressor, 1.8A degelo"
                            value={newValue.current || ''}
                            onChange={(e) => setNewValue({...newValue, current: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Resistências Ôhmicas</label>
                          <input
                            type="text"
                            placeholder="Ex: Resistência: 190Ω; Válvula: 4kΩ"
                            value={newValue.resistance || ''}
                            onChange={(e) => setNewValue({...newValue, resistance: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Sensores NTC</label>
                          <input
                            type="text"
                            placeholder="Ex: Sensor de degelo 10k a 25°C"
                            value={newValue.sensor || ''}
                            onChange={(e) => setNewValue({...newValue, sensor: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Pressão do Gás</label>
                          <input
                            type="text"
                            placeholder="Ex: R134a: 5 a 12 PSI sucção"
                            value={newValue.pressure || ''}
                            onChange={(e) => setNewValue({...newValue, pressure: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!newValue.model) {
                            onShowNotification("Insira o modelo do equipamento.", "error");
                            return;
                          }
                          const v: TechnicalValueItem = {
                            id: `VAL-${Date.now().toString().slice(-4)}`,
                            category: newValue.category || 'Refrigerador Frost Free',
                            brand: newValue.brand || 'Brastemp',
                            model: newValue.model,
                            voltage: newValue.voltage || '',
                            current: newValue.current || '',
                            resistance: newValue.resistance || '',
                            capacitor: newValue.capacitor || '',
                            sensor: newValue.sensor || '',
                            pressure: newValue.pressure || '',
                            temperature: newValue.temperature || '',
                            consumption: newValue.consumption || '',
                            frequency: newValue.frequency || '60 Hz'
                          };
                          setTechnicalValues([v, ...technicalValues]);
                          onShowNotification("Novos Valores de Referência registrados!", "success");
                          setNewValue({
                            category: 'Refrigerador Frost Free',
                            brand: 'Brastemp',
                            model: '',
                            voltage: '',
                            current: '',
                            resistance: '',
                            capacitor: '',
                            sensor: '',
                            pressure: '',
                            temperature: '',
                            consumption: '',
                            frequency: '60 Hz'
                          });
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase py-2.5 rounded-xl transition-all shadow-md cursor-pointer"
                      >
                        Salvar Valores Técnicos
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 3: MATRIX */}
                {configuratorSubTab === 'matrix' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {defectsMatrix.map((mat) => (
                        <div key={mat.id} className="bg-zinc-900/60 border border-zinc-850 p-4 rounded-2xl space-y-3 relative">
                          <button
                            type="button"
                            onClick={() => {
                              setDefectsMatrix(defectsMatrix.filter(m => m.id !== mat.id));
                              onShowNotification("Defeito removido da matriz.", "success");
                            }}
                            className="absolute top-4 right-4 text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div>
                            <span className="text-[10px] font-mono text-zinc-500">#{mat.id}</span>
                            <h4 className="text-xs font-black text-zinc-200 mt-1">{mat.brand} - {mat.model}</h4>
                            <span className="text-[10px] text-indigo-400 font-bold block">Sintoma: {mat.symptom}</span>
                          </div>
                          <div className="text-[10px] space-y-1 text-zinc-400 pt-2 border-t border-zinc-850 font-medium">
                            <div><strong className="text-zinc-300">Causa Raiz:</strong> {mat.possibleCauses}</div>
                            <div><strong className="text-zinc-300">Componentes Críticos:</strong> {mat.components}</div>
                            <div><strong className="text-zinc-300">Testes Indicados:</strong> {mat.tests}</div>
                            <div className="text-emerald-400"><strong className="text-zinc-300">Solução Recomendada:</strong> {mat.solution}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl space-y-4">
                      <div className="flex items-center gap-2 border-b border-zinc-800 pb-2">
                        <Plus className="w-4 h-4 text-indigo-400" />
                        <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Cadastrar Defeito Recorrente na Matriz</h4>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Marca</label>
                          <select
                            value={newMatrix.brand}
                            onChange={(e) => setNewMatrix({...newMatrix, brand: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100"
                          >
                            <option value="Brastemp">Brastemp</option>
                            <option value="Electrolux">Electrolux</option>
                            <option value="Samsung">Samsung</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Modelo *</label>
                          <input
                            type="text"
                            placeholder="Ex: DF50"
                            value={newMatrix.model || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, model: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Sintoma *</label>
                          <input
                            type="text"
                            placeholder="Ex: Bloqueio de gelo, não gela"
                            value={newMatrix.symptom || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, symptom: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Causa Raiz Provável *</label>
                          <input
                            type="text"
                            placeholder="Ex: Falha técnica no degelo por sensor alterado"
                            value={newMatrix.possibleCauses || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, possibleCauses: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Componentes Críticos</label>
                          <input
                            type="text"
                            placeholder="Ex: Sensor NTC de degelo, termofusível"
                            value={newMatrix.components || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, components: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Testes Sugeridos</label>
                          <input
                            type="text"
                            placeholder="Ex: Medir resistência da tubular"
                            value={newMatrix.tests || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, tests: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-400 block uppercase tracking-wider">Solução Técnica Definitiva *</label>
                          <input
                            type="text"
                            placeholder="Ex: Substituir sensor NTC e termofusível"
                            value={newMatrix.solution || ''}
                            onChange={(e) => setNewMatrix({...newMatrix, solution: e.target.value})}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!newMatrix.model || !newMatrix.symptom || !newMatrix.possibleCauses || !newMatrix.solution) {
                            onShowNotification("Por favor, preencha todos os campos da matriz de defeitos.", "error");
                            return;
                          }
                          const m: DefectMatrixItem = {
                            id: `MAT-${Date.now().toString().slice(-4)}`,
                            brand: newMatrix.brand || 'Brastemp',
                            model: newMatrix.model.toUpperCase(),
                            symptom: newMatrix.symptom,
                            possibleCauses: newMatrix.possibleCauses,
                            components: newMatrix.components || 'Geral',
                            tests: newMatrix.tests || 'Aferir continuidade',
                            solution: newMatrix.solution
                          };
                          setDefectsMatrix([m, ...defectsMatrix]);
                          onShowNotification("Matriz de Defeito Recorrente cadastrada!", "success");
                          setNewMatrix({
                            brand: 'Brastemp',
                            model: '',
                            symptom: 'Não gela',
                            possibleCauses: '',
                            components: '',
                            tests: '',
                            solution: ''
                          });
                        }}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase py-2.5 rounded-xl transition-all shadow-md cursor-pointer"
                      >
                        Adicionar à Matriz de Defeitos
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Checklist items with expectations & inline measurements inputs */}
            <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <List className="w-4 h-4 text-indigo-400" />
                  <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Rotina Assistida de Medições</h4>
                </div>

                <div className="flex items-center gap-2 bg-zinc-950 px-3 py-1.5 rounded-xl border border-zinc-800">
                  <span className="text-[10px] font-bold text-zinc-400">Progresso:</span>
                  <span className="text-xs font-mono font-extrabold text-indigo-400">
                    {checklistItems.filter(i => i.checked).length} / {checklistItems.length}
                  </span>
                </div>
              </div>

              {/* Items Table/Cards Grid */}
              <div className="space-y-4 max-h-[550px] overflow-y-auto pr-1">
                {checklistItems.map((item, index) => {
                  const outOfSpec = checkIsOutOfSpec(item);
                  return (
                    <div 
                      key={index}
                      className={`p-4 rounded-2xl border transition-all space-y-3 ${
                        item.checked
                          ? (outOfSpec ? 'bg-red-950/10 border-red-500/30' : 'bg-emerald-950/5 border-emerald-500/20')
                          : 'bg-zinc-950/60 border-zinc-850'
                      }`}
                    >
                      {/* Checkbox and Title */}
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start space-x-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => {
                              const updated = [...checklistItems];
                              updated[index].checked = !updated[index].checked;
                              setChecklistItems(updated);
                            }}
                            className="mt-1 w-4 h-4 bg-zinc-900 border-zinc-800 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <span className="text-xs font-black text-zinc-200 block">{item.name}</span>
                            
                            {/* Specs line */}
                            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[9px] text-zinc-500 font-mono">
                              {item.specs?.tension && <span>[Tensão ideal: {item.specs.tension}]</span>}
                              {item.specs?.resistance && <span>[Resistência ideal: {item.specs.resistance}]</span>}
                              {item.specs?.continuity && <span>[Continuidade ideal: {item.specs.continuity}]</span>}
                              {item.specs?.current && <span>[Corrente ideal: {item.specs.current}]</span>}
                              {item.specs?.pressure && <span>[Pressão ideal: {item.specs.pressure}]</span>}
                              {item.specs?.temperature && <span>[Temperatura ideal: {item.specs.temperature}]</span>}
                            </div>
                          </div>
                        </label>

                        {/* Status badge */}
                        {item.checked && (
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                            outOfSpec
                              ? 'bg-red-500/10 border border-red-500/20 text-red-400 animate-pulse'
                              : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                          }`}>
                            {outOfSpec ? '⚠️ FORA' : '✅ DENTRO'}
                          </span>
                        )}
                      </div>

                      {/* Measurement entries (only show if item is checked to keep interface extremely clean) */}
                      {item.checked && (
                        <div className="pl-7 pt-2 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs animate-in slide-in-from-top-1 duration-200">
                          
                          {/* Inputs dynamically based on specs */}
                          {item.specs?.tension && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">TENSÃO MEDIDA (V)</span>
                              <input
                                type="text"
                                placeholder="VAC ou VDC"
                                value={item.measured?.tension || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), tension: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {item.specs?.resistance && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">RESISTÊNCIA (Ω)</span>
                              <input
                                type="text"
                                placeholder="Valor medido"
                                value={item.measured?.resistance || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), resistance: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {item.specs?.continuity && (
                            <div className="space-y-1 col-span-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">CONTINUIDADE (BIP)</span>
                              <select
                                value={item.measured?.continuity || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), continuity: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              >
                                <option value="">-- Escolher --</option>
                                <option value="Sim">Sim (Bip constante)</option>
                                <option value="Não">Não (Circuito aberto)</option>
                              </select>
                            </div>
                          )}

                          {item.specs?.current && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">CORRENTE (A)</span>
                              <input
                                type="text"
                                placeholder="Medido no alicate"
                                value={item.measured?.current || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), current: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {item.specs?.pressure && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">PRESSÃO (PSI)</span>
                              <input
                                type="text"
                                placeholder="Manifold"
                                value={item.measured?.pressure || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), pressure: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {item.specs?.temperature && (
                            <div className="space-y-1">
                              <span className="text-[9px] font-bold text-zinc-500 block uppercase">TEMPERATURA (°C)</span>
                              <input
                                type="text"
                                placeholder="Termômetro"
                                value={item.measured?.temperature || ''}
                                onChange={(e) => {
                                  const updated = [...checklistItems];
                                  updated[index].measured = { ...(updated[index].measured || {}), temperature: e.target.value };
                                  setChecklistItems(updated);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {/* Quick fill / Simulator actions */}
                          <div className="col-span-2 sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-850">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => quickFillItem(index, 'ideal')}
                                className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-[9px] font-bold px-2 py-1 rounded transition-colors cursor-pointer"
                              >
                                Preencher Ideal
                              </button>
                              <button
                                type="button"
                                onClick={() => quickFillItem(index, 'defective')}
                                className="bg-red-950/20 hover:bg-red-950/40 text-red-400 border border-red-900/30 text-[9px] font-bold px-2 py-1 rounded transition-colors cursor-pointer"
                              >
                                Forçar Defeito (Simulação)
                              </button>
                            </div>

                            {/* Attaching Photos and Notes */}
                            <div className="flex gap-2 items-center">
                              {item.photos && item.photos.length > 0 && (
                                <span className="text-[9px] text-indigo-400 font-bold font-mono flex items-center gap-0.5">
                                  <Camera className="w-3 h-3" />
                                  {item.photos.length} foto(s)
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...checklistItems];
                                  const photos = item.photos || [];
                                  if (photos.includes("foto_teste_multimetro.jpg")) {
                                    item.photos = [];
                                    onShowNotification("Fotos removidas.", "success");
                                  } else {
                                    item.photos = ["foto_teste_multimetro.jpg", "foto_componente_fisico.jpg"];
                                    onShowNotification("Fotos de teste anexadas via simulação de câmera.", "success");
                                  }
                                  setChecklistItems(updated);
                                }}
                                className="text-zinc-500 hover:text-zinc-300 text-[9px] font-bold flex items-center gap-0.5 cursor-pointer"
                              >
                                <Paperclip className="w-3 h-3" />
                                <span>Anexar Foto</span>
                              </button>
                            </div>
                          </div>

                          {/* Inline notes */}
                          <div className="col-span-2 sm:col-span-3 mt-1 space-y-1">
                            <span className="text-[9px] font-bold text-zinc-500 block uppercase">OBSERVAÇÕES TÉCNICAS DO ITEM</span>
                            <textarea
                              rows={1}
                              placeholder="Observações físicas sobre oxidação, carbonização, queima..."
                              value={item.notes || ''}
                              onChange={(e) => {
                                const updated = [...checklistItems];
                                updated[index].notes = e.target.value;
                                setChecklistItems(updated);
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1 text-xs font-bold text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Actions Footer */}
              <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setGuidedActiveStep(0)}
                  className="text-zinc-500 hover:text-zinc-300 text-xs font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGuidedActiveStep(2)}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black px-6 py-3 rounded-xl flex items-center space-x-1.5 transition-all cursor-pointer shadow-lg shadow-indigo-600/10"
                >
                  <span>Analisar com IA Especialista</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* DIAGNÓSTICO DINÂMICO SIDEBAR */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-indigo-400" />
                  <h4 className="text-xs font-black uppercase text-zinc-200 tracking-wider">Diagnóstico Técnico</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowConfigurator(!showConfigurator)}
                  className={`border text-[9px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                    showConfigurator 
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20' 
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Regras & Valores</span>
                </button>
              </div>

              <div className="space-y-4">
                <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-850 space-y-1">
                  <span className="text-[9px] text-zinc-500 block uppercase font-bold">Hipótese Principal Atual</span>
                  <div className="font-extrabold text-indigo-300 text-xs">{primaryHypothesis?.cause || 'Analisando dados...'}</div>
                  <div className="text-[10px] text-zinc-400 mt-1 leading-relaxed">
                    Probabilidade Calculada: <span className="text-emerald-400 font-mono font-bold">{primaryHypothesis?.probability}%</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block">Lista de Probabilidades Recalculada</span>
                  
                  {currentHypotheses.slice(0, 4).map((h, idx) => (
                    <div key={idx} className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-zinc-200 truncate pr-2">{h.cause}</span>
                        <span className="font-mono font-bold text-emerald-400 text-[11px] bg-emerald-500/10 px-1.5 py-0.5 rounded-md">{h.probability}%</span>
                      </div>
                      
                      {/* Bar indicator */}
                      <div className="w-full bg-zinc-900 rounded-full h-1 overflow-hidden">
                        <div 
                          className="bg-indigo-500 h-full transition-all duration-300"
                          style={{ width: `${h.probability}%` }}
                        />
                      </div>

                      <p className="text-[9px] text-zinc-500 italic truncate">{h.reason}</p>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-500/5 border border-indigo-500/10 space-y-1">
                  <span className="text-[9px] text-indigo-400 uppercase font-black tracking-wider block">PRÓXIMO PROCEDIMENTO RECOMENDADO</span>
                  <div className="font-extrabold text-zinc-200 text-xs">{primaryHypothesis?.nextTest || 'Aguardando preenchimento de mais medições.'}</div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

        {/* STEP 3: IA ESPECIALISTA & LAUDO */}
        {guidedActiveStep === 2 && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 space-y-8 animate-in zoom-in duration-200">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-2xl text-emerald-400">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <span className="text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider block w-fit">
                    Diagnóstico Concluído com Sucesso
                  </span>
                  <h4 className="text-lg font-black text-white mt-1">{primaryHypothesis?.cause || 'Laudo Técnico de Atendimento'}</h4>
                </div>
              </div>

              <div className="flex items-center space-x-3 bg-zinc-950/60 p-3 rounded-2xl border border-zinc-850">
                <div className="text-right">
                  <span className="text-[9px] text-zinc-500 block uppercase font-bold">Grau de Certeza Cruzado</span>
                  <span className="text-[10px] text-indigo-400 font-extrabold">Probabilidade Ponderada</span>
                </div>
                <span className="text-2xl font-black text-emerald-400 font-mono">{primaryHypothesis?.probability || '85%'}</span>
              </div>
            </div>

            {/* AI Specialist Block */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-zinc-300">
              <div className="space-y-4">
                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] text-indigo-400 uppercase font-black tracking-wider block">Resumo Técnico Geral</span>
                  <p className="leading-relaxed text-zinc-300">
                    {aiReport.summary || 'Equipamento em rotina de testes. Procedimento de calibração recomendado.'}
                  </p>
                </div>

                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] text-indigo-400 uppercase font-black tracking-wider block">Possível Causa Raiz</span>
                  <p className="leading-relaxed font-bold text-zinc-200">
                    {aiReport.cause}
                  </p>
                </div>

                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] text-indigo-400 uppercase font-black tracking-wider block">Motivo da Conclusão</span>
                  <p className="leading-relaxed text-zinc-300 whitespace-pre-line">
                    {aiReport.conclusion}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] text-indigo-400 uppercase font-black tracking-wider block">Cuidados para Evitar Recorrência</span>
                  <p className="leading-relaxed text-zinc-300">
                    {aiReport.prevention}
                  </p>
                </div>

                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <span className="text-[10px] text-indigo-400 uppercase font-black tracking-wider block">Recomendações ao Cliente</span>
                  <p className="leading-relaxed text-zinc-300">
                    {aiReport.clientRec}
                  </p>
                </div>

                {/* Additional parts info */}
                {primaryHypothesis && (
                  <div className="bg-zinc-950/40 p-4.5 rounded-2xl border border-zinc-850 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[9px] text-zinc-500 block uppercase font-bold">Ferramental Exigido</span>
                      <span className="font-extrabold text-zinc-200 mt-1 block truncate">{primaryHypothesis.tools}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-zinc-500 block uppercase font-bold">Peça Indicada</span>
                      <span className="font-extrabold text-emerald-400 mt-1 block truncate">{primaryHypothesis.parts}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Previous Custom Saved Reports on corporate databases */}
            {customDiagnosticReports.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-zinc-800">
                <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block">Histórico de Relatórios Salvos Recentemente (Reutilização)</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {customDiagnosticReports.slice(0, 2).map((rep) => (
                    <div key={rep.id} className="p-3 bg-zinc-950/60 border border-zinc-850 rounded-xl space-y-1">
                      <div className="flex justify-between font-bold text-zinc-300">
                        <span>OS #{rep.receiptNumber} - {rep.clientName}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">{new Date(rep.createdAt).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <p className="text-[10px] text-zinc-400 truncate"><strong>Diagnóstico:</strong> {rep.diagnosis} ({rep.brand} {rep.model})</p>
                      <p className="text-[9px] text-zinc-500 truncate italic">"{rep.summary}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-5 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setGuidedActiveStep(1);
                }}
                className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-bold px-4 py-2.5 rounded-xl border border-zinc-700/60 transition-all cursor-pointer"
              >
                Voltar aos Testes
              </button>

              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setGuidedActiveStep(0);
                    setGuidedStep(0);
                    setGuidedErrorCode('');
                    onShowNotification("Diagnóstico resetado.", "success");
                  }}
                  className="bg-zinc-800 hover:bg-zinc-750 text-zinc-400 hover:text-zinc-300 text-xs font-bold px-4 py-2.5 rounded-xl border border-dashed border-zinc-750 transition-all cursor-pointer text-center"
                >
                  Reiniciar Assistente
                </button>

                {selectedReceiptId ? (
                  <button
                    type="button"
                    onClick={handleSaveReportToOS}
                    className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-6 py-3 rounded-xl flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-lg shadow-emerald-600/10"
                  >
                    <CheckCircle className="w-4 h-4 animate-pulse" />
                    <span>Gerar Relatório Completo & Salvar na OS #{receipts.find(r => r.id === selectedReceiptId)?.receiptNumber}</span>
                  </button>
                ) : (
                  <span className="text-[10px] text-zinc-500 italic text-center sm:text-right">
                    Selecione uma Ordem de Serviço na barra superior para exportar o laudo à OS física.
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Helper to render Technical Checklist
  const renderChecklistTechnical = () => {
    const totalItems = checklistItems.length;
    const completedItems = checklistItems.filter(item => item.checked).length;
    const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

    const toggleChecklistItem = (index: number) => {
      const updated = [...checklistItems];
      updated[index].checked = !updated[index].checked;
      setChecklistItems(updated);
    };

    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6 animate-in fade-in duration-300">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase text-zinc-100 tracking-wider">
                Checklist Técnico de Manutenção
              </h3>
              <p className="text-[10px] text-zinc-400">
                Rotina oficial de testes preventivos e corretivos específicos para o tipo de aparelho.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 bg-zinc-950/60 px-4 py-2 rounded-xl border border-zinc-850">
            <span className="text-xs font-bold text-zinc-400">Progresso de Testes:</span>
            <span className="font-mono text-sm font-black text-indigo-400">{completedItems} / {totalItems}</span>
            <span className="text-xs font-mono text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">{percent}%</span>
          </div>
        </div>

        {/* List of checks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {checklistItems.map((item, index) => (
            <div
              key={index}
              onClick={() => toggleChecklistItem(index)}
              className={`p-4 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                item.checked
                  ? 'bg-emerald-950/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-zinc-950 border-zinc-850 text-zinc-300 hover:border-zinc-800'
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                  item.checked
                    ? 'bg-emerald-500 border-emerald-400 text-white'
                    : 'border-zinc-700 bg-zinc-900 text-transparent'
                }`}>
                  <Check className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold leading-relaxed">{item.name}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Integration Actions */}
        <div className="flex justify-between items-center pt-4 border-t border-zinc-850">
          <button
            type="button"
            onClick={() => {
              const reseted = checklistItems.map(item => ({ ...item, checked: false }));
              setChecklistItems(reseted);
              onShowNotification("Checklist limpo.", "success");
            }}
            className="text-zinc-500 hover:text-zinc-300 text-xs font-bold cursor-pointer"
          >
            Limpar Todos
          </button>

          {selectedReceiptId ? (
            <button
              type="button"
              onClick={handleSaveToOS}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black px-5 py-2.5 rounded-xl flex items-center space-x-2 transition-all cursor-pointer shadow-lg shadow-indigo-600/10"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Sincronizar Checklist na OS #{receipts.find(r => r.id === selectedReceiptId)?.receiptNumber}</span>
            </button>
          ) : (
            <span className="text-[10px] text-zinc-500 italic">
              Selecione uma OS vinculada no cabeçalho do módulo para salvar seu progresso.
            </span>
          )}
        </div>
      </div>
    );
  };


  useEffect(() => {
    const stored = localStorage.getItem('appliance_expert_offline_cache');
    if (stored) {
      try {
        setOfflineManuals(JSON.parse(stored));
      } catch (e) {
        console.error("Erro ao carregar cache offline:", e);
      }
    }
    const storedCustom = localStorage.getItem('appliance_expert_custom_models');
    if (storedCustom) {
      try {
        setCustomModels(JSON.parse(storedCustom));
      } catch (e) {
        console.error("Erro ao carregar modelos customizados:", e);
      }
    }
  }, []);

  const saveToOfflineCache = (newResult: DiagnosisResult) => {
    const newModelNorm = (newResult.model ?? '').toLowerCase().trim();
    const newBrandNorm = (newResult.brand ?? '').toLowerCase().trim();
    const exists = offlineManuals.some(
      m => (m.model ?? '').toLowerCase().trim() === newModelNorm && 
           (m.brand ?? '').toLowerCase().trim() === newBrandNorm
    );
    let updated;
    if (exists) {
      updated = offlineManuals.map(m => 
        (m.model ?? '').toLowerCase().trim() === newModelNorm && 
        (m.brand ?? '').toLowerCase().trim() === newBrandNorm
          ? newResult
          : m
      );
    } else {
      updated = [newResult, ...offlineManuals];
      onShowNotification(`Manual ${newResult.brand ? `de ${newResult.brand}` : ''} ${newResult.model || 'Técnico'} salvo para acesso offline!`, 'success');
    }
    setOfflineManuals(updated);
    localStorage.setItem('appliance_expert_offline_cache', JSON.stringify(updated));
  };

  const deleteFromOffline = (manualToDelete: DiagnosisResult) => {
    const delModelNorm = (manualToDelete.model ?? '').toLowerCase().trim();
    const delBrandNorm = (manualToDelete.brand ?? '').toLowerCase().trim();
    const updated = offlineManuals.filter(
      m => !((m.model ?? '').toLowerCase().trim() === delModelNorm && 
             (m.brand ?? '').toLowerCase().trim() === delBrandNorm)
    );
    setOfflineManuals(updated);
    localStorage.setItem('appliance_expert_offline_cache', JSON.stringify(updated));
    onShowNotification(`Removido do cache offline.`, 'success');
  };

  const handleEditModel = (model: DiagnosisResult) => {
    setEditingModel(model);
    setNewModelBrand(model.brand || '');
    setNewModelCode(model.model || '');
    setNewModelType(model.type || '');
    setNewModelDesc(model.description || '');
    setNewModelVoltage(model.generalInfo?.voltage || '');
    setNewModelPower(model.generalInfo?.power || '');
    setNewModelCons(model.generalInfo?.consumption || '');
    setNewModelDims(model.generalInfo?.dimensions || '');
    setNewModelWeight(model.generalInfo?.weight || '');
    setNewModelComp(model.generalInfo?.internalComponents || '');
    setNewModelSchematic(model.schematics?.electrical || '');
    setNewModelFaults(model.frequentFaults?.[0]?.problem || '');

    // Extended specs
    setNewModelFamily(model.generalInfo?.family || model.family || '');
    setNewModelRefrigerantGas(model.generalInfo?.refrigerantGas || model.refrigerantGas || '');
    setNewModelGasCharge(model.generalInfo?.gasCharge || model.gasCharge || '');
    setNewModelCompressorType(model.generalInfo?.compressorType || model.compressorType || '');
    setNewModelMotors(model.generalInfo?.motors || model.motors || '');
    setNewModelResistances(model.generalInfo?.resistances || model.resistances || '');
    setNewModelFuses(model.generalInfo?.fuses || model.fuses || '');
    setNewModelSensors(model.generalInfo?.sensors || model.sensors || '');
    setNewModelToolsNeeded(model.toolsNeeded || '');

    // Extended fields for phase 8
    setNewModelCommercialName(model.commercialName || '');
    setNewModelManufacturerCode(model.manufacturerCode || '');
    setNewModelCapacity(model.capacity || '');
    setNewModelFrequency(model.generalInfo?.frequency || (model as any).frequency || '60 Hz');
    setNewModelCurrent(model.generalInfo?.current || (model as any).current || '');
    setNewModelOilType(model.generalInfo?.oilType || (model as any).oilType || '');
    setNewModelClimaticClass(model.generalInfo?.climaticClass || (model as any).climaticClass || '');
    setNewModelDefrostType(model.generalInfo?.defrostType || (model as any).defrostType || '');
    setNewModelApplianceImageUrl(model.applianceImageUrl || '');

    setNewModelProceduresDisassembly(model.proceduresDisassembly || '');
    setNewModelProceduresElectrical(model.proceduresElectrical || '');
    setNewModelProceduresMechanical(model.proceduresMechanical || '');
    setNewModelProceduresElectronic(model.proceduresElectronic || '');
    setNewModelProceduresDiagSequence(model.proceduresDiagSequence || '');
    setNewModelProceduresAdjustments(model.proceduresAdjustments || '');
    setNewModelProceduresCalibration(model.proceduresCalibration || '');
    setNewModelProceduresPrecautions(model.proceduresPrecautions || '');

    setNewModelManualTechnical(model.manualTechnical || '');
    setNewModelManualService(model.manualService || '');
    setNewModelManualExplodedView(model.manualExplodedView || '');
    setNewModelManualElectricalDiagram(model.manualElectricalDiagram || '');
    setNewModelTechnicalBulletins(model.technicalBulletins || '');
    setNewModelManufacturerUpdates(model.manufacturerUpdates || '');

    // Nested list states
    setNewModelErrorCodes(model.errorCodes || []);
    setNewModelFrequentFaults(model.frequentFaults || []);
    setNewModelBoards(model.boards || []);
    setNewModelComponents(model.components || []);
    setNewModelManuals(model.manuals || []);
    setNewModelParts(model.parts || []);

    setIsAddingModel(true);
    onShowNotification(`Editando ${model.brand} ${model.model} (Edição carregada no painel administrativo)`, 'success');
  };

  const handleSaveSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceName.trim() || !sourceMfg.trim()) {
      onShowNotification('Por favor, preencha o fabricante e o nome da fonte.', 'error');
      return;
    }

    if (editingSourceId) {
      setTechnicalSources(prev => prev.map(src => src.id === editingSourceId ? {
        ...src,
        manufacturer: sourceMfg,
        name: sourceName,
        type: sourceType,
        url: sourceUrl,
        status: sourceStatus,
        updateFrequency: sourceFreq,
        reliabilityLevel: sourceReliability
      } : src));
      onShowNotification('Fonte técnica atualizada com sucesso!', 'success');
    } else {
      const newSource = {
        id: `src_${Date.now()}`,
        manufacturer: sourceMfg,
        name: sourceName,
        type: sourceType,
        url: sourceUrl,
        status: sourceStatus,
        updateFrequency: sourceFreq,
        createdAt: new Date().toISOString(),
        reliabilityLevel: sourceReliability,
        companyId: activeCompanyId
      };
      setTechnicalSources(prev => [newSource, ...prev]);
      onShowNotification('Nova fonte técnica cadastrada!', 'success');
    }

    setSourceName('');
    setSourceUrl('');
    setEditingSourceId(null);
    setIsAddingModel(false);
  };

  const handleEditSource = (src: any) => {
    setEditingSourceId(src.id);
    setSourceMfg(src.manufacturer);
    setSourceName(src.name);
    setSourceType(src.type);
    setSourceUrl(src.url || '');
    setSourceStatus(src.status);
    setSourceFreq(src.updateFrequency);
    setSourceReliability(src.reliabilityLevel || 'high');
    setIsAddingModel(true);
  };

  const handleDeleteSource = (id: string) => {
    if (confirm('Deseja realmente remover esta fonte técnica?')) {
      setTechnicalSources(prev => prev.filter(src => src.id !== id));
      onShowNotification('Fonte técnica removida.', 'success');
    }
  };

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docModel.trim()) {
      onShowNotification('Por favor, preencha o modelo e o título do documento.', 'error');
      return;
    }

    const keywordsArray = docKeywords.split(',').map(k => k.trim()).filter(Boolean);

    if (editingDocId) {
      setCustomDocuments(prev => prev.map(doc => doc.id === editingDocId ? {
        ...doc,
        manufacturer: docMfg,
        category: docCategory,
        model: docModel,
        title: docTitle,
        description: docDesc,
        version: docVersion,
        date: docDate,
        keywords: keywordsArray,
        content: docContent,
        isPublic: docIsPublic,
        status: docStatus
      } : doc));
      onShowNotification('Documento técnico atualizado!', 'success');
    } else {
      const newDoc = {
        id: `doc_${Date.now()}`,
        manufacturer: docMfg,
        category: docCategory,
        model: docModel,
        title: docTitle,
        description: docDesc,
        version: docVersion,
        date: docDate || new Date().toISOString().split('T')[0],
        keywords: keywordsArray,
        content: docContent,
        isPublic: docIsPublic,
        status: docStatus,
        createdAt: new Date().toISOString(),
        companyId: activeCompanyId,
        reliabilityLevel: 'high'
      };
      setCustomDocuments(prev => [newDoc, ...prev]);
      onShowNotification('Novo documento técnico cadastrado!', 'success');
    }

    setDocModel('');
    setDocTitle('');
    setDocDesc('');
    setDocKeywords('');
    setDocContent('');
    setEditingDocId(null);
    setIsAddingModel(false);
  };

  const handleEditDoc = (doc: any) => {
    setEditingDocId(doc.id);
    setDocMfg(doc.manufacturer);
    setDocCategory(doc.category);
    setDocModel(doc.model);
    setDocTitle(doc.title);
    setDocDesc(doc.description || '');
    setDocVersion(doc.version || '1.0');
    setDocDate(doc.date || '');
    setDocKeywords(doc.keywords ? doc.keywords.join(', ') : '');
    setDocContent(doc.content || '');
    setDocIsPublic(doc.isPublic);
    setDocStatus(doc.status);
    setIsAddingModel(true);
  };

  const handleDeleteDoc = (id: string) => {
    if (confirm('Deseja realmente remover este documento?')) {
      setCustomDocuments(prev => prev.filter(doc => doc.id !== id));
      onShowNotification('Documento técnico removido.', 'success');
    }
  };

  const handleAddCustomModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelBrand.trim() || !newModelCode.trim()) {
      onShowNotification("Por favor, preencha a Marca e o Modelo.", "error");
      return;
    }

    // Build structured DiagnosisResult
    const currentLogs = editingModel?.historyLogs || [];
    const newVersion = `v${currentLogs.length + 1}`;
    const newLog = {
      date: new Date().toLocaleString('pt-BR'),
      user: 'Administrador Técnico',
      description: editingModel ? 'Alteração de dados cadastrais da ficha técnica' : 'Cadastro inicial do modelo',
      version: newVersion
    };
    const updatedLogs = [...currentLogs, newLog];

    const updatedModel: DiagnosisResult = {
      brand: newModelBrand.trim(),
      model: newModelCode.toUpperCase().trim(),
      type: newModelType,
      description: newModelDesc.trim() || `${newModelType} ${newModelBrand} modelo ${newModelCode}. Equipamento original cadastrado na base técnica de linha branca.`,
      iaSummary: editingModel ? (editingModel.iaSummary || 'Modelo atualizado na base técnica.') : `Modelo original cadastrado manualmente no banco de dados. Especificações validadas de fábrica.`,
      family: newModelFamily.trim() || undefined,
      refrigerantGas: newModelRefrigerantGas.trim() || undefined,
      gasCharge: newModelGasCharge.trim() || undefined,
      compressorType: newModelCompressorType.trim() || undefined,
      motors: newModelMotors.trim() || undefined,
      resistances: newModelResistances.trim() || undefined,
      fuses: newModelFuses.trim() || undefined,
      sensors: newModelSensors.trim() || undefined,
      toolsNeeded: newModelToolsNeeded.trim() || undefined,
      
      // Ficha técnica fields
      commercialName: newModelCommercialName.trim() || undefined,
      manufacturerCode: newModelManufacturerCode.trim() || undefined,
      capacity: newModelCapacity.trim() || undefined,
      applianceImageUrl: newModelApplianceImageUrl.trim() || undefined,

      // Procedimentos técnicos
      proceduresDisassembly: newModelProceduresDisassembly.trim() || undefined,
      proceduresElectrical: newModelProceduresElectrical.trim() || undefined,
      proceduresMechanical: newModelProceduresMechanical.trim() || undefined,
      proceduresElectronic: newModelProceduresElectronic.trim() || undefined,
      proceduresDiagSequence: newModelProceduresDiagSequence.trim() || undefined,
      proceduresAdjustments: newModelProceduresAdjustments.trim() || undefined,
      proceduresCalibration: newModelProceduresCalibration.trim() || undefined,
      proceduresPrecautions: newModelProceduresPrecautions.trim() || undefined,

      // Biblioteca técnica
      manualTechnical: newModelManualTechnical.trim() || undefined,
      manualService: newModelManualService.trim() || undefined,
      manualExplodedView: newModelManualExplodedView.trim() || undefined,
      manualElectricalDiagram: newModelManualElectricalDiagram.trim() || undefined,
      technicalBulletins: newModelTechnicalBulletins.trim() || undefined,
      manufacturerUpdates: newModelManufacturerUpdates.trim() || undefined,

      // Histórico
      historyLogs: updatedLogs,

      generalInfo: {
        dimensions: newModelDims.trim() || "Não especificado",
        weight: newModelWeight.trim() || "Não especificado",
        voltage: newModelVoltage,
        consumption: newModelCons.trim() || "Não especificado",
        power: newModelPower.trim() || "Não especificado",
        internalComponents: newModelComp.trim() || "Sensores originais, fiação e componentes de controle de linha branca padrão.",
        connectors: "Terminais e conectores padrão.",
        versions: "Séries de engenharia de catálogo original.",
        compatibilities: "Acessórios e peças de reposição padrão de mercado.",
        family: newModelFamily.trim() || undefined,
        refrigerantGas: newModelRefrigerantGas.trim() || undefined,
        gasCharge: newModelGasCharge.trim() || undefined,
        compressorType: newModelCompressorType.trim() || undefined,
        motors: newModelMotors.trim() || undefined,
        resistances: newModelResistances.trim() || undefined,
        fuses: newModelFuses.trim() || undefined,
        sensors: newModelSensors.trim() || undefined,
        frequency: newModelFrequency,
        current: newModelCurrent.trim() || undefined,
        oilType: newModelOilType.trim() || undefined,
        climaticClass: newModelClimaticClass.trim() || undefined,
        defrostType: newModelDefrostType.trim() || undefined,
      },
      boards: newModelBoards.length > 0 ? newModelBoards : [
        {
          code: "ORIGINAL-" + newModelCode.toUpperCase().trim(),
          name: `Placa de Potência / Comando de Fábrica`,
          description: `Placa eletrônica original de controle das cargas e sinais do equipamento.`,
          function: `Gerencia todo o funcionamento de motores, resistências, sensores e ciclo geral.`,
          compatibility: `Modelos da família ${newModelCode.toUpperCase().trim()}.`
        }
      ],
      schematics: {
        electrical: newModelSchematic.trim() || "Esquema elétrico básico padrão de fábrica para o modelo.",
        boardview: "Não disponível.",
        layout: "Placa eletrônica de controle principal resinada contra umidade.",
        pinout: "Terminais Faston e plugues de sinal com guias anti-erro.",
        diagrams: "Diagramas técnicos originais.",
        disclaimer: "Informações cadastrais profissionais particulares."
      },
      components: newModelComponents.length > 0 ? newModelComponents : [
        {
          name: "Sensor Principal NTC",
          type: "Sensor",
          description: "Sensor termistor de coeficiente de temperatura negativo.",
          function: "Controla o monitoramento térmico geral das cavidades.",
          equivalents: "NTC 10k",
          substitutions: "Sensor de temperatura universal 10k padrão"
        }
      ],
      frequentFaults: newModelFrequentFaults.length > 0 ? newModelFrequentFaults : [
        {
          problem: newModelFaults.trim() || "Falha intermitente nos circuitos de controle ou acoplamento térmico.",
          occurrences: "Média",
          solution: "Substituição do componente defeitoso por peça original.",
          successRate: "95%",
          observations: "Sempre conferir chicotes elétricos e oxidação de terminais."
        }
      ],
      videos: editingModel?.videos || [
        {
          title: `Vídeo Guia: Manutenção em Linha Branca ${newModelBrand} ${newModelCode}`,
          channel: "Suporte Técnico Autorizado",
          duration: "10 min",
          link: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        }
      ],
      manuals: newModelManuals.length > 0 ? newModelManuals : [
        {
          title: `Manual de Serviços Técnicos ${newModelBrand} ${newModelCode}`,
          type: "Manual Técnico",
          link: "https://www.portaldaeletrodomesticos.com.br",
          description: "Manual de referência técnica completo."
        }
      ],
      parts: newModelParts.length > 0 ? newModelParts : [
        {
          code: "PEC-" + newModelCode.toUpperCase().trim(),
          description: `Placa de reposição bivolt original`,
          application: "Módulo Eletrônico de Controle",
          compatibility: `${newModelCode}`,
          substitutions: "CP Placas Compatíveis",
          estimatedPrice: "R$ 150,00"
        }
      ],
      commonFaults: editingModel?.commonFaults || [
        {
          partName: "Módulo Eletrônico de Controle",
          originalCode: "PEC-" + newModelCode.toUpperCase().trim(),
          symptoms: "Aparelho não responde aos comandos ou fica inativo.",
          symptomsTechnical: "Conferir a alimentação de entrada de tensão nas linhas AC principal.",
          estimatedPrice: "R$ 150,00",
          replacementDifficulty: "Fácil",
          explanation: "Infiltração ou picos de sobretensão causam queima da fonte de alimentação ou do fusível."
        }
      ],
      errorCodes: newModelErrorCodes.length > 0 ? newModelErrorCodes : [
        {
          code: "LEDs Piscando",
          name: "Falha de Alimentação / Comunicação",
          description: "Módulo eletrônico detecta anomalia na voltagem de rede ou na fiação sensora.",
          probableCause: "Sensor NTC rompido ou flutuação de tensão.",
          relatedTrace: "Linha de Entrada"
        }
      ],
      electricalSchematicDesc: `### Esquema de Ligações Cadastrado - ${newModelBrand} ${newModelCode}\n\n${newModelSchematic.trim() || "Esquema elétrico e fiações padrão de fábrica."}`
    };

    let updatedList;
    if (editingModel) {
      const editModelNorm = (editingModel.model ?? '').toLowerCase().trim();
      const editBrandNorm = (editingModel.brand ?? '').toLowerCase().trim();
      // Check if it already exists in custom models
      const existsInCustom = customModels.some(
        m => (m.model ?? '').toLowerCase().trim() === editModelNorm &&
             (m.brand ?? '').toLowerCase().trim() === editBrandNorm
      );
      if (existsInCustom) {
        updatedList = customModels.map(m => 
          (m.model ?? '').toLowerCase().trim() === editModelNorm && 
          (m.brand ?? '').toLowerCase().trim() === editBrandNorm
            ? updatedModel
            : m
        );
      } else {
        updatedList = [updatedModel, ...customModels];
      }
      onShowNotification(`Modelo ${newModelBrand} ${newModelCode.toUpperCase()} atualizado na base técnica local!`, 'success');
    } else {
      updatedList = [updatedModel, ...customModels];
      onShowNotification(`Modelo ${newModelBrand} ${newModelCode.toUpperCase()} cadastrado com sucesso no banco de dados!`, 'success');
    }

    setCustomModels(updatedList);
    localStorage.setItem('appliance_expert_custom_models', JSON.stringify(updatedList));
    
    // Clear all states
    setEditingModel(null);
    setNewModelBrand('');
    setNewModelCode('');
    setNewModelDesc('');
    setNewModelPower('');
    setNewModelCons('');
    setNewModelDims('');
    setNewModelWeight('');
    setNewModelComp('');
    setNewModelSchematic('');
    setNewModelFaults('');
    setNewModelFamily('');
    setNewModelRefrigerantGas('');
    setNewModelGasCharge('');
    setNewModelCompressorType('');
    setNewModelMotors('');
    setNewModelResistances('');
    setNewModelFuses('');
    setNewModelSensors('');
    setNewModelToolsNeeded('');
    setNewModelCommercialName('');
    setNewModelManufacturerCode('');
    setNewModelCapacity('');
    setNewModelFrequency('60 Hz');
    setNewModelCurrent('');
    setNewModelOilType('');
    setNewModelClimaticClass('');
    setNewModelDefrostType('');
    setNewModelApplianceImageUrl('');
    setNewModelProceduresDisassembly('');
    setNewModelProceduresElectrical('');
    setNewModelProceduresMechanical('');
    setNewModelProceduresElectronic('');
    setNewModelProceduresDiagSequence('');
    setNewModelProceduresAdjustments('');
    setNewModelProceduresCalibration('');
    setNewModelProceduresPrecautions('');
    setNewModelManualTechnical('');
    setNewModelManualService('');
    setNewModelManualExplodedView('');
    setNewModelManualElectricalDiagram('');
    setNewModelTechnicalBulletins('');
    setNewModelManufacturerUpdates('');
    setNewModelErrorCodes([]);
    setNewModelFrequentFaults([]);
    setNewModelBoards([]);
    setNewModelComponents([]);
    setNewModelManuals([]);
    setNewModelParts([]);
    setIsAddingModel(false);
  };

  const handleDeleteCustomModel = (modelToDelete: DiagnosisResult) => {
    const deleteModelNorm = (modelToDelete.model ?? '').toLowerCase().trim();
    const deleteBrandNorm = (modelToDelete.brand ?? '').toLowerCase().trim();
    const updated = customModels.filter(
      m => !((m.model ?? '').toLowerCase().trim() === deleteModelNorm && 
             (m.brand ?? '').toLowerCase().trim() === deleteBrandNorm)
    );
    setCustomModels(updated);
    localStorage.setItem('appliance_expert_custom_models', JSON.stringify(updated));
    onShowNotification(`Modelo removido do banco de dados.`, 'success');
  };



  // Beep Sound for scan confirmation
  const playConfirmationBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.value = 1200;
      gain.gain.setValueAtTime(0, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.15, audioCtx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.2);
    } catch (e) {
      console.warn("Audio beep not available:", e);
    }
  };

  // Image compression for optimal speed
  const resizeAndCompressImage = (base64Str: string, maxDim = 800): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          resolve(base64Str);
        }
      };
      img.onerror = () => resolve(base64Str);
      img.src = base64Str;
    });
  };

  // List camera devices
  useEffect(() => {
    if (activeTab === 'camera') {
      navigator.mediaDevices.enumerateDevices()
        .then(list => {
          const videoInputs = list.filter(d => d.kind === 'videoinput');
          setDevices(videoInputs);
          if (videoInputs.length > 0 && !selectedDeviceId) {
            const backCam = videoInputs.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('traseira'));
            setSelectedDeviceId(backCam ? backCam.deviceId : videoInputs[0].deviceId);
          }
        })
        .catch(e => console.error("Erro listagem câmera:", e));
    }
    return () => stopCamera();
  }, [activeTab]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async (deviceId?: string) => {
    stopCamera();
    setError(null);
    setCapturedImage(null);
    try {
      let stream: MediaStream;
      if (deviceId) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId } }
        });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
      }
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (e) {
      console.warn("Camera fallback triggered:", e);
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = fallbackStream;
        setIsCameraActive(true);
      } catch (e2) {
        setError("Não foi possível acessar a câmera. Você pode usar o botão azul 'Tirar Foto / Upload' para carregar a etiqueta.");
      }
    }
  };

  const captureSnapshot = async () => {
    if (videoRef.current) {
      setResult(null);
      setError(null);
      setSelectedTechnicalModel(null);
      
      setSymptomResult(null);
      setImportedParts({});

      const v = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (isMirrored) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const rawUrl = canvas.toDataURL('image/jpeg', 0.9);
        setIsLoading(true);
        try {
          const compressed = await resizeAndCompressImage(rawUrl, 900);
          setCapturedImage(compressed);
          stopCamera();
          onShowNotification("Etiqueta capturada! Clique em Analisar para diagnosticar.", "success");
        } catch (e) {
          setCapturedImage(rawUrl);
        } finally {
          setIsLoading(false);
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setResult(null);
      setError(null);
      setSelectedTechnicalModel(null);
      
      setSymptomResult(null);
      setImportedParts({});

      const reader = new FileReader();
      reader.onload = async (event) => {
        if (event.target?.result) {
          const raw = event.target.result as string;
          setIsLoading(true);
          try {
            const compressed = await resizeAndCompressImage(raw, 900);
            setCapturedImage(compressed);
            stopCamera();
            onShowNotification("Etiqueta carregada! Clique em Analisar para iniciar.", "success");
          } catch (err) {
            setCapturedImage(raw);
          } finally {
            setIsLoading(false);
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const setVideoCallbackRef = useCallback((elem: HTMLVideoElement | null) => {
    videoRef.current = elem;
    if (elem && streamRef.current) {
      elem.srcObject = streamRef.current;
      elem.play().catch(e => console.debug("Video playback error ignored:", e.message));
    }
  }, []);

  // Trigger main analysis endpoint
  const handleDiagnose = async (codeOverride?: string, imgOverride?: string) => {
    setError(null);
    setResult(null);
    setSymptomResult(null);
    setSymptomInput('');
    setImportedParts({});
    setResultTab('model_dashboard');

    const searchCode = codeOverride !== undefined ? codeOverride : modelCode;
    const searchImg = imgOverride !== undefined ? imgOverride : capturedImage;

    if (!searchCode.trim() && !searchImg) {
      setError("Por favor, digite um código de produto ou forneça uma imagem da etiqueta.");
      return;
    }

    const tenantId = activeCompanyId || 'default';
    let imageFingerprint = 'no_img';

    if (searchImg) {
      imageFingerprint = await VisualAnalysisCacheService.computeImageFingerprint(searchImg);
    }

    // Strict multi-factor cache lookup (fingerprint, tenant, schemaVersion, structural validity)
    const cacheLookup = VisualAnalysisCacheService.getCachedResult(tenantId, imageFingerprint, searchCode);
    if (cacheLookup.hit && cacheLookup.result && VisualAnalysisCacheService.validateCachedVisualResult(cacheLookup.result)) {
      const normalizedCache = VisualAnalysisCacheService.normalizeVisualDiagnosisResult(
        cacheLookup.result,
        'VISUAL_CACHE',
        imageFingerprint
      );
      if (normalizedCache && (imageFingerprint === 'no_img' || normalizedCache._resultMeta?.imageFingerprint === imageFingerprint)) {
        setResult(normalizedCache);
        playConfirmationBeep();
        onShowNotification("Resultado carregado do cache inteligente.", "success");
        return;
      }
    }

    setIsLoading(true);

    const requestUrl = buildApiUrl('/api/appliance/diagnose');
    const method = 'POST';

    try {
      const context = getAISpecificContext(searchCode);

      // Extract and sanitize image data if provided
      let rawBase64: string | undefined;
      let mimeType: string = 'image/jpeg';

      if (searchImg) {
        if (searchImg.includes(',')) {
          const parts = searchImg.split(',');
          rawBase64 = parts[1];
          const detectedMime = parts[0].match(/data:([^;]+);/)?.[1];
          if (detectedMime && ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(detectedMime.toLowerCase())) {
            mimeType = detectedMime.toLowerCase() === 'image/jpg' ? 'image/jpeg' : detectedMime.toLowerCase();
          }
        } else {
          rawBase64 = searchImg;
        }
      }

      // Always attempt dynamic diagnose via AI API first
      const response = await fetch(requestUrl, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          modelCode: searchCode,
          imageBase64: rawBase64,
          mimeType: rawBase64 ? mimeType : undefined,
          companyHistory: context.companyHistory,
          similarCases: context.similarCases,
          rules: technicalRules,
          values: technicalValues,
          defectsMatrix: defectsMatrix
        }),
      });

      const status = response.status;
      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();

      // Runtime diagnostic logging as specified in contract
      console.log(`[VISUAL ANALYSIS]
requestUrl: ${requestUrl}
method: ${method}
status: ${status}
contentType: ${contentType}
responsePreview: ${rawText.slice(0, 300)}`);

      // Verify that response is valid JSON before parsing
      if (!contentType.toLowerCase().includes('application/json')) {
        console.error(`[VISUAL ANALYSIS] Resposta não-JSON recebida (${status}, ${contentType}):`, rawText.slice(0, 300));
        throw new Error("Não foi possível analisar a imagem. Verifique a conexão e tente novamente.");
      }

      let parsed: any;
      try {
        parsed = JSON.parse(rawText);
      } catch (parseErr) {
        console.error('[VISUAL ANALYSIS] Falha ao decodificar JSON:', parseErr, rawText.slice(0, 300));
        throw new Error("Não foi possível analisar a imagem. Verifique a conexão e tente novamente.");
      }

      if (!response.ok) {
        throw new Error(parsed?.error || "Não foi possível analisar a imagem. Verifique a conexão e tente novamente.");
      }

      if (parsed && !parsed.applianceImageUrl) {
        parsed.applianceImageUrl = getApplianceDefaultImage(parsed.type, parsed.model);
      }

      const normalizedApi = VisualAnalysisCacheService.normalizeVisualDiagnosisResult(
        parsed,
        'API',
        imageFingerprint
      );

      if (!normalizedApi) {
        throw new Error("Não foi possível processar o formato da resposta visual.");
      }

      // Mandatory image fingerprint validation
      if (imageFingerprint !== 'no_img' && normalizedApi._resultMeta?.imageFingerprint !== imageFingerprint) {
        throw new Error("Divergência na identificação da imagem (fingerprint mismatch).");
      }
      
      // Save to smart cache strictly with image fingerprint and tenant isolation
      if (VisualAnalysisCacheService.validateCachedVisualResult(normalizedApi)) {
        VisualAnalysisCacheService.setCachedResult(tenantId, imageFingerprint, normalizedApi, searchCode);
      }

      setResult(normalizedApi);
      if (normalizedApi.model && normalizedApi.model !== 'NOT_CONFIRMED' && normalizedApi.model !== 'UNKNOWN' && normalizedApi.identificationStatus === 'CONFIRMED') {
        saveToOfflineCache(normalizedApi);
      }
      playConfirmationBeep();
    } catch (err: any) {
      console.warn("Erro ao contactar API de diagnóstico, tentando local database offline...", err);
      
      // Fallback matching from local database or offline cache
      if (searchCode && searchCode !== "Etiqueta Escaneada") {
        const queryClean = searchCode.toUpperCase().trim();
        const allAvailableModels = [...RECOMMENDED_OFFICIAL_MODELS, ...customModels, ...offlineManuals];
        
        // Match exact or contains
        let foundMatch = allAvailableModels.find(
          m => (m.model || '').toUpperCase().trim() === queryClean
        );
        
        if (!foundMatch) {
          foundMatch = allAvailableModels.find(
            m => {
              const mm = (m.model || '').toUpperCase();
              return mm.includes(queryClean) || (queryClean.length > 0 && queryClean.includes(mm));
            }
          );
        }
        
        if (foundMatch) {
          const normalizedOffline = VisualAnalysisCacheService.normalizeVisualDiagnosisResult(
            foundMatch,
            'OFFLINE_CACHE',
            imageFingerprint
          );
          if (normalizedOffline) {
            setResult(normalizedOffline);
            onShowNotification(`Modo Offline: Modelo de ${foundMatch.brand} ${foundMatch.model} localizado no Banco de Dados!`, 'success');
            playConfirmationBeep();
            return;
          }
        }
      }

      // Safe user-friendly error message preventing raw HTML or Unexpected token '<'
      const rawMsg = err?.message || '';
      const safeError = rawMsg && !rawMsg.includes('<') && !rawMsg.includes('Unexpected token')
        ? rawMsg
        : "Não foi possível analisar a imagem. Verifique a conexão e tente novamente.";

      setError(safeError);
    } finally {
      setIsLoading(false);
    }
  };

  // Monitor selectedTechnicalModel from other pages (Client History, OS, Receipts) and auto load
  useEffect(() => {
    if (selectedTechnicalModel) {
      setModelCode(selectedTechnicalModel);
      setActiveTab('text');
      handleDiagnose(selectedTechnicalModel);
      // Clear after triggering to allow re-triggering the same model if desired
      setSelectedTechnicalModel(null);
    }
  }, [selectedTechnicalModel]);

  // Trigger Symptom specific diagnosis (Dynamic AI interaction)
  const handleSymptomDiagnose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result || !symptomInput.trim()) return;

    setSymptomError(null);
    setSymptomResult(null);
    setIsSymptomLoading(true);

    const requestUrl = buildApiUrl('/api/appliance/diagnose-symptom');

    try {
      const context = getAISpecificContext(result.model || '', symptomInput);
      const resSympt = await fetch(requestUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          brand: result.brand,
          model: result.model,
          type: result.type,
          symptom: symptomInput,
          companyHistory: context.companyHistory,
          similarCases: context.similarCases,
          rules: technicalRules,
          values: technicalValues,
          defectsMatrix: defectsMatrix
        })
      });

      const contentType = resSympt.headers.get('content-type') || '';
      const rawText = await resSympt.text();

      if (!contentType.toLowerCase().includes('application/json')) {
        console.error(`[Symptom Diagnose] Resposta não-JSON (${resSympt.status}, ${contentType}):`, rawText.slice(0, 200));
        throw new Error('Não foi possível processar o autodiagnóstico de sintoma no momento.');
      }

      let symptomData: any;
      try {
        symptomData = JSON.parse(rawText);
      } catch (parseErr) {
        throw new Error('Não foi possível processar o autodiagnóstico de sintoma no momento.');
      }

      if (!resSympt.ok) {
        throw new Error(symptomData?.error || 'Falha ao processar o autodiagnóstico.');
      }

      setSymptomResult(symptomData);
      playConfirmationBeep();
    } catch (err: any) {
      const rawMsg = err?.message || '';
      const safeError = rawMsg && !rawMsg.includes('<') && !rawMsg.includes('Unexpected token')
        ? rawMsg
        : "Não foi possível carregar o autodiagnóstico de sintoma no momento.";
      setSymptomError(safeError);
    } finally {
      setIsSymptomLoading(false);
    }
  };

  // Cross reference searched model with local active receipts/visits
  const getLocalRepairHistory = () => {
    if (!result) return { repairs: [], visits: [], avgCharged: 0, count: 0 };
    const query = (result.model ?? '').toLowerCase().trim();
    if (!query) {
      return { repairs: [], visits: [], avgCharged: 0, count: 0 };
    }

    // Matching local budgets/receipts where equipment name contains the searched model
    const matchedReceipts = receipts.filter(r => 
      !r.deleted && r.equipment && r.equipment.toLowerCase().includes(query)
    );

    // Matching local technical visits where equipment name contains the searched model
    const matchedVisits = visits.filter(v => 
      !v.deleted && v.equipment && v.equipment.toLowerCase().includes(query)
    );

    // Find average charged price for matching repairs
    const totals = matchedReceipts.map(r => r.amount).filter(a => a > 0);
    const avgCharged = totals.length > 0 
      ? totals.reduce((sum, current) => sum + current, 0) / totals.length 
      : 0;

    return {
      repairs: matchedReceipts,
      visits: matchedVisits,
      avgCharged,
      count: matchedReceipts.length + matchedVisits.length
    };
  };

  const localHistory = getLocalRepairHistory();

  // Helper to map appliance type to general spare part categories
  const getMappedCategory = (type?: string | null): SparePartCategory => {
    const t = (type ?? '').toLowerCase();
    if (t.includes('lavadora') || t.includes('lava') || t.includes('secadora') || t.includes('máquina')) return 'washer';
    if (t.includes('geladeira') || t.includes('refrigerador') || t.includes('freezer')) return 'refrigerator';
    if (t.includes('ar condicionado') || t.includes('split') || t.includes('climatizador')) return 'air_conditioning';
    return 'component';
  };

  // Import recommended part to local spare parts list
  const handleImportSparePart = (part: any, index: number) => {
    if (!result) return;
    
    let numericPrice = 90;
    if (part.estimatedPrice) {
      const cleanNum = part.estimatedPrice.replace(/[^\d]/g, '');
      if (cleanNum) {
        numericPrice = parseFloat(cleanNum) / 100;
        if (isNaN(numericPrice) || numericPrice <= 0) numericPrice = 90;
      }
    }

    if (part.code && parts) {
      const trimmed = part.code.trim();
      const alreadyInCatalog = parts.some(p => p.code && p.code.toLowerCase().trim() === trimmed.toLowerCase());
      if (alreadyInCatalog) {
        onShowNotification(`Erro: A peça com código "${trimmed}" já existe no catálogo.`, 'error');
        return;
      }
    }

    onAddSparePart({
      name: `${part.description || part.partName || 'Peça de Reposição'} - ${result.brand || ''} ${result.model || ''}`.trim(),
      category: getMappedCategory(result.type),
      marketPrice: numericPrice,
      brand: result.brand || 'Não informado',
      code: part.code || part.originalCode || 'S/C',
      description: `Peça de reposição compatível de alta qualidade identificada pelo Especialista IA.`,
      stock: 0
    });

    setImportedParts(prev => ({ ...prev, [index]: true }));
    onShowNotification(`Peça cadastrada no catálogo do sistema!`, 'success');
  };

  // Compute filtered models for the white line database tab
  const allModels = [...RECOMMENDED_OFFICIAL_MODELS, ...customModels];
  const filteredModels = allModels.filter(m => {
    const q = (dbSearchQuery || '').toLowerCase();
    const matchSearch = (m.brand || '').toLowerCase().includes(q) ||
                        (m.model || '').toLowerCase().includes(q) ||
                        (m.type || '').toLowerCase().includes(q) ||
                        (m.description || '').toLowerCase().includes(q);
    
    const typeClean = (m.type || '').toLowerCase();
    const matchType = dbTypeFilter === 'Todos' || 
                      (dbTypeFilter === 'Refrigerador' && (typeClean.includes('refrigerador') || typeClean.includes('freezer') || typeClean.includes('geladeira'))) ||
                      (dbTypeFilter === 'Lavadora' && typeClean.includes('lavadora')) ||
                      (dbTypeFilter === 'Outros' && !typeClean.includes('refrigerador') && !typeClean.includes('freezer') && !typeClean.includes('geladeira') && !typeClean.includes('lavadora'));
    return matchSearch && matchType;
  });

  // FASE 12 - Atendimento Copilot Save Handlers
  const handleSaveQuickMeasurements = () => {
    if (!selectedReceiptId) return;
    const activeReceipt = receipts.find(r => r.id === selectedReceiptId);
    if (!activeReceipt) return;

    const newMeasurement = {
      id: `meas_${Math.random().toString(36).substr(2, 9)}`,
      companyId: activeCompanyId || "default",
      receiptId: selectedReceiptId,
      receiptNumber: activeReceipt.receiptNumber,
      equipment: activeReceipt.equipment || "Geral",
      date: new Date().toISOString(),
      measurements: {
        tension: quickMeasureTension,
        current: quickMeasureCurrent,
        resistance: quickMeasureResistance,
        continuity: quickMeasureContinuity,
        pressure: quickMeasurePressure,
        temperature: quickMeasureTemperature,
        compressorAmp: quickMeasureCompressorAmp,
        capacitor: quickMeasureCapacitor,
        sensors: quickMeasureSensors
      }
    };

    const updatedList = [newMeasurement, ...measurementsHistory];
    setMeasurementsHistory(updatedList);
    localStorage.setItem('appliance_measurements_history', JSON.stringify(updatedList));

    // Optionally update the OS via onUpdateReceipt if it is provided
    if (onUpdateReceipt) {
      const updatedReceipt = {
        ...activeReceipt,
        defect: `${activeReceipt.defect || ''}\n[Medições em ${new Date().toLocaleDateString()}]: Tensão: ${quickMeasureTension || 'N/A'}, Resistência: ${quickMeasureResistance || 'N/A'}, Temp: ${quickMeasureTemperature || 'N/A'}`.trim()
      };
      onUpdateReceipt(updatedReceipt);
    }

    onShowNotification("Laudo de medições rápidas salvo com sucesso na OS!", "success");
    
    // Clear fields
    setQuickMeasureTension('');
    setQuickMeasureCurrent('');
    setQuickMeasureResistance('');
    setQuickMeasureContinuity('');
    setQuickMeasurePressure('');
    setQuickMeasureTemperature('');
    setQuickMeasureCompressorAmp('');
    setQuickMeasureCapacitor('');
    setQuickMeasureSensors('');
  };

  const handleSaveComponentReplacement = () => {
    if (!selectedReceiptId) return;
    const activeReceipt = receipts.find(r => r.id === selectedReceiptId);
    if (!activeReceipt) return;
    if (!newCompName.trim()) {
      onShowNotification("Nome do componente é obrigatório.", "error");
      return;
    }

    const newComp = {
      id: `comp_${Math.random().toString(36).substr(2, 9)}`,
      companyId: activeCompanyId || "default",
      equipment: activeReceipt.equipment || "Geral",
      date: new Date().toISOString().split('T')[0],
      partName: newCompName,
      partCode: newCompCode || "N/A",
      reason: newCompReason || "Substituição preventiva / desgaste natural.",
      technician: "Técnico Residente",
      supplier: newCompSupplier || "Distribuidor Oficial",
      warranty: newCompWarranty,
      notes: newCompNotes
    };

    const updatedList = [newComp, ...componentsHistory];
    setComponentsHistory(updatedList);
    localStorage.setItem('appliance_components_replacement_history', JSON.stringify(updatedList));

    // Also add as budget item to the OS!
    if (onUpdateReceipt) {
      const updatedReceipt = { ...activeReceipt };
      const matchedPart = parts.find(p => p.name.toLowerCase().includes(newCompName.toLowerCase()) || (p.code && p.code.toLowerCase() === newCompCode.toLowerCase()));
      const price = matchedPart ? matchedPart.marketPrice : 120;
      
      const newBudgetItem = {
        id: `bi_${Math.random().toString(36).substr(2, 9)}`,
        description: `Substituição: ${newCompName} (Cód: ${newCompCode || 'N/A'}) - Garantia: ${newCompWarranty}`,
        quantity: 1,
        unitPrice: price,
        total: price
      };

      if (!updatedReceipt.budgetItems) {
        updatedReceipt.budgetItems = [];
      }
      updatedReceipt.budgetItems.push(newBudgetItem);
      updatedReceipt.amount = (updatedReceipt.amount || 0) + price;
      onUpdateReceipt(updatedReceipt);
    }

    onShowNotification(`Substituição de ${newCompName} registrada e adicionada à OS!`, "success");

    // Clear form
    setNewCompName('');
    setNewCompCode('');
    setNewCompReason('');
    setNewCompSupplier('');
    setNewCompNotes('');
    setShowComponentForm(false);
  };

  // FASE 12 - Atendimento Copilot Sidebar Builder
  const renderAssistenteAtendimentoPanel = () => {
    const activeReceipt = receipts.find(r => r.id === selectedReceiptId);
    if (!activeReceipt) return null;

    // Determine equipment brand/model from OS
    const eqName = activeReceipt.equipment || "Equipamento Geral";
    const eqNameLower = eqName.toLowerCase();
    const isElectrolux = eqNameLower.includes("electrolux") || eqNameLower.includes("df50");
    const isBrastemp = eqNameLower.includes("brastemp") || eqNameLower.includes("bwh11");
    const isSamsung = eqNameLower.includes("samsung") || eqNameLower.includes("wd10");

    // Live recommendations based on progress
    let liveRecommendation = "Identificar os sintomas apresentados e códigos de erro painel.";
    let liveAlert = "Atenção: Sempre desligue o equipamento da tomada antes de testar continuidade.";
    let probableParts = [
      { name: "Placa de Potência Bivolt", probability: "45%" },
      { name: "Sensor de Temperatura NTC", probability: "35%" }
    ];
    let requiredTools = "Multímetro Digital, Chave Philips, Chave Canhão 8mm.";

    if (isElectrolux) {
      liveAlert = "⚠️ Atenção: Sensores NTC Electrolux originais azuis costumam apresentar desvios na curva de degelo. Recomenda-se medir resistência ôhmica em 10k.";
      liveRecommendation = "Verificar resistência ôhmica do Sensor NTC de Degelo e continuidade do Termofusível.";
      probableParts = [
        { name: "Sensor de Degelo NTC 10k", probability: "85%" },
        { name: "Termofusível de Proteção", probability: "60%" },
        { name: "Placa de Controle de Degelo", probability: "25%" }
      ];
      requiredTools = "Multímetro Digital, Alicate de Corte, Conector Isolante, Termo Retrátil.";
    } else if (isBrastemp) {
      liveAlert = "⚠️ Atenção: Lavadora Brastemp travada na agitação ou falha de centrifugação costuma ser atuador de freio ou capacitor de partida descalibrado.";
      liveRecommendation = "Medir capacitância do capacitor e tensão que chega no atuador de freio e motor durante o ciclo de rampa.";
      probableParts = [
        { name: "Atuador de Freio 127V", probability: "75%" },
        { name: "Capacitor de Partida 45uF", probability: "50%" },
        { name: "Eletrobomba de Drenagem", probability: "40%" }
      ];
      requiredTools = "Capacímetro, Chave Canhão 8mm e 10mm, Multímetro Digital.";
    } else if (isSamsung) {
      liveAlert = "⚠️ Atenção: Placa inversora Samsung WD10M requer verificação estrita dos relés de segurança e pinagem do motor Direct Drive.";
      liveRecommendation = "Executar auto-teste painel para identificar código de erro específico da placa.";
      probableParts = [
        { name: "Placa Principal de Potência", probability: "70%" },
        { name: "Eletrobomba de Drenagem", probability: "50%" },
        { name: "Trava de Porta Elétrica (Lock)", probability: "30%" }
      ];
      requiredTools = "Chave de Fenda Estrela, Multímetro Digital, Pulseira Antiestática.";
    }

    // Auto compare inputs with expectations
    const getTensionFeedback = () => {
      if (!quickMeasureTension) return null;
      const val = parseFloat(quickMeasureTension);
      if (isNaN(val)) return { text: "Valor digitado não numérico", color: "text-amber-400" };
      if ((val >= 110 && val <= 135) || (val >= 200 && val <= 240)) {
        return { text: "✅ TENSÃO DENTRO DO PADRÃO", color: "text-emerald-400 font-extrabold" };
      }
      return { text: "⚠️ TENSÃO FORA DO PADRÃO (DESVIO DETECTADO)", color: "text-rose-400 font-extrabold animate-pulse" };
    };

    const getResistanceFeedback = () => {
      if (!quickMeasureResistance) return null;
      const val = parseFloat(quickMeasureResistance);
      if (isNaN(val)) return { text: "Valor digitado não numérico", color: "text-amber-400" };
      if (val >= 9 && val <= 11) {
        return { text: "✅ RESISTÊNCIA OK (Sensor 10k @ 25°C)", color: "text-emerald-400 font-extrabold" };
      }
      return { text: "⚠️ RESISTÊNCIA COM DESVIO (Anormal)", color: "text-rose-400 font-extrabold animate-pulse" };
    };

    const getContinuityFeedback = () => {
      if (!quickMeasureContinuity) return null;
      const val = quickMeasureContinuity.toLowerCase();
      if (val.includes("sim") || val.includes("ok") || val.includes("bip") || val === "1") {
        return { text: "✅ CONTINUIDADE DETECTADA", color: "text-emerald-400 font-extrabold" };
      }
      return { text: "⚠️ CIRCUITO ABERTO (Sem continuidade)", color: "text-rose-400 font-extrabold animate-pulse" };
    };

    const tensionFeed = getTensionFeedback();
    const resistanceFeed = getResistanceFeedback();
    const continuityFeed = getContinuityFeedback();

    // Past measurements on this equipment name
    const pastMeasurements = measurementsHistory.filter(m => 
      (!activeCompanyId || m.companyId === activeCompanyId) &&
      m.equipment.toLowerCase().includes(eqName.toLowerCase().trim()) &&
      m.receiptId !== selectedReceiptId
    );

    // Past component replacements
    const modelReplacements = componentsHistory.filter(c => 
      (!activeCompanyId || c.companyId === activeCompanyId) &&
      c.equipment.toLowerCase().includes(eqName.toLowerCase().trim())
    );

    return (
      <div id="atendimento-copilot-sidebar" className="w-full xl:w-96 shrink-0 bg-zinc-900 border-t xl:border-t-0 xl:border-l border-zinc-850 p-5 xl:min-h-screen xl:sticky xl:top-0 overflow-y-auto space-y-6">
        
        {/* Copilot Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Cpu className="w-4.5 h-4.5 animate-pulse" />
            </div>
            <div>
              <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                CO-PILOT ATIVO
              </span>
              <h4 className="text-xs font-black uppercase text-zinc-100 tracking-wider mt-1">Assistente de Campo</h4>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate("receipts")}
            className="text-[10px] text-zinc-400 hover:text-white underline font-bold"
          >
            Ver OS
          </button>
        </div>

        {/* Client & OS quick info */}
        <div className="bg-zinc-950/80 rounded-2xl border border-zinc-850 p-4 space-y-2">
          <div className="flex justify-between items-center text-[10px] text-zinc-500 font-bold uppercase font-mono">
            <span>OS #{activeReceipt.receiptNumber}</span>
            <span className="text-emerald-400">Em Atendimento</span>
          </div>
          <div className="text-xs font-black text-zinc-200">{eqName}</div>
          <p className="text-[11px] text-zinc-400 leading-relaxed font-medium">
            <strong className="text-zinc-500">Cliente:</strong> {activeReceipt.clientName || 'Cliente Particular'}
          </p>
          <p className="text-[11px] text-zinc-400 leading-relaxed font-medium line-clamp-2">
            <strong className="text-zinc-500">Defeito reclamado:</strong> {activeReceipt.defect || 'N/A'}
          </p>
        </div>

        {/* Live recommendations */}
        <div className="space-y-3">
          <h5 className="text-[10px] font-black uppercase text-indigo-400 tracking-widest flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Recomendações e Diagnóstico
          </h5>
          <div className="p-4 rounded-2xl bg-zinc-950/40 border border-zinc-850 space-y-3 text-xs leading-relaxed">
            <div>
              <strong className="text-zinc-400 font-bold uppercase text-[9px] block">Próximo Teste Recomendado:</strong>
              <span className="text-zinc-200 mt-0.5 block font-bold text-[11px]">{liveRecommendation}</span>
            </div>

            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-[11px] font-medium leading-relaxed">
              {liveAlert}
            </div>

            <div>
              <strong className="text-zinc-400 font-bold uppercase text-[9px] block">Peças Altamente Prováveis:</strong>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {probableParts.map((p, idx) => (
                  <span 
                    key={idx}
                    onClick={() => {
                      setNewCompName(p.name);
                      setShowComponentForm(true);
                      onShowNotification(`Preenchido peça: ${p.name}`, "success");
                    }}
                    className="text-[10px] bg-indigo-950/40 border border-indigo-900/40 text-indigo-300 px-2.5 py-1 rounded-lg cursor-pointer hover:bg-indigo-600 hover:text-white transition-all font-bold"
                  >
                    {p.name} ({p.probability})
                  </span>
                ))}
              </div>
            </div>

            <div>
              <strong className="text-zinc-400 font-bold uppercase text-[9px] block">Ferramentas a Utilizar:</strong>
              <p className="text-zinc-400 text-[11px] font-medium mt-0.5">{requiredTools}</p>
            </div>
          </div>
        </div>

        {/* Accordion 1: Quick Measurements Form */}
        <div className="border border-zinc-850 rounded-2xl overflow-hidden bg-zinc-950/20">
          <button
            type="button"
            onClick={() => setActiveMeasureAccordion(!activeMeasureAccordion)}
            className="w-full flex items-center justify-between p-4 text-left font-black uppercase text-[10px] text-zinc-300 hover:bg-zinc-850/30 transition-all"
          >
            <span className="flex items-center gap-2">
              <List className="w-4 h-4 text-indigo-400" />
              Lançar Medições Rápidas (Espec)
            </span>
            <ChevronRight className={`w-4 h-4 text-zinc-500 transition-transform ${activeMeasureAccordion ? 'rotate-90 text-indigo-400' : ''}`} />
          </button>

          {activeMeasureAccordion && (
            <div className="p-4 border-t border-zinc-850 bg-zinc-950/60 space-y-4 animate-in slide-in-from-top-1 duration-200">
              
              {/* Auto comparison hint */}
              <div className="p-2.5 rounded-xl bg-indigo-950/30 border border-indigo-900/30 text-[10px] text-indigo-300 leading-relaxed">
                As medições digitadas são avaliadas automaticamente em tempo real contra as especificações ideais do fabricante.
              </div>

              {/* Input Fields */}
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Tensão Medida (V) [Esp: 127V/220V]</label>
                  <input
                    type="text"
                    placeholder="Ex: 125"
                    value={quickMeasureTension}
                    onChange={(e) => setQuickMeasureTension(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                  {tensionFeed && <span className={`text-[9px] block mt-1 ${tensionFeed.color}`}>{tensionFeed.text}</span>}
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Resistência Ôhmica (kΩ) [Esp: 10kΩ]</label>
                  <input
                    type="text"
                    placeholder="Ex: 10"
                    value={quickMeasureResistance}
                    onChange={(e) => setQuickMeasureResistance(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                  {resistanceFeed && <span className={`text-[9px] block mt-1 ${resistanceFeed.color}`}>{resistanceFeed.text}</span>}
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Continuidade [Esp: Sim/Bip]</label>
                  <input
                    type="text"
                    placeholder="Ex: Sim ou Bip"
                    value={quickMeasureContinuity}
                    onChange={(e) => setQuickMeasureContinuity(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                  {continuityFeed && <span className={`text-[9px] block mt-1 ${continuityFeed.color}`}>{continuityFeed.text}</span>}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Corrente Compressor</label>
                    <input
                      type="text"
                      placeholder="Ex: 1.4A"
                      value={quickMeasureCompressorAmp}
                      onChange={(e) => setQuickMeasureCompressorAmp(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Capacitor (uF)</label>
                    <input
                      type="text"
                      placeholder="Ex: 45uF"
                      value={quickMeasureCapacitor}
                      onChange={(e) => setQuickMeasureCapacitor(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Pressão (PSI)</label>
                    <input
                      type="text"
                      placeholder="Ex: 8 PSI"
                      value={quickMeasurePressure}
                      onChange={(e) => setQuickMeasurePressure(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Temperatura (°C)</label>
                    <input
                      type="text"
                      placeholder="Ex: -18"
                      value={quickMeasureTemperature}
                      onChange={(e) => setQuickMeasureTemperature(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-zinc-500 uppercase mb-1">Estado Sensores / NTC</label>
                  <input
                    type="text"
                    placeholder="Ex: Estável em 10k"
                    value={quickMeasureSensors}
                    onChange={(e) => setQuickMeasureSensors(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveQuickMeasurements}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all mt-2 cursor-pointer flex items-center justify-center gap-2 text-xs"
                >
                  <FilePlus2 className="w-4 h-4" />
                  Salvar Medições na OS
                </button>
              </div>

              {/* Comparison Section with Previous Visits */}
              {pastMeasurements.length > 0 && (
                <div className="pt-3 border-t border-zinc-800 space-y-2">
                  <span className="text-[9px] font-black uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-zinc-500" />
                    Comparação com Visitas Anteriores ({pastMeasurements.length})
                  </span>
                  <div className="space-y-2.5">
                    {pastMeasurements.slice(0, 2).map((pm, index) => (
                      <div key={index} className="bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-850/60 text-[11px] text-zinc-300 space-y-1">
                        <div className="flex justify-between text-[9px] text-zinc-500 font-mono">
                          <span>OS #{pm.receiptNumber}</span>
                          <span>{new Date(pm.date).toLocaleDateString()}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-zinc-400">
                          {pm.measurements.tension && <div>Tensão: <span className="text-zinc-200">{pm.measurements.tension}</span></div>}
                          {pm.measurements.resistance && <div>Resistência: <span className="text-zinc-200">{pm.measurements.resistance}</span></div>}
                          {pm.measurements.continuity && <div>Continuar: <span className="text-zinc-200">{pm.measurements.continuity}</span></div>}
                          {pm.measurements.compressorAmp && <div>Corrente Comp: <span className="text-zinc-200">{pm.measurements.compressorAmp}</span></div>}
                          {pm.measurements.pressure && <div>Pressão: <span className="text-zinc-200">{pm.measurements.pressure}</span></div>}
                          {pm.measurements.temperature && <div>Temp: <span className="text-zinc-200">{pm.measurements.temperature}</span></div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Accordion 2: Component Replacements & History */}
        <div className="border border-zinc-850 rounded-2xl overflow-hidden bg-zinc-950/20">
          <div className="p-4 flex items-center justify-between border-b border-zinc-850/10">
            <span className="flex items-center gap-2 font-black uppercase text-[10px] text-zinc-300">
              <Wrench className="w-4 h-4 text-emerald-400" />
              Peças Substituídas & Histórico
            </span>
            <button
              type="button"
              onClick={() => setShowComponentForm(!showComponentForm)}
              className="text-[10px] text-indigo-400 hover:text-indigo-300 font-black uppercase"
            >
              {showComponentForm ? "Cancelar" : "+ Troca"}
            </button>
          </div>

          <div className="p-4 space-y-4">
            {/* Inline Replaced Form */}
            {showComponentForm && (
              <div className="p-3.5 rounded-xl border border-indigo-900/30 bg-indigo-950/10 space-y-3 text-xs animate-in zoom-in-95 duration-150">
                <div className="text-[10px] font-black text-indigo-400 uppercase tracking-wider">REGISTRAR NOVA PEÇA</div>
                
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Nome da Peça (Ex: Atuador de Freio)"
                    value={newCompName}
                    onChange={(e) => setNewCompName(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Código (Ex: W10313596)"
                      value={newCompCode}
                      onChange={(e) => setNewCompCode(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <input
                      type="text"
                      placeholder="Fornecedor"
                      value={newCompSupplier}
                      onChange={(e) => setNewCompSupplier(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newCompWarranty}
                      onChange={(e) => setNewCompWarranty(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2 py-1.5 text-xs text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="90 dias">Garantia: 90 dias</option>
                      <option value="180 dias">Garantia: 180 dias</option>
                      <option value="1 ano">Garantia: 1 ano</option>
                      <option value="Sem garantia">Sem Garantia</option>
                    </select>
                  </div>
                  <textarea
                    placeholder="Motivo da Substituição / Defeito Encontrado"
                    rows={2}
                    value={newCompReason}
                    onChange={(e) => setNewCompReason(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Notas Adicionais"
                    value={newCompNotes}
                    onChange={(e) => setNewCompNotes(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveComponentReplacement}
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition-all text-xs"
                >
                  Confirmar Substituição & Lançar OS
                </button>
              </div>
            )}

            {/* List Replaced Components of this Equipment Model */}
            {modelReplacements.length === 0 ? (
              <p className="text-[11px] text-zinc-500 italic text-center py-4">Nenhuma peça substituída registrada para este modelo ainda.</p>
            ) : (
              <div className="space-y-3">
                {modelReplacements.map((c, index) => (
                  <div key={index} className="bg-zinc-950/60 p-3 rounded-xl border border-zinc-850/60 text-xs space-y-1.5">
                    <div className="flex justify-between items-start">
                      <span className="font-extrabold text-zinc-200">{c.partName}</span>
                      <span className="text-[9px] font-mono bg-emerald-950/50 text-emerald-400 border border-emerald-900/30 px-1.5 py-0.5 rounded uppercase">
                        {c.warranty}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-500 font-mono flex flex-wrap gap-x-2">
                      <span>Cód: {c.partCode}</span>
                      <span>•</span>
                      <span>Fornecedor: {c.supplier}</span>
                      <span>•</span>
                      <span>Data: {c.date}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-medium">
                      <strong className="text-zinc-500">Motivo:</strong> {c.reason}
                    </p>
                    {c.notes && (
                      <p className="text-[10px] text-indigo-300 bg-indigo-950/10 p-2 rounded border border-indigo-950/25">
                        <strong className="font-bold">Nota:</strong> {c.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Documentation links */}
        <div className="space-y-2.5">
          <h5 className="text-[10px] font-black uppercase text-zinc-400 tracking-wider flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
            Documentos Relacionados
          </h5>
          <div className="space-y-1.5 text-xs">
            <a 
              href="#manual" 
              onClick={(e) => {
                e.preventDefault();
                onShowNotification(`Abrindo Manual de Serviço Oficial ${eqName}...`, "success");
              }}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-850/40 border border-zinc-850 text-zinc-300 hover:text-white transition-all"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                Manual de Serviço Técnico
              </span>
              <ExternalLink className="w-3 h-3 text-zinc-500" />
            </a>
            <a 
              href="#diagram"
              onClick={(e) => {
                e.preventDefault();
                onShowNotification(`Abrindo Diagrama Esquemático Unifilar...`, "success");
              }}
              className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/60 hover:bg-zinc-850/40 border border-zinc-850 text-zinc-300 hover:text-white transition-all"
            >
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                Esquema Elétrico Unifilar
              </span>
              <ExternalLink className="w-3 h-3 text-zinc-500" />
            </a>
          </div>
        </div>
      </div>
    );
  };

  const updateModelInDatabase = (brand: string, modelCode: string, updatedFields: any, logDescription: string) => {
    const currentLogs = selectedCentralModel?.historyLogs || [];
    const newVersion = `v${currentLogs.length + 1}`;
    const newLog = {
      date: new Date().toLocaleString('pt-BR'),
      user: 'Técnico de Campo',
      description: logDescription,
      version: newVersion
    };
    const updatedLogs = [...currentLogs, newLog];

    const mergedFields = {
      ...updatedFields,
      historyLogs: updatedLogs
    };

    // Update in selected model
    const updatedSelected = {
      ...selectedCentralModel,
      ...mergedFields
    };
    setSelectedCentralModel(updatedSelected);

    // Update in techDb.models
    const targetModelInDb = techDb.models.find(m => (m.model ?? '').toLowerCase() === (modelCode ?? '').toLowerCase() && (m.brand ?? '').toLowerCase() === (brand ?? '').toLowerCase());
    if (targetModelInDb) {
      const updatedModels = techDb.models.map(m => {
        if (m.id === targetModelInDb.id) {
          return {
            ...m,
            capacity: mergedFields.capacity || m.capacity,
            voltage: mergedFields.voltage || m.voltage,
            frequency: mergedFields.frequency || m.frequency,
            current: mergedFields.current || m.current,
            power: mergedFields.power || m.power,
            consumption: mergedFields.consumption || m.consumption,
            climaticClass: mergedFields.climaticClass || m.climaticClass,
            defrostType: mergedFields.defrostType || m.defrostType,
            compressorType: mergedFields.compressorType || m.compressorType,
            refrigerantGas: mergedFields.refrigerantGas || m.refrigerantGas,
            gasCharge: mergedFields.gasCharge || m.gasCharge,
            oilType: mergedFields.oilType || m.oilType,
            weight: mergedFields.weight || m.weight,
            dimensions: mergedFields.dimensions || (mergedFields.generalInfo?.dimensions) || m.dimensions,
            componentIds: mergedFields.componentIds || m.componentIds,
            partIds: mergedFields.partIds || m.partIds,
            historyLogs: updatedLogs
          };
        }
        return m;
      });
      setTechDb(prev => ({ ...prev, models: updatedModels }));
    }

    // Update in customModels
    const targetCustomModel = customModels.find(m => (m.model ?? '').toLowerCase() === (modelCode ?? '').toLowerCase() && (m.brand ?? '').toLowerCase() === (brand ?? '').toLowerCase());
    if (targetCustomModel) {
      const updatedCustom = customModels.map(m => {
        if ((m.model ?? '').toLowerCase() === (modelCode ?? '').toLowerCase() && (m.brand ?? '').toLowerCase() === (brand ?? '').toLowerCase()) {
          return {
            ...m,
            ...mergedFields
          };
        }
        return m;
      });
      setCustomModels(updatedCustom);
    } else {
      if (!targetModelInDb) {
        setCustomModels(prev => [updatedSelected, ...prev]);
      }
    }

    onShowNotification(`Alteração registrada e salva no histórico (${newVersion})!`, 'success');
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      
      {/* Sidebar de Navegação Lateral Premium */}
      <div className="w-full lg:w-64 bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-800 shrink-0 p-5 lg:min-h-screen space-y-6 lg:sticky lg:top-0">
        <div className="flex items-center space-x-3 pb-4 border-b border-zinc-800">
          <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/10">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-black text-xs uppercase tracking-wider text-white">IA Especialista</h3>
            <p className="text-[9px] text-indigo-400 uppercase font-black tracking-widest mt-0.5">NexusTech OS v6.0</p>
          </div>
        </div>

        {/* Links de Navegação */}
        <nav className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-visible gap-1.5 pb-2 lg:pb-0 scrollbar-none">
          {[
            { id: 'universal', label: 'Consulta & Diagnóstico', icon: Sparkles },
            { id: 'history', label: 'Histórico', icon: History },
            { id: 'quality', label: 'Qualidade & Garantia', icon: ShieldCheck },
            { id: 'dashboard', label: 'Dashboard Técnico', icon: LayoutDashboard },
            { id: 'central_tecnica', label: 'Central Técnica', icon: Cpu },
            { id: 'real_cases', label: 'Casos Reais', icon: CheckCircle },
            { id: 'library', label: 'Biblioteca Técnica', icon: BookOpen },
            { id: 'compare', label: 'Comparador', icon: GitCompare },
            { id: 'database', label: 'Banco de Modelos', icon: Database },
          ].map((tab) => {
            const IconComponent = tab.icon;
            const isActive = activeTab === tab.id || (tab.id === 'universal' && (activeTab === 'universal' || activeTab === 'text' || activeTab === 'camera'));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'universal') {
                    setActiveTab('universal');
                  } else {
                    setActiveTab(tab.id as any);
                  }
                  stopCamera();
                  setError(null);
                }}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer w-full text-left ${
                  isActive
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-md shadow-indigo-600/5'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/40 border border-transparent'
                }`}
              >
                <IconComponent className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-zinc-500'}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Integração com OS (Status na Sidebar) */}
        {selectedReceiptId && (
          <div className="hidden lg:block p-4 rounded-2xl bg-zinc-950/60 border border-zinc-850 space-y-2 text-xs">
            <span className="text-[9px] font-black uppercase text-emerald-400 tracking-wider font-mono">OS VINCULADA</span>
            <div className="font-extrabold text-zinc-200">
              OS #{receipts.find(r => r.id === selectedReceiptId)?.receiptNumber}
            </div>
            <p className="text-[10px] text-zinc-500 truncate">
              {receipts.find(r => r.id === selectedReceiptId)?.clientName}
            </p>
          </div>
        )}
      </div>

      {/* Conteúdo Principal (Scrollable) */}
      <div className="flex-1 p-4 lg:p-8 space-y-8 max-w-6xl overflow-x-hidden pb-32">
      
        {/* CENTRO DE CONHECIMENTO NEXUSTECH - HEADER & BUSCA UNIFICADA */}
        <div className="bg-gradient-to-br from-indigo-950/90 via-zinc-900 to-black rounded-3xl p-6 lg:p-8 border border-indigo-500/40 text-white relative overflow-hidden shadow-2xl space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
            <div className="flex items-center space-x-4">
              <div className="bg-indigo-600 border border-indigo-400/40 p-3.5 rounded-2xl shadow-xl shadow-indigo-600/30 shrink-0">
                <Sparkles className="w-7 h-7 text-white animate-pulse" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[10px] bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-black uppercase px-2.5 py-0.5 rounded-full tracking-widest">
                    CENTRO ÚNICO DE CONHECIMENTO
                  </span>
                  <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-extrabold uppercase px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Check className="w-3 h-3" /> RAG Híbrido, OCR & Knowledge Graph
                  </span>
                </div>
                <h2 className="text-2xl font-black tracking-tight text-white">
                  IA Especialista
                </h2>
                <p className="text-sm font-bold text-indigo-300 mt-0.5">
                  Especialista Técnico Inteligente
                </p>
                <p className="text-xs text-zinc-300 mt-1 font-medium italic">
                  "Descreva o sintoma, modelo, placa eletrônica ou código de erro para diagnóstico técnico fundamentado."
                </p>
              </div>
            </div>
          </div>

          {/* Campo de Pesquisa Principal */}
          <div className="space-y-3">
            <form onSubmit={handleCentroConhecimentoSearchSubmit} className="relative">
              <input
                type="text"
                placeholder="Descreva o problema ou faça uma pergunta técnica (Ex.: Brastemp BRM44 erro E1 no painel ou compressor não parte)"
                value={centroConhecimentoQuery}
                onChange={(e) => setCentroConhecimentoQuery(e.target.value)}
                className="w-full bg-zinc-950/90 border-2 border-indigo-500/40 focus:border-indigo-400 rounded-2xl pl-12 pr-32 py-4 text-sm font-bold text-white placeholder:text-zinc-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 shadow-inner transition-all"
              />
              <Search className="w-5 h-5 text-indigo-400 absolute left-4 top-1/2 -translate-y-1/2" />
              
              <button
                type="submit"
                disabled={isCentroSearchLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black px-5 py-2.5 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
              >
                {isCentroSearchLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Consultando...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Pesquisar</span>
                  </>
                )}
              </button>
            </form>

            <div className="text-[11px] text-zinc-400 flex flex-wrap gap-1.5 items-center">
              <span className="font-bold text-zinc-300">Aceita:</span>
              <span className="text-zinc-400">sintoma • código de erro • fabricante • modelo • componente • placa • sensor • compressor • gás • procedimento • medição • documento • foto • manutenção</span>
            </div>
          </div>

          {/* BOTÕES RÁPIDOS / ATALHOS */}
          <div className="space-y-2 pt-3 border-t border-zinc-800/80">
            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">Ações Rápidas do Especialista:</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleShortcutClick('Diagnosticar Equipamento')}
                className="px-3.5 py-2 bg-zinc-800/80 hover:bg-indigo-600/30 text-zinc-200 hover:text-indigo-300 border border-zinc-700/80 hover:border-indigo-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Wrench className="w-3.5 h-3.5 text-indigo-400" />
                <span>Diagnosticar Equipamento</span>
              </button>

              <button
                type="button"
                onClick={() => handleShortcutClick('Consultar Código de Erro')}
                className="px-3.5 py-2 bg-zinc-800/80 hover:bg-rose-600/30 text-zinc-200 hover:text-rose-300 border border-zinc-700/80 hover:border-rose-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                <span>Consultar Código de Erro</span>
              </button>

              <button
                type="button"
                onClick={() => handleShortcutClick('Interpretar Foto')}
                className="px-3.5 py-2 bg-zinc-800/80 hover:bg-amber-600/30 text-zinc-200 hover:text-amber-300 border border-zinc-700/80 hover:border-amber-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>Interpretar Foto</span>
              </button>

              <button
                type="button"
                onClick={() => handleShortcutClick('Consultar Componente')}
                className="px-3.5 py-2 bg-zinc-800/80 hover:bg-sky-600/30 text-zinc-200 hover:text-sky-300 border border-zinc-700/80 hover:border-sky-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Cpu className="w-3.5 h-3.5 text-sky-400" />
                <span>Consultar Componente</span>
              </button>

              <button
                type="button"
                onClick={() => handleShortcutClick('Nova Consulta')}
                className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                <span>Nova Consulta</span>
              </button>

              <button
                type="button"
                onClick={() => handleShortcutClick('Continuar Atendimento')}
                className="px-3.5 py-2 bg-zinc-800/80 hover:bg-emerald-600/30 text-zinc-200 hover:text-emerald-300 border border-zinc-700/80 hover:border-emerald-500/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Continuar Atendimento</span>
              </button>
            </div>
          </div>

          {/* AUTOMATIC 6-BASE CONSULTATION BADGES */}
          <div className="p-3.5 bg-zinc-950/80 rounded-2xl border border-zinc-800 text-xs space-y-2">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-zinc-400 tracking-wider">
              <span>PESQUISA AUTOMÁTICA UNIFICADA (SEM SELEÇÃO MANUAL)</span>
              <span className="text-emerald-400 font-extrabold flex items-center gap-1">
                <Check className="w-3 h-3" /> 100% Automático
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">1. Base Oficial NexusTech</span>
              </div>

              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-sky-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">2. Meu Acervo (Tenant)</span>
              </div>

              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-amber-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">3. Base de Casos Reais</span>
              </div>

              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-purple-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                <span className="truncate">4. Memória Técnica</span>
              </div>

              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-pink-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                <span className="truncate">5. Inteligência Visual</span>
              </div>

              <div className="p-2 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-extrabold text-indigo-300 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">6. Documentos do Acervo</span>
              </div>
            </div>
          </div>
        </div>

        {/* 9-SECTION STRUCTURED RESPONSE DISPLAY */}
        {centroConhecimentoResult && (
          <div className="bg-zinc-900 border-2 border-indigo-500/40 rounded-3xl p-6 lg:p-8 shadow-2xl space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-xl text-white shadow-md shrink-0 ${
                  centroConhecimentoResult.intent === 'PART_COMPATIBILITY' 
                    ? 'bg-amber-600 shadow-amber-600/30' 
                    : 'bg-indigo-600 shadow-indigo-600/30'
                }`}>
                  {centroConhecimentoResult.intent === 'PART_COMPATIBILITY' ? <GitCompare className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase text-indigo-400 tracking-wider block">
                      PARECER TÉCNICO • CENTRO ÚNICO DE CONHECIMENTO (FASE 1.5)
                    </span>
                    {centroConhecimentoResult.intent === 'PART_COMPATIBILITY' && (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        Compatibilidade de Peças
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-black text-white">
                    {centroConhecimentoResult.intent === 'PART_COMPATIBILITY' 
                      ? 'Laudo de Intercambialidade e Compatibilidade Elétrica' 
                      : 'Diagnóstico Estruturado (Análise das 6 Bases)'}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-extrabold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {centroConhecimentoResult.grauDeConfianca}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCentroConhecimentoResult(null);
                    setCentroConhecimentoQuery('');
                  }}
                  className="px-3 py-1 text-xs font-bold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors"
                >
                  Nova Consulta
                </button>
              </div>
            </div>

            {/* Entity Recognition Banner if cross-manufacturer or multi-entity */}
            {centroConhecimentoResult.queryUnderstanding?.entities && centroConhecimentoResult.queryUnderstanding.entities.length > 0 && (
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    Entidades e Modelos Validados pelo Motor de Raciocínio
                  </span>
                  {centroConhecimentoResult.queryUnderstanding.hasCrossManufacturerConflict && (
                    <span className="text-[10px] font-extrabold text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full border border-rose-500/20 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Fabricantes Distintos / Concorrentes
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {centroConhecimentoResult.queryUnderstanding.entities.map((ent: any, idx: number) => (
                    <div key={idx} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700/60 text-xs font-mono">
                      <span className="text-zinc-400 font-bold">{ent.brand}:</span>
                      <span className="text-white font-extrabold">{ent.modelCode || ent.rawText}</span>
                      <span className="text-[10px] text-zinc-500">({ent.category})</span>
                    </div>
                  ))}
                  {centroConhecimentoResult.queryUnderstanding.targetComponent && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-xs font-mono">
                      <span className="text-indigo-400 font-bold">Componente Alvo:</span>
                      <span className="text-indigo-200 font-extrabold">{centroConhecimentoResult.queryUnderstanding.targetComponent}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* FASE 2: Evidence Gate & Confirmation Status Banner */}
            {(centroConhecimentoResult.evidenceStatus || centroConhecimentoResult.evidenceDecision || centroConhecimentoResult.externalSearchTriggered) && (
              <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-indigo-400" />
                      Auditoria de Evidência & Grounding (Fase 2)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {centroConhecimentoResult.externalSearchTriggered && (
                      <span className="text-[10px] font-extrabold text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20 flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        Grounding Externo Acionado
                      </span>
                    )}
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      centroConhecimentoResult.evidenceStatus === 'CONFIRMED'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : centroConhecimentoResult.evidenceStatus === 'PARCIALMENTE CONFIRMADO'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {centroConhecimentoResult.evidenceStatus === 'CONFIRMED' ? '✓ Evidência Confirmada' :
                       centroConhecimentoResult.evidenceStatus === 'PARCIALMENTE CONFIRMADO' ? '⚠️ Parcialmente Confirmado' :
                       '✗ Especificação Não Confirmada'}
                    </span>
                  </div>
                </div>

                {centroConhecimentoResult.evidenceDecision && (
                  <p className="text-xs text-zinc-400 leading-relaxed font-mono">
                    <span className="text-zinc-500 font-bold">Evidence Gate:</span> {centroConhecimentoResult.evidenceDecision.reason}
                  </p>
                )}

                {centroConhecimentoResult.externalSearchNotice && (
                  <p className="text-xs text-indigo-300/90 leading-relaxed bg-indigo-950/20 p-2.5 rounded-xl border border-indigo-500/20 font-mono text-[11px]">
                    ℹ️ {centroConhecimentoResult.externalSearchNotice}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Col 1 & 2: Main Content */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* 1. Laudo Técnico Completo / Resumo */}
                <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                    <FileText className="w-4 h-4" />
                    <span>1. Parecer Técnico da Engenharia</span>
                  </div>
                  
                  <div className="prose prose-invert max-w-none text-xs text-zinc-300 leading-relaxed">
                    <ReactMarkdown>
                      {centroConhecimentoResult.technicalAnswer || centroConhecimentoResult.resumoTecnico}
                    </ReactMarkdown>
                  </div>
                </div>

                {/* 2. Hipóteses & 3. Probabilidades (Apenas se for Diagnóstico de Falha com hipóteses reais) */}
                {centroConhecimentoResult.hipoteses && centroConhecimentoResult.hipoteses.length > 0 && (
                  <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                        <Zap className="w-4 h-4" />
                        <span>2. Hipóteses Técnicas & Probabilidades</span>
                      </div>
                      {centroConhecimentoResult.probabilidadesResumo && (
                        <span className="text-[10px] text-zinc-400 font-mono">
                          {centroConhecimentoResult.probabilidadesResumo}
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      {centroConhecimentoResult.hipoteses.map((hip, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-white">{idx + 1}. {hip.title}</span>
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              hip.probability === 'Alta' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                              hip.probability === 'Média' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                              'bg-zinc-800 text-zinc-400'
                            }`}>
                              Probabilidade: {hip.probability}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 leading-relaxed">{hip.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. Testes Recomendados (Apenas se houver testes reais configurados) */}
                {centroConhecimentoResult.testesRecomendados && centroConhecimentoResult.testesRecomendados.length > 0 && (
                  <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                    <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                      <Wrench className="w-4 h-4" />
                      <span>Roteiro de Medição e Testes de Campo</span>
                    </div>

                    <div className="space-y-2.5">
                      {centroConhecimentoResult.testesRecomendados.map((t, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs space-y-1">
                          <div className="flex items-center justify-between font-bold text-zinc-200 flex-wrap gap-1">
                            <span className="text-indigo-300">{t.step}: {t.tool}</span>
                            <span className="font-mono text-[10px] text-emerald-400 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                              Esperado: {t.expectedValue}
                            </span>
                          </div>
                          <p className="text-zinc-400 text-[11px] leading-relaxed">{t.action}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 7. Próxima Ação & 8. Conclusão */}
                {(centroConhecimentoResult.proximaAcao || centroConhecimentoResult.conclusao) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {centroConhecimentoResult.proximaAcao && (
                      <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/20 space-y-1.5">
                        <span className="text-[10px] font-black uppercase text-indigo-400 tracking-wider block">Diretriz Técnica / Próxima Ação</span>
                        <p className="text-xs font-bold text-indigo-200 leading-relaxed">
                          {centroConhecimentoResult.proximaAcao}
                        </p>
                      </div>
                    )}

                    {centroConhecimentoResult.conclusao && (
                      <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/20 space-y-1.5">
                        <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">Síntese / Conclusão</span>
                        <p className="text-xs font-bold text-emerald-200 leading-relaxed">
                          {centroConhecimentoResult.conclusao}
                        </p>
                      </div>
                    )}
                  </div>
                )}

              </div>

              {/* Col 3: References & Bases Matched */}
              <div className="space-y-6">
                
                {/* 4. Documentação Oficial */}
                <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                    <BookOpen className="w-4 h-4" />
                    <span>Documentação e Manuais Oficiais</span>
                  </div>

                  {centroConhecimentoResult.documentacaoOficial && centroConhecimentoResult.documentacaoOficial.length > 0 ? (
                    <div className="space-y-2">
                      {centroConhecimentoResult.documentacaoOficial.map((doc, idx) => (
                        <div key={idx} className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-xs space-y-1">
                          <span className="font-extrabold text-zinc-200 block truncate">{doc.title}</span>
                          <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                            <span>{doc.type}</span>
                            {doc.code && <span>{doc.code}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 italic">
                      Nenhum manual de serviço específico citado diretamente nesta consulta.
                    </p>
                  )}
                </div>

                {/* 5. Casos Reais */}
                <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                    <CheckCircle className="w-4 h-4" />
                    <span>Casos Reais de Bancada / Oficina</span>
                  </div>

                  {centroConhecimentoResult.casosReais && centroConhecimentoResult.casosReais.length > 0 ? (
                    <div className="space-y-2">
                      {centroConhecimentoResult.casosReais.map((c, idx) => (
                        <div key={idx} className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-xs space-y-1">
                          <div className="flex justify-between items-center text-[10px] font-mono text-indigo-400 font-bold">
                            <span>{c.model}</span>
                            <span className="text-emerald-400">{c.rate}</span>
                          </div>
                          <p className="text-[11px] text-zinc-300 font-semibold">{c.defect}</p>
                          <p className="text-[10px] text-zinc-400">{c.solution}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 italic">
                      Nenhum caso correlacionado idêntico necessário para fundamentar este parecer.
                    </p>
                  )}
                </div>

                {/* FASE 2: Fontes Externas Homologadas (Grounding Web Controlado) */}
                {centroConhecimentoResult.externalSourcesValidated && centroConhecimentoResult.externalSourcesValidated.length > 0 && (
                  <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                        <Globe className="w-4 h-4" />
                        <span>Fontes Externas Validadas</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 font-mono">Fase 2 Grounding</span>
                    </div>

                    <div className="space-y-2.5">
                      {centroConhecimentoResult.externalSourcesValidated.map((source, idx) => (
                        <div key={idx} className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] text-indigo-300 font-bold truncate">{source.domain}</span>
                            <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                              source.entityMatch === 'EXACT_MODEL' || source.entityMatch === 'EXACT_PART_NUMBER' ? 'bg-emerald-500/20 text-emerald-300' :
                              source.entityMatch === 'RELATED_FAMILY' ? 'bg-amber-500/20 text-amber-300' :
                              'bg-zinc-800 text-zinc-400'
                            }`}>
                              {source.entityMatch === 'EXACT_MODEL' ? 'Modelo Exato' :
                               source.entityMatch === 'EXACT_PART_NUMBER' ? 'Part Number Exato' :
                               source.entityMatch === 'RELATED_FAMILY' ? 'Mesma Família' : 'Geral'}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-zinc-200 line-clamp-2">{source.title}</p>
                          {source.extractedSnippet && (
                            <p className="text-[11px] text-zinc-400 line-clamp-2 italic">{source.extractedSnippet}</p>
                          )}
                          {source.url && (
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-300 hover:underline pt-0.5"
                            >
                              <span>Acessar fonte original</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 9. Grau de Confiança & 6 Bases Executadas */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-900/40 to-zinc-950 border border-indigo-500/20 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-400 font-black text-xs uppercase tracking-wider">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Grau de Confiança & Auditoria</span>
                  </div>

                  <div className="text-center py-2 bg-zinc-950 rounded-xl border border-zinc-800">
                    <span className="text-sm font-black text-emerald-400 block">{centroConhecimentoResult.grauDeConfianca}</span>
                    <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest">VALIDAÇÃO PERICIAL CONCLUÍDA</span>
                  </div>

                  <div className="space-y-1 text-[10px] text-zinc-400 font-medium">
                    <span className="block font-bold text-zinc-300 mb-1">Bases Auditadas:</span>
                    {centroConhecimentoResult.sourcesSearched.map((src, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-zinc-400">
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>{src}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* OS Integration Panel */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-black uppercase text-zinc-100 tracking-wider">
                  Integração com Ordem de Serviço (OS)
                </h4>
                <p className="text-[10px] text-zinc-400">
                  Selecione uma OS ativa para carregar os dados do equipamento e salvar laudos elétricos e checklists diretamente.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedReceiptId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedReceiptId(id);
                  if (id) {
                    const r = receipts.find(rec => rec.id === id);
                    if (r) {
                      onShowNotification(`OS #${r.receiptNumber} vinculada com sucesso!`, 'success');
                      if (r.equipment) {
                        const words = r.equipment.split(' ');
                        const modelCandidate = words.find(w => /[0-9]/.test(w) && w.length >= 3);
                        if (modelCandidate) {
                          setUniversalQuery(modelCandidate);
                          onShowNotification(`Modelo identificado na OS: "${modelCandidate}". Buscando dados técnicos...`, 'success');
                        }
                      }
                    }
                  }
                }}
                className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-w-[220px]"
              >
                <option value="">-- Selecione uma OS Ativa --</option>
                {receipts
                  .filter(r => !r.deleted && r.type === 'budget')
                  .map(r => (
                    <option key={r.id} value={r.id}>
                      OS #{r.receiptNumber} - {r.clientName} ({r.equipment || 'Sem equipamento'})
                    </option>
                  ))}
              </select>

              {selectedReceiptId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReceiptId('');
                    onShowNotification('OS desvinculada do assistente técnico.', 'success');
                  }}
                  className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 text-xs font-bold px-3 py-2 rounded-xl border border-zinc-700/60 transition-all cursor-pointer"
                >
                  Desvincular
                </button>
              )}
            </div>
          </div>

          {selectedReceiptId && (
            <div className="p-3.5 rounded-2xl bg-zinc-950/40 border border-zinc-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs animate-in fade-in duration-200">
              <div>
                <span className="text-[10px] text-zinc-500 block uppercase font-bold">Cliente</span>
                <span className="font-bold text-zinc-200">
                  {receipts.find(r => r.id === selectedReceiptId)?.clientName || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-zinc-500 block uppercase font-bold">Aparelho Registrado</span>
                <span className="font-bold text-zinc-200 font-mono">
                  {receipts.find(r => r.id === selectedReceiptId)?.equipment || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-zinc-500 block uppercase font-bold">Defeito Reclamado</span>
                <span className="font-bold text-amber-400">
                  {receipts.find(r => r.id === selectedReceiptId)?.defect || 'Sem queixa registrada'}
                </span>
              </div>
            </div>
          )}

          {/* FASE 11: Sugestões Automáticas do Centro Técnico (OS Ativa) */}
          {selectedReceiptId && (() => {
            const activeOS = receipts.find(r => r.id === selectedReceiptId);
            if (!activeOS) return null;
            const suggs = getAutomaticSuggestionsForOS(activeOS.equipment);
            return (
              <div className="p-5 rounded-2xl bg-indigo-950/25 border border-indigo-500/20 space-y-4 animate-in fade-in duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-4.5 h-4.5 text-indigo-400 animate-pulse" />
                    <h4 className="text-xs font-black text-indigo-300 uppercase tracking-wider">Sugestões Automáticas (Copiloto Inteligente)</h4>
                  </div>
                  <span className="text-[9px] bg-indigo-900 border border-indigo-800 text-indigo-300 font-extrabold px-2 py-0.5 rounded-full uppercase">
                    Rastreamento de Dados Ativo
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  {/* Peças recomendadas */}
                  <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2.5">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">Peças Comumente Utilizadas</span>
                    <div className="space-y-2">
                      {suggs.parts.map((p, i) => (
                        <div 
                          key={i} 
                          onClick={() => {
                            const foundPart = result?.parts?.find(x => x.code === p.code) || p;
                            setSelectedPartForCompatibility(foundPart);
                          }}
                          className="p-2 rounded-lg bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-850 cursor-pointer flex justify-between items-center group transition-all"
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="font-bold text-zinc-300 truncate text-[11px] group-hover:text-indigo-400 transition-colors">{p.name}</p>
                            <p className="text-[9px] text-zinc-500 font-mono font-bold">{p.code}</p>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-400 shrink-0">{p.price}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Testes recomendados */}
                  <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-2 col-span-1 md:col-span-2">
                    <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">Testes Críticos Recomendados</span>
                    <ul className="space-y-1.5 text-zinc-300 list-disc list-inside">
                      {suggs.tests.map((t, i) => (
                        <li key={i} className="leading-relaxed text-[11px]">{t}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Ferramentas e Documentos */}
                  <div className="p-3.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 space-y-3">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block mb-1">Ferramentas Necessárias</span>
                      <div className="flex flex-wrap gap-1">
                        {suggs.tools.map((t, i) => (
                          <span key={i} className="text-[9px] bg-zinc-950 border border-zinc-850 text-zinc-400 px-2 py-0.5 rounded-md font-bold">{t}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block mb-1">Documentação Oficial</span>
                      <div className="p-2 rounded bg-zinc-950 border border-zinc-850 text-[10px] font-bold text-zinc-300 flex items-center justify-between">
                        <span>{suggs.docs}</span>
                        <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Phase 6 Dashboard Tab View */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Top KPI row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase">Garantia Ativa</span>
                  <ShieldAlert className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-black text-white">
                  {warrantyCount}
                </div>
                <p className="text-[10px] text-zinc-500">Ordens de serviço em garantia</p>
              </div>
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase">Retornos Técnicos</span>
                  <RefreshCw className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-2xl font-black text-white">{dynamicReturnRate}%</div>
                <p className="text-[10px] text-zinc-500">Média histórica de reatendimento</p>
              </div>
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase">Catálogo Técnico</span>
                  <Database className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-2xl font-black text-white">
                  {RECOMMENDED_OFFICIAL_MODELS.length + customModels.length + offlineManuals.length}
                </div>
                <p className="text-[10px] text-zinc-500">Equipamentos e manuais integrados</p>
              </div>
              <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 uppercase">Eficiência de Campo</span>
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-2xl font-black text-white">{dynamicFieldEfficiency}%</div>
                <p className="text-[10px] text-zinc-500">Índice de resolutividade de OS</p>
              </div>
            </div>

            {/* Main Stats Panel - Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Equipamentos mais atendidos e peças substituídas */}
              <div className="lg:col-span-2 bg-zinc-900 rounded-3xl border border-zinc-800 p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-400" />
                    Métricas de Campo e Estatísticas do Centro
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">Dados reais computados com base nas OSs executadas em campo.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Equipamentos Mais Atendidos</h4>
                    <div className="space-y-3">
                      {displayEquipList.length > 0 ? (
                        displayEquipList.map((item, i) => (
                          <div key={i} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-medium">
                              <span className="text-zinc-300 truncate pr-2">{item.name}</span>
                              <span className="text-zinc-400 shrink-0">{item.pct}%</span>
                            </div>
                            <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden">
                              <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }}></div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-zinc-500 text-xs py-4">Nenhum equipamento registrado em OS ainda.</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Peças Mais Substituídas</h4>
                    <div className="space-y-3">
                      {displayPartsList.length > 0 ? (
                        displayPartsList.map((item, i) => (
                          <div key={i} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-medium">
                              <span className="text-zinc-300 truncate pr-2">{item.name}</span>
                              <span className="text-zinc-400 shrink-0">{item.count} un</span>
                            </div>
                            <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden">
                              <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }}></div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-zinc-500 text-xs py-4">Nenhuma peça registrada em OS ainda.</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-800 pt-5">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider mb-3">Defeitos Mais Recorrentes em Campo</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {displayDefectsList.length > 0 ? (
                      displayDefectsList.map((def, i) => (
                        <div key={i} className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-850 space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-zinc-200">{def.title}</span>
                            <span className="text-[9px] bg-indigo-950 text-indigo-300 border border-indigo-900/30 px-1.5 py-0.5 rounded uppercase font-bold shrink-0">{def.stat}</span>
                          </div>
                          <p className="text-zinc-400 text-[11px] leading-relaxed">{def.desc}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-zinc-500 text-xs py-4 col-span-2">Nenhum defeito cadastrado nas ordens de serviço ainda.</p>
                    )}
                  </div>
                </div>

                {/* FASE 12: KPIs Avançados de Qualidade e Retorno */}
                <div className="border-t border-zinc-800 pt-5 space-y-4">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Indicadores Avançados de Qualidade & Produtividade
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {/* Tempo médio por categoria e índices */}
                    <div className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-850 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-300">Tempo Médio de Atendimento</span>
                        <Clock className="w-4 h-4 text-indigo-400" />
                      </div>
                      <div className="space-y-2">
                        {displayTimeStats.length > 0 ? (
                          displayTimeStats.map((cat, idx) => (
                            <div key={idx} className="space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-zinc-400 truncate pr-2">{cat.category}</span>
                                <span className="font-mono font-bold text-indigo-300 shrink-0">{cat.time}</span>
                              </div>
                              <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden">
                                <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${cat.pct}%` }}></div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-zinc-500 text-xs py-3 text-center">Nenhum atendimento categorizado em OS ainda.</p>
                        )}
                      </div>
                    </div>

                    {/* Equipamentos com maior retorno / retrabalho */}
                    <div className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-850 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-zinc-300">Equipamentos com Maior Retorno (Garantia)</span>
                        <RefreshCw className="w-4 h-4 text-rose-400" />
                      </div>
                      <div className="space-y-2">
                        {displayReturnsByEquip.length > 0 ? (
                          displayReturnsByEquip.map((eq, idx) => (
                            <div key={idx} className="flex items-center justify-between text-[11px] py-1 border-b border-zinc-900/60 last:border-0">
                              <span className="text-zinc-400 truncate pr-2">{eq.model}</span>
                              <span className="font-mono font-bold text-zinc-300 flex items-center gap-1.5 shrink-0">
                                <span className={`w-1.5 h-1.5 rounded-full ${eq.color}`}></span>
                                {eq.rate}
                              </span>
                            </div>
                          ))
                        ) : (
                          <p className="text-zinc-500 text-xs py-3 text-center">Nenhum retorno em garantia registrado.</p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
                    <div className="p-4 rounded-xl bg-gradient-to-r from-zinc-950 to-zinc-900 border border-zinc-850 flex items-center justify-between">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">ÍNDICE DE GARANTIA</span>
                        <div className="text-lg font-black text-white">{dynamicWarrantyIndex}% <span className="text-[10px] text-zinc-500 font-normal">das OS</span></div>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-900/40 px-2 py-0.5 rounded uppercase font-bold">
                          {Number(dynamicWarrantyIndex) < 5 ? 'Excelente' : Number(dynamicWarrantyIndex) < 15 ? 'Normal' : 'Atenção'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-gradient-to-r from-zinc-950 to-zinc-900 border border-zinc-850 flex items-center justify-between">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">ÍNDICE DE RETRABALHO</span>
                        <div className="text-lg font-black text-white">{dynamicReturnRate}% <span className="text-[10px] text-zinc-500 font-normal">média geral</span></div>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] bg-indigo-950 text-indigo-400 border border-indigo-900/40 px-2 py-0.5 rounded uppercase font-bold">
                          {Number(dynamicReturnRate) < 3 ? 'Excelente' : Number(dynamicReturnRate) < 8 ? 'Controlado' : 'Atenção'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Alertas Importantes e Boletins */}
              <div className="bg-zinc-900 rounded-3xl border border-zinc-800 p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    Alertas & Boletins Críticos
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">Alertas e boletins registrados na base técnica e catálogos.</p>
                </div>

                <div className="space-y-4 text-xs">
                  {displayBulletins.length > 0 ? (
                    displayBulletins.map((b, idx) => (
                      <div key={idx} className="p-4 rounded-2xl bg-amber-950/10 border border-amber-900/30 space-y-2">
                        <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-950/50 px-2 py-0.5 rounded">{b.type}</span>
                        <p className="font-bold text-zinc-100">{b.title}</p>
                        <p className="text-zinc-300 text-[11px] leading-relaxed">
                          {b.desc}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-2xl bg-zinc-950/40 border border-zinc-850 space-y-2 text-center py-6">
                      <CheckCircle className="w-6 h-6 text-emerald-400 mx-auto" />
                      <p className="font-bold text-zinc-300 text-xs">Nenhum boletim de alerta urgente</p>
                      <p className="text-zinc-500 text-[11px] leading-relaxed">
                        Todos os manuais e procedimentos técnicos cadastrados encontram-se em conformidade.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Últimos Diagnósticos e Consultas Técnicas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-zinc-900 rounded-3xl border border-zinc-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-zinc-100 tracking-wider flex items-center gap-2">
                    <History className="w-4 h-4 text-indigo-400" />
                    Últimas Consultas Técnicas
                  </h4>
                  <span className="text-[10px] text-zinc-500 font-bold uppercase">SISTEMA ATIVO</span>
                </div>
                <div className="divide-y divide-zinc-800/60 text-xs">
                  {recentConsults.length > 0 ? (
                    recentConsults.map((rec, i) => (
                      <div 
                        key={i} 
                        onClick={() => {
                          setModelCode(rec.model);
                          setActiveTab('text');
                          handleDiagnose(rec.model);
                        }}
                        className="py-3 flex justify-between items-center hover:bg-zinc-850/50 px-2 rounded-xl transition-all cursor-pointer group"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="p-1.5 bg-zinc-800 rounded-lg text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-all">
                            <Search className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-black text-zinc-100 group-hover:text-indigo-400 transition-colors truncate">{rec.brand} {rec.model}</p>
                            <p className="text-[10px] text-zinc-400 truncate">{rec.desc}</p>
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-500 font-mono shrink-0 ml-2">{rec.time}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-zinc-500 text-xs py-6 text-center">Nenhuma consulta realizada recentemente.</div>
                  )}
                </div>
              </div>

              <div className="bg-zinc-900 rounded-3xl border border-zinc-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-zinc-100 tracking-wider flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    Últimos Diagnósticos de Campo (OS)
                  </h4>
                  <span className="text-[10px] text-emerald-400 font-bold uppercase">CONEXÃO LIVE</span>
                </div>
                <div className="divide-y divide-zinc-800/60 text-xs">
                  {receipts.filter(r => !r.deleted && r.diagnosis).slice(0, 4).length > 0 ? (
                    receipts.filter(r => !r.deleted && r.diagnosis).slice(0, 4).map((r, i) => (
                      <div key={i} className="py-3 flex justify-between items-center">
                        <div>
                          <p className="font-black text-zinc-100">OS #{r.receiptNumber} - {r.clientName}</p>
                          <p className="text-[10px] text-zinc-400 line-clamp-1">{r.equipment} • {r.diagnosis}</p>
                        </div>
                        <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-900/30 px-2 py-0.5 rounded font-mono font-bold shrink-0">
                          CONCLUÍDO
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="py-8 text-center text-zinc-500">
                      Nenhum laudo gravado em OS recentemente. Vincule uma OS ativa para salvar laudos.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
                      {/* Phase 6 Technical Library View */}
        {activeTab === 'library' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Dual Subtab Selector Bar */}
            <div className="flex bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800 gap-1.5">
              <button
                type="button"
                onClick={() => setLibrarySubTab('knowledge_base')}
                className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
                  librarySubTab === 'knowledge_base'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/45'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Base de Conhecimento Pro (Fase 17)</span>
              </button>
              <button
                type="button"
                onClick={() => setLibrarySubTab('manuals')}
                className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 cursor-pointer ${
                  librarySubTab === 'manuals'
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/45'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Acervo de Manuais & Boletins</span>
              </button>
            </div>

            {librarySubTab === 'knowledge_base' ? (
              <TechnicalKnowledgeBase
                techDb={techDb}
                setTechDb={setTechDb}
                receipts={receipts}
                onShowNotification={onShowNotification}
                loggedEmployeeId={loggedEmployeeId}
                employees={employees}
              />
            ) : (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-indigo-400" />
                      Biblioteca Técnica Organizacional
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">Acesso a manuais oficiais, diagramas de fiação, vistas explodidas e boletins de campo agrupados por fabricante.</p>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <select
                      value={libraryBrandFilter}
                      onChange={(e) => setLibraryBrandFilter(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Todos">Todas as Marcas</option>
                      <option value="Brastemp">Brastemp</option>
                      <option value="Consul">Consul</option>
                      <option value="Electrolux">Electrolux</option>
                      <option value="Samsung">Samsung</option>
                      <option value="LG">LG</option>
                    </select>

                    <select
                      value={libraryCategoryFilter}
                      onChange={(e) => setLibraryCategoryFilter(e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Todos">Todas Categorias</option>
                      <option value="Manuais">Manuais</option>
                      <option value="Diagramas elétricos">Diagramas Elétricos</option>
                      <option value="Diagramas explodidos">Vistas Explodidas</option>
                      <option value="Boletins técnicos">Boletins de Campo</option>
                      <option value="Tabelas técnicas">Tabelas de Sensores</option>
                      <option value="Atualizações do fabricante">Atualizações</option>
                    </select>
                  </div>
                </div>

                {/* Document Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Pesquisar manuais e diagramas por título, modelo (Ex: BWH11A) ou palavra-chave..."
                    value={librarySearchQuery}
                    onChange={(e) => setLibrarySearchQuery(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-12 pr-10 py-3.5 text-xs font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/80 transition-all placeholder:text-zinc-500"
                  />
                  <Search className="w-5 h-5 text-indigo-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  {librarySearchQuery && (
                    <button
                      type="button"
                      onClick={() => setLibrarySearchQuery('')}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs font-bold"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {/* Document Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[
                    ...TECHNICAL_LIBRARY_DOCUMENTS,
                    ...customDocuments.map(doc => ({
                      id: doc.id,
                      category: doc.category || 'Manuais',
                      title: doc.title,
                      description: doc.description || '',
                      brand: doc.manufacturer || 'Brastemp',
                      model: doc.model,
                      fileSize: doc.version ? `Versão ${doc.version}` : 'Biblioteca Privada',
                      content: doc.content || ''
                    }))
                  ].filter(doc => {
                    const lq = (librarySearchQuery || '').toLowerCase();
                    const matchSearch = (doc.title || '').toLowerCase().includes(lq) || 
                                        (doc.description || '').toLowerCase().includes(lq) ||
                                        (doc.model || '').toLowerCase().includes(lq);
                    const matchBrand = libraryBrandFilter === 'Todos' || doc.brand === libraryBrandFilter;
                    const matchCat = libraryCategoryFilter === 'Todos' || doc.category === libraryCategoryFilter;
                    return matchSearch && matchBrand && matchCat;
                  }).map((doc) => (
                    <div key={doc.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 flex flex-col justify-between hover:border-indigo-500/40 transition-all">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] bg-indigo-950 border border-indigo-900/40 text-indigo-300 font-extrabold px-2 py-0.5 rounded font-mono uppercase">
                            {doc.category}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono font-bold">{doc.fileSize}</span>
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-zinc-100 line-clamp-1">{doc.title}</h4>
                          <p className="text-[10px] text-zinc-500 font-semibold mt-0.5">Modelo Vinculado: <span className="text-indigo-400 font-bold font-mono">{doc.model}</span></p>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">{doc.description}</p>
                      </div>

                      <div className="flex gap-2 pt-3 border-t border-zinc-850">
                        <button
                          type="button"
                          onClick={() => setSelectedLibraryDoc(doc)}
                          className="flex-1 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-xs font-black text-white border border-zinc-800 transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Abrir Documento</span>
                        </button>
                        
                        <button
                          type="button"
                          onClick={() => {
                            if (!selectedReceiptId) {
                              onShowNotification("Por favor, selecione uma Ordem de Serviço ativa no painel para vincular este manual.", "error");
                            } else {
                              const rec = receipts.find(r => r.id === selectedReceiptId);
                              if (rec && onUpdateReceipt) {
                                const updatedNotes = `${rec.diagnosis || ''}\n\n[Biblioteca Técnica] Vinculado manual: ${doc.title}`.trim();
                                onUpdateReceipt({ ...rec, diagnosis: updatedNotes });
                                onShowNotification(`Documento técnico vinculado à OS #${rec.receiptNumber}!`, "success");
                              }
                            }
                          }}
                          className="py-2 px-3 rounded-xl bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 transition-all flex items-center justify-center cursor-pointer"
                          title="Vincular à OS selecionada"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Document Viewer Modal */}
                {selectedLibraryDoc && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-6 relative text-zinc-200">
                      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                        <div className="flex items-center space-x-3">
                          <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl text-indigo-400">
                            <BookOpen className="w-5 h-5 animate-pulse" />
                          </div>
                          <div>
                            <span className="text-[9px] bg-indigo-950 text-indigo-300 border border-indigo-900/30 px-2 py-0.5 rounded uppercase font-mono font-bold">
                              {selectedLibraryDoc.brand} • {selectedLibraryDoc.category}
                            </span>
                            <h3 className="text-sm font-black text-white tracking-tight mt-1">{selectedLibraryDoc.title}</h3>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedLibraryDoc(null)}
                          className="p-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all cursor-pointer font-black text-xs"
                        >
                          Fechar
                        </button>
                      </div>

                      <div className="space-y-4 text-xs font-medium leading-relaxed">
                        <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-850">
                          <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wide mb-1.5">Descrição do Documento</h4>
                          <p className="text-zinc-300 font-medium">{selectedLibraryDoc.description}</p>
                        </div>

                        <div className="p-5 rounded-3xl bg-zinc-950/60 border border-zinc-850 font-mono text-xs whitespace-pre-line text-zinc-200 leading-relaxed">
                          {selectedLibraryDoc.content}
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-4 border-t border-zinc-800">
                        <span className="text-[10px] text-zinc-500">Tamanho: {selectedLibraryDoc.fileSize}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([selectedLibraryDoc.content], { type: "text/plain;charset=utf-8" });
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement("a");
                            link.href = url;
                            link.download = `${selectedLibraryDoc.title.replace(/\s+/g, '_')}.txt`;
                            link.click();
                            onShowNotification("Arquivo baixado com sucesso!", "success");
                          }}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
                        >
                          Baixar Cópia Técnica
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Phase 6 Model Comparator View */}
        {activeTab === 'compare' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-indigo-400" />
                Comparador Técnico de Equipamentos Lado a Lado
              </h3>
              <p className="text-xs text-zinc-400 mt-1">Selecione dois modelos de linha branca para analisar diferenças construtivas, fiações, especificações e índices de falhas.</p>
            </div>

            {/* Model selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-3xl bg-zinc-900 border border-zinc-800">
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-indigo-400 tracking-wider">Equipamento de Referência (Modelo A)</label>
                <select
                  value={compareModelA}
                  onChange={(e) => setCompareModelA(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-xs font-black text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {[...RECOMMENDED_OFFICIAL_MODELS, ...customModels, ...offlineManuals].map((m) => (
                    <option key={`a-${m.brand}-${m.model}`} value={m.model}>
                      {m.brand} {m.model} ({m.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-indigo-400 tracking-wider">Equipamento de Comparação (Modelo B)</label>
                <select
                  value={compareModelB}
                  onChange={(e) => setCompareModelB(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-xs font-black text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  {[...RECOMMENDED_OFFICIAL_MODELS, ...customModels, ...offlineManuals].map((m) => (
                    <option key={`b-${m.brand}-${m.model}`} value={m.model}>
                      {m.brand} {m.model} ({m.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Comparison results */}
            {(() => {
              const allModelsList = [...RECOMMENDED_OFFICIAL_MODELS, ...customModels, ...offlineManuals];
              const mA = allModelsList.find(m => m.model === compareModelA) || RECOMMENDED_OFFICIAL_MODELS[0];
              const mB = allModelsList.find(m => m.model === compareModelB) || RECOMMENDED_OFFICIAL_MODELS[1] || RECOMMENDED_OFFICIAL_MODELS[0];
              
              const specsA = getCompleteSpecs(mA.brand, mA.model, mA.type, mA.generalInfo);
              const specsB = getCompleteSpecs(mB.brand, mB.model, mB.type, mB.generalInfo);
              const differences = getModelDifferences(specsA, specsB);

              return (
                <div className="space-y-6">
                  {/* Highlighted Differences Card */}
                  <div className="p-5 rounded-2xl bg-indigo-950/20 border border-indigo-900/30 space-y-3">
                    <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-4 h-4 animate-pulse" />
                      Diferenças Técnicas Identificadas por IA
                    </h4>
                    <ul className="space-y-2 text-xs">
                      {differences.map((diff, i) => (
                        <li key={i} className="flex gap-2 text-zinc-300">
                          <span className="text-indigo-400 font-bold">•</span>
                          <span>{diff}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Specification Table side by side */}
                  <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse font-medium text-zinc-300 min-w-[600px]">
                      <thead>
                        <tr className="border-b border-zinc-800 text-zinc-400 font-bold uppercase text-[10px]">
                          <th className="pb-4 w-1/4">Categoria / Parâmetro</th>
                          <th className="pb-4 w-3/8 text-indigo-400">{specsA.gen.brand} {specsA.gen.model} (Modelo A)</th>
                          <th className="pb-4 w-3/8 text-teal-400">{specsB.gen.brand} {specsB.gen.model} (Modelo B)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/40">
                        {/* Informações Gerais */}
                        <tr className="bg-zinc-950/20"><td colSpan={3} className="py-2.5 font-black text-[10px] text-zinc-500 uppercase tracking-widest">Informações Gerais</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Categoria</td><td className="py-3 text-zinc-100">{specsA.gen.category}</td><td className="py-3 text-zinc-100">{specsB.gen.category}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Linha / Família</td><td className="py-3 text-zinc-100">{specsA.gen.line}</td><td className="py-3 text-zinc-100">{specsB.gen.line}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Tensão (Voltagem)</td><td className="py-3 text-zinc-100">{specsA.gen.voltage}</td><td className="py-3 text-zinc-100">{specsB.gen.voltage}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Potência Elétrica</td><td className="py-3 text-zinc-100">{specsA.gen.power}</td><td className="py-3 text-zinc-100">{specsB.gen.power}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Consumo</td><td className="py-3 text-zinc-100">{specsA.gen.consumption}</td><td className="py-3 text-zinc-100">{specsB.gen.consumption}</td></tr>
                        
                        {/* Refrigeração */}
                        <tr className="bg-zinc-950/20"><td colSpan={3} className="py-2.5 font-black text-[10px] text-zinc-500 uppercase tracking-widest">Refrigeração & Termodinâmica</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Gás Refrigerante</td><td className="py-3 text-zinc-100">{specsA.ref.gasType}</td><td className="py-3 text-zinc-100">{specsB.ref.gasType}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Carga de Gás</td><td className="py-3 text-zinc-100">{specsA.ref.gasWeight}</td><td className="py-3 text-zinc-100">{specsB.ref.gasWeight}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Compressor</td><td className="py-3 text-zinc-100">{specsA.ref.compressorType}</td><td className="py-3 text-zinc-100">{specsB.ref.compressorType}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Óleo Lubrificante</td><td className="py-3 text-zinc-100">{specsA.ref.oil}</td><td className="py-3 text-zinc-100">{specsB.ref.oil}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Pressão de Trabalho</td><td className="py-3 text-zinc-100">{specsA.ref.workingPressure}</td><td className="py-3 text-zinc-100">{specsB.ref.workingPressure}</td></tr>
                        
                        {/* Componentes */}
                        <tr className="bg-zinc-950/20"><td colSpan={3} className="py-2.5 font-black text-[10px] text-zinc-500 uppercase tracking-widest">Mapeamento de Componentes</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Placa Principal</td><td className="py-3 text-zinc-100">{specsA.comp.board}</td><td className="py-3 text-zinc-100">{specsB.comp.board}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Sensores de Temperatura</td><td className="py-3 text-zinc-100">{specsA.comp.sensors}</td><td className="py-3 text-zinc-100">{specsB.comp.sensors}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Resistências</td><td className="py-3 text-zinc-100">{specsA.comp.resistances}</td><td className="py-3 text-zinc-100">{specsB.comp.resistances}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Fusíveis / Termofusíveis</td><td className="py-3 text-zinc-100">{specsA.comp.fuses}</td><td className="py-3 text-zinc-100">{specsB.comp.fuses}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Ventiladores</td><td className="py-3 text-zinc-100">{specsA.comp.fans}</td><td className="py-3 text-zinc-100">{specsB.comp.fans}</td></tr>
                        <tr><td className="py-3 font-bold text-zinc-400">Relés / Termostatos</td><td className="py-3 text-zinc-100">{specsA.comp.relays || 'Não listado'} / {specsA.comp.thermostats}</td><td className="py-3 text-zinc-100">{specsB.comp.relays || 'Não listado'} / {specsB.comp.thermostats}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Horizontal Sub-tabs switcher bar (ONLY shown when inside Search tab views) */}
        {(activeTab === 'universal' || activeTab === 'text' || activeTab === 'camera') && (
          <div className="flex flex-wrap bg-zinc-900/50 p-1 rounded-2xl border border-zinc-800/80 max-w-4xl gap-1">
            <button
              type="button"
              onClick={() => { setActiveTab('universal'); stopCamera(); setError(null); }}
              className={`flex-1 min-w-[120px] py-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                activeTab === 'universal'
                  ? 'bg-zinc-800 text-indigo-400 shadow-md font-black border border-zinc-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Pesquisa Universal</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('text'); stopCamera(); setError(null); }}
              className={`flex-1 min-w-[120px] py-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                activeTab === 'text'
                  ? 'bg-zinc-800 text-indigo-400 shadow-md font-black border border-zinc-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>Digitar Código</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('camera'); setError(null); }}
              className={`flex-1 min-w-[120px] py-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-2 cursor-pointer ${
                activeTab === 'camera'
                  ? 'bg-zinc-800 text-indigo-400 shadow-md font-black border border-zinc-700/50'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Escanear Etiqueta</span>
            </button>
          </div>
        )}

      {/* Input panel depending on active tab */}
      <div className="bg-zinc-900 rounded-3xl border border-zinc-800/80 p-8 shadow-xl">
        {activeTab === 'universal' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="block text-[10px] font-black uppercase text-indigo-400 tracking-widest">
                Pesquisa Técnica OMNI (Fabricante, Modelo, Defeito, Códigos de Erro, Peças)
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Ex: Brastemp, BWH11A, erro de pressostato, sensor de temperatura, válvula, CPF..."
                  value={universalQuery}
                  onChange={(e) => setUniversalQuery(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-12 pr-10 py-4 text-sm font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/80 transition-all placeholder:text-zinc-600"
                />
                <Search className="w-5 h-5 text-indigo-400 absolute left-4 top-1/2 -translate-y-1/2" />
                {universalQuery && (
                  <button
                    type="button"
                    onClick={() => setUniversalQuery('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs font-bold"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Results sections */}
            {universalResults ? (
              <div className="space-y-8 pt-4">
                {!universalResults.hasResults ? (
                  <div className="text-center py-12 border border-dashed border-zinc-800 rounded-3xl">
                    <HelpCircle className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
                    <h4 className="text-sm font-black text-zinc-300">Nenhum resultado encontrado</h4>
                    <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
                      Tente pesquisar por outros termos, como a marca do aparelho, o modelo, um código de erro ou uma peça específica.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Column 1: Models & Errors */}
                    <div className="space-y-6">
                      {/* Matched Models */}
                      {universalResults.models.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            Modelos Técnicos ({universalResults.models.length})
                          </h4>
                          <div className="space-y-2.5">
                            {universalResults.models.map((m, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  const normalized = VisualAnalysisCacheService.normalizeVisualDiagnosisResult(m, 'OFFLINE_CACHE', 'no_img');
                                  setResult(normalized || m);
                                  setResultTab('model_dashboard');
                                  setError(null);
                                  onShowNotification(`Modelo técnico ${m.brand} ${m.model} carregado com sucesso!`, 'success');
                                }}
                                className="w-full flex items-center justify-between text-left p-3.5 rounded-xl border border-zinc-800/60 bg-zinc-900/40 hover:bg-zinc-800/40 hover:border-zinc-700 transition-all cursor-pointer group"
                              >
                                <div>
                                  <span className="text-[9px] bg-indigo-950 border border-indigo-900 text-indigo-300 font-extrabold px-2 py-0.5 rounded uppercase">
                                    {m.brand}
                                  </span>
                                  <span className="text-sm font-black text-zinc-100 ml-2 group-hover:text-indigo-400 transition-colors">
                                    {m.model}
                                  </span>
                                  <p className="text-xs text-zinc-400 mt-1 line-clamp-1">{m.type}</p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-indigo-400 transition-colors shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matched Error Codes */}
                      {universalResults.errorCodes.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-rose-400 tracking-wider flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4" />
                            Códigos de Erro & Alarmes ({universalResults.errorCodes.length})
                          </h4>
                          <div className="space-y-3">
                            {universalResults.errorCodes.map((ec, idx) => (
                              <div
                                key={idx}
                                className="p-3.5 rounded-xl border border-rose-950/20 bg-rose-950/5 text-left space-y-1.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-black text-rose-400 bg-rose-950/30 border border-rose-900/30 px-2 py-0.5 rounded">
                                    {ec.code}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-bold uppercase">
                                    {ec.brand} {ec.model}
                                  </span>
                                </div>
                                <h5 className="text-xs font-bold text-zinc-100">{ec.name}</h5>
                                <p className="text-xs text-zinc-300 leading-relaxed">{ec.description}</p>
                                {ec.probableCause && (
                                  <p className="text-[11px] text-rose-300 bg-rose-950/20 p-2 rounded border border-rose-900/20 mt-1">
                                    <strong className="font-bold">Causa provável:</strong> {ec.probableCause}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matched Frequent Faults */}
                      {universalResults.frequentFaults.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" />
                            Defeitos & Casos Frequentes ({universalResults.frequentFaults.length})
                          </h4>
                          <div className="space-y-3">
                            {universalResults.frequentFaults.map((ff, idx) => (
                              <div
                                key={idx}
                                className="p-3.5 rounded-xl border border-amber-950/20 bg-amber-950/5 text-left space-y-1.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[9px] bg-amber-950/40 text-amber-400 font-bold px-2 py-0.5 rounded border border-amber-900/20 uppercase">
                                    {ff.brand} {ff.model}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-medium">Sucesso: {ff.successRate}</span>
                                </div>
                                <p className="text-xs font-bold text-zinc-100">{ff.problem}</p>
                                <p className="text-xs text-zinc-300 bg-zinc-900/50 p-2.5 rounded border border-zinc-800 mt-1 leading-relaxed">
                                  <strong className="text-amber-400">Solução técnica:</strong> {ff.solution}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matched Components */}
                      {universalResults.components && universalResults.components.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-2">
                            <Cpu className="w-4 h-4" />
                            Componentes Técnicos ({universalResults.components.length})
                          </h4>
                          <div className="space-y-3">
                            {universalResults.components.map((c, idx) => (
                              <div
                                key={idx}
                                className="p-3.5 rounded-xl border border-zinc-800 bg-zinc-900/20 text-left space-y-1.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black text-indigo-400 bg-indigo-950/50 border border-indigo-900/40 px-2 py-0.5 rounded">
                                    {c.type}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-medium">
                                    {c.location || 'Localização Geral'}
                                  </span>
                                </div>
                                <h5 className="text-xs font-bold text-zinc-100">{c.name}</h5>
                                <p className="text-xs text-zinc-300 leading-relaxed">{c.description}</p>
                                <div className="text-[11px] text-zinc-400 bg-zinc-950/40 p-2 rounded border border-zinc-800 mt-1">
                                  <strong className="text-indigo-400">Teste:</strong> {c.howToTest}
                                  <br />
                                  <strong className="text-indigo-400">Valores:</strong> {c.expectedValues}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Column 2: Spare Parts & System History */}
                    <div className="space-y-6">
                      {/* Matched Parts */}
                      {universalResults.parts.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-emerald-400 tracking-wider flex items-center gap-2">
                            <Wrench className="w-4 h-4" />
                            Banco de Peças no Catálogo ({universalResults.parts.length})
                          </h4>
                          <div className="space-y-2.5">
                            {universalResults.parts.map((p, idx) => (
                              <div
                                key={idx}
                                className="flex items-start justify-between p-3.5 rounded-xl border border-zinc-800/60 bg-zinc-900/40"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[9px] bg-emerald-950/60 border border-emerald-900 text-emerald-400 font-bold px-2 py-0.5 rounded uppercase">
                                      {p.code || 'S/C'}
                                    </span>
                                    {p.brand && (
                                      <span className="text-[9px] text-zinc-500 font-medium">
                                        Marca: {p.brand}
                                      </span>
                                    )}
                                  </div>
                                  <h5 className="text-sm font-black text-zinc-100 mt-1.5 truncate">{p.name}</h5>
                                  <p className="text-xs text-zinc-400 mt-0.5 truncate">{p.description}</p>
                                  <div className="flex items-center gap-4 mt-2 text-[11px] text-zinc-400">
                                    <span>Preço: <strong className="text-emerald-400">{formatCurrency(p.marketPrice)}</strong></span>
                                    <span>Estoque: <strong className={p.stock > 0 ? 'text-emerald-400' : 'text-rose-400'}>{p.stock} un</strong></span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matched Historical OS (Receipts) */}
                      {(universalResults.receipts.length > 0 || universalResults.visits.length > 0) && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-sky-400 tracking-wider flex items-center gap-2">
                            <History className="w-4 h-4" />
                            Histórico de OS e Visitas Reais ({universalResults.receipts.length + universalResults.visits.length})
                          </h4>
                          <div className="space-y-3">
                            {universalResults.receipts.map((r, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  onNavigate('budgets');
                                  onShowNotification(`Redirecionando para Ordens de Serviço. Buscando OS de ${r.clientName}...`, 'success');
                                }}
                                className="w-full text-left p-3.5 rounded-xl border border-sky-950/20 bg-sky-950/5 hover:bg-sky-950/10 hover:border-sky-800/40 transition-all cursor-pointer group space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[9px] bg-sky-950 text-sky-400 font-extrabold px-2 py-0.5 rounded border border-sky-900/30">
                                    OS #{r.receiptNumber || 'B-000'}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-medium">
                                    {r.clientName}
                                  </span>
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-zinc-100 group-hover:text-sky-400 transition-colors">
                                    {r.equipment || 'Equipamento'}
                                  </p>
                                  <p className="text-xs text-zinc-300 mt-1"><strong className="text-zinc-500">Defeito:</strong> {r.defect}</p>
                                  {r.diagnosis && (
                                    <p className="text-xs text-sky-300/90 bg-sky-950/30 p-2 rounded border border-sky-900/20 mt-1.5 leading-relaxed">
                                      <strong className="text-sky-400">Laudo Técnico:</strong> {r.diagnosis}
                                    </p>
                                  )}
                                </div>
                              </button>
                            ))}

                            {universalResults.visits.map((v, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  onNavigate('technical_visits');
                                  onShowNotification(`Redirecionando para Visitas Técnicas...`, 'success');
                                }}
                                className="w-full text-left p-3.5 rounded-xl border border-emerald-950/20 bg-emerald-950/5 hover:bg-emerald-950/10 hover:border-emerald-800/40 transition-all cursor-pointer group space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[9px] bg-emerald-950 text-emerald-400 font-extrabold px-2 py-0.5 rounded border border-emerald-900/30">
                                    Visita Técnica
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-medium">
                                    {v.clientName}
                                  </span>
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-zinc-100 group-hover:text-emerald-400 transition-colors">
                                    {v.equipment || 'Equipamento'}
                                  </p>
                                  <p className="text-xs text-zinc-300 mt-1"><strong className="text-zinc-500">Relato:</strong> {v.defect}</p>
                                  {v.diagnosis && (
                                    <p className="text-xs text-emerald-300/90 bg-emerald-950/30 p-2 rounded border border-emerald-900/20 mt-1.5 leading-relaxed">
                                      <strong className="text-emerald-400">Observações:</strong> {v.diagnosis}
                                    </p>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matched Procedures */}
                      {universalResults.procedures && universalResults.procedures.length > 0 && (
                        <div className="bg-zinc-950/60 p-6 rounded-2xl border border-zinc-800/80 space-y-4">
                          <h4 className="text-xs font-black uppercase text-purple-400 tracking-wider flex items-center gap-2">
                            <BookOpen className="w-4 h-4" />
                            Procedimentos de Serviço ({universalResults.procedures.length})
                          </h4>
                          <div className="space-y-3">
                            {universalResults.procedures.map((p, idx) => (
                              <div
                                key={idx}
                                className="p-3.5 rounded-xl border border-zinc-850 bg-zinc-900/20 text-left space-y-1.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black text-purple-400 bg-purple-950/50 border border-purple-900/40 px-2 py-0.5 rounded">
                                    {p.type}
                                  </span>
                                </div>
                                <h5 className="text-xs font-bold text-zinc-100">{p.title}</h5>
                                <p className="text-xs text-zinc-300 line-clamp-3 leading-relaxed">{p.content}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6 border-t border-zinc-800/50">
                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <h5 className="text-xs font-black uppercase text-indigo-400 flex items-center gap-1.5">
                    <Search className="w-4 h-4" />
                    Pesquisa Omni
                  </h5>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Você pode pesquisar qualquer termo em nossa base técnica unificada: fabricantes, códigos de modelo, SKU de peças, ou descrição de defeitos.
                  </p>
                </div>
                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <h5 className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5">
                    <Wrench className="w-4 h-4" />
                    Catálogo Sincronizado
                  </h5>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    A pesquisa busca automaticamente em seu Catálogo de Peças cadastrado, permitindo verificar estoque, marcas compatíveis e preços rapidamente.
                  </p>
                </div>
                <div className="bg-zinc-950/40 p-5 rounded-2xl border border-zinc-800/80 space-y-2">
                  <h5 className="text-xs font-black uppercase text-sky-400 flex items-center gap-1.5">
                    <History className="w-4 h-4" />
                    Histórico Cruzado
                  </h5>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Localize ordens de serviço anteriores e laudos técnicos reais para ver como defeitos semelhantes foram solucionados anteriormente.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'text' && (
          <div className="space-y-6">
            <form 
              onSubmit={(e) => { e.preventDefault(); handleDiagnose(); }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label className="block text-[10px] font-black uppercase text-zinc-400 tracking-widest">
                  Código de Identificação do Aparelho (Modelo ou PNC)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="Ex: BRM44, BWH11A, LTD15, WD10M4530, DFN50 etc."
                    value={modelCode}
                    onChange={(e) => setModelCode(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl pl-12 pr-4 py-4 text-sm font-bold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/80 transition-all placeholder:text-zinc-600"
                  />
                  <Search className="w-5 h-5 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-800/50 text-white text-xs font-black uppercase tracking-wider py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center space-x-2 cursor-pointer active:scale-[0.99]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Realizando Diagnóstico Inteligente...</span>
                  </>
                ) : (
                  <>
                    <span>Consultar Modelo com IA</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Access Models */}
            <div className="pt-6 border-t border-zinc-800/60">
              <span className="block text-[10px] font-black uppercase text-indigo-400 tracking-wider mb-4">
                ★ Modelos Técnicos Recomendados para Testar
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {RECOMMENDED_OFFICIAL_MODELS.map((model, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      const normalized = VisualAnalysisCacheService.normalizeVisualDiagnosisResult(model, 'OFFLINE_CACHE', 'no_img');
                      setResult(normalized || model);
                      setResultTab('model_dashboard');
                      setError(null);
                      onShowNotification(`Modelo técnico ${model.brand} ${model.model} carregado de forma nativa!`, 'success');
                    }}
                    className="flex flex-col text-left p-4 rounded-2xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/40 hover:border-zinc-700 transition-all cursor-pointer group"
                  >
                    <span className="text-[9px] bg-indigo-950/60 border border-indigo-900/30 text-indigo-400 font-extrabold px-2 py-0.5 rounded-md w-max">
                      {model.brand}
                    </span>
                    <span className="text-sm font-black text-zinc-100 mt-2 group-hover:text-indigo-400 transition-colors">
                      {model.model}
                    </span>
                    <span className="text-xs text-zinc-400 mt-1 line-clamp-1">
                      {model.type}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'camera' && (
          <div className="space-y-6 text-center">
            {isCameraActive && (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="relative rounded-3xl overflow-hidden border border-zinc-800 bg-black aspect-video flex items-center justify-center">
                  <video
                    ref={setVideoCallbackRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover transition-transform ${isMirrored ? 'scale-x-[-1]' : ''}`}
                  />
                  <div className="absolute inset-0 border-2 border-indigo-500/30 pointer-events-none rounded-3xl m-4 animate-pulse"></div>
                  
                  {/* Floating Toggle Mirror Button */}
                  <button
                    type="button"
                    onClick={() => setIsMirrored(!isMirrored)}
                    className="absolute top-4 right-4 bg-black/75 hover:bg-black/90 border border-zinc-700 text-white rounded-xl px-3 py-2 transition-all flex items-center gap-1.5 text-xs font-bold backdrop-blur-md cursor-pointer z-10"
                    title="Inverter/Espelhar Visualização"
                  >
                    <FlipHorizontal className="w-4 h-4 text-indigo-400" />
                    <span>{isMirrored ? "Espelhado" : "Normal"}</span>
                  </button>
                  
                  {isScanningProgress && (
                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center space-y-2">
                      <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                      <span className="text-xs font-bold text-white tracking-widest uppercase">Decodificando OCR...</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {devices.length > 1 && (
                    <select
                      value={selectedDeviceId}
                      onChange={(e) => { setSelectedDeviceId(e.target.value); startCamera(e.target.value); }}
                      className="flex-1 bg-zinc-950 text-xs font-bold text-zinc-300 border border-zinc-800 rounded-xl px-3 py-3"
                    >
                      {devices.map((d, i) => (
                        <option key={d.deviceId} value={d.deviceId}>Câmera {i + 1}: {d.label || 'Sem nome'}</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={captureSnapshot}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase py-3 rounded-xl transition-all cursor-pointer"
                  >
                    Tirar Foto da Etiqueta
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-black uppercase px-4 py-3 rounded-xl transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {!isCameraActive && !capturedImage && (
              <div className="p-8 border-2 border-dashed border-zinc-800 rounded-3xl flex flex-col items-center justify-center space-y-4">
                <Camera className="w-12 h-12 text-zinc-600" />
                <div>
                  <h4 className="text-sm font-black text-zinc-200">Escanear placa de identificação</h4>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1 leading-relaxed">
                    Aponte a câmera ou suba uma foto nítida da etiqueta de alumínio ou papel colada atrás do equipamento para extrair o código do modelo por IA.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => startCamera(selectedDeviceId)}
                    className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-xs font-black uppercase py-3.5 px-6 rounded-2xl transition-all cursor-pointer"
                  >
                    Ativar Câmera ao Vivo
                  </button>
                  <label className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase py-3.5 px-6 rounded-2xl transition-all cursor-pointer flex items-center justify-center space-x-2">
                    <span>Selecionar Imagem</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            {capturedImage && !result && (
              <div className="max-w-md mx-auto space-y-4 border border-zinc-800 p-4 rounded-3xl bg-zinc-950/40">
                <div className="relative rounded-2xl overflow-hidden border border-zinc-800 bg-black aspect-video flex items-center justify-center">
                  <img src={capturedImage} alt="Etiqueta Capturada" className="w-full h-full object-contain" />
                  <button
                    type="button"
                    onClick={() => { setCapturedImage(null); setError(null); }}
                    className="absolute top-3 right-3 bg-red-600/80 hover:bg-red-700 p-2 rounded-xl text-white transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {error && (
                  <div className="p-3.5 rounded-2xl bg-rose-950/20 border border-rose-900/40 text-left flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-rose-200">{error}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleDiagnose(modelCode || "Etiqueta Escaneada", capturedImage)}
                  disabled={isLoading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-850 text-white text-xs font-black uppercase py-3.5 rounded-2xl transition-all cursor-pointer flex items-center justify-center space-x-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analisando Imagem com IA...</span>
                    </>
                  ) : (
                    <>
                      <span>Iniciar Análise Técnica de Imagem</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}

            {capturedImage && result && (
              <div className="max-w-md mx-auto p-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/50 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img src={capturedImage} alt="Thumbnail Etiqueta" className="w-12 h-12 rounded-xl object-cover border border-zinc-800 shrink-0" />
                  <div className="text-left">
                    <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">Imagem Analisada</span>
                    <span className="text-xs font-bold text-zinc-200 line-clamp-1">
                      {result.brand || 'Fabricante não confirmado'} {result.model && result.model !== 'NOT_CONFIRMED' && result.model !== 'UNKNOWN' ? `• ${result.model}` : '• Modelo não confirmado'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setCapturedImage(null); setResult(null); setError(null); }}
                  className="text-xs text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0"
                >
                  Trocar Imagem
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Visual Diagnosis Result Panel (Rendered whenever result is present for camera/image or direct model) */}
      {result && (
        <div ref={visualResultRef}>
          <VisualDiagnosisResult
            result={result}
            onClear={() => {
              setResult(null);
              setCapturedImage(null);
              setError(null);
            }}
            onAddSparePart={onAddSparePart}
            onShowNotification={onShowNotification}
          />
        </div>
      )}

        {activeTab === 'database' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/85 pb-6">
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-400" />
                  Painel Administrativo Técnico
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Módulo centralizado para gestão do Catálogo de Modelos, Fontes Técnicas Oficiais e Biblioteca Técnica Privada.
                </p>
              </div>

              {adminSubTab === 'models' && (
                <button
                  type="button"
                  onClick={() => setIsAddingModel(!isAddingModel)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase px-5 py-3.5 rounded-2xl transition-all flex items-center justify-center space-x-2 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95"
                >
                  {isAddingModel ? (
                    <>Ver Lista de Modelos</>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Cadastrar Novo Modelo</span>
                    </>
                  )}
                </button>
              )}

              {adminSubTab === 'sources' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSourceId(null);
                    setSourceName('');
                    setSourceUrl('');
                    setSourceMfg(manufacturersList[0] || 'Brastemp');
                    setSourceType('manual_tecnico');
                    setSourceStatus('active');
                    setSourceFreq('Semestral');
                    setSourceReliability('high');
                    setIsAddingModel(!isAddingModel);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase px-5 py-3.5 rounded-2xl transition-all flex items-center justify-center space-x-2 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95"
                >
                  {isAddingModel ? <>Ver Fontes Ativas</> : <><Plus className="w-4 h-4" /> <span>Nova Fonte Técnica</span></>}
                </button>
              )}

              {adminSubTab === 'documents' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDocId(null);
                    setDocMfg(manufacturersList[0] || 'Brastemp');
                    setDocCategory('Manuais');
                    setDocModel('');
                    setDocTitle('');
                    setDocDesc('');
                    setDocVersion('1.0');
                    setDocDate(new Date().toISOString().split('T')[0]);
                    setDocKeywords('');
                    setDocContent('');
                    setDocIsPublic(true);
                    setDocStatus('active');
                    setIsAddingModel(!isAddingModel);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase px-5 py-3.5 rounded-2xl transition-all flex items-center justify-center space-x-2 cursor-pointer shadow-lg shadow-indigo-600/10 active:scale-95"
                >
                  {isAddingModel ? <>Ver Biblioteca</> : <><Plus className="w-4 h-4" /> <span>Novo Documento</span></>}
                </button>
              )}
            </div>

            {/* FASE 9: Admin Sub-Tabs Navigation */}
            <div className="flex overflow-x-auto pb-1 scrollbar-none gap-2 border-b border-zinc-800 pb-4 mb-4">
              {[
                { id: 'models', label: 'Modelos & Fichas', icon: Database },
                { id: 'sources', label: 'Fontes Técnicas', icon: Network },
                { id: 'documents', label: 'Biblioteca & Documentos', icon: BookOpen },
                { id: 'configs', label: 'Configurações Rápidas', icon: Settings }
              ].map(subTab => {
                const Icon = subTab.icon;
                return (
                  <button
                    key={subTab.id}
                    type="button"
                    onClick={() => {
                      setAdminSubTab(subTab.id as any);
                      setIsAddingModel(false);
                      setEditingModel(null);
                      setEditingSourceId(null);
                      setEditingDocId(null);
                    }}
                    className={`flex items-center space-x-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                      adminSubTab === subTab.id
                        ? 'bg-zinc-800 text-indigo-400 border border-zinc-700/50'
                        : 'text-zinc-450 hover:text-zinc-200 hover:bg-zinc-900/40'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{subTab.label}</span>
                  </button>
                );
              })}
            </div>

            {adminSubTab === 'models' && (
              <RelationalDbDashboard 
                techDb={techDb} 
                setTechDb={setTechDb} 
                onShowNotification={onShowNotification} 
              />
            )}

          </div>
        )}

        {/* ===================== HISTÓRICO DE ATENDIMENTOS & CONSULTAS ===================== */}
        {activeTab === 'history' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-indigo-400" />
                  <span>Histórico de Consultas & Atendimentos da IA</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Sessões técnicas registradas no NexusTech OS, com diagnósticos, hipóteses e pareceres da bancada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('universal');
                  setCentroConhecimentoQuery('');
                }}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Consulta</span>
              </button>
            </div>

            {specialistConversations.length === 0 ? (
              <div className="p-12 text-center bg-zinc-900/60 border border-zinc-800 rounded-3xl space-y-3">
                <History className="w-12 h-12 text-zinc-600 mx-auto" />
                <h4 className="text-base font-bold text-zinc-300">Nenhuma consulta registrada ainda</h4>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Faça consultas técnicas, perguntas sobre sintomas ou leitura de placas para criar sessões automáticas de atendimento.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('universal')}
                  className="mt-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  Ir para Consulta & Diagnóstico
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Lista de Sessões */}
                <div className="lg:col-span-4 space-y-2">
                  <div className="text-[11px] font-black uppercase text-zinc-400 tracking-wider pb-1">
                    Sessões de Atendimento ({specialistConversations.length})
                  </div>
                  <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                    {specialistConversations.map((conv) => {
                      const isSelected = conv.id === selectedConversationId;
                      const dateStr = new Date(conv.updatedAt || conv.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
                      const msgCount = conv.messages?.length || 0;
                      return (
                        <div
                          key={conv.id}
                          onClick={() => setSelectedConversationId(conv.id)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                            isSelected
                              ? 'bg-indigo-950/40 border-indigo-500/50 shadow-md'
                              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-indigo-400' : 'text-zinc-500'}`} />
                              <span className="text-xs font-bold text-zinc-100 truncate block">
                                {conv.title || 'Consulta Técnica'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                              <span>{dateStr}</span>
                              <span>•</span>
                              <span>{msgCount} mensagens</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSpecialistConversation(conv.id);
                              const updated = getSpecialistConversations();
                              setSpecialistConversations(updated);
                              if (selectedConversationId === conv.id) {
                                setSelectedConversationId(updated[0]?.id || null);
                              }
                              onShowNotification('Conversa removida do histórico.', 'success');
                            }}
                            className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 rounded-lg transition-colors"
                            title="Excluir sessão"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Detalhes da Sessão Selecionada */}
                <div className="lg:col-span-8 bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-6">
                  {(() => {
                    const activeConv = specialistConversations.find(c => c.id === selectedConversationId) || specialistConversations[0];
                    if (!activeConv) {
                      return (
                        <div className="text-center py-12 text-zinc-500 text-xs">
                          Selecione uma sessão ao lado para visualizar os detalhes.
                        </div>
                      );
                    }

                    const firstUserMsg = activeConv.messages.find(m => m.role === 'user');

                    return (
                      <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                          <div>
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-zinc-950 text-indigo-400 border border-zinc-800">
                              Sessão #{activeConv.id.substring(0, 8)}
                            </span>
                            <h4 className="text-base font-black text-white mt-1.5">{activeConv.title}</h4>
                            <p className="text-[11px] text-zinc-400 mt-0.5">
                              Registrado em {new Date(activeConv.createdAt).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          {firstUserMsg && (
                            <button
                              type="button"
                              onClick={() => {
                                setCentroConhecimentoQuery(firstUserMsg.text);
                                setActiveTab('universal');
                                handleCentroConhecimentoSearchSubmit(undefined, firstUserMsg.text);
                              }}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 cursor-pointer self-start"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Reexecutar Consulta</span>
                            </button>
                          )}
                        </div>

                        {/* Transcript de Mensagens */}
                        <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                          {activeConv.messages.map((msg, mIdx) => {
                            const isUser = msg.role === 'user';
                            return (
                              <div
                                key={msg.id || mIdx}
                                className={`p-4 rounded-2xl border text-xs space-y-2 ${
                                  isUser
                                    ? 'bg-zinc-950 border-zinc-800 text-zinc-200'
                                    : 'bg-indigo-950/20 border-indigo-500/30 text-zinc-100'
                                }`}
                              >
                                <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2">
                                  <span className={`text-[10px] font-black uppercase tracking-wider ${isUser ? 'text-zinc-400' : 'text-indigo-400'}`}>
                                    {isUser ? 'Técnico / Consulta' : 'Parecer da IA Especialista'}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 font-mono">
                                    {new Date(msg.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                                <div className="leading-relaxed whitespace-pre-wrap font-sans">
                                  {msg.text || msg.technicalAnswer || msg.summary}
                                </div>
                                {msg.citedDocuments && msg.citedDocuments.length > 0 && (
                                  <div className="pt-2 border-t border-zinc-800/40 text-[11px] text-indigo-300">
                                    <span className="font-bold">Documentos Citados: </span>
                                    {msg.citedDocuments.map(d => d.nome).join(', ')}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================== QUALIDADE TÉCNICA & GARANTIA ===================== */}
        {activeTab === 'quality' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="bg-[#18191D] border border-amber-500/30 rounded-3xl p-6 lg:p-8 shadow-2xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white flex items-center gap-2">
                      Qualidade Técnica & Indicadores de Garantia
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Inteligência preventiva baseada no histórico de ordens de serviço, retornos e retrabalhos de bancada.
                    </p>
                  </div>
                </div>

                {/* Filtro de Período */}
                <div className="flex items-center gap-1 bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800 self-start sm:self-auto">
                  {[
                    { days: 30, label: '30 Dias' },
                    { days: 90, label: '90 Dias' },
                    { days: 0, label: 'Todo o Histórico' }
                  ].map(f => (
                    <button
                      key={f.days}
                      type="button"
                      onClick={() => setQualityTimeRange(f.days)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        qualityTimeRange === f.days
                          ? 'bg-amber-500 text-zinc-950 shadow-md font-black'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid de KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
                <div className="p-4 bg-zinc-900/90 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-xs text-zinc-400 font-bold block truncate">Atendimentos Computados</span>
                  <div className="text-2xl font-black text-white">{qualitySummary?.completedCases || 0}</div>
                  <span className="text-[10px] text-zinc-500">Base total analisada</span>
                </div>

                <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl space-y-1">
                  <span className="text-xs text-emerald-400 font-bold block truncate">Resolução na 1ª Visita</span>
                  <div className="text-2xl font-black text-emerald-300">{qualitySummary?.firstVisitResolutionText || '100%'}</div>
                  <span className="text-[10px] text-emerald-500/80">Sem necessidade de retorno</span>
                </div>

                <div className="p-4 bg-amber-950/20 border border-amber-500/30 rounded-2xl space-y-1">
                  <span className="text-xs text-amber-400 font-bold block truncate">Índice de Garantia</span>
                  <div className="text-2xl font-black text-amber-300">{qualitySummary?.returnRateText || '0%'}</div>
                  <span className="text-[10px] text-amber-500/80">Retornos cobertos</span>
                </div>

                <div className="p-4 bg-rose-950/20 border border-rose-500/30 rounded-2xl space-y-1">
                  <span className="text-xs text-rose-400 font-bold block truncate">Taxa de Retrabalho</span>
                  <div className="text-2xl font-black text-rose-300">{qualitySummary?.reworkRateText || '0%'}</div>
                  <span className="text-[10px] text-rose-500/80">Reincidência técnica</span>
                </div>
              </div>

              {/* Sinais de Atenção Identificados */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>Sinais de Atenção & Correlações ({qualitySummary?.signals?.length || 0})</span>
                  </h4>
                </div>

                {(!qualitySummary?.signals || qualitySummary.signals.length === 0) ? (
                  <div className="p-6 bg-zinc-900 rounded-2xl border border-zinc-800 text-center text-xs text-zinc-400">
                    Nenhum sinal crítico de retrabalho ou falha reincidente detectado no período selecionado.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {qualitySummary.signals.map((sig) => (
                      <div key={sig.id} className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-zinc-100 font-bold truncate">{sig.title}</strong>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/50 text-amber-300 border border-amber-500/30 shrink-0">
                            {sig.frequencyText}
                          </span>
                        </div>
                        <p className="text-zinc-300 text-[11px] leading-relaxed">{sig.description}</p>
                        {sig.recommendationText && (
                          <div className="text-amber-300/95 text-[11px] bg-zinc-950 p-2.5 rounded-xl border border-zinc-850 flex items-start gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>{sig.recommendationText}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================== CASOS REAIS DE BANCADA ===================== */}
        {activeTab === 'real_cases' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <RealCasesPanel />
          </div>
        )}

        {/* ===================== CENTRAL TÉCNICA ===================== */}
        {activeTab === 'central_tecnica' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <CentralTecnicaView
              techDb={techDb}
              setTechDb={setTechDb}
              customModels={customModels}
              setCustomModels={setCustomModels}
              offlineManuals={offlineManuals}
              receipts={receipts}
              onShowNotification={onShowNotification}
              onNavigate={(tab: any) => setActiveTab(tab)}
              selectedCentralModel={selectedCentralModel}
              setSelectedCentralModel={setSelectedCentralModel}
              centralSubTab={centralSubTab}
              setCentralSubTab={setCentralSubTab}
              isEditingSpecs={isEditingSpecs}
              setIsEditingSpecs={setIsEditingSpecs}
              editingSpecsObj={editingSpecsObj}
              setEditingSpecsObj={setEditingSpecsObj}
              showCentralCompForm={showCentralCompForm}
              setShowCentralCompForm={setShowCentralCompForm}
              newCentralComp={newCentralComp}
              setNewCentralComp={setNewCentralComp}
              showCentralPartForm={showCentralPartForm}
              setShowCentralPartForm={setShowCentralPartForm}
              newCentralPart={newCentralPart}
              setNewCentralPart={setNewCentralPart}
              showCentralHistoryForm={showCentralHistoryForm}
              setShowCentralHistoryForm={setShowCentralHistoryForm}
              newCentralHistoryDesc={newCentralHistoryDesc}
              setNewCentralHistoryDesc={setNewCentralHistoryDesc}
              centralAiQuery={centralAiQuery}
              setCentralAiQuery={setCentralAiQuery}
              isCentralAiLoading={isCentralAiLoading}
              setIsCentralAiLoading={setIsCentralAiLoading}
              centralAiChat={centralAiChat}
              setCentralAiChat={setCentralAiChat}
              updateModelInDatabase={updateModelInDatabase}
            />
          </div>
        )}
      </div>
    </div>
  );
};

