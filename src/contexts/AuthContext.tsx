import React, { createContext, useContext, ReactNode, useMemo, useEffect, useState } from 'react';
import { useApp } from './AppContext';
import { UserRole } from '../types';
import { IdentityCore, IdentityState } from '../core/identity';
import { SessionCore, SessionState } from '../core/session';
import { PermissionCore, PermissionState } from '../core/permission';
import { authTrace } from '../utils/authTrace';
import { EnterpriseAccessDiagnostic } from '../core/security';
import { logTenantEvent } from '../utils/tenantAuditLogger';
import { loginUser, getAuthInstance } from '../firebase';

interface AuthContextType {
  userRole: UserRole | string;
  handleUserRoleChange: (role: any) => void;
  loggedEmployeeId: string;
  setLoggedEmployeeId: (id: string) => void;
  currentDeviceToken: string;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
  login: (params: { userRole: UserRole; companyId?: string; employeeId?: string; rememberMe?: boolean; email?: string; password?: string; attemptId?: string }) => Promise<void>;
  logout: () => void;
  exitTenant?: () => void;
  identity: IdentityState;
  session: SessionState;
  permissions: PermissionState;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const INACTIVE_SESSION = {
  sessionId: 'sess-inactive',
  sessionType: 'device_session' as const,
  authenticated: false,
  active: false,
  loginAt: '2026-01-01T00:00:00.000Z',
  lastActivity: '2026-01-01T00:00:00.000Z',
  expiresAt: null,
  deviceId: 'dev-device-001',
  deviceName: 'Web Browser',
  tenantId: 'comp-1',
  companyId: 'comp-1',
  userId: 'usr-unauthenticated',
  employeeId: null,
  platformMode: 'tenant' as const,
  supportMode: false,
  rememberMe: false
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const tenantId = app.activeCompanyId || 'comp-1';

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('nexustech_session_active') === 'true';
  });

  const isAdminUser = app.userRole === 'super_admin' || 
                    app.userRole === 'admin' || 
                    app.userRole === 'tenant_admin' || 
                    app.viewMode === 'platform_core' || 
                    app.authProfile?.role === 'admin' || 
                    app.authProfile?.accessRole === 'admin';

  const [loggedEmployeeId, setLoggedEmployeeId] = React.useState<string>(
    () => {
      if (isAdminUser) return '';
      const raw = app.loggedEmployeeId || app.authProfile?.employeeId || localStorage.getItem(`multirecibo_logged_employee_id_${tenantId}`) || localStorage.getItem('multirecibo_logged_employee_id') || '';
      const isFirebaseUid = Boolean(raw && raw.length >= 20 && !raw.startsWith('emp-') && !raw.startsWith('usr-'));
      const val = isFirebaseUid ? '' : raw;
      authTrace.logEmployeeWrite('AuthContext.tsx', 'init_state', 'L58', 'INIT', val);
      return val;
    }
  );
  const currentDeviceToken = localStorage.getItem('multirecibo_device_token') || '';

  // Sync loggedEmployeeId with app state / resolved profile
  React.useEffect(() => {
    if (isAdminUser) {
      setLoggedEmployeeId(prev => {
        if (prev === '') return prev;
        authTrace.logEmployeeWrite('AuthContext.tsx', 'useEffect_role_sync', 'L66', prev, '');
        return '';
      });
    } else {
      const raw = app.loggedEmployeeId || app.authProfile?.employeeId || localStorage.getItem(`multirecibo_logged_employee_id_${tenantId}`) || localStorage.getItem('multirecibo_logged_employee_id') || '';
      const isFirebaseUid = Boolean(raw && raw.length >= 20 && !raw.startsWith('emp-') && !raw.startsWith('usr-'));
      const targetVal = isFirebaseUid ? '' : raw;
      setLoggedEmployeeId(prev => {
        if (prev === targetVal) return prev;
        authTrace.logEmployeeWrite('AuthContext.tsx', 'useEffect_role_sync', 'L69', prev, targetVal);
        return targetVal;
      });
    }
  }, [tenantId, app.viewMode, app.userRole, app.loggedEmployeeId, app.authProfile?.employeeId, isAdminUser]);

  const lastIdentityRef = React.useRef<IdentityState | null>(null);

  const identity = useMemo(() => {
    const nextIdentity = IdentityCore.build({
      userRole: app.userRole,
      loggedEmployeeId: loggedEmployeeId || app.loggedEmployeeId,
      activeCompanyId: app.activeCompanyId,
      viewMode: app.viewMode,
      companies: app.companies,
      employees: app.employees,
      currentUser: app.authProfile ? {
        id: app.authProfile.id || app.authProfile.uid,
        tenantId: app.authProfile.companyId,
        name: app.authProfile.name,
        email: app.authProfile.email,
        cpf: '',
        phone: app.authProfile.phone || '',
        cargo: app.authProfile.cargo || ((app.authProfile.role === 'admin' || app.authProfile.accessRole === 'admin') ? 'Administrador' : 'Colaborador'),
        perfil: (app.authProfile.accessRole === 'admin' || app.authProfile.role === 'admin') ? 'Administrador' : (app.authProfile.role || 'Colaborador'),
        status: 'Ativo',
        createdAt: new Date().toISOString()
      } : null
    });

    const prev = lastIdentityRef.current;
    if (
      prev &&
      prev.user.userId === nextIdentity.user.userId &&
      prev.tenant.tenantId === nextIdentity.tenant.tenantId &&
      prev.platform.viewMode === nextIdentity.platform.viewMode &&
      prev.role.roleName === nextIdentity.role.roleName &&
      prev.employee?.employeeId === nextIdentity.employee?.employeeId
    ) {
      return prev;
    }

    lastIdentityRef.current = nextIdentity;
    return nextIdentity;
  }, [app.userRole, loggedEmployeeId, app.loggedEmployeeId, app.activeCompanyId, app.viewMode, app.companies, app.employees, app.authProfile]);

  const session = useMemo(() => {
    if (!isAuthenticated) {
      return {
        ...INACTIVE_SESSION,
        deviceId: currentDeviceToken || 'dev-device-001',
        tenantId,
        companyId: tenantId,
        platformMode: app.viewMode
      };
    }

    const current = SessionCore.getCurrent();
    const isSupport = identity.role.isSuperAdmin && identity.platform.viewMode === 'tenant';

    if (
      current &&
      current.authenticated &&
      current.active &&
      current.tenantId === identity.tenant.tenantId &&
      current.userId === identity.user.userId &&
      current.platformMode === identity.platform.viewMode &&
      current.supportMode === isSupport &&
      current.sessionType === identity.session.sessionType
    ) {
      return current;
    }

    return SessionCore.start({
      sessionType: identity.session.sessionType,
      tenantId: identity.tenant.tenantId,
      companyId: identity.company.companyId,
      userId: identity.user.userId,
      employeeId: identity.employee?.employeeId || null,
      platformMode: identity.platform.viewMode,
      supportMode: isSupport,
      supportMetadata: isSupport ? {
        originalEmployeeId: identity.employee?.employeeId || null,
        originalUserRole: 'super_admin',
        enteredAt: identity.session.loginAt,
        reason: 'Acesso Temporário de Auditoria e Suporte SuperAdmin'
      } : undefined
    });
  }, [
    isAuthenticated,
    tenantId,
    currentDeviceToken,
    app.viewMode,
    identity.tenant.tenantId,
    identity.user.userId,
    identity.platform.viewMode,
    identity.role.isSuperAdmin,
    identity.session.sessionType,
    identity.company.companyId,
    identity.employee?.employeeId
  ]);

  const lastPermissionsRef = React.useRef<PermissionState | null>(null);

  const permissions = useMemo(() => {
    const nextPerms = PermissionCore.build({
      userRole: app.userRole,
      tenantId: app.activeCompanyId || 'comp-1',
      companyId: app.activeCompanyId || 'comp-1',
      viewMode: app.viewMode
    });

    const prev = lastPermissionsRef.current;
    if (
      prev &&
      prev.roleId === nextPerms.roleId &&
      prev.roleLevel === nextPerms.roleLevel &&
      prev.tenantScope === nextPerms.tenantScope &&
      prev.platformScope === nextPerms.platformScope &&
      prev.permissionKeys.length === nextPerms.permissionKeys.length
    ) {
      return prev;
    }

    lastPermissionsRef.current = nextPerms;
    return nextPerms;
  }, [app.userRole, app.activeCompanyId, app.viewMode]);

  useEffect(() => {
    IdentityCore.setGlobalIdentity(identity);
    SessionCore.setGlobalSession(session);
    PermissionCore.setGlobalPermissions(permissions);
    if (typeof window !== 'undefined') {
      (window as any).EnterpriseAccessDiagnostic = EnterpriseAccessDiagnostic;
    }
  }, [identity, session, permissions]);

  const isLoggingInRef = React.useRef(false);

  const login = async (params: { userRole: UserRole; companyId?: string; employeeId?: string; rememberMe?: boolean; email?: string; password?: string; attemptId?: string }) => {
    if (isLoggingInRef.current) {
      console.warn(`[AuthContext.login] Concurrent execution blocked. attemptId=${params.attemptId}`);
      return;
    }
    isLoggingInRef.current = true;

    const attId = params.attemptId || 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const emailInfo = params.email || app.authProfile?.email || 'user';
    const nowTs = Date.now();
    const rawStack = new Error().stack || '';
    const stackSummary = rawStack.split('\n').slice(1, 4).map(s => s.trim()).join(' <- ');

    console.warn(`[INSTRUMENTATION] [AuthContext.login] attemptId=${attId} email=${emailInfo} file=src/contexts/AuthContext.tsx func=login stack=${stackSummary}`);

    window.dispatchEvent(new CustomEvent('probe_event', {
      detail: {
        event: 'AUTHCONTEXT_LOGIN_START',
        attemptId: attId,
        email: emailInfo,
        file: 'src/contexts/AuthContext.tsx',
        func: 'login',
        origin: 'AuthContext.login',
        stack: stackSummary,
        timestamp: nowTs
      }
    }));

    try {
      if (params.email && params.password) {
        window.dispatchEvent(new CustomEvent('probe_event', {
          detail: {
            event: 'LOGIN_USER_START',
            attemptId: attId,
            email: params.email,
            file: 'src/contexts/AuthContext.tsx',
            func: 'login -> loginUser',
            timestamp: Date.now()
          }
        }));
        await loginUser(params.email, params.password, attId);
      }

      if (params.userRole === 'super_admin') {
        app.setViewMode('platform_core');
        app.handleActiveCompanyChange('platform_global');
        app.handleLoggedEmployeeIdChange('');
        setLoggedEmployeeId('');
        localStorage.removeItem('multirecibo_logged_employee_id');
      } else {
        app.setViewMode('tenant');
        if (params.companyId && app.handleActiveCompanyChange) {
          app.handleActiveCompanyChange(params.companyId);
        }
        const isAdminRole = (params.userRole as string) === 'admin' || (params.userRole as string) === 'tenant_admin' || (params.userRole as string) === 'super_admin';
        if (!isAdminRole && params.employeeId && params.employeeId.trim() !== '') {
          setLoggedEmployeeId(params.employeeId);
          app.handleLoggedEmployeeIdChange(params.employeeId);
          localStorage.setItem(`multirecibo_logged_employee_id_${params.companyId || tenantId}`, params.employeeId);
          localStorage.setItem('multirecibo_logged_employee_id', params.employeeId);
        } else {
          setLoggedEmployeeId('');
          app.handleLoggedEmployeeIdChange('');
          localStorage.removeItem('multirecibo_logged_employee_id');
        }
      }

      if (params.userRole) {
        app.handleUserRoleChange(params.userRole);
      }

      localStorage.setItem('nexustech_session_active', 'true');
      setIsAuthenticated(true);

      SessionCore.start({
        sessionType: params.userRole === 'super_admin' ? 'platform_superadmin' : (params.userRole === 'tenant_admin' ? 'tenant_admin' : 'tenant_employee'),
        tenantId: params.companyId || tenantId,
        companyId: params.companyId || tenantId,
        userId: params.userRole === 'super_admin' ? 'usr-superadmin' : `usr-emp-${params.employeeId || 'default'}`,
        employeeId: params.employeeId || null,
        platformMode: params.userRole === 'super_admin' ? 'platform_core' : 'tenant',
        rememberMe: params.rememberMe ?? true
      });

      logTenantEvent({
        companyId: params.companyId || tenantId,
        userId: params.userRole === 'super_admin' ? 'usr-superadmin' : `usr-emp-${params.employeeId || 'default'}`,
        userName: app.authProfile?.name || (params.userRole === 'super_admin' ? 'Super Administrator' : 'Usuário Autenticado'),
        userRole: params.userRole,
        action: 'Login',
        module: 'Segurança',
        description: `Autenticação realizada com sucesso no perfil ${params.userRole}.`
      });

      window.dispatchEvent(new CustomEvent('probe_event', {
        detail: { event: 'AUTHCONTEXT_LOGIN_SUCCESS', email: emailInfo, timestamp: Date.now() }
      }));
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('probe_event', {
        detail: {
          event: 'AUTHCONTEXT_LOGIN_ERROR',
          email: emailInfo,
          timestamp: Date.now(),
          errorName: err?.name,
          errorCode: err?.code,
          errorMessage: err?.message
        }
      }));
      throw err;
    } finally {
      isLoggingInRef.current = false;
    }
  };

  const logout = () => {
    SessionCore.finish();
    IdentityCore.clear();
    PermissionCore.clear();

    localStorage.removeItem('multirecibo_user_role');
    localStorage.removeItem('nexustech_session_active');
    localStorage.removeItem('multirecibo_logged_employee_id');
    if (tenantId) {
      localStorage.removeItem(`multirecibo_logged_employee_id_${tenantId}`);
    }

    try {
      const authObj = getAuthInstance();
      if (authObj) {
        authObj.signOut();
      }
    } catch (e) {
      // Ignore
    }

    setIsAuthenticated(false);
    setLoggedEmployeeId('');

    if (app.handleUserRoleChange) {
      app.handleUserRoleChange('' as UserRole);
    }
    if (app.handleLoggedEmployeeIdChange) {
      app.handleLoggedEmployeeIdChange('');
    }
    if (app.handleActiveCompanyChange) {
      app.handleActiveCompanyChange('');
    }
    if (app.setViewMode) {
      app.setViewMode('tenant');
    }

    logTenantEvent({
      companyId: tenantId,
      userId: identity.user.userId,
      userName: identity.user.name,
      userRole: identity.role.roleName,
      action: 'Logout',
      module: 'Segurança',
      description: 'Encerramento de sessão ativa pelo usuário no Login Screen.'
    });
  };


  const value: AuthContextType = {
    userRole: app.userRole,
    handleUserRoleChange: app.handleUserRoleChange,
    loggedEmployeeId: (app.userRole === 'super_admin' || app.viewMode === 'platform_core') ? '' : (loggedEmployeeId || app.loggedEmployeeId),
    setLoggedEmployeeId: (id: string) => {
      const target = id || '';
      setLoggedEmployeeId(prev => {
        if (prev === target || ((!prev || prev === '') && (!target || target === ''))) return prev;
        authTrace.logEmployeeWrite('AuthContext.tsx', 'external_setLoggedEmployeeId', 'L397', prev, target);
        return target;
      });
      if (target) {
        localStorage.setItem(`multirecibo_logged_employee_id_${tenantId}`, target);
        localStorage.setItem('multirecibo_logged_employee_id', target);
      } else {
        localStorage.removeItem(`multirecibo_logged_employee_id_${tenantId}`);
        localStorage.removeItem('multirecibo_logged_employee_id');
      }
    },
    currentDeviceToken,
    isSuperAdmin: identity.platform.isPlatformAdmin,
    isAuthenticated,
    login,
    logout,
    exitTenant: app.exitTenant,
    identity,
    session,
    permissions
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

