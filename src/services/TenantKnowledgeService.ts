import { KnowledgeDocument, KnowledgeCategory, KnowledgeQueryFilter, NexusTechAiQueryResult } from '../types/knowledge';

const STORAGE_KEY_PREFIX = 'nexustech_knowledge_v1_tenant_';

export function getTenantStorageKey(tenantId: string): string {
  const cleanId = tenantId || 'default_tenant';
  return `${STORAGE_KEY_PREFIX}${cleanId}`;
}

export function getTenantKnowledgePath(tenantId: string, category: string = ''): string {
  const cleanId = tenantId || 'default_tenant';
  const catPath = category ? `${category}/` : '';
  return `tenants/${cleanId}/knowledge/${catPath}`;
}

// Tokenize text for inverted index searching
export function generateSearchTokens(text: string, title: string, manufacturer: string, model: string, tags: string[]): string[] {
  const combined = `${title} ${manufacturer} ${model} ${tags.join(' ')} ${text}`.toLowerCase();
  // Normalize accents
  const normalized = combined.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tokens = normalized
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2);
  
  return Array.from(new Set(tokens));
}

// Seed realistic initial documents for a given tenant if empty
export function seedDefaultTenantKnowledge(tenantId: string, companyName: string = 'Empresa'): KnowledgeDocument[] {
  const defaultDocs: Omit<KnowledgeDocument, 'id' | 'tenantId' | 'uploadedAt'>[] = [
    {
      title: 'Manual de Serviço Brastemp BWK12 - Tabela de Sensores e Códigos de Erro',
      category: 'manuals',
      subfolder: getTenantKnowledgePath(tenantId, 'manuals'),
      fileType: 'pdf',
      fileName: 'manual_servico_brastemp_bwk12_f11.pdf',
      fileSizeMb: 3.4,
      extractedText: `MANUAL DE SERVIÇO OFICIAL BRASTEMP BWK12 (12KG)
Fabricante: Brastemp | Modelo: BWK12A / BWK12B | Categoria: Lavadoras Eletrônicas

1. ESQUEMA DE PINAGEM DA PLACA DE POTÊNCIA:
- Pino AC1 / AC2: Entrada de Tensão 127V / 220V.
- Pino 1 (Fio Vermelho): Enrolamento de Agitação do Motor (Resistência nominal: 22Ω ± 3Ω).
- Pino 2 (Fio Amarelo): Enrolamento de Centrifugação do Motor (Resistência nominal: 22Ω ± 3Ω).
- Pino 3 (Fio Roxo): Saída para Eletrobomba de Drenagem e Atuador de Freio.
- Pino 4 (Fio Cinza): Microchave Trava da Tampa.

2. CÓDIGOS DE ERRO E AUTODIAGNÓSTICO:
- Erro E1: Falha no tempo de enchimento de água (Timeout de Enchimento). Testar Válvula de Entrada de Água (3.8kΩ) e Pressostato Linear (frequência 24kHz sem água).
- Erro E2: Transbordamento detetado. Eletrobomba acionada continuamente por segurança.
- Erro E3: Trava da tampa aberta durante centrifugação. Medir microchave e bobina da trava (2.1kΩ).

3. ROTEIRO DE TESTE NO MULTÍMETRO:
- Sensor de Pressão (Pressostato): Medir frequência em Hz entre os pinos 1 e 3 do conector CN2.
- Capacitor de Partida: Medir capacitância (127V: 45µF / 220V: 15µF).`,
      searchTokens: [],
      metadata: {
        manufacturer: 'Brastemp',
        model: 'BWK12',
        tags: ['placa', 'sensor', 'erro e1', 'pressostato', 'autoteste', 'trava'],
        uploadedBy: 'Engenharia de Campo',
        description: 'Manual oficial de serviço com esquema elétrico, tabela de valores ôhmicos e autoteste.',
        pageCount: 38,
        version: 'v2.4'
      }
    },
    {
      title: 'Boletim Técnico Electrolux LFE11 / LEF11 - Diagnóstico de Erro LE & Sensor Hall',
      category: 'bulletins',
      subfolder: getTenantKnowledgePath(tenantId, 'bulletins'),
      fileType: 'docx',
      fileName: 'boletim_tecnico_electrolux_lfe11_erro_le.docx',
      fileSizeMb: 1.8,
      extractedText: `INFORMATIVO TÉCNICO ELECTROLUX - BOLETIM DE CAMPO REF-2026-08
Fabricante: Electrolux | Modelo: LFE11 / LEF11 | Categoria: Lava e Seca Front Load Inverter

SINTOMA:
O tambor tenta iniciar a rotação, dá um pequeno solavanco de 1 segundo e para imediatamente, exibindo a mensagem "LE" ou "LE1" no painel digital.

CAUSA RAIZ:
Defeito de pulso no Sensor Hall do Motor Direct Drive ou conector oxidado no chicote inferior.

PROCEDIMENTO DE REPARO E TESTE DE BANCADA:
1. Desconecte o plugue de 4 vias do Sensor Hall localizado na carcaça do estator do motor.
2. Com o multímetro na escala de Voltagem Contínua (VDC), ligue a lava e seca e meça a alimentação VCC entre os pinos 1 (VCC) e 4 (GND). Deve registrar 5.0V DC cravados.
3. Alterne para a escala de resistência ôhmica (20kΩ) e meça os sensores Hall A e Hall B em relação ao pino de terra (GND):
   - Leitura Esperada: 10kΩ ± 0.5kΩ em cada pino.
   - Se registrar 0Ω (curto-circuito) ou circuito aberto (1 / OL), o sensor Hall deve ser substituído por peça original código A02158801.`,
      searchTokens: [],
      metadata: {
        manufacturer: 'Electrolux',
        model: 'LFE11',
        tags: ['inverter', 'motor', 'sensor hall', 'erro le', 'lava e seca', 'direct drive'],
        uploadedBy: 'Suporte Fabril Electrolux',
        description: 'Instruções para reparo rápido de falha no sensor hall e acionamento do motor inverter.',
        pageCount: 4,
        version: 'v1.1'
      }
    },
    {
      title: 'POP-042: Procedimento de Teste de Degelo e Resistência Refr. Consul CRM54 / CRM56',
      category: 'procedures',
      subfolder: getTenantKnowledgePath(tenantId, 'procedures'),
      fileType: 'pdf',
      fileName: 'pop_042_degelo_consul_crm54_crm56.pdf',
      fileSizeMb: 2.1,
      extractedText: `PROCEDIMENTO OPERACIONAL PADRÃO DE MANUTENÇÃO (POP-REF-042)
Empresa: Base Técnica do Tenant | Aplicação: Refrigeração Doméstica Consul Frost Free CRM54B / CRM56B

OBJETIVO:
Diagnosticar bloqueio total de gelo no evaporador e falta de refrigeração no compartimento inferior.

PASSOS DIAGNÓSTICOS OBRIGATÓRIOS:
1. TESTE DA RESISTÊNCIA DE DEGELO:
   - Desconectar chicote de alimentação no painel traseiro.
   - Medir resistência ôhmica nos fios pretos da resistência.
   - Tensão 127V: Valor nominal de 80Ω a 120Ω.
   - Tensão 220V: Valor nominal de 220Ω a 280Ω.
   - Se a leitura indicar circuito aberto (OL), a resistência tubular de alumínio está queimada.

2. TESTE DO FUSÍVEL TÉRMICO DE SEGURANÇA:
   - Meça continuidade no fusível térmico (fios amarelos).
   - Deve registrar menos de 0.5Ω. Se estiver aberto, substituir o conjunto (Atua a 72°C).

3. TESTE DO SENSOR DE TEMPERATURA E DEGELO (NTC 10kΩ):
   - A 25°C ambiente: 10.0kΩ.
   - A 0°C (em banho de gelo): 27.5kΩ.
   - A -15°C (congelado): 32.8kΩ.`,
      searchTokens: [],
      metadata: {
        manufacturer: 'Consul',
        model: 'CRM54B',
        tags: ['degelo', 'resistência', 'fusível térmico', 'sensor ntc', 'bloqueio de gelo'],
        uploadedBy: 'Gerente Técnico',
        description: 'Passo a passo padronizado com tabela de resistência e teste de bimetal/NTC.',
        pageCount: 6,
        version: 'v3.0'
      }
    },
    {
      title: 'Diagrama Elétrico e Pinagem de Conectores Samsung WD10M44530S Lava e Seca',
      category: 'images',
      subfolder: getTenantKnowledgePath(tenantId, 'images'),
      fileType: 'png',
      fileName: 'esquema_eletrico_samsung_wd10m.png',
      fileSizeMb: 1.2,
      extractedText: `DIAGRAMA TÉCNICO E MAPA DE PINOS DA MAINBOARD SAMSUNG WD10M44530S
Fabricante: Samsung | Modelo: WD10M44530S / WD11M44530S | Categoria: Placa Eletrônica Inverter

MAPA DE CONECTORES DA PLACA PRINCIPAL:
- CN8 (Saída IPM para o Motor Inverter DD): Pinos U, V, W.
  * Medir resistência trifásica: U-V = 8.5Ω | V-W = 8.5Ω | U-W = 8.5Ω. Equilíbrio absoluto exigido.
- CN3 (Trava Eletrônica da Porta PTC): Pinos 1, 2, 3.
  * Tensão de acionamento: 127V / 220V pulse.
- CN9 (Sensores de Temperatura NTC Secagem & Lavagem):
  * NTC Lavagem: 50kΩ a 25°C.
  * NTC Duto de Secagem: 50kΩ a 25°C.

CÓDIGOS DE FALHA RELACIONADOS DA SAMSUNG:
- Erro 3E / 3E1: Defeito de rotação do motor / Falha no IPM.
- Erro 4E: Tempo limite de entrada de água excedido.
- Erro 18E: Falha no sensor de secagem NTC.`,
      searchTokens: [],
      metadata: {
        manufacturer: 'Samsung',
        model: 'WD10M44530S',
        tags: ['diagrama', 'pinagem', 'placa', 'inverter', '3e', 'lava e seca', 'samsung'],
        uploadedBy: 'Engenharia de Suporte',
        description: 'Esquema elétrico de conectores da placa de potência Samsung WD10M com mapa de tensão.',
        pageCount: 1,
        version: 'v1.0'
      }
    },
    {
      title: 'Treinamento Interno: Diagnóstico Avançado de Compressores Inverter VCC (LG & Embraco)',
      category: 'training',
      subfolder: getTenantKnowledgePath(tenantId, 'training'),
      fileType: 'pdf',
      fileName: 'treinamento_compressores_inverter_vcc.pdf',
      fileSizeMb: 4.5,
      extractedText: `CURSO DE CAPACITAÇÃO TÉCNICA INTERNA NEXUSTECH
Módulo: Compressores Inverter VCC de Frequência Variável (Embraco VCC / LG Smart Inverter)

DIFERENÇA ENTRE COMPRESSOR CONVENCIONAL E INVERTER:
Compressores Inverter operam com corrente alternada trifásica simulada via modulação de largura de pulso (PWM) gerada pela placa conversora de frequência (IPM).

ROTEIRO DE TESTE COM MULTÍMETRO E FREQUENCÍMETRO:
1. TESTE DE ENROLAMENTO TRIFÁSICO DO COMPRESSOR:
   - Retire o chicote da placa e meça a resistência ôhmica entre os três pinos do compressor (U, V, W).
   - As 3 medições DEVEM ter o mesmo valor exato (Ex: 12.4Ω entre U-V, 12.4Ω entre V-W, 12.4Ω entre U-W).
   - Desvio máximo tolerado: 0.3Ω.

2. TESTE DE FULGA / ISOLAMENTO PARA A CARCAÇA:
   - Com o multímetro em 200MΩ ou Megômetro, meça cada pino contra a tubulação de cobre limpa.
   - Leitura exigida: Infinito (Sem qualquer fuga para massa).

3. SINAL DE FREQUÊNCIA DA PLACA PRINCIPAL PARA A PLACA INVERTER:
   - Pinos de sinal VCC: Frequência variável de 53Hz (rotação mínima) a 150Hz (super-frio).`,
      searchTokens: [],
      metadata: {
        manufacturer: 'LG / Embraco',
        model: 'Inverter VCC',
        tags: ['treinamento', 'compressor', 'inverter', 'vcc', 'embraco', 'frequência'],
        uploadedBy: 'Instrutor Técnico',
        description: 'Apostila completa de treinamento para bancada sobre diagnóstico de sistemas Inverter VCC.',
        pageCount: 12,
        version: 'v2.0'
      }
    },
    {
      title: 'Tabela Prática de Pressão de Trabalho e Carga de Gás Refrigerante (R600a & R134a)',
      category: 'documents',
      subfolder: getTenantKnowledgePath(tenantId, 'documents'),
      fileType: 'xlsx',
      fileName: 'tabela_pressao_carga_gas_r600a_r134a.xlsx',
      fileSizeMb: 0.9,
      extractedText: `TABELA TÉCNICA DE CARGA DE GÁS E PRESSÕES DE SUCÇÃO
Empresa: Base de Dados do Tenant | Fluidos: R600a (Isobutano) e R134a

FLUIDO R600a (ISOBUTANO):
- Pressão de Sucção em Funcionamento Estabilizado: -2 psi a -4 psi (Pressão negativa / vácuo leve).
- Pressão de Raciocínio Estático (Desligado): ~20 a 30 psi dependendo da temperatura ambiente.
- REGRAS CRÍTICAS DE SEGURANÇA:
  1. Carga obrigatoriamente efetuada com Balança Digital em Gramas (Geralmente entre 35g e 65g conforme etiqueta do gabinete).
  2. NUNCA carregar R600a observando apenas a pressão do manômetro manifold.
  3. Fluido inflamável: Exige solda Frio (Lokring) ou recolhimento adequado com exaustão.

FLUIDO R134a:
- Pressão de Sucção em Funcionamento Estabilizado: 0 psi a 3 psi (Evaporação a -23.3°C).
- Pressão Estática Desligado: ~35 a 50 psi.
- Carga de Gás: Recomendado utilizar balança em gramas ou ajustar lentamente até o tubo de retorno suar na entrada do compressor sem congelar.`,
      searchTokens: [],
      metadata: {
        manufacturer: 'Multimarcas',
        model: 'R600a / R134a',
        tags: ['gás', 'r600a', 'r134a', 'pressão', 'manômetro', 'vácuo', 'balança', 'carga de gás'],
        uploadedBy: 'Engenheiro de Processos',
        description: 'Planilha de referência técnica para carga de fluido refrigerante por balança e pressão de manifold.',
        pageCount: 2,
        version: 'v1.5'
      }
    }
  ];

  const fullDocs: KnowledgeDocument[] = defaultDocs.map((doc, idx) => {
    const docId = `doc_${tenantId}_demo_${idx + 1}`;
    const dateStr = new Date(Date.now() - (idx * 86400000 * 3)).toISOString();
    const tokens = generateSearchTokens(
      doc.extractedText,
      doc.title,
      doc.metadata.manufacturer,
      doc.metadata.model,
      doc.metadata.tags
    );

    return {
      ...doc,
      id: docId,
      tenantId: tenantId,
      uploadedAt: dateStr,
      searchTokens: tokens,
      metadata: {
        ...doc.metadata,
        uploadedAt: dateStr
      },
      structuredContent: {
        sections: [
          {
            title: "Visão Geral e Especificações de Fábrica",
            level: 1,
            pageNumber: 1,
            content: doc.extractedText.slice(0, 400),
            type: "text"
          },
          {
            title: "Procedimentos de Medição e Testes com Multímetro",
            level: 2,
            pageNumber: 2,
            content: doc.extractedText.slice(400, 900) || "Testes elétricos recomendados.",
            type: "procedure"
          }
        ],
        errorCodes: [
          {
            code: doc.title.toLowerCase().includes('bwk12') ? 'E1' : doc.title.toLowerCase().includes('lfe11') ? 'LE' : 'E01',
            symptom: doc.title.toLowerCase().includes('bwk12') ? 'Timeout de Enchimento de Água' : doc.title.toLowerCase().includes('lfe11') ? 'Falha no Sensor Hall / Pulso do Motor' : 'Falha Geral de Operação',
            cause: doc.title.toLowerCase().includes('bwk12') ? 'Válvula com bobina aberta ou pressostato descalibrado' : 'Sensor Hall com pulso ausente ou conector oxidado',
            procedure: 'Medir resistência da bobina e frequência em Hz com multímetro digital',
            pageNumber: 2
          }
        ],
        partsList: [
          {
            partNumber: `PECA-${doc.metadata.model.replace(/[^a-zA-Z0-9]/g, '')}-01`,
            partName: `Conjunto Principal / Placa Eletrônica ${doc.metadata.model}`,
            model: doc.metadata.model,
            pageNumber: 3
          }
        ],
        tables: [
          {
            title: "Tabela de Tensão e Resistência Ôhmica Nominal",
            headers: ["Pontos de Medição", "Grandeza Elétrica", "Valor Nominal Esperado", "Pág."],
            rows: [
              ["Alimentação Principal", "Tensão Alternada", "127V / 220V AC", "1"],
              ["Enrolamento do Motor / Estator", "Resistência (Ω)", "22Ω ou 10kΩ Hall", "2"],
              ["Sensores NTC / Pressostato", "Frequência / KΩ", "24kHz / 10kΩ a 25°C", "3"]
            ],
            pageNumber: 2
          }
        ],
        imagesAndDiagrams: [
          {
            id: `diag_${idx + 1}_1`,
            type: doc.category === 'images' ? 'electrical_diagram' : 'technical_schematic',
            title: `Diagrama de Pinagem e Conectores ${doc.metadata.model}`,
            description: `Esquema técnico de fiação e mapa de conectores do modelo ${doc.metadata.model}`,
            pageNumber: doc.category === 'images' ? 1 : 3,
            associatedTextSnippet: doc.extractedText.slice(0, 250)
          }
        ],
        indexKeywords: [
          { term: doc.metadata.manufacturer, category: 'manufacturer', occurrences: 12, pages: [1, 2] },
          { term: doc.metadata.model, category: 'model', occurrences: 15, pages: [1, 2, 3] },
          ...doc.metadata.tags.map(t => ({ term: t, category: 'symptom' as const, occurrences: 4, pages: [2] }))
        ],
        ocrApplied: true,
        processedAt: dateStr
      }
    };
  });

  saveTenantDocumentsList(tenantId, fullDocs);
  return fullDocs;
}

// Get all documents for a tenant strictly isolated
export function getTenantDocuments(tenantId: string): KnowledgeDocument[] {
  if (!tenantId) return [];
  const storageKey = getTenantStorageKey(tenantId);
  const raw = localStorage.getItem(storageKey);

  if (!raw) {
    // Seed default tenant knowledge if first time accessing this tenant's library
    return seedDefaultTenantKnowledge(tenantId);
  }

  try {
    const docs: KnowledgeDocument[] = JSON.parse(raw);
    // Strict isolation guard: double check that all documents belong to this tenantId
    return docs.filter(d => d.tenantId === tenantId);
  } catch (err) {
    console.error('Error parsing tenant knowledge documents:', err);
    return seedDefaultTenantKnowledge(tenantId);
  }
}

// Save document array for a tenant
export function saveTenantDocumentsList(tenantId: string, docs: KnowledgeDocument[]): void {
  if (!tenantId) return;
  const storageKey = getTenantStorageKey(tenantId);
  // Guarantee tenantId on all documents before persisting
  const isolatedDocs = docs.map(d => ({ ...d, tenantId }));
  localStorage.setItem(storageKey, JSON.stringify(isolatedDocs));
}

// Add a single document to a tenant with optional AI processing
export function addTenantKnowledgeDocument(
  tenantId: string,
  docData: Omit<KnowledgeDocument, 'id' | 'tenantId' | 'uploadedAt' | 'searchTokens' | 'subfolder'>
): KnowledgeDocument {
  const currentDocs = getTenantDocuments(tenantId);
  const newId = `doc_${tenantId}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  
  const tokens = generateSearchTokens(
    docData.extractedText || '',
    docData.title,
    docData.metadata?.manufacturer || '',
    docData.metadata?.model || '',
    docData.metadata?.tags || []
  );

  const newDoc: KnowledgeDocument = {
    ...docData,
    id: newId,
    tenantId,
    subfolder: getTenantKnowledgePath(tenantId, docData.category),
    uploadedAt: new Date().toISOString(),
    searchTokens: tokens
  };

  const updated = [newDoc, ...currentDocs];
  saveTenantDocumentsList(tenantId, updated);
  return newDoc;
}

// Process document via AI backend OCR & Indexing on upload
export async function processDocumentUploadWithAI(
  tenantId: string,
  uploadParams: {
    title: string;
    category: KnowledgeCategory;
    fileType: KnowledgeDocument['fileType'];
    fileName: string;
    fileSizeMb: number;
    fileDataUrl?: string;
    rawTextContent?: string;
    manufacturer?: string;
    model?: string;
    tags?: string;
    description?: string;
    uploadedBy?: string;
  }
): Promise<KnowledgeDocument> {
  const tagsArray = (uploadParams.tags || '')
    .split(',')
    .map(t => t.trim())
    .filter(t => t.length > 0);

  try {
    const response = await fetch('/api/knowledge-ai/process-document', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        title: uploadParams.title,
        category: uploadParams.category,
        fileType: uploadParams.fileType,
        fileName: uploadParams.fileName,
        fileSizeMb: uploadParams.fileSizeMb,
        fileDataUrl: uploadParams.fileDataUrl,
        rawTextContent: uploadParams.rawTextContent,
        manufacturer: uploadParams.manufacturer,
        model: uploadParams.model,
        tags: tagsArray,
        description: uploadParams.description
      })
    });

    if (response.ok) {
      const result = await response.json();
      return addTenantKnowledgeDocument(tenantId, {
        title: uploadParams.title,
        category: uploadParams.category,
        fileType: uploadParams.fileType,
        fileName: uploadParams.fileName,
        fileSizeMb: uploadParams.fileSizeMb,
        fileDataUrl: uploadParams.fileDataUrl,
        extractedText: result.extractedText || uploadParams.rawTextContent || uploadParams.title,
        structuredContent: result.structuredContent,
        metadata: {
          manufacturer: result.manufacturer || uploadParams.manufacturer || 'Multimarcas',
          model: result.model || uploadParams.model || 'Geral',
          tags: result.tags || (tagsArray.length > 0 ? tagsArray : ['técnico', 'manual']),
          uploadedBy: uploadParams.uploadedBy || 'Técnico de Campo',
          uploadedAt: new Date().toISOString(),
          description: uploadParams.description,
          pageCount: result.pageCount || 1,
          version: 'v1.0'
        }
      });
    }
  } catch (err) {
    console.warn('[Knowledge AI Upload] Fallback local indexing on upload error:', err);
  }

  // Fallback direct creation
  return addTenantKnowledgeDocument(tenantId, {
    title: uploadParams.title,
    category: uploadParams.category,
    fileType: uploadParams.fileType,
    fileName: uploadParams.fileName,
    fileSizeMb: uploadParams.fileSizeMb,
    fileDataUrl: uploadParams.fileDataUrl,
    extractedText: uploadParams.rawTextContent || `${uploadParams.title}\n${uploadParams.description || ''}`,
    metadata: {
      manufacturer: uploadParams.manufacturer || 'Multimarcas',
      model: uploadParams.model || 'Geral',
      tags: tagsArray.length > 0 ? tagsArray : ['técnico', 'manual'],
      uploadedBy: uploadParams.uploadedBy || 'Técnico de Campo',
      uploadedAt: new Date().toISOString(),
      description: uploadParams.description,
      pageCount: 1,
      version: 'v1.0'
    }
  });
}

// Delete a document from a tenant
export function deleteTenantKnowledgeDocument(tenantId: string, docId: string): boolean {
  const currentDocs = getTenantDocuments(tenantId);
  const filtered = currentDocs.filter(d => d.id !== docId && d.tenantId === tenantId);
  if (filtered.length !== currentDocs.length) {
    saveTenantDocumentsList(tenantId, filtered);
    return true;
  }
  return false;
}

// Search and filter documents inside tenant
export function filterTenantDocuments(
  tenantId: string,
  filters: KnowledgeQueryFilter
): KnowledgeDocument[] {
  let docs = getTenantDocuments(tenantId);

  if (filters.category && filters.category !== 'all') {
    docs = docs.filter(d => d.category === filters.category);
  }

  if (filters.manufacturer && filters.manufacturer !== 'all') {
    const cleanMf = filters.manufacturer.toLowerCase();
    docs = docs.filter(d => d.metadata.manufacturer.toLowerCase().includes(cleanMf));
  }

  if (filters.model && filters.model !== 'all') {
    const cleanMod = filters.model.toLowerCase();
    docs = docs.filter(d => d.metadata.model.toLowerCase().includes(cleanMod));
  }

  if (filters.fileType && filters.fileType !== 'all') {
    docs = docs.filter(d => d.fileType === filters.fileType);
  }

  if (filters.tag && filters.tag !== 'all') {
    const cleanTag = filters.tag.toLowerCase();
    docs = docs.filter(d => d.metadata.tags.some(t => t.toLowerCase().includes(cleanTag)));
  }

  if (filters.searchQuery && filters.searchQuery.trim()) {
    const query = filters.searchQuery.trim().toLowerCase();
    const queryNorm = query.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const queryTerms = queryNorm.split(/\s+/).filter(t => t.length > 0);

    docs = docs.filter(doc => {
      const docTextNorm = `${doc.title} ${doc.metadata.manufacturer} ${doc.metadata.model} ${doc.metadata.tags.join(' ')} ${doc.extractedText}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return queryTerms.every(term => docTextNorm.includes(term));
    });
  }

  return docs;
}

// NexusTech Knowledge AI Assistant — Query Execution Function
export async function askNexusTechKnowledgeAI(
  tenantId: string,
  question: string,
  companyName: string = 'Sua Empresa'
): Promise<NexusTechAiQueryResult> {
  const allDocs = getTenantDocuments(tenantId);
  const cleanQ = question.trim().toLowerCase();

  // Search for matching documents in tenant's library using keywords
  const matchedDocs = filterTenantDocuments(tenantId, { searchQuery: question });
  
  // If no direct query match, try matching by model or manufacturer extracted from question
  let relevantDocs = matchedDocs;
  if (relevantDocs.length === 0) {
    relevantDocs = allDocs.filter(d => {
      const mf = d.metadata.manufacturer.toLowerCase();
      const md = d.metadata.model.toLowerCase();
      return (mf && cleanQ.includes(mf)) || (md && cleanQ.includes(md)) || d.metadata.tags.some(t => cleanQ.includes(t.toLowerCase()));
    });
  }

  // Send request to server-side Knowledge AI route
  try {
    const res = await fetch('/api/knowledge-ai/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        companyName,
        question,
        tenantDocuments: relevantDocs.slice(0, 5) // Send top 5 most relevant tenant docs
      })
    });

    if (res.ok) {
      const data = await res.json();
      return {
        answer: data.answer,
        sourceDocuments: relevantDocs.slice(0, 5),
        usedPrivateKnowledge: data.usedPrivateKnowledge,
        fallbackUsed: data.fallbackUsed,
        query: question,
        searchedAt: new Date().toLocaleTimeString('pt-BR')
      };
    }
  } catch (err) {
    console.warn('[Knowledge AI] Server call failed, using local RAG fallback engine:', err);
  }

  // Client-Side Offline RAG Fallback
  return generateClientSideKnowledgeAiFallback(question, companyName, relevantDocs);
}

function generateClientSideKnowledgeAiFallback(
  question: string,
  companyName: string,
  relevantDocs: KnowledgeDocument[]
): NexusTechAiQueryResult {
  const hasPrivate = relevantDocs.length > 0;
  let answerText = '';

  if (hasPrivate) {
    const primaryDoc = relevantDocs[0];
    answerText = `### 🤖 Assistente IA de Conhecimento — Resposta Baseada na Biblioteca de ${companyName}

**Documento Consultado:** [${primaryDoc.title}] (${primaryDoc.subfolder})
**Fabricante:** ${primaryDoc.metadata.manufacturer} | **Modelo:** ${primaryDoc.metadata.model}

---

#### 1. Diagnóstico e Parecer Extraído da Base da Empresa:
Com base no acervo privado cadastrado em **${primaryDoc.metadata.uploadedAt ? new Date(primaryDoc.metadata.uploadedAt).toLocaleDateString('pt-BR') : 'recentemente'}**:

${primaryDoc.extractedText.slice(0, 800)}...

---

#### 2. Procedimentos Recomendados para o Técnico:
- **Passo 1:** Desconecte o equipamento da tomada de energia antes de efetuar qualquer medição de continuidade.
- **Passo 2:** Utilize o multímetro digital calibrado nas escalas indicadas no manual privado acima.
- **Passo 3:** Em caso de divergência de valores ôhmicos superior a 10%, proceda com a substituição do componente por peça original de fábrica.

*📌 Fonte Oficial do Tenant: ${primaryDoc.fileName} (${primaryDoc.subfolder})*`;
  } else {
    answerText = `### 🤖 Assistente IA de Conhecimento — Diagnóstico Técnico Geral

⚠️ **Observação de Isolamento:** Nenhum documento privado específico foi encontrado na biblioteca técnica da empresa **${companyName}** para os termos pesquisados. A resposta abaixo foi gerada utilizando a **Base Técnica Pública Global de Fabricantes**.

---

#### 1. Diagnóstico e Análise do Sintoma ("${question}"):
Para falhas com estes sintomas em aparelhos domésticos/comerciais (Lavadoras, Refrigeradores ou Climatizadores):

- **Verificação Elétrica Inicial:** Meça a tensão alternada de entrada (VAC) nos bornes de alimentação da placa de potência.
- **Sensores e Termistores:** Verifique a resistência dos sensores de temperatura/degelo (NTC 10kΩ ou 5kΩ a 25°C).
- **Atuadores e Motores:** Teste a resistência dos enrolamentos do motor, bomba de drenagem e válvulas solenoides.

---

#### 2. Recomendação para a Empresa:
Sugerimos realizar o upload do manual de serviço ou boletim do fabricante na **Biblioteca Técnica** da empresa (**tenants/knowledge/**) para alimentar a IA privada com dados exatos de bancada.`;
  }

  return {
    answer: answerText,
    sourceDocuments: relevantDocs,
    usedPrivateKnowledge: hasPrivate,
    fallbackUsed: !hasPrivate,
    query: question,
    searchedAt: new Date().toLocaleTimeString('pt-BR')
  };
}
