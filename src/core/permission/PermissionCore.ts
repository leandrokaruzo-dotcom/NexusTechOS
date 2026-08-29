import { PermissionState, PermissionBuildParams, RoleLevel } from './types';
import { ALL_PERMISSION_IDS, getDefaultTenantRoles, hasTenantPermission } from '../../utils/tenantPermissions';
import { TenantRole, TenantUser } from '../../types';

let currentPermissionInstance: PermissionState | null = null;

export class PermissionCore {
  /**
   * Clears the active Permission instance globally.
   */
  public static clear(): void {
    currentPermissionInstance = null;
  }

  /**
   * Sets or updates the active Permission instance globally.
   */
  public static setGlobalPermissions(permissions: PermissionState): void {
    currentPermissionInstance = permissions;
  }

  /**
   * Returns the current active Permission state or null.
   */
  public static getCurrent(): PermissionState | null {
    return currentPermissionInstance;
  }

  /**
   * Builds the central PermissionState object from application context parameters.
   */
  public static build(params: PermissionBuildParams): PermissionState {
    const {
      userRole = 'employee',
      tenantId = 'comp-1',
      viewMode = 'tenant',
      currentUser = null,
      roles = [],
      customPermissions = []
    } = params;

    const authProfile = (params as any).authProfile;
    const isPlatformAdmin = userRole === 'super_admin';
    const isTenantAdmin = !isPlatformAdmin && (
      userRole === 'admin' || 
      userRole === 'tenant_admin' || 
      userRole === 'manager' ||
      currentUser?.perfil === 'Administrador' ||
      (currentUser as any)?.accessRole === 'admin' ||
      authProfile?.role === 'admin' ||
      authProfile?.accessRole === 'admin'
    );

    // Determine Role Level
    let roleLevel: RoleLevel = 100;
    let roleName = 'Super Administrator';
    let inherits: string[] = [];

    if (isPlatformAdmin) {
      roleLevel = 100;
      roleName = 'Platform Super Administrator';
      inherits = [];
    } else if (userRole === 'admin' || userRole === 'tenant_admin' || currentUser?.perfil === 'Administrador') {
      roleLevel = 80;
      roleName = 'Tenant Administrator';
      inherits = ['Supervisor', 'Financeiro', 'Atendente', 'Técnico', 'Auxiliar', 'Cliente'];
    } else if (userRole === 'manager' || currentUser?.perfil === 'Supervisor') {
      roleLevel = 60;
      roleName = 'Supervisor';
      inherits = ['Financeiro', 'Atendente', 'Técnico', 'Auxiliar', 'Cliente'];
    } else if (currentUser?.perfil === 'Financeiro') {
      roleLevel = 40;
      roleName = 'Financeiro';
      inherits = ['Atendente', 'Cliente'];
    } else if (currentUser?.perfil === 'Atendente') {
      roleLevel = 30;
      roleName = 'Atendente';
      inherits = ['Cliente'];
    } else if (currentUser?.perfil === 'Técnico' || userRole === 'technician') {
      roleLevel = 20;
      roleName = 'Técnico';
      inherits = ['Auxiliar', 'Cliente'];
    } else {
      roleLevel = 10;
      roleName = currentUser?.cargo || 'Colaborador';
      inherits = ['Cliente'];
    }

    const effectiveRoles = roles.length > 0 ? roles : getDefaultTenantRoles(tenantId);

    // Calculate effective permissions - Platform vs Tenant Isolation
    let effectivePermissions: string[] = [];

    if (isPlatformAdmin) {
      effectivePermissions = [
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
      ];
    } else if (isTenantAdmin) {
      effectivePermissions = [...ALL_PERMISSION_IDS];
    } else if (currentUser) {
      effectivePermissions = ALL_PERMISSION_IDS.filter(key => hasTenantPermission(currentUser, key, effectiveRoles));
    } else if (customPermissions.length > 0) {
      effectivePermissions = [...customPermissions];
    } else {
      // Fallback default permissions for standard tenant employee
      effectivePermissions = [
        'dashboard.view',
        'os.view', 'os.create', 'os.edit',
        'clients.view',
        'equipment.view',
        'stock.view',
        'schedule.view',
        'library.consult', 'ai.consult'
      ];
    }

    // Determine restrictions (permissions missing from full set)
    const restrictions = ALL_PERMISSION_IDS.filter(p => !effectivePermissions.includes(p));

    const roleId = currentUser?.roleId || `role-${tenantId}-${userRole}`;

    const hasFn = (permissionKey: string): boolean => {
      if (isPlatformAdmin) return permissionKey.startsWith('platform.');
      if (isTenantAdmin) return !permissionKey.startsWith('platform.');
      return effectivePermissions.includes(permissionKey);
    };

    const hasAnyFn = (...permissionKeys: string[]): boolean => {
      if (isPlatformAdmin) return permissionKeys.some(k => k.startsWith('platform.'));
      if (isTenantAdmin) return permissionKeys.some(k => !k.startsWith('platform.'));
      return permissionKeys.some(key => effectivePermissions.includes(key));
    };

    const hasAllFn = (...permissionKeys: string[]): boolean => {
      if (isPlatformAdmin) return permissionKeys.every(k => k.startsWith('platform.'));
      if (isTenantAdmin) return permissionKeys.every(k => !k.startsWith('platform.'));
      return permissionKeys.every(key => effectivePermissions.includes(key));
    };

    const permissionState: PermissionState = {
      permissionKeys: isPlatformAdmin ? effectivePermissions : ALL_PERMISSION_IDS,
      effectivePermissions,
      roleId,
      roleName,
      roleLevel,
      inherits,
      restrictions,
      tenantScope: !isPlatformAdmin,
      platformScope: isPlatformAdmin,
      has: hasFn,
      hasAny: hasAnyFn,
      hasAll: hasAllFn
    };

    currentPermissionInstance = permissionState;
    return permissionState;
  }

  // --- Static Access Helpers ---

  public static has(permissionKey: string, state?: PermissionState | null): boolean {
    const perm = state || currentPermissionInstance;
    if (!perm) return false;
    return perm.has(permissionKey);
  }

  public static hasAny(permissionKeys: string[], state?: PermissionState | null): boolean {
    const perm = state || currentPermissionInstance;
    if (!perm) return false;
    return perm.hasAny(...permissionKeys);
  }

  public static hasAll(permissionKeys: string[], state?: PermissionState | null): boolean {
    const perm = state || currentPermissionInstance;
    if (!perm) return false;
    return perm.hasAll(...permissionKeys);
  }

  public static isPlatformAdmin(state?: PermissionState | null): boolean {
    const perm = state || currentPermissionInstance;
    return perm ? perm.platformScope : false;
  }

  public static isTenantAdmin(state?: PermissionState | null): boolean {
    const perm = state || currentPermissionInstance;
    return perm ? perm.roleLevel >= 80 : false;
  }

  public static getRole(state?: PermissionState | null): { roleId: string; roleName: string; roleLevel: RoleLevel } | null {
    const perm = state || currentPermissionInstance;
    if (!perm) return null;
    return {
      roleId: perm.roleId,
      roleName: perm.roleName,
      roleLevel: perm.roleLevel
    };
  }

  /**
   * Diagnostic log for Permission system state.
   */
  public static debug(state?: PermissionState | null): void {
    const perm = state || currentPermissionInstance;
    if (!perm) {
      console.log('[PermissionCore DEBUG]: Nenhuma matriz de permissão ativa.');
      return;
    }

    console.group('🛡️ NexusTech OS — PermissionCore Diagnostic');
    console.log('👤 Role Name:', perm.roleName);
    console.log('🆔 Role ID:', perm.roleId);
    console.log('📊 Role Level:', perm.roleLevel);
    console.log('👑 Scope Plataforma:', perm.platformScope ? 'SIM' : 'NÃO');
    console.log('🏢 Scope Tenant:', perm.tenantScope ? 'SIM' : 'NÃO');
    console.log('🔑 Permissões Ativas / Efetivas:', `${perm.effectivePermissions.length} de ${perm.permissionKeys.length}`);
    console.log('🚫 Restrições Aplicadas:', perm.restrictions.length);
    console.log('🔗 Papéis Herdados:', perm.inherits.join(' → ') || 'Nenhum');
    console.groupEnd();
  }
}
