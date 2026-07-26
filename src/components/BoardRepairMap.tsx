import React, { useState, useEffect } from 'react';
import { 
  Zap, AlertTriangle, CheckCircle, Info, RefreshCw, Play, ArrowRight, 
  Layers, Circle, Hammer, HelpCircle, Eye, ShieldAlert, Cpu
} from 'lucide-react';

interface BoardRepairMapProps {
  brand?: string;
  model?: string;
  result?: any;
  onShowNotification?: (msg: string, type: 'success' | 'error') => void;
}

// Component locations definition with hover guidelines and typical measurements
interface ComponentLocation {
  id: string;
  name: string;
  color: string;
  glowColor: string;
  x: number; // percentage from left
  y: number; // percentage from top
  width: number; // percentage width
  height: number; // percentage height
  radius?: boolean;
  guideline: string;
  testProcedure: string;
}

const COMPONENT_LOCATIONS: ComponentLocation[] = [
  {
    id: 'fonte_primaria',
    name: 'Fonte Primária',
    color: '#EAB308', // yellow-500
    glowColor: 'shadow-yellow-500/85',
    x: 35, y: 15, width: 14, height: 18,
    guideline: 'Responsável pela retificação e chaveamento inicial da rede AC.',
    testProcedure: 'Medir tensão nos capacitores de entrada (aprox. 170V ou 310V DC). Cuidado com alta tensão!'
  },
  {
    id: 'fonte_secundaria',
    name: 'Fonte Secundária',
    color: '#F97316', // orange-500
    glowColor: 'shadow-orange-500/85',
    x: 48, y: 15, width: 12, height: 12,
    guideline: 'Gera as baixas tensões estáveis (12V, 5V, 3.3V) para os circuitos de controle.',
    testProcedure: 'Medir tensões na saída do chopper e nos diodos retificadores rápidos.'
  },
  {
    id: 'reles',
    name: 'Relés',
    color: '#F97316', // orange-500
    glowColor: 'shadow-amber-500/85',
    x: 52, y: 32, width: 12, height: 14,
    guideline: 'Chaveamento eletromecânico de cargas de alta potência (Resistência, Motor).',
    testProcedure: 'Medir continuidade dos contatos em repouso e resistência da bobina (tipicamente 400Ω).'
  },
  {
    id: 'triacs',
    name: 'Triacs',
    color: '#EC4899', // pink-500
    glowColor: 'shadow-pink-500/85',
    x: 32, y: 40, width: 8, height: 10,
    guideline: 'Chaveamento de estado sólido para cargas indutivas menores (Bomba, Válvulas, Trava).',
    testProcedure: 'Verificar se há curto entre os terminais MT1 e MT2. Se apresentar 0Ω, está danificado.'
  },
  {
    id: 'reguladores',
    name: 'Reguladores de Tensão',
    color: '#A855F7', // purple-500
    glowColor: 'shadow-purple-500/85',
    x: 45, y: 30, width: 6, height: 8,
    guideline: 'Estabilização de tensão para alimentação de integrados sensíveis.',
    testProcedure: 'Medir pinos Entrada (12V) e Saída (5V ou 3.3V) em relação ao GND comum.'
  },
  {
    id: 'optoacopladores',
    name: 'Optoacopladores',
    color: '#14B8A6', // teal-500
    glowColor: 'shadow-teal-500/85',
    x: 56, y: 22, width: 8, height: 7,
    guideline: 'Isolamento galvânico entre os circuitos de potência e controle.',
    testProcedure: 'Testar diodo interno (escala de diodo no multímetro, queda de aprox. 1.1V).'
  },
  {
    id: 'eeprom',
    name: 'EEPROM',
    color: '#22C55E', // green-500
    glowColor: 'shadow-green-500/85',
    x: 64, y: 25, width: 5, height: 6,
    guideline: 'Armazena as configurações, parâmetros de fábrica e histórico de erros do equipamento.',
    testProcedure: 'Verificar alimentação VCC no pino 8 (3.3V ou 5V) e atividade nos pinos de barramento SDA/SCL.'
  },
  {
    id: 'microcontrolador',
    name: 'Microcontrolador (MCU)',
    color: '#3B82F6', // blue-500
    glowColor: 'shadow-blue-500/85',
    x: 68, y: 15, width: 14, height: 15,
    guideline: 'O "cérebro" da placa, processa sensores e comanda os acionamentos.',
    testProcedure: 'Verificar oscilador de cristal (frequência estável) e alimentação precisa de 3.3V/5V nos pinos VCC.'
  },
  {
    id: 'driver_motor',
    name: 'Driver do Motor (IPM)',
    color: '#1E3A8A', // dark blue-900
    glowColor: 'shadow-blue-900/85',
    x: 58, y: 45, width: 12, height: 16,
    guideline: 'Módulo inteligente de potência que gera as fases U, V, W para o motor inverter.',
    testProcedure: 'Medir resistência entre saídas e barramento DC para descartar curto-circuito no módulo.'
  },
  {
    id: 'circuito_trava',
    name: 'Circuito Trava Porta',
    color: '#F472B6', // light pink-400
    glowColor: 'shadow-pink-400/85',
    x: 68, y: 35, width: 8, height: 10,
    guideline: 'Linha de controle e sensoriamento do microinterruptor da porta.',
    testProcedure: 'Verificar retorno de sinal de 5V quando a trava estiver acoplada e alimentação de 127/220V no PTC.'
  },
  {
    id: 'circuito_bomba',
    name: 'Circuito Bomba Drenagem',
    color: '#06B6D4', // cyan-500
    glowColor: 'shadow-cyan-500/85',
    x: 42, y: 45, width: 8, height: 10,
    guideline: 'Comando do Triac e circuitos de supressão de ruído para a bomba de saída.',
    testProcedure: 'Verificar tensão AC nas saídas do conector da bomba ao ligar o modo de drenagem manual.'
  },
  {
    id: 'circuito_valvulas',
    name: 'Circuito Válvulas',
    color: '#60A5FA', // light blue-400
    glowColor: 'shadow-blue-400/85',
    x: 35, y: 55, width: 8, height: 10,
    guideline: 'Chaveamento das bobinas de entrada de água (sabão, amaciante, secagem).',
    testProcedure: 'Medir sinal de gate no Triac correspondente. Deve receber pulso do MCU ao acionar.'
  },
  {
    id: 'circuito_resistencia',
    name: 'Circuito Resistência',
    color: '#78350F', // brown-900
    glowColor: 'shadow-amber-900/85',
    x: 48, y: 55, width: 10, height: 12,
    guideline: 'Controle de aquecimento de água ou ar de secagem por relé reforçado.',
    testProcedure: 'Testar se o relé fecha os contatos de potência e envia tensão de rede para o conector correspondente.'
  },
  {
    id: 'circuito_sensores',
    name: 'Circuito Sensores',
    color: '#6366F1', // indigo-500
    glowColor: 'shadow-indigo-500/85',
    x: 74, y: 52, width: 8, height: 10,
    guideline: 'Filtros e divisores resistivos para leitura de sensores NTC de temperatura.',
    testProcedure: 'Medir queda de tensão na entrada analógica do MCU. Varia linearmente com a temperatura.'
  },
  {
    id: 'circuito_comunicacao',
    name: 'Circuito Comunicação',
    color: '#6B7280', // grey-500
    glowColor: 'shadow-gray-500/85',
    x: 82, y: 35, width: 7, height: 12,
    guideline: 'Transmissão serial de dados entre a placa principal e a interface do usuário.',
    testProcedure: 'Usar osciloscópio ou multímetro na escala AC para detectar pulsação de dados na linha Tx/Rx.'
  },
  {
    id: 'circuitos_protecao',
    name: 'Circuitos de Proteção',
    color: '#3F3F46', // zinc-700
    glowColor: 'shadow-zinc-500/85',
    x: 24, y: 18, width: 10, height: 12,
    guideline: 'Varistores, fusíveis e indutores de proteção contra surtos da rede elétrica.',
    testProcedure: 'Verificar continuidade do fusível principal. Medir varistor para garantir que não está em curto.'
  }
];

// Test points measurements
interface TestPoint {
  id: string;
  name: string;
  color: string;
  expectedValue: string;
  normalRange: string;
  abnormalValue: string;
  abnormalCause: string;
  x: number;
  y: number;
}

const TEST_POINTS: TestPoint[] = [
  { id: '3.3v', name: '3.3V (MCU)', color: 'bg-emerald-500', expectedValue: '3.31 V DC', normalRange: '3.25V - 3.35V', abnormalValue: '0.85 V DC', abnormalCause: 'Microcontrolador em curto ou regulador LDO danificado.', x: 74, y: 22 },
  { id: '5v', name: '5V (Sensores)', color: 'bg-cyan-500', expectedValue: '5.02 V DC', normalRange: '4.85V - 5.15V', abnormalValue: '1.20 V DC', abnormalCause: 'Sensor em curto circuito na fiação ou integrados de canal danificados.', x: 50, y: 34 },
  { id: '12v', name: '12V (Relés)', color: 'bg-amber-500', expectedValue: '12.05 V DC', normalRange: '11.4V - 12.6V', abnormalValue: '7.82 V DC', abnormalCause: 'Filtro eletrolítico esgotado ou consumo excessivo nas bobinas dos relés.', x: 44, y: 25 },
  { id: '15v', name: '15V (Driver IPM)', color: 'bg-purple-500', expectedValue: '15.12 V DC', normalRange: '14.5V - 15.6V', abnormalValue: '2.30 V DC', abnormalCause: 'Módulo IPM em curto interno ou diodo bootstrap de alimentação avariado.', x: 56, y: 48 },
  { id: '24v', name: '24V (Trava/Aux)', color: 'bg-red-500', expectedValue: '24.10 V DC', normalRange: '22.8V - 25.2V', abnormalValue: '0.00 V DC', abnormalCause: 'Fusível auxiliar aberto ou saída da fonte chaveada danificada.', x: 28, y: 15 },
  { id: 'gnd', name: 'GND (Terra)', color: 'bg-zinc-900 ring-2 ring-white', expectedValue: '0.00 V (Referência)', normalRange: '0.00V', abnormalValue: '1.50 V AC', abnormalCause: 'Aterramento deficiente ou fuga de corrente AC na carcaça do equipamento.', x: 62, y: 38 }
];

// Common faults and descriptions mapping
interface FaultMapping {
  id: string;
  name: string;
  symptom: string;
  suspectComponents: string[];
  testTrace: string;
  diagnosticSteps: string[];
}

const FAULT_MAPPINGS: FaultMapping[] = [
  {
    id: 'nao_liga',
    name: 'NÃO LIGA',
    symptom: 'Placa morta, nenhum LED acende e não responde ao botão de ligar.',
    suspectComponents: ['circuitos_protecao', 'fonte_primaria', 'fonte_secundaria'],
    testTrace: 'Fonte Principal',
    diagnosticSteps: [
      'Verificar se há tensão de 127V/220V AC nos pinos de Entrada de Alimentação.',
      'Testar continuidade do fusível principal na placa de circuito.',
      'Medir tensão nos capacitores eletrolíticos grandes da fonte primária (deve marcar ~170V ou ~310V DC).',
      'Verificar a existência das saídas secundárias de 12V e 5V no regulador.'
    ]
  },
  {
    id: 'nao_centrifuga',
    name: 'NÃO CENTRIFUGA',
    symptom: 'Esvazia a água mas o cesto não gira em alta rotação ou apresenta erro.',
    suspectComponents: ['driver_motor', 'microcontrolador', 'circuito_sensores'],
    testTrace: 'Linha do Motor',
    diagnosticSteps: [
      'Verificar sensor de rotação (Hall) e chicote de fios do motor.',
      'Medir enrolamentos do motor trifásico (devem ser simétricos, aprox. 5 a 15 ohms entre fases).',
      'Testar as saídas de comando do módulo inteligente IPM (Driver do Motor) para sinais oscilantes.',
      'Confirmar que a trava de porta está acionada eletricamente e travada mecanicamente.'
    ]
  },
  {
    id: 'nao_drena',
    name: 'NÃO DRENA',
    symptom: 'A água permanece no cesto indefinidamente e a bomba de drenagem não ronca.',
    suspectComponents: ['circuito_bomba', 'triacs'],
    testTrace: 'Linha da Bomba',
    diagnosticSteps: [
      'Medir a resistência da bobina da bomba de drenagem (deve medir entre 120 e 180 ohms).',
      'Testar se chega 127V ou 220V AC nos terminais da bomba de drenagem durante o ciclo.',
      'Inspecionar o Triac de controle da bomba na placa para identificar trincas ou curto-circuito.',
      'Verificar bloqueio mecânico de objetos ou fiapos na hélice da bomba de drenagem.'
    ]
  },
  {
    id: 'nao_enche',
    name: 'NÃO ENCHE ÁGUA',
    symptom: 'Válvula de entrada não vibra e não entra água na máquina ao iniciar ciclo.',
    suspectComponents: ['circuito_valvulas', 'triacs'],
    testTrace: 'Circuitos de Proteção',
    diagnosticSteps: [
      'Testar a bobina da válvula de entrada (resistência típica de 3.5k a 4.5k ohms).',
      'Confirmar se há tensão de comando nas saídas da placa ao dar início ao ciclo.',
      'Verificar pressão de água da residência e limpeza do filtro de tela da mangueira de entrada.',
      'Testar pressostato de nível para verificar se não está preso indicando tanque cheio.'
    ]
  },
  {
    id: 'nao_aquece',
    name: 'NÃO AQUECE',
    symptom: 'A água ou ar de secagem permanecem frios, alongando os ciclos de lavagem.',
    suspectComponents: ['circuito_resistencia', 'reles', 'circuito_sensores'],
    testTrace: 'Linha da Resistência',
    diagnosticSteps: [
      'Medir resistência de aquecimento (deve apresentar entre 15 e 30 ohms).',
      'Verificar o termostato bimetálico de segurança (deve estar fechado, apresentando continuidade 0 ohms).',
      'Verificar o acionamento do relé de potência da resistência na placa eletrônica.',
      'Verificar sensor de temperatura NTC (resistência típica de 10k ou 50k ohms a 25°C).'
    ]
  },
  {
    id: 'erro_porta',
    name: 'NÃO TRAVA A PORTA',
    symptom: 'A máquina indica erro de porta aberta mesmo com a porta firmemente fechada.',
    suspectComponents: ['circuito_trava', 'triacs', 'reles'],
    testTrace: 'Linha da Trava',
    diagnosticSteps: [
      'Verificar trinco físico da porta e alinhamento mecânico com a trava.',
      'Testar bobina da trava ou dispositivo PTC interno (resistência mensurável).',
      'Testar tensão de acoplamento enviada pela placa (127V ou 220V pulso rápido).',
      'Verificar microchave de feedback que envia sinal de retorno 5V para o processador.'
    ]
  },
  {
    id: 'motor_nao_gira',
    name: 'MOTOR NÃO GIRA',
    symptom: 'Painel funciona normal, dá início mas o motor não realiza nenhum movimento.',
    suspectComponents: ['driver_motor', 'microcontrolador', 'reles'],
    testTrace: 'Linha do Motor',
    diagnosticSteps: [
      'Inspecionar visualmente o módulo IPM para detectar sinais de queima ou estouro.',
      'Testar as tensões de alimentação do driver (15V estáveis de comando e barramento de alta tensão DC).',
      'Confirmar presença de pulsos de trigger vindos das saídas do microcontrolador.',
      'Medir o sensor tachos/Hall de feedback de rotação no motor.'
    ]
  },
  {
    id: 'sem_comunicacao',
    name: 'SEM COMUNICAÇÃO',
    symptom: 'O visor mostra erro de comunicação serial (Ex: E9, Er, AC6) e não opera.',
    suspectComponents: ['circuito_comunicacao', 'microcontrolador'],
    testTrace: 'Linha de Comunicação',
    diagnosticSteps: [
      'Verificar continuidade física da fiação e conectores entre as duas placas do aparelho.',
      'Inspecionar os resistores limitadores e diodos zener da linha de Tx/Rx (comunicação).',
      'Verificar alimentação da placa de interface (normalmente recebe 5V ou 12V da placa principal).',
      'Trocar optoacoplador de comunicação caso haja barreira física rompida.'
    ]
  }
];

// Error codes mapping
interface ErrorCodeMapping {
  code: string;
  name: string;
  description: string;
  probableCause: string;
  relatedTrace: string;
  associatedFaultId: string;
}

const ERROR_CODES: ErrorCodeMapping[] = [
  { code: 'IE', name: 'Water Inlet Error', description: 'Tempo de enchimento excedido ou nível de água não detectado.', probableCause: 'Torneira fechada, mangueira dobrada, filtro entupido ou válvula de entrada queimada.', relatedTrace: 'Circuitos de Proteção', associatedFaultId: 'nao_enche' },
  { code: 'OE', name: 'Drainage Error', description: 'Tempo de escoamento de água excedido.', probableCause: 'Filtro da bomba de dreno obstruído, mangueira de saída muito alta, ou bomba travada.', relatedTrace: 'Linha da Bomba', associatedFaultId: 'nao_drena' },
  { code: 'UE', name: 'Unbalance Error', description: 'Carga de roupas desbalanceada dentro do cesto.', probableCause: 'Roupas enroladas ou poucas peças pesadas. Máquina desalinhada com o chão.', relatedTrace: 'Linha do Motor', associatedFaultId: 'nao_centrifuga' },
  { code: 'DE', name: 'Door Lock Error', description: 'Porta não travada ou sinal de retorno ausente.', probableCause: 'Trinco quebrado, microinterruptor com defeito de contato ou bobina de trava aberta.', relatedTrace: 'Linha da Trava', associatedFaultId: 'erro_porta' },
  { code: 'LE', name: 'Lock Motor Error', description: 'Motor travado, sobrecarga de corrente detectada.', probableCause: 'Objeto prendendo o cesto, fiação rompida do estator ou módulo de potência IPM em curto.', relatedTrace: 'Linha do Motor', associatedFaultId: 'motor_nao_gira' },
  { code: 'FE', name: 'Overflow Error', description: 'Nível crítico de água ultrapassado (Tanque cheio demais).', probableCause: 'Válvula de entrada com passagem direta (travada aberta) ou sensor de pressão com defeito.', relatedTrace: 'Circuitos de Proteção', associatedFaultId: 'nao_enche' },
  { code: 'PE', name: 'Pressure Sensor Error', description: 'Falha ou leitura fora da faixa do pressostato.', probableCause: 'Mangueira de pressão furada ou entupida na câmera de ar, pressostato eletrônico com defeito.', relatedTrace: 'Linha dos Sensores', associatedFaultId: 'nao_centrifuga' },
  { code: 'TE', name: 'NTC Thermistor Error', description: 'Falha no sensor de temperatura de aquecimento ou secagem.', probableCause: 'Sensor NTC aberto ou em curto-circuito. Conector oxidado no sensor.', relatedTrace: 'Linha dos Sensores', associatedFaultId: 'nao_aquece' },
  { code: 'CE', name: 'Communication Error', description: 'Ausência de troca de dados entre as placas de controle.', probableCause: 'Chicote de fios quebrado, conector solto ou queima no transceptor serial Tx/Rx.', relatedTrace: 'Linha de Comunicação', associatedFaultId: 'sem_comunicacao' }
];

// Trace lines definitions
interface TraceLine {
  name: string;
  color: string;
  stroke: string;
  path: string; // SVG line/path representation coords
}

const TRACE_LINES: TraceLine[] = [
  { name: 'Alimentação AC', color: 'text-red-500 bg-red-500', stroke: '#EF4444', path: 'M 25 75 L 25 18 L 35 18' },
  { name: 'Fonte Principal', color: 'text-yellow-500 bg-yellow-500', stroke: '#EAB308', path: 'M 35 15 L 48 15 L 45 30' },
  { name: 'Linha do Motor', color: 'text-blue-500 bg-blue-500', stroke: '#3B82F6', path: 'M 58 45 L 58 85 L 65 85' },
  { name: 'Linha da Bomba', color: 'text-green-500 bg-green-500', stroke: '#22C55E', path: 'M 42 45 L 42 75 L 35 75' },
  { name: 'Linha da Resistência', color: 'text-amber-700 bg-amber-700', stroke: '#B45309', path: 'M 48 55 L 48 75 L 55 75' },
  { name: 'Linha da Trava', color: 'text-pink-500 bg-pink-500', stroke: '#EC4899', path: 'M 68 35 L 68 75 L 75 75' },
  { name: 'Linha dos Sensores', color: 'text-indigo-500 bg-indigo-500', stroke: '#6366F1', path: 'M 74 52 L 74 75 L 82 75' },
  { name: 'Linha de Comunicação', color: 'text-emerald-400 bg-emerald-400', stroke: '#34D399', path: 'M 82 35 L 82 75 L 90 75' },
  { name: 'Circuitos de Proteção', color: 'text-zinc-400 bg-zinc-400', stroke: '#A1A1AA', path: 'M 24 18 L 24 75' }
];

// Board Connectors definitions (bottom of image)
interface Connector {
  id: string;
  name: string;
  pins: number;
  color: string;
  x: number; // percentage from left
}

const BOARD_CONNECTORS: Connector[] = [
  { id: 'ac', name: 'ALIMENTAÇÃO AC', pins: 3, color: 'border-red-400', x: 12 },
  { id: 'bomba', name: 'BOMBA DRENAGEM', pins: 2, color: 'border-green-400', x: 22 },
  { id: 'valvula', name: 'VÁLVULA ENTRADA', pins: 4, color: 'border-blue-400', x: 32 },
  { id: 'resistencia', name: 'RESISTÊNCIA AQUEC.', pins: 2, color: 'border-amber-500', x: 42 },
  { id: 'motor', name: 'MOTOR INVERTER', pins: 3, color: 'border-sky-500', x: 52 },
  { id: 'trava', name: 'TRAVA DA PORTA', pins: 3, color: 'border-pink-400', x: 62 },
  { id: 'ntc', name: 'SENSOR NTC', pins: 2, color: 'border-indigo-400', x: 72 },
  { id: 'pressostato', name: 'PRESSOSTATO', pins: 3, color: 'border-teal-400', x: 82 },
  { id: 'interface', name: 'INTERFACE USUÁRIO', pins: 4, color: 'border-emerald-400', x: 92 }
];

export default function BoardRepairMap({
  brand = "Brastemp",
  model = "BNO10AB",
  result,
  onShowNotification = () => {}
}: BoardRepairMapProps) {
  const [hoveredComponent, setHoveredComponent] = useState<ComponentLocation | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<ComponentLocation | null>(null);
  const [selectedTestPoint, setSelectedTestPoint] = useState<TestPoint | null>(null);
  const [selectedFault, setSelectedFault] = useState<FaultMapping | null>(null);
  const [selectedErrorCode, setSelectedErrorCode] = useState<ErrorCodeMapping | null>(null);
  const [hoveredTraceLine, setHoveredTraceLine] = useState<TraceLine | null>(null);
  const [hoveredConnector, setHoveredConnector] = useState<Connector | null>(null);
  const [isAbnormalValue, setIsAbnormalValue] = useState<boolean>(false);
  const [multimeterMode, setMultimeterMode] = useState<'DC_V' | 'AC_V' | 'OHMS' | 'CONTINUITY' | 'OFF'>('DC_V');
  const [isHold, setIsHold] = useState<boolean>(false);
  const [heldValue, setHeldValue] = useState<any>(null);
  const [boardTheme, setBoardTheme] = useState<'classic_green' | 'dark_indigo' | 'light_mode'>('light_mode');
  const [measurementHistory, setMeasurementHistory] = useState<{ name: string; value: string; status: 'ok' | 'error' }[]>([]);

  const dynamicComponentLocations = React.useMemo(() => {
    const typeLower = (result?.type || '').toLowerCase();
    const isRefrig = typeLower.includes('refrigerador') || typeLower.includes('geladeira') || typeLower.includes('freezer');
    const isAC = typeLower.includes('ar condicionado') || typeLower.includes('split') || typeLower.includes('climatizador');

    return COMPONENT_LOCATIONS.map(comp => {
      if (isRefrig) {
        if (comp.id === 'circuito_trava') {
          return {
            ...comp,
            name: 'Circuito Switch da Porta',
            guideline: 'Monitora o estado de abertura/fechamento das portas do refrigerador/freezer.',
            testProcedure: 'Verificar alteração de sinal de 5V para 0V ao simular o fechamento da porta.'
          };
        }
        if (comp.id === 'circuito_bomba') {
          return {
            ...comp,
            name: 'Circuito Ventilador (Fan)',
            guideline: 'Controle de potência e velocidade do motoventilador do freezer para circulação do ar frio.',
            testProcedure: 'Medir tensão de saída (12V DC ou 127/220V AC conforme o modelo) no conector do ventilador.'
          };
        }
        if (comp.id === 'circuito_valvulas') {
          return {
            ...comp,
            name: 'Circuito Damper de Ar',
            guideline: 'Chaveamento do motor de passo que controla o fluxo de ar para o compartimento inferior.',
            testProcedure: 'Verificar tensão de comando nas 4 bobinas do motor de passo (aprox. 12V DC).'
          };
        }
        if (comp.id === 'circuito_resistencia') {
          return {
            ...comp,
            name: 'Circuito Resistência de Degelo',
            guideline: 'Chaveia corrente de alta potência para a resistência elétrica de degelo do evaporador.',
            testProcedure: 'Medir se o relé correspondente envia tensão AC total para a resistência quando ativado.'
          };
        }
        if (comp.id === 'driver_motor') {
          return {
            ...comp,
            name: 'Circuito Partida Compressor',
            guideline: 'Chaveamento de relé ou driver de frequência para o compressor.',
            testProcedure: 'Medir tensão AC de saída nos terminais Protetor Térmico / PTC ou frequência no compressor inverter.'
          };
        }
      } else if (isAC) {
        if (comp.id === 'circuito_trava') {
          return {
            ...comp,
            name: 'Circuito Sensor IR',
            guideline: 'Circuito receptor de sinal infravermelho e leitor do controle remoto.',
            testProcedure: 'Verificar variação de tensão nos pinos de sinal lógica (3.3V) ao pressionar botões.'
          };
        }
        if (comp.id === 'circuito_bomba') {
          return {
            ...comp,
            name: 'Circuito Motor Ventilador',
            guideline: 'Chaveamento de potência por Triac para o motor do ventilador interno (evaporadora).',
            testProcedure: 'Verificar tensão de saída regulável (AC) para controle de velocidade do ventilador.'
          };
        }
        if (comp.id === 'circuito_valvulas') {
          return {
            ...comp,
            name: 'Circuito Válvula Reversora',
            guideline: 'Acionamento elétrico da solenóide da válvula reversora (ciclo quente/frio).',
            testProcedure: 'Verificar tensão AC (127V/220V) nos pinos da bobina da válvula reversora.'
          };
        }
        if (comp.id === 'circuito_resistencia') {
          return {
            ...comp,
            name: 'Circuito Contatora Compressor',
            guideline: 'Chaveamento do relé que comanda a contatora de potência da unidade condensadora externa.',
            testProcedure: 'Medir se há tensão de saída de controle (12V ou rede) para acionamento da contatora externa.'
          };
        }
        if (comp.id === 'driver_motor') {
          return {
            ...comp,
            name: 'Módulo Inversor IPM',
            guideline: 'Gera as três fases elétricas senoidais de frequência variável para controle de velocidade do compressor split inverter.',
            testProcedure: 'Medir tensão no barramento DC de alta tensão (~310V DC) e verificar se há curtos nos transistores IGBT.'
          };
        }
      }
      return comp;
    });
  }, [result]);

  const dynamicTestPoints = React.useMemo(() => {
    const typeLower = (result?.type || '').toLowerCase();
    const isRefrig = typeLower.includes('refrigerador') || typeLower.includes('geladeira') || typeLower.includes('freezer');
    const isAC = typeLower.includes('ar condicionado') || typeLower.includes('split') || typeLower.includes('climatizador');

    return TEST_POINTS.map(tp => {
      if (isRefrig) {
        if (tp.id === '15v') {
          return {
            ...tp,
            name: '15V (Inverter Comp.)',
            abnormalCause: 'Módulo inverter ou circuito integrado regulador com fuga ou curto-circuito interno.'
          };
        }
        if (tp.id === '24v') {
          return {
            ...tp,
            name: '24V (Aux. Sensores)',
            abnormalCause: 'Falha no canal da fonte auxiliar ou curto nos sensores de temperatura externa.'
          };
        }
      } else if (isAC) {
        if (tp.id === '15v') {
          return {
            ...tp,
            name: '15V (Driver Turbina)',
            abnormalCause: 'Motor da turbina interna ou circuito integrado driver com curto-circuito interno.'
          };
        }
        if (tp.id === '24v') {
          return {
            ...tp,
            name: '24V (Sinal Condensadora)',
            abnormalCause: 'Curto na fiação de interligação externa ou acoplador com defeito.'
          };
        }
      }
      return tp;
    });
  }, [result]);

  const dynamicConnectors = React.useMemo(() => {
    const typeLower = (result?.type || '').toLowerCase();
    const isRefrig = typeLower.includes('refrigerador') || typeLower.includes('geladeira') || typeLower.includes('freezer');
    const isAC = typeLower.includes('ar condicionado') || typeLower.includes('split') || typeLower.includes('climatizador');

    return BOARD_CONNECTORS.map(con => {
      if (isRefrig) {
        if (con.id === 'bomba') return { ...con, name: 'MOTOPARTIDA / FAN' };
        if (con.id === 'valvula') return { ...con, name: 'DAMPER MULTIFLOW' };
        if (con.id === 'resistencia') return { ...con, name: 'RESISTÊNCIA DEGELO' };
        if (con.id === 'motor') return { ...con, name: 'COMPRESSOR MOTOR' };
        if (con.id === 'trava') return { ...con, name: 'MICROCHAVE PORTAS' };
        if (con.id === 'pressostato') return { ...con, name: 'SENSOR AMBIENTE NTC' };
      } else if (isAC) {
        if (con.id === 'bomba') return { ...con, name: 'TURBINA EVAPORADORA' };
        if (con.id === 'valvula') return { ...con, name: 'VÁLVULA REVERSORA' };
        if (con.id === 'resistencia') return { ...con, name: 'CONTATO CONDENSADORA' };
        if (con.id === 'motor') return { ...con, name: 'COMPRESSOR INVERTER' };
        if (con.id === 'trava') return { ...con, name: 'PAINEL DISPLAY / IR' };
        if (con.id === 'pressostato') return { ...con, name: 'SENSOR SERPENTINA NTC' };
      }
      return con;
    });
  }, [result]);

  // Dynamic Fault Mappings parsed from Google Search results
  const dynamicFaults: FaultMapping[] = React.useMemo(() => {
    if (result && Array.isArray(result.commonFaults) && result.commonFaults.length > 0) {
      return result.commonFaults.map((part: any, index: number) => {
        const id = `fault_${index}`;
        const name = part.partName.toUpperCase();
        const symptom = part.symptoms;
        
        // Intelligent mapping of component locations on our high-quality PCB layout
        const suspectComponents: string[] = [];
        const partLower = part.partName.toLowerCase();
        if (partLower.includes('placa') || partLower.includes('potência') || partLower.includes('módulo') || partLower.includes('fonte') || partLower.includes('alimentação') || partLower.includes('circuito')) {
          suspectComponents.push('fonte_primaria', 'fonte_secundaria', 'reguladores');
        }
        if (partLower.includes('motor') || partLower.includes('inverter') || partLower.includes('compressor') || partLower.includes('ipm') || partLower.includes('estator') || partLower.includes('rotor')) {
          suspectComponents.push('driver_motor', 'microcontrolador');
        }
        if (partLower.includes('bomba') || partLower.includes('dreno') || partLower.includes('drenagem') || partLower.includes('eletrobomba')) {
          suspectComponents.push('circuito_bomba', 'triacs');
        }
        if (partLower.includes('válvula') || partLower.includes('entrada') || partLower.includes('solenóide')) {
          suspectComponents.push('circuito_valvulas', 'triacs');
        }
        if (partLower.includes('trava') || partLower.includes('porta') || partLower.includes('interruptor') || partLower.includes('microchave') || partLower.includes('trinco')) {
          suspectComponents.push('circuito_trava', 'triacs');
        }
        if (partLower.includes('resistência') || partLower.includes('aquecedor') || partLower.includes('aquecimento') || partLower.includes('termofusível') || partLower.includes('degelo')) {
          suspectComponents.push('circuito_resistencia', 'reles');
        }
        if (partLower.includes('sensor') || partLower.includes('temperatura') || partLower.includes('ntc') || partLower.includes('presostato') || partLower.includes('nível') || partLower.includes('termostato')) {
          suspectComponents.push('circuito_sensores', 'microcontrolador');
        }
        if (suspectComponents.length === 0) {
          suspectComponents.push('microcontrolador', 'reguladores');
        }

        // Test trace line mapping
        let testTrace = 'Fonte Principal';
        if (partLower.includes('bomba') || partLower.includes('dreno')) testTrace = 'Linha da Bomba';
        else if (partLower.includes('motor') || partLower.includes('compressor')) testTrace = 'Linha do Motor';
        else if (partLower.includes('válvula') || partLower.includes('entrada')) testTrace = 'Linha da Válvula';
        else if (partLower.includes('trava') || partLower.includes('porta')) testTrace = 'Linha da Trava';
        else if (partLower.includes('sensor') || partLower.includes('ntc') || partLower.includes('presostato')) testTrace = 'Linha dos Sensores';
        else if (partLower.includes('resistência') || partLower.includes('aquecedor')) testTrace = 'Linha da Resistência';

        // Diagnostic steps
        const diagnosticSteps = [
          part.symptomsTechnical || "Realizar inspeção visual em busca de danos, oxidação ou componentes estufados.",
          part.explanation || "Verificar conexões do chicote elétrico entre a placa e o componente.",
          "Verificar se há tensão de acionamento de rede na saída correspondente do conector.",
          "Utilizar o multímetro virtual para testar pontos de tensão cruciais da placa."
        ];

        return {
          id,
          name,
          symptom,
          suspectComponents,
          testTrace,
          diagnosticSteps
        };
      });
    }
    return FAULT_MAPPINGS;
  }, [result]);

  // Dynamic Error Codes parsed from Google Search results
  const dynamicErrorCodes: ErrorCodeMapping[] = React.useMemo(() => {
    if (result && Array.isArray(result.errorCodes) && result.errorCodes.length > 0) {
      return result.errorCodes.map((err: any) => {
        // Map associatedFaultId to one of the dynamicFaults
        const foundFault = dynamicFaults.find(f => 
          f.name.toLowerCase().includes(err.name.toLowerCase()) || 
          err.name.toLowerCase().includes(f.name.toLowerCase())
        );
        return {
          code: err.code,
          name: err.name,
          description: err.description,
          probableCause: err.probableCause,
          relatedTrace: err.relatedTrace || 'Circuitos de Proteção',
          associatedFaultId: foundFault ? foundFault.id : (dynamicFaults[0]?.id || 'nao_liga')
        };
      });
    }
    return ERROR_CODES;
  }, [result, dynamicFaults]);

  // Automatically load the first fault as demo selection when dynamic faults change
  useEffect(() => {
    if (dynamicFaults && dynamicFaults.length > 0) {
      setSelectedFault(dynamicFaults[0]);
    }
  }, [dynamicFaults]);

  const getMultimeterReading = (tp: TestPoint | null, mode: 'DC_V' | 'AC_V' | 'OHMS' | 'CONTINUITY' | 'OFF', isAbnormal: boolean) => {
    if (mode === 'OFF') {
      return { value: '------', unit: '', status: 'OFF', label: 'DESLIGADO', progress: 0, beep: false, isAbnormal: false };
    }
    if (!tp) {
      if (mode === 'DC_V') return { value: '0.00', unit: 'V', status: 'DC', label: 'V DC', progress: 0, beep: false, isAbnormal: false };
      if (mode === 'AC_V') return { value: '0.00', unit: 'V', status: 'AC', label: 'V AC', progress: 0, beep: false, isAbnormal: false };
      if (mode === 'OHMS') return { value: 'O.L', unit: 'MΩ', status: 'AUTO', label: 'MΩ', progress: 0, beep: false, isAbnormal: false };
      if (mode === 'CONTINUITY') return { value: 'O.L', unit: 'Ω', status: '🔊', label: 'Aberto', progress: 0, beep: false, isAbnormal: false };
    }

    const id = tp ? tp.id : '';
    
    if (mode === 'DC_V') {
      let isAb = isAbnormal;
      let valStr = isAb ? tp!.abnormalValue : tp!.expectedValue;
      let numeric = parseFloat(valStr) || 0;
      if (id === 'gnd' && isAb) {
        return { value: '0.04', unit: 'V', status: 'DC', label: 'V DC', progress: 1, beep: false, isAbnormal: true };
      }
      return { 
        value: numeric.toFixed(2), 
        unit: 'V', 
        status: 'DC', 
        label: 'V DC', 
        progress: Math.min(100, Math.max(0, (numeric / 25) * 100)), 
        beep: false, 
        isAbnormal: isAb && id !== 'gnd'
      };
    }

    if (mode === 'AC_V') {
      if (id === 'gnd') {
        let val = isAbnormal ? 1.50 : 0.01;
        return { 
          value: val.toFixed(2), 
          unit: 'V', 
          status: 'AC', 
          label: 'V AC', 
          progress: (val / 5) * 100, 
          beep: false, 
          isAbnormal: isAbnormal 
        };
      }
      let val = isAbnormal ? 0.08 : 0.01;
      return { 
        value: val.toFixed(2), 
        unit: 'V', 
        status: 'AC', 
        label: 'V AC', 
        progress: (val / 5) * 100, 
        beep: false, 
        isAbnormal: false 
      };
    }

    if (mode === 'OHMS') {
      let val = '0.0';
      let unit = 'Ω';
      let progress = 0;
      let isAb = false;

      switch (id) {
        case '3.3v':
          val = isAbnormal ? '0.2' : '512.4';
          unit = 'Ω';
          progress = isAbnormal ? 1 : 51;
          isAb = isAbnormal;
          break;
        case '5v':
          val = isAbnormal ? '12.5' : '1.24';
          unit = isAbnormal ? 'Ω' : 'kΩ';
          progress = isAbnormal ? 3 : 62;
          isAb = isAbnormal;
          break;
        case '12v':
          val = isAbnormal ? '4.2' : '446.8';
          unit = isAbnormal ? 'Ω' : 'Ω';
          progress = isAbnormal ? 1 : 44;
          isAb = isAbnormal;
          break;
        case '15v':
          val = isAbnormal ? '8.5' : '2.12';
          unit = isAbnormal ? 'Ω' : 'kΩ';
          progress = isAbnormal ? 2 : 71;
          isAb = isAbnormal;
          break;
        case '24v':
          val = isAbnormal ? 'O.L' : '824.0';
          unit = isAbnormal ? 'MΩ' : 'Ω';
          progress = isAbnormal ? 100 : 82;
          isAb = isAbnormal;
          break;
        case 'gnd':
          val = isAbnormal ? '1.5' : '0.1';
          unit = 'Ω';
          progress = 1;
          isAb = false;
          break;
      }

      return { value: val, unit, status: 'AUTO', label: unit, progress, beep: false, isAbnormal: isAb };
    }

    if (mode === 'CONTINUITY') {
      let val = 'O.L';
      let unit = 'Ω';
      let progress = 0;
      let beep = false;
      let isAb = false;

      switch (id) {
        case '3.3v':
          val = isAbnormal ? '0.2' : '512.4';
          beep = isAbnormal;
          isAb = isAbnormal;
          progress = isAbnormal ? 95 : 5;
          break;
        case '5v':
          val = isAbnormal ? '12.5' : '1240';
          beep = isAbnormal;
          isAb = isAbnormal;
          progress = isAbnormal ? 95 : 2;
          break;
        case '12v':
          val = isAbnormal ? '4.2' : '446.8';
          beep = isAbnormal;
          isAb = isAbnormal;
          progress = isAbnormal ? 95 : 8;
          break;
        case '15v':
          val = isAbnormal ? '8.5' : '2120';
          beep = isAbnormal;
          isAb = isAbnormal;
          progress = isAbnormal ? 95 : 4;
          break;
        case '24v':
          val = 'O.L';
          beep = false;
          isAb = isAbnormal;
          progress = 0;
          break;
        case 'gnd':
          val = isAbnormal ? '1.5' : '0.1';
          beep = true;
          isAb = false;
          progress = 98;
          break;
      }

      return { 
        value: val, 
        unit, 
        status: '🔊', 
        label: beep ? 'BIP! CURTO' : 'ABERTO', 
        progress, 
        beep, 
        isAbnormal: isAb 
      };
    }

    return { value: '0.00', unit: 'V', status: 'DC', label: 'V DC', progress: 0, beep: false, isAbnormal: false };
  };

  const handleTestPointClick = (tp: TestPoint) => {
    setSelectedTestPoint(tp);
    
    let currentMode = multimeterMode;
    if (currentMode === 'OFF') {
      setMultimeterMode('DC_V');
      currentMode = 'DC_V';
    }

    const reading = getMultimeterReading(tp, currentMode, isAbnormalValue);
    const measuredVal = `${reading.value} ${reading.unit}`;
    const isOk = !reading.isAbnormal;

    setMeasurementHistory(prev => [
      { name: tp.name, value: measuredVal, status: isOk ? 'ok' : 'error' },
      ...prev.slice(0, 4)
    ]);

    onShowNotification(
      `Medição de ${tp.name}: ${reading.value} ${reading.unit} (${isOk ? 'DENTRO DA FAIXA' : 'ANORMAL!'})`, 
      isOk ? 'success' : 'error'
    );
  };

  const handleFaultClick = (fault: FaultMapping) => {
    setSelectedFault(fault);
    setSelectedErrorCode(null);
    onShowNotification(`Foco de Diagnóstico: ${fault.name}`, 'success');
  };

  const handleErrorCodeClick = (errCode: ErrorCodeMapping) => {
    setSelectedErrorCode(errCode);
    
    // Highlight related fault
    const foundFault = dynamicFaults.find(f => f.id === errCode.associatedFaultId);
    if (foundFault) {
      setSelectedFault(foundFault);
    }
    
    // Highlight trace line if matches
    const foundTrace = TRACE_LINES.find(t => t.name === errCode.relatedTrace);
    if (foundTrace) {
      setHoveredTraceLine(foundTrace);
    }

    onShowNotification(`Código de Erro ${errCode.code}: ${errCode.name}`, 'success');
  };

  return (
    <div id="board-repair-map-root" className="bg-slate-50 dark:bg-zinc-950 p-1 md:p-6 rounded-3xl border border-slate-200/60 dark:border-zinc-800/80 space-y-6 max-w-full overflow-hidden select-none">
      
      {/* 1. TOP HEADER BRAND BADGES (Matches layout from the requested image) */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-4">
        <div className="bg-slate-900 text-white py-3 px-6 rounded-xl flex items-center justify-between shadow-inner">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400 animate-pulse" />
            <span className="text-sm font-black uppercase tracking-widest text-slate-100">
              MAPA TÉCNICO DE REPARO INTERATIVO
            </span>
          </div>
          <span className="text-[10px] font-mono text-indigo-300 font-extrabold tracking-wider bg-indigo-900/40 px-3 py-1 rounded-full border border-indigo-800/40">
            MODO VIRTUAL ATIVO
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-slate-50 dark:bg-zinc-950 border border-slate-150 dark:border-zinc-850 p-2.5 rounded-xl text-center">
            <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">MARCA</span>
            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-tight block mt-0.5">{brand}</span>
          </div>
          <div className="bg-slate-50 dark:bg-zinc-950 border border-slate-150 dark:border-zinc-850 p-2.5 rounded-xl text-center">
            <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">MODELO</span>
            <span className="text-xs font-black text-slate-800 dark:text-zinc-100 uppercase tracking-tight block mt-0.5">{model}</span>
          </div>
          <div className="bg-slate-50 dark:bg-zinc-950 border border-slate-150 dark:border-zinc-850 p-2.5 rounded-xl text-center">
            <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">CÓDIGO DA PLACA</span>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-zinc-300 block mt-0.5">W10632488</span>
          </div>
          <div className="bg-slate-50 dark:bg-zinc-950 border border-slate-150 dark:border-zinc-850 p-2.5 rounded-xl text-center">
            <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">FAMÍLIA DA PLACA</span>
            <span className="text-xs font-bold text-slate-700 dark:text-zinc-300 block mt-0.5">EBR / EAX</span>
          </div>
          <div className="col-span-2 md:col-span-1 bg-slate-50 dark:bg-zinc-950 border border-slate-150 dark:border-zinc-850 p-2.5 rounded-xl text-center">
            <span className="text-[9px] font-black text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">TIPO</span>
            <span className="text-xs font-black text-slate-800 dark:text-zinc-100 tracking-tight block mt-0.5">PLACA PRINCIPAL (MAIN BOARD)</span>
          </div>
        </div>
      </div>

      {/* Dynamic Original Equipment Description retrieved from Search Grounding */}
      {result?.description && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs">
          <div className="flex gap-3 items-start">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl">
              <Info className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            </div>
            <div>
              <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest block">
                DESCRIÇÃO TÉCNICA ORIGINAL DO EQUIPAMENTO (BUSCA REAL ATIVA)
              </span>
              <p className="text-xs text-slate-600 dark:text-zinc-300 font-medium mt-1.5 leading-relaxed">
                {result.description}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN TRIPLE PANEL (Left: Locations & Test Points, Center: PCB Board, Right: Defect Checklists & Error Codes) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* LEFT COLUMN (4 spans) - Localizações e Pontos de Teste */}
        <div className="lg:col-span-3 space-y-4">
          
          {/* LOCALIZAÇÃO DE COMPONENTES */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
              <span className="w-1.5 h-3 bg-indigo-500 rounded-sm"></span>
              <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                LOCALIZAÇÃO DE COMPONENTES
              </h4>
            </div>
            
            <p className="text-[10px] text-gray-400 leading-tight">
              Passe o cursor sobre os componentes para destacá-los e ver a especificação técnica:
            </p>

            <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
              {dynamicComponentLocations.map((comp) => {
                const isHovered = hoveredComponent?.id === comp.id;
                const isSelected = selectedComponent?.id === comp.id;
                const isSuspect = selectedFault?.suspectComponents.includes(comp.id);

                return (
                  <div
                    key={comp.id}
                    onMouseEnter={() => setHoveredComponent(comp)}
                    onMouseLeave={() => setHoveredComponent(null)}
                    onClick={() => {
                      setSelectedComponent(isSelected ? null : comp);
                      onShowNotification(`Foco no componente: ${comp.name}`, 'success');
                    }}
                    className={`flex items-center justify-between p-1.5 rounded-lg border text-[10px] transition-all cursor-pointer ${
                      isHovered || isSelected
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/20 border-indigo-300 dark:border-indigo-800'
                        : isSuspect
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/40 animate-pulse'
                        : 'bg-slate-50/50 dark:bg-zinc-950/10 border-slate-100 dark:border-zinc-850'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full shrink-0 flex items-center justify-center border border-black/10" style={{ backgroundColor: comp.color }}>
                        {isSuspect && <span className="w-1 h-1 bg-white rounded-full animate-ping" />}
                      </span>
                      <span className={`font-bold ${isHovered || isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-zinc-300'}`}>
                        {comp.name}
                      </span>
                    </div>

                    {isSuspect && (
                      <span className="text-[8px] bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 px-1 py-0.5 rounded font-black uppercase">
                        Suspeito!
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* PONTOS DE TESTE */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-50 dark:border-zinc-800 pb-2">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-3 bg-emerald-500 rounded-sm"></span>
                <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                  DIAGNÓSTICO E MEDIÇÃO
                </h4>
              </div>

              {/* Toggle simulated defect button */}
              <button
                type="button"
                onClick={() => {
                  setIsAbnormalValue(!isAbnormalValue);
                  onShowNotification(
                    !isAbnormalValue 
                      ? 'Simulação de DEFEITO nas medições ativada!' 
                      : 'Simulação normal restaurada.',
                    !isAbnormalValue ? 'error' : 'success'
                  );
                }}
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                  isAbnormalValue
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-300/40'
                    : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 hover:bg-slate-200'
                }`}
              >
                {isAbnormalValue ? '🔴 Simular Defeito' : '🟢 Medições Normais'}
              </button>
            </div>

            <p className="text-[10px] text-gray-400 leading-tight">
              Clique em um ponto de teste na placa ou use os botões abaixo para realizar a leitura do sinal correspondente:
            </p>

            <div className="grid grid-cols-2 gap-2">
              {dynamicTestPoints.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => handleTestPointClick(tp)}
                  className={`p-2 rounded-xl border text-[10px] text-left transition-all font-bold flex flex-col justify-between h-14 ${
                    selectedTestPoint?.id === tp.id
                      ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/10 text-emerald-600 dark:text-emerald-400 shadow-xs'
                      : 'border-slate-100 bg-slate-50/50 dark:border-zinc-950/20 dark:border-zinc-850 hover:bg-slate-50 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${tp.color} shrink-0`} />
                    {tp.id.toUpperCase()}
                  </span>
                  <span className="text-[9px] font-mono font-black text-slate-400">{tp.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* REALISTIC PHYSICAL HANDHELD DIGITAL MULTIMETER INSTRUMENT (Highly Visible & Polish) */}
          <div id="virtual-multimeter-instrument" className="hidden">
            
            {/* Outer Rugged Rubber grip styling */}
            <div className="absolute top-0 bottom-0 left-0 w-3 bg-zinc-800 rounded-l-3xl opacity-40 pointer-events-none" />
            <div className="absolute top-0 bottom-0 right-0 w-3 bg-zinc-800 rounded-r-3xl opacity-40 pointer-events-none" />

            <div className="bg-zinc-900 border border-zinc-950 p-3.5 rounded-2xl text-white flex flex-col gap-3 shadow-inner">
              
              {/* Header branding / model */}
              <div className="flex justify-between items-center px-1 text-[8px] font-black tracking-widest text-zinc-400">
                <span className="flex items-center gap-1 text-amber-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  MULTÍMETRO DE PRECISÃO INDUSTRIAL
                </span>
                <span>FLUKE VIRTUAL 87-V</span>
              </div>

              {/* THE HIGH-CONTRAST GLOWING LCD SCREEN */}
              <div className="bg-zinc-950 border-2 border-zinc-800 rounded-xl p-3 relative shadow-inner overflow-hidden flex flex-col justify-between min-h-[105px]">
                
                {/* Glass Gloss effect overlay */}
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/10 pointer-events-none z-10" />
                
                {/* LCD Status line */}
                <div className="flex justify-between items-center text-[8px] font-mono font-bold text-cyan-500/70 z-10">
                  <div className="flex gap-1.5 items-center">
                    <span className="bg-cyan-950 px-1 py-0.5 rounded text-cyan-400 animate-pulse">AUTO</span>
                    {isHold && (
                      <span className="bg-amber-950/80 px-1 py-0.5 rounded text-amber-400 font-black tracking-wider animate-bounce">
                        HOLD
                      </span>
                    )}
                    {multimeterMode === 'CONTINUITY' && (
                      <span className="bg-cyan-950 px-1 py-0.5 rounded text-cyan-400 flex items-center gap-0.5">
                        🔊 BIP
                      </span>
                    )}
                  </div>
                  <div className="text-[7px]">
                    {selectedTestPoint ? `TP: ${selectedTestPoint.id.toUpperCase()}` : 'SEM PROBA'}
                  </div>
                </div>

                {/* Main LCD Digits with faint 88.88 segments background */}
                <div className="relative flex justify-end items-baseline my-1 z-10 h-12">
                  
                  {/* Retro LCD Faint Background Segments for visual realism */}
                  <div className="absolute inset-y-0 right-0 font-mono text-4xl sm:text-5xl font-black text-cyan-950/10 tracking-widest select-none pointer-events-none text-right">
                    88.8.8
                  </div>

                  {/* Active dynamic measurement */}
                  <div className="flex items-baseline gap-1">
                    {multimeterMode === 'CONTINUITY' && getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).beep && (
                      <span className="text-xl sm:text-2xl text-emerald-400 animate-ping mr-1">🔊</span>
                    )}
                    
                    <span className={`font-mono text-3xl sm:text-4xl md:text-5xl font-black tracking-widest text-right ${
                      selectedTestPoint 
                        ? getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).isAbnormal 
                          ? 'text-rose-400 drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]' 
                          : 'text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                        : 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.7)]'
                    }`}>
                      {isHold && heldValue 
                        ? heldValue.value 
                        : getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).value
                      }
                    </span>

                    <span className="font-mono text-xs sm:text-sm font-bold text-cyan-400 tracking-wider">
                      {isHold && heldValue 
                        ? heldValue.unit 
                        : getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).unit
                      }
                    </span>
                  </div>

                </div>

                {/* Analog Bar Graph (classic high-end fluke screen element) */}
                <div className="w-full mt-1.5">
                  <div className="flex gap-[2px] items-center pt-1 border-t border-cyan-950/50">
                    <span className="text-[6px] font-mono text-cyan-500/50 mr-1">0</span>
                    {Array.from({ length: 32 }).map((_, i) => {
                      const readingVal = isHold && heldValue ? heldValue : getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue);
                      const isActive = i <= (readingVal.progress / 3.125);
                      return (
                        <span
                          key={i}
                          className={`h-2 w-[2px] rounded-xs transition-all ${
                            isActive 
                              ? readingVal.isAbnormal
                                ? 'bg-rose-500 shadow-[0_0_2px_#f43f5e]'
                                : 'bg-emerald-400 shadow-[0_0_2px_#34d399]'
                              : 'bg-cyan-950/25'
                          }`}
                        />
                      );
                    })}
                    <span className="text-[6px] font-mono text-cyan-500/50 ml-auto">MAX</span>
                  </div>
                </div>

              </div>

              {/* Sub-LCD Info strip for Reference Ranges */}
              {selectedTestPoint && (
                <div className="bg-zinc-950/50 border border-zinc-850 px-2.5 py-1.5 rounded-lg flex justify-between items-center text-[10px] text-zinc-400">
                  <span className="font-medium">Faixa Esperada:</span>
                  <span className="font-mono font-bold text-emerald-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                    {selectedTestPoint.normalRange}
                  </span>
                </div>
              )}

              {/* ACTIVE MEASUREMENT STATUS FLAG */}
              <div className="flex justify-between items-center bg-zinc-950/60 p-2 rounded-xl border border-zinc-850">
                <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">DIAGNÓSTICO VIRTUAL</span>
                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full inline-block ${
                  selectedTestPoint
                    ? getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).isAbnormal
                      ? 'bg-rose-900/40 text-rose-400 border border-rose-800/50'
                      : 'bg-emerald-900/40 text-emerald-400 border border-emerald-800/50'
                    : 'bg-zinc-800 text-zinc-500'
                }`}>
                  {selectedTestPoint
                    ? getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue).isAbnormal
                      ? '🛑 ANORMAL'
                      : '✅ NORMAL'
                    : 'AGUARDANDO PROVA'
                  }
                </span>
              </div>

              {/* CLICKY FUNCTION BUTTONS BAR */}
              <div className="grid grid-cols-3 gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!isHold) {
                      setHeldValue(getMultimeterReading(selectedTestPoint, multimeterMode, isAbnormalValue));
                    } else {
                      setHeldValue(null);
                    }
                    setIsHold(!isHold);
                  }}
                  className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider shadow-md transition-all active:scale-95 border ${
                    isHold 
                      ? 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-400' 
                      : 'bg-zinc-800 hover:bg-zinc-750 text-zinc-200 border-zinc-700'
                  }`}
                >
                  Hold
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsAbnormalValue(!isAbnormalValue);
                    onShowNotification(
                      !isAbnormalValue 
                        ? 'Simulação de DEFEITO nas medições ativada!' 
                        : 'Simulação normal restaurada.',
                      !isAbnormalValue ? 'error' : 'success'
                    );
                  }}
                  className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider shadow-md transition-all active:scale-95 border ${
                    isAbnormalValue
                      ? 'bg-rose-900/60 text-rose-200 border-rose-700 animate-pulse'
                      : 'bg-zinc-800 hover:bg-zinc-750 text-zinc-200 border-zinc-700'
                  }`}
                >
                  Simular Defeito
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTestPoint(null);
                    setHeldValue(null);
                    setIsHold(false);
                    onShowNotification('Pontas desplugadas da placa.', 'success');
                  }}
                  className="py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-zinc-800 hover:bg-zinc-750 text-zinc-200 border border-zinc-700 shadow-md transition-all active:scale-95"
                >
                  Zerar Próba
                </button>
              </div>

              {/* THE ROTARY SELECTOR DIAL (Fully Interactive Mode Selector) */}
              <div className="flex flex-col items-center justify-center p-2 bg-zinc-950/30 rounded-2xl border border-zinc-850 mt-1">
                
                {/* Select Mode Label */}
                <span className="text-[8px] font-black text-zinc-500 uppercase tracking-widest mb-3">SELETOR ROTATIVO DE FUNÇÃO</span>
                
                {/* Rotary Dial Layout */}
                <div className="flex items-center justify-center gap-6 w-full">
                  
                  {/* Left Modes */}
                  <div className="flex flex-col gap-2 items-end">
                    <button
                      type="button"
                      onClick={() => { setMultimeterMode('OFF'); setHeldValue(null); setIsHold(false); }}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                        multimeterMode === 'OFF' 
                          ? 'bg-zinc-800 text-white font-black scale-105 border border-zinc-700' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      OFF
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMultimeterMode('AC_V'); setHeldValue(null); setIsHold(false); }}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                        multimeterMode === 'AC_V' 
                          ? 'bg-amber-500 text-zinc-950 font-black scale-105 shadow-xs' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      V ~
                    </button>
                  </div>

                  {/* Central Rotating Knob disc */}
                  <div className="relative">
                    {/* Outer tick markings */}
                    <div className="absolute inset-0 border border-dashed border-zinc-700 rounded-full scale-115 pointer-events-none" />
                    
                    <div 
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-zinc-950 border-4 border-zinc-800 shadow-xl flex items-center justify-center relative transition-transform duration-300 ease-out"
                      style={{
                        transform: `rotate(${
                          multimeterMode === 'OFF' ? -90 :
                          multimeterMode === 'AC_V' ? -45 :
                          multimeterMode === 'DC_V' ? 0 :
                          multimeterMode === 'OHMS' ? 45 : 90
                        }deg)`
                      }}
                    >
                      {/* Grippy indents in circular knob */}
                      <div className="absolute inset-1.5 rounded-full border border-zinc-900 pointer-events-none" />
                      
                      {/* Visual indicator pointer line (Notch) */}
                      <div className="w-1.5 h-6 bg-amber-500 rounded-t-full absolute top-1 left-1/2 -translate-x-1/2 shadow-xs" />
                      <div className="w-1 h-3 bg-white/20 rounded-b-full absolute bottom-2 left-1/2 -translate-x-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Right Modes */}
                  <div className="flex flex-col gap-2 items-start">
                    <button
                      type="button"
                      onClick={() => { setMultimeterMode('DC_V'); setHeldValue(null); setIsHold(false); }}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                        multimeterMode === 'DC_V' 
                          ? 'bg-amber-500 text-zinc-950 font-black scale-105 shadow-xs' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      V ⎓
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMultimeterMode('OHMS'); setHeldValue(null); setIsHold(false); }}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                        multimeterMode === 'OHMS' 
                          ? 'bg-amber-500 text-zinc-950 font-black scale-105 shadow-xs' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Ω
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMultimeterMode('CONTINUITY'); setHeldValue(null); setIsHold(false); }}
                      className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                        multimeterMode === 'CONTINUITY' 
                          ? 'bg-amber-500 text-zinc-950 font-black scale-105 shadow-xs' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      🔔
                    </button>
                  </div>

                </div>

              </div>

              {/* PHYSICAL INPUT TERMINALS (SOCKETS) AT THE BOTTOM */}
              <div className="flex justify-around items-center border-t border-zinc-800/80 pt-3 mt-1 px-1">
                
                {/* Socket 10A */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-zinc-950 border border-zinc-800 flex items-center justify-center relative">
                    <div className="w-3 h-3 rounded-full bg-zinc-900 border border-zinc-950 shadow-inner" />
                  </div>
                  <span className="text-[7px] text-zinc-500 font-bold tracking-tighter">10A</span>
                </div>

                {/* Socket mA */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-zinc-950 border border-zinc-800 flex items-center justify-center relative">
                    <div className="w-3 h-3 rounded-full bg-zinc-900 border border-zinc-950 shadow-inner" />
                  </div>
                  <span className="text-[7px] text-zinc-500 font-bold tracking-tighter">300mA</span>
                </div>

                {/* Socket COM (Common, ground reference black lead connected) */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-zinc-950 border-2 border-zinc-800 flex items-center justify-center relative">
                    {/* Active black probe plug plugged in! */}
                    <div className="w-3 h-3 rounded-full bg-zinc-800 border-2 border-black flex items-center justify-center shadow-md animate-pulse">
                      <span className="w-1.5 h-1.5 bg-black rounded-full" />
                    </div>
                    
                    {/* Black Probe Lead line */}
                    <div className="absolute top-4 left-1/2 w-0.5 h-6 bg-zinc-700/80 -translate-x-1/2 rounded-full pointer-events-none" />
                  </div>
                  <span className="text-[7px] text-zinc-400 font-bold tracking-tighter uppercase flex items-center gap-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
                    COM
                  </span>
                </div>

                {/* Socket VΩHz (Red lead connected for measurements) */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-5 h-5 rounded-full bg-red-950 border-2 border-red-800 flex items-center justify-center relative">
                    {/* Active red probe plug plugged in! */}
                    <div className="w-3 h-3 rounded-full bg-rose-600 border-2 border-red-700 flex items-center justify-center shadow-md animate-pulse">
                      <span className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                    </div>
                    
                    {/* Red Probe Lead line */}
                    <div className="absolute top-4 left-1/2 w-0.5 h-6 bg-red-500/80 -translate-x-1/2 rounded-full pointer-events-none" />
                  </div>
                  <span className="text-[7px] text-red-400 font-bold tracking-tighter uppercase flex items-center gap-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                    VΩHz
                  </span>
                </div>

              </div>

            </div>
          </div>

        </div>

        {/* CENTER COLUMN (6 spans) - Interactive Board Image & Connectors */}
        <div className="lg:col-span-6 space-y-4">
          
          {/* PCB BOARD DISPLAY PANEL */}
          <div className={`border-2 p-4 rounded-3xl relative overflow-hidden transition-all duration-300 min-h-[460px] flex flex-col justify-between ${
            boardTheme === 'light_mode'
              ? 'bg-slate-50 border-slate-200 text-zinc-900 shadow-md'
              : 'bg-slate-900 border-indigo-900/60 text-white shadow-xl'
          }`}>
            {/* Grid Overlay to look like engineering schematic paper or board structure */}
            {boardTheme === 'light_mode' ? (
              <>
                <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#64748b_1px,transparent_1px)] [background-size:16px_16px]" />
                <div className="absolute inset-0 opacity-5 pointer-events-none bg-[linear-gradient(to_right,#cbd5e1_1px,transparent_1px),linear-gradient(to_bottom,#cbd5e1_1px,transparent_1px)] [background-size:40px_40px]" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />
                <div className="absolute inset-0 opacity-5 pointer-events-none bg-[linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:40px_40px]" />
              </>
            )}

            {/* PCB Header Details */}
            <div className={`flex justify-between items-center z-10 border-b pb-2 flex-wrap gap-2 ${
              boardTheme === 'light_mode' ? 'border-slate-200' : 'border-zinc-800'
            }`}>
              <span className={`text-[10px] font-mono font-black tracking-widest uppercase flex items-center gap-1 ${
                boardTheme === 'light_mode' ? 'text-indigo-600' : 'text-cyan-400'
              }`}>
                <span className={`w-2 h-2 rounded-full animate-ping shrink-0 ${
                  boardTheme === 'light_mode' ? 'bg-indigo-600' : 'bg-cyan-400'
                }`} />
                CONTROLE PCB V1.2 - S/N W10632488
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono text-zinc-500 uppercase">Estilo da Placa:</span>
                <div className={`inline-flex p-0.5 rounded-lg border transition-all ${
                  boardTheme === 'light_mode' 
                    ? 'bg-slate-200/80 border-slate-300' 
                    : 'bg-zinc-950 border-zinc-800'
                }`}>
                  <button
                    type="button"
                    onClick={() => setBoardTheme('light_mode')}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${
                      boardTheme === 'light_mode'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    Claro
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTheme('dark_indigo')}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${
                      boardTheme === 'dark_indigo'
                        ? 'bg-indigo-600 text-white'
                        : boardTheme === 'light_mode'
                        ? 'text-zinc-500 hover:text-zinc-800'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Original (Azul)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardTheme('classic_green')}
                    className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${
                      boardTheme === 'classic_green'
                        ? 'bg-emerald-600 text-white'
                        : boardTheme === 'light_mode'
                        ? 'text-zinc-500 hover:text-zinc-800'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Verde PCB
                  </button>
                </div>
              </div>
            </div>

            {/* Virtual PCB Board Area */}
            <div className={`relative w-full aspect-[16/10] sm:aspect-[16/10] border-2 rounded-2xl my-4 flex items-center justify-center p-3 shadow-2xl overflow-hidden transition-all duration-300 ${
              boardTheme === 'light_mode'
                ? 'border-slate-300 bg-white'
                : boardTheme === 'classic_green'
                ? 'border-emerald-800 bg-[#0c2e22]'
                : 'border-indigo-950 bg-slate-950'
            }`}>
              {/* Dynamic glowing grid background for high fidelity */}
              {boardTheme === 'light_mode' ? (
                <>
                  <div className="absolute inset-0 opacity-25 pointer-events-none bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:20px_20px]" />
                  <div className="absolute inset-0 opacity-15 pointer-events-none bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] [background-size:40px_40px]" />
                </>
              ) : boardTheme === 'classic_green' ? (
                <>
                  <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:20px_20px]" />
                  <div className="absolute inset-0 opacity-10 pointer-events-none bg-[linear-gradient(to_right,#064e3b_1px,transparent_1px),linear-gradient(to_bottom,#064e3b_1px,transparent_1px)] [background-size:40px_40px]" />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:20px_20px]" />
                  <div className="absolute inset-0 opacity-10 pointer-events-none bg-[linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:40px_40px]" />
                </>
              )}

              {/* SVG Trace lines overlay */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 100 100" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="traceGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#818CF8" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#312E81" stopOpacity="0.2" />
                  </linearGradient>
                </defs>

                {/* Draw all traces */}
                {TRACE_LINES.map((trace, idx) => {
                  const isActive = hoveredTraceLine?.name === trace.name || 
                                  selectedErrorCode?.relatedTrace === trace.name ||
                                  (selectedFault && selectedFault.testTrace === trace.name);
                  
                  return (
                    <path
                      key={idx}
                      d={trace.path}
                      stroke={isActive ? (boardTheme === 'light_mode' ? '#d97706' : '#fbbf24') : trace.stroke}
                      strokeWidth={isActive ? 3.5 : 1.2}
                      strokeDasharray={isActive ? "none" : "3, 2"}
                      strokeLinecap="round"
                      fill="none"
                      className={`transition-all duration-300 ${isActive ? 'opacity-100' : boardTheme === 'light_mode' ? 'opacity-70' : 'opacity-55'}`}
                      style={{
                        filter: isActive ? `drop-shadow(0 0 6px ${boardTheme === 'light_mode' ? '#f59e0b' : '#fbbf24'})` : 'none'
                      }}
                    />
                  );
                })}


                {/* If test point selected, draw wire probe indicator as a glowing halo target */}
                {selectedTestPoint && (
                  <>
                    {/* Pulsing outer rings for calibration target */}
                    <circle cx={selectedTestPoint.x + "%"} cy={selectedTestPoint.y + "%"} r="6" fill="none" stroke="#10B981" strokeWidth="0.5" className="animate-ping" />
                    <circle cx={selectedTestPoint.x + "%"} cy={selectedTestPoint.y + "%"} r="3" fill="none" stroke="#10B981" strokeWidth="0.3" className="opacity-75" />
                    {/* Solid inner core */}
                    <circle cx={selectedTestPoint.x + "%"} cy={selectedTestPoint.y + "%"} r="1.5" fill="#10B981" />
                  </>
                )}
              </svg>

              {/* Render Virtual PCB Board Background Structure */}
              <div className={`absolute inset-0 w-full h-full rounded-2xl border flex flex-col justify-between p-4 overflow-hidden shadow-inner transition-all duration-300 ${
                boardTheme === 'light_mode'
                  ? 'bg-slate-50 border-slate-300'
                  : boardTheme === 'classic_green'
                  ? 'bg-[#0d3c2a] border-emerald-800'
                  : 'bg-slate-950 border-indigo-950'
              }`}>
                {/* Circuit tracks copper paths drawn as background lines */}
                <div className={`absolute inset-10 border rounded-xl pointer-events-none ${
                  boardTheme === 'light_mode' ? 'border-slate-300/45' : boardTheme === 'classic_green' ? 'border-emerald-400/15' : 'border-indigo-500/10'
                }`} />
                <div className={`absolute top-1/4 left-1/4 w-1/2 h-1/2 border rounded-full pointer-events-none ${
                  boardTheme === 'light_mode' ? 'border-slate-300/25' : boardTheme === 'classic_green' ? 'border-emerald-500/10' : 'border-indigo-500/5'
                }`} />
                
                {/* PCB Core Visual components */}
                <div className="relative w-full h-full">
                  
                  {/* Rendering absolute highlighted component shapes with custom colors per segment */}
                  {dynamicComponentLocations.map((comp) => {
                    const isHovered = hoveredComponent?.id === comp.id;
                    const isSelected = selectedComponent?.id === comp.id;
                    const isSuspect = selectedFault?.suspectComponents.includes(comp.id);
                    
                    // High visibility color code configuration
                    const compBgColor = isHovered || isSelected
                      ? `${comp.color}35`
                      : isSuspect
                      ? `${comp.color}25`
                      : boardTheme === 'light_mode'
                      ? `${comp.color}18`
                      : `${comp.color}12`;

                    const compBorderColor = isHovered || isSelected
                      ? comp.color
                      : isSuspect
                      ? comp.color
                      : boardTheme === 'light_mode'
                      ? `${comp.color}B0` // slightly stronger borders in light mode
                      : `${comp.color}80`; // 50% opacity border for standard state

                    return (
                      <div
                        key={comp.id}
                        onMouseEnter={() => setHoveredComponent(comp)}
                        onMouseLeave={() => setHoveredComponent(null)}
                        onClick={() => setSelectedComponent(isSelected ? null : comp)}
                        className={`absolute rounded-md cursor-pointer transition-all duration-300 border flex flex-col items-center justify-center p-1 select-none ${
                          isHovered || isSelected
                            ? 'z-30 shadow-md scale-102 font-extrabold'
                            : isSuspect
                            ? 'z-20 animate-pulse shadow-sm'
                            : boardTheme === 'light_mode'
                            ? 'z-10 hover:border-slate-400 hover:scale-[1.01]'
                            : 'z-10 hover:border-white/60 hover:scale-[1.01]'
                        }`}
                        style={{
                          left: `${comp.x}%`,
                          top: `${comp.y}%`,
                          width: `${comp.width}%`,
                          height: `${comp.height}%`,
                          borderColor: compBorderColor,
                          backgroundColor: compBgColor,
                          boxShadow: isHovered || isSelected ? `0 0 10px ${comp.color}` : isSuspect ? `0 0 6px ${comp.color}` : 'none'
                        }}
                      >
                        <span 
                          className="text-[8px] font-black uppercase text-center block leading-none tracking-tighter truncate w-full transition-colors"
                          style={{
                            color: isHovered || isSelected 
                              ? (boardTheme === 'light_mode' ? '#0f172a' : '#ffffff') 
                              : boardTheme === 'light_mode'
                              ? '#0f172a' 
                              : comp.color,
                            textShadow: boardTheme === 'light_mode' ? 'none' : '0 1px 2px rgba(0,0,0,0.9)'
                          }}
                        >
                          {comp.name}
                        </span>
                        
                        {/* Internal visual representation to make it look technical and stylized */}
                        <div className="w-full mt-1 flex gap-0.5 justify-center opacity-55">
                          {comp.id === 'reles' && (
                            <>
                              <div className="w-3 h-4 bg-zinc-800 border border-zinc-600 rounded-xs" />
                              <div className="w-3 h-4 bg-zinc-800 border border-zinc-600 rounded-xs" />
                            </>
                          )}
                          {comp.id === 'microcontrolador' && (
                            <div className="w-6 h-6 bg-zinc-900 border border-zinc-700 rounded flex items-center justify-center relative shadow-xs">
                              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-0.5 bg-zinc-600" />
                              <span className="text-[6px] font-mono text-zinc-400 font-bold">MCU</span>
                            </div>
                          )}
                          {comp.id === 'fonte_primaria' && (
                            <div className="flex gap-1">
                              <div className="w-3 h-3 bg-zinc-800 border border-zinc-600 rounded-full" />
                              <div className="w-3 h-5 bg-yellow-900/40 border border-yellow-600 rounded-sm" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Render test point nodes directly on PCB */}
                  {dynamicTestPoints.map((tp) => {
                    const isSelected = selectedTestPoint?.id === tp.id;
                    return (
                      <div
                        key={tp.id}
                        onClick={() => handleTestPointClick(tp)}
                        className={`absolute rounded-full cursor-pointer z-40 transition-all duration-150 flex items-center justify-center border-2 border-slate-950 group ${
                          isSelected ? 'scale-125 ring-2 ring-indigo-400' : 'hover:scale-115'
                        }`}
                        style={{
                          left: `${tp.x}%`,
                          top: `${tp.y}%`,
                          width: '18px',
                          height: '18px',
                          backgroundColor: isSelected ? '#10B981' : '#020617',
                          boxShadow: isSelected ? '0 0 12px #10B981' : 'none'
                        }}
                        title={`Ponto de Teste ${tp.id.toUpperCase()}`}
                      >
                        <div className={`w-2 h-2 rounded-full ${tp.color}`} />
                        <span className="absolute -bottom-5 bg-slate-950/90 text-[7px] text-zinc-300 px-1 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity font-bold uppercase tracking-wider">
                          {tp.id.toUpperCase()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Selected Element Information Popover block */}
            {(selectedComponent || selectedTestPoint || selectedErrorCode) ? (
              <div className="z-10 bg-zinc-950/95 border border-indigo-900/50 p-3.5 rounded-2xl shadow-lg space-y-2 text-xs">
                {selectedComponent && (
                  <div className="animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1">
                        <Cpu className="w-3 h-3" /> COMPONENTE IDENTIFICADO
                      </span>
                      <button 
                        type="button" 
                        onClick={() => setSelectedComponent(null)}
                        className="text-zinc-500 hover:text-zinc-300 text-[10px] font-bold"
                      >
                        Fechar
                      </button>
                    </div>
                    <h5 className="font-extrabold text-slate-100 text-sm mt-1">{selectedComponent.name}</h5>
                    <p className="text-zinc-400 text-[11px] leading-relaxed mt-1">{selectedComponent.guideline}</p>
                    <div className="mt-2 bg-indigo-950/30 p-2.5 rounded-xl border border-indigo-900/40 text-[10px] text-indigo-300 font-medium">
                      <span className="font-black text-indigo-200 uppercase block tracking-wider">Procedimento de Teste:</span>
                      <p className="mt-0.5">{selectedComponent.testProcedure}</p>
                    </div>
                  </div>
                )}

                {selectedTestPoint && !selectedComponent && (
                  <div className="animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                        <Zap className="w-3 h-3" /> PONTO DE TESTE ATIVO
                      </span>
                      <button 
                        type="button" 
                        onClick={() => setSelectedTestPoint(null)}
                        className="text-zinc-500 hover:text-zinc-300 text-[10px] font-bold"
                      >
                        Fechar
                      </button>
                    </div>
                    <h5 className="font-extrabold text-slate-100 text-sm mt-1">{selectedTestPoint.name}</h5>
                    
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <div className="bg-zinc-900 p-2 rounded-xl border border-zinc-800">
                        <span className="text-[8px] font-black text-zinc-500 block uppercase">VALOR ESPERADO</span>
                        <span className="text-xs font-mono font-bold text-emerald-400">{selectedTestPoint.expectedValue}</span>
                      </div>
                      <div className="bg-zinc-900 p-2 rounded-xl border border-zinc-800">
                        <span className="text-[8px] font-black text-zinc-500 block uppercase">VALOR LIDO VIRTUAL</span>
                        <span className={`text-xs font-mono font-bold ${isAbnormalValue ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {isAbnormalValue ? selectedTestPoint.abnormalValue : selectedTestPoint.expectedValue}
                        </span>
                      </div>
                    </div>

                    {isAbnormalValue && (
                      <div className="bg-rose-950/40 p-2.5 border border-rose-900/50 rounded-xl text-[10px] text-rose-300 mt-2">
                        <span className="font-black uppercase block text-rose-200">CAUSA PROVÁVEL DO VALOR ANORMAL:</span>
                        <p className="mt-0.5">{selectedTestPoint.abnormalCause}</p>
                      </div>
                    )}
                  </div>
                )}

                {selectedErrorCode && !selectedComponent && !selectedTestPoint && (
                  <div className="animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-cyan-400 uppercase tracking-widest flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> CÓDIGO DE ERRO SELECIONADO
                      </span>
                      <button 
                        type="button" 
                        onClick={() => setSelectedErrorCode(null)}
                        className="text-zinc-500 hover:text-zinc-300 text-[10px] font-bold"
                      >
                        Fechar
                      </button>
                    </div>
                    <h5 className="font-extrabold text-slate-100 text-sm mt-1">Erro {selectedErrorCode.code} — {selectedErrorCode.name}</h5>
                    <p className="text-zinc-400 text-[11px] leading-relaxed mt-1">{selectedErrorCode.description}</p>
                    <div className="mt-2 bg-cyan-950/30 p-2.5 rounded-xl border border-cyan-900/40 text-[10px] text-cyan-300 font-medium">
                      <span className="font-black text-cyan-200 uppercase block tracking-wider">Causa Provável / Diagnóstico:</span>
                      <p className="mt-0.5">{selectedErrorCode.probableCause}</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="z-10 bg-zinc-950/50 border border-zinc-800/40 p-3 rounded-2xl text-center text-[10px] text-zinc-500">
                Passe o cursor sobre os componentes ou clique nos pontos de teste para medições avançadas.
              </div>
            )}
          </div>

          {/* CONNECTORS LEGEND (Visual bottom connector sockets from the image) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
              <span className="w-1.5 h-3 bg-amber-500 rounded-sm"></span>
              <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                CONEXÕES E SAÍDAS DOS CHICOTES (PINS)
              </h4>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
              {dynamicConnectors.map((con) => {
                const isHovered = hoveredConnector?.id === con.id;
                const isRelated = selectedFault && selectedFault.name.toLowerCase().includes(con.name.split(' ')[0].toLowerCase());
                
                return (
                  <div
                    key={con.id}
                    onMouseEnter={() => setHoveredConnector(con)}
                    onMouseLeave={() => setHoveredConnector(null)}
                    className={`border-2 rounded-xl p-1.5 text-center flex flex-col justify-between h-20 transition-all select-none ${con.color} ${
                      isHovered || isRelated
                        ? 'bg-slate-50 dark:bg-zinc-800 scale-102 shadow-xs'
                        : 'bg-slate-50/40 dark:bg-zinc-950/20'
                    }`}
                  >
                    <span className="text-[7px] font-black uppercase tracking-tighter text-slate-400 block leading-tight">
                      {con.name.split(' ')[0]}
                    </span>
                    
                    {/* Tiny representation of pin sockets */}
                    <div className="flex justify-center gap-0.5 my-1.5">
                      {Array.from({ length: con.pins }).map((_, i) => (
                        <span key={i} className="w-1.5 h-2.5 bg-zinc-300 dark:bg-zinc-700 rounded-xs border border-zinc-400 dark:border-zinc-800 inline-block" />
                      ))}
                    </div>

                    <span className="text-[8px] font-mono text-slate-500 font-extrabold leading-none block">
                      {con.pins} Pinos
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN (3 spans) - Defeitos Comuns & Codigos de Erro */}
        <div className="lg:col-span-3 space-y-4">
          
          {/* DEFEITOS COMUNS */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
              <span className="w-1.5 h-3 bg-rose-500 rounded-sm"></span>
              <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                DEFEITOS COMUNS (DIAGNÓSTICO)
              </h4>
            </div>

            <p className="text-[10px] text-gray-400 leading-tight">
              Selecione um defeito para iluminar os componentes suspeitos correspondentes na placa:
            </p>

            <div className="space-y-1.5">
              {dynamicFaults.map((fault) => {
                const isSelected = selectedFault?.id === fault.id;
                return (
                  <button
                    key={fault.id}
                    type="button"
                    onClick={() => handleFaultClick(fault)}
                    className={`w-full text-left p-2 rounded-xl text-[10px] font-black transition-all flex items-center justify-between border ${
                      isSelected
                        ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/60 dark:text-rose-400 shadow-xs'
                        : 'bg-slate-50/50 border-slate-100 hover:bg-slate-50 text-slate-700 dark:border-zinc-850 dark:bg-zinc-950/20 dark:text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className={`w-3.5 h-3.5 ${isSelected ? 'text-rose-500' : 'text-gray-400'}`} />
                      {fault.name}
                    </span>
                    <ArrowRight className="w-3 h-3 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* CÓDIGOS DE ERRO */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
              <span className="w-1.5 h-3 bg-cyan-500 rounded-sm"></span>
              <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                CÓDIGOS DE ERRO NO PAINEL
              </h4>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {dynamicErrorCodes.map((ec) => {
                const isSelected = selectedErrorCode?.code === ec.code;
                return (
                  <button
                    key={ec.code}
                    type="button"
                    onClick={() => handleErrorCodeClick(ec)}
                    className={`p-2 rounded-xl text-[10px] font-black text-center border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-50 border-cyan-300 text-cyan-700 dark:bg-cyan-950/20 dark:border-cyan-900/60 dark:text-cyan-400'
                        : 'bg-slate-50/50 border-slate-100 hover:bg-slate-50 dark:border-zinc-850 dark:bg-zinc-950/20 text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {ec.code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* FLUXO BÁSICO DE FUNCIONAMENTO */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
              <span className="w-1.5 h-3 bg-indigo-500 rounded-sm"></span>
              <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
                FLUXO DE FUNCIONAMENTO
              </h4>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div className="w-full text-center bg-red-500 text-white text-[9px] font-black py-1.5 rounded-lg border border-red-600 shadow-xs">
                ENERGIA AC (127V / 220V)
              </div>
              <div className="text-[8px] text-gray-400 font-bold">⬇️</div>
              <div className="w-full text-center bg-amber-500 text-white text-[9px] font-black py-1.5 rounded-lg border border-amber-600 shadow-xs">
                FONTE CHAVEADA (12V / 5V / 3.3V)
              </div>
              <div className="text-[8px] text-gray-400 font-bold">⬇️</div>
              <div className="w-full text-center bg-emerald-500 text-white text-[9px] font-black py-1.5 rounded-lg border border-emerald-600 shadow-xs">
                PROCESSAMENTO (MCU / EEPROM)
              </div>
              <div className="text-[8px] text-gray-400 font-bold">⬇️</div>
              <div className="w-full text-center bg-blue-500 text-white text-[9px] font-black py-1.5 rounded-lg border border-blue-600 shadow-xs">
                ACIONAMENTO (TRIAC / RELÉ / IPM)
              </div>
              <div className="text-[8px] text-gray-400 font-bold">⬇️</div>
              <div className="w-full text-center bg-purple-600 text-white text-[9px] font-black py-1.5 rounded-lg border border-purple-700 shadow-xs">
                MOTOR / BOMBA / VÁLVULAS
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* 3. MIDDLE PANEL (Glow trace line legend) */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
        <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
          <span className="w-1.5 h-3 bg-indigo-500 rounded-sm"></span>
          <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
            ESQUEMA DE LINHAS E TRILHAS DA PLACA (SINAL / TENSÃO)
          </h4>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2">
          {TRACE_LINES.map((trace, idx) => {
            const isActive = hoveredTraceLine?.name === trace.name || (selectedFault && selectedFault.testTrace === trace.name);
            return (
              <div
                key={idx}
                onMouseEnter={() => setHoveredTraceLine(trace)}
                onMouseLeave={() => setHoveredTraceLine(null)}
                className={`p-2 rounded-xl text-center border cursor-pointer transition-all select-none ${
                  isActive 
                    ? 'border-indigo-400 bg-indigo-50/20 dark:bg-indigo-950/20 scale-102' 
                    : 'border-slate-100 bg-slate-50/50 dark:border-zinc-950/10'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${trace.color}`} />
                  <span className="text-[9px] font-black text-slate-700 dark:text-zinc-300 truncate">
                    {trace.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. ACTIVE DIAGNOSTIC DETAILS WALKTHROUGH PANEL */}
      {selectedFault && (
        <div className="bg-indigo-900/10 dark:bg-indigo-950/20 border-2 border-indigo-200 dark:border-indigo-900/60 p-5 rounded-2xl space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 border-b border-indigo-200/40 pb-2">
            <Hammer className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div>
              <h4 className="text-xs font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">
                GUIA DE DIAGNÓSTICO RÁPIDO PARA O DEFEITO: {selectedFault.name}
              </h4>
              <p className="text-[10px] text-indigo-700 dark:text-indigo-400 mt-0.5">Sintoma: {selectedFault.symptom}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <span className="text-[9px] font-black text-indigo-900 dark:text-indigo-400 uppercase tracking-widest block">
                COMPONENTES DIRETAMENTE SUSPEITOS
              </span>
              <div className="flex flex-wrap gap-2">
                {selectedFault.suspectComponents.map((id) => {
                  const comp = dynamicComponentLocations.find(c => c.id === id);
                  if (!comp) return null;
                  return (
                    <span 
                      key={id}
                      onClick={() => {
                        setSelectedComponent(comp);
                        setSelectedTestPoint(null);
                        onShowNotification(`Sinalizado suspeito: ${comp.name}`, 'success');
                      }}
                      className="text-[9px] font-bold bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-zinc-800 hover:border-indigo-400 text-indigo-700 dark:text-indigo-400 px-3 py-1.5 rounded-xl cursor-pointer shadow-xs transition-all flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: comp.color }} />
                      {comp.name}
                    </span>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-zinc-900/60 p-3 rounded-xl border border-indigo-100 dark:border-zinc-850">
                <span className="text-[8px] font-black text-indigo-800 dark:text-indigo-300 uppercase block tracking-wider mb-1">TRILHA DE POTÊNCIA ASSOCIADA</span>
                <span className="text-[10px] font-bold text-slate-700 dark:text-zinc-300">
                  {selectedFault.testTrace}
                </span>
                <p className="text-[9px] text-gray-400 mt-0.5">
                  Esta linha coordena as correntes elétricas até a carga ativa correspondente no conector.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-[9px] font-black text-indigo-900 dark:text-indigo-400 uppercase tracking-widest block">
                ROTEIRO PASSO A PASSO DE TESTE EM CAMPO
              </span>
              <ul className="space-y-1.5">
                {selectedFault.diagnosticSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[10px] text-slate-700 dark:text-zinc-300 leading-relaxed">
                    <span className="bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-extrabold w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[8px]">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 5. BOTTOM DETAILED TECHNICAL INFORMATION & CRITICAL COMPONENTS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* SPECIFICATIONS TABLE */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
            <span className="w-1.5 h-3 bg-slate-500 rounded-sm"></span>
            <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
              INFORMAÇÕES TÉCNICAS DA PLACA
            </h4>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-zinc-800 text-[10px]">
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Marca / Fabricante:</span>
              <span className="font-extrabold text-slate-800 dark:text-zinc-200">{brand}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Modelo do Equipamento:</span>
              <span className="font-extrabold text-slate-800 dark:text-zinc-200">{model}</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Código da Placa (Part Number):</span>
              <span className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">W10632488</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Tensão de Alimentação:</span>
              <span className="font-extrabold text-slate-800 dark:text-zinc-200">127V~ / 220V~ ±15% (Seletor Automático)</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Frequência da Rede:</span>
              <span className="font-extrabold text-slate-800 dark:text-zinc-200">50Hz / 60Hz</span>
            </div>
            <div className="py-1.5 flex justify-between">
              <span className="text-gray-400 font-bold">Versão de Firmware / Revisão:</span>
              <span className="font-extrabold text-slate-800 dark:text-zinc-200">Rev. A (EPROM V4.12)</span>
            </div>
          </div>
        </div>

        {/* CRITICAL COMPONENTS SUMMARY */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 p-4 rounded-2xl shadow-xs space-y-3">
          <div className="flex items-center gap-1.5 border-b border-slate-50 dark:border-zinc-800 pb-2">
            <span className="w-1.5 h-3 bg-rose-500 rounded-sm"></span>
            <h4 className="text-[10px] font-black uppercase text-slate-700 dark:text-zinc-300 tracking-wider">
              COMPONENTES CRÍTICOS (ALTA INCIDÊNCIA DE FALHAS)
            </h4>
          </div>

          <div className="space-y-2 text-[10px]">
            <div className="flex items-start gap-2 p-2 bg-slate-50 dark:bg-zinc-950/20 border border-slate-100 dark:border-zinc-850 rounded-xl">
              <span className="w-2 h-2 rounded-full bg-yellow-500 shrink-0 mt-1" />
              <div>
                <span className="font-black text-slate-800 dark:text-zinc-200 block">CAPACITORES ELETROLÍTICOS</span>
                <p className="text-gray-400 leading-tight">Sofrem ressecamento por calor, reduzindo capacitância e gerando ripple alto na linha de 12V/5V.</p>
              </div>
            </div>
            <div className="flex items-start gap-2 p-2 bg-slate-50 dark:bg-zinc-950/20 border border-slate-100 dark:border-zinc-850 rounded-xl">
              <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0 mt-1" />
              <div>
                <span className="font-black text-slate-800 dark:text-zinc-200 block">RELÉS DE POTÊNCIA</span>
                <p className="text-gray-400 leading-tight">Carbonização interna ou contatos soldados (fechados direto) por centelhamento em alta carga.</p>
              </div>
            </div>
            <div className="flex items-start gap-2 p-2 bg-slate-50 dark:bg-zinc-950/20 border border-slate-100 dark:border-zinc-850 rounded-xl">
              <span className="w-2 h-2 rounded-full bg-pink-500 shrink-0 mt-1" />
              <div>
                <span className="font-black text-slate-800 dark:text-zinc-200 block">TRIACS DE ACIONAMENTO</span>
                <p className="text-gray-400 leading-tight">Entram em curto-circuito total (0Ω) devido a sobrecarga nas bombas de drenagem ou trava da porta.</p>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* 6. WARNING AND ATTENTION FOOTER BAR */}
      <div className="bg-amber-500/10 dark:bg-amber-950/20 border-2 border-amber-500/40 p-4 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-bold text-amber-800 dark:text-amber-400">
        <div className="flex items-center gap-2 text-center md:text-left">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            <span className="font-black block uppercase tracking-wider text-[10px]">ATENÇÃO TÉCNICA E SEGURANÇA:</span>
            <p className="text-[10px] leading-tight font-medium text-slate-600 dark:text-zinc-400">
              Sempre verificar tensões e isolar a alimentação de rede AC antes da substituição física de componentes. Use pulseira antiestática contra descargas ESD!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-center">
          <span className="text-[8px] font-black uppercase bg-amber-500 text-white dark:bg-amber-600 px-2 py-1 rounded-md tracking-wider">
            USE PULSEIRA ANTIESTÁTICA
          </span>
          <span className="text-[8px] font-black uppercase bg-zinc-800 text-zinc-100 px-2 py-1 rounded-md tracking-wider">
            CONFIRA AS TENSÕES
          </span>
          <span className="text-[8px] font-black uppercase bg-zinc-800 text-zinc-100 px-2 py-1 rounded-md tracking-wider">
            ANALISE AS TRILHAS
          </span>
        </div>
      </div>

    </div>
  );
}
