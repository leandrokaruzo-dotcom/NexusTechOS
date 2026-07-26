import React, { createContext, useContext, ReactNode } from 'react';
import { useApp } from './AppContext';
import { UserRole } from '../types';

interface AuthContextType {
  userRole: UserRole | string;
  handleUserRoleChange: (role: any) => void;
  loggedEmployeeId: string;
  setLoggedEmployeeId: (id: string) => void;
  currentDeviceToken: string;
  isSuperAdmin: boolean;
  exitTenant?: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const [loggedEmployeeId, setLoggedEmployeeId] = React.useState<string>(
    () => localStorage.getItem('multirecibo_logged_employee_id') || ''
  );
  const currentDeviceToken = localStorage.getItem('multirecibo_device_token') || '';

  const value: AuthContextType = {
    userRole: app.userRole,
    handleUserRoleChange: app.handleUserRoleChange,
    loggedEmployeeId,
    setLoggedEmployeeId: (id: string) => {
      setLoggedEmployeeId(id);
      localStorage.setItem('multirecibo_logged_employee_id', id);
    },
    currentDeviceToken,
    isSuperAdmin: app.userRole === 'super_admin',
    exitTenant: app.exitTenant,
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
