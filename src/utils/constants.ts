import { Company, Client, Receipt, MessageAPIConfig, SparePart } from '../types';

export const COMPANIES_KEY = 'multirecibo_companies';
export const CLIENTS_KEY = 'multirecibo_clients';
export const RECEIPTS_KEY = 'multirecibo_receipts';
export const EMPLOYEES_KEY = 'multirecibo_employees';
export const API_CONFIG_KEY = 'multirecibo_api_config';
export const SENDING_LOGS_KEY = 'multirecibo_sending_logs';
export const ACTIVE_COMPANY_KEY = 'multirecibo_active_company_id';
export const SPARE_PARTS_KEY = 'multirecibo_spare_parts';
export const TRANSACTIONS_KEY = 'multirecibo_transactions';
export const TECHNICAL_VISITS_KEY = 'multirecibo_technical_visits';
export const REAL_CASES_KEY = 'multirecibo_real_cases';
export const SUPERADMIN_LAST_ENV_KEY = 'superadmin_last_environment';
export const SUPERADMIN_AUTO_ENTER_KEY = 'superadmin_auto_enter_last_env';

export const INITIAL_SPARE_PARTS: SparePart[] = [
  // --- WASHERS (MÁQUINAS DE LAVAR) ---
  {
    id: 'part-1',
    name: 'Placa de Potência Lavadora 12kg (BWH11/BWG11)',
    category: 'washer',
    marketPrice: 189.90,
    code: 'PL-LAV12',
    brand: 'CP Placas',
    description: 'Placa de potência compatível com lavadoras Brastemp 12kg Ative e similares. Bi-volt automático.',
    createdAt: new Date('2026-01-10T12:00:00.000Z').toISOString(),
    stock: 8
  },
  {
    id: 'part-2',
    name: 'Bomba de Drenagem / Eletrobomba Universal 127V',
    category: 'washer',
    marketPrice: 45.00,
    code: 'EB-UNIV127',
    brand: 'Emicol',
    description: 'Bomba de saída de água universal para lavadoras Brastemp, Consul e Electrolux.',
    createdAt: new Date('2026-01-11T12:00:00.000Z').toISOString(),
    stock: 15
  },
  {
    id: 'part-3',
    name: 'Mecanismo Transmissão Completo Lavadora Consul/Brastemp',
    category: 'washer',
    marketPrice: 165.00,
    code: 'MEC-BRA-CON',
    brand: 'Alado',
    description: 'Mecanismo de transmissão completo (eixo e tubo) para lavadoras de 10kg a 15kg.',
    createdAt: new Date('2026-01-12T12:00:00.000Z').toISOString(),
    stock: 4
  },
  {
    id: 'part-4',
    name: 'Válvula de Entrada de Água Dupla 127V',
    category: 'washer',
    marketPrice: 59.90,
    code: 'VAL-DUP127',
    brand: 'Emicol',
    description: 'Válvula de entrada de água com 2 vias para dosagem de sabão e amaciante.',
    createdAt: new Date('2026-01-13T12:00:00.000Z').toISOString(),
    stock: 12
  },

  // --- REFRIGERATORS (GELADEIRAS) ---
  {
    id: 'part-5',
    name: 'Compressor R134a 1/4 HP 127V (EMR 80 HLR)',
    category: 'refrigerator',
    marketPrice: 385.00,
    code: 'COMP-134-127',
    brand: 'Embraco',
    description: 'Motor compressor Embraco de alta performance para geladeiras e refrigeradores domésticos.',
    createdAt: new Date('2026-01-14T12:00:00.000Z').toISOString(),
    stock: 5
  },
  {
    id: 'part-6',
    name: 'Placa Módulo de Potência Geladeira Frost Free DF48/DF50',
    category: 'refrigerator',
    marketPrice: 220.00,
    code: 'PL-GEL-DF50',
    brand: 'Electrolux',
    description: 'Placa de controle eletrônico principal para refrigeradores Electrolux Frost Free 127V/220V.',
    createdAt: new Date('2026-01-15T12:00:00.000Z').toISOString(),
    stock: 3
  },
  {
    id: 'part-7',
    name: 'Sensor de Temperatura e Degelo 10K com Fusível Térmico',
    category: 'refrigerator',
    marketPrice: 29.90,
    code: 'SEN-DEG10K',
    brand: 'Metalfrio',
    description: 'Sensor de temperatura universal 10k para systems de refrigeração e degelo Frost Free.',
    createdAt: new Date('2026-01-16T12:00:00.000Z').toISOString(),
    stock: 25
  },
  {
    id: 'part-8',
    name: 'Microventilador de Evaporadora Geladeira Frost Free',
    category: 'refrigerator',
    marketPrice: 68.00,
    code: 'MVENT-GEL',
    brand: 'Elco',
    description: 'Motor microventilador para circulação de ar frio no freezer de geladeiras Frost Free.',
    createdAt: new Date('2026-01-17T12:00:00.000Z').toISOString(),
    stock: 6
  },

  // --- AIR CONDITIONING (AR CONDICIONADO) ---
  {
    id: 'part-9',
    name: 'Placa Principal Universal com Controle para Ar Condicionado',
    category: 'air_conditioning',
    marketPrice: 159.90,
    code: 'PL-AC-UNIV',
    brand: 'QD-U03A',
    description: 'Placa eletrônica receptora principal universal com controle remoto para condensadoras e evaporadoras.',
    createdAt: new Date('2026-01-18T12:00:00.000Z').toISOString(),
    stock: 10
  },
  {
    id: 'part-10',
    name: 'Capacitor de Partida Duplo 45+5 uF 450VAC',
    category: 'air_conditioning',
    marketPrice: 38.00,
    code: 'CAP-45-5',
    brand: 'Epcos',
    description: 'Capacitor duplo de alumínio para compressor e ventilador de Ar Condicionado de 12000 a 18000 BTUs.',
    createdAt: new Date('2026-01-19T12:00:00.000Z').toISOString(),
    stock: 20
  },
  {
    id: 'part-11',
    name: 'Fluido Gás Refrigerante R410A (Botija 11.3kg)',
    category: 'air_conditioning',
    marketPrice: 420.00,
    code: 'GAS-R410A',
    brand: 'Chemours',
    description: 'Gás refrigerante ecológico R-410A de alta pureza para condicionadores de ar tipo Split/Inverter.',
    createdAt: new Date('2026-01-20T12:00:00.000Z').toISOString(),
    stock: 2 // Baixo estoque para alertar o usuário
  },
  {
    id: 'part-12',
    name: 'Sensor de Temperatura e Degelo Ar Split 10K / 5K',
    category: 'air_conditioning',
    marketPrice: 18.50,
    code: 'SEN-AC-SPLIT',
    brand: 'Springer Midea',
    description: 'Kit de sensores de temperatura ambiente e serpentina/degelo de alta precisão para Split.',
    createdAt: new Date('2026-01-21T12:00:00.000Z').toISOString(),
    stock: 30
  },

  // --- FREEZERS ---
  {
    id: 'part-13',
    name: 'Termostato Freezer Horizontal Dupla Ação RC23600',
    category: 'freezer',
    marketPrice: 45.00,
    code: 'TERM-FH-DA',
    brand: 'Robertshaw',
    description: 'Termostato de controle de temperatura para freezer horizontal, regulagem de resfriar/congelar.',
    createdAt: new Date('2026-01-22T12:00:00.000Z').toISOString(),
    stock: 14
  },
  {
    id: 'part-14',
    name: 'Relé de Partida PTC Universal + Protetor Térmico 1/4 HP',
    category: 'freezer',
    marketPrice: 24.00,
    code: 'PTC-PROT-14',
    brand: 'Embraco',
    description: 'Conjunto de partida relé PTC de 4 bornes e protetor térmico compatível com compressores de freezer.',
    createdAt: new Date('2026-01-23T12:00:00.000Z').toISOString(),
    stock: 18
  },
  {
    id: 'part-15',
    name: 'Borracha Gaxeta de Vedação Freezer Metalfrio H500',
    category: 'freezer',
    marketPrice: 135.00,
    code: 'GAX-H500',
    brand: 'Ilpea',
    description: 'Gaxeta borracha de vedação com encaixe magnético para tampas de freezer horizontal comercial.',
    createdAt: new Date('2026-01-24T12:00:00.000Z').toISOString(),
    stock: 0 // Sem estoque intencional para verificação de falta de peça
  }
];

export const DEFAULT_LOGO_BASE64 = 
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+CiAgPHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIHJ4PSIxNSIgZmlsbD0iIzEwYjk4MSIvPgogIDxwYXRoIGQ9Ik0zMCAzNSBINTAgTTMwIDUwIEg3MCBNMzAgNjUgSDcwIE03MCAzMCBWNzUgTDU1IDcwIEw0MCA3NSBMMzAgNzAgVjMwIEg3MFoiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iNSIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPg==';

export const INITIAL_COMPANIES: Company[] = [
  {
    id: 'comp-1',
    name: 'M&M Eletro Refrigeração',
    document: '42.148.914/0001-44',
    address: 'Av. Principal, 1500 - Setor Sul, Goiânia - GO',
    phone: '+5562999998888',
    email: 'contato@mmeletrorefrigeracao.com.br',
    logoUrl: '/logo.jpg',
    createdAt: new Date('2026-01-10T10:00:00.000Z').toISOString()
  }
];

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cli-1',
    name: 'Carlos Henrique Silva',
    document: '123.456.789-00',
    address: 'Rua das Flores, 123 - Jardins, São Paulo - SP',
    phone: '+5511977776666',
    email: 'carlos.henrique@gmail.com',
    createdAt: new Date('2026-03-01T10:00:00.000Z').toISOString()
  },
  {
    id: 'cli-2',
    name: 'Mariana Costa Oliveira',
    document: '987.654.321-11',
    address: 'Av. Atlântica, 456 - Copacabana, Rio de Janeiro - RJ',
    phone: '+5521966665555',
    email: 'mariana.oliveira@outlook.com',
    createdAt: new Date('2026-03-10T10:00:00.000Z').toISOString()
  },
  {
    id: 'cli-3',
    name: 'Marta Souza Alimentos ME',
    document: '45.678.901/0001-22',
    address: 'Rua Bahia, 789 - Savassi, Belo Horizonte - MG',
    phone: '+5531955554444',
    email: 'financeiro@martasouza.com.br',
    createdAt: new Date('2026-04-05T10:00:00.000Z').toISOString()
  }
];

export const INITIAL_RECEIPTS: Receipt[] = [
  {
    id: 'rec-1',
    receiptNumber: 'RC-0001',
    companyId: 'comp-1',
    clientId: 'cli-1',
    amount: 150.00,
    date: '2026-06-05',
    description: 'Instalação de ar condicionado Split 9000 BTUs com fornecimento de suporte e fiação padrão.',
    paymentMethod: 'pix',
    status: 'paid',
    createdAt: new Date('2026-06-05T14:30:00.000Z').toISOString()
  },
  {
    id: 'rec-2',
    receiptNumber: 'RC-0002',
    companyId: 'comp-1',
    clientId: 'cli-2',
    amount: 280.00,
    date: '2026-06-15',
    description: 'Higienização completa e carga de gás R410a em ar condicionado Split 12000 BTUs.',
    paymentMethod: 'credit',
    status: 'paid',
    createdAt: new Date('2026-06-15T11:00:00.000Z').toISOString()
  },
  {
    id: 'rec-3',
    receiptNumber: 'RC-0003',
    companyId: 'comp-1',
    clientId: 'cli-3',
    amount: 420.00,
    date: '2026-06-20',
    description: 'Manutenção preventiva em balcão expositor refrigerado com troca de termostato digital.',
    paymentMethod: 'transfer',
    status: 'paid',
    createdAt: new Date('2026-06-20T16:45:00.000Z').toISOString()
  },
  {
    id: 'rec-4',
    receiptNumber: 'RC-0004',
    companyId: 'comp-1',
    clientId: 'cli-3',
    amount: 95.00,
    date: '2026-06-28',
    description: 'Troca de gaxeta/borracha de vedação de porta de refrigerador comercial de alimentos.',
    paymentMethod: 'pix',
    status: 'pending',
    createdAt: new Date('2026-06-28T09:15:00.000Z').toISOString()
  }
];

export const DEFAULT_BUDGET_TEMPLATE = `📄 *ORDEM DE SERVIÇO (OS)*
───────────────────────────

Olá, *{{cliente_nome}}*
👤 *CPF/CNPJ:* {{cliente_documento}}

Segue a ordem de serviço eletrônica emitida por *{{empresa_nome}}*:

━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 *DETALHES DA ORDEM DE SERVIÇO*
• *OS Nº:* {{recibo_numero}}
• *Valor:* {{recibo_valor}}
• *Data:* {{recibo_data}}
• *Vencimento:* {{recibo_vencimento}}
• *Situação:* {{recibo_situacao}}
━━━━━━━━━━━━━━━━━━━━━━━━━━━

🛠️ *DADOS DO EQUIPAMENTO / SERVIÇO:*
• *Equipamento:* {{equipamento}}
• *Defeito Relatado:* {{defeito}}
• *Diagnóstico:* {{diagnostico}}
• *Garantia:* {{garantia}}

📝 *DESCRIÇÃO / SERVIÇOS:*
{{recibo_descricao}}

───────────────────────────
Agradecemos a sua preferência!
✨ *{{empresa_nome}}*`;

export const DEFAULT_USED_SALE_TEMPLATE = `📄 *COMPROVANTE DE VENDA & GARANTIA*
───────────────────────────

Olá, *{{cliente_nome}}*
👤 *CPF/CNPJ:* {{cliente_documento}}

Segue o comprovante de venda de equipamento usado com termo de garantia de 90 dias emitido por *{{empresa_nome}}*:

━━━━━━━━━━━━━━━━━━━━━━━━━━━
📦 *DETALHES DO EQUIPAMENTO*
• *Equipamento:* {{equipamento}}
• *Nº de Série:* {{numero_serie}}
• *Condição:* {{condicao}}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
ℹ️ *DETALHES DA VENDA*
• *Comprovante Nº:* {{recibo_numero}}
• *Valor:* {{recibo_valor}}
• *Data da Venda:* {{recibo_data}}
• *Fim da Garantia:* {{garantia_fim}} (90 Dias)
• *Forma de Pagto:* {{forma_pagamento}}{{parcelamento_detalhe}}
• *Situação:* {{recibo_situacao}}
━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 *OBSERVAÇÕES:*
{{recibo_descricao}}

🛡️ *TERMO DE GARANTIA (90 DIAS)*
Garantimos o funcionamento do equipamento pelo prazo de 90 dias a contar da data de venda (Art. 26, CDC). A garantia cobre defeitos de fabricação ou vícios de funcionamento em condições normais de uso. Excluem-se danos por mau uso, quedas, oscilações elétricas ou violação de lacres.

───────────────────────────
Agradecemos a sua preferência!
✨ *{{empresa_nome}}*`;

export const DEFAULT_API_CONFIG: MessageAPIConfig = {
  provider: 'whatsapp_web',
  apiUrl: 'https://api.evolution-api.com/v1/messages/sendText',
  apiToken: 'MY_SECRET_TOKEN_123',
  instanceName: 'my-whatsapp-instance',
  twilioAccountSid: '',
  twilioAuthToken: '',
  twilioFromNumber: '',
  customTemplate: `📄 *COMPROVANTE DE PAGAMENTO*
───────────────────────────

Olá, *{{cliente_nome}}*
👤 *CPF/CNPJ:* {{cliente_documento}}

Segue o comprovante eletrônico emitido por *{{empresa_nome}}*:

━━━━━━━━━━━━━━━━━━━━━━━━━━━
ℹ️ *DETALHES DO RECIBO*
• *Recibo Nº:* {{recibo_numero}}
• *Valor:* {{recibo_valor}}
• *Data de Pagto:* {{recibo_data}}
• *Forma de Pagto:* {{forma_pagamento}}
• *Situação:* {{recibo_situacao}}
━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 *DESCRIÇÃO / SERVIÇOS:*
{{recibo_descricao}}

───────────────────────────
Agradecemos a sua preferência!
✨ *{{empresa_nome}}*`,
  customTemplateBudget: DEFAULT_BUDGET_TEMPLATE,
  
  // Default values for employee remote constraints
  employeeCanScheduleVisits: true,
  employeeCanDeleteVisits: false,
  maxVisitDistanceKm: 25,
  companyAddressForDistance: 'Rua São Paulo, 1500 - Centro, São Caetano do Sul - SP, 09521-160'
};
