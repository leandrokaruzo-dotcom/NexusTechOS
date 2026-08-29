import { useMemo, useEffect } from 'react';
import { useIdentity } from '../identity';
import { SessionCore } from './SessionCore';
import { SessionState } from './types';

export function useSession(): SessionState {
  const identity = useIdentity();

  const session = useMemo(() => {
    return SessionCore.start({
      sessionType: identity.session.sessionType,
      tenantId: identity.tenant.tenantId,
      companyId: identity.company.companyId,
      userId: identity.user.userId,
      employeeId: identity.employee?.employeeId || null,
      platformMode: identity.platform.viewMode,
      supportMode: identity.role.isSuperAdmin && identity.platform.viewMode === 'tenant',
      supportMetadata: (identity.role.isSuperAdmin && identity.platform.viewMode === 'tenant') ? {
        originalEmployeeId: identity.employee?.employeeId || null,
        originalUserRole: 'super_admin',
        enteredAt: identity.session.loginAt,
        reason: 'Acesso Temporário de Auditoria e Suporte SuperAdmin'
      } : undefined
    });
  }, [
    identity.session.sessionType,
    identity.tenant.tenantId,
    identity.company.companyId,
    identity.user.userId,
    identity.employee?.employeeId,
    identity.platform.viewMode,
    identity.role.isSuperAdmin,
    identity.session.loginAt
  ]);

  useEffect(() => {
    SessionCore.setGlobalSession(session);
    SessionCore.touch();
  }, [session]);

  return session;
}
