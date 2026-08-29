import { useMemo, useEffect } from 'react';
import { useApp } from '../../contexts/AppContext';
import { IdentityCore } from './IdentityCore';
import { IdentityState } from './types';

export function useIdentity(): IdentityState {
  const {
    userRole,
    loggedEmployeeId,
    activeCompanyId,
    viewMode,
    companies,
    employees,
    authProfile
  } = useApp();

  const identity = useMemo(() => {
    return IdentityCore.build({
      userRole,
      loggedEmployeeId,
      activeCompanyId,
      viewMode,
      companies,
      employees,
      currentUser: authProfile ? ({
        id: authProfile.id || authProfile.uid,
        name: authProfile.name,
        email: authProfile.email,
        tenantId: authProfile.companyId || activeCompanyId,
        cargo: authProfile.cargo,
        cpf: (authProfile as any).cpf || '',
        phone: (authProfile as any).phone || '',
        perfil: (authProfile as any).perfil || 'Administrador',
        status: ((authProfile as any).status || 'Ativo') as any,
        createdAt: (authProfile as any).createdAt || new Date().toISOString()
      }) : null
    });
  }, [userRole, loggedEmployeeId, activeCompanyId, viewMode, companies, employees, authProfile]);

  useEffect(() => {
    IdentityCore.setGlobalIdentity(identity);
  }, [identity]);

  return identity;
}
