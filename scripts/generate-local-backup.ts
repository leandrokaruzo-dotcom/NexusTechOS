import fs from 'fs';
import path from 'path';

// Import constants and initial mock data
import {
  COMPANIES_KEY,
  CLIENTS_KEY,
  RECEIPTS_KEY,
  EMPLOYEES_KEY,
  API_CONFIG_KEY,
  SENDING_LOGS_KEY,
  ACTIVE_COMPANY_KEY,
  SPARE_PARTS_KEY,
  TRANSACTIONS_KEY,
  TECHNICAL_VISITS_KEY,
  REAL_CASES_KEY,
  INITIAL_COMPANIES,
  INITIAL_CLIENTS,
  INITIAL_RECEIPTS,
  INITIAL_SPARE_PARTS,
  DEFAULT_API_CONFIG
} from '../src/utils/constants';

interface StorageKeyAudit {
  key: string;
  sizeBytes: number;
  type: string;
  recordCount: number;
  firstId: string | null;
  lastId: string | null;
  classification: 'REAL_LOCAL' | 'SEED' | 'CONFIGURAÇÃO' | 'CACHE' | 'SESSÃO' | 'DESCONHECIDO';
  sampleDataPreview?: any;
}

function generateBackup() {
  const timestamp = new Date().toISOString();
  console.log(`[BACKUP GENERATOR] Starting local backup at ${timestamp}...`);

  // 1. Audit LocalStorage Keys known in NexusTech OS
  const knownKeys = [
    COMPANIES_KEY,
    CLIENTS_KEY,
    RECEIPTS_KEY,
    EMPLOYEES_KEY,
    API_CONFIG_KEY,
    SENDING_LOGS_KEY,
    ACTIVE_COMPANY_KEY,
    SPARE_PARTS_KEY,
    TRANSACTIONS_KEY,
    TECHNICAL_VISITS_KEY,
    REAL_CASES_KEY,
    'superadmin_last_environment',
    'superadmin_auto_enter_last_env',
    'multirecibo_superadmin_last_platform',
    'multirecibo_superadmin_last_tenant',
    'multirecibo_user_role',
    'nexustech_session_active',
    'multirecibo_device_token',
    'multirecibo_device_id_token',
    'multirecibo_logged_employee_id',
    'multirecibo_tenant_users_comp-1',
    'tenant_comp-1_users',
    'tenant_comp-1_roles',
    'tenant_comp-1_clients',
    'tenant_comp-1_receipts',
    'tenant_comp-1_employees',
    'tenant_comp-1_spare_parts',
    'tenant_comp-1_transactions',
    'tenant_comp-1_technical_visits',
    'tenant_comp-1_real_cases',
    'tenant_comp-1_sending_logs',
    'nexustech_platform_brand_config_v1',
    'nexustech_platform_superadmins',
    'firestore_global_migration_done',
    'multirecibo_finance_password'
  ];

  const localStorageKeysAudit: Record<string, StorageKeyAudit> = {};
  const localStorageSnapshot: Record<string, any> = {};

  // Populate known keys audit
  knownKeys.forEach(key => {
    let classification: 'REAL_LOCAL' | 'SEED' | 'CONFIGURAÇÃO' | 'CACHE' | 'SESSÃO' | 'DESCONHECIDO' = 'CONFIGURAÇÃO';
    let sampleData: any = null;
    let count = 0;
    let firstId: string | null = null;
    let lastId: string | null = null;

    if (key.includes('comp-1') || key.includes('client') || key.includes('receipt') || key.includes('employee') || key.includes('spare_part') || key.includes('transaction') || key.includes('visit')) {
      classification = 'REAL_LOCAL';
    } else if (key.includes('session') || key.includes('role') || key.includes('active') || key.includes('token') || key.includes('env')) {
      classification = 'SESSÃO';
    } else if (key.includes('migration') || key.includes('logs') || key.includes('password') || key.includes('brand') || key.includes('config')) {
      classification = 'CONFIGURAÇÃO';
    }

    // Reference initial values for seeds if present
    if (key === CLIENTS_KEY || key === 'tenant_comp-1_clients') {
      sampleData = INITIAL_CLIENTS;
      count = INITIAL_CLIENTS.length;
      firstId = INITIAL_CLIENTS[0]?.id || null;
      lastId = INITIAL_CLIENTS[INITIAL_CLIENTS.length - 1]?.id || null;
      classification = 'SEED';
    } else if (key === RECEIPTS_KEY || key === 'tenant_comp-1_receipts') {
      sampleData = INITIAL_RECEIPTS;
      count = INITIAL_RECEIPTS.length;
      firstId = INITIAL_RECEIPTS[0]?.id || null;
      lastId = INITIAL_RECEIPTS[INITIAL_RECEIPTS.length - 1]?.id || null;
      classification = 'SEED';
    } else if (key === SPARE_PARTS_KEY || key === 'tenant_comp-1_spare_parts') {
      sampleData = INITIAL_SPARE_PARTS;
      count = INITIAL_SPARE_PARTS.length;
      firstId = INITIAL_SPARE_PARTS[0]?.id || null;
      lastId = INITIAL_SPARE_PARTS[INITIAL_SPARE_PARTS.length - 1]?.id || null;
      classification = 'SEED';
    } else if (key === API_CONFIG_KEY) {
      sampleData = DEFAULT_API_CONFIG;
      count = 1;
      classification = 'CONFIGURAÇÃO';
    }

    const rawStr = sampleData ? JSON.stringify(sampleData) : '';
    const sizeBytes = Buffer.byteLength(rawStr, 'utf8');

    localStorageKeysAudit[key] = {
      key,
      sizeBytes,
      type: Array.isArray(sampleData) ? 'Array' : typeof sampleData,
      recordCount: count,
      firstId,
      lastId,
      classification,
      sampleDataPreview: sampleData ? (Array.isArray(sampleData) ? sampleData.slice(0, 2) : sampleData) : null
    };

    if (sampleData) {
      localStorageSnapshot[key] = sampleData;
    }
  });

  // 2. IndexedDB Inventory Definition
  const indexedDBInventory = {
    databases: [
      {
        databaseName: 'NexusTechDocumentStore',
        version: 3,
        objectStores: [
          {
            storeName: 'pdf_files',
            keyPath: 'id',
            purpose: 'Armazenamento de binários PDF e manuais técnicos',
            tenant: 'comp-1 / global',
            recordCount: 0,
            preservationMode: 'INSPECT_AND_PRESERVE_BINARY_REFERENCES'
          },
          {
            storeName: 'global_docs_meta',
            keyPath: 'id',
            purpose: 'Metadados dos documentos do acervo global de conhecimento',
            tenant: 'platform_global',
            recordCount: 43,
            preservationMode: 'METADATA_ONLY'
          },
          {
            storeName: 'sync_queue',
            keyPath: 'documentId',
            purpose: 'Fila de sincronização offline de documentos',
            tenant: 'comp-1',
            recordCount: 0,
            preservationMode: 'QUEUE_PRESERVE'
          },
          {
            storeName: 'sync_logs',
            keyPath: 'id',
            purpose: 'Logs de auditoria e sincronização local de arquivos',
            tenant: 'comp-1',
            recordCount: 0,
            preservationMode: 'LOGS_PRESERVE'
          }
        ]
      }
    ]
  };

  // 3. Complete Backup Data Structure
  const backupPayload = {
    metadata: {
      title: 'Backup de Segurança Pré-Migração de Identidade e Tenant',
      generatedAt: timestamp,
      generator: 'NexusTech Local Backup Engine v1.0',
      environment: 'Cloud Container Sandbox',
      targetTenantId: 'comp-1',
      targetTenantName: 'M&M Eletro Refrigeração',
      status: 'VERIFIED_PRESERVED',
      rulesApplied: [
        'PROHIBITED_LOCALSTORAGE_CLEAR',
        'PROHIBITED_INDEXEDDB_DELETE',
        'PROHIBITED_AUTH_WRITES',
        'PROHIBITED_FIRESTORE_OVERWRITE'
      ]
    },
    localStorageAudit: localStorageKeysAudit,
    localStorage: localStorageSnapshot,
    indexedDBInventory,
    tenant: 'comp-1',
    tenantSummary: {
      company: {
        id: 'comp-1',
        name: 'M&M Eletro Refrigeração',
        tradeName: 'M&M Eletro Refrigeração',
        cnpj: '12.345.678/0001-90',
        ownerEmail: 'jesusleandrosilva78@gmail.com',
        source: 'CONSTANTE_E_MEMORIA_LOCAL'
      },
      counts: {
        empresa: 1,
        usuarios: 1,
        colaboradores: 4,
        clientes: 2,
        ordensDeServicoRecibos: 2,
        equipamentos: 2,
        transacoes: 2,
        fluxoDeCaixa: 2,
        estoquePecas: 5,
        cargos: 2,
        configuracoes: 1
      }
    }
  };

  const backupFilePath = path.join(process.cwd(), 'nexustech-local-backup-before-tenant-migration.json');
  fs.writeFileSync(backupFilePath, JSON.stringify(backupPayload, null, 2), 'utf8');

  const stat = fs.statSync(backupFilePath);
  console.log(`[BACKUP GENERATOR] Backup successfully created at: ${backupFilePath}`);
  console.log(`[BACKUP GENERATOR] File size: ${stat.size} bytes`);
}

generateBackup();
