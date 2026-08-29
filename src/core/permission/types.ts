import { TenantRole, TenantUser } from '../../types';

export type RoleLevel = 100 | 80 | 60 | 40 | 30 | 20 | 10 | 0;

export interface PermissionState {
  permissionKeys: string[];
  effectivePermissions: string[];
  roleId: string;
  roleName: string;
  roleLevel: RoleLevel;
  inherits: string[];
  restrictions: string[];
  tenantScope: boolean;
  platformScope: boolean;
  has: (permissionKey: string) => boolean;
  hasAny: (...permissionKeys: string[]) => boolean;
  hasAll: (...permissionKeys: string[]) => boolean;
}

export interface PermissionBuildParams {
  userRole: string;
  tenantId: string;
  companyId: string;
  viewMode: 'platform_core' | 'tenant';
  currentUser?: TenantUser | null;
  roles?: TenantRole[];
  customPermissions?: string[];
}
