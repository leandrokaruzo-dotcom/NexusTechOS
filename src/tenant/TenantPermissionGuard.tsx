import React, { useEffect, useState } from 'react';
import { ShieldAlert, ArrowLeft, Lock, Info } from 'lucide-react';
import { TenantUser, TenantRole } from '../types';
import { getTenantKey } from '../utils/storage';
import { getDefaultTenantRoles } from '../utils/tenantPermissions';
import { useApp } from '../contexts/AppContext';
import { IdentityCore } from '../core/identity';
import { PermissionCore } from '../core/permission';

interface TenantPermissionGuardProps {
  permissionKey: string;
  companyId: string;
  children: React.ReactNode;
}

export default function TenantPermissionGuard({
  permissionKey,
  companyId,
  children
}: TenantPermissionGuardProps) {
  const { setCurrentView, userRole, loggedEmployeeId, employees, handleLoggedEmployeeIdChange, setIsSuperAdminAuthModalOpen, companies, viewMode } = useApp();
  const [currentUser, setCurrentUser] = useState<TenantUser | null>(null);
  const [roles, setRoles] = useState<TenantRole[]>([]);
  const [checking, setChecking] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    try {
      // 1. Load active user for this tenant
      const usersKey = getTenantKey('users', companyId);
      const storedUsersRaw = localStorage.getItem(usersKey);
      let activeUser: TenantUser | null = null;

      if (loggedEmployeeId) {
        const matchedEmp = employees.find(e => 
          e.id === loggedEmployeeId || 
          e.authUid === loggedEmployeeId ||
          (e.email && e.email.toLowerCase().trim() === loggedEmployeeId.toLowerCase().trim())
        );
        if (matchedEmp) {
          const isAdminRole = matchedEmp.accessRole === 'admin' || 
                             matchedEmp.accessRole === 'tenant_admin' || 
                             matchedEmp.accessRole === 'manager' ||
                             matchedEmp.role === 'admin' ||
                             matchedEmp.cargo === 'Administrador';
          activeUser = {
            id: matchedEmp.id,
            tenantId: companyId,
            uid: matchedEmp.authUid || matchedEmp.id,
            name: matchedEmp.name,
            cpf: matchedEmp.document || '000.000.000-00',
            phone: matchedEmp.phone || '',
            email: matchedEmp.email || '',
            cargo: matchedEmp.cargo || matchedEmp.role || (isAdminRole ? 'Administrador' : 'Colaborador'),
            perfil: isAdminRole ? 'Administrador' : (matchedEmp.role || matchedEmp.accessRole || 'Colaborador'),
            status: 'Ativo',
            createdAt: matchedEmp.createdAt || new Date().toISOString()
          };
        }
      }

      if (!activeUser && storedUsersRaw) {
        const users: TenantUser[] = JSON.parse(storedUsersRaw);
        // Find active logged user or pick first active admin user
        activeUser = users.find(u => u.status === 'Ativo') || users[0] || null;
      }

      // If no user found in local storage, synthesize a default tenant user
      if (!activeUser) {
        activeUser = {
          id: `usr-${companyId}-default`,
          tenantId: companyId,
          uid: `uid-${companyId}`,
          name: 'Usuário do Tenant',
          cpf: '000.000.000-00',
          phone: '',
          email: '',
          cargo: 'Administrador',
          perfil: 'Administrador',
          status: 'Ativo',
          createdAt: new Date().toISOString()
        };
      }

      // 2. Load roles
      const rolesKey = getTenantKey('roles', companyId);
      const storedRolesRaw = localStorage.getItem(rolesKey);
      let activeRoles: TenantRole[] = [];

      if (storedRolesRaw) {
        try {
          activeRoles = JSON.parse(storedRolesRaw);
        } catch {
          activeRoles = getDefaultTenantRoles(companyId);
        }
      } else {
        activeRoles = getDefaultTenantRoles(companyId);
      }

      if (isMounted) {
        setCurrentUser(activeUser);
        setRoles(activeRoles);
        setChecking(false);
      }
    } catch (err) {
      console.error('Erro ao verificar permissões do guard:', err);
      if (isMounted) setChecking(false);
    }

    return () => {
      isMounted = false;
    };
  }, [companyId, permissionKey, loggedEmployeeId, employees]);

  if (checking) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] p-6 space-y-3">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        <p className="text-xs font-bold text-slate-400">Verificando autorizações do cargo...</p>
      </div>
    );
  }

  // Check authorization via PermissionCore
  const activePermissions = PermissionCore.build({
    userRole,
    tenantId: companyId,
    companyId,
    viewMode,
    currentUser,
    roles
  });

  const isAllowed = PermissionCore.has(permissionKey, activePermissions);

  if (!isAllowed) {
    return (
      <div className="max-w-2xl mx-auto my-8 p-6 sm:p-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl space-y-6 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400 shadow-xl shadow-rose-500/10">
          <ShieldAlert className="w-8 h-8 stroke-[2.25px]" />
        </div>

        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/30">
            Acesso Restrito
          </span>
          <h2 className="text-2xl font-black text-white tracking-tight">
            Acesso Não Autorizado
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-lg mx-auto">
            O colaborador selecionado neste aparelho (<strong className="text-slate-200">{currentUser?.name} — {currentUser?.cargo || currentUser?.perfil || 'Colaborador'}</strong>) não possui permissão para acessar este módulo (<code className="text-rose-300 font-mono text-[11px] bg-slate-950 px-1.5 py-0.5 rounded">{permissionKey}</code>).
          </p>
        </div>

        <div className="bg-slate-950/80 border border-slate-800/80 rounded-2xl p-4 text-left flex items-start space-x-3 text-xs text-slate-400">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-slate-200">Como acessar este módulo?</p>
            <p className="text-[11px] text-slate-400">
              Você pode trocar para o perfil Administrador da empresa para liberar este acesso.
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => handleLoggedEmployeeIdChange('')}
            className="inline-flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-5 py-2.5 rounded-2xl text-xs shadow-xl transition-all cursor-pointer active:scale-95"
          >
            <Lock className="w-4 h-4" />
            <span>Alternar para Perfil Administrador</span>
          </button>

          <button
            onClick={() => {
              setCurrentView('dashboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2.5 rounded-2xl text-xs transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
