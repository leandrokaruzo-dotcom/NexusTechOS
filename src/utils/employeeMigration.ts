import { Employee, TenantUser, TenantUserPerfil, TenantUserStatus } from '../types';
import { getTenantKey, getStoredEmployees } from './storage';
import { db } from '../firebase';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { logTenantEvent } from './tenantAuditLogger';

export interface MigrationReport {
  tenantId: string;
  foundCount: number;
  migratedCount: number;
  ignoredCount: number;
  duplicatesCount: number;
  inconsistencies: string[];
  migratedUsers: TenantUser[];
}

/**
 * Maps legacy employee accessRole or role string to TenantUserPerfil
 */
export function mapEmployeeRoleToPerfil(accessRole?: string, roleName?: string): TenantUserPerfil {
  const r = (roleName || '').toLowerCase();
  const acc = (accessRole || '').toLowerCase();

  if (acc === 'admin' || r.includes('admin') || r.includes('diretor') || r.includes('propriet')) {
    return 'Administrador';
  }
  if (r.includes('gerente') || r.includes('superv') || r.includes('coord')) {
    return 'Supervisor';
  }
  if (r.includes('atend') || r.includes('recep') || acc === 'attendant') {
    return 'Atendente';
  }
  if (r.includes('financ') || r.includes('fatur') || acc === 'financial') {
    return 'Financeiro';
  }
  if (r.includes('estoq') || r.includes('almox') || acc === 'stock') {
    return 'Estoquista';
  }
  return 'Técnico';
}

/**
 * Performs full migration from legacy Employees (LocalStorage & Firestore)
 * to new TenantUsers model for a specific tenant without deleting any legacy records.
 */
export async function migrateLegacyEmployeesToTenantUsers(
  tenantId: string,
  existingTenantUsers: TenantUser[],
  loggedUserName: string = 'Sistema'
): Promise<{ updatedUsers: TenantUser[]; report: MigrationReport }> {
  const report: MigrationReport = {
    tenantId,
    foundCount: 0,
    migratedCount: 0,
    ignoredCount: 0,
    duplicatesCount: 0,
    inconsistencies: [],
    migratedUsers: []
  };

  // 1. Gather legacy employees from LocalStorage
  const localEmps = getStoredEmployees(tenantId);
  const globalEmpsData = localStorage.getItem('multirecibo_employees');
  let globalEmps: Employee[] = [];
  if (globalEmpsData) {
    try {
      globalEmps = JSON.parse(globalEmpsData).filter((e: Employee) => !e.companyId || e.companyId === tenantId);
    } catch (e) {
      console.warn('Erro ao ler multirecibo_employees legados:', e);
    }
  }

  // Combine local employees cleanly
  const empMap = new Map<string, Employee>();
  [...localEmps, ...globalEmps].forEach((emp) => {
    if (emp && emp.id) {
      if (!emp.companyId || emp.companyId === tenantId) {
        empMap.set(emp.id, emp);
      }
    }
  });

  // 2. Gather legacy employees from Firestore if connected
  if (db) {
    try {
      const fsEmpsRef = collection(db, 'tenants', tenantId, 'employees');
      const snap = await getDocs(fsEmpsRef);
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Employee;
        if (data && data.id) {
          empMap.set(data.id, { ...data, companyId: tenantId });
        }
      });
    } catch (err) {
      console.warn('Busca de funcionários legados no Firestore falhou:', err);
    }
  }

  const legacyList = Array.from(empMap.values());
  report.foundCount = legacyList.length;

  const currentUsers = [...existingTenantUsers];
  const updatedUsersList = [...currentUsers];

  // Helper maps for quick duplication checks
  const existingIds = new Set(currentUsers.map((u) => u.id));
  const existingEmails = new Set(currentUsers.map((u) => (u.email || '').toLowerCase().trim()).filter(Boolean));
  const existingCpfs = new Set(currentUsers.map((u) => (u.cpf || '').replace(/\D/g, '')).filter(Boolean));
  const existingNames = new Set(currentUsers.map((u) => (u.name || '').toLowerCase().trim()).filter(Boolean));

  for (const emp of legacyList) {
    const empAny = emp as any;
    const normEmail = (emp.email || '').toLowerCase().trim();
    const normCpf = (emp.document || empAny.cpf || '').replace(/\D/g, '');
    const normName = (emp.name || '').toLowerCase().trim();

    // Check if already migrated or matching existing user
    const matchById = existingIds.has(emp.id);
    const matchByEmail = normEmail && existingEmails.has(normEmail);
    const matchByCpf = normCpf && normCpf.length === 11 && existingCpfs.has(normCpf);
    const matchByName = normName && existingNames.has(normName);

    if (matchById || matchByEmail || matchByCpf || matchByName) {
      report.ignoredCount++;
      // If user exists, check if we need to enrich missing data in TenantUser
      const targetIdx = updatedUsersList.findIndex(
        (u) =>
          u.id === emp.id ||
          (normEmail && (u.email || '').toLowerCase().trim() === normEmail) ||
          (normCpf && normCpf.length === 11 && (u.cpf || '').replace(/\D/g, '') === normCpf)
      );

      if (targetIdx !== -1) {
        const existing = updatedUsersList[targetIdx];
        let enriched = false;
        const copy = { ...existing };

        if (!copy.cpf && (emp.document || empAny.cpf)) {
          copy.cpf = emp.document || empAny.cpf;
          enriched = true;
          report.inconsistencies.push(`CPF enriquecido para o usuário ${copy.name}`);
        }
        if (!copy.phone && emp.phone) {
          copy.phone = emp.phone;
          enriched = true;
          report.inconsistencies.push(`Telefone enriquecido para o usuário ${copy.name}`);
        }
        if (!copy.cargo && emp.role) {
          copy.cargo = emp.role;
          enriched = true;
        }

        if (enriched) {
          updatedUsersList[targetIdx] = copy;
        }
      }
      continue;
    }

    // Convert Employee to new TenantUser
    const newPerfil: TenantUserPerfil = mapEmployeeRoleToPerfil(emp.accessRole, emp.role);
    const newStatus: TenantUserStatus = empAny.active === false ? 'Inativo' : 'Ativo';

    const migratedUser: TenantUser = {
      id: emp.id || `usr-migrated-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      tenantId: tenantId,
      uid: empAny.uid || `uid-${emp.id}`,
      name: emp.name || 'Funcionário Legado',
      cpf: emp.document || empAny.cpf || '',
      phone: emp.phone || '',
      email: emp.email || `${emp.id}@tenant.local`,
      cargo: emp.role || 'Técnico de Campo',
      perfil: newPerfil,
      status: newStatus,
      photoUrl: empAny.photoUrl || empAny.photo || emp.signatureUrl || '',
      createdAt: emp.createdAt || new Date().toISOString(),
      createdBy: 'Migração de Funcionários Legados',
      observations: `Migrado do cadastro antigo de funcionários (ID Original: ${emp.id}).`
    };

    updatedUsersList.push(migratedUser);
    report.migratedUsers.push(migratedUser);
    report.migratedCount++;

    existingIds.add(migratedUser.id);
    if (normEmail) existingEmails.add(normEmail);
    if (normCpf && normCpf.length === 11) existingCpfs.add(normCpf);
    if (normName) existingNames.add(normName);
  }

  // Persist updated list to LocalStorage if changes were made
  if (report.migratedCount > 0 || report.inconsistencies.length > 0) {
    const storageKey = getTenantKey('users', tenantId);
    localStorage.setItem(storageKey, JSON.stringify(updatedUsersList));

    // Save migrated users to Firestore if connected
    if (db) {
      for (const newU of report.migratedUsers) {
        try {
          const userDocRef = doc(db, 'companies', tenantId, 'users', newU.id);
          await setDoc(userDocRef, newU, { merge: true });
        } catch (e) {
          console.warn(`Erro ao salvar usuário migrado ${newU.id} no Firestore:`, e);
        }
      }
    }

    // Log audit event
    await logTenantEvent({
      companyId: tenantId,
      userId: 'usr-system',
      userName: loggedUserName,
      userRole: 'Administrador',
      action: 'Edição',
      module: 'Usuários e Cargos',
      description: `Migração automatizada da Build 1.2.2 concluída: ${report.migratedCount} funcionários migrados, ${report.ignoredCount} já existentes.`,
      affectedRecord: `Tenant Users: ${tenantId}`,
      result: 'Sucesso'
    });
  }

  return { updatedUsers: updatedUsersList, report };
}
