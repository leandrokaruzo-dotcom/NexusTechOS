import { db, setDoc } from '../firebase';
import { doc, collection, getDocs, getDoc } from 'firebase/firestore';
import { Company, Client, Receipt, MessageAPIConfig, SendingLog, Employee, SparePart, Transaction, TechnicalVisit, RealCase } from '../types';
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
  SUPERADMIN_LAST_ENV_KEY,
  SUPERADMIN_AUTO_ENTER_KEY,
  INITIAL_COMPANIES,
  INITIAL_CLIENTS,
  INITIAL_RECEIPTS,
  INITIAL_SPARE_PARTS,
  DEFAULT_BUDGET_TEMPLATE,
  DEFAULT_API_CONFIG
} from './constants';

export function getStoredCompanies(): Company[] {
  const data = localStorage.getItem(COMPANIES_KEY);
  if (!data) {
    localStorage.setItem(COMPANIES_KEY, JSON.stringify(INITIAL_COMPANIES));
    return INITIAL_COMPANIES;
  }
  try {
    const parsed = JSON.parse(data) as Company[];
    if (!Array.isArray(parsed)) {
      localStorage.setItem(COMPANIES_KEY, JSON.stringify(INITIAL_COMPANIES));
      return INITIAL_COMPANIES;
    }
    return parsed;
  } catch (err) {
    return INITIAL_COMPANIES;
  }
}

export function saveCompanies(companies: Company[]) {
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(companies));
}

export function getActiveCompanyId(): string {
  const role = localStorage.getItem('multirecibo_user_role');
  const companies = getStoredCompanies();

  if (role === 'super_admin' || !role) {
    const autoEnter = getStoredSuperAdminAutoEnter();
    const lastEnv = getStoredSuperAdminLastEnv();
    if (autoEnter && lastEnv && lastEnv.viewMode === 'tenant' && lastEnv.tenantId) {
      if (companies.some(c => c.id === lastEnv.tenantId)) {
        localStorage.setItem(ACTIVE_COMPANY_KEY, lastEnv.tenantId);
        return lastEnv.tenantId;
      }
    }
  }

  const storedActive = localStorage.getItem(ACTIVE_COMPANY_KEY);
  if (storedActive && companies.some(c => c.id === storedActive)) {
    return storedActive;
  }

  if (companies.length > 0) {
    localStorage.setItem(ACTIVE_COMPANY_KEY, companies[0].id);
    return companies[0].id;
  }
  return 'comp-1';
}

export function setActiveCompanyId(id: string) {
  localStorage.setItem(ACTIVE_COMPANY_KEY, id);
}

export function getTenantKey(baseKey: string, tenantId?: string): string {
  const tid = tenantId || getActiveCompanyId() || 'comp-1';
  return `tenant_${tid}_${baseKey}`;
}

// Migration routine from legacy global keys to tenant-scoped keys
export function runTenantDataMigration() {
  const collections = [
    { key: CLIENTS_KEY, field: 'companyId' },
    { key: EMPLOYEES_KEY, field: 'companyId' },
    { key: RECEIPTS_KEY, field: 'companyId' },
    { key: TRANSACTIONS_KEY, field: 'companyId' },
    { key: SPARE_PARTS_KEY, field: 'companyId' },
    { key: TECHNICAL_VISITS_KEY, field: 'companyId' },
    { key: REAL_CASES_KEY, field: 'companyId' },
    { key: SENDING_LOGS_KEY, field: 'companyId' }
  ];

  collections.forEach(({ key }) => {
    const legacyData = localStorage.getItem(key);
    if (legacyData) {
      try {
        const parsed = JSON.parse(legacyData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const grouped: Record<string, any[]> = {};
          parsed.forEach((item: any) => {
            const tid = item.companyId || 'comp-1';
            if (!grouped[tid]) grouped[tid] = [];
            grouped[tid].push(item);
          });
          Object.entries(grouped).forEach(([tid, items]) => {
            const tenantKey = `tenant_${tid}_${key}`;
            const existingTenantData = localStorage.getItem(tenantKey);
            if (!existingTenantData) {
              localStorage.setItem(tenantKey, JSON.stringify(items));
            }
          });
        }
      } catch (e) {
        console.error("Migration error for key", key, e);
      }
      localStorage.removeItem(key);
    }
  });
}

// Run migration once on import
runTenantDataMigration();

export function getStoredClients(tenantId?: string): Client[] {
  const tenantKey = getTenantKey(CLIENTS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      localStorage.setItem(tenantKey, JSON.stringify(INITIAL_CLIENTS));
      return INITIAL_CLIENTS;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveClients(clients: Client[], tenantId?: string) {
  const tenantKey = getTenantKey(CLIENTS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(clients));
}

export function getStoredReceipts(tenantId?: string): Receipt[] {
  const tenantKey = getTenantKey(RECEIPTS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      localStorage.setItem(tenantKey, JSON.stringify(INITIAL_RECEIPTS));
      return INITIAL_RECEIPTS;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveReceipts(receipts: Receipt[], tenantId?: string) {
  const tenantKey = getTenantKey(RECEIPTS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(receipts));
}

export function getStoredEmployees(tenantId?: string): Employee[] {
  const tenantKey = getTenantKey(EMPLOYEES_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      const mockEmployees: Employee[] = [
        {
          id: 'emp-jesus-leandro',
          name: 'Jesus Leandro',
          document: '123.456.789-01',
          phone: '+5562999991111',
          email: 'jesus.leandro@mmeletro.com.br',
          role: 'Administrador de Refrigeração',
          companyId: 'comp-1',
          accessRole: 'admin',
          createdAt: new Date('2026-01-10T11:00:00.000Z').toISOString()
        },
        {
          id: 'emp-max-aurelio',
          name: 'Max Aurélio',
          document: '234.567.890-12',
          phone: '+5562999992222',
          email: 'max.aurelio@mmeletro.com.br',
          role: 'Administrador Técnico',
          companyId: 'comp-1',
          accessRole: 'admin',
          createdAt: new Date('2026-01-11T11:00:00.000Z').toISOString()
        },
        {
          id: 'emp-magno-junio',
          name: 'Magno Junio',
          document: '345.678.901-23',
          phone: '+5562999993333',
          email: 'magno.junio@mmeletro.com.br',
          role: 'Gerente Administrativo',
          companyId: 'comp-1',
          accessRole: 'admin',
          createdAt: new Date('2026-01-12T11:00:00.000Z').toISOString()
        }
      ];
      localStorage.setItem(tenantKey, JSON.stringify(mockEmployees));
      return mockEmployees;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveEmployees(employees: Employee[], tenantId?: string) {
  const tenantKey = getTenantKey(EMPLOYEES_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(employees));
}

export function getStoredSpareParts(tenantId?: string): SparePart[] {
  const tenantKey = getTenantKey(SPARE_PARTS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      localStorage.setItem(tenantKey, JSON.stringify(INITIAL_SPARE_PARTS));
      return INITIAL_SPARE_PARTS;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveSpareParts(parts: SparePart[], tenantId?: string) {
  const tenantKey = getTenantKey(SPARE_PARTS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(parts));
}

export function getStoredTechnicalVisits(tenantId?: string): TechnicalVisit[] {
  const tenantKey = getTenantKey(TECHNICAL_VISITS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      const todayStr = new Date().toISOString().substring(0, 10);
      const tomorrowStr = new Date(Date.now() + 86400000).toISOString().substring(0, 10);
      const mockVisits: TechnicalVisit[] = [
        {
          id: 'visit-1',
          companyId: 'comp-1',
          clientId: 'cli-1',
          clientName: 'Carlos Henrique Silva',
          clientPhone: '+5511977776666',
          clientAddress: 'Rua das Flores, 123 - Jardins, São Paulo - SP',
          date: todayStr,
          timePeriod: 'afternoon',
          equipment: 'Geladeira Brastemp Frost Free',
          defect: 'Não está gelando a parte de baixo, apenas o freezer funciona.',
          employeeId: 'emp-jesus-leandro',
          employeeName: 'Jesus Leandro',
          status: 'pending',
          fee: 80.00,
          observations: 'Levar sensor de temperatura 10k e fusível térmico por garantia.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'visit-2',
          companyId: 'comp-1',
          clientId: 'cli-2',
          clientName: 'Mariana Costa Oliveira',
          clientPhone: '+5521966665555',
          clientAddress: 'Av. Atlântica, 456 - Copacabana, Rio de Janeiro - RJ',
          date: tomorrowStr,
          timePeriod: 'morning',
          equipment: 'Ar Condicionado Split Electrolux 12000 BTUs',
          defect: 'Fazendo barulho excessivo ao ligar a evaporadora interna.',
          status: 'confirmed',
          fee: 90.00,
          createdAt: new Date().toISOString()
        }
      ];
      localStorage.setItem(tenantKey, JSON.stringify(mockVisits));
      return mockVisits;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveTechnicalVisits(visits: TechnicalVisit[], tenantId?: string) {
  const tenantKey = getTenantKey(TECHNICAL_VISITS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(visits));
}

export function getStoredTransactions(tenantId?: string): Transaction[] {
  const tenantKey = getTenantKey(TRANSACTIONS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  const currentTenant = tenantId || getActiveCompanyId();
  if (!data) {
    if (currentTenant === 'comp-1') {
      const todayStr = new Date().toISOString().substring(0, 10);
      const mockTransactions: Transaction[] = [
        {
          id: 'tx-1',
          companyId: 'comp-1',
          type: 'expense',
          amount: 1500.00,
          date: todayStr,
          category: 'Aluguel',
          description: 'Aluguel mensal do galpão/oficina principal',
          paymentMethod: 'pix',
          status: 'paid',
          createdAt: new Date().toISOString()
        },
        {
          id: 'tx-2',
          companyId: 'comp-1',
          type: 'expense',
          amount: 320.40,
          date: todayStr,
          category: 'Energia / Água',
          description: 'Conta de luz da oficina',
          paymentMethod: 'debit',
          status: 'paid',
          createdAt: new Date().toISOString()
        },
        {
          id: 'tx-3',
          companyId: 'comp-1',
          type: 'expense',
          amount: 120.00,
          date: todayStr,
          category: 'Combustível',
          description: 'Abastecimento carro de atendimento externo',
          paymentMethod: 'money',
          status: 'paid',
          createdAt: new Date().toISOString()
        }
      ];
      localStorage.setItem(tenantKey, JSON.stringify(mockTransactions));
      return mockTransactions;
    }
    return [];
  }
  return JSON.parse(data);
}

export function saveTransactions(transactions: Transaction[], tenantId?: string) {
  const tenantKey = getTenantKey(TRANSACTIONS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(transactions));
}

export function getStoredRealCases(tenantId?: string): RealCase[] {
  const tenantKey = getTenantKey(REAL_CASES_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  return data ? JSON.parse(data) : [];
}

export function saveRealCases(cases: RealCase[], tenantId?: string) {
  const tenantKey = getTenantKey(REAL_CASES_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(cases));
}

export function getStoredSendingLogs(tenantId?: string): SendingLog[] {
  const tenantKey = getTenantKey(SENDING_LOGS_KEY, tenantId);
  const data = localStorage.getItem(tenantKey);
  return data ? JSON.parse(data) : [];
}

export function saveSendingLogs(logs: SendingLog[], tenantId?: string) {
  const tenantKey = getTenantKey(SENDING_LOGS_KEY, tenantId);
  localStorage.setItem(tenantKey, JSON.stringify(logs));
}

export function addSendingLog(log: Omit<SendingLog, 'id' | 'sentAt'>, tenantId?: string) {
  const tid = tenantId || getActiveCompanyId();
  const logs = getStoredSendingLogs(tid);
  const newLog: SendingLog = {
    ...log,
    id: 'log-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
    sentAt: new Date().toISOString()
  };
  saveSendingLogs([newLog, ...logs], tid);
  
  // Write to Firestore asynchronously in tenant collection
  try {
    setDoc(doc(db, "tenants", tid, "logs", newLog.id), newLog).catch(err => {
      console.error("Erro ao salvar log no Firestore do Tenant:", err);
    });
  } catch (e) {
    console.error("Erro ao iniciar gravação de log no Firestore do Tenant:", e);
  }
  
  return newLog;
}

export function getStoredAPIConfig(): MessageAPIConfig {
  const data = localStorage.getItem(API_CONFIG_KEY);
  if (!data) {
    localStorage.setItem(API_CONFIG_KEY, JSON.stringify(DEFAULT_API_CONFIG));
    return DEFAULT_API_CONFIG;
  }
  const parsed = JSON.parse(data);
  if (!parsed.customTemplateBudget) {
    parsed.customTemplateBudget = DEFAULT_BUDGET_TEMPLATE;
  }
  return parsed;
}

export function saveAPIConfig(config: MessageAPIConfig) {
  localStorage.setItem(API_CONFIG_KEY, JSON.stringify(config));
}

export interface SuperAdminLastEnv {
  viewMode: 'platform_core' | 'tenant';
  tenantId?: string;
}

export const SUPERADMIN_LAST_PLATFORM_KEY = 'multirecibo_superadmin_last_platform';
export const SUPERADMIN_LAST_TENANT_KEY = 'multirecibo_superadmin_last_tenant';

export function getStoredSuperAdminLastEnv(): SuperAdminLastEnv | null {
  const data = localStorage.getItem(SUPERADMIN_LAST_ENV_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

export function saveSuperAdminLastEnv(env: SuperAdminLastEnv) {
  localStorage.setItem(SUPERADMIN_LAST_ENV_KEY, JSON.stringify(env));
  if (env.viewMode === 'platform_core') {
    saveSuperAdminLastPlatform({ viewMode: 'platform_core' });
  } else if (env.viewMode === 'tenant' && env.tenantId) {
    saveSuperAdminLastTenant({ viewMode: 'tenant', tenantId: env.tenantId });
  }
}

export function getStoredSuperAdminLastPlatform(): { viewMode: 'platform_core'; view?: string } | null {
  const data = localStorage.getItem(SUPERADMIN_LAST_PLATFORM_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

export function saveSuperAdminLastPlatform(data: { viewMode: 'platform_core'; view?: string }) {
  localStorage.setItem(SUPERADMIN_LAST_PLATFORM_KEY, JSON.stringify(data));
}

export function getStoredSuperAdminLastTenant(): { viewMode: 'tenant'; tenantId: string } | null {
  const data = localStorage.getItem(SUPERADMIN_LAST_TENANT_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch (e) {
    return null;
  }
}

export function saveSuperAdminLastTenant(data: { viewMode: 'tenant'; tenantId: string }) {
  localStorage.setItem(SUPERADMIN_LAST_TENANT_KEY, JSON.stringify(data));
}

export function getStoredSuperAdminAutoEnter(): boolean {
  const val = localStorage.getItem(SUPERADMIN_AUTO_ENTER_KEY);
  return val !== 'false';
}

export function saveSuperAdminAutoEnter(enabled: boolean) {
  localStorage.setItem(SUPERADMIN_AUTO_ENTER_KEY, enabled ? 'true' : 'false');
}

export async function runFirestoreGlobalToTenantMigration(dbInstance: any) {
  if (!dbInstance) return;
  const defaultTenantId = 'comp-1';

  const collectionsToMigrate = [
    { rootName: 'employees', subName: 'employees' },
    { rootName: 'clients', subName: 'clients' },
    { rootName: 'transactions', subName: 'transactions' },
    { rootName: 'receipts', subName: 'receipts' },
    { rootName: 'spare_parts', subName: 'spare_parts' },
    { rootName: 'technical_visits', subName: 'technical_visits' },
    { rootName: 'real_cases', subName: 'real_cases' }
  ];

  for (const { rootName, subName } of collectionsToMigrate) {
    try {
      const rootCol = collection(dbInstance, rootName);
      const snap = await getDocs(rootCol);
      if (!snap.empty) {
        console.log(`[DataMigration] Migrando ${snap.size} registros de '${rootName}' para 'tenants/${defaultTenantId}/${subName}'...`);
        for (const d of snap.docs) {
          const itemData = d.data();
          const targetTid = itemData.companyId || defaultTenantId;
          const tenantDocRef = doc(dbInstance, 'tenants', targetTid, subName, d.id);
          const tenantDocSnap = await getDoc(tenantDocRef);
          if (!tenantDocSnap.exists()) {
            await setDoc(tenantDocRef, {
              ...itemData,
              companyId: targetTid
            });
          }
        }
      }
    } catch (err) {
      console.warn(`[DataMigration] Aviso durante verificação/migração da coleção ${rootName}:`, err);
    }
  }
}
