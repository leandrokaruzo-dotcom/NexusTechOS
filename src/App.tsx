import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { PlatformProvider } from './contexts/PlatformContext';
import { TenantProvider } from './contexts/TenantContext';
import { AuthProvider } from './contexts/AuthContext';
import { PlatformApp } from './platform';
import { TenantApp } from './tenant';

import EnvironmentSelectorModal from './components/EnvironmentSelectorModal';

/**
 * AppBootstrap — Identifies active domain mode and mounts PlatformApp or TenantApp cleanly
 */
function AppBootstrap() {
  const { viewMode, showEnvironmentSelector, setShowEnvironmentSelector } = useApp();

  return (
    <>
      {viewMode === 'platform_core' ? <PlatformApp /> : <TenantApp />}
      <EnvironmentSelectorModal 
        isOpen={!!showEnvironmentSelector} 
        onClose={() => setShowEnvironmentSelector(false)} 
      />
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
