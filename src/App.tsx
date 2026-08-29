import React, { useEffect } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { PlatformProvider } from './contexts/PlatformContext';
import { TenantProvider } from './contexts/TenantContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PlatformApp } from './platform';
import { TenantApp } from './tenant';
import NexusTechLogin from './components/NexusTechLogin';
import { PlatformBrand } from './core/brand/PlatformBrand';
import { NexusTechLogo } from './components/NexusTechLogo';
import { Loader2 } from 'lucide-react';

import EnvironmentSelectorModal from './components/EnvironmentSelectorModal';
import SuperAdminAuthModal from './components/SuperAdminAuthModal';
import UnlinkedUserBlockedScreen from './components/UnlinkedUserBlockedScreen';
import AuthRuntimeProbe, { AUTH_RUNTIME_PROBE_ENABLED } from './components/debug/AuthRuntimeProbe';
import { PwaUpdateNotifier } from './components/PwaUpdateNotifier';
import { appScheduler } from './services/AppScheduler';
import { auth } from './firebase';

/**
 * AppBootstrap — Identifies active domain mode and mounts PlatformApp or TenantApp cleanly
 */
function AppBootstrap() {
  const { 
    viewMode, 
    showEnvironmentSelector, 
    setShowEnvironmentSelector,
    isSuperAdminAuthModalOpen,
    setIsSuperAdminAuthModalOpen,
    exitTenant,
    authProfile,
    isAuthResolving,
    authResolutionError
  } = useApp();

  const { isAuthenticated, session, identity, logout } = useAuth();

  useEffect(() => {
    appScheduler.init();
    PlatformBrand.applyPlatformHead();
    const handleBrandUpdate = () => {
      PlatformBrand.applyPlatformHead();
    };
    window.addEventListener('platform_brand_updated', handleBrandUpdate);
    return () => {
      window.removeEventListener('platform_brand_updated', handleBrandUpdate);
    };
  }, []);

  const routeTarget = (!isAuthenticated || !session.active || !session.authenticated) 
    ? 'NexusTechLogin' 
    : (isAuthResolving ? 'NeutralLoading' : (viewMode === 'platform_core' ? 'PlatformApp' : 'TenantApp'));

  console.log('[APP-RENDER]', {
    isAuthenticated,
    sessionActive: session?.active,
    sessionAuthenticated: session?.authenticated,
    isAuthResolving,
    viewMode
  });

  console.log('[REAL-AUTH]', {
    uid: auth?.currentUser?.uid || null,
    email: auth?.currentUser?.email || null
  });
  console.log('[REAL-IDENTITY]', identity);
  console.log('[REAL-SESSION]', {
    isAuthenticated,
    active: session?.active,
    authenticated: session?.authenticated
  });
  console.log('[REAL-TENANT]', {
    companyId: identity?.company?.companyId,
    tenantId: identity?.tenant?.tenantId,
    viewMode
  });
  console.log('[REAL-APP]', {
    gateCondition: '!isAuthenticated || !session.active || !session.authenticated',
    evalResult: !isAuthenticated || !session.active || !session.authenticated,
    isAuthenticated,
    sessionActive: session?.active,
    sessionAuthenticated: session?.authenticated,
    isAuthResolving
  });
  console.log('[REAL-ROUTE]', routeTarget);

  // Security & Auth Gate: If unauthenticated or session inactive, render NexusTechLogin
  if (!isAuthenticated || !session.active || !session.authenticated) {
    return (
      <>
        <NexusTechLogin />
        {AUTH_RUNTIME_PROBE_ENABLED && <AuthRuntimeProbe />}
      </>
    );
  }

  // Neutral loading screen while identity resolution is in progress
  if (isAuthResolving) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center space-y-4 p-6">
          <NexusTechLogo size="lg" variant="compact" />
          <div className="flex items-center space-x-2 text-slate-300 mt-2">
            <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
            <span className="text-sm font-semibold tracking-wide">Carregando...</span>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdminUser = Boolean(
    authProfile?.isSuperAdmin ||
    viewMode === 'platform_core' ||
    identity?.role?.roleName === 'super_admin' ||
    (identity?.user as any)?.userRole === 'super_admin' ||
    (auth?.currentUser?.email && (
      auth.currentUser.email.toLowerCase() === 'leandro.karuzo@gmail.com' ||
      auth.currentUser.email.toLowerCase() === 'admin@mmeletrorefrigeracao.com.br'
    ))
  );

  // If user is authenticated in Firebase, resolution completed, but no employee profile link exists (and user is not SuperAdmin)
  if (auth?.currentUser && !isAuthResolving && !authProfile && !isSuperAdminUser) {
    return (
      <UnlinkedUserBlockedScreen
        message={authResolutionError || 'Usuário autenticado, mas sem vínculo ativo com uma empresa.'}
        userEmail={auth.currentUser.email}
        onLogout={logout}
      />
    );
  }

  return (
    <>
      {viewMode === 'platform_core' ? <PlatformApp /> : <TenantApp />}
      <EnvironmentSelectorModal 
        isOpen={!!showEnvironmentSelector} 
        onClose={() => setShowEnvironmentSelector(false)} 
      />
      <SuperAdminAuthModal
        isOpen={!!isSuperAdminAuthModalOpen}
        onClose={() => setIsSuperAdminAuthModalOpen(false)}
        onSuccessExit={exitTenant}
      />
      {AUTH_RUNTIME_PROBE_ENABLED && <AuthRuntimeProbe />}
      <PwaUpdateNotifier />
    </>
  );
}

/**
 * Main Application Entry Point
 */
export default function App() {
  return (
    <AppProvider>
      <PlatformProvider>
        <TenantProvider>
          <AuthProvider>
            <AppBootstrap />
          </AuthProvider>
        </TenantProvider>
      </PlatformProvider>
    </AppProvider>
  );
}

