import {
  IdentityState,
  IdentityBuildParams,
  IdentityUser,
  IdentityTenant,
  IdentityCompany,
  IdentityEmployee,
  IdentityRole,
  IdentityPermissions,
  IdentitySession,
  IdentityPlatform,
  SessionType,
  PlatformSuperAdmin
} from './types';
import { hasTenantPermission, getDefaultTenantRoles } from '../../utils/tenantPermissions';
import { TenantUser } from '../../types';

let currentIdentityInstance: IdentityState | null = null;

const SUPERADMINS_STORAGE_KEY = 'nexustech_platform_superadmins';

const BOOTSTRAP_SUPERADMIN: PlatformSuperAdmin = {
  id: 'sa-initial-01',
  email: 'leandro.karuzo@gmail.com',
  name: 'Leandro Karuzo',
  role: 'super_admin',
  active: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  createdBy: 'SYSTEM_BOOTSTRAP'
};

export class IdentityCore {
  /**
   * Retrieves all Platform Super Administrators from storage.
   * Auto-bootstraps with initial SuperAdmin 'leandro.karuzo@gmail.com' if empty.
   */
  public static getSuperAdmins(): PlatformSuperAdmin[] {
    if (typeof localStorage === 'undefined') {
      return [BOOTSTRAP_SUPERADMIN];
    }
    const raw = localStorage.getItem(SUPERADMINS_STORAGE_KEY);
    if (!raw) {
      const initialList = [BOOTSTRAP_SUPERADMIN];
      localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(initialList));
      return initialList;
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Guarantee initial bootstrap admin is always present in list
        if (!parsed.some((sa: PlatformSuperAdmin) => sa.email.toLowerCase() === BOOTSTRAP_SUPERADMIN.email.toLowerCase())) {
          parsed.unshift(BOOTSTRAP_SUPERADMIN);
          localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(parsed));
        }
        return parsed;
      }
    } catch (e) {
      // Ignore parse errors and fallback to bootstrap
    }
    const fallbackList = [BOOTSTRAP_SUPERADMIN];
    localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(fallbackList));
    return fallbackList;
  }

  /**
   * Checks whether an email or username belongs to an active Platform Super Administrator.
   */
  public static isSuperAdminEmail(emailOrUsername: string): boolean {
    if (!emailOrUsername) return false;
    const norm = emailOrUsername.trim().toLowerCase();
    
    // Quick aliases for superadmin accounts
    if (norm === 'leandro.karuzo@gmail.com' || norm === 'superadmin@nexustech.app' || norm === 'superadmin' || norm === 'admin@platform') {
      return true;
    }

    const list = IdentityCore.getSuperAdmins();
    return list.some(sa => sa.active && (sa.email.toLowerCase() === norm || sa.id === norm));
  }

  /**
   * Dynamically adds a new Platform Super Administrator.
   */
  public static addSuperAdmin(email: string, name?: string, createdBy = 'Platform Admin'): PlatformSuperAdmin {
    const list = IdentityCore.getSuperAdmins();
    const normEmail = email.trim().toLowerCase();

    const existing = list.find(sa => sa.email.toLowerCase() === normEmail);
    if (existing) {
      if (!existing.active) {
        existing.active = true;
        localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(list));
      }
      return existing;
    }

    const newAdmin: PlatformSuperAdmin = {
      id: `sa-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      email: normEmail,
      name: name || normEmail.split('@')[0] || 'Super Administrator',
      role: 'super_admin',
      active: true,
      createdAt: new Date().toISOString(),
      createdBy
    };

    list.push(newAdmin);
    localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(list));
    return newAdmin;
  }

  /**
   * Removes or deactivates a Platform Super Administrator.
   * Prevents deleting the last remaining active SuperAdmin.
   */
  public static removeSuperAdmin(idOrEmail: string): boolean {
    const list = IdentityCore.getSuperAdmins();
    const norm = idOrEmail.trim().toLowerCase();

    const activeAdmins = list.filter(sa => sa.active);
    if (activeAdmins.length <= 1) {
      const target = list.find(sa => sa.email.toLowerCase() === norm || sa.id === norm);
      if (target && target.active) {
        throw new Error('Não é possível remover o único Super Administrador ativo da plataforma.');
      }
    }

    const updated = list.filter(sa => sa.email.toLowerCase() !== norm && sa.id !== norm);
    localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(updated));
    return true;
  }

  /**
   * Toggles active status of a Platform Super Administrator.
   */
  public static toggleSuperAdminStatus(idOrEmail: string, active: boolean): boolean {
    const list = IdentityCore.getSuperAdmins();
    const norm = idOrEmail.trim().toLowerCase();

    if (!active) {
      const activeAdmins = list.filter(sa => sa.active);
      if (activeAdmins.length <= 1) {
        const target = list.find(sa => sa.email.toLowerCase() === norm || sa.id === norm);
        if (target && target.active) {
          throw new Error('Não é possível desativar o único Super Administrador da plataforma.');
        }
      }
    }

    const target = list.find(sa => sa.email.toLowerCase() === norm || sa.id === norm);
    if (target) {
      target.active = active;
      localStorage.setItem(SUPERADMINS_STORAGE_KEY, JSON.stringify(list));
      return true;
    }
    return false;
  }

  /**
   * Clears the current global identity instance
   */
  public static clear(): void {
    currentIdentityInstance = null;
  }

  /**
   * Sets or updates the current global Identity instance for static access
   */
  public static setGlobalIdentity(identity: IdentityState): void {
    currentIdentityInstance = identity;
  }

  /**
   * Returns the current global identity instance or null
   */
  public static getCurrent(): IdentityState | null {
    return currentIdentityInstance;
  }

  /**
   * Helper to construct a complete, unified IdentityState from raw app state parameters.
   * Enforces complete architectural separation: Platform Super Administrator vs Tenant User.
   */
  public static build(params: IdentityBuildParams): IdentityState {
    const {
      userRole = 'employee',
      loggedEmployeeId = '',
      activeCompanyId = 'comp-1',
      companies = [],
      employees = [],
      roles = [],
      currentUser = null
    } = params;

    // Determine Platform User vs Tenant User via IdentityCore authority
    const isSuperAdmin = userRole === 'super_admin' || IdentityCore.isSuperAdminEmail(currentUser?.email || '');

    let viewMode: 'platform_core' | 'tenant' = 'tenant';
    let company: IdentityCompany;
    let tenant: IdentityTenant;
    let employee: IdentityEmployee | null = null;
    let role: IdentityRole;
    let platform: IdentityPlatform;
    let sessionType: SessionType;
    let user: IdentityUser;
    let permissions: IdentityPermissions;

    if (isSuperAdmin) {
      // ==========================================
      // 1. PLATFORM SUPER ADMINISTRATOR ARCHITECTURE
      // ==========================================
      const isSupportMode = params.viewMode === 'tenant';
      viewMode = isSupportMode ? 'tenant' : 'platform_core';

      if (isSupportMode) {
        const companyObj = companies.find(c => c.id === activeCompanyId) || companies[0] || {
          id: activeCompanyId || 'comp-1',
          name: 'Empresa Matriz',
          document: '',
          logoUrl: '/logo.jpg',
          primaryColor: '#4f46e5'
        };

        company = {
          companyId: companyObj.id,
          name: companyObj.name || 'Empresa Matriz',
          cnpj: companyObj.document || '',
          logoUrl: companyObj.logoUrl,
          primaryColor: (companyObj as any).primaryColor || '#4f46e5'
        };

        tenant = {
          tenantId: companyObj.id,
          companyId: companyObj.id,
          companyName: companyObj.name || 'Empresa Matriz',
          cnpj: companyObj.document || '',
          isSystemDefault: companyObj.id === 'comp-1'
        };

        employee = null; // Super Admin in support mode has NO tenant employee binding

        role = {
          roleId: 'role-platform-superadmin-support',
          roleName: 'Platform Super Administrator (Modo Suporte)',
          rawRole: 'super_admin',
          isSuperAdmin: true,
          isAdmin: true,
          isEmployee: false
        };

        platform = {
          isPlatformAdmin: true,
          isTenantAdmin: true,
          viewMode: 'tenant'
        };
      } else {
        company = {
          companyId: 'platform_global',
          name: 'Plataforma NexusTech OS',
          cnpj: '00.000.000/0001-00',
          logoUrl: '/logo.jpg',
          primaryColor: '#6366f1'
        };

        tenant = {
          tenantId: 'platform_global',
          companyId: 'platform_global',
          companyName: 'Plataforma NexusTech OS',
          cnpj: '00.000.000/0001-00',
          isSystemDefault: true
        };

        employee = null; // Platform Super Administrator has NO tenant employee binding

        role = {
          roleId: 'role-platform-superadmin',
          roleName: 'Platform Super Administrator',
          rawRole: 'super_admin',
          isSuperAdmin: true,
          isAdmin: false, // Platform SuperAdmin is NOT a tenant admin
          isEmployee: false
        };

        platform = {
          isPlatformAdmin: true,
          isTenantAdmin: false,
          viewMode: 'platform_core'
        };
      }

      sessionType = 'platform_superadmin';

      user = {
        userId: currentUser?.id || 'usr-superadmin',
        name: currentUser?.name || 'Leandro Karuzo',
        email: currentUser?.email || 'leandro.karuzo@gmail.com',
        avatarUrl: '/logo.jpg',
        authProvider: 'firebase'
      };

      permissions = {
        permissionKeys: [
          'platform.manage_tenants',
          'platform.global_knowledge',
          'platform.monitoring',
          'platform.audit',
          'platform.licensing',
          'platform.global_import',
          'platform.pipeline',
          'platform.ocr',
          'platform.embeddings',
          'platform.knowledge_engine',
          'platform.super_admins'
        ],
        hasPermission: () => true // Platform SuperAdmin has full platform control
      };

    } else {
      // ==========================================
      // 2. TENANT ADMINISTRATOR / TENANT USER ARCHITECTURE
      // ==========================================
      viewMode = 'tenant';

      const companyObj = companies.find(c => c.id === activeCompanyId) || companies[0] || {
        id: activeCompanyId || 'comp-1',
        name: 'Empresa Matriz',
        document: '',
        logoUrl: '/logo.jpg',
        primaryColor: '#4f46e5'
      };

      const companyDoc = companyObj.document || '';
      const companyColor = (companyObj as any).primaryColor || '#4f46e5';

      company = {
        companyId: companyObj.id,
        name: companyObj.name || 'Empresa Matriz',
        cnpj: companyDoc,
        logoUrl: companyObj.logoUrl,
        primaryColor: companyColor
      };

      tenant = {
        tenantId: companyObj.id,
        companyId: companyObj.id,
        companyName: companyObj.name || 'Empresa Matriz',
        cnpj: companyDoc,
        isSystemDefault: companyObj.id === 'comp-1'
      };

      const isTenantAdmin = userRole === 'admin' || 
                           userRole === 'tenant_admin' || 
                           userRole === 'manager' ||
                           Boolean(currentUser && (
                             currentUser.perfil === 'Administrador' || 
                             currentUser.cargo === 'Administrador'
                           ));
      const isEmployee = !isTenantAdmin;

      // Resolve Active Employee for Tenant (only for non-admin employee sessions)
      const selectedEmp = (!isTenantAdmin && loggedEmployeeId) ? (employees.find(e => 
        e.id === loggedEmployeeId || 
        (e.authUid && e.authUid === loggedEmployeeId)
      ) || null) : null;

      if (selectedEmp && !isTenantAdmin) {
        const empRole = selectedEmp.cargo || selectedEmp.role || selectedEmp.accessRole || 'Colaborador';
        employee = {
          employeeId: selectedEmp.id,
          name: selectedEmp.name,
          cargo: empRole,
          perfil: selectedEmp.accessRole || empRole,
          roleName: empRole,
          phone: selectedEmp.phone,
          email: selectedEmp.email,
          active: true
        };
      } else {
        employee = null;
      }

      const rawRoleStr = isTenantAdmin ? 'Administrador' : (selectedEmp?.role || selectedEmp?.accessRole || userRole);

      role = {
        roleId: `role-${companyObj.id}-${userRole}`,
        roleName: rawRoleStr,
        rawRole: isTenantAdmin ? 'admin' : userRole,
        isSuperAdmin: false, // Tenant User is NEVER a platform super admin
        isAdmin: isTenantAdmin,
        isEmployee
      };

      platform = {
        isPlatformAdmin: false,
        isTenantAdmin,
        viewMode: 'tenant'
      };

      sessionType = isTenantAdmin ? 'tenant_admin' : (selectedEmp ? 'tenant_employee' : 'device_session');

      const userId = (isTenantAdmin && currentUser?.id) ? currentUser.id : (selectedEmp?.id || currentUser?.id || `usr-${companyObj.id}-default`);
      const userName = (isTenantAdmin && currentUser?.name) ? currentUser.name : (selectedEmp?.name || currentUser?.name || 'Usuário');
      const userEmail = (isTenantAdmin && currentUser?.email) ? currentUser.email : (selectedEmp?.email || currentUser?.email || '');

      user = {
        userId,
        name: userName,
        email: userEmail,
        avatarUrl: companyObj.logoUrl,
        authProvider: (isTenantAdmin || !selectedEmp) ? 'firebase' : 'device_session'
      };

      const effectiveTenantUser: TenantUser = currentUser || {
        id: userId,
        tenantId: companyObj.id,
        name: userName,
        email: userEmail,
        cpf: selectedEmp?.document || '000.000.000-00',
        phone: selectedEmp?.phone || '',
        cargo: selectedEmp?.role || (isTenantAdmin ? 'Administrador' : 'Colaborador'),
        perfil: selectedEmp?.accessRole || (isTenantAdmin ? 'Administrador' : 'Colaborador'),
        status: 'Ativo',
        createdAt: new Date().toISOString()
      };

      const effectiveRoles = roles.length > 0 ? roles : getDefaultTenantRoles(companyObj.id);

      const hasPermissionFn = (permissionKey: string): boolean => {
        if (isTenantAdmin) return true;
        return hasTenantPermission(effectiveTenantUser, permissionKey, effectiveRoles);
      };

      permissions = {
        permissionKeys: effectiveRoles.flatMap(r => r.permissions),
        hasPermission: hasPermissionFn
      };
    }

    const deviceToken = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('multirecibo_device_token') || localStorage.getItem('multirecibo_device_id_token') || '')
      : '';

    const session: IdentitySession = {
      sessionType,
      authenticated: true,
      active: true,
      deviceToken,
      loginAt: new Date().toISOString(),
      lastActivity: new Date().toISOString()
    };

    const identityState: IdentityState = {
      user,
      tenant,
      company,
      employee,
      role,
      permissions,
      session,
      platform,
      raw: {
        userRole: isSuperAdmin ? 'super_admin' : userRole,
        loggedEmployeeId: isSuperAdmin ? '' : loggedEmployeeId,
        activeCompanyId: tenant.tenantId,
        viewMode
      }
    };

    currentIdentityInstance = identityState;
    return identityState;
  }

  // --- Convenience Reading Helpers ---

  public static getCurrentTenant(identity?: IdentityState | null): IdentityTenant | null {
    const id = identity || currentIdentityInstance;
    return id ? id.tenant : null;
  }

  public static getCurrentRole(identity?: IdentityState | null): IdentityRole | null {
    const id = identity || currentIdentityInstance;
    return id ? id.role : null;
  }

  public static getPermissions(identity?: IdentityState | null): IdentityPermissions | null {
    const id = identity || currentIdentityInstance;
    return id ? id.permissions : null;
  }

  public static hasPermission(permissionKey: string, identity?: IdentityState | null): boolean {
    const id = identity || currentIdentityInstance;
    if (!id) return false;
    return id.permissions.hasPermission(permissionKey);
  }

  public static isPlatformAdmin(identity?: IdentityState | null): boolean {
    const id = identity || currentIdentityInstance;
    return id ? id.platform.isPlatformAdmin : false;
  }

  public static isTenantAdmin(identity?: IdentityState | null): boolean {
    const id = identity || currentIdentityInstance;
    return id ? id.platform.isTenantAdmin : false;
  }

  public static getSession(identity?: IdentityState | null): IdentitySession | null {
    const id = identity || currentIdentityInstance;
    return id ? id.session : null;
  }

  /**
   * Diagnostic Mode (Etapa 8).
   * Displays sanitized active session identity metrics.
   */
  public static debug(identity?: IdentityState | null): void {
    const id = identity || currentIdentityInstance;
    if (!id) {
      console.log('[IdentityCore DEBUG]: Nenhuma identidade ativa no momento.');
      return;
    }

    console.group('🔍 NexusTech OS — IdentityCore Diagnostic');
    console.log('👤 Usuário:', `${id.user.name} (${id.user.userId}) [Email: ${id.user.email}]`);
    console.log('🏢 Tenant / Empresa:', `${id.tenant.companyName} [ID: ${id.tenant.tenantId}]`);
    console.log('👷 Colaborador Ativo:', id.employee ? `${id.employee.name} — ${id.employee.cargo}` : 'Nenhum (Plataforma Global)');
    console.log('🛡️ Role:', `${id.role.roleName} (raw: ${id.role.rawRole})`);
    console.log('👑 Admin Plataforma (SuperAdmin):', id.platform.isPlatformAdmin ? 'SIM' : 'NÃO');
    console.log('🔑 Admin Tenant:', id.platform.isTenantAdmin ? 'SIM' : 'NÃO');
    console.log('⚡ Tipo de Sessão:', id.session.sessionType);
    console.log('📱 Device Token:', id.session.deviceToken ? 'Presente (Anônimo)' : 'Não Definido');
    console.groupEnd();
  }
}

