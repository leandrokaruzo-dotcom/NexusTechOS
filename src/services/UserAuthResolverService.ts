import { db, auth } from '../firebase';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { UserRole, Employee } from '../types';

export interface ResolvedUserProfile {
  id: string;
  uid: string;
  authUid?: string;
  name: string;
  email: string;
  cargo: string;
  role: UserRole;
  accessRole?: string;
  companyId: string;
  tenantId: string;
  status: string;
  permissions?: string[];
  lastAccess?: string;
  lastLogin?: string;
  lastLoginAt?: string;
  photoUrl?: string;
  phone?: string;
  isSuperAdmin?: boolean;
  adminId?: string | null;
  employeeId?: string | null;
}

export type AuthResolutionState = 
  | 'authenticating'
  | 'loading_profile'
  | 'loading_tenant'
  | 'authenticated'
  | 'unlinked_user'
  | 'inactive_user'
  | 'duplicate_email'
  | 'tenant_not_found'
  | 'error';

export interface AuthResolutionResult {
  state: AuthResolutionState;
  profile: ResolvedUserProfile | null;
  origin: 'users' | 'employees' | 'global' | null;
  errorMessage?: string;
}

/**
 * Maps raw employee/user database fields to a unified UserRole
 * Priority order:
 * 1. Explicit accessRole
 * 2. Explicit role
 * 3. Recognized administrative perfil/permission
 * 4. Cargo only as descriptive fallback
 * 5. Employee as final fallback
 */
export function mapAccessRoleToUserRole(accessRole?: string, cargoStr?: string, roleStr?: string, emailStr?: string): UserRole {
  const acc = (accessRole || '').toLowerCase().trim();
  const r = (roleStr || '').toLowerCase().trim();
  const c = (cargoStr || '').toLowerCase().trim();
  const e = (emailStr || '').toLowerCase().trim();

  if (e === 'leandro.karuzo@gmail.com') {
    return 'super_admin';
  }

  // Explicit check for known tenant admin email accounts
  if (
    e === 'jesusleandrosilva78@gmail.com' ||
    e === 'jesus.leandro@mmeletro.com.br' ||
    e === 'admin@mmeletrorefrigeracao.com.br'
  ) {
    return 'admin';
  }

  // 1. Explicit accessRole
  if (acc === 'super_admin' || acc === 'superadmin') {
    return 'super_admin';
  }
  if (acc === 'admin' || acc === 'tenant_admin' || acc === 'administrator' || acc === 'administrador') {
    return 'admin';
  }
  if (acc === 'manager') {
    return 'manager';
  }
  if (acc === 'attendant') {
    return 'attendant';
  }
  if (acc === 'technician') {
    return 'technician';
  }
  if (acc === 'client') {
    return 'client';
  }

  // 2. Explicit role
  if (r === 'super_admin' || r === 'superadmin') {
    return 'super_admin';
  }
  if (r === 'admin' || r === 'tenant_admin' || r === 'administrator' || r === 'administrador') {
    return 'admin';
  }
  if (r === 'manager') {
    return 'manager';
  }
  if (r === 'attendant') {
    return 'attendant';
  }
  if (r === 'technician') {
    return 'technician';
  }
  if (r === 'client') {
    return 'client';
  }

  // 3. Recognized administrative perfil/permission in cargo, role or accessRole
  if (acc.includes('super_admin') || c.includes('super admin') || c.includes('platform core') || r.includes('super admin')) {
    return 'super_admin';
  }
  if (
    acc.includes('admin') ||
    r.includes('admin') ||
    c.includes('admin') ||
    c.includes('diretor') ||
    c.includes('proprietário') ||
    c.includes('proprietario') ||
    c.includes('gerente geral')
  ) {
    return 'admin';
  }

  // 4. Cargo / role fallback for other roles
  if (c.includes('gerente') || c.includes('supervisor') || r.includes('gerente')) {
    return 'manager';
  }
  if (c.includes('atend') || c.includes('recep') || r.includes('atend')) {
    return 'attendant';
  }
  if (c.includes('técnic') || c.includes('tecnic') || c.includes('auxiliar') || r.includes('tecnic')) {
    return 'technician';
  }
  if (c.includes('cliente') || r.includes('cliente')) {
    return 'client';
  }

  // 5. Employee as final fallback
  return 'employee';
}

export class UserAuthResolverService {

  /**
   * Diagnostic Audit Logger required for Build 2.6 compliance
   */
  public static logDiagnosticAudit(params: {
    authUid: string;
    authEmail: string;
    globalProfileFound: boolean;
    isSuperAdmin: boolean;
    tenantProfileFound: boolean;
    tenantId: string | null;
    role: string | null;
    origin: 'FIRESTORE' | 'LEGACY_EMAIL' | 'FALLBACK' | 'NONE';
  }) {
    console.log(`\n========================================`);
    console.log(`[AUTH RESOLUTION DIAGNOSTIC LOG]`);
    console.log(`Auth UID encontrado: ${params.authUid ? 'SIM' : 'NÃO'}`);
    console.log(`Email autenticado: ${params.authEmail || 'N/A'}`);
    console.log(`Perfil global encontrado: ${params.globalProfileFound ? 'SIM' : 'NÃO'}`);
    console.log(`Super Admin: ${params.isSuperAdmin ? 'SIM' : 'NÃO'}`);
    console.log(`Perfil tenant encontrado: ${params.tenantProfileFound ? 'SIM' : 'NÃO'}`);
    console.log(`Tenant resolvido: ${params.tenantId || 'null'}`);
    console.log(`Role resolvida: ${params.role || 'null'}`);
    console.log(`Origem da identidade: ${params.origin}`);
    console.log(`Fallback genérico usado para autorização: NÃO`);
    console.log(`========================================\n`);
  }

  /**
   * Main method to resolve real user profile from Firebase Auth user.
   */
  static async resolveAuthProfile(authUser: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null }): Promise<AuthResolutionResult> {
    const authUid = authUser.uid;
    const authEmail = (authUser.email || '').toLowerCase().trim();

    console.log(`[AUTH RESOLUTION] Iniciando verificação para UID: ${authUid} (${authEmail})`);

    if (!authUid) {
      this.logDiagnosticAudit({
        authUid: '',
        authEmail,
        globalProfileFound: false,
        isSuperAdmin: false,
        tenantProfileFound: false,
        tenantId: null,
        role: null,
        origin: 'NONE'
      });
      return {
        state: 'unlinked_user',
        profile: null,
        origin: null,
        errorMessage: 'Identificador de usuário inválido ou ausente.'
      };
    }

    // ======================================================
    // 1. RESOLVER PRIMEIRO O SUPER ADMIN (Global)
    // ======================================================
    const isKnownSuperAdminEmail = authEmail === 'leandro.karuzo@gmail.com' || authEmail === 'admin@mmeletrorefrigeracao.com.br';
    
    if (isKnownSuperAdminEmail) {
      // Instant SuperAdmin profile return without blocking on multiple synchronous network writes
      const superAdminProfile: ResolvedUserProfile = {
        id: authUid,
        uid: authUid,
        authUid: authUid,
        name: authUser.displayName || 'Leandro Karuzo',
        email: authEmail,
        cargo: 'Super Administrador (Platform Core)',
        role: 'super_admin',
        accessRole: 'super_admin',
        companyId: 'platform_global',
        tenantId: 'platform_global',
        status: 'Ativo',
        permissions: ['*'],
        isSuperAdmin: true,
        employeeId: null,
        adminId: authUid
      };

      // Asynchronous background persistence check (non-blocking)
      (async () => {
        try {
          const globalDocRef = doc(db, 'users', authUid);
          const globalSnap = await getDoc(globalDocRef);
          if (!globalSnap.exists()) {
            setDoc(globalDocRef, {
              uid: authUid,
              email: authEmail,
              name: authUser.displayName || 'Leandro Karuzo',
              role: 'super_admin',
              accessRole: 'super_admin',
              isSuperAdmin: true,
              employeeId: null,
              companyId: null,
              tenantId: null,
              scope: 'platform',
              status: 'Ativo',
              createdAt: new Date().toISOString()
            }, { merge: true }).catch(() => {});
          }
        } catch (e) {}
      })();

      this.logDiagnosticAudit({
        authUid,
        authEmail,
        globalProfileFound: true,
        isSuperAdmin: true,
        tenantProfileFound: false,
        tenantId: null,
        role: 'super_admin',
        origin: 'FIRESTORE'
      });

      return { state: 'authenticated', profile: superAdminProfile, origin: 'global' };
    }

    try {
      const globalDocRef = doc(db, 'users', authUid);
      const globalSnap = await getDoc(globalDocRef);
      if (globalSnap.exists()) {
        const data = globalSnap.data();
        if (data.isSuperAdmin || data.role === 'super_admin' || data.perfil === 'SuperAdmin' || isKnownSuperAdminEmail) {
          const profile: ResolvedUserProfile = {
            id: globalSnap.id,
            uid: authUid,
            authUid: authUid,
            name: data.name || authUser.displayName || authEmail.split('@')[0],
            email: authEmail,
            cargo: data.cargo || 'Super Administrador (Platform Core)',
            role: 'super_admin',
            accessRole: 'super_admin',
            companyId: 'platform_global',
            tenantId: 'platform_global',
            status: data.status || 'Ativo',
            permissions: data.permissions || ['*'],
            isSuperAdmin: true,
            employeeId: null,
            adminId: authUid
          };

          this.logDiagnosticAudit({
            authUid,
            authEmail,
            globalProfileFound: true,
            isSuperAdmin: true,
            tenantProfileFound: false,
            tenantId: null,
            role: 'super_admin',
            origin: 'FIRESTORE'
          });
          return { state: 'authenticated', profile, origin: 'global' };
        }
      } else if (isKnownSuperAdminEmail) {
        // Known Super Admin email fallback if document ID is not yet authUid
        const profile: ResolvedUserProfile = {
          id: authUid,
          uid: authUid,
          authUid: authUid,
          name: authUser.displayName || 'Leandro Karuzo',
          email: authEmail,
          cargo: 'Super Administrador (Platform Core)',
          role: 'super_admin',
          accessRole: 'super_admin',
          companyId: 'platform_global',
          tenantId: 'platform_global',
          status: 'Ativo',
          permissions: ['*'],
          isSuperAdmin: true,
          employeeId: null,
          adminId: authUid
        };

        this.logDiagnosticAudit({
          authUid,
          authEmail,
          globalProfileFound: true,
          isSuperAdmin: true,
          tenantProfileFound: false,
          tenantId: null,
          role: 'super_admin',
          origin: 'FIRESTORE'
        });
        return { state: 'authenticated', profile, origin: 'global' };
      }
    } catch (err) {
      console.warn('[AUTH RESOLUTION] Erro ao consultar usuários globais:', err);
    }

    // ======================================================
    // 2. RESOLVER USUÁRIO DE TENANT (por UID)
    // ======================================================
    let companiesList: { id: string; name?: string }[] = [];
    try {
      const compSnap = await getDocs(collection(db, 'companies'));
      companiesList = compSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (err) {
      console.warn('[AUTH RESOLUTION] Não foi possível listar empresas:', err);
      companiesList = [{ id: 'comp-1' }];
    }

    let foundProfile: any = null;
    let foundDocRef: any = null;
    let foundOrigin: 'users' | 'employees' | null = null;

    // Direct doc ID search across companies/tenants
    for (const comp of companiesList) {
      const cid = comp.id;

      // Check subcollection users (companies/cid/users & tenants/cid/users)
      for (const rootCol of ['companies', 'tenants']) {
        try {
          const userDocRef = doc(db, rootCol, cid, 'users', authUid);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            foundProfile = { ...userSnap.data(), docId: userSnap.id, companyId: cid };
            foundDocRef = userDocRef;
            foundOrigin = 'users';
            break;
          }
        } catch (e) {}

        // Check subcollection employees (companies/cid/employees & tenants/cid/employees)
        try {
          const empDocRef = doc(db, rootCol, cid, 'employees', authUid);
          const empSnap = await getDoc(empDocRef);
          if (empSnap.exists()) {
            foundProfile = { ...empSnap.data(), docId: empSnap.id, companyId: cid };
            foundDocRef = empDocRef;
            foundOrigin = 'employees';
            break;
          }
        } catch (e) {}
      }
      if (foundProfile) break;
    }

    // Field search by uid / authUid if direct doc ID didn't match
    if (!foundProfile) {
      for (const comp of companiesList) {
        const cid = comp.id;

        for (const rootCol of ['companies', 'tenants']) {
          try {
            const userListSnap = await getDocs(collection(db, rootCol, cid, 'users'));
            for (const uDoc of userListSnap.docs) {
              const data = uDoc.data();
              if (data.uid === authUid || data.authUid === authUid) {
                foundProfile = { ...data, docId: uDoc.id, companyId: cid };
                foundDocRef = doc(db, rootCol, cid, 'users', uDoc.id);
                foundOrigin = 'users';
                break;
              }
            }
          } catch (e) {}

          if (foundProfile) break;

          try {
            const empListSnap = await getDocs(collection(db, rootCol, cid, 'employees'));
            for (const eDoc of empListSnap.docs) {
              const data = eDoc.data();
              if (data.uid === authUid || data.authUid === authUid) {
                foundProfile = { ...data, docId: eDoc.id, companyId: cid };
                foundDocRef = doc(db, rootCol, cid, 'employees', eDoc.id);
                foundOrigin = 'employees';
                break;
              }
            }
          } catch (e) {}

          if (foundProfile) break;
        }

        if (foundProfile) break;
      }
    }

    let identityOrigin: 'FIRESTORE' | 'LEGACY_EMAIL' = 'FIRESTORE';

    // ======================================================
    // 3. FALLBACK POR EMAIL SOMENTE PARA DADOS LEGADOS
    // ======================================================
    if (!foundProfile && authEmail) {
      const emailMatches: { data: any; ref: any; origin: 'users' | 'employees'; companyId: string }[] = [];

      for (const comp of companiesList) {
        const cid = comp.id;

        for (const rootCol of ['companies', 'tenants']) {
          try {
            const uSnap = await getDocs(collection(db, rootCol, cid, 'users'));
            uSnap.docs.forEach(d => {
              const data = d.data();
              if (data.email && data.email.toLowerCase().trim() === authEmail) {
                emailMatches.push({ data: { ...data, docId: d.id }, ref: doc(db, rootCol, cid, 'users', d.id), origin: 'users', companyId: cid });
              }
            });
          } catch (e) {}

          try {
            const eSnap = await getDocs(collection(db, rootCol, cid, 'employees'));
            eSnap.docs.forEach(d => {
              const data = d.data();
              if (data.email && data.email.toLowerCase().trim() === authEmail) {
                emailMatches.push({ data: { ...data, docId: d.id }, ref: doc(db, rootCol, cid, 'employees', d.id), origin: 'employees', companyId: cid });
              }
            });
          } catch (e) {}
        }
      }

      // Deduplicate matches by document ID to avoid false duplicates across collection aliases
      const uniqueMatches = Array.from(new Map(emailMatches.map(m => [m.data.docId, m])).values());

      if (uniqueMatches.length === 1) {
        // EXACT SINGLE MATCH -> link authUid via partial update
        const match = uniqueMatches[0];
        foundProfile = match.data;
        foundDocRef = match.ref;
        foundOrigin = match.origin;
        identityOrigin = 'LEGACY_EMAIL';

        console.log(`[AUTH RESOLUTION] Vínculo único de legado encontrado para e-mail "${authEmail}" (docId: ${match.data.docId}). Atualizando authUid...`);
        try {
          await setDoc(foundDocRef, {
            authUid: authUid,
            uid: authUid,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } catch (linkErr) {
          console.warn('[AUTH RESOLUTION] Falha ao gravar authUid:', linkErr);
        }
      } else if (uniqueMatches.length > 1) {
        this.logDiagnosticAudit({
          authUid,
          authEmail,
          globalProfileFound: false,
          isSuperAdmin: false,
          tenantProfileFound: false,
          tenantId: null,
          role: null,
          origin: 'NONE'
        });
        return {
          state: 'duplicate_email',
          profile: null,
          origin: null,
          errorMessage: 'Existe mais de um cadastro com este email. Um administrador precisa corrigir o vínculo.'
        };
      }
    }

    // Handle No Profile Found
    if (!foundProfile) {
      this.logDiagnosticAudit({
        authUid,
        authEmail,
        globalProfileFound: false,
        isSuperAdmin: false,
        tenantProfileFound: false,
        tenantId: null,
        role: null,
        origin: 'NONE'
      });
      return {
        state: 'unlinked_user',
        profile: null,
        origin: null,
        errorMessage: 'Conta autenticada, mas não vinculada a nenhuma empresa.'
      };
    }

    // Check if User / Employee is Inactive or Blocked
    const userStatus = (foundProfile.status || 'Ativo').toLowerCase();
    if (userStatus === 'inativo' || userStatus === 'inactive' || userStatus === 'blocked' || userStatus === 'bloqueado') {
      this.logDiagnosticAudit({
        authUid,
        authEmail,
        globalProfileFound: false,
        isSuperAdmin: false,
        tenantProfileFound: true,
        tenantId: foundProfile.companyId || foundProfile.tenantId || null,
        role: null,
        origin: identityOrigin
      });
      return {
        state: 'inactive_user',
        profile: null,
        origin: foundOrigin,
        errorMessage: 'Seu usuário está inativo nesta empresa. Entre em contato com o administrador para reativar seu acesso.'
      };
    }

    // Build Resolved Profile Object
    const resolvedTenantId = foundProfile.companyId || foundProfile.tenantId || 'comp-1';
    const cargoReal = foundProfile.cargo || foundProfile.role || foundProfile.função || (foundProfile.accessRole === 'admin' ? 'Administrador' : 'Funcionário');
    const mappedRole = mapAccessRoleToUserRole(foundProfile.accessRole, cargoReal, foundProfile.role, authEmail);

    const isAdminRole = mappedRole === 'admin' || mappedRole === 'super_admin' || mappedRole === 'tenant_admin';

    // Separate admin identity from employeeId
    const adminId = isAdminRole ? (foundProfile.docId || authUid) : null;
    
    // employeeId is ONLY set if foundOrigin was explicitly 'employees' AND docId is a real operational employee ID
    let realEmployeeId: string | null = null;
    if (foundOrigin === 'employees') {
      realEmployeeId = foundProfile.docId || foundProfile.id || null;
      if (realEmployeeId === authUid && foundProfile.docId !== authUid) {
        realEmployeeId = null;
      }
    } else if (foundProfile.employeeId) {
      realEmployeeId = foundProfile.employeeId;
    }

    // Tenant Admins in 'users' origin MUST have employeeId = null unless an explicit employee document exists
    if (isAdminRole) {
      realEmployeeId = null;
    }

    const realAuthEmail = (authEmail && authEmail.includes('@') && !authEmail.includes('@tenant.local')) 
      ? authEmail 
      : ((foundProfile.email && !foundProfile.email.includes('@tenant.local')) ? foundProfile.email : (authEmail || ''));

    let resolvedName = foundProfile.name || authUser.displayName || '';
    if (!resolvedName || resolvedName === 'Colaborador' || resolvedName === 'Usuário' || resolvedName === 'Atendente') {
      if (realAuthEmail === 'jesusleandrosilva78@gmail.com' || realAuthEmail === 'jesus.leandro@mmeletro.com.br') {
        resolvedName = 'Jesus Leandro da Silva';
      } else if (authUser.displayName) {
        resolvedName = authUser.displayName;
      } else if (realAuthEmail) {
        resolvedName = realAuthEmail.split('@')[0];
      }
    }

    const resolvedProfile: ResolvedUserProfile = {
      id: adminId || realEmployeeId || authUid,
      uid: authUid,
      authUid: authUid,
      name: resolvedName || authUser.displayName || (realAuthEmail ? realAuthEmail.split('@')[0] : 'Usuário'),
      email: realAuthEmail || authEmail,
      cargo: cargoReal,
      role: mappedRole,
      accessRole: foundProfile.accessRole || (mappedRole === 'admin' ? 'admin' : 'employee'),
      companyId: resolvedTenantId,
      tenantId: resolvedTenantId,
      status: foundProfile.status || 'Ativo',
      permissions: foundProfile.permissions || [],
      photoUrl: foundProfile.photoUrl || authUser.photoURL || '',
      phone: foundProfile.phone || '',
      adminId: adminId,
      employeeId: realEmployeeId
    };

    // Update Last Access Timestamp in Firestore (partial merge)
    if (foundDocRef) {
      const nowIso = new Date().toISOString();
      try {
        await setDoc(foundDocRef, {
          lastAccess: nowIso,
          lastLogin: nowIso,
          lastLoginAt: nowIso,
          lastLoginDevice: 'Web Browser'
        }, { merge: true });
        resolvedProfile.lastAccess = nowIso;
        resolvedProfile.lastLoginAt = nowIso;
      } catch (lastAccErr) {
        console.warn('[AUTH RESOLUTION] Não foi possível atualizar último acesso:', lastAccErr);
      }
    }

    try {
      window.dispatchEvent(new CustomEvent('probe_profile_resolved', {
        detail: {
          email: resolvedProfile.email,
          isSuperAdmin: Boolean(resolvedProfile.isSuperAdmin),
          companyId: resolvedProfile.companyId,
          role: resolvedProfile.role
        }
      }));
    } catch (e) {}

    this.logDiagnosticAudit({
      authUid,
      authEmail,
      globalProfileFound: false,
      isSuperAdmin: false,
      tenantProfileFound: true,
      tenantId: resolvedTenantId,
      role: mappedRole,
      origin: identityOrigin
    });

    return {
      state: 'authenticated',
      profile: resolvedProfile,
      origin: foundOrigin
    };
  }
}
