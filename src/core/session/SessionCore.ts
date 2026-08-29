import { SessionState, SessionStartParams, SessionType, SupportSessionMetadata } from './types';

let currentSessionInstance: SessionState | null = null;
let savedSupportSessionStack: SessionState | null = null;

export class SessionCore {
  /**
   * Sets or updates the active Session instance.
   */
  public static setGlobalSession(session: SessionState): void {
    currentSessionInstance = session;
  }

  /**
   * Returns the current active session state or an inactive unauthenticated session.
   */
  public static getCurrent(): SessionState {
    if (currentSessionInstance) {
      return currentSessionInstance;
    }

    const isSessionActive = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('nexustech_session_active') === 'true')
      : false;

    const deviceId = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('multirecibo_device_token') || localStorage.getItem('multirecibo_device_id_token') || 'dev-device-001')
      : 'dev-device-001';

    const activeCompanyId = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('multirecibo_active_company_id') || localStorage.getItem('multirecibo_company_id') || 'comp-1')
      : 'comp-1';

    if (!isSessionActive) {
      const inactiveSession: SessionState = {
        sessionId: 'sess-inactive',
        sessionType: 'device_session',
        authenticated: false,
        active: false,
        loginAt: '2026-01-01T00:00:00.000Z',
        lastActivity: new Date().toISOString(),
        expiresAt: null,
        deviceId,
        deviceName: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser',
        tenantId: activeCompanyId,
        companyId: activeCompanyId,
        userId: 'usr-unauthenticated',
        employeeId: null,
        platformMode: 'tenant',
        supportMode: false,
        rememberMe: false
      };
      currentSessionInstance = inactiveSession;
      return inactiveSession;
    }

    const loggedEmpId = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('multirecibo_logged_employee_id') || null)
      : null;

    const defaultSession: SessionState = {
      sessionId: `sess-${Date.now()}`,
      sessionType: loggedEmpId ? 'tenant_employee' : 'device_session',
      authenticated: true,
      active: true,
      loginAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      expiresAt: null,
      deviceId,
      deviceName: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser',
      tenantId: activeCompanyId,
      companyId: activeCompanyId,
      userId: loggedEmpId ? `usr-emp-${loggedEmpId}` : `usr-dev-${deviceId.substring(0, 8)}`,
      employeeId: loggedEmpId,
      platformMode: 'tenant',
      supportMode: false,
      rememberMe: true
    };

    currentSessionInstance = defaultSession;
    return defaultSession;
  }

  /**
   * Starts a new session explicitly and registers it if authenticated.
   */
  public static start(params: SessionStartParams): SessionState {
    const isSessionActive = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('nexustech_session_active') === 'true')
      : false;

    const deviceId = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('multirecibo_device_token') || localStorage.getItem('multirecibo_device_id_token') || 'dev-device-001')
      : 'dev-device-001';

    if (!isSessionActive) {
      const inactiveSession: SessionState = {
        sessionId: 'sess-inactive',
        sessionType: 'device_session',
        authenticated: false,
        active: false,
        loginAt: '2026-01-01T00:00:00.000Z',
        lastActivity: new Date().toISOString(),
        expiresAt: null,
        deviceId,
        deviceName: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser',
        tenantId: params.tenantId || 'comp-1',
        companyId: params.companyId || 'comp-1',
        userId: 'usr-unauthenticated',
        employeeId: null,
        platformMode: params.platformMode || 'tenant',
        supportMode: false,
        rememberMe: false
      };
      currentSessionInstance = inactiveSession;
      return inactiveSession;
    }

    const session: SessionState = {
      sessionId: `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sessionType: params.sessionType,
      authenticated: true,
      active: true,
      loginAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      expiresAt: params.rememberMe === false ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null,
      deviceId,
      deviceName: typeof navigator !== 'undefined' ? navigator.userAgent : 'Web Browser',
      tenantId: params.tenantId,
      companyId: params.companyId,
      userId: params.userId,
      employeeId: params.employeeId || null,
      platformMode: params.platformMode || 'tenant',
      supportMode: params.supportMode || false,
      supportMetadata: params.supportMetadata,
      rememberMe: params.rememberMe ?? true
    };

    currentSessionInstance = session;
    return session;
  }

  /**
   * Enters SuperAdmin Support Mode, preserving the previous employee/device session.
   */
  public static enterSupportMode(tenantId: string, reason = 'Atendimento e Auditoria de Suporte'): SessionState {
    if (currentSessionInstance) {
      savedSupportSessionStack = { ...currentSessionInstance };
    }

    const supportMetadata: SupportSessionMetadata = {
      originalEmployeeId: currentSessionInstance?.employeeId || null,
      originalUserRole: currentSessionInstance?.sessionType || 'tenant_employee',
      enteredAt: new Date().toISOString(),
      reason
    };

    return SessionCore.start({
      sessionType: 'support_session',
      tenantId,
      companyId: tenantId,
      userId: 'usr-superadmin',
      employeeId: currentSessionInstance?.employeeId || null,
      platformMode: 'tenant',
      supportMode: true,
      supportMetadata,
      rememberMe: true
    });
  }

  /**
   * Exits Support Mode and restores the previous user/employee session state if present.
   */
  public static exitSupportMode(): SessionState | null {
    if (savedSupportSessionStack) {
      currentSessionInstance = {
        ...savedSupportSessionStack,
        lastActivity: new Date().toISOString()
      };
      const restored = currentSessionInstance;
      savedSupportSessionStack = null;
      return restored;
    }
    return null;
  }

  /**
   * Updates last activity timestamp for session heartbeat/touch.
   */
  public static touch(): void {
    if (currentSessionInstance) {
      currentSessionInstance.lastActivity = new Date().toISOString();
    }
  }

  /**
   * Refreshes the session expiration window.
   */
  public static refresh(additionalHours = 24): void {
    if (currentSessionInstance && currentSessionInstance.expiresAt) {
      currentSessionInstance.lastActivity = new Date().toISOString();
      currentSessionInstance.expiresAt = new Date(Date.now() + additionalHours * 60 * 60 * 1000).toISOString();
    }
  }

  /**
   * Checks if session is expired.
   */
  public static isExpired(): boolean {
    const session = SessionCore.getCurrent();
    if (!session.expiresAt) return false;
    return new Date(session.expiresAt).getTime() < Date.now();
  }

  /**
   * Finishes and deactivates the current session.
   */
  public static finish(): void {
    if (currentSessionInstance) {
      currentSessionInstance.active = false;
      currentSessionInstance.lastActivity = new Date().toISOString();
    }
    currentSessionInstance = null;
  }

  /**
   * Returns current active session type.
   */
  public static getSessionType(): SessionType {
    return SessionCore.getCurrent().sessionType;
  }

  /**
   * Returns current device identifier.
   */
  public static getDevice(): { deviceId: string; deviceName?: string } {
    const session = SessionCore.getCurrent();
    return {
      deviceId: session.deviceId,
      deviceName: session.deviceName
    };
  }

  /**
   * Diagnostic log for session state.
   */
  public static debug(): void {
    const session = SessionCore.getCurrent();
    console.group('⚡ NexusTech OS — SessionCore Diagnostic');
    console.log('🆔 ID da Sessão:', session.sessionId);
    console.log('🎯 Tipo de Sessão:', session.sessionType);
    console.log('🔒 Autenticado:', session.authenticated ? 'SIM' : 'NÃO');
    console.log('🟢 Status Ativo:', session.active ? 'SIM' : 'NÃO');
    console.log('🏢 Tenant / Company ID:', session.tenantId);
    console.log('👤 ID do Usuário:', session.userId);
    console.log('👷 ID do Colaborador:', session.employeeId || 'Nenhum');
    console.log('📱 Dispositivo:', session.deviceId);
    console.log('🛠️ Modo Suporte:', session.supportMode ? 'SIM' : 'NÃO');
    if (session.supportMetadata) {
      console.log('📋 Metadados de Suporte:', session.supportMetadata);
    }
    console.log('⏱️ Login em:', session.loginAt);
    console.log('⚡ Última Atividade:', session.lastActivity);
    console.groupEnd();
  }
}
