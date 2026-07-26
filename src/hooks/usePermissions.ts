import { useAuth } from '../contexts/AuthContext';

export function usePermissions() {
  const { userRole } = useAuth();

  const isAdmin = userRole === 'admin' || userRole === 'platform_admin';
  const isEmployee = userRole === 'employee';
  const isPlatformAdmin = userRole === 'platform_admin';

  return {
    userRole,
    isAdmin,
    isEmployee,
    isPlatformAdmin,
    canAccessFinancials: isAdmin,
    canAccessSettings: isAdmin,
    canAccessAllClients: true,
  };
}
