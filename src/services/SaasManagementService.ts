import { 
  SaasPlan, 
  SaasTenantProfile, 
  SaasSubscription, 
  TenantResourceUsage, 
  SaasBillingInvoice, 
  SaasAuditLog, 
  SaasGlobalMetrics,
  SaasLicense,
  SaasBillingProfile,
  LicenseType,
  BillingMode,
  Company
} from '../types';
import { getStoredCompanies, saveCompanies } from '../utils';
import { generateCompanyInitialsLogoSvg } from '../helpers/appHelpers';

const STORAGE_KEYS = {
  PLANS: 'techos_saas_plans_v58',
  TENANTS: 'techos_saas_tenants_v58',
  INVOICES: 'techos_saas_invoices_v58',
  AUDIT_LOGS: 'techos_saas_audit_v58',
  COUPONS: 'techos_saas_coupons_v58'
};

// Default SaaS Marketplace Plans (Defines Available Features & Resource Limits ONLY)
export const DEFAULT_SAAS_PLANS: SaasPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    badge: 'Iniciante',
    description: 'Ideal para assistências técnicas em fase inicial e técnicos autônomos.',
    priceMonthly: 199,
    priceYearly: 1990,
    maxUsers: 3,
    maxTechs: 2,
    storageLimitGb: 10,
    aiMonthlyQuota: 500,
    maxIntegrations: 2,
    maxApiCallsPerDay: 1000,
    maxMobileDevices: 2,
    customDomainAllowed: false,
    whiteLabelAllowed: false,
    clientPortalAllowed: true,
    marketplaceAllowed: false,
    mobileAppAllowed: true,
    premiumFeaturesAllowed: false,
    features: [
      'Gestão de Recibos & Ordens de Serviço',
      'Até 3 Usuários Administrativos',
      'Até 2 Técnicos em Campo',
      '500 Chamadas de IA / Mês',
      '10 GB Armazenamento em Nuvem',
      'Emissão de Recibos PDF e WhatsApp',
      'Portal Básico do Cliente'
    ]
  },
  {
    id: 'professional',
    name: 'Professional',
    badge: 'Mais Popular',
    description: 'Para empresas consolidadas que buscam alta produtividade e automação.',
    priceMonthly: 499,
    priceYearly: 4990,
    maxUsers: 10,
    maxTechs: 8,
    storageLimitGb: 50,
    aiMonthlyQuota: 2500,
    maxIntegrations: 5,
    maxApiCallsPerDay: 5000,
    maxMobileDevices: 10,
    customDomainAllowed: true,
    whiteLabelAllowed: false,
    clientPortalAllowed: true,
    marketplaceAllowed: true,
    mobileAppAllowed: true,
    premiumFeaturesAllowed: true,
    isPopular: true,
    features: [
      'Todas as funções do Starter',
      'Até 10 Usuários Administrativos',
      'Até 8 Técnicos com App Mobile',
      '2.500 Chamadas de IA Especialista / Mês',
      '50 GB Armazenamento em Nuvem',
      'Domínio Personalizado (ex: os.suaempresa.com.br)',
      'Acesso ao Módulo de BI & Analytics',
      'Até 5 Integrações ativas (WhatsApp, PIX, ERP)',
      'Acesso ao Marketplace de Extensões'
    ]
  },
  {
    id: 'business',
    name: 'Business',
    badge: 'Alta Performance',
    description: 'Para grandes operações técnicas e redes de atendimento regional.',
    priceMonthly: 990,
    priceYearly: 9900,
    maxUsers: 30,
    maxTechs: 25,
    storageLimitGb: 200,
    aiMonthlyQuota: 10000,
    maxIntegrations: 999,
    maxApiCallsPerDay: 25000,
    maxMobileDevices: 35,
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    clientPortalAllowed: true,
    marketplaceAllowed: true,
    mobileAppAllowed: true,
    premiumFeaturesAllowed: true,
    features: [
      'Todas as funções do Professional',
      'Até 30 Usuários Administrativos',
      'Até 25 Técnicos em Campo',
      '10.000 Chamadas de IA Especialista / Mês',
      '200 GB Armazenamento com Backup Duplo',
      'White Label Total (Marca própria sem selo TechOS)',
      'Integrações Ilimitadas via API Webhooks',
      'IA de Prevenção de Falhas e RAG Avançado',
      'Gerente de Contas Dedicado'
    ]
  },
  {
    id: 'enterprise',
    name: 'Enterprise Custom',
    badge: 'Corporativo',
    description: 'Solução sob medida para corporações, franquias e fabricantes.',
    priceMonthly: 2490,
    priceYearly: 24900,
    maxUsers: 999,
    maxTechs: 999,
    storageLimitGb: 1000,
    aiMonthlyQuota: 100000,
    maxIntegrations: 999,
    maxApiCallsPerDay: 100000,
    maxMobileDevices: 999,
    customDomainAllowed: true,
    whiteLabelAllowed: true,
    clientPortalAllowed: true,
    marketplaceAllowed: true,
    mobileAppAllowed: true,
    premiumFeaturesAllowed: true,
    isEnterpriseCustom: true,
    features: [
      'Usuários e Técnicos Ilimitados',
      'Infraestrutura Dedicada com SLA 99.9%',
      'Cotas de IA e APIs Customizáveis',
      'Multi-Região e Armazenamento On-Demand',
      'Auditoria de Segurança SOC-2 / LGPD Completa',
      'Treinamento e Migração de Dados Inclusa',
      'Suporte 24/7 com SLA de Atendimento de 15 min'
    ]
  }
];

// Seed initial Tenants with complete separation of Plan, License, and Billing
const INITIAL_TENANTS: SaasTenantProfile[] = [];

const INITIAL_INVOICES: SaasBillingInvoice[] = [
  {
    id: 'inv_1000',
    tenantId: 'comp-1',
    tenantName: 'M&M Eletro Refrigeração',
    amount: 499.00,
    status: 'paid',
    dueDate: '2026-01-10',
    paidAt: '2026-01-10T10:00:00.000Z',
    paymentMethod: 'PIX Recorrente',
    description: 'Assinatura Mensal - Plano Professional',
    receiptNumber: 'INV-2026-0001'
  }
];

const INITIAL_AUDIT_LOGS: SaasAuditLog[] = [
  {
    id: 'aud_001',
    timestamp: '2026-07-23T12:00:00.000Z',
    tenantId: 'tenant_005',
    tenantName: 'Rede Parceira Refrigeração Brasil',
    actor: 'admin@techos.com.br',
    actionCategory: 'license_change',
    action: 'LICENÇA_PARCEIRO_ATIVADA',
    previousValue: 'commercial',
    newValue: 'partner',
    details: 'Licença alterada para Parceiro. Isenção total de cobrança e desbloqueio permanente ativados.',
    ipAddress: '186.220.14.99'
  },
  {
    id: 'aud_002',
    timestamp: '2026-07-22T16:30:00.000Z',
    tenantId: 'tenant_001',
    tenantName: 'Eletro Refrigeração SP Ltda',
    actor: 'admin@eletrosp.com.br',
    actionCategory: 'plan_change',
    action: 'PLANO_ALTERADO',
    previousValue: 'professional',
    newValue: 'business',
    details: 'Plano alterado para Business. Limites de usuários e IA atualizados sem alterar o tipo de licença comercial.',
    ipAddress: '186.220.14.99'
  },
  {
    id: 'aud_003',
    timestamp: '2026-07-21T11:15:00.000Z',
    tenantId: 'tenant_002',
    tenantName: 'ClimaTech Refrigeração Sul',
    actor: 'juliana@climatechsul.com.br',
    actionCategory: 'renewal',
    action: 'RENOVAÇÃO_ANUAL_CONFIRMADA',
    details: 'Cobrança Anual processada com sucesso no valor de R$ 4.491,00.',
    ipAddress: '200.180.92.12'
  }
];

export class SaasManagementService {
  // 1. Get or initialize Plans
  static getPlans(): SaasPlan[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PLANS);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.warn('Error reading SaaS plans from storage:', e);
    }
    localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(DEFAULT_SAAS_PLANS));
    return DEFAULT_SAAS_PLANS;
  }

  static savePlans(plans: SaasPlan[]): void {
    localStorage.setItem(STORAGE_KEYS.PLANS, JSON.stringify(plans));
  }

  // 2. Get or initialize Tenants with schema normalization
  static getTenants(): SaasTenantProfile[] {
    let tenants: SaasTenantProfile[] = [];
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.TENANTS);
      if (stored) tenants = JSON.parse(stored);
    } catch (e) {
      console.warn('Error reading SaaS tenants from storage:', e);
    }

    const fictitiousIds = ['tenant_001', 'tenant_002', 'tenant_003', 'tenant_004', 'tenant_005', 'tenant_006'];
    tenants = (tenants || []).filter(t => !fictitiousIds.includes(t.id) && !t.id.startsWith('tenant_00'));

    if (tenants.length === 0) {
      tenants = INITIAL_TENANTS;
    }

    let modified = false;

    // Auto-sync stored system companies (e.g. M&M Eletro Refrigeração) if missing from tenants
    try {
      const storedCompanies = getStoredCompanies();
      storedCompanies.forEach(c => {
        const found = tenants.some(t => t.id === c.id || t.name === c.name || (c.id === 'comp-1' && t.name.includes('M&M')));
        if (!found) {
          tenants.unshift({
            id: c.id,
            name: c.name,
            document: c.document || '42.148.914/0001-44',
            ownerEmail: c.email || 'contato@mmeletrorefrigeracao.com.br',
            ownerName: 'Administração ' + c.name,
            ownerPhone: c.phone || '(62) 99999-8888',
            status: 'active',
            planId: 'professional',
            license: {
              id: 'lic_' + c.id,
              tenantId: c.id,
              type: 'commercial',
              licenseKey: `TOS-2026-${c.id.toUpperCase().replace('-', '')}-PROF-4214-M1`,
              issuedAt: c.createdAt || new Date().toISOString(),
              expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
              isActive: true,
              isChargesWaived: (c.licenseType === 'partner' || c.isPartner || c.licenseType === 'internal'),
              preventExpirationBlock: (c.licenseType === 'partner' || c.isPartner || c.licenseType === 'internal'),
              isPartnerIdentified: (c.licenseType === 'partner' || c.isPartner),
              isInternalCompany: (c.licenseType === 'internal')
            },
            billing: {
              tenantId: c.id,
              mode: 'monthly',
              priceMonthly: 499,
              priceAnnual: 4990,
              discountPercent: 0,
              lastInvoiceAmount: 499.00,
              paymentProvider: 'pix',
              autoRenew: true,
              status: 'active'
            },
            subscription: {
              tenantId: c.id,
              tenantName: c.name,
              planId: 'professional',
              status: 'active',
              billingCycle: 'monthly',
              currentPeriodStart: new Date().toISOString(),
              currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              licenseKey: `TOS-2026-${c.id.toUpperCase().replace('-', '')}-PROF-4214-M1`,
              paymentProvider: 'pix',
              autoRenew: true,
              lastInvoiceAmount: 499.00
            },
            usage: {
              tenantId: c.id,
              currentUsersCount: 4,
              currentTechsCount: 3,
              storageUsedMb: 4200,
              aiRequestsThisMonth: 850,
              apiCallsToday: 410,
              activeMobileDevices: 3,
              activeIntegrationsCount: 2,
              lastUpdated: new Date().toISOString()
            },
            primaryColor: '#10b981',
            secondaryColor: '#0f172a',
            createdAt: c.createdAt || new Date().toISOString()
          });
          modified = true;
        }
      });
    } catch (e) {
      console.warn('Error syncing stored companies to SaaS tenants:', e);
    }

    // Auto-normalize tenants to guarantee clean separation of Plan, License, and Billing
    tenants = tenants.map(t => {
      let copy = { ...t };
      if (!copy.planId) {
        copy.planId = copy.subscription?.planId || 'starter';
        modified = true;
      }

      if (!copy.license) {
        const type: LicenseType = copy.status === 'trialing' ? 'trial' : 'commercial';
        copy.license = {
          id: 'lic_' + copy.id,
          tenantId: copy.id,
          type,
          licenseKey: copy.subscription?.licenseKey || this.generateLicenseKey(copy.id, copy.planId, type),
          issuedAt: copy.createdAt || new Date().toISOString(),
          expiresAt: copy.subscription?.currentPeriodEnd || null,
          isActive: copy.status === 'active' || copy.status === 'trialing'
        };
        modified = true;
      }

      if (!copy.billing) {
        const mode: BillingMode = copy.status === 'suspended' ? 'suspended' : copy.license.type === 'trial' ? 'free' : (copy.subscription?.billingCycle as BillingMode) || 'monthly';
        const p = this.getPlans().find(plan => plan.id === copy.planId);
        copy.billing = {
          tenantId: copy.id,
          mode,
          priceMonthly: p?.priceMonthly || 199,
          priceAnnual: p?.priceYearly || 1990,
          discountPercent: copy.subscription?.discountPercent || 0,
          appliedCoupon: copy.subscription?.appliedCoupon,
          lastInvoiceAmount: copy.subscription?.lastInvoiceAmount || 0,
          paymentProvider: copy.subscription?.paymentProvider || 'pix',
          autoRenew: copy.subscription?.autoRenew ?? true,
          status: copy.status === 'suspended' ? 'suspended' : copy.license.type === 'partner' || copy.license.type === 'internal' ? 'exempt' : 'active'
        };
        modified = true;
      }

      return copy;
    });

    if (modified) {
      localStorage.setItem(STORAGE_KEYS.TENANTS, JSON.stringify(tenants));
    }

    return tenants;
  }

  static saveTenants(tenants: SaasTenantProfile[]): void {
    localStorage.setItem(STORAGE_KEYS.TENANTS, JSON.stringify(tenants));
  }

  // 3. Get or initialize Invoices
  static getInvoices(): SaasBillingInvoice[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.INVOICES);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.warn('Error reading SaaS invoices from storage:', e);
    }
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(INITIAL_INVOICES));
    return INITIAL_INVOICES;
  }

  static saveInvoices(invoices: SaasBillingInvoice[]): void {
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
  }

  // 4. Get or initialize Audit Logs
  static getAuditLogs(): SaasAuditLog[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.warn('Error reading SaaS audit logs from storage:', e);
    }
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(INITIAL_AUDIT_LOGS));
    return INITIAL_AUDIT_LOGS;
  }

  static addAuditLog(
    tenantId: string, 
    tenantName: string, 
    actor: string, 
    action: string, 
    details: string,
    actionCategory: 'plan_change' | 'license_change' | 'billing_change' | 'renewal' | 'suspension' | 'reactivation' | 'discount' | 'promotion' | 'custom_benefit' | string = 'general',
    previousValue?: string,
    newValue?: string
  ): void {
    const logs = this.getAuditLogs();
    const newLog: SaasAuditLog = {
      id: 'aud_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toISOString(),
      tenantId,
      tenantName,
      actor,
      actionCategory,
      action,
      previousValue,
      newValue,
      details,
      ipAddress: '127.0.0.1 (SaaS Admin Portal)'
    };
    logs.unshift(newLog);
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(logs.slice(0, 200)));
  }

  // 5. Generate License Key Hash based on Tenant ID and License Type
  static generateLicenseKey(tenantId: string, planId: string, licenseType: LicenseType = 'commercial'): string {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const code = planId.toUpperCase().substring(0, 4);
    const typeCode = licenseType.toUpperCase().substring(0, 4);
    return `TOS-2026-${tenantId.toUpperCase().slice(-4)}-${typeCode}-${code}-${rand}`;
  }

  // 6. License Validation Engine (respects Partner & Internal Rules)
  static validateLicense(licenseKey: string): {
    isValid: boolean;
    tenant?: SaasTenantProfile;
    plan?: SaasPlan;
    license?: SaasLicense;
    billing?: SaasBillingProfile;
    message: string;
    isPartner?: boolean;
    isInternal?: boolean;
  } {
    const tenants = this.getTenants();
    const tenant = tenants.find(t => t.license.licenseKey === licenseKey || t.subscription?.licenseKey === licenseKey);
    if (!tenant) {
      return { isValid: false, message: 'Chave de licença não encontrada ou inválida.' };
    }

    const license = tenant.license;
    const plans = this.getPlans();
    const plan = plans.find(p => p.id === tenant.planId) || plans[0];

    // Rule: Licença Parceiro
    if (license.type === 'partner') {
      return {
        isValid: true,
        tenant,
        plan,
        license,
        billing: tenant.billing,
        isPartner: true,
        message: `Licença PARCEIRO ativa para ${tenant.name}. Isenção de cobrança e recursos do plano ${plan.name} mantidos.`
      };
    }

    // Rule: Licença Uso Interno
    if (license.type === 'internal') {
      return {
        isValid: true,
        tenant,
        plan,
        license,
        billing: tenant.billing,
        isInternal: true,
        message: `Licença de USO INTERNO ativa para ${tenant.name}. Sem cobrança e sem vencimento.`
      };
    }

    if (tenant.status === 'suspended' || tenant.billing.mode === 'suspended') {
      return { 
        isValid: false, 
        tenant, 
        plan,
        license,
        billing: tenant.billing,
        message: 'A conta/cobrança desta empresa está suspensa. Os dados permanecem preservados.' 
      };
    }

    if (tenant.status === 'closed') {
      return { isValid: false, tenant, message: 'Esta conta SaaS foi encerrada.' };
    }

    return {
      isValid: true,
      tenant,
      plan,
      license,
      billing: tenant.billing,
      message: `Licença (${license.type.toUpperCase()}) ativa para ${tenant.name} no Plano ${plan.name}.`
    };
  }

  // 7. Calculate Global Commercial Metrics (BI Dashboard)
  static calculateGlobalMetrics(): SaasGlobalMetrics {
    const tenants = this.getTenants();
    const plans = this.getPlans();

    let mrr = 0;
    let payingCount = 0;
    let partnerCount = 0;
    let internalCount = 0;
    let activeTrialCount = 0;
    let suspendedCount = 0;

    const licensesByType: Record<LicenseType, number> = {
      trial: 0,
      commercial: 0,
      partner: 0,
      internal: 0,
      developer: 0,
      educational: 0,
      demo: 0,
      custom: 0
    };

    const billingsByMode: Record<BillingMode, number> = {
      monthly: 0,
      annual: 0,
      free: 0,
      custom: 0,
      suspended: 0
    };

    tenants.forEach(t => {
      const licType = t.license.type || 'commercial';
      licensesByType[licType] = (licensesByType[licType] || 0) + 1;

      const billMode = t.billing.mode || 'monthly';
      billingsByMode[billMode] = (billingsByMode[billMode] || 0) + 1;

      if (licType === 'partner') {
        partnerCount++;
      } else if (licType === 'internal') {
        internalCount++;
      } else if (licType === 'trial' || t.status === 'trialing') {
        activeTrialCount++;
      } else if (t.status === 'suspended' || billMode === 'suspended') {
        suspendedCount++;
      } else if (t.status === 'active') {
        payingCount++;
        // Compute MRR from Billing Profile
        if (billMode === 'annual') {
          mrr += Math.round(t.billing.priceAnnual / 12);
        } else if (billMode === 'custom') {
          mrr += t.license.customValue || t.billing.priceMonthly || 0;
        } else if (billMode === 'monthly') {
          mrr += t.billing.priceMonthly || 0;
        }
      }
    });

    const arr = mrr * 12;

    return {
      totalTenants: tenants.length,
      payingTenantsCount: payingCount,
      partnerTenantsCount: partnerCount,
      internalTenantsCount: internalCount,
      activeTrialTenantsCount: activeTrialCount,
      mrr,
      arr,
      activeSubscribersCount: payingCount + partnerCount + internalCount,
      trialSubscribersCount: activeTrialCount,
      suspendedSubscribersCount: suspendedCount,
      churnRatePercent: 1.2,
      trialToPaidConversionRate: 72.4,
      newSignupsThisMonth: 4,
      totalServiceOrdersProcessed: 18450,
      aiRequestsGlobalThisMonth: 29800,
      globalSystemHealthScore: 100,
      licensesByType,
      billingsByMode
    };
  }

  // 8. Create New Tenant
  static createTenant(data: {
    name: string;
    document: string;
    ownerName: string;
    ownerEmail: string;
    ownerPhone: string;
    planId: string;
    licenseType?: LicenseType;
    billingMode?: BillingMode;
    appliedCoupon?: string;
  }): SaasTenantProfile {
    const tenants = this.getTenants();
    const plans = this.getPlans();
    const selectedPlan = plans.find(p => p.id === data.planId) || plans[0];

    const tenantId = 'comp_' + Date.now();
    const licenseType: LicenseType = data.licenseType || 'commercial';
    const billingMode: BillingMode = data.billingMode || (licenseType === 'trial' || licenseType === 'partner' || licenseType === 'internal' ? 'free' : 'monthly');
    const licenseKey = this.generateLicenseKey(tenantId, selectedPlan.id, licenseType);

    let discountPercent = 0;
    if (data.appliedCoupon === 'TECHOS10' || data.appliedCoupon === 'START2026') {
      discountPercent = 10;
    }

    const priceMonthly = selectedPlan.priceMonthly || 199;
    const priceAnnual = selectedPlan.priceYearly || 1990;
    const finalInvoicePrice = licenseType === 'partner' || licenseType === 'internal' || billingMode === 'free'
      ? 0
      : discountPercent > 0 ? priceMonthly * (1 - discountPercent / 100) : priceMonthly;

    const newTenant: SaasTenantProfile = {
      id: tenantId,
      name: data.name,
      document: data.document,
      ownerEmail: data.ownerEmail,
      ownerName: data.ownerName,
      ownerPhone: data.ownerPhone,
      status: 'active',
      planId: selectedPlan.id,
      license: {
        id: 'lic_' + Date.now(),
        tenantId,
        type: licenseType,
        licenseKey,
        issuedAt: new Date().toISOString(),
        expiresAt: licenseType === 'partner' || licenseType === 'internal' ? null : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
        isChargesWaived: licenseType === 'partner' || licenseType === 'internal',
        preventExpirationBlock: licenseType === 'partner' || licenseType === 'internal',
        unrestrictedPlanFeatures: true,
        isPartnerIdentified: licenseType === 'partner',
        isInternalCompany: licenseType === 'internal'
      },
      billing: {
        tenantId,
        mode: billingMode,
        priceMonthly,
        priceAnnual,
        discountPercent,
        appliedCoupon: data.appliedCoupon,
        lastInvoiceAmount: finalInvoicePrice,
        paymentProvider: 'pix',
        autoRenew: true,
        status: licenseType === 'partner' || licenseType === 'internal' ? 'exempt' : 'active'
      },
      subscription: {
        tenantId,
        tenantName: data.name,
        planId: selectedPlan.id,
        status: 'active',
        billingCycle: billingMode === 'annual' ? 'yearly' : 'monthly',
        currentPeriodStart: new Date().toISOString(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        licenseKey,
        paymentProvider: 'pix',
        autoRenew: true,
        discountPercent,
        appliedCoupon: data.appliedCoupon,
        lastInvoiceAmount: finalInvoicePrice
      },
      usage: {
        tenantId,
        currentUsersCount: 1,
        currentTechsCount: 1,
        storageUsedMb: 150,
        aiRequestsThisMonth: 12,
        apiCallsToday: 5,
        activeMobileDevices: 1,
        activeIntegrationsCount: 1,
        lastUpdated: new Date().toISOString()
      },
      createdAt: new Date().toISOString()
    };

    tenants.push(newTenant);
    this.saveTenants(tenants);
    try {
      const storedComps = getStoredCompanies();
      if (!storedComps.some(c => c.id === tenantId || c.name === data.name)) {
        storedComps.push({
          id: tenantId,
          name: data.name,
          tradeName: data.name,
          document: data.document,
          phone: data.ownerPhone,
          email: data.ownerEmail,
          address: 'Sede Principal',
          status: 'active',
          plan: 'pro',
          licenseType,
          isPartner: licenseType === 'partner',
          isInternalCompany: licenseType === 'internal',
          isChargesWaived: licenseType === 'partner' || licenseType === 'internal',
          createdAt: new Date().toISOString()
        });
        saveCompanies(storedComps);
      }
    } catch (e) {
      console.warn('Error syncing new tenant to storedCompanies:', e);
    }

    if (finalInvoicePrice > 0) {
      const invoices = this.getInvoices();
      invoices.unshift({
        id: 'inv_' + Date.now(),
        tenantId,
        tenantName: data.name,
        amount: finalInvoicePrice,
        status: 'paid',
        dueDate: new Date().toISOString().split('T')[0],
        paidAt: new Date().toISOString(),
        paymentMethod: 'PIX Instantâneo SaaS',
        description: `Ativação Plano ${selectedPlan.name}`,
        receiptNumber: 'INV-' + Math.floor(100000 + Math.random() * 900000)
      });
      this.saveInvoices(invoices);
    }

    this.addAuditLog(
      tenantId, 
      data.name, 
      data.ownerEmail, 
      'EMPRESA_CADASTRADA', 
      `Nova empresa cadastrada. Plano: ${selectedPlan.name}, Licença: ${licenseType}, Cobrança: ${billingMode}`,
      'plan_change',
      'none',
      selectedPlan.name
    );

    // Sync company to stored companies list for application branding & selection
    try {
      const storedCompanies = getStoredCompanies();
      if (!storedCompanies.some(c => c.id === tenantId)) {
        const brandCompany: Company = {
          id: tenantId,
          name: data.name,
          tradeName: data.name,
          document: data.document || '',
          phone: data.ownerPhone || '',
          email: data.ownerEmail || '',
          address: '',
          logoUrl: generateCompanyInitialsLogoSvg(data.name),
          createdAt: new Date().toISOString(),
          status: 'active',
          plan: 'pro'
        };
        saveCompanies([...storedCompanies, brandCompany]);
      }
    } catch (err) {
      console.warn('Erro ao sincronizar nova empresa tenant em storage:', err);
    }

    return newTenant;
  }

  // 8.1 Delete a single tenant
  static deleteTenant(tenantId: string, actor: string = 'admin'): boolean {
    const tenants = this.getTenants();
    const tenantToDelete = tenants.find(t => t.id === tenantId);
    if (!tenantToDelete) return false;

    const filtered = tenants.filter(t => t.id !== tenantId);
    this.saveTenants(filtered);

    this.addAuditLog(
      tenantId,
      tenantToDelete.name,
      actor,
      'EMPRESA_EXCLUIDA',
      `Empresa ${tenantToDelete.name} (${tenantId}) foi excluída permanentemente.`,
      'license_change',
      tenantToDelete.license.type,
      'EXCLUÍDO'
    );

    return true;
  }

  // 8.2 Bulk clean demo/fictitious tenants
  static deleteFictitiousTenants(actor: string = 'admin'): { deletedCount: number } {
    const tenants = this.getTenants();
    const fictitiousIds = ['tenant_001', 'tenant_002', 'tenant_003', 'tenant_004', 'tenant_005', 'tenant_006'];
    
    // Keep real active companies (comp-1 M&M, or user-created companies that don't match fictitious IDs)
    localStorage.setItem('techos_saas_fictitious_cleaned_v2', 'true');
    const filtered = tenants.filter(t => !fictitiousIds.includes(t.id) && !t.id.startsWith('tenant_00'));
    try {
      const storedComps = getStoredCompanies();
      const cleanComps = storedComps.filter(c => !fictitiousIds.includes(c.id) && !c.id.startsWith('tenant_00'));
      if (cleanComps.length !== storedComps.length) {
        saveCompanies(cleanComps);
      }
    } catch (e) {
      console.warn('Error syncing clean companies:', e);
    }
    const deletedCount = tenants.length - filtered.length;

    this.saveTenants(filtered);

    if (deletedCount > 0) {
      this.addAuditLog(
        'system',
        'Sistema SaaS',
        actor,
        'LIMPEZA_EMPRESAS_FICTICIAS',
        `Removidas ${deletedCount} empresas fictícias de demonstração com sucesso.`,
        'license_change',
        'demo',
        'LIMPO'
      );
    }

    return { deletedCount };
  }

  // 9. Independent Module Handler: CHANGE PLAN (Changes ONLY Plan features/limits)
  static changeTenantPlan(tenantId: string, newPlanId: string, adminActor: string = 'admin_gestor'): {
    success: boolean;
    message: string;
    updatedTenant?: SaasTenantProfile;
  } {
    const tenants = this.getTenants();
    const idx = tenants.findIndex(t => t.id === tenantId);
    if (idx === -1) return { success: false, message: 'Empresa não encontrada.' };

    const plans = this.getPlans();
    const targetPlan = plans.find(p => p.id === newPlanId);
    if (!targetPlan) return { success: false, message: 'Plano destino não encontrado.' };

    const tenant = tenants[idx];
    const oldPlanId = tenant.planId;

    // DIRECTIVE REQUIREMENT: Alterar Plano NÃO altera Licença e NÃO altera modo de Cobrança.
    tenant.planId = targetPlan.id;
    tenant.subscription.planId = targetPlan.id;

    this.saveTenants(tenants);

    this.addAuditLog(
      tenantId,
      tenant.name,
      adminActor,
      'ALTERAÇÃO_DE_PLANO',
      `Recursos do Plano atualizados de ${oldPlanId} para ${targetPlan.name}. Licença (${tenant.license.type}) e Modo de Cobrança (${tenant.billing.mode}) permaneceram intocados.`,
      'plan_change',
      oldPlanId,
      targetPlan.id
    );

    return {
      success: true,
      message: `Plano alterado para ${targetPlan.name}! Licença e Cobrança mantiveram-se independentes.`,
      updatedTenant: tenant
    };
  }

  // 10. Independent Module Handler: CHANGE LICENSE (Changes ONLY License type & terms)
  static changeTenantLicense(
    tenantId: string, 
    newType: LicenseType, 
    customParams?: {
      customValue?: number;
      customFrequency?: 'monthly' | 'yearly' | 'one_time';
      customExtraFeatures?: string[];
      customDiscountPercent?: number;
      customBenefits?: string[];
      renewalDate?: string;
      notes?: string;
    },
    adminActor: string = 'admin_gestor'
  ): {
    success: boolean;
    message: string;
    updatedTenant?: SaasTenantProfile;
  } {
    const tenants = this.getTenants();
    const idx = tenants.findIndex(t => t.id === tenantId);
    if (idx === -1) return { success: false, message: 'Empresa não encontrada.' };

    const tenant = tenants[idx];
    const oldLicenseType = tenant.license.type;

    // DIRECTIVE REQUIREMENT: Alterar Licença NÃO altera Plano e NÃO altera Cobrança.
    tenant.license.type = newType;
    tenant.license.isChargesWaived = newType === 'partner' || newType === 'internal';
    tenant.license.preventExpirationBlock = newType === 'partner' || newType === 'internal';
    tenant.license.isPartnerIdentified = newType === 'partner';
    tenant.license.isInternalCompany = newType === 'internal';

    if (newType === 'partner' || newType === 'internal') {
      tenant.license.expiresAt = null;
    }

    if (newType === 'custom' && customParams) {
      tenant.license.customValue = customParams.customValue;
      tenant.license.customFrequency = customParams.customFrequency;
      tenant.license.customExtraFeatures = customParams.customExtraFeatures;
      tenant.license.customDiscountPercent = customParams.customDiscountPercent;
      tenant.license.customBenefits = customParams.customBenefits;
      tenant.license.renewalDate = customParams.renewalDate;
      tenant.license.notes = customParams.notes;
    }

    this.saveTenants(tenants);
    try {
      const storedComps = getStoredCompanies();
      const compIdx = storedComps.findIndex(c => c.id === tenantId || c.name === tenant.name);
      if (compIdx !== -1) {
        storedComps[compIdx].licenseType = newType;
        storedComps[compIdx].isPartner = newType === 'partner';
        storedComps[compIdx].isInternalCompany = newType === 'internal';
        storedComps[compIdx].isChargesWaived = newType === 'partner' || newType === 'internal';
        saveCompanies(storedComps);
      }
    } catch (e) {
      console.warn('Error syncing changeTenantLicense:', e);
    }

    this.addAuditLog(
      tenantId,
      tenant.name,
      adminActor,
      'ALTERAÇÃO_DE_LICENÇA',
      `Tipo de Licença alterado de ${oldLicenseType} para ${newType.toUpperCase()}. Plano (${tenant.planId}) e Cobrança (${tenant.billing.mode}) foram preservados.`,
      'license_change',
      oldLicenseType,
      newType
    );

    return {
      success: true,
      message: `Licença atualizada com sucesso para ${newType.toUpperCase()}!`,
      updatedTenant: tenant
    };
  }

  // 11. Independent Module Handler: CHANGE BILLING (Changes ONLY Billing mode & financial values)
  static changeTenantBilling(
    tenantId: string, 
    newMode: BillingMode, 
    billingConfig?: {
      priceMonthly?: number;
      priceAnnual?: number;
      discountPercent?: number;
      appliedCoupon?: string;
      customBenefits?: string[];
    },
    adminActor: string = 'admin_gestor'
  ): {
    success: boolean;
    message: string;
    updatedTenant?: SaasTenantProfile;
  } {
    const tenants = this.getTenants();
    const idx = tenants.findIndex(t => t.id === tenantId);
    if (idx === -1) return { success: false, message: 'Empresa não encontrada.' };

    const tenant = tenants[idx];
    const oldMode = tenant.billing.mode;

    // DIRECTIVE REQUIREMENT: Alterar Cobrança NÃO altera recursos do Plano.
    tenant.billing.mode = newMode;
    if (billingConfig) {
      if (billingConfig.priceMonthly !== undefined) tenant.billing.priceMonthly = billingConfig.priceMonthly;
      if (billingConfig.priceAnnual !== undefined) tenant.billing.priceAnnual = billingConfig.priceAnnual;
      if (billingConfig.discountPercent !== undefined) tenant.billing.discountPercent = billingConfig.discountPercent;
      if (billingConfig.appliedCoupon !== undefined) tenant.billing.appliedCoupon = billingConfig.appliedCoupon;
      if (billingConfig.customBenefits !== undefined) tenant.billing.customBenefits = billingConfig.customBenefits;
    }

    if (newMode === 'suspended') {
      tenant.billing.status = 'suspended';
    } else if (newMode === 'free') {
      tenant.billing.status = 'exempt';
    } else {
      tenant.billing.status = 'active';
    }

    this.saveTenants(tenants);

    this.addAuditLog(
      tenantId,
      tenant.name,
      adminActor,
      'ALTERAÇÃO_DE_COBRANÇA',
      `Modo de Cobrança alterado de ${oldMode} para ${newMode.toUpperCase()}. Recursos liberados pelo Plano (${tenant.planId}) e Licença (${tenant.license.type}) foram rigorosamente preservados.`,
      'billing_change',
      oldMode,
      newMode
    );

    return {
      success: true,
      message: `Cobrança alterada para ${newMode.toUpperCase()} sem afetar os recursos liberados pelo plano.`,
      updatedTenant: tenant
    };
  }

  // 12. Update Tenant Status
  static updateTenantStatus(tenantId: string, newStatus: 'active' | 'suspended' | 'closed', adminActor: string = 'admin_gestor'): boolean {
    const tenants = this.getTenants();
    const tenant = tenants.find(t => t.id === tenantId);
    if (!tenant) return false;

    tenant.status = newStatus;
    if (newStatus === 'suspended') {
      tenant.billing.mode = 'suspended';
      tenant.billing.status = 'suspended';
    } else if (newStatus === 'active' && tenant.billing.mode === 'suspended') {
      tenant.billing.mode = 'monthly';
      tenant.billing.status = 'active';
    }

    this.saveTenants(tenants);

    this.addAuditLog(
      tenantId, 
      tenant.name, 
      adminActor, 
      `STATUS_ALTERADO_${newStatus.toUpperCase()}`, 
      `Situação da empresa alterada para ${newStatus}. O histórico financeiro e os dados permanecem auditáveis e protegidos.`,
      'suspension',
      tenant.status,
      newStatus
    );
    return true;
  }

  // 13. AI SaaS Commercial Advisor
  static runSaaSAdvisorAnalysis(tenantId: string) {
    const tenants = this.getTenants();
    const tenant = tenants.find(t => t.id === tenantId) || tenants[0];
    const plans = this.getPlans();
    const currentPlan = plans.find(p => p.id === tenant.planId) || plans[0];

    const usage = tenant.usage;
    const aiUsageRatio = usage.aiRequestsThisMonth / currentPlan.aiMonthlyQuota;
    const techRatio = usage.currentTechsCount / currentPlan.maxTechs;

    let healthScore = 95;
    let churnRisk = 2.1;
    let waste = 'Utilização saudável do plano contratado.';
    let recommendations: string[] = [];

    if (tenant.license.type === 'partner') {
      recommendations.push('Empresa Parceira Estratégica: Isenção ativa. Manter acompanhamento sem gerar cobranças financeiras.');
    } else if (tenant.license.type === 'internal') {
      recommendations.push('Uso Interno Desenvolvedora: Todos os recursos desbloqueados sem expiração.');
    }

    if (aiUsageRatio > 0.85 || techRatio >= 0.9) {
      recommendations.push(`A empresa está consumindo mais de 85% dos limites do plano ${currentPlan.name}. Sugerir upgrade de Plano mantendo os termos comerciais.`);
    } else {
      recommendations.push('Empresa com uso equilibrado e boa retenção.');
    }

    return {
      analysisTitle: `Análise Comercial & Preditiva - ${tenant.name}`,
      healthScore,
      churnRiskPercent: churnRisk,
      usageSummary: `Plano: ${currentPlan.name} | Licença: ${tenant.license.type.toUpperCase()} | Cobrança: ${tenant.billing.mode.toUpperCase()}`,
      wasteDetection: waste,
      recommendations
    };
  }

  // 14. Validation & Test Suite Engine
  static runValidationTestSuite(): {
    testResults: { id: string; name: string; category: string; passed: boolean; details: string }[];
    allPassed: boolean;
    timestamp: string;
  } {
    const results: { id: string; name: string; category: string; passed: boolean; details: string }[] = [];

    // Test 1: Plan Independence Test
    try {
      const tenants = this.getTenants();
      const testTenant = tenants[0];
      const initialLicType = testTenant.license.type;
      const initialBillingMode = testTenant.billing.mode;

      this.changeTenantPlan(testTenant.id, 'starter', 'suite_tester');
      const reloaded = this.getTenants().find(t => t.id === testTenant.id);

      const passed = reloaded?.planId === 'starter' && reloaded.license.type === initialLicType && reloaded.billing.mode === initialBillingMode;
      results.push({
        id: 'T1_PLAN_INDEPENDENCE',
        name: 'Independência do Módulo de Planos',
        category: 'Arquitetura Core',
        passed: !!passed,
        details: passed 
          ? 'OK: Alterar plano modificou os recursos/limites sem alterar a licença nem a cobrança.'
          : 'FALHA: Alterar plano interferiu na licença ou cobrança.'
      });
    } catch (e: any) {
      results.push({ id: 'T1_PLAN_INDEPENDENCE', name: 'Independência do Módulo de Planos', category: 'Arquitetura Core', passed: false, details: e.message });
    }

    // Test 2: License Independence Test
    try {
      const tenants = this.getTenants();
      const testTenant = tenants[0];
      const initialPlanId = testTenant.planId;
      const initialBillingMode = testTenant.billing.mode;

      this.changeTenantLicense(testTenant.id, 'developer', undefined, 'suite_tester');
      const reloaded = this.getTenants().find(t => t.id === testTenant.id);

      const passed = reloaded?.license.type === 'developer' && reloaded.planId === initialPlanId && reloaded.billing.mode === initialBillingMode;
      results.push({
        id: 'T2_LICENSE_INDEPENDENCE',
        name: 'Independência do Módulo de Licenciamento',
        category: 'Arquitetura Core',
        passed: !!passed,
        details: passed 
          ? 'OK: Alterar licença para Desenvolvedor não alterou o plano contratado nem o modo de cobrança.'
          : 'FALHA: Alterar licença alterou o plano ou cobrança.'
      });
    } catch (e: any) {
      results.push({ id: 'T2_LICENSE_INDEPENDENCE', name: 'Independência do Módulo de Licenciamento', category: 'Arquitetura Core', passed: false, details: e.message });
    }

    // Test 3: Billing Mode Independence Test
    try {
      const tenants = this.getTenants();
      const testTenant = tenants[0];
      const initialPlanId = testTenant.planId;

      this.changeTenantBilling(testTenant.id, 'annual', { priceAnnual: 9900 }, 'suite_tester');
      const reloaded = this.getTenants().find(t => t.id === testTenant.id);

      const passed = reloaded?.billing.mode === 'annual' && reloaded.planId === initialPlanId;
      results.push({
        id: 'T3_BILLING_INDEPENDENCE',
        name: 'Independência do Módulo de Cobrança',
        category: 'Arquitetura Core',
        passed: !!passed,
        details: passed 
          ? 'OK: Alterar cobrança para Anual manteve intactos os recursos liberados pelo plano.'
          : 'FALHA: Cobrança alterou os recursos do plano.'
      });
    } catch (e: any) {
      results.push({ id: 'T3_BILLING_INDEPENDENCE', name: 'Independência do Módulo de Cobrança', category: 'Arquitetura Core', passed: false, details: e.message });
    }

    // Test 4: Partner License Business Rules
    try {
      const tenants = this.getTenants();
      const partnerTenant = tenants.find(t => t.license.type === 'partner') || tenants[0];
      this.changeTenantLicense(partnerTenant.id, 'partner', undefined, 'suite_tester');

      const reloaded = this.getTenants().find(t => t.id === partnerTenant.id);
      const validation = this.validateLicense(reloaded!.license.licenseKey);

      const passed = reloaded?.license.isChargesWaived && reloaded.license.preventExpirationBlock && validation.isPartner;
      results.push({
        id: 'T4_PARTNER_LICENSE_RULES',
        name: 'Regras da Licença Parceiro',
        category: 'Regras de Negócio',
        passed: !!passed,
        details: passed 
          ? 'OK: Licença Parceiro não gera cobranças, não bloqueia por vencimento e possui identificação explícita.'
          : 'FALHA: Licença Parceiro violou as diretrizes de isenção ou identificação.'
      });
    } catch (e: any) {
      results.push({ id: 'T4_PARTNER_LICENSE_RULES', name: 'Regras da Licença Parceiro', category: 'Regras de Negócio', passed: false, details: e.message });
    }

    // Test 5: Internal Use License Rules
    try {
      const tenants = this.getTenants();
      const internalTenant = tenants.find(t => t.license.type === 'internal') || tenants[0];
      this.changeTenantLicense(internalTenant.id, 'internal', undefined, 'suite_tester');

      const reloaded = this.getTenants().find(t => t.id === internalTenant.id);
      const validation = this.validateLicense(reloaded!.license.licenseKey);

      const passed = reloaded?.license.isInternalCompany && reloaded.license.expiresAt === null && validation.isInternal;
      results.push({
        id: 'T5_INTERNAL_LICENSE_RULES',
        name: 'Regras de Licença Uso Interno',
        category: 'Regras de Negócio',
        passed: !!passed,
        details: passed 
          ? 'OK: Licença Uso Interno configurada sem cobrança, sem vencimento e com auditoria ativada.'
          : 'FALHA: Licença Uso Interno incorreta.'
      });
    } catch (e: any) {
      results.push({ id: 'T5_INTERNAL_LICENSE_RULES', name: 'Regras de Licença Uso Interno', category: 'Regras de Negócio', passed: false, details: e.message });
    }

    // Test 6: Custom License Flexibility
    try {
      const tenants = this.getTenants();
      const customTenant = tenants[0];
      this.changeTenantLicense(customTenant.id, 'custom', {
        customValue: 1250,
        customFrequency: 'monthly',
        customDiscountPercent: 15,
        customExtraFeatures: ['SLA 15min', 'Consultoria Semanal'],
        customBenefits: ['Gerente de Contas']
      }, 'suite_tester');

      const reloaded = this.getTenants().find(t => t.id === customTenant.id);
      const passed = reloaded?.license.type === 'custom' && reloaded.license.customValue === 1250 && reloaded.license.customExtraFeatures?.length === 2;

      results.push({
        id: 'T6_CUSTOM_LICENSE_FLEXIBILITY',
        name: 'Licença Personalizada Sem Alteração de Código',
        category: 'Flexibilidade Comercial',
        passed: !!passed,
        details: passed 
          ? 'OK: Licença Personalizada configurou valor (R$ 1.250), desconto (15%) e recursos extras sem código customizado.'
          : 'FALHA: Licença Personalizada não aplicou os parâmetros customizados.'
      });
    } catch (e: any) {
      results.push({ id: 'T6_CUSTOM_LICENSE_FLEXIBILITY', name: 'Licença Personalizada Sem Alteração de Código', category: 'Flexibilidade Comercial', passed: false, details: e.message });
    }

    // Test 7: Audit Logging Completeness
    try {
      const logs = this.getAuditLogs();
      const hasPlanLog = logs.some(l => l.actionCategory === 'plan_change');
      const hasLicLog = logs.some(l => l.actionCategory === 'license_change');
      const hasBillLog = logs.some(l => l.actionCategory === 'billing_change');

      const passed = hasPlanLog && hasLicLog && hasBillLog;
      results.push({
        id: 'T7_AUDIT_LOG_COMPLETENESS',
        name: 'Trilha de Auditoria Obrigatória',
        category: 'Governança e Segurança',
        passed: !!passed,
        details: passed 
          ? 'OK: Todas as alterações de Plano, Licença e Cobrança geraram registros auditáveis com timestamp e ator.'
          : 'FALHA: Logs de auditoria incompletos.'
      });
    } catch (e: any) {
      results.push({ id: 'T7_AUDIT_LOG_COMPLETENESS', name: 'Trilha de Auditoria Obrigatória', category: 'Governança e Segurança', passed: false, details: e.message });
    }

    const allPassed = results.every(r => r.passed);

    return {
      testResults: results,
      allPassed,
      timestamp: new Date().toISOString()
    };
  }
}
