import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  setDoc, 
  deleteDoc, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { db } from '../firebase';
import { KnowledgeDocument, KnowledgeCategory, KnowledgeQueryFilter, NexusTechAiQueryResult } from '../types/knowledge';
import { saveStoredDocumentFile, getStoredDocumentFile, deleteStoredDocumentFile, verifyStoredDocumentFile, saveAndConfirmStoredDocumentFile } from '../utils/documentFileStorage';
import { getGlobalDocuments } from './GlobalKnowledgeService';
import { documentSyncEngine } from './DocumentSyncEngine';

const STORAGE_KEY_PREFIX = 'nexustech_knowledge_v1_tenant_';

export function getTenantCollectionRef(tenantId: string) {
  const cleanId = tenantId || 'default_tenant';
  return collection(db, 'tenants', cleanId, 'knowledge_documents');
}

export function getTenantDocRef(tenantId: string, docId: string) {
  const cleanId = tenantId || 'default_tenant';
  return doc(db, 'tenants', cleanId, 'knowledge_documents', docId);
}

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

// Seed default tenant documents to Firestore on initial empty launch
export async function seedDefaultTenantKnowledgeToFirestore(tenantId: string, companyName: string = 'Empresa'): Promise<KnowledgeDocument[]> {
  const docs = seedDefaultTenantKnowledge(tenantId, companyName);
  for (const docItem of docs) {
    try {
      const copy = { ...docItem };
      if (copy.fileDataUrl) delete copy.fileDataUrl;
      await setDoc(getTenantDocRef(tenantId, docItem.id), copy);
    } catch (e) {
      console.warn(`[TenantKnowledgeService] Failed to seed doc ${docItem.id} to Firestore:`, e);
    }
  }
  return docs;
}

// Get tenant documents synchronous cache read (for fast initial state)
export function getTenantDocumentsCache(tenantId: string): KnowledgeDocument[] {
  if (!tenantId) return [];
  const storageKey = getTenantStorageKey(tenantId);
  const raw = localStorage.getItem(storageKey);
  if (!raw) return [];
  try {
    const docs: KnowledgeDocument[] = JSON.parse(raw);
    return docs.filter(d => d.tenantId === tenantId);
  } catch (err) {
    return [];
  }
}

// Synchronous legacy getter - returns cache or seeds if cache empty
export function getTenantDocuments(tenantId: string): KnowledgeDocument[] {
  const cached = getTenantDocumentsCache(tenantId);
  if (cached.length > 0) return cached;
  return seedDefaultTenantKnowledge(tenantId);
}

// Official async fetch from Firestore (Source of Truth) -> Updates Cache -> Returns official docs
export async function fetchTenantDocuments(tenantId: string): Promise<KnowledgeDocument[]> {
  if (!tenantId) return [];
  let docs: KnowledgeDocument[] = [];
  let fetchedFromFirestore = false;
  let firestoreError: any = null;
  let docCount = 0;
  let firestoreDocIds: string[] = [];

  const auditStartTime = Date.now();
  const projectId = 'nexustech-os-web';
  const databaseId = '(default)';
  const collectionName = `tenants/${tenantId}/knowledge_documents`;
  const scope = 'tenant';
  const fullPath = `/projects/${projectId}/databases/${databaseId}/documents/${collectionName}`;

  try {
    const colRef = getTenantCollectionRef(tenantId);
    const q = query(colRef, orderBy('uploadedAt', 'desc'));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as KnowledgeDocument));
      firestoreDocIds = snapshot.docs.map(d => d.id);
      docCount = snapshot.docs.length;
      fetchedFromFirestore = true;
      // Update local storage cache
      saveTenantDocumentsList(tenantId, docs);
    } else {
      // Snapshot is empty -> Firestore is reachable but collection has 0 items
      fetchedFromFirestore = true;
    }
  } catch (err) {
    firestoreError = err;
    console.warn(`[TenantKnowledgeService] Firestore fetch failed for tenant ${tenantId}, using local cache fallback:`, err);
  }

  const responseTimeMs = Date.now() - auditStartTime;
  const isQuerySuccessful = fetchedFromFirestore && !firestoreError;
  const firstThreeDocIds = firestoreDocIds.slice(0, 3);

  // AUDIT LOG FOR TECHNICAL LIBRARY (TENANT SCOPE)
  console.group(`🔍 AUDITORIA FIRESTORE - BIBLIOTECA TÉCNICA (TENANT: ${tenantId})`);
  console.log('1. Firebase projectId utilizado:', projectId);
  console.log('2. Firestore databaseId utilizado:', databaseId);
  console.log('3. Nome da coleção consultada:', collectionName);
  console.log('4. Escopo utilizado:', scope);
  console.log('5. tenantId utilizado:', tenantId);
  console.log('6. Quantidade de documentos retornados:', docCount);
  console.log('7. IDs dos três primeiros documentos encontrados:', firstThreeDocIds);
  console.log('8. Caminho completo da consulta Firestore:', fullPath);
  console.log('9. Status da consulta:', isQuerySuccessful ? 'BEM-SUCEDIDA' : `BLOQUEADA OU FALHOU (${firestoreError?.code || firestoreError?.message || 'Erro de regras/rede'})`);
  console.log('10. Tempo de resposta:', `${responseTimeMs}ms`);
  console.groupEnd();

  // Fallback to local storage cache if offline / Firestore failed and docs is empty
  if (!fetchedFromFirestore && docs.length === 0) {
    const cached = getTenantDocumentsCache(tenantId);
    if (cached.length > 0) {
      docs = cached;
    }
  }

  const TENANT_INIT_KEY = `nexustech_tenant_initialized_${tenantId}`;
  const isTenantInitialized = localStorage.getItem(TENANT_INIT_KEY) === 'true';

  // Seed default tenant documents ONLY on initial first launch of a tenant (never on auto-reseed)
  if (docs.length === 0 && !isTenantInitialized) {
    if (fetchedFromFirestore) {
      docs = await seedDefaultTenantKnowledgeToFirestore(tenantId);
    } else {
      docs = seedDefaultTenantKnowledge(tenantId);
    }
    localStorage.setItem(TENANT_INIT_KEY, 'true');
  } else if (docs.length > 0 && !isTenantInitialized) {
    localStorage.setItem(TENANT_INIT_KEY, 'true');
  }

  return docs;
}

// Save document array for a tenant (Local Cache Update)
export function saveTenantDocumentsList(tenantId: string, docs: KnowledgeDocument[]): void {
  if (!tenantId) return;
  const storageKey = getTenantStorageKey(tenantId);
  // Guarantee tenantId on all documents before persisting
  const isolatedDocs = docs.map(d => ({ ...d, tenantId }));

  // Clean docs to avoid storing massive Base64 fileDataUrl strings in localStorage
  const cleanDocs = isolatedDocs.map(d => {
    const copy = { ...d };
    if (copy.fileDataUrl) {
      delete copy.fileDataUrl;
    }
    if (copy.urlStorage && copy.urlStorage.startsWith('data:')) {
      copy.urlStorage = '';
    }
    return copy;
  });

  try {
    localStorage.setItem(storageKey, JSON.stringify(cleanDocs));
  } catch (err) {
    console.warn(`[TenantKnowledgeService] QuotaExceededError writing ${storageKey} to localStorage. Retrying with compact format...`, err);
    try {
      const compactDocs = cleanDocs.map(d => ({
        ...d,
        extractedText: (d.extractedText || '').substring(0, 1500),
        structuredContent: undefined
      }));
      localStorage.setItem(storageKey, JSON.stringify(compactDocs));
    } catch (fallbackErr) {
      console.error(`[TenantKnowledgeService] Failed to save tenant documents to localStorage:`, fallbackErr);
    }
  }
}

// Add a single document to a tenant: Persists to Firestore (Official) -> IndexedDB (PDF Binary) -> Local Storage Cache
export async function addTenantKnowledgeDocument(
  tenantId: string,
  docData: Omit<KnowledgeDocument, 'id' | 'tenantId' | 'uploadedAt' | 'searchTokens' | 'subfolder'> & {
    id?: string;
    fileBinary?: File | Blob | string;
  }
): Promise<KnowledgeDocument> {
  const currentDocs = getTenantDocumentsCache(tenantId);
  const newId = docData.id || `doc_${tenantId}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  
  const tokens = generateSearchTokens(
    docData.extractedText || '',
    docData.title,
    docData.metadata?.manufacturer || '',
    docData.metadata?.model || '',
    docData.metadata?.tags || []
  );

  let isFileAvailable = false;

  // 1. Save binary PDF dataUrl/fileBinary to IndexedDB for offline previewing if provided
  const binaryToSave = docData.fileDataUrl || docData.fileBinary;
  if (binaryToSave) {
    try {
      await saveStoredDocumentFile(newId, binaryToSave, docData.fileName, docData.fileSizeMb);
    } catch (e) {
      console.warn('[addTenantKnowledgeDocument] Erro ao salvar binário local:', e);
    }
  }

  const check = await verifyStoredDocumentFile(newId);
  isFileAvailable = check.found;

  const newDoc: KnowledgeDocument = {
    ...docData,
    id: newId,
    tenantId,
    subfolder: getTenantKnowledgePath(tenantId, docData.category),
    uploadedAt: new Date().toISOString(),
    searchTokens: tokens,
    originalFileAvailable: isFileAvailable
  };

  // Clean copy for Firestore metadata storage (exclude raw base64 string)
  const firestoreDoc = { ...newDoc, syncStatus: 'PENDING' };
  if (firestoreDoc.fileDataUrl) {
    delete firestoreDoc.fileDataUrl;
  }
  if (firestoreDoc.urlStorage && firestoreDoc.urlStorage.startsWith('data:')) {
    firestoreDoc.urlStorage = '';
  }

  // 2. Delegate synchronization lifecycle to DocumentSyncEngine
  await documentSyncEngine.enqueueDocument({
    documentId: newId,
    tenantId,
    type: 'tenant',
    docData: firestoreDoc,
    fileBinary: binaryToSave,
    fileName: newDoc.fileName,
    fileSizeMb: newDoc.fileSizeMb,
    category: newDoc.category
  });

  // 3. Update Local Cache
  const updated = [newDoc, ...currentDocs.filter(d => d.id !== newId)];
  saveTenantDocumentsList(tenantId, updated);
  return newDoc;
}

// Process document via AI backend OCR & Indexing on upload
export async function processDocumentUploadWithAI(
  tenantId: string,
  uploadParams: {
    documentId?: string;
    title: string;
    category: KnowledgeCategory;
    fileType: KnowledgeDocument['fileType'];
    fileName: string;
    fileSizeMb: number;
    fileDataUrl?: string;
    fileBinary?: File | Blob;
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

  const targetDocId = uploadParams.documentId || `doc_${tenantId}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

  // 1. Save original PDF locally if provided
  const binaryToStore = uploadParams.fileBinary || uploadParams.fileDataUrl;
  if (binaryToStore) {
    try {
      await saveStoredDocumentFile(targetDocId, binaryToStore, uploadParams.fileName, uploadParams.fileSizeMb);
    } catch (e) {
      console.warn(`[processDocumentUploadWithAI] IndexedDB save warning for "${targetDocId}":`, e);
    }
  }

  console.log(`[processDocumentUploadWithAI] Executando chamada de OCR e Indexação para "${targetDocId}"...`);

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
      return await addTenantKnowledgeDocument(tenantId, {
        id: targetDocId,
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
  return await addTenantKnowledgeDocument(tenantId, {
    id: targetDocId,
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

// Delete a document from a tenant: Firestore (Official) -> IndexedDB -> Local Cache
export async function deleteTenantKnowledgeDocument(tenantId: string, docId: string): Promise<boolean> {
  if (!tenantId || !docId) return false;

  // 1. Delete from Firestore (Official Source of Truth)
  try {
    await deleteDoc(getTenantDocRef(tenantId, docId));
  } catch (err) {
    console.warn(`[TenantKnowledgeService] Failed to delete document ${docId} from Firestore:`, err);
  }

  // 2. Delete binary from IndexedDB
  await deleteStoredDocumentFile(docId);

  // 3. Update Local Storage Cache
  const currentDocs = getTenantDocumentsCache(tenantId);
  const filtered = currentDocs.filter(d => d.id !== docId);
  saveTenantDocumentsList(tenantId, filtered);

  return true;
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
  const allTenantDocs = getTenantDocuments(tenantId);
  const cleanQ = question.trim().toLowerCase();

  // Search for matching documents in tenant's library using keywords
  const matchedDocs = filterTenantDocuments(tenantId, { searchQuery: question });
  
  let relevantDocs = matchedDocs;
  if (relevantDocs.length === 0) {
    relevantDocs = allTenantDocs.filter(d => {
      const mf = d.metadata.manufacturer.toLowerCase();
      const md = d.metadata.model.toLowerCase();
      return (mf && cleanQ.includes(mf)) || (md && cleanQ.includes(md)) || d.metadata.tags.some(t => cleanQ.includes(t.toLowerCase()));
    });
  }

  // Also query Official Global Documents background infrastructure
  let globalMatches: any[] = [];
  try {
    const globalDocs = await getGlobalDocuments();
    const tokens = cleanQ.split(/\s+/).filter(t => t.length > 2);
    globalMatches = globalDocs.filter(gd => {
      const gText = `${gd.nome} ${gd.fabricante || ''} ${gd.modelo || ''} ${gd.resumoTecnico || ''} ${gd.descricao || ''} ${(gd.palavrasChave || []).join(' ')}`.toLowerCase();
      return tokens.some(tk => gText.includes(tk));
    }).slice(0, 5);
  } catch (err) {
    console.warn('[Knowledge AI] Global docs fetch error:', err);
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
        tenantDocuments: relevantDocs.slice(0, 5),
        globalDocuments: globalMatches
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
  return generateClientSideKnowledgeAiFallback(question, companyName, relevantDocs, globalMatches);
}

function generateClientSideKnowledgeAiFallback(
  question: string,
  companyName: string,
  relevantDocs: KnowledgeDocument[],
  globalMatches: any[] = []
): NexusTechAiQueryResult {
  const hasPrivate = relevantDocs.length > 0;
  const hasGlobal = globalMatches.length > 0;
  let answerText = '';

  if (hasPrivate || hasGlobal) {
    const primaryDoc = relevantDocs[0];
    const primaryGlobal = globalMatches[0];

    answerText = `### 🤖 IA Especialista — Diagnóstico Consolidado
**Fontes Consultadas:** ${hasPrivate ? `Meu Acervo (${companyName})` : ''}${hasPrivate && hasGlobal ? ' + ' : ''}${hasGlobal ? 'Base Técnica Global' : ''}

---

#### 1. Parecer e Especificações Extraídas:
${hasPrivate ? `* **Documento (${companyName}):** ${primaryDoc.title} (${primaryDoc.metadata.manufacturer} ${primaryDoc.metadata.model})\n${primaryDoc.extractedText.slice(0, 500)}...\n\n` : ''}${hasGlobal ? `* **Base Técnica:** ${primaryGlobal.nome} (${primaryGlobal.fabricante || 'Geral'} ${primaryGlobal.modelo || ''})\n${primaryGlobal.resumoTecnico || primaryGlobal.descricao || 'Conhecimento técnico indexado.'}\n\n` : ''}

---

#### 2. Procedimentos e Medições de Bancada Recomendados:
- **Medição de Alimentação:** Verifique com multímetro digital a tensão alternada de entrada nos bornes principais.
- **Medição de Enrolamento / Sensores:** Meça a resistência ôhmica dos componentes (NTC / Solenoide / Bobinas do Motor).
- **Substituição de Componentes:** Em caso de alteração superior a 10% do valor nominal, utilize peças originais homologadas.

📌 *Conhecimento técnico consolidado pela IA Especialista sem necessidade de abertura manual de arquivos.*`;
  } else {
    answerText = `### 🤖 IA Especialista — Diagnóstico Integrado

Nenhum documento específico foi localizado para o termo "${question}". O motor de inteligência aplicou as regras gerais de engenharia e diagnósticos da plataforma:

1. **Testes Recomendados:** Verifique fusíveis, placas elétricas e conectores de potência com multímetro.
2. **Sensores NTC:** Teste termistores na escala de kΩ (ex: 10kΩ ou 5kΩ a 25°C).
3. **Placa de Potência:** Verifique sinais de comunicação serial (DC 12V/24V oscilantes) entre as placas principal e de interface.`;
  }

  return {
    answer: answerText,
    sourceDocuments: relevantDocs,
    usedPrivateKnowledge: hasPrivate,
    fallbackUsed: !hasPrivate && !hasGlobal,
    query: question,
    searchedAt: new Date().toLocaleTimeString('pt-BR')
  };
}
