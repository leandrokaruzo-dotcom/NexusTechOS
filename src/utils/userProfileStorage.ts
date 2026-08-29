import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getTenantKey } from './storage';
import { 
  UserFullProfile, 
  UserPreferences, 
  UserDigitalSignature, 
  UserTechnicalProfile, 
  TenantSession 
} from '../types';
import { getTenantActiveSessions, saveTenantActiveSessions, logTenantEvent } from './tenantAuditLogger';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'claro',
  language: 'pt-BR',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  defaultLandingPage: 'dashboard',
  notifications: {
    workOrders: true,
    calendar: true,
    financial: true,
    inventory: true,
    technicalLibrary: true,
    aiAssistant: true,
    systemAlerts: true
  }
};

export const DEFAULT_TECHNICAL_PROFILE: UserTechnicalProfile = {
  specialties: ['Refrigeração Comercial', 'Ar Condicionado Inverter', 'Lavadoras & Secadoras'],
  certifications: ['NR-10 Segurança em Elétrica', 'NR-35 Trabalho em Altura', 'CFT Técnico'],
  serviceAreas: ['Região Metropolitana', 'Zona Sul', 'Zona Norte', 'Centro'],
  masteredManufacturers: ['Daikin', 'LG', 'Samsung', 'Brastemp', 'Consul', 'Carrier', 'Fujitsu'],
  observations: 'Especialista em diagnósticos avançados de placa de controle inverter e análise de ciclo termodinâmico.'
};

/**
 * Gets storage key for user profile
 */
export function getUserProfileKey(companyId: string, userId: string): string {
  return getTenantKey(`user_profile_${userId}`, companyId);
}

/**
 * Retrieves the profile of a given user (isolated per companyId & userId).
 * Falls back to employee info or default user template.
 */
export function getUserProfile(
  companyId: string,
  userId: string,
  employeeInfo?: any
): UserFullProfile {
  const key = getUserProfileKey(companyId, userId);
  const raw = localStorage.getItem(key);

  const fallbackName = employeeInfo?.name || 'Jesus Leandro da Silva';
  const fallbackEmail = employeeInfo?.email || 'jesusleandrosilva78@gmail.com';
  const fallbackPhone = employeeInfo?.phone || '(64) 99616-5403';
  const fallbackRole = (employeeInfo?.role === 'admin' || !employeeInfo) ? 'Administrador' : (employeeInfo?.role || 'Técnico Especialista');
  const fallbackDept = (employeeInfo?.role === 'admin' || !employeeInfo) ? 'Gestão & Operações' : 'Campo & Manutenção';

  const defaultProfile: UserFullProfile = {
    id: `prof-${userId}`,
    tenantId: companyId,
    userId: userId,
    name: fallbackName,
    email: fallbackEmail,
    phone: fallbackPhone,
    photoUrl: employeeInfo?.photoUrl || '',
    cargo: fallbackRole,
    department: fallbackDept,
    specialty: 'Refrigeração & Climatização',
    personalNotes: 'Manter foco em padrões de excelência técnica e atendimento ao cliente.',
    signature: {
      signatureUrl: employeeInfo?.signatureUrl || '',
      electronicSignatureCode: `ELETRONIC-SIG-${userId.substring(0, 8).toUpperCase()}`,
      professionalName: fallbackName,
      documentRole: fallbackRole,
      updatedAt: new Date().toISOString()
    },
    preferences: DEFAULT_USER_PREFERENCES,
    technicalProfile: DEFAULT_TECHNICAL_PROFILE,
    twoFactorEnabled: false,
    lastLogin: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!raw) {
    localStorage.setItem(key, JSON.stringify(defaultProfile));
    return defaultProfile;
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      ...defaultProfile,
      ...parsed,
      preferences: {
        ...DEFAULT_USER_PREFERENCES,
        ...(parsed.preferences || {})
      },
      technicalProfile: {
        ...DEFAULT_TECHNICAL_PROFILE,
        ...(parsed.technicalProfile || {})
      },
      signature: {
        ...defaultProfile.signature,
        ...(parsed.signature || {})
      }
    };
  } catch {
    return defaultProfile;
  }
}

/**
 * Saves profile changes for a specific user (Isolation guaranteed).
 */
export async function saveUserProfile(
  companyId: string,
  userId: string,
  updatedData: Partial<UserFullProfile>,
  updatedByName?: string
): Promise<UserFullProfile> {
  const current = getUserProfile(companyId, userId);
  const updatedProfile: UserFullProfile = {
    ...current,
    ...updatedData,
    tenantId: companyId,
    userId: userId,
    updatedAt: new Date().toISOString()
  };

  const key = getUserProfileKey(companyId, userId);
  localStorage.setItem(key, JSON.stringify(updatedProfile));

  // Also update employee signature if signature changed and employee exists in employees list
  if (updatedData.signature?.signatureUrl) {
    try {
      const empKey = getTenantKey('employees', companyId);
      const rawEmps = localStorage.getItem(empKey);
      if (rawEmps) {
        const employees = JSON.parse(rawEmps);
        const empIdx = employees.findIndex((e: any) => e.id === userId);
        if (empIdx !== -1) {
          employees[empIdx].signatureUrl = updatedData.signature.signatureUrl;
          if (updatedData.name) employees[empIdx].name = updatedData.name;
          if (updatedData.phone) employees[empIdx].phone = updatedData.phone;
          localStorage.setItem(empKey, JSON.stringify(employees));
        }
      }
    } catch (e) {
      console.warn('Erro ao atualizar dados do funcionário vinculado:', e);
    }
  }

  // Firestore sync to canonical companies/{companyId}/users/{userId}
  try {
    if (db) {
      const compDocRef = doc(db, 'companies', companyId, 'users', userId);
      await setDoc(compDocRef, updatedProfile, { merge: true });
      const docRef = doc(db, 'tenants', companyId, 'users', userId);
      await setDoc(docRef, updatedProfile, { merge: true }).catch(() => {});
    }
  } catch (err) {
    console.warn('[UserProfile] Erro ao sincronizar perfil no Firestore:', err);
  }

  // Log in Audit Log
  await logTenantEvent({
    companyId,
    userName: updatedByName || updatedProfile.name,
    userRole: updatedProfile.cargo,
    action: 'Edição',
    module: 'Usuários e Cargos',
    description: `Atualizou as informações e preferências do próprio perfil (ID: ${userId}).`,
    affectedRecord: `Perfil: ${updatedProfile.name}`,
    result: 'Sucesso'
  });

  return updatedProfile;
}

/**
 * Retrieves active sessions belonging specifically to this user
 */
export function getUsersOwnSessions(companyId: string, userId: string): TenantSession[] {
  const allSessions = getTenantActiveSessions(companyId);
  const userSessions = allSessions.filter(s => s.userId === userId || s.id.includes(userId));
  
  if (userSessions.length === 0) {
    // Return at least current active device session for this user
    const currentSession: TenantSession = {
      id: `sess-${userId}-current`,
      tenantId: companyId,
      userId: userId,
      userName: 'Usuário Conectado',
      userRole: 'Operador',
      device: typeof navigator !== 'undefined' ? (navigator.platform || 'Navegador Web') : 'Navegador Web',
      os: 'Sistema Operacional',
      browser: typeof navigator !== 'undefined' ? (navigator.userAgent.includes('Chrome') ? 'Google Chrome' : 'Navegador Web') : 'Chrome',
      ipAddress: '187.54.120.42 (Este Dispositivo)',
      startedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      lastActiveAt: new Date().toISOString(),
      status: 'Ativa',
      isCurrentSession: true
    };
    return [currentSession];
  }

  return userSessions;
}

/**
 * Terminates a specific session belonging to the user
 */
export async function terminateUsersOwnSession(
  companyId: string,
  userId: string,
  sessionId: string,
  userName: string
): Promise<TenantSession[]> {
  const sessions = getTenantActiveSessions(companyId);
  const updated = sessions.map(s => {
    if (s.id === sessionId) {
      return { ...s, status: 'Encerrada' as const, lastActiveAt: new Date().toISOString() };
    }
    return s;
  });

  await saveTenantActiveSessions(companyId, updated);

  await logTenantEvent({
    companyId,
    userName,
    userRole: 'Usuário',
    action: 'Logout',
    module: 'Segurança',
    description: `Encerrou a própria sessão remota (${sessionId}).`,
    affectedRecord: `Sessão Própria: ${sessionId}`,
    result: 'Sucesso'
  });

  return getUsersOwnSessions(companyId, userId);
}

/**
 * Terminates all other remote sessions for this user except current session
 */
export async function terminateUsersOtherSessions(
  companyId: string,
  userId: string,
  currentSessionId: string,
  userName: string
): Promise<TenantSession[]> {
  const sessions = getTenantActiveSessions(companyId);
  const updated = sessions.map(s => {
    if ((s.userId === userId || s.id.includes(userId)) && s.id !== currentSessionId && !s.isCurrentSession) {
      return { ...s, status: 'Encerrada' as const, lastActiveAt: new Date().toISOString() };
    }
    return s;
  });

  await saveTenantActiveSessions(companyId, updated);

  await logTenantEvent({
    companyId,
    userName,
    userRole: 'Usuário',
    action: 'Logout',
    module: 'Segurança',
    description: `Encerradas todas as outras sessões remotas próprias ativos em outros dispositivos.`,
    affectedRecord: `Sessões de: ${userName}`,
    result: 'Sucesso'
  });

  return getUsersOwnSessions(companyId, userId);
}
