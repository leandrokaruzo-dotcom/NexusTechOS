import React from 'react';
import { useApp } from '../contexts/AppContext';

export const PLATFORM_ROUTES = new Set([
  'saas_official_base',
  'saas_center',
  'saas_plans',
  'saas_companies',
  'saas_billing',
  'saas_users',
  'platform_operations',
  'saas_monitoring',
  'security_governance',
  'saas_audit',
  'experience_center',
  'release_management',
  'saas_updates',
  'marketplace_extensions',
  'saas_marketplace',
  'saas_bi',
  'saas_integrations',
  'saas_validation',
  'saas_branding'
]);

interface ProtectedPlatformRouteProps {
  children: React.ReactNode;
}

export default function ProtectedPlatformRoute({ children }: ProtectedPlatformRouteProps) {
  const { currentView, viewMode } = useApp();

  const isPlatformView = PLATFORM_ROUTES.has(currentView);
  const isPlatformMode = viewMode === 'platform_core';

  if (!isPlatformMode || !isPlatformView) {
    console.warn(`[ProtectedPlatformRoute] Bloqueio de rota não-plataforma. Rota tentada: "${currentView}", viewMode ativo: "${viewMode}". Mantendo no domínio Platform sem redirecionar.`);
  }

  return <>{children}</>;
}
