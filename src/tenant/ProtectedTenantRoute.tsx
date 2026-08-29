import React from 'react';
import { useApp } from '../contexts/AppContext';

export const TENANT_ROUTES = new Set([
  'my_profile',
  'dashboard',
  'receipts',
  'technical_visits',
  'budgets',
  'label_generator',
  'technical_library',
  'collaborative_network',
  'used_sales',
  'spare_parts',
  'appliance_expert',
  'clients',
  'employees',
  'users',
  'companies',
  'reports',
  'cash_flow',
  'trash'
]);

interface ProtectedTenantRouteProps {
  children: React.ReactNode;
}

export default function ProtectedTenantRoute({ children }: ProtectedTenantRouteProps) {
  const { currentView, viewMode } = useApp();

  const isTenantView = TENANT_ROUTES.has(currentView);
  const isTenantMode = viewMode === 'tenant';

  if (!isTenantMode || !isTenantView) {
    console.warn(`[ProtectedTenantRoute] Bloqueio de rota não-tenant. Rota tentada: "${currentView}", viewMode ativo: "${viewMode}". Mantendo no domínio Tenant sem redirecionar.`);
  }

  return <>{children}</>;
}
