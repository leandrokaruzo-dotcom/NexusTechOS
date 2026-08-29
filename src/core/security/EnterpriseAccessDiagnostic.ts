import { IdentityCore, IdentityState } from '../identity';
import { SessionCore, SessionState } from '../session';
import { PermissionCore, PermissionState } from '../permission';

export interface EnterpriseAccessDiagnosticReport {
  timestamp: string;
  activeSession: boolean;
  activeProfile: string;
  activeTenant: string;
  activeCompany: string;
  deviceId: string;
  deviceName: string;
  permissionLevel: number;
  permissionRoleName: string;
  supportMode: boolean;
  platformMode: string;
  sessionDurationMinutes: number;
  identityState: IdentityState | null;
  sessionState: SessionState | null;
  permissionState: PermissionState | null;
  auditPassed: boolean;
  securityAlerts: string[];
}

export class EnterpriseAccessDiagnostic {
  /**
   * Generates a complete, real-time Enterprise Access Control Diagnostic Report.
   */
  public static runDiagnostic(): EnterpriseAccessDiagnosticReport {
    const identity = IdentityCore.getCurrent();
    const session = SessionCore.getCurrent();
    const permission = PermissionCore.getCurrent();

    const now = new Date();
    const loginAt = session?.loginAt ? new Date(session.loginAt) : now;
    const sessionDurationMinutes = Math.max(0, Math.round((now.getTime() - loginAt.getTime()) / (1000 * 60)));

    const alerts: string[] = [];

    // Audit Checks
    if (!session?.active) {
      alerts.push('AVISO: Nenhuma sessão ativa no SessionCore.');
    }

    if (session?.supportMode && session?.sessionType !== 'support_session') {
      alerts.push('ALERTA DE SEGURANÇA: Inconsistência de tipo em Modo Suporte.');
    }

    if (identity?.platform.isPlatformAdmin && permission?.roleLevel !== 100) {
      alerts.push('ALERTA DE SEGURANÇA: Incompatibilidade entre escopo de plataforma e nível de permissão.');
    }

    return {
      timestamp: now.toISOString(),
      activeSession: !!session?.active && !!session?.authenticated,
      activeProfile: identity?.role.roleName || permission?.roleName || 'Desconhecido',
      activeTenant: session?.tenantId || identity?.tenant.tenantId || 'Inexistente',
      activeCompany: session?.companyId || identity?.tenant.companyId || 'Inexistente',
      deviceId: session?.deviceId || 'dev-device-001',
      deviceName: session?.deviceName || 'Navegador Web',
      permissionLevel: permission?.roleLevel ?? 0,
      permissionRoleName: permission?.roleName || 'Sem Perfil',
      supportMode: !!session?.supportMode,
      platformMode: session?.platformMode || 'tenant',
      sessionDurationMinutes,
      identityState: identity,
      sessionState: session,
      permissionState: permission,
      auditPassed: alerts.length === 0,
      securityAlerts: alerts
    };
  }

  /**
   * Outputs the diagnostic report cleanly to console for engineering / auditor review.
   */
  public static printDiagnostic(): void {
    const report = EnterpriseAccessDiagnostic.runDiagnostic();

    console.group('🛡️ ENTERPRISE ACCESS CONTROL DIAGNOSTIC — NexusTech OS');
    console.log('⏰ Horário do Diagnóstico:', report.timestamp);
    console.log('🟢 Sessão Ativa:', report.activeSession ? 'SIM (Autenticado)' : 'NÃO');
    console.log('👤 Perfil Ativo:', report.activeProfile);
    console.log('🏢 Tenant Ativo:', report.activeTenant);
    console.log('🏢 Empresa Ativa:', report.activeCompany);
    console.log('📱 Dispositivo:', report.deviceId, `(${report.deviceName})`);
    console.log('📊 Permission Level:', report.permissionLevel, `— ${report.permissionRoleName}`);
    console.log('🛠️ Support Mode:', report.supportMode ? 'ATIVO (SuperAdmin Suporte)' : 'INATIVO');
    console.log('🌐 Platform Mode:', report.platformMode);
    console.log('⏱️ Tempo de Sessão:', `${report.sessionDurationMinutes} min`);
    console.log('🔐 Status da Auditoria:', report.auditPassed ? '✅ APROVADO' : '⚠️ ALERTAS ENCONTRADOS');
    if (report.securityAlerts.length > 0) {
      console.warn('⚠️ Alertas de Segurança:', report.securityAlerts);
    }
    console.log('📦 IdentityState Snapshot:', report.identityState);
    console.log('⚡ SessionState Snapshot:', report.sessionState);
    console.log('🛡️ PermissionState Snapshot:', report.permissionState);
    console.groupEnd();
  }
}
