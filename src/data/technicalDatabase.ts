import {
  Manufacturer,
  TechnicalCategory,
  TechnicalModel,
  TechnicalComponent,
  TechnicalPart,
  TechnicalProcedure,
  TechnicalSymptom,
  TechnicalDefect,
  TechnicalSolution,
  TechnicalErrorCode,
  TechnicalTool,
  TechnicalDocumentation
} from '../types/index';

export interface TechnicalDatabase {
  manufacturers: Manufacturer[];
  categories: TechnicalCategory[];
  models: TechnicalModel[];
  components: TechnicalComponent[];
  parts: TechnicalPart[];
  procedures: TechnicalProcedure[];
  symptoms: TechnicalSymptom[];
  defects: TechnicalDefect[];
  solutions: TechnicalSolution[];
  errorCodes: TechnicalErrorCode[];
  tools: TechnicalTool[];
  documentations: TechnicalDocumentation[];
}

export const INITIAL_MANUFACTURERS: Manufacturer[] = [
  {
    id: "mfg_whirlpool",
    name: "Whirlpool S.A.",
    cnpj: "59.105.999/0003-48",
    brands: ["Brastemp", "Consul", "KitchenAid"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "mfg_electrolux",
    name: "Electrolux do Brasil S.A.",
    cnpj: "76.487.032/0001-25",
    brands: ["Electrolux", "Continental"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "mfg_samsung",
    name: "Samsung Eletrônica S.A.",
    cnpj: "00.280.273/0001-37",
    brands: ["Samsung"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_CATEGORIES: TechnicalCategory[] = [
  {
    id: "cat_washer",
    name: "Lavadora de Roupas",
    description: "Lavadoras automáticas de roupas e tanquinhos residenciais",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "cat_refrigerator",
    name: "Refrigerador Frost Free",
    description: "Geladeiras e refrigeradores residenciais Frost Free de uma ou duas portas",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "cat_lavasseca",
    name: "Lava e Seca Inverter",
    description: "Máquinas combinadas de lavar e secar com motorização Inverter BLDC",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "cat_freezer",
    name: "Freezer Horizontal",
    description: "Freezers e conservadores horizontais de dupla ação",
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_COMPONENTS: TechnicalComponent[] = [
  {
    id: "comp_lnk306",
    name: "LNK306PN",
    type: "CI",
    code: "LNK306PN",
    description: "Circuito integrado regulador e chaveador da fonte de alimentação chaveada primária.",
    function: "Gera as tensões de 12V e 5V contínuas para alimentar a lógica de controle.",
    datasheet: "https://www.power.com/sites/default/files/documents/lnk302_304-306.pdf",
    equivalents: "LNK306GN (SMD), LNK304PN (menor potência)",
    substitutions: "Substituir sempre o CI em conjunto com o resistor fusível de 22Ω 3W e o indutor de 1mH.",
    location: "Placa de Potência - Posição U1",
    howToTest: "Medir continuidade entre os pinos DRAIN e SOURCE usando o multímetro na escala de semicondutores. Não deve haver bip de curto.",
    expectedValues: "Resistência aberta ou acima de 1MΩ entre DRAIN e SOURCE. Queda de tensão de diodo reversa de ~0.5V.",
    estimatedLifespan: "5 a 8 anos (sensível a oscilações e picos da rede elétrica)",
    frequentDefects: ["Curto-circuito interno DRAIN-SOURCE", "Ausência de chaveamento por sobrecarga térmica"],
    relatedSymptomIds: ["sym_transbordo_ou_f1"],
    replacementProcedures: ["Dessorver com malha metálica", "Soldar novo CI utilizando base térmica", "Substituir o resistor fusível limitador"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "comp_ipm_dc92",
    name: "Módulo IPM DC92-01223A",
    type: "CI",
    code: "DC92-01223A",
    description: "Módulo inteligente de potência IGBT trifásico para controle de motores Inverter BLDC.",
    function: "Chaveia os sinais de alta frequência para controlar a velocidade do motor do tambor.",
    datasheet: "N/A - Datasheet Proprietário Samsung",
    equivalents: "IGBT IPM Universal 15A 600V",
    substitutions: "Requer aplicação homogênea de pasta térmica de prata no dissipador de alumínio.",
    location: "Módulo Inverter Integrado - Posição IPM1",
    howToTest: "Medição em escala de diodo entre saídas U, V, W e os terminais positivo e negativo do barramento DC principal.",
    expectedValues: "Queda de tensão de diodo de 0.4V a 0.6V em todos os IGBTs. Sem resistência de curto-circuito.",
    estimatedLifespan: "6 a 10 anos (depende da temperatura de operação e ventilação)",
    frequentDefects: ["Curto nos IGBTs de saída para o motor", "Perda de sinal de disparo de gate interno"],
    relatedSymptomIds: ["sym_nao_centrifuga"],
    replacementProcedures: ["Retirar parafusos do dissipador", "Dessorver os 24 pinos com sugador a vácuo", "Aplicar pasta térmica", "Soldar novo IPM"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "comp_ntc_10k",
    name: "Sensor de Temperatura NTC 10k",
    type: "Sensor",
    code: "NTC10K_SENS",
    description: "Termistor que varia a resistência elétrica inversamente em relação à temperatura.",
    function: "Informa a temperatura do evaporador ou do gabinete para a placa controladora.",
    datasheet: "https://www.datasheet.com",
    equivalents: "Sensor NTC 10k universal Brastemp/Consul",
    substitutions: "Substituir com fita termoencolhível de vedação para evitar infiltração de umidade.",
    location: "Alojado no Tubo de Cobre do Evaporador",
    howToTest: "Medir resistência ôhmica nos terminais com termistor em copo de água com gelo (0°C) e em temperatura ambiente (25°C).",
    expectedValues: "10kΩ a 25°C, 32.6kΩ a 0°C. Curva beta de variação estável.",
    estimatedLifespan: "4 a 6 anos (exposto a umidade constante)",
    frequentDefects: ["Descalibração da curva de resistência por infiltração de água", "Fio do sensor rompido ou oxidado"],
    relatedSymptomIds: ["sym_transbordo_ou_f1"],
    replacementProcedures: ["Cortar fiação antiga", "Fazer emenda estanque com solda estanho", "Isolar com termoretrátil duplo"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "comp_linear_press",
    name: "Pressostato Linear Eletrônico",
    type: "Sensor",
    code: "LIN_PRESS_B3",
    description: "Sensor capacitivo que monitora a pressão da coluna de água dentro do tanque.",
    function: "Informa o nível exato de água em tempo real à placa de controle.",
    datasheet: "N/A",
    equivalents: "Pressostato linear Brastemp Ative!",
    substitutions: "Não assoprar diretamente no orifício do sensor para não romper a membrana interna.",
    location: "Painel Superior - Fixado na Lateral Direita",
    howToTest: "Medir a frequência de oscilação nos pinos de saída utilizando multímetro com frequencímetro com tanque vazio e cheio.",
    expectedValues: "Tanque vazio: ~26.5 kHz. À medida que enche, a frequência deve cair linearmente até ~22.0 kHz.",
    estimatedLifespan: "5 a 10 anos",
    frequentDefects: ["Membrana interna furada", "Conector metálico oxidado", "Entupimento da almofada de ar"],
    relatedSymptomIds: ["sym_transbordo_ou_f1"],
    replacementProcedures: ["Desconectar chicote elétrico", "Retirar a mangueira fina de silicone", "Encaixar no suporte plástico", "Reconectar mangueira"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_PARTS: TechnicalPart[] = [
  {
    id: "part_eletrobomba_w1053",
    code: "W10531315",
    name: "Eletrobomba de Drenagem 127V",
    brand: "Brastemp",
    description: "Eletrobomba de dreno responsável por expulsar a água do tanque antes do enxágue e centrifugação.",
    marketPrice: 48.00,
    compatibility: "BWH11A, BWG11A, CWH11A, BWT12A",
    application: "Sistema de Drenagem / Hidráulico",
    substitutions: "Emicol 127V / Universal Askoll",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "part_placa_bwh11",
    code: "W10531315_PL",
    name: "Placa Eletrônica de Controle Potência BWH11A",
    brand: "Brastemp",
    description: "Módulo microprocessador resinado central de comando da lavadora Ative 11kg.",
    marketPrice: 185.00,
    compatibility: "BWH11A, BWG11A",
    application: "Painel de Comando / Eletrônica",
    substitutions: "Placa Compatível CP Eletrônica CP-1450",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "part_atuador_w1062",
    code: "W10626354",
    name: "Atuador de Acoplamento e Freio Térmico",
    brand: "Brastemp",
    description: "Atuador térmico que traciona o braço de acoplamento do cesto para acionar a polia.",
    marketPrice: 62.00,
    compatibility: "BWH11A, BWH15A, BWG12A, CWH12A",
    application: "Mecânica de Centrifugação",
    substitutions: "Atuador Original Whirlpool / CP Atuadores",
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_TOOLS: TechnicalTool[] = [
  {
    id: "tool_multimetro",
    name: "Multímetro Digital Categoria III",
    description: "Equipamento para teste de resistência, tensão (AC/DC) e continuidade elétrica.",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "tool_sacacesto",
    name: "Saca-Cesto Especial Whirlpool",
    description: "Ferramenta mecânica para retirar o cesto de inox acoplado no tubo de centrifugação.",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "tool_chave_canhao10",
    name: "Chave Canhão de 10mm com Prolongador",
    description: "Chave especial para soltar o parafuso do agitador em lavadoras de carga superior.",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "tool_estacao_solda",
    name: "Estação de Solda com Controle de Temperatura ESD",
    description: "Ferramenta de soldagem segura contra descargas eletrostáticas.",
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_PROCEDURES: TechnicalProcedure[] = [
  {
    id: "proc_bwh11_disassembly",
    title: "Roteiro de Desmontagem Mecânica e Troca de Retentor - BWH11A",
    type: "disassembly",
    content: `### Roteiro Técnico: Desmontagem do Mecanismo e Troca de Retentor (Vazamento de Água)

Siga rigorosamente as etapas técnicas abaixo para a realização dos reparos com segurança:

1. **Desconexão Segura:** Desconecte a lavadora da tomada e feche a torneira de entrada de água.
2. **Remoção do Agitador:** Utilize uma **Chave Canhão de 10mm** com prolongador de 30cm para soltar o parafuso interno lateral do agitador. Puxe o agitador para cima para desencaixá-lo.
3. **Desmontagem do Cesto:** Solte o parafuso da cunha metálica de fixação do cesto de inox. Acople o **Saca-Cesto Especial** nas laterais e rosqueie o parafuso central da ferramenta até soltar o cesto do tubo.
4. **Substituição do Retentor:** Remova o retentor de borracha danificado da base interna do tanque utilizando um gancho extrator. Limpe cuidadosamente a pista de alojamento para retirar crostas de sabão e oxidação.
5. **Aplicação do Retentor Novo:** Lubrifique o lábio interno de borracha do retentor novo com graxa de silicone de alta aderência (graxa azul de rolamento) e encaixe-o no tanque usando um batedor plástico para não deformar a carcaça.`,
    toolIds: ["tool_sacacesto", "tool_chave_canhao10"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "proc_bwh11_elec_test",
    title: "Medições Estáticas e Diagnósticos Elétricos de Cargas",
    type: "electrical",
    content: `### Guia de Teste Estático com Multímetro (Fiação e Bobinas)

Meça a resistência ôhmica das cargas elétricas diretamente nos conectores do chicote que chegam ao painel superior:

- **Eletrobomba de Drenagem:** Conecte as pontas de prova nos fios roxo e azul. O valor esperado é de aproximadamente **40Ω** (em 127V) ou **140Ω** (em 220V). Circuito aberto (infinito) indica queima do enrolamento da bobina.
- **Motor Elétrico (Enrolamentos):** Meça a resistência ôhmica entre os terminais vermelho e amarelo do motor (retire a correia para girar livre). O valor esperado é entre **15Ω e 35Ω**. Resistência muito baixa (abaixo de 5Ω) indica curto-circuito interno nas bobinas do estator.
- **Válvula Dupla de Entrada:** Meça os terminais de cada bobina (fio branco-azul e violeta-azul). Deve marcar entre **3.5kΩ e 4.5kΩ**.`,
    toolIds: ["tool_multimetro"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_DOCUMENTATIONS: TechnicalDocumentation[] = [
  {
    id: "doc_bwh11_manual",
    title: "Manual de Serviço de Fábrica Brastemp Ative! BWH11A",
    type: "Manual Técnico",
    link: "https://www.portaldaeletrodomesticos.com.br",
    description: "Contém esquema elétrico oficial, guias de auto-diagnóstico de LEDs e tabelas de fiação de campo.",
    content: "Boletim técnico completo oficial Whirlpool S.A.",
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_ERROR_CODES: TechnicalErrorCode[] = [
  {
    id: "err_bwh11_f1",
    code: "F1",
    name: "Falha de Sensor de Nível (Pressostato)",
    description: "A placa principal não detecta variação na frequência do sinal do pressostato linear durante o enchimento.",
    probableCause: "Mangueira de pressão furada, entupida na almofada de ar do tanque, ou circuito eletrônico do sensor danificado.",
    relatedTrace: "Linha dos Sensores",
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "err_bwh11_de",
    code: "dE",
    name: "Erro de Tampa Aberta (Door Error)",
    description: "A máquina indica tampa aberta impedindo a centrifugação e agitação, mesmo com a tampa de vidro fechada.",
    probableCause: "Ímã da tampa quebrado/desmagnetizado, microchave ou sensor reed switch quebrado, ou chicote rompido.",
    relatedTrace: "Linha da Trava",
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_SOLUTIONS: TechnicalSolution[] = [
  {
    id: "sol_trocar_eletrobomba",
    name: "Substituição de Eletrobomba de Drenagem Queimada",
    description: "Retirar eletrobomba queimada ou travada do rotor por moedas e colocar peça nova original Whirlpool.",
    procedureIds: ["proc_bwh11_elec_test"],
    partIds: ["part_eletrobomba_w1053"],
    toolIds: ["tool_multimetro"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "sol_reparo_placa_potencia",
    name: "Troca da Placa Eletrônica de Controle",
    description: "Instalar placa de potência nova regulando e calibrando o pressostato linear para evitar transbordo.",
    procedureIds: ["proc_bwh11_elec_test"],
    partIds: ["part_placa_bwh11"],
    toolIds: ["tool_multimetro", "tool_estacao_solda"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_DEFECTS: TechnicalDefect[] = [
  {
    id: "def_nao_drena",
    name: "Não realiza drenagem de água",
    description: "O equipamento fica travado na etapa de saída de água. O motor do dreno faz barulho mas não esvazia o tanque.",
    probableCause: "Eletrobomba de drenagem queimada por sobrecorrente ou travamento mecânico por moedas/grampos de cabelo.",
    solutionIds: ["sol_trocar_eletrobomba"],
    partIds: ["part_eletrobomba_w1053"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "def_painel_apagado",
    name: "Placa totalmente apagada (não liga nada)",
    description: "O aparelho está conectado na rede elétrica de voltagem correta mas nenhum LED do console acende.",
    probableCause: "Queima da fonte primária chaveada (CI regulador LNK306PN em curto-circuito devido a oscilações de energia).",
    solutionIds: ["sol_reparo_placa_potencia"],
    partIds: ["part_placa_bwh11"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_SYMPTOMS: TechnicalSymptom[] = [
  {
    id: "sym_transbordo_ou_f1",
    name: "Máquina transborda de água ou apita exibindo erro F1",
    description: "A lavadora enche de água ininterruptamente e não inicia o processo de lavagem, ou fica piscando e apitando.",
    defectIds: ["def_painel_apagado"],
    category: "Lavadora de Roupas",
    modelId: "model_bwh11a",
    systemAffected: "Sistema de Entrada e Controle de Nível",
    componentIds: ["comp_linear_press", "comp_lnk306"],
    possibleCauses: [
      "Mangueira do pressostato furada ou desplugada",
      "Pressostato linear descalibrado ou quebrado",
      "Válvula de entrada travada aberta mecanicamente",
      "Chassis da placa de potência danificado na linha de leitura do sensor"
    ],
    testOrder: [
      "Verificação visual de furos na mangueira de silicone",
      "Medição da frequência de saída do pressostato linear com multímetro",
      "Teste de estanqueidade mecânica da válvula dupla de entrada de água"
    ],
    solutionIds: ["sol_reparo_placa_potencia"],
    createdAt: "2026-01-01T00:00:00Z"
  },
  {
    id: "sym_nao_centrifuga",
    name: "Máquina bate mas não solta a água para centrifugar",
    description: "A máquina lava as roupas normalmente, mas ao chegar na hora de centrifugar, fica parada cheia de água.",
    defectIds: ["def_nao_drena"],
    category: "Lavadora de Roupas",
    modelId: "model_bwh11a",
    systemAffected: "Sistema de Drenagem e Centrifugação",
    componentIds: ["comp_ipm_dc92", "comp_linear_press"],
    possibleCauses: [
      "Bobina da eletrobomba de drenagem queimada",
      "Rotor da eletrobomba bloqueado por moedas ou fiapos",
      "Placa de controle danificada que não envia 127V/220V para a bomba",
      "Atuador de freio térmico travado impedindo o acoplamento mecânico"
    ],
    testOrder: [
      "Medição de resistência ôhmica nos bornes da eletrobomba de dreno",
      "Verificação de rotação livre do hélice do rotor da bomba",
      "Medição de tensão de acionamento de 127V/220V vinda da placa de potência"
    ],
    solutionIds: ["sol_trocar_eletrobomba"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const INITIAL_MODELS: TechnicalModel[] = [
  {
    id: "model_bwh11a",
    brand: "Brastemp",
    model: "BWH11A",
    type: "Lavadora de Roupas",
    description: "A clássica lavadora Ative! de 11kg com painel eletrônico superior. Extremamente comum no mercado nacional brasileiro.",
    iaSummary: "Modelo robusto porém propenso a falhas de pressostato linear e queima da fonte primária (LNK306PN) na placa de potência.",
    voltage: "127V / 220V",
    power: "800W",
    consumption: "0.32 kWh/ciclo",
    dimensions: "102 x 62 x 69 cm",
    weight: "38 kg",
    internalComponents: "Motor monofásico acoplado por correia, atuador de freio térmico, eletrobomba selada de dreno.",
    connectors: "Terminais Faston com proteção de silicone no painel superior.",
    versions: "Versões de placa 1, 2 e 3 (verificar compatibilidade de pinos da tampa).",
    compatibilities: "Compatível com mecânica padrão Brastemp/Consul 11kg.",
    componentIds: ["comp_lnk306", "comp_linear_press"],
    partIds: ["part_eletrobomba_w1053", "part_placa_bwh11", "part_atuador_w1062"],
    procedureIds: ["proc_bwh11_disassembly", "proc_bwh11_elec_test"],
    symptomIds: ["sym_transbordo_ou_f1", "sym_nao_centrifuga"],
    errorCodeIds: ["err_bwh11_f1", "err_bwh11_de"],
    documentationIds: ["doc_bwh11_manual"],
    createdAt: "2026-01-01T00:00:00Z"
  }
];

export const getPrepopulatedTechnicalDatabase = (): TechnicalDatabase => {
  return {
    manufacturers: INITIAL_MANUFACTURERS,
    categories: INITIAL_CATEGORIES,
    models: INITIAL_MODELS,
    components: INITIAL_COMPONENTS,
    parts: INITIAL_PARTS,
    procedures: INITIAL_PROCEDURES,
    symptoms: INITIAL_SYMPTOMS,
    defects: INITIAL_DEFECTS,
    solutions: INITIAL_SOLUTIONS,
    errorCodes: INITIAL_ERROR_CODES,
    tools: INITIAL_TOOLS,
    documentations: INITIAL_DOCUMENTATIONS
  };
};

export const mapModelToLegacyResult = (model: TechnicalModel, db: TechnicalDatabase): any => {
  const modelComponents = db.components.filter(c => model.componentIds.includes(c.id));
  const modelParts = db.parts.filter(p => model.partIds.includes(p.id));
  const modelProcedures = db.procedures.filter(p => model.procedureIds.includes(p.id));
  const modelSymptoms = db.symptoms.filter(s => model.symptomIds.includes(s.id));
  const modelErrorCodes = db.errorCodes.filter(e => model.errorCodeIds.includes(e.id));
  const modelDocs = db.documentations.filter(d => model.documentationIds.includes(d.id));

  const disassembled = modelProcedures.find(p => p.type === 'disassembly')?.content || '';
  const electrical = modelProcedures.find(p => p.type === 'electrical')?.content || '';

  const mappedBoards = modelParts
    .filter(p => p.application?.toLowerCase().includes('placa') || p.name?.toLowerCase().includes('placa'))
    .map(p => ({
      code: p.code,
      name: p.name,
      description: p.description || '',
      function: 'Controlar o funcionamento das cargas do equipamento.',
      compatibility: p.compatibility || ''
    }));

  const mappedComponents = modelComponents.map(c => ({
    name: c.name,
    type: c.type,
    description: c.description,
    function: c.function,
    datasheet: c.datasheet || '',
    equivalents: c.equivalents || '',
    substitutions: c.substitutions || ''
  }));

  const mappedFrequentFaults = db.defects
    .filter(d => model.partIds.some(pid => d.partIds.includes(pid)))
    .map(d => {
      const relatedSol = db.solutions.find(s => d.solutionIds.includes(s.id));
      return {
        problem: d.name,
        occurrences: 'Alta',
        solution: relatedSol?.name || d.probableCause,
        successRate: '95%',
        observations: d.description || ''
      };
    });

  const mappedCommonFaults = modelParts.map(p => {
    const relatedDefect = db.defects.find(d => d.partIds.includes(p.id));
    return {
      partName: p.name,
      originalCode: p.code,
      symptoms: relatedDefect?.name || 'Vazamento ou parada operacional.',
      symptomsTechnical: relatedDefect?.probableCause || 'Testar fiação de controle de cargas elétricas.',
      estimatedPrice: `R$ ${p.marketPrice?.toFixed(2) || '0.00'}`,
      replacementDifficulty: 'Médio',
      explanation: p.description || ''
    };
  });

  const mappedErrorCodes = modelErrorCodes.map(e => ({
    code: e.code,
    name: e.name,
    description: e.description,
    probableCause: e.probableCause,
    relatedTrace: e.relatedTrace
  }));

  const mappedManuals = modelDocs.map(d => ({
    title: d.title,
    type: d.type,
    link: d.link || '',
    description: d.description || ''
  }));

  return {
    id: model.id,
    brand: model.brand,
    model: model.model,
    type: model.type,
    description: model.description,
    iaSummary: model.iaSummary,
    generalInfo: {
      dimensions: model.dimensions || "N/D",
      weight: model.weight || "N/D",
      voltage: model.voltage || "N/D",
      consumption: model.consumption || "N/D",
      power: model.power || "N/D",
      internalComponents: model.internalComponents || "N/D",
      connectors: model.connectors || "N/D",
      versions: model.versions || "N/D",
      compatibilities: model.compatibilities || "N/D"
    },
    boards: mappedBoards.length > 0 ? mappedBoards : [
      {
        code: model.model + "-M1",
        name: "Placa Eletrônica Principal",
        description: "Placa microprocessada central do console.",
        function: "Chaveamento de motor e válvulas de entrada.",
        compatibility: model.model
      }
    ],
    schematics: {
      electrical: `Disposição física de cabos e chicotes para ${model.brand} ${model.model}.`,
      boardview: "Não disponível.",
      layout: "Padrão de fábrica Whirlpool.",
      pinout: "Conector CN1 (Alimentação AC), Conector CN2 (Cargas do Motor).",
      diagrams: "Acesso disponível no Manual Técnico Oficial.",
      disclaimer: "Copyright Whirlpool S.A. e parceiros autorizados."
    },
    components: mappedComponents.length > 0 ? mappedComponents : [
      {
        name: "LNK306PN",
        type: "CI",
        description: "Regulador primário chaveador.",
        function: "Alimentar a placa controladora lógica.",
        datasheet: "https://www.power.com",
        equivalents: "LNK306GN",
        substitutions: "Substituir resistor de proteção de fusível associado."
      }
    ],
    frequentFaults: mappedFrequentFaults.length > 0 ? mappedFrequentFaults : [
      {
        problem: "Painel totalmente apagado",
        occurrences: "Alta",
        solution: "Substituição do circuito integrado regulador de fonte primária LNK306 e resistor.",
        successRate: "90%",
        observations: "Sempre verificar se não há curtos periféricos nas travas."
      }
    ],
    videos: [
      {
        title: `Como desmontar e consertar ${model.brand} ${model.model}`,
        channel: "Canal do Técnico",
        duration: "10 min",
        link: "https://www.youtube.com"
      }
    ],
    manuals: mappedManuals,
    parts: modelParts.map(p => ({
      code: p.code,
      description: p.name,
      application: p.application || 'Peça de Reposição',
      compatibility: p.compatibility || model.model,
      substitutions: p.substitutions || 'Genérica Compatível',
      estimatedPrice: `R$ ${p.marketPrice?.toFixed(2) || '0.00'}`
    })),
    commonFaults: mappedCommonFaults.length > 0 ? mappedCommonFaults : [
      {
        partName: "Placa de Potência",
        originalCode: "PEC-" + model.model,
        symptoms: "Equipamento inativo com painel apagado.",
        symptomsTechnical: "Verificar se chega tensão elétrica AC principal na placa.",
        estimatedPrice: "R$ 150,00",
        replacementDifficulty: "Fácil",
        explanation: "Picos de sobretensão causam danos à fonte de alimentação."
      }
    ],
    errorCodes: mappedErrorCodes.length > 0 ? mappedErrorCodes : [
      {
        code: "dE",
        name: "Erro de Tampa",
        description: "Tampa aberta na centrifugação.",
        probableCause: "Sensor da tampa quebrado ou ímã deslocado.",
        relatedTrace: "Linha da Trava"
      }
    ],
    electricalSchematicDesc: electrical || `### Esquema de Ligações Cadastrado - ${model.brand} ${model.model}\n\nEsquema de fiação de fábrica padrão.`,
    possibleFaultsDesc: `### Diagnóstico de Defeitos e Códigos de Erro - ${model.brand} ${model.model}\n\nVerifique o pressostato linear e o fecho de tampa como principais suspeitos de avaria.`,
    correctionProcedures: disassembled || `### Roteiro de Desmontagem Mecânica - ${model.brand} ${model.model}\n\n1. Desconecte a alimentação elétrica.\n2. Retire o console plástico traseiro.`
  };
};
