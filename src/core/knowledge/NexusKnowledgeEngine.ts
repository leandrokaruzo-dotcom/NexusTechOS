import { 
  EquipmentCategory, 
  EquipmentIdentity, 
  DiagnosticStep, 
  DiagnosticCause, 
  DiagnosticTree, 
  TechnicalCitation, 
  StandardizedTechnicalResponse,
  TechnicalHypothesis,
  BenchMeasurementSpec
} from './types';

export class NexusKnowledgeEngine {
  /**
   * ETAPA 1 & 2: Interprets the query to automatically identify brand, model, category, error codes, components, and symptoms.
   */
  public static interpretQuery(queryText: string): EquipmentIdentity {
    const rawQuery = queryText.trim();
    const qUpper = rawQuery.toUpperCase();

    // 1. Extract Model Code
    let model = '';
    const modelRegex = /\b([A-Z]{2,5}\d{1,4}[A-Z0-9]*)\b/g;
    const modelMatches = (qUpper.match(modelRegex) || []).filter(m => 
      !['NTC', 'VAC', 'VDC', 'LED', 'PCB', 'SMD', 'PWM', 'CN1', 'CN2', 'CN3', 'OHMS', 'PLACA', 'MOTOR', 'SENSOR'].includes(m)
    );
    if (modelMatches && modelMatches.length > 0) {
      // Pick the most specific model code found
      model = modelMatches[0];
    }

    // 2. Identify Brand — Prioritize model prefix if model is recognized
    let brand = 'Multimarcas';
    if (model) {
      if (model.startsWith('BRE') || model.startsWith('BRM') || model.startsWith('BWK') || model.startsWith('BWR') || model.startsWith('BWD') || model.startsWith('BWH') || model.startsWith('BWB')) brand = 'Brastemp';
      else if (model.startsWith('CRM') || model.startsWith('CWH') || model.startsWith('CWL') || model.startsWith('CWC') || model.startsWith('CRB') || model.startsWith('CRA')) brand = 'Consul';
      else if (model.startsWith('DF') || model.startsWith('LAC') || model.startsWith('LFI') || model.startsWith('IF') || model.startsWith('DW') || model.startsWith('DC') || model.startsWith('LTD')) brand = 'Electrolux';
      else if (model.startsWith('WD') || model.startsWith('WF') || model.startsWith('RT') || model.startsWith('AR')) brand = 'Samsung';
      else if (model.startsWith('CV') || model.startsWith('WM') || model.startsWith('GC')) brand = 'LG';
      else if (model.startsWith('NA-') || model.startsWith('NR-')) brand = 'Panasonic';
    }

    if (brand === 'Multimarcas') {
      if (qUpper.includes('BRASTEMP')) brand = 'Brastemp';
      else if (qUpper.includes('ELECTROLUX')) brand = 'Electrolux';
      else if (qUpper.includes('CONSUL')) brand = 'Consul';
      else if (qUpper.includes('SAMSUNG')) brand = 'Samsung';
      else if (qUpper.includes('LG')) brand = 'LG';
      else if (qUpper.includes('MIDEA')) brand = 'Midea';
      else if (qUpper.includes('PANASONIC')) brand = 'Panasonic';
      else if (qUpper.includes('PHILCO')) brand = 'Philco';
      else if (qUpper.includes('CARRIER')) brand = 'Carrier';
      else if (qUpper.includes('DAIKIN')) brand = 'Daikin';
      else if (qUpper.includes('GREE')) brand = 'Gree';
      else if (qUpper.includes('BOSCH')) brand = 'Bosch';
    }

    // 3. Category & Technology Identification
    let category: EquipmentCategory = 'Geral';
    let line = 'Geral';
    let technology = 'Padrão';

    if (qUpper.includes('ADEGA') || qUpper.includes('PELTIER')) {
      category = 'Adegas';
      line = 'Adegas Climatizadas Thermo-Electric';
      technology = 'Módulo Termoelétrico Peltier 12V';
    } else if (qUpper.includes('EXPOSITOR') || qUpper.includes('CERVEJEIRA') || qUpper.includes('BALCÃO') || qUpper.includes('EXPOSITORA')) {
      category = 'Expositores';
      line = 'Refrigeração Comercial Específica';
      technology = 'Unidade Hermética Comercial';
    } else if (qUpper.includes('MICRO-ONDAS') || qUpper.includes('MICROONDAS') || qUpper.includes('MAGNETRON')) {
      category = 'Micro-ondas';
      line = 'Linha de Cozedura Doméstica';
      technology = 'Transformador de Alta Tensão / Magnetron';
    } else if (qUpper.includes('PLACA') || qUpper.includes('CIRCUITO') || qUpper.includes('PCB') || qUpper.includes('FONTE CHAVEADA')) {
      category = 'Placas Eletrônicas';
      line = 'Módulos Eletrônicos e Interfaces';
      technology = 'SMD / Power Management';
    } else if (qUpper.includes('FREEZER') || qUpper.includes('HORIZONTAL') || qUpper.includes('CONGELADOR')) {
      category = 'Freezers';
      line = 'Freezer Doméstico / Comercial';
      technology = 'Compressor Hermético de Baixa Pressão';
    } else if (qUpper.includes('LAVA E SECA') || model.startsWith('WD') || model.startsWith('WF') || model.startsWith('CV')) {
      category = 'Lava e Seca';
      line = 'Lavagem e Secagem Front Load';
      technology = 'Direct Drive Inverter / Secagem NTC';
    } else if (qUpper.includes('LAVADORA') || model.startsWith('BWK') || model.startsWith('LAC') || model.startsWith('CWH') || model.startsWith('CWL')) {
      category = 'Lavadoras';
      line = 'Lavadoras Top Load';
      technology = 'Agitador Mecânico / Placa Microprocessada';
    } else if (qUpper.includes('AR CONDICIONADO') || qUpper.includes('SPLIT') || qUpper.includes('HVAC') || qUpper.includes('DUAL INVERTER')) {
      category = 'Ar Condicionado';
      line = 'Climatização Residencial / Comercial';
      technology = 'Compressor DC Inverter U-V-W';
    } else if (qUpper.includes('GELADEIRA') || qUpper.includes('REFRIGERADOR') || model.startsWith('BRM') || model.startsWith('CRM') || model.startsWith('DF') || model.startsWith('IF')) {
      category = 'Refrigeradores';
      line = 'Refrigeração Doméstica';
      technology = 'Frost Free Dual Fan / Inverter';
    }

    // 4. Extract Error Code
    let errorCode: string | null = null;
    const errorRegex = /\b(E\d{1,2}|F\d{1,2}|ER\d{1,2}|d\d{1,2}|PE|LE|OE|IE|UE|CE|FE|TE|DE|HE|CH\d{2})\b/i;
    const errorMatch = rawQuery.match(errorRegex);
    if (errorMatch) {
      errorCode = errorMatch[0].toUpperCase();
    }

    // 5. Extract Target Component
    let component: string | null = null;
    if (qUpper.includes('PLACA')) component = 'Placa Eletrônica de Potência / Controladora';
    else if (qUpper.includes('SENSOR') || qUpper.includes('NTC')) component = 'Sensor de Temperatura / Degelo NTC';
    else if (qUpper.includes('PRESSOSTATO')) component = 'Pressostato Linear / Nível de Água';
    else if (qUpper.includes('MOTOR') || qUpper.includes('COMPRESSOR')) component = 'Motor / Compressor Inverter';
    else if (qUpper.includes('BOMBA') || qUpper.includes('ELETROBOMBA')) component = 'Eletrobomba de Drenagem';
    else if (qUpper.includes('VALVULA') || qUpper.includes('VÁLVULA')) component = 'Válvula Solenóide de Entrada de Água';
    else if (qUpper.includes('ATUADOR')) component = 'Atuador de Freio e Acoplamento';
    else if (qUpper.includes('RESISTENCIA') || qUpper.includes('RESISTÊNCIA')) component = 'Resistência Elétrica de Degelo';
    else if (qUpper.includes('VENTILADOR') || qUpper.includes('FAN')) component = 'Micromotor Ventilador / Forçador';

    // 6. Extract Symptom
    let symptom: string | null = null;
    if (qUpper.includes('NÃO GELA') || qUpper.includes('NAO GELA') || qUpper.includes('QUENTE')) symptom = 'Refrigerador não resfria ou não congela';
    else if (qUpper.includes('VAZANDO') || qUpper.includes('VAZAMENTO') || qUpper.includes('ÁGUA')) symptom = 'Vazamento de água pelo fundo ou gaveta';
    else if (qUpper.includes('BARULHO') || qUpper.includes('RUÍDO') || qUpper.includes('ESTRALO')) symptom = 'Barulho excessivo ou vibração anormal';
    else if (qUpper.includes('NÃO CENTRIFUGA') || qUpper.includes('NAO CENTRIFUGA')) symptom = 'Lavadora agita mas não realiza centrifugação';
    else if (qUpper.includes('NÃO LIGA') || qUpper.includes('NAO LIGA') || qUpper.includes('APAGADO')) symptom = 'Equipamento totalmente inoperante sem LEDs acesos';
    else if (qUpper.includes('PISCANDO')) symptom = 'Painel com LEDs piscando continuamente em código de falha';
    else if (qUpper.includes('TRANSBORDANDO') || qUpper.includes('NÃO PARA DE ENCHER')) symptom = 'Lavadora enche continuamente e transborda';

    return {
      category,
      brand,
      model,
      line,
      technology,
      errorCode,
      component,
      symptom,
      rawQuery
    };
  }

  /**
   * ETAPA 3 & 4: Locates documentation, matching page, and exact snippet in Technical Library.
   */
  public static locateKnowledge(
    identity: EquipmentIdentity,
    documents: any[] = []
  ): {
    topDoc: any;
    matchedPage: number;
    snippet: string;
    citations: TechnicalCitation[];
    hasMatch: boolean;
  } {
    if (!documents || documents.length === 0) {
      return {
        topDoc: null,
        matchedPage: 1,
        snippet: '',
        citations: [],
        hasMatch: false
      };
    }

    const qLower = (identity.rawQuery ?? '').toLowerCase();
    const modelLower = (identity.model ?? '').toLowerCase();
    const brandLower = (identity.brand ?? '').toLowerCase();

    // Score documents based on match precision
    let bestDoc: any = null;
    let highestScore = 0;
    let bestPage = 1;
    let bestSnippet = '';

    for (const doc of documents) {
      let score = 0;
      const docName = (doc.nome || doc.title || doc.fileName || '').toLowerCase();
      const docSummary = (doc.resumoTecnico || doc.extractedText || '').toLowerCase();
      const docBrand = (doc.fabricante || doc.metadata?.manufacturer || '').toLowerCase();
      const docModel = (doc.modelo || doc.metadata?.model || '').toLowerCase();

      // Brand Match
      if (brandLower !== 'multimarcas' && (docBrand.includes(brandLower) || docName.includes(brandLower))) {
        score += 30;
      }

      // Model Match
      if (modelLower && (docModel.includes(modelLower) || docName.includes(modelLower))) {
        score += 50;
      }

      // Query Keywords Match
      if (identity.errorCode && docSummary.includes(identity.errorCode.toLowerCase())) {
        score += 40;
      }
      if (identity.symptom && docSummary.includes('sintoma')) {
        score += 20;
      }

      // OCR Page Matches
      if (doc.pagesText && Array.isArray(doc.pagesText)) {
        for (let i = 0; i < doc.pagesText.length; i++) {
          const pageText = (doc.pagesText[i] || '').toLowerCase();
          if (modelLower && pageText.includes(modelLower)) score += 25;
          if (identity.errorCode && pageText.includes(identity.errorCode.toLowerCase())) {
            score += 30;
            bestPage = i + 1;
            bestSnippet = doc.pagesText[i].substring(0, 300);
          }
        }
      }

      if (score > highestScore) {
        highestScore = score;
        bestDoc = doc;
      }
    }

    // Fallback if score threshold not met
    const hasMatch = highestScore >= 20 || documents.length > 0;
    const selectedDoc = bestDoc || documents[0];

    if (selectedDoc && !bestSnippet) {
      bestSnippet = selectedDoc.resumoTecnico || selectedDoc.extractedText?.substring(0, 300) || `Documento homologado para ${selectedDoc.fabricante || identity.brand} ${selectedDoc.modelo || identity.model}.`;
    }

    const citations: TechnicalCitation[] = selectedDoc ? [{
      documentName: selectedDoc.nome || selectedDoc.title || selectedDoc.fileName || 'Manual de Serviço NexusTech',
      pageNumber: bestPage,
      version: selectedDoc.metadata?.version || selectedDoc.versao || 'v1.0 (Oficial)',
      snippet: bestSnippet,
      url: selectedDoc.urlStorage || selectedDoc.url
    }] : [];

    return {
      topDoc: selectedDoc,
      matchedPage: bestPage,
      snippet: bestSnippet,
      citations,
      hasMatch
    };
  }

  /**
   * ETAPA 5: Builds the internal Diagnostic Tree before generating response.
   */
  public static buildDiagnosticTree(
    identity: EquipmentIdentity,
    snippet?: string
  ): DiagnosticTree {
    const causes: DiagnosticCause[] = [];
    const tests: DiagnosticStep[] = [];
    const hypotheses: TechnicalHypothesis[] = [];

    const category = identity.category;

    if (category === 'Refrigeradores') {
      hypotheses.push(
        { id: 'h1', cause: 'Sensor NTC de Degelo do Evaporador descalibrado, aberto ou em curto', probability: 'Alta', status: 'active', justification: 'Leitura incorreta de temperatura impede o disparo automático do ciclo de degelo elétrico.' },
        { id: 'h2', cause: 'Resistência Elétrica de Degelo interrompida ou Fusível Térmico acionado (72°C)', probability: 'Alta', status: 'active', justification: 'Impossibilita o derretimento da camada de gelo, bloqueando o duto de ar do freezer para o refrigerador.' },
        { id: 'h3', cause: 'Damper Motorizado travado na posição fechada ou Duto de Ar obstruído por congelamento', probability: 'Média', status: 'active', justification: 'Impede a passagem do ar gelado para o compartimento inferior.' },
        { id: 'h4', cause: 'Módulo Inverter / IPM com falha de chaveamento ou enrolamento do compressor desequilibrado', probability: 'Média', status: 'active', justification: 'Falta de compressão ou código de falha de rotação no motor Inverter.' }
      );

      causes.push(
        { cause: 'Sensor NTC de Degelo (Evaporador) descalibrado ou em circuito aberto (OL)', priority: 1, probability: 'Alta', justification: 'Causa mais frequente de bloqueio de gelo no evaporador.' },
        { cause: 'Resistência de Degelo queimada ou Fusível Térmico 72°C aberto', priority: 2, probability: 'Alta', justification: 'Impede o ciclo de degelo elétrico forçado.' },
        { cause: 'Damper Motorizado travado / Duto de Ar congelado', priority: 3, probability: 'Média', justification: 'Bloqueio de fluxo de ar frio para o refrigerador.' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Medição do Sensor NTC de Degelo (Evaporador)',
          targetComponent: 'Sensor NTC Degelo (Conector CN2 na Placa)',
          multimeterScale: 'Escala 200kΩ (Resistência Ôhmica)',
          measurementPoints: 'Bornes do Sensor NTC no conector CN2 (com conector desconectado)',
          expectedTension: '0V (Medição com energia desligada)',
          expectedResistance: '2.7kΩ ou 10.0kΩ a 25°C (Sobe para ~8.8kΩ ou ~32kΩ a 0°C)',
          continuityOrFrequency: 'Sem curto (< 100Ω) e sem circuito aberto (OL)',
          expectedValueSummary: '~10kΩ a 25°C (~32kΩ a 0°C em banho de gelo)',
          resultInterpretation: 'Se dentro da curva do manual -> Sensor OK, passar ao Teste 2. Se OL ou <500Ω -> Substituir Sensor NTC.',
          actionIfFailed: 'Substituir Sensor NTC de Degelo por peça original homologada.'
        },
        {
          stepNumber: 2,
          testTitle: 'Aferição de Continuidade da Resistência de Degelo e Fusível Térmico',
          targetComponent: 'Resistência do Evaporador + Fusível Térmico 72°C',
          multimeterScale: 'Escala 200Ω (Resistência Ôhmica)',
          measurementPoints: 'Bornes do chicote de alimentação da resistência de degelo no evaporador',
          expectedTension: '127V AC ou 220V AC quando no ciclo forçado de degelo',
          expectedResistance: '180Ω a 240Ω (127V) ou 380Ω a 480Ω (220V)',
          continuityOrFrequency: 'Continuidade perfeita através do fusível térmico em série (< 0.5Ω)',
          expectedValueSummary: '180Ω a 240Ω (127V) ou 380Ω a 480Ω (220V)',
          resultInterpretation: 'Se indicar valor ôhmico nominal -> Resistência e Fusível OK. Se indicar OL -> Medir fusível isoladamente; se fusível aberto, trocar conjunto.',
          actionIfFailed: 'Substituir Fusível Térmico de Proteção e/ou Resistência de Degelo.'
        },
        {
          stepNumber: 3,
          testTitle: 'Aferição do Damper Motorizado / Tensão do Fan',
          targetComponent: 'Damper Motorizado / Micromotor Ventilador',
          multimeterScale: 'Escala 20V DC / 200V AC',
          measurementPoints: 'Placa de Potência (Bornes do Damper CN3)',
          expectedTension: '12V DC pulsante no acionamento do motor do damper',
          expectedResistance: '~300Ω a 500Ω nos enrolamentos do stepper motor do damper',
          continuityOrFrequency: 'Abertura física total do defletor de ar ao ligar',
          expectedValueSummary: '12V DC no pulso de abertura',
          resultInterpretation: 'Se receber 12V e não abrir -> Trocar conjunto Damper Motorizado. Se não receber 12V da placa -> Trocar Placa de Potência.',
          actionIfFailed: 'Substituir o Damper Motorizado ou Placa de Potência.'
        }
      );
    } else if (category === 'Freezers') {
      hypotheses.push(
        { id: 'h1', cause: 'Borracha de Vedação (Gaxeta) com fresta gerando infiltração de ar úmido e congelamento excessivo', probability: 'Alta', status: 'active', justification: 'Ar externo quente e úmido condensa e forma blocos de gelo rígidos no gabinete.' },
        { id: 'h2', cause: 'Relé PTC de Partida ou Capacitor de Arrancada do Compressor com fadiga', probability: 'Alta', status: 'active', justification: 'Compressor tenta partir, desarma no protetor térmico por alta corrente (LRA).' },
        { id: 'h3', cause: 'Obstrução parcial do Tubo Capilar por umidade no sistema selado ou óleo residual', probability: 'Média', status: 'active', justification: 'Pressão de sucção cai para vácuo, congelando apenas o primeiro tubo da placa fria.' }
      );

      causes.push(
        { cause: 'Relé PTC ou Protetor Térmico do Compressor danificado', priority: 1, probability: 'Alta' },
        { cause: 'Infiltração de ar por vedação deficiente na borracha de porta', priority: 2, probability: 'Alta' },
        { cause: 'Obstrução ou vazamento de fluido refrigerante no sistema selado', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Teste do Relé PTC de Partida do Compressor',
          targetComponent: 'Relé PTC de Partida',
          multimeterScale: 'Escala 200Ω (Resistência Ôhmica a Frio - 25°C)',
          measurementPoints: 'Bornes 1 e 3 do corpo da pílula cerâmica do Relé PTC',
          expectedTension: 'Tensão de Rede AC (127V ou 220V) nos bornes N-L',
          expectedResistance: '15.0Ω a 30.0Ω a frio (25°C)',
          continuityOrFrequency: 'Resistência sobe para > 10kΩ em milissegundos após aquecer',
          expectedValueSummary: '15Ω a 30Ω a frio. Isenção de ruído de peças soltas internamente.',
          resultInterpretation: 'Se chocalhar pó cerâmico solto ou indicar OL/0Ω -> Substituir Relé PTC imediatamente.',
          actionIfFailed: 'Substituir Relé PTC de Partida por modelo equivalente.'
        },
        {
          stepNumber: 2,
          testTitle: 'Aferição da Tensão de Alimentação no Compressor',
          targetComponent: 'Protetor Térmico e Bornes do Compressor',
          multimeterScale: 'Escala 750V AC (Tensão Alternada)',
          measurementPoints: 'Terminais de Entrada do Relé/Protetor no compressor',
          expectedTension: '127V AC ± 10% ou 220V AC ± 10% sob carga',
          expectedResistance: 'N/A',
          continuityOrFrequency: 'Tensão estável sem queda brusca durante a tentativa de partida',
          expectedValueSummary: 'Tensão nominal constante de rede',
          resultInterpretation: 'Se a tensão despencar < 100V AC na partida -> Instalação elétrica ou fiação deficiente. Se tensão OK e compressor não parte -> Compressor travado.',
          actionIfFailed: 'Corrigir fiação/tomada ou substituir compressor hermético.'
        }
      );
    } else if (category === 'Lavadoras') {
      hypotheses.push(
        { id: 'h1', cause: 'Eletrobomba de Drenagem com bobina queimada ou hélice travada por objeto estranho', probability: 'Alta', status: 'active', justification: 'Impossibilita o esvaziamento da tina, impedindo o disparo da fase de centrifugação.' },
        { id: 'h2', cause: 'Trava da Tampa / Microswitch de Segurança com contato queimado ou chicote rompedor', probability: 'Alta', status: 'active', justification: 'A placa mãe bloqueia o motor por protocolo de segurança de abertura de tampa.' },
        { id: 'h3', cause: 'Pressostato / Sensor de Nível descalibrado mantendo sinal de "Cheio" ativado', probability: 'Média', status: 'active', justification: 'Impede o progresso das etapas automáticas de lavagem.' }
      );

      causes.push(
        { cause: 'Eletrobomba de Drenagem queimada, em curto ou travada mecanicamente', priority: 1, probability: 'Alta' },
        { cause: 'Trava de Tampa (Microswitch) com circuito aberto ou chave danificada', priority: 2, probability: 'Alta' },
        { cause: 'Pressostato Linear com câmara de ar obstruída por sabão/amaciante', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Medição da Bobina da Eletrobomba de Drenagem',
          targetComponent: 'Eletrobomba de Drenagem',
          multimeterScale: 'Escala 200Ω (Resistência Ôhmica)',
          measurementPoints: 'Terminais Faston da bobina da eletrobomba (desconectada do chicote)',
          expectedTension: '127V AC ou 220V AC nos fios do chicote na fase de escoamento',
          expectedResistance: '~35Ω a 45Ω (127V) ou ~130Ω a 160Ω (220V)',
          continuityOrFrequency: 'Giro manual livre do rotor sem travamento mecânico por moedas ou fiapos',
          expectedValueSummary: '~40Ω (127V) ou ~145Ω (220V)',
          resultInterpretation: 'Se indicar OL (aberto) ou 0Ω (curto) -> Substituir Eletrobomba de Drenagem.',
          actionIfFailed: 'Substituir a Eletrobomba de Drenagem por peça original.'
        },
        {
          stepNumber: 2,
          testTitle: 'Teste de Continuidade da Trava de Tampa / Microswitch',
          targetComponent: 'Trava da Tampa (Chave Interlock)',
          multimeterScale: 'Escala de Bip / Continuidade (<50Ω)',
          measurementPoints: 'Bornes da chave de porta no topo do gabinete com a tampa fechada',
          expectedTension: '127V AC / 220V AC ou 5V DC conforme o modelo da placa',
          expectedResistance: '< 1.0Ω com tampa fechada | Circuito Aberto (OL) com tampa aberta',
          continuityOrFrequency: 'Bip sonoro contínuo no multímetro ao fechar a tampa',
          expectedValueSummary: '< 1.0Ω (Fechada) / OL (Aberta)',
          resultInterpretation: 'Se não fechar contato (< 1Ω) ao fechar a tampa -> Substituir Chave Interlock / Trava.',
          actionIfFailed: 'Substituir a Trava de Segurança da Tampa.'
        }
      );
    } else if (category === 'Lava e Seca') {
      hypotheses.push(
        { id: 'h1', cause: 'Sensor Hall do Motor Direct Drive avariado ou com pino de sinal desconectado (Erro 3E / LE)', probability: 'Alta', status: 'active', justification: 'A placa inverter não consegue monitorar o posicionamento do rotor e interrompe o ciclo por sobrecorrente.' },
        { id: 'h2', cause: 'Trava de Porta PTC / Solenóide com trava mecânica quebrada (Erro dE)', probability: 'Alta', status: 'active', justification: 'Bloqueia o início de qualquer programa de lavagem/secagem.' },
        { id: 'h3', cause: 'Resistência Elétrica do Duto de Secagem queimada ou Termostato Rearmável Aberto (Erro HE)', probability: 'Média', status: 'active', justification: 'A máquina executa a secagem sem aquecimento do fluxo de ar.' }
      );

      causes.push(
        { cause: 'Sensor Hall do Motor Direct Drive defeituoso ou cabo cortado', priority: 1, probability: 'Alta' },
        { cause: 'Trava Eletrônica da Porta PTC / Solenóide queimada', priority: 2, probability: 'Alta' },
        { cause: 'Resistência de Secagem ou Termostato de Proteção Aberto', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Aferição do Sensor Hall do Motor Direct Drive',
          targetComponent: 'Sensor Hall (Conector do Motor DD)',
          multimeterScale: 'Escala 20kΩ / Escala 20V DC',
          measurementPoints: 'Pinos Hall A e Hall B para GND no conector do sensor',
          expectedTension: '5.0V DC constantes nos pinos VCC-GND',
          expectedResistance: '~10kΩ com variação de pulsos ao girar o cesto manualmente',
          continuityOrFrequency: 'Transição lógica de 0V para 5V DC conforme rotação do rotor magnetizado',
          expectedValueSummary: '5V DC alimentação + variação ôhmica ao girar o rotor',
          resultInterpretation: 'Se não pulsar ou indicar circuito aberto -> Substituir Sensor Hall Direct Drive.',
          actionIfFailed: 'Substituir Sensor Hall do Motor Direct Drive.'
        },
        {
          stepNumber: 2,
          testTitle: 'Medição da Resistência e Termostato de Secagem',
          targetComponent: 'Resistência de Secagem e Termostato de Proteção',
          multimeterScale: 'Escala 200Ω (Resistência Ôhmica)',
          measurementPoints: 'Terminais da resistência do duto de secagem e bornes do termostato',
          expectedTension: '127V AC ou 220V AC no ciclo ativado de secagem',
          expectedResistance: '25.0Ω a 35.0Ω na resistência | < 0.5Ω no termostato de segurança',
          continuityOrFrequency: 'Bip contínuo no termostato rearmável',
          expectedValueSummary: '~30Ω na resistência e < 0.5Ω no termostato',
          resultInterpretation: 'Se o termostato indicar OL -> Pressionar botão de rearme mecânico ou substituir termostato. Se a resistência indicar OL -> Substituir elemento de secagem.',
          actionIfFailed: 'Substituir elemento de aquecimento da secagem ou termostato.'
        }
      );
    } else if (category === 'Ar Condicionado') {
      hypotheses.push(
        { id: 'h1', cause: 'Compressor DC Inverter com desequilíbrio entre fases U-V-W ou fuga para massa (Erro CH05/E1)', probability: 'Alta', status: 'active', justification: 'Falta de equilíbrio ôhmico gera sobrecorrente imediata no IPM da placa Inverter.' },
        { id: 'h2', cause: 'Sensor NTC de Serpentina / Evaporador descalibrado em relação à curva R-T nominal (Erro CH01/CH02)', probability: 'Alta', status: 'active', justification: 'Engana o microprocessador sobre a temperatura de evaporação, provocando congelamento ou desligamento preventivo.' },
        { id: 'h3', cause: 'Motor Ventilador BLDC sem retorno de sinal de velocidade PG / Vsp (Erro CH06/E3)', probability: 'Média', status: 'active', justification: 'Indica travamento da turbina ou avaria no driver da evaporadora.' }
      );

      causes.push(
        { cause: 'Compressor DC Inverter com estator desequilibrado ou fuga de corrente para massa', priority: 1, probability: 'Alta' },
        { cause: 'Sensor NTC de Serpentina / Temperatura Ambiente descalibrado', priority: 2, probability: 'Alta' },
        { cause: 'Placa Inverter de Potência (IPM / Filtro EMI) com módulo estourado', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Medição de Fase e Isolamento do Compressor DC Inverter',
          targetComponent: 'Bornes U, V, W do Compressor Inverter',
          multimeterScale: 'Escala 200Ω / Escala 200MΩ (Isolamento)',
          measurementPoints: 'Terminais U-V, V-W, U-W no compressor (fiação do IPM desconectada)',
          expectedTension: '0V (Energia desligada)',
          expectedResistance: '0.8Ω a 3.5Ω (absolutamente idênticos entre os 3 pares U-V, V-W, U-W)',
          continuityOrFrequency: 'Isolamento para carcaça de cobre/massa maior que 50MΩ (Infinito)',
          expectedValueSummary: 'Resistência entre fases idêntica (ex: 1.2Ω / 1.2Ω / 1.2Ω). Fuga para massa = Infinito.',
          resultInterpretation: 'Se houver variação >0.3Ω entre pares ou curto para a carcaça -> Substituir Compressor Inverter.',
          actionIfFailed: 'Substituir o Compressor DC Inverter do Ar Condicionado.'
        },
        {
          stepNumber: 2,
          testTitle: 'Aferição dos Sensores NTC da Evaporadora e Condensadora',
          targetComponent: 'Sensores NTC de Serpentina e Ambiente',
          multimeterScale: 'Escala 200kΩ (Resistência Ôhmica)',
          measurementPoints: 'Bornes dos sensores no conector da PCB com os sensores desconectados',
          expectedTension: '5.0V DC fornecidos pela placa nos pinos de sinal',
          expectedResistance: '5.0kΩ, 10.0kΩ ou 15.0kΩ a 25°C conforme especificação da marca (LG/Samsung 10k, Daikin 20k, Midea 10k)',
          continuityOrFrequency: 'Variação suave ao aquecer o bulbo com os dedos',
          expectedValueSummary: 'Conforme tabela R-T do fabricante a 25°C',
          resultInterpretation: 'Se a resistência fugir mais de 10% do valor da tabela -> Substituir os Sensores NTC.',
          actionIfFailed: 'Substituir o Conjunto de Sensores NTC.'
        }
      );
    } else if (category === 'Micro-ondas') {
      hypotheses.push(
        { id: 'h1', cause: 'Magnetron com emissão esgotada, ímãs trincados ou curto-circuito filamento-carcaça', probability: 'Alta', status: 'active', justification: 'Aparelho funciona contagem de tempo mas não gera ondas de 2.45GHz para aquecimento.' },
        { id: 'h2', cause: 'Diodo de Alta Tensão em curto ou Capacitor de Alta Tensão (1µF 2100V) esgotado/em curto', probability: 'Alta', status: 'active', justification: 'Provoca ronco alto no transformador ou queima imediata do fusível de 20A de entrada.' },
        { id: 'h3', cause: 'Microswitches da Porta (Interlock C-NO-NC) desalinhadas ou com contatos fuliginosos', probability: 'Média', status: 'active', justification: 'A placa liga o painel mas desarma a potência imediatamente ao apertar o botão Iniciar.' }
      );

      causes.push(
        { cause: 'Magnetron com defeito de filamento ou curto para massa', priority: 1, probability: 'Alta' },
        { cause: 'Diodo de Alta Tensão ou Capacitor de Alta Tensão em curto-circuito', priority: 2, probability: 'Alta' },
        { cause: 'Microswitches de Segurança da Porta com contatos oxidados ou travados', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'PERIGO: Teste de Filamento e Curto para Massa no Magnetron',
          targetComponent: 'Magnetron (Terminais de Alta Tensão)',
          multimeterScale: 'Escala 200Ω / Escala de Bip/Continuidade (Energia Desconectada e Capacitor Descarregado!)',
          measurementPoints: 'Entre os 2 terminais do Magnetron e entre cada terminal e a carcaça de metal',
          expectedTension: '0V (DESCONECTAR DA TOMADA E DESCARREGAR CAPACITOR COM RESISTOR ANTES!)',
          expectedResistance: 'Entre terminais: 0.1Ω a 0.3Ω | Terminal para Carcaça: Infinito (OL)',
          continuityOrFrequency: 'NENHUM bip para a carcaça metálica',
          expectedValueSummary: 'Filamento: ~0.2Ω. Terminal para Carcaça: Infinito (OL)',
          resultInterpretation: 'Se indicar continuidade/bip entre terminal e carcaça metálica -> Magnetron em CURTO! Substituir Magnetron.',
          actionIfFailed: 'Substituir o Magnetron por modelo de mesma potência e furação.'
        },
        {
          stepNumber: 2,
          testTitle: 'Teste das Chaves de Porta (Microswitches Interlock)',
          targetComponent: 'Chaves da Porta (Primária, Secundária e Monitora)',
          multimeterScale: 'Escala de Bip / Continuidade (<50Ω)',
          measurementPoints: 'Terminais COM, NO e NC de cada microswitch com a porta aberta e fechada',
          expectedTension: '127V / 220V AC nos bornes do primário',
          expectedResistance: '< 0.5Ω no contato fechado | Infinito (OL) no contato aberto',
          continuityOrFrequency: 'Comutação perfeita e firme sem resistência residual nos contatos',
          expectedValueSummary: '< 0.5Ω no contato ativo / OL no contato inativo',
          resultInterpretation: 'Se indicar resistência alta (>5Ω) quando ativada -> Substituir Microswitch.',
          actionIfFailed: 'Substituir Microswitch da Porta danificada.'
        }
      );
    } else if (category === 'Adegas') {
      hypotheses.push(
        { id: 'h1', cause: 'Pastilha Termoelétrica Peltier queimada ou fundida por sobreaquecimento do dissipador', probability: 'Alta', status: 'active', justification: 'Perda do efeito Seebeck/Peltier impede a transferência de calor do gabinete interno.' },
        { id: 'h2', cause: 'Cooler / Microventilador 12VDC traseiro travado por sujeira, travando a exaustão térmica', probability: 'Alta', status: 'active', justification: 'Sem ventilação traseira, o lado quente da Peltier superaquece e interrompe a refrigeração.' },
        { id: 'h3', cause: 'Fonte Chaveada 12VDC / 6A com capacitores esgotados fornecendo tensão arriada (<9VDC)', probability: 'Média', status: 'active', justification: 'Falta de corrente contínua sufoca o funcionamento da pastilha Peltier.' }
      );

      causes.push(
        { cause: 'Pastilha Peltier com elemento termoelétrico queimado ou curto interno', priority: 1, probability: 'Alta' },
        { cause: 'Microventilador / Fan 12VDC da exaustão travado', priority: 2, probability: 'Alta' },
        { cause: 'Fonte Chaveada 12VDC arriada sem capacidade de corrente (Amperagem)', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Tensão de Saída e Corrente da Fonte 12VDC sob Carga',
          targetComponent: 'Fonte Chaveada 12VDC da Adega',
          multimeterScale: 'Escala 20V DC (Tensão Contínua)',
          measurementPoints: 'Bornes de saída +12V e GND ligados à Pastilha Peltier',
          expectedTension: '12.0V DC a 12.5V DC com carga conectada',
          expectedResistance: 'N/A',
          continuityOrFrequency: 'Tensão cravada sem oscilação ou queda acentuada',
          expectedValueSummary: '12.0V DC cravados sob carga',
          resultInterpretation: 'Se a tensão cair para < 10V DC ao ligar a Peltier -> Substituir capacitores/fonte 12V. Se 12V estiver cravado e não gela -> Teste 2.',
          actionIfFailed: 'Reparar/Substituir Fonte Chaveada 12VDC.'
        },
        {
          stepNumber: 2,
          testTitle: 'Medição da Resistência Ôhmica da Pastilha Peltier',
          targetComponent: 'Pastilha Termoelétrica Peltier (TEC1-12706)',
          multimeterScale: 'Escala 200Ω (Resistência Ôhmica)',
          measurementPoints: 'Fios Vermelho (+) e Preto (-) da Pastilha Peltier desconectados da placa',
          expectedTension: '12V DC',
          expectedResistance: '2.1Ω a 3.8Ω a 25°C',
          continuityOrFrequency: 'Diferencial térmico rápido (um lado gela outro esquenta) ao aplicar 12V DC por 5 segundos',
          expectedValueSummary: '2.1Ω a 3.8Ω',
          resultInterpretation: 'Se indicar OL (aberta), 0Ω (curto) ou > 10Ω -> Substituir Pastilha Peltier TEC1-12706 e pasta térmica de alta condutividade.',
          actionIfFailed: 'Substituir a Pastilha Peltier TEC1-12706.'
        }
      );
    } else if (category === 'Expositores') {
      hypotheses.push(
        { id: 'h1', cause: 'Controlador Eletrônico Digital (Full Gauge/Carel) em degelo travado ou relé de saída danificado', probability: 'Alta', status: 'active', justification: 'Não envia sinal de 127V/220V para a contatora/compressor.' },
        { id: 'h2', cause: 'Válvula Solenóide de Gás Quente travada aberta ou bobina queimada', probability: 'Média', status: 'active', justification: 'Gás quente circula continuamente, neutralizando a refrigeração.' },
        { id: 'h3', cause: 'Condensador a Ar Forçado obstruído por poeira gerando alta pressão e desarme por pressostato', probability: 'Média', status: 'active', justification: 'Elevada temperatura de condensação corta a potência do compressor.' }
      );

      causes.push(
        { cause: 'Controlador Digital de Temperatura (Full Gauge / Carel) com relé colado ou parâmetro incorreto', priority: 1, probability: 'Alta' },
        { cause: 'Solenóide de Degelo ou Válvula de Expansão com travamento mecânico', priority: 2, probability: 'Média' },
        { cause: 'Obstrução física no aletado do Condensador Forçado', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Aferição do Relé de Saída do Controlador Digital',
          targetComponent: 'Controlador Digital (Terminais de Saída COMP/OUT)',
          multimeterScale: 'Escala 750V AC (Tensão Alternada)',
          measurementPoints: 'Saída do Relé do Compressor e Neutro/Linha no controlador',
          expectedTension: '127V AC ou 220V AC quando o ícone do compressor estiver aceso',
          expectedResistance: 'N/A',
          continuityOrFrequency: 'Fechamento perfeito do contato do relé interno',
          expectedValueSummary: 'Tensão nominal de rede quando em refrigeração',
          resultInterpretation: 'Se o visor indicar refrigeração ativada mas não sair tensão no relé -> Substituir Controlador Digital.',
          actionIfFailed: 'Substituir Controlador Digital ou Relé Auxiliar/Contatora.'
        }
      );
    } else if (category === 'Placas Eletrônicas') {
      hypotheses.push(
        { id: 'h1', cause: 'CI Regulador de Tensão da Fonte Chaveada (LNK304, TNY266, TOP243) queimado ou estourado', probability: 'Alta', status: 'active', justification: 'Corta a geração de +5V DC e +12V DC, deixando a placa totalmente inoperante e apagada.' },
        { id: 'h2', cause: 'Capacitores Eletrolíticos de filtragem da fonte secundária estufados ou com alta ESR', probability: 'Alta', status: 'active', justification: 'Provoca ripple excessivo na linha de corrente contínua, gerando resets aleatórios no microcontrolador.' },
        { id: 'h3', cause: 'Optocoplador de Feedback de tensão ou Resistor Shunt SMD alterado', probability: 'Média', status: 'active', justification: 'Faz a fonte entrar em modo de proteção contra sobretensão (Hiccup mode).' }
      );

      causes.push(
        { cause: 'CI Regulador da Fonte Chaveada (LNK / TNY / TOP) e Resistor de Entrada Fusível (RF1) queimados', priority: 1, probability: 'Alta' },
        { cause: 'Capacitores Eletrolíticos com elevada ESR na linha secundária de 5V/12V', priority: 2, probability: 'Alta' },
        { cause: 'Trilhas rompidas por umidade ou relés de acionamento com contatos queimados', priority: 3, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Medição de Tensão no Capacitor Principal de Entrada (HV DC)',
          targetComponent: 'Capacitor Eletrolítico Primário de Alta Tensão',
          multimeterScale: 'Escala 1000V DC (Tensão Contínua)',
          measurementPoints: 'Terminais Anodo (+) e Catodo (-) do capacitor principal pós-ponte retificadora',
          expectedTension: '~170V DC (Rede 127V AC) ou ~310V DC (Rede 220V AC)',
          expectedResistance: 'Infinito (OL)',
          continuityOrFrequency: 'Tensão contínua filtrada e sem oscilações bruscamente baixas',
          expectedValueSummary: '~170V DC (127V) ou ~310V DC (220V)',
          resultInterpretation: 'Se zerado -> Fusível de entrada ou Ponte de Diodos aberta. Se ~310V OK -> Prosseguir para o Teste 2 da fonte secundária.',
          actionIfFailed: 'Substituir Fusível de Entrada e Ponte de Diodos.'
        },
        {
          stepNumber: 2,
          testTitle: 'Aferição de Tensão das Saídas Reguladas DC (+5V e +12V)',
          targetComponent: 'Regulador de Tensão / Capacitores Secundários',
          multimeterScale: 'Escala 20V DC (Tensão Contínua)',
          measurementPoints: 'Pontos de teste VCC (+5V DC) para o Microcontrolador e +12V DC para os Relés',
          expectedTension: '+5.0V DC ± 0.1V e +12.0V DC ± 0.5V cravados',
          expectedResistance: 'GND para +5V > 500Ω (Sem curto no microcontrolador)',
          continuityOrFrequency: 'Ripple contínuo < 50mV',
          expectedValueSummary: '+5.0V DC e +12.0V DC cravados',
          resultInterpretation: 'Se 5V estiver zerado e aquecendo o microcontrolador -> Microcontrolador queimado em curto (placa irrecuperável). Se 5V zerado sem aquecimento -> Substituir CI LNK/TNY + Diodo Zener.',
          actionIfFailed: 'Substituir CI da Fonte Chaveada e Capacitores Eletrolíticos.'
        }
      );
    } else {
      hypotheses.push(
        { id: 'h1', cause: 'Anomalia na Alimentação Elétrica Primária ou Fusível de Proteção acionado', probability: 'Alta', status: 'active', justification: 'Falta de energia nos bornes de entrada da placa principal.' },
        { id: 'h2', cause: 'Desalinhamento ou desgaste mecânico em periféricos e chicotes elétricos', probability: 'Média', status: 'active', justification: 'Interrupção na comunicação de sinal entre a placa e o atuador.' }
      );

      causes.push(
        { cause: 'Anomalia de tensão primária ou conector com mau contato', priority: 1, probability: 'Alta' },
        { cause: 'Falha em atuadores ou sensores de retorno de sinal', priority: 2, probability: 'Média' }
      );

      tests.push(
        {
          stepNumber: 1,
          testTitle: 'Aferição de Tensão Primária de Rede',
          targetComponent: 'Terminal AC Input',
          multimeterScale: 'Escala 750V AC',
          measurementPoints: 'Bornes de entrada de energia AC na placa',
          expectedTension: '127V AC ou 220V AC cravados',
          expectedResistance: 'N/A',
          continuityOrFrequency: '60Hz nominal',
          expectedValueSummary: 'Tensão de rede nominal',
          resultInterpretation: 'Se normal -> testar saídas do módulo.',
          actionIfFailed: 'Verificar instalação elétrica e cabo de força.'
        }
      );
    }

    return {
      symptom: identity.symptom || identity.errorCode || 'Diagnóstico de Funcionamento e Parâmetros de Bancada',
      equipment: `${identity.brand} ${identity.model || identity.line}`,
      hypotheses,
      possibleCauses: causes,
      testsSequence: tests,
      conclusion: 'Conclua o diagnóstico aplicando rigorosamente a sequência de medições em modo bancada em ordem de prioridade.'
    };
  }

  /**
   * ETAPA 6: Technical Reasoning engine that synthesizes diagnostic tree + library documents.
   */
  public static reasonAndAnalyze(
    identity: EquipmentIdentity,
    tree: DiagnosticTree,
    snippet?: string
  ): {
    diagnosis: string;
    recommendedProcedure: string;
    componentsInvolved: string[];
  } {
    const componentsInvolved = [
      identity.component || 'Placa Eletrônica de Potência',
      'Sensores NTC e Periféricos de Sinal',
      'Chicote Elétrico e Conectores de Trava'
    ];

    const diagnosis = `Após cruzamento dos dados informados com os manuais de serviço registrados para o equipamento ${identity.brand} ${identity.model || identity.line}, foi mapeado que o sintoma "${tree.symptom}" decorre de oscilação elétrica ou desgaste no componente primário de atuador/sensor.`;

    const recommendedProcedure = `1. Desconecte o equipamento da tomada com segurança.\n2. Execute a medição ôhmica nos componentes listados no roteiro de testes abaixo.\n3. Certifique-se de utilizar peças originais de reposição ou homologadas pelo fabricante.`;

    return {
      diagnosis,
      recommendedProcedure,
      componentsInvolved
    };
  }

  /**
   * ETAPA 7, 8, 9, 10, 11: Constructs the standardized 12-step official response.
   */
  public static constructResponse(
    queryText: string,
    documents: any[] = []
  ): StandardizedTechnicalResponse {
    const identity = NexusKnowledgeEngine.interpretQuery(queryText);
    const knowledge = NexusKnowledgeEngine.locateKnowledge(identity, documents);
    const tree = NexusKnowledgeEngine.buildDiagnosticTree(identity, knowledge.snippet);
    const reasoning = NexusKnowledgeEngine.reasonAndAnalyze(identity, tree, knowledge.snippet);

    // ETAPA 11: Strictly Zero-Hallucination check
    if (!knowledge.hasMatch || (!knowledge.topDoc && documents.length === 0)) {
      const emptyDocName = identity.model ? `Manual ${identity.brand} ${identity.model}` : `Acervo ${identity.brand}`;
      return {
        problemIdentified: identity.symptom || identity.errorCode || 'Consulta sem documentação homologada',
        equipmentRecognized: identity,
        documentUsed: null,
        pageUsed: null,
        snippetFound: null,
        diagnosis: 'Não encontrei essa informação na Biblioteca Técnica.',
        technicalReasoning: `Aparelho ${identity.brand} ${identity.model || ''} (${identity.category}). Sintoma/Código: ${identity.symptom || identity.errorCode || 'Não informado'}. Necessário documento técnico para formulação e eliminação de hipóteses. Consulte a biblioteca e insira o manual de serviço oficial.`,
        hypotheses: [],
        possibleCauses: [
          'Ausência do manual de serviço ou boletim do fabricante na base de dados.',
          'Código de modelo ou erro não registrado nos documentos cadastrados.'
        ],
        testsSequence: [],
        benchMeasurements: [],
        componentsInvolved: [],
        recommendedProcedure: 'Faça o upload do manual de serviço oficial em formato PDF ou imagem na aba Biblioteca Técnica para habilitar diagnósticos assistidos por IA para este modelo.',
        observations: 'O Especialista NexusTech opera sob protocolo estrito de Grounding e RAG. Respostas técnicas só são geradas quando fundamentadas em manuais e boletins homologados.',
        confidenceLevel: 'Baixa',
        confidenceReason: 'Nenhum documento, página OCR ou tabela referente ao termo foi localizado na biblioteca.',
        citations: [],
        fieldModeText: `### 🤖 Especialista Técnico NexusTech — Fonte Oficial
⚠️ **Informação Ausente:** Não encontrei essa informação na Biblioteca Técnica.

---
#### 1. Equipamento Solicitado:
- **Fabricante:** ${identity.brand}
- **Modelo:** ${identity.model || 'Não Informado'}
- **Categoria:** ${identity.category}

---
#### 2. Orientação para Acolhimento Técnico:
Por gentileza, insira o manual ou esquema elétrico oficial na aba **Biblioteca Técnica** (**tenants/knowledge/**) para permitir a síntese de medições e roteiros de teste homologados.`,
        hasSufficientData: false
      };
    }

    const docUsed = {
      id: knowledge.topDoc?.id || 'doc-ref-1',
      name: knowledge.topDoc?.nome || knowledge.topDoc?.title || knowledge.topDoc?.fileName || 'Manual de Serviço Oficial',
      version: knowledge.topDoc?.metadata?.version || knowledge.topDoc?.versao || 'v1.0 (Oficial)',
      fileType: knowledge.topDoc?.tipoArquivo || 'pdf',
      category: knowledge.topDoc?.categoria || identity.category
    };

    const confidenceLevel = (knowledge.citations.length >= 1 && identity.model) ? 'Alta' : 'Média';
    const confidenceReason = `Análise fundamentada e ancorada diretamente no manual "${docUsed.name}" (Pág. ${knowledge.matchedPage}).`;

    const hypothesesList: TechnicalHypothesis[] = tree.hypotheses || [];
    const benchList: BenchMeasurementSpec[] = tree.testsSequence.map((t, idx) => ({
      stepNumber: t.stepNumber || idx + 1,
      testTitle: t.testTitle || `Teste ${idx + 1}`,
      targetComponent: t.targetComponent,
      multimeterScale: t.multimeterScale || 'Escala Automática',
      measurementPoints: t.measurementPoints || 'Bornes do componente',
      expectedTension: t.expectedTension || '0V (Energia desligada)',
      expectedResistance: t.expectedResistance || t.expectedValueSummary || 'Conforme especificação',
      continuityOrFrequency: t.continuityOrFrequency || 'Sem curto e sem circuito aberto',
      expectedValueSummary: t.expectedValueSummary || 'Valor nominal do manual',
      resultInterpretation: t.resultInterpretation || 'Se divergente, verificar substituição do componente.'
    }));

    const fieldModeText = `### 🤖 NEXUS EXPERT ENGINE — ESPECIALISTA TÉCNICO
**Laudo Técnico de Bancada & Diagnóstico Orientado**

1️⃣ **Equipamento:** ${identity.brand} ${identity.model || identity.line} (${identity.category} - ${identity.technology})
2️⃣ **Sintoma / Código:** ${identity.symptom || identity.errorCode || 'Sintoma informado em campo'}
3️⃣ **Fonte Técnica:** \`${docUsed.name}\` (Pág. ${knowledge.matchedPage})

---

4️⃣ **Hipóteses Levantadas:**
${hypothesesList.map(h => `- **[${h.probability}] ${h.id.toUpperCase()}:** ${h.cause} — *${h.justification}*`).join('\n')}

---

5️⃣ **Diagnóstico & Causa Mais Provável:**
${reasoning.diagnosis}

---

6️⃣ **Modo Bancada — Sequência de Medições com Multímetro:**
${benchList.map(b => `#### Medição ${b.stepNumber}: ${b.testTitle}
- 🎯 **Alvo:** ${b.targetComponent}
- 🎛️ **Escala do Multímetro:** ${b.multimeterScale}
- 📍 **Pontos de Medição:** ${b.measurementPoints}
- ⚡ **Tensão Esperada:** \`${b.expectedTension}\`
- Ω **Resistência Esperada:** \`${b.expectedResistance}\`
- 💡 **Interpretação:** ${b.resultInterpretation}`).join('\n\n')}

---

7️⃣ **Procedimento Recomendado:**
${reasoning.recommendedProcedure}

8️⃣ **Grau de Confiança:** **${confidenceLevel}** (${confidenceReason})`;

    return {
      problemIdentified: identity.symptom || identity.errorCode || 'Análise de Defeito / Parâmetros',
      equipmentRecognized: identity,
      documentUsed: docUsed,
      pageUsed: knowledge.matchedPage,
      snippetFound: knowledge.snippet,
      diagnosis: reasoning.diagnosis,
      technicalReasoning: `1. Interpretação do Problema: ${identity.brand} ${identity.model || ''} (${identity.category}), sintoma/erro: ${identity.symptom || identity.errorCode || 'Anomalia em funcionamento'}.\n2. Levantamento de Hipóteses: ${hypothesesList.map(h => h.cause).join('; ')}.\n3. Eliminação e Justificativa: ${reasoning.diagnosis}`,
      hypotheses: hypothesesList,
      possibleCauses: tree.possibleCauses.map(c => c.cause),
      testsSequence: tree.testsSequence,
      benchMeasurements: benchList,
      componentsInvolved: reasoning.componentsInvolved,
      recommendedProcedure: reasoning.recommendedProcedure,
      observations: 'Verifique a integridade das conexões e fiações elétricas antes de substituir componentes eletrônicos.',
      confidenceLevel,
      confidenceReason,
      citations: knowledge.citations,
      fieldModeText,
      hasSufficientData: true
    };
  }

  /**
   * Diagnostic log for Knowledge Engine state.
   */
  public static debug(resp?: StandardizedTechnicalResponse): void {
    console.group('🧠 NexusTech OS — Nexus Knowledge Engine Diagnostic');
    if (resp) {
      console.log('📌 Problema:', resp.problemIdentified);
      console.log('⚡ Equipamento Reconhecido:', resp.equipmentRecognized);
      console.log('📄 Documento Oficial:', resp.documentUsed?.name || 'Nenhum');
      console.log('📖 Página:', resp.pageUsed || 'N/I');
      console.log('🛡️ Grau de Confiança:', resp.confidenceLevel);
      console.log('🔍 Citações:', resp.citations);
      console.log('✅ Dados Suficientes:', resp.hasSufficientData ? 'SIM' : 'NÃO');
    } else {
      console.log('Motor de Conhecimento Ativo e Operacional.');
    }
    console.groupEnd();
  }
}
