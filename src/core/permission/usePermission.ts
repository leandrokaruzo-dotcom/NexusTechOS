import { useMemo, useEffect } from 'react';
import { useApp } from '../../contexts/AppContext';
import { PermissionCore } from './PermissionCore';
import { PermissionState } from './types';

export function usePermission(): PermissionState {
  const {
    userRole,
    activeCompanyId,
    viewMode
  } = useApp();

  const permissions = useMemo(() => {
    return PermissionCore.build({
      userRole,
      tenantId: activeCompanyId,
      companyId: activeCompanyId,
      viewMode
    });
  }, [userRole, activeCompanyId, viewMode]);

  useEffect(() => {
    PermissionCore.setGlobalPermissions(permissions);
  }, [permissions]);

  return permissions;
}
