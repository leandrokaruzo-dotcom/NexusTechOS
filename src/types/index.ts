export type UserRole = 'super_admin' | 'tenant_admin' | 'manager' | 'technician' | 'attendant' | 'admin' | 'employee' | 'client';
export type ViewMode = 'platform_core' | 'tenant';

export type PaymentMethod = 'money' | 'pix' | 'credit' | 'debit' | 'transfer' | 'fiado';
export type ReceiptStatus = 'paid' | 'pending';

export interface PartialPayment {
  id: string;
  amount: number;
  date: string;
  paymentMethod: 'money' | 'pix' | 'credit' | 'debit' | 'transfer' | 'fiado';
  notes?: string;
  employeeName?: string;
  employeeId?: string;
  closed?: boolean;
  closureId?: string;
}

export interface APIResponse {
  success: boolean;
  message: string;
}

export type APIProvider = 'whatsapp_web' | 'evolution_api' | 'wppconnect' | 'twilio';

export type SparePartCategory = 'washer' | 'refrigerator' | 'air_conditioning' | 'freezer' | string;
export type SparePartCondition = 'new' | 'used' | 'refurbished' | string;

export type VisitTimePeriod = 'morning' | 'afternoon' | 'full_day' | 'scheduled_time' | string;
export type VisitStatus = 'pending' | 'confirmed' | 'completed' | 'canceled' | 'cancelled' | string;

export interface Company {
  id: string;
  name: string; // Razão Social
  tradeName?: string; // Nome Fantasia
  document: string; // CNPJ / CPF
  stateRegistration?: string; // IE - Inscrição Estadual
  cityRegistration?: string; // IM - Inscrição Municipal
  phone: string;
  phone2?: string;
  email: string;
  address: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  logoUrl?: string; // Base64 or URL
  receiptTemplate?: string;
  bankInfo?: string;
  instagram?: string;
  website?: string;
  observation?: string;
  primaryColor?: string;
  secondaryColor?: string;
  sendCopyActive?: boolean;
  copyPhones?: string;
  currency?: string; // Moeda (padrão 'BRL')
  timezone?: string; // Fuso Horário (padrão 'America/Sao_Paulo')
  language?: string; // Idioma ('pt-BR')
  theme?: 'dark' | 'light' | 'system';
  docStartNumber?: number; // Numeração inicial
  status?: 'active' | 'inactive' | 'archived'; // Status do Tenant
  plan?: 'starter' | 'pro' | 'enterprise';
  licenseType?: LicenseType;
  isPartner?: boolean;
  isInternalCompany?: boolean;
  isChargesWaived?: boolean;
  licenseNotes?: string;
  storageUsedMB?: number;
  lastAccess?: string;
  adminId?: string;
  adminUid?: string;
  adminUser?: {
    name: string;
    email: string;
    phone?: string;
    role: 'admin';
  };
  auditLogs?: Array<{
    id: string;
    timestamp: string;
    user: string;
    action: string;
    details: string;
  }>;
  createdAt: string;
}

export interface Client {
  id: string;
  tenantId?: string;
  companyId?: string;
  name: string;
  document: string; // CPF / CNPJ
  phone: string;
  email: string;
  address: string;
  postalCode?: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  number?: string;
  complement?: string;
  observations?: string;
  createdAt: string;
  updatedAt?: string;
  
  // Cache fields for Brazil address search / CEPS
  street?: string;
  cep?: string;

  // Trash bin / Soft delete
  deleted?: boolean;
  deletedAt?: string;
}

export interface ReceiptItem {
  id: string;
  description: string;
  quantity: number;
  unitValue: number;
  totalValue: number;
  isSparePart?: boolean;
}

export interface BudgetItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  sparePartId?: string;
}

export interface Receipt {
  id: string;
  tenantId?: string;
  schemaVersion?: number;
  receiptNumber: string; // Unique receipt/budget/sale number like "RC-0001", "OR-0002" etc.
  companyId: string;
  clientId: string;
  amount: number;
  date: string;
  description: string;
  paymentMethod: PaymentMethod;
  status: ReceiptStatus;
  createdAt: string;
  updatedAt?: string;
  
  // Queue tracking (dashboard or workshop)
  queueOrder?: number;
  inQueue?: boolean;
  deliveryNotificationEnabled?: boolean;
  deliveryNotified?: boolean;
  clientName?: string; // Cache field for listings
  clientPhone?: string;
  clientAddress?: string;

  // Budget-specific fields
  type?: 'receipt' | 'budget' | 'used_sale';
  budgetStatus?: 'approved' | 'rejected' | 'pending_approval' | 'concluded';
  dueDate?: string;
  deliveryDate?: string;
  deliveryTime?: string;
  equipment?: string;
  defect?: string;
  diagnosis?: string;
  warranty?: string;
  fromBudgetNumber?: string;
  budgetItems?: BudgetItem[];
  observations?: string;
  originalAmount?: number;
  discount?: number;

  // Used-sale & Sales financial control fields
  serialNumber?: string;
  equipmentCondition?: string;
  warrantyEndDate?: string;
  installments?: number;
  installmentAmount?: number;
  downPayment?: number;
  nextDueDate?: string;
  purchasePrice?: number;
  repairCost?: number;
  additionalCosts?: number;
  linkedBudgetId?: string;
  partialPayments?: PartialPayment[];

  // Technician / signature fields
  employeeId?: string;
  employeeName?: string;
  employeeRole?: string;
  employeeSignatureUrl?: string;

  // Trash bin / Soft delete
  deleted?: boolean;
  deletedAt?: string;
  cascadeDeletedByClientId?: string;
  
  // Cash closure
  closed?: boolean;
  closureId?: string;

  // Technical Timeline (Fase 15)
  timeline?: TimelineEvent[];
  measurements?: TechnicalMeasurement[];
  photos?: TechnicalPhoto[];
  
  // Diagnostic Engine (Fase 20)
  diagnosticSession?: DiagnosticSession;

  // Root Cause Engine fields (Fase 21)
  rootCauseSymptom?: string;        // Sintoma informado
  rootCauseDefect?: string;         // Defeito encontrado
  rootCauseReason?: string;         // Causa raiz
  rootCauseDefectiveComp?: string;  // Componente defeituoso
  rootCauseReplacedComp?: string;   // Componente substituído
  rootCauseProcedure?: string;      // Procedimento executado
  rootCauseRepairTime?: string;     // Tempo do reparo
  rootCauseResult?: string;         // Resultado obtido
}

export interface TimelineEvent {
  id: string;
  date: string;
  time: string;
  employeeName: string;
  eventType: 'entry' | 'diagnosis_init' | 'test' | 'measurement' | 'part_replaced' | 'photo' | 'diagnosis_final' | 'delivery' | 'warranty' | 'return' | 'other';
  description: string;
}

export interface TechnicalMeasurement {
  id: string;
  parameter: string;
  value: string;
  unit: string;
  ok: boolean;
  timestamp: string;
}

export interface TechnicalPhoto {
  id: string;
  url: string;
  description: string;
  date: string;
}

export interface MessageAPIConfig {
  provider: APIProvider;
  apiUrl: string;
  apiToken: string;
  instanceName?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFromNumber?: string;
  customTemplate: string;
  customTemplateBudget?: string;
  
  // Remote employee restriction and distance configuration
  employeeCanScheduleVisits?: boolean;
  employeeCanDeleteVisits?: boolean;
  maxVisitDistanceKm?: number;
  companyAddressForDistance?: string;
}

export interface SendingLog {
  id: string;
  receiptId: string;
  receiptNumber: string;
  clientName: string;
  recipientPhone: string;
  status: 'simulated' | 'success' | 'failed';
  message: string;
  error?: string;
  sentAt: string;
}

export interface Employee {
  id: string;
  tenantId?: string;
  authUid?: string;
  name: string;
  document?: string;
  phone: string;
  email: string;
  role: string;
  companyId: string;
  accessRole?: 'tenant_admin' | 'manager' | 'technician' | 'attendant' | 'admin' | 'employee';
  cargo?: string;
  status?: string;
  lastAccess?: string;
  lastLogin?: string;
  lastLoginAt?: string;
  createdAt: string;
  signatureUrl?: string;
  deviceIdToken?: string;
  deviceInfo?: string;
  deviceLinkedAt?: string;
  permissions?: string[];
  photoUrl?: string;
}

export type TenantUserStatus = 'Ativo' | 'Inativo' | 'Bloqueado' | 'Aguardando Convite';
export type TenantUserPerfil = 'Administrador' | 'Supervisor' | 'Técnico' | 'Financeiro' | 'Atendente' | 'Estoquista';

export interface TenantRole {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  status: 'Ativo' | 'Inativo';
  permissions: string[];
  userCount?: number;
  isSystemRole?: boolean;
  observations?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface TenantUser {
  id: string;
  uid?: string;
  authUid?: string;
  hasLogin?: boolean;
  tenantId: string;
  name: string;
  cpf: string;
  phone: string;
  email: string;
  cargo: string;
  perfil: TenantUserPerfil | string;
  roleId?: string;
  status: TenantUserStatus;
  photoUrl?: string;
  tempPassword?: string;
  observations?: string;
  permissions?: string[];
  extraPermissions?: string[];
  removedPermissions?: string[];
  lastLogin?: string;
  createdBy?: string;
  source?: 'firestore_membership' | 'firestore_employee' | 'localStorage' | 'legacy_migration' | 'cache' | 'seed' | 'fallback' | 'runtime_merge' | 'unknown';
  createdAt: string;
  updatedAt?: string;
}

export interface TenantSecurityConfig {
  tenantId: string;
  passwordPolicy: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
    expirationDays: number;
    passwordHistoryLimit: number;
  };
  sessionPolicy: {
    maxSessionDurationMinutes: number;
    autoLockInactivityMinutes: number;
    enableTwoFactor: boolean;
    enforceTwoFactorForAdmins: boolean;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export interface TenantSession {
  id: string;
  tenantId: string;
  userId: string;
  userName: string;
  userRole: string;
  device: string;
  os: string;
  browser: string;
  ipAddress: string;
  startedAt: string;
  lastActiveAt: string;
  status: 'Ativa' | 'Encerrada' | 'Expirada';
  isCurrentSession?: boolean;
}

export type AuditActionType =
  | 'Criação'
  | 'Edição'
  | 'Exclusão'
  | 'Bloqueio'
  | 'Desbloqueio'
  | 'Importação'
  | 'Exportação'
  | 'Upload'
  | 'Download'
  | 'Alteração Financeira'
  | 'Ordem de Serviço'
  | 'Cliente'
  | 'Equipamento'
  | 'Estoque'
  | 'Biblioteca Técnica'
  | 'Usuário'
  | 'Configuração'
  | 'Integração'
  | 'Login'
  | 'Logout'
  | 'Falha de Login'
  | 'Troca de Senha'
  | 'Recuperação de Senha';

export type AuditModuleType =
  | 'Segurança'
  | 'Usuários e Cargos'
  | 'Ordens de Serviço'
  | 'Financeiro & Caixa'
  | 'Clientes'
  | 'Estoque & Peças'
  | 'Biblioteca Técnica'
  | 'Configurações do Tenant'
  | 'Integrações'
  | 'Sistema';

export interface TenantAuditLog {
  id: string;
  tenantId: string;
  timestamp: string;
  userName: string;
  userRole: string;
  userId?: string;
  action: AuditActionType;
  module: AuditModuleType;
  description: string;
  affectedRecord?: string;
  ipAddress?: string;
  device?: string;
  result: 'Sucesso' | 'Erro';
  errorDetails?: string;
}

export interface SparePart {
  id: string;
  tenantId?: string;
  companyId?: string;
  name: string;
  category: string;
  marketPrice: number;
  code?: string;
  brand?: string;
  description?: string;
  stock?: number;
  createdAt: string;
  condition?: string;
}

export interface Transaction {
  id: string;
  tenantId?: string;
  companyId: string;
  type: 'income' | 'expense';
  amount: number;
  date: string;
  category: string;
  description: string;
  paymentMethod: PaymentMethod;
  status: 'paid' | 'pending';
  createdAt: string;
  referenceId?: string;
  referenceType?: string;
  deleted?: boolean;
  deletedAt?: string;
  closed?: boolean;
  closureId?: string;
}

export interface TechnicalVisit {
  id: string;
  tenantId?: string;
  companyId: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  date: string;
  timePeriod: VisitTimePeriod;
  scheduledTime?: string;
  equipment?: string;
  defect?: string;
  diagnosis?: string;
  employeeId?: string;
  employeeName?: string;
  status: VisitStatus;
  fee?: number;
  observations?: string;
  createdAt: string;
  isWarrantyReturn?: boolean;
  originalReceiptId?: string;
  originalReceiptNumber?: string;

  // Trash bin / Soft delete
  deleted?: boolean;
  deletedAt?: string;
}

export interface APIConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface RealCase {
  id: string;
  companyId: string;
  receiptId?: string;
  equipment: string;
  brand: string;
  model: string;
  symptom: string;
  defect: string;
  rootCause: string;
  partReplaced: string;
  procedure: string;
  repairTime: string;
  result: string;
  warranty: boolean;
  observations: string;
  createdAt: string;

  // BUILD F-02 — Atributos adicionais para Base de Casos Reais
  category?: string;
  technology?: string;
  errorCode?: string;
  symptomsList?: string[];
  componentsReplacedList?: string[];
  measurementsPerformed?: {
    parametro: string;
    valor: string;
    unidade?: string;
    statusOk?: boolean;
    observacao?: string;
  }[];
  solutionApplied?: string;
  origin?: 'tenant' | 'nexus_oficial';
}

export interface Manufacturer {
  id: string;
  name: string;
  cnpj?: string;
  brands: string[];
  createdAt: string;
}

export interface TechnicalCategory {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface TechnicalModel {
  id: string;
  brand: string;
  model: string;
  type: string;
  description: string;
  iaSummary?: string;
  voltage?: string;
  power?: string;
  consumption?: string;
  dimensions?: string;
  weight?: string;
  internalComponents?: string;
  connectors?: string;
  versions?: string;
  compatibilities?: string;
  capacity?: string;
  frequency?: string;
  current?: string;
  refrigerantGas?: string;
  gasCharge?: string;
  compressorType?: string;
  oilType?: string;
  climaticClass?: string;
  defrostType?: string;
  applianceImageUrl?: string;
  componentIds: string[];
  partIds: string[];
  procedureIds: string[];
  symptomIds: string[];
  errorCodeIds: string[];
  documentationIds: string[];
  createdAt: string;
}

export interface TechnicalComponent {
  id: string;
  name: string;
  type: 'CI' | 'MOSFET' | 'PWM' | 'Memória' | 'Processador' | 'Cristal' | 'Sensor' | 'Conector' | string;
  description: string;
  function: string;
  datasheet?: string;
  equivalents?: string;
  substitutions?: string;
  location?: string;
  howToTest?: string;
  expectedValues?: string;
  mainDefects?: string;
  relatedSymptoms?: string;
  partIds?: string[];
  createdAt: string;
  
  // New Phase 20 attributes
  code?: string;
  estimatedLifespan?: string;
  frequentDefects?: string[];
  relatedSymptomIds?: string[];
  replacementProcedures?: string[];
}

export interface TechnicalPart {
  id: string;
  code: string;
  name: string;
  brand: string;
  description?: string;
  marketPrice?: number;
  compatibility?: string;
  application?: string;
  substitutions?: string;
  internalCode?: string;
  category?: string;
  compatibleModels?: string[];
  image?: string;
  technicalNotes?: string;
  similarities?: string;
  createdAt: string;
}

export interface TechnicalProcedure {
  id: string;
  title: string;
  type: 'disassembly' | 'electrical' | 'mechanical' | 'electronic' | 'diag_sequence' | 'adjustments' | 'calibration' | 'precautions' | string;
  content: string;
  toolIds: string[];
  createdAt: string;
}

export interface TechnicalSymptom {
  id: string;
  name: string;
  description?: string;
  defectIds: string[];
  createdAt: string;
  
  // Phase 20 relations
  category?: string;
  modelId?: string;
  systemAffected?: string;
  componentIds?: string[];
  possibleCauses?: string[];
  testOrder?: string[];
  solutionIds?: string[];
}

export interface TechnicalDefect {
  id: string;
  name: string;
  description?: string;
  probableCause: string;
  solutionIds: string[];
  partIds: string[];
  createdAt: string;
}

export interface TechnicalSolution {
  id: string;
  name: string;
  description: string;
  procedureIds: string[];
  partIds?: string[];
  toolIds: string[];
  createdAt: string;
}

export interface TechnicalErrorCode {
  id: string;
  code: string;
  name: string;
  description: string;
  probableCause: string;
  relatedTrace: 'Alimentação AC' | 'Fonte Principal' | 'Linha do Motor' | 'Linha da Bomba' | 'Linha da Resistência' | 'Linha da Trava' | 'Linha dos Sensores' | 'Linha de Comunicação' | 'Circuitos de Proteção' | string;
  createdAt: string;
}

export interface TechnicalTool {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface TechnicalDocumentation {
  id: string;
  title: string;
  type: 'Manual de Serviço' | 'Manual Técnico' | 'Boletim Técnico' | 'Manual do Usuário' | 'Esquema Elétrico' | 'Firmware' | string;
  link?: string;
  description?: string;
  content?: string;
  createdAt: string;
}

export interface TechnicalRule {
  id: string;
  category: string;
  brand: string;
  model: string;
  symptom: string;
  condition: string;
  mandatoryTest: string;
  expectedResult: string;
  nextAction: string;
  probableDiagnosis: string;
  priority: 'Alta' | 'Média' | 'Baixa';
}

export interface TechnicalValueItem {
  id: string;
  category: string;
  brand: string;
  model: string;
  voltage: string;
  current: string;
  resistance: string;
  capacitor: string;
  sensor: string;
  pressure: string;
  temperature: string;
  consumption: string;
  frequency: string;
}

export interface DefectMatrixItem {
  id: string;
  brand: string;
  model: string;
  symptom: string;
  possibleCauses: string;
  components: string;
  tests: string;
  solution: string;
}

// ==========================================
// DIAGNOSTIC ENGINE & DECISION ENGINE TYPES (Phase 20)
// ==========================================

export interface DiagnosticStepTest {
  id: string;
  testName: string;
  componentId: string;
  componentName: string;
  expectedValue: string;
  actualValue?: string;
  status: 'pending' | 'ok' | 'failed' | 'inconclusive';
  timestamp?: string;
}

export interface DiagnosticHypothesis {
  componentId: string;
  componentName: string;
  probability: number; // 0 to 100
  status: 'active' | 'confirmed' | 'eliminated';
  eliminationReason?: string;
}

export interface DiagnosticSession {
  id: string;
  modelId: string;
  modelName: string;
  symptomId?: string;
  symptomName?: string;
  errorCodeId?: string;
  errorCodeName?: string;
  systemAffected?: string;
  hypotheses: DiagnosticHypothesis[];
  tests: DiagnosticStepTest[];
  measurements: TechnicalMeasurement[];
  currentDiagnosis?: string;
  finalDiagnosis?: string;
  status: 'running' | 'completed';
  confirmedDefectId?: string;
  appliedSolutionId?: string;
  replacedComponentIds?: string[];
  executionTimeMinutes?: number;
  obtainedResult?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// SAAS & FLEXIBLE LICENSING COMMERCIAL TYPES
// ==========================================

export type LicenseType = 
  | 'trial' 
  | 'commercial' 
  | 'partner' 
  | 'internal' 
  | 'developer' 
  | 'educational' 
  | 'demo' 
  | 'custom';

export type BillingMode = 
  | 'monthly' 
  | 'annual' 
  | 'free' 
  | 'custom' 
  | 'suspended';

export interface SaasPlan {
  id: string;
  name: string;
  badge?: string;
  description: string;
  // Resource Limits & Capabilities (separated from financial billing)
  maxUsers: number;
  maxTechs: number;
  storageLimitGb: number;
  aiMonthlyQuota: number;
  maxIntegrations: number;
  maxApiCallsPerDay: number;
  maxMobileDevices: number;
  customDomainAllowed: boolean;
  whiteLabelAllowed: boolean;
  clientPortalAllowed?: boolean;
  marketplaceAllowed?: boolean;
  mobileAppAllowed?: boolean;
  premiumFeaturesAllowed?: boolean;
  features: string[];
  isPopular?: boolean;
  isEnterpriseCustom?: boolean;
  // Standard default prices (reference only, actual charges come from Billing Profile)
  priceMonthly?: number;
  priceYearly?: number;
}

export interface SaasLicense {
  id: string;
  tenantId: string;
  type: LicenseType;
  licenseKey: string;
  issuedAt: string;
  expiresAt?: string | null; // null for perpetual/internal/partner
  isActive: boolean;
  
  // Custom License parameters
  customValue?: number;
  customFrequency?: 'monthly' | 'yearly' | 'one_time';
  customExtraFeatures?: string[];
  customDiscountPercent?: number;
  customBenefits?: string[];
  renewalDate?: string;
  notes?: string;

  // Behavior flags
  isChargesWaived?: boolean;
  preventExpirationBlock?: boolean;
  unrestrictedPlanFeatures?: boolean;
  isPartnerIdentified?: boolean;
  isInternalCompany?: boolean;
}

export interface SaasBillingProfile {
  tenantId: string;
  mode: BillingMode;
  priceMonthly: number;
  priceAnnual: number;
  discountPercent: number;
  appliedCoupon?: string;
  nextBillingDate?: string;
  lastInvoiceAmount: number;
  paymentProvider: 'stripe' | 'mercadopago' | 'asaas' | 'pix' | 'manual';
  autoRenew: boolean;
  status: 'active' | 'overdue' | 'suspended' | 'exempt';
  customBenefits?: string[];
}

export interface SaasSubscription {
  tenantId: string;
  tenantName: string;
  planId: string;
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'suspended';
  billingCycle: 'monthly' | 'yearly';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEnd?: string;
  licenseKey: string;
  paymentProvider: 'stripe' | 'mercadopago' | 'asaas' | 'pix' | 'manual';
  autoRenew: boolean;
  discountPercent?: number;
  appliedCoupon?: string;
  lastInvoiceAmount?: number;
}

export interface TenantResourceUsage {
  tenantId: string;
  currentUsersCount: number;
  currentTechsCount: number;
  storageUsedMb: number;
  aiRequestsThisMonth: number;
  apiCallsToday: number;
  activeMobileDevices: number;
  activeIntegrationsCount: number;
  lastUpdated: string;
}

export interface SaasTenantProfile {
  id: string;
  name: string;
  document: string; // CNPJ or CPF
  ownerEmail: string;
  ownerName: string;
  ownerPhone: string;
  status: 'active' | 'trialing' | 'suspended' | 'closed';
  
  // Three Independent Concepts
  planId: string;                  // Plan contracted (Features & Limits)
  license: SaasLicense;           // License assignment (Type & Expiration)
  billing: SaasBillingProfile;     // Billing mode & Financial terms

  // Legacy Subscription for backward compatibility
  subscription: SaasSubscription;
  
  usage: TenantResourceUsage;
  customDomain?: string;
  customDomainVerified?: boolean;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  createdAt: string;
  isWhiteLabelEnabled?: boolean;
  partnerResellerId?: string;

  // Architecture prep for future expansion
  franchiseId?: string;
  affiliateId?: string;
  volumeTier?: string;
  regionCode?: string;
  resellerId?: string;
  customBenefitsList?: string[];
}

export interface SaasBillingInvoice {
  id: string;
  tenantId: string;
  tenantName: string;
  amount: number;
  status: 'paid' | 'pending' | 'failed' | 'refunded';
  dueDate: string;
  paidAt?: string;
  paymentMethod: string;
  invoicePdfUrl?: string;
  description: string;
  receiptNumber: string;
}

export interface SaasAuditLog {
  id: string;
  timestamp: string;
  tenantId: string;
  tenantName: string;
  actor: string;
  actionCategory?: 'plan_change' | 'license_change' | 'billing_change' | 'renewal' | 'suspension' | 'reactivation' | 'discount' | 'promotion' | 'custom_benefit' | string;
  action: string;
  previousValue?: string;
  newValue?: string;
  details: string;
  ipAddress?: string;
}

export interface SaasGlobalMetrics {
  totalTenants: number;
  payingTenantsCount: number;
  partnerTenantsCount: number;
  internalTenantsCount: number;
  activeTrialTenantsCount: number;
  mrr: number; // Monthly Recurring Revenue
  arr: number; // Annual Recurring Revenue
  activeSubscribersCount: number;
  trialSubscribersCount: number;
  suspendedSubscribersCount: number;
  churnRatePercent: number;
  trialToPaidConversionRate: number;
  newSignupsThisMonth: number;
  totalServiceOrdersProcessed: number;
  aiRequestsGlobalThisMonth: number;
  globalSystemHealthScore: number;
  licensesByType: Record<LicenseType, number>;
  billingsByMode: Record<BillingMode, number>;
}

// ==========================================
// EXTENSION ENGINE & MARKETPLACE TYPES (Phase 58)
// ==========================================

export type PluginCategory =
  | 'automation'
  | 'integrations'
  | 'ai_tools'
  | 'financial'
  | 'customer_experience'
  | 'iot_hardware'
  | 'reporting';

export type PluginOrigin = 'official' | 'company' | 'third_party';

export type PluginStatus =
  | 'installed_active'
  | 'installed_disabled'
  | 'not_installed'
  | 'update_available'
  | 'suspended_security';

export type ExtensionPermission =
  | 'clients:read'
  | 'clients:write'
  | 'os:read'
  | 'os:write'
  | 'financial:read'
  | 'financial:write'
  | 'ai:query'
  | 'events:subscribe'
  | 'notifications:send'
  | 'storage:local';

export interface PluginChangelogItem {
  version: string;
  date: string;
  changes: string[];
}

export interface PluginManifest {
  id: string;
  name: string;
  slug: string;
  version: string;
  description: string;
  developerName: string;
  developerWebsite: string;
  origin: PluginOrigin;
  category: PluginCategory;
  iconName: string;
  rating: number;
  downloadsCount: number;
  pricingType: 'free' | 'freemium' | 'paid_monthly' | 'one_time';
  priceAmount: number;
  requiredPermissions: ExtensionPermission[];
  requiredMinApiVersion: string;
  changelog: PluginChangelogItem[];
  digitalSignature: string;
  verified: boolean;
  entryCode?: string;
  sampleHookEvent?: string;
}

export interface InstalledPlugin {
  pluginId: string;
  companyId: string;
  status: PluginStatus;
  installedVersion: string;
  installedAt: string;
  lastUpdatedAt: string;
  configSettings: Record<string, any>;
  grantedPermissions: ExtensionPermission[];
  resourceConsumption: {
    memoryUsageMb: number;
    cpuUsagePercent: number;
    apiCallsCount: number;
    lastExecutionTimeMs: number;
  };
  healthStatus: 'healthy' | 'degraded' | 'error';
  errorCount: number;
  lastErrorDetails?: string;
}

export interface PluginAuditLog {
  id: string;
  companyId: string;
  pluginId: string;
  action:
    | 'INSTALL'
    | 'ACTIVATE'
    | 'DEACTIVATE'
    | 'UNINSTALL'
    | 'UPDATE'
    | 'PERMISSION_GRANT'
    | 'EXECUTE_HOOK'
    | 'SANDBOX_VIOLATION'
    | 'ROLLBACK';
  details: string;
  timestamp: string;
  performedBy: string;
}

export interface ExtensionEventPayload {
  eventName: string;
  tenantId: string;
  timestamp: string;
  data: any;
}

export interface SdkApiTestResult {
  apiName: string;
  status: 'passed' | 'failed' | 'permission_denied';
  executionTimeMs: number;
  responsePayload: any;
  errorDetails?: string;
}

// ==========================================
// ENTERPRISE RESILIENCE & OPERATIONS TYPES (Phase 59)
// ==========================================

export type CircuitState = 'CLOSED' | 'HALF_OPEN' | 'OPEN';

export interface CircuitBreakerInfo {
  serviceName: string;
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastTripTime?: string;
  totalCalls: number;
  thresholdCount: number;
}

export type JobPriority = 'critical' | 'high' | 'normal' | 'low';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'dead_letter';

export interface BackgroundJob {
  id: string;
  tenantId: string;
  taskType: 'AI_OCR_EXTRACTION' | 'MULTIMODAL_DIAGNOSTIC' | 'EXCEL_EXPORT' | 'MASS_PDF_GEN' | 'WHATSAPP_BULK_SYNC' | 'CACHE_RESEED';
  priority: JobPriority;
  status: JobStatus;
  payload: any;
  retryCount: number;
  maxRetries: number;
  createdAt: string;
  processedAt?: string;
  completedAt?: string;
  errorLog?: string;
  traceId: string;
}

export interface CacheEntryMetric {
  cacheKey: string;
  hits: number;
  misses: number;
  sizeBytes: number;
  ttlSeconds: number;
  lastUpdated: string;
  tenantId: string;
}

export interface ServiceHealthMetric {
  serviceId: string;
  serviceName: string;
  status: 'HEALTHY' | 'DEGRADED' | 'DOWN';
  latencyMs: number;
  uptimePercentage: number;
  lastCheckedAt: string;
  subsystemDetails: string;
}

export interface TraceCorrelationLog {
  traceId: string;
  tenantId: string;
  component: string;
  operation: string;
  status: 'SUCCESS' | 'WARNING' | 'ERROR';
  executionTimeMs: number;
  timestamp: string;
  metadata?: any;
}

export interface TenantBackupSnapshot {
  id: string;
  tenantId: string;
  tenantName: string;
  backupType: 'AUTOMATED_DAILY' | 'MANUAL_SNAPSHOT' | 'PRE_DEPLOY_CHECKPOINT';
  sizeKb: number;
  createdAt: string;
  status: 'READY' | 'RESTORING' | 'CORRUPTED';
  recordsCount: {
    clients: number;
    budgets: number;
    transactions: number;
  };
  checksum: string;
}

export interface EnterpriseOperationsReport {
  slaUptime: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  activeCircuitBreakersCount: number;
  queuedJobsCount: number;
  dlqJobsCount: number;
  cacheHitRatioPercent: number;
  totalTraces24h: number;
}

// ==========================================
// SECURITY, PRIVACY & GOVERNANCE TYPES (Phase 60)
// ==========================================

export type SecuritySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type SecurityRole = 'SUPER_ADMIN' | 'SECURITY_OFFICER' | 'TENANT_ADMIN' | 'FIELD_TECHNICIAN' | 'FINANCIAL_AUDITOR';

export interface UserSessionInfo {
  sessionId: string;
  userId: string;
  userName: string;
  role: SecurityRole;
  ipAddress: string;
  device: string;
  location: string;
  mfaEnabled: boolean;
  createdAt: string;
  lastActiveAt: string;
  isTrusted: boolean;
  tenantId: string;
}

export interface SecurityIncident {
  id: string;
  title: string;
  severity: SecuritySeverity;
  category: 'UNAUTHORIZED_ACCESS' | 'DATA_EXFILTRATION_ATTEMPT' | 'BRUTE_FORCE' | 'AI_PROMPT_INJECTION' | 'CREDENTIAL_LEAK';
  status: 'OPEN' | 'INVESTIGATING' | 'MITIGATED' | 'CLOSED';
  tenantId: string;
  affectedUser?: string;
  description: string;
  evidence: string;
  correctiveActions?: string;
  reportedAt: string;
  closedAt?: string;
}

export interface LgpdConsentLog {
  id: string;
  tenantId: string;
  userEmail: string;
  consentPurpose: 'TERMS_OF_SERVICE' | 'AI_DATA_PROCESSING' | 'TELEMETRY_ANALYTICS' | 'THIRD_PARTY_INTEGRATIONS';
  ipAddress: string;
  acceptedAt: string;
  policyVersion: string;
  status: 'GRANTED' | 'REVOKED';
}

export interface DataSubjectExport {
  exportId: string;
  tenantId: string;
  userEmail: string;
  status: 'PROCESSING' | 'COMPLETED' | 'EXPIRED';
  recordsFound: {
    clients: number;
    budgets: number;
    auditLogs: number;
    aiInteractions: number;
  };
  generatedAt: string;
  downloadToken: string;
}

export interface CryptoKeyInfo {
  keyId: string;
  purpose: 'DATABASE_REST_ENCRYPTION' | 'PAYLOAD_TRANSIT_SIGNING' | 'API_TOKEN_HMAC' | 'AI_AGENT_SESSION_SECRETS';
  algorithm: 'AES_256_GCM' | 'RSA_4096' | 'HMAC_SHA256';
  status: 'ACTIVE' | 'ROTATING' | 'REVOKED';
  lastRotatedAt: string;
  nextRotationDueAt: string;
  tenantId: string;
}

export interface SecurityThreatAlert {
  alertId: string;
  threatType: 'BRUTE_FORCE_ATTACK' | 'ANOMALOUS_GEOLOCATION' | 'PRIVILEGE_ESCALATION_ATTEMPT' | 'AI_LIMIT_BREACH' | 'MASS_EXPORT_ANOMALY';
  severity: SecuritySeverity;
  sourceIp: string;
  tenantId: string;
  userEmail?: string;
  detectedAt: string;
  status: 'ACTIVE' | 'MITIGATED' | 'FALSE_POSITIVE';
  details: string;
}

export interface GovernancePolicyInfo {
  policyId: string;
  code: string;
  title: string;
  category: 'IAM_RBAC' | 'DATA_PRIVACY_LGPD' | 'CRYPTO_KEYS' | 'AI_SAFETY_BOUNDARIES' | 'AUDIT_IMMUTABILITY';
  complianceScorePercent: number;
  status: 'COMPLIANT' | 'NEEDS_ATTENTION' | 'NON_COMPLIANT';
  lastAuditedAt: string;
}

export interface SecurityGovernanceReport {
  overallComplianceScore: number;
  totalUsersCount: number;
  mfaEnforcementRatePercent: number;
  openIncidentsCount: number;
  activeThreatsCount: number;
  cryptoKeysActiveCount: number;
  auditRecords24hCount: number;
  lgpdConsentsActiveCount: number;
}

// ==========================================
// UX, ACCESSIBILITY & EXPERIENCE TYPES (Phase 61)
// ==========================================

export type ThemeMode = 'light' | 'dark' | 'system';
export type FontSizeScale = 'sm' | 'md' | 'lg' | 'xl';

export interface UserUxPreferences {
  userId: string;
  theme: ThemeMode;
  fontSize: FontSizeScale;
  highContrast: boolean;
  reducedMotion: boolean;
  screenReaderOptimized: boolean;
  defaultHomeView: string;
  favoriteShortcuts: string[];
  keyboardShortcutsEnabled: boolean;
  dashboardWidgets: {
    id: string;
    title: string;
    enabled: boolean;
    order: number;
    width: 'full' | 'half';
  }[];
  language: 'pt-BR' | 'en-US' | 'es-ES';
}

export interface CompanyBrandCustomization {
  companyId: string;
  companyName: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  receiptHeaderTitle: string;
  receiptFooterText: string;
  osTermsAndConditions: string;
  digitalSignatureRequired: boolean;
}

export interface GlobalSearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'CLIENT' | 'ORDER' | 'RECEIPT' | 'EQUIPMENT' | 'PART' | 'REPORT' | 'DOC' | 'AI_CASE';
  targetView: string;
  targetId?: string;
  aiRelevanceScore: number;
  iconName: string;
}

export interface QuickCommandItem {
  id: string;
  label: string;
  shortcutKey: string;
  category: 'CREATE' | 'NAVIGATE' | 'AI_ASSIST' | 'SYSTEM';
  actionView: string;
  description: string;
}

export interface ContextualHelpTip {
  id: string;
  viewId: string;
  title: string;
  content: string;
  shortcut: string;
  aiRecommendation?: string;
}

export interface UnifiedNotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'SYSTEM';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  read: boolean;
  timestamp: string;
  actionUrl?: string;
}

export interface UxMetricsReport {
  avgTaskCompletionSec: number;
  mostUsedFeatures: { name: string; count: number }[];
  abandonedFlowsRatePercent: number;
  accessibilityScorePercent: number;
  uiLatencyP95Ms: number;
  userSatisfactionScoreNps: number;
}

// ==========================================
// RELEASE MANAGEMENT & RELEASE 1.0 TYPES (Phase 62)
// ==========================================

export interface ReleaseCertificationItem {
  id: string;
  category: string;
  title: string;
  description: string;
  status: 'APPROVED' | 'IN_REVIEW' | 'FLAGGED';
  testedBy: string;
  verifiedAt: string;
}

export interface QualityMetricsReport {
  testCoveragePercent: number;
  complexityScore: number;
  couplingScore: number;
  performanceScore: number;
  securityScore: number;
  maintainabilityScore: number;
  availabilityScore: number;
  scalabilityScore: number;
  platformHealthIndex: number;
}

export interface PlatformAuditItem {
  moduleName: string;
  status: 'HEALTHY' | 'OPTIMIZED' | 'CORRECTED';
  issuesFound: number;
  autoFixesApplied: number;
  lastAuditedAt: string;
  notes: string;
}

export interface ReleaseInfo {
  version: string;
  releaseName: string;
  status: 'APPROVED' | 'STAGING' | 'RELEASED';
  releaseDate: string;
  changelog: string[];
  certifiedBy: string;
  targetEnvironment: 'PRODUCTION_READY';
}

export interface UserPreferences {
  theme: 'claro' | 'escuro' | 'automatico';
  language: string;
  dateFormat: string;
  timeFormat: string;
  defaultLandingPage: string;
  notifications: {
    workOrders: boolean;
    calendar: boolean;
    financial: boolean;
    inventory: boolean;
    technicalLibrary: boolean;
    aiAssistant: boolean;
    systemAlerts: boolean;
  };
}

export interface UserDigitalSignature {
  signatureUrl?: string;
  electronicSignatureCode?: string;
  professionalName?: string;
  documentRole?: string;
  updatedAt?: string;
}

export interface UserTechnicalProfile {
  specialties: string[];
  certifications: string[];
  serviceAreas: string[];
  masteredManufacturers: string[];
  observations?: string;
  updatedAt?: string;
}

export interface UserFullProfile {
  id: string;
  tenantId: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  photoUrl?: string;
  cargo: string;
  department: string;
  specialty?: string;
  personalNotes?: string;
  signature?: UserDigitalSignature;
  preferences?: UserPreferences;
  technicalProfile?: UserTechnicalProfile;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  lastLogin?: string;
  createdAt?: string;
  updatedAt?: string;
}









