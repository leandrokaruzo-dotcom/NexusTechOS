export type SessionType = 
  | 'platform_superadmin'
  | 'tenant_admin'
  | 'tenant_employee'
  | 'device_session'
  | 'support_session'
  | 'temporary_session';

export interface SupportSessionMetadata {
  originalEmployeeId: string | null;
  originalUserRole: string;
  enteredAt: string;
  reason?: string;
}

export interface SessionState {
  sessionId: string;
  sessionType: SessionType;
  authenticated: boolean;
  active: boolean;
  loginAt: string;
  lastActivity: string;
  expiresAt: string | null; // null if persistent device session
  deviceId: string;
  deviceName?: string;
  tenantId: string;
  companyId: string;
  userId: string;
  employeeId: string | null;
  platformMode: 'platform_core' | 'tenant';
  supportMode: boolean;
  supportMetadata?: SupportSessionMetadata;
  rememberMe: boolean;
}

export interface SessionStartParams {
  sessionType: SessionType;
  tenantId: string;
  companyId: string;
  userId: string;
  employeeId?: string | null;
  platformMode?: 'platform_core' | 'tenant';
  supportMode?: boolean;
  supportMetadata?: SupportSessionMetadata;
  rememberMe?: boolean;
}
