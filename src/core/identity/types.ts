import { Company, Employee, TenantRole, TenantUser } from '../../types';

export type SessionType = 
  | 'platform_superadmin'
  | 'tenant_admin'
  | 'tenant_employee'
  | 'device_session';

export interface PlatformSuperAdmin {
  id: string;
  email: string;
  name: string;
  role: 'super_admin';
  active: boolean;
  createdAt: string;
  createdBy?: string;
}

export interface IdentityUser {
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'firebase' | 'local_pin' | 'device_session';
}

export interface IdentityTenant {
  tenantId: string;
  companyId: string;
  companyName: string;
  cnpj?: string;
  isSystemDefault: boolean;
}

export interface IdentityCompany {
  companyId: string;
  name: string;
  cnpj?: string;
  logoUrl?: string;
  primaryColor?: string;
}

export interface IdentityEmployee {
  employeeId: string;
  name: string;
  cargo: string;
  perfil: string;
  roleName: string;
  phone?: string;
  email?: string;
  active: boolean;
}

export interface IdentityRole {
  roleId: string;
  roleName: string;
  rawRole: string;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isEmployee: boolean;
}

export interface IdentityPermissions {
  permissionKeys: string[];
  hasPermission: (key: string) => boolean;
}

export interface IdentitySession {
  sessionType: SessionType;
  authenticated: boolean;
  active: boolean;
  deviceToken: string;
  loginAt: string;
  lastActivity: string;
}

export interface IdentityPlatform {
  isPlatformAdmin: boolean;
  isTenantAdmin: boolean;
  viewMode: 'platform_core' | 'tenant';
}

export interface IdentityState {
  user: IdentityUser;
  tenant: IdentityTenant;
  company: IdentityCompany;
  employee: IdentityEmployee | null;
  role: IdentityRole;
  permissions: IdentityPermissions;
  session: IdentitySession;
  platform: IdentityPlatform;
  raw: {
    userRole: string;
    loggedEmployeeId: string;
    activeCompanyId: string;
    viewMode: 'platform_core' | 'tenant';
  };
}

export interface IdentityBuildParams {
  userRole: string;
  loggedEmployeeId: string;
  activeCompanyId: string;
  viewMode: 'platform_core' | 'tenant';
  companies: Company[];
  employees: Employee[];
  roles?: TenantRole[];
  currentUser?: TenantUser | null;
}
