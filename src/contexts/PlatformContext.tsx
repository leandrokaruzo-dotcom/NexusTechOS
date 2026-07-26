import React, { createContext, useContext, ReactNode } from 'react';
import { useApp } from './AppContext';
import { useLicenses } from '../hooks/useLicenses';
import { useBilling } from '../hooks/useBilling';
import { useAudit } from '../hooks/useAudit';

interface PlatformContextType {
  viewMode: 'platform_core' | 'tenant';
  setViewMode: (mode: 'platform_core' | 'tenant') => void;
  isSupportMode: boolean;
  supportTenantId: string | null;
  handleEnterTenantSupport: (tenantId: string) => void;
  handleExitTenantSupport: () => void;
  exitTenant?: () => void;
  companies: any[];
  userRole: string;
}

const PlatformContext = createContext<PlatformContextType | undefined>(undefined);
const CompanyManagementContext = createContext<any>(undefined);
const BillingContext = createContext<any>(undefined);
const LicenseContext = createContext<any>(undefined);

export function PlatformProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const licenses = useLicenses();
  const billing = useBilling();
  const audit = useAudit();

  const platformValue: PlatformContextType = {
    viewMode: app.viewMode,
    setViewMode: app.setViewMode,
    isSupportMode: app.isSupportMode,
    supportTenantId: app.supportTenantId,
    handleEnterTenantSupport: app.handleEnterTenantSupport,
    handleExitTenantSupport: app.handleExitTenantSupport,
    exitTenant: app.exitTenant,
    companies: app.companies,
    userRole: app.userRole,
  };

  const companyMgmtValue = {
    companies: app.companies,
    handleAddCompany: app.handleAddCompany,
    handleUpdateCompany: app.handleUpdateCompany,
    handleDeleteCompany: app.handleDeleteCompany,
    handleActiveCompanyChange: app.handleActiveCompanyChange,
  };

  return (
    <PlatformContext.Provider value={platformValue}>
      <CompanyManagementContext.Provider value={companyMgmtValue}>
        <BillingContext.Provider value={billing}>
          <LicenseContext.Provider value={licenses}>
            {children}
          </LicenseContext.Provider>
        </BillingContext.Provider>
      </CompanyManagementContext.Provider>
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const context = useContext(PlatformContext);
  if (!context) {
    throw new Error('usePlatform must be used within a PlatformProvider');
  }
  return context;
}

export function useCompanyManagement() {
  const context = useContext(CompanyManagementContext);
  if (!context) {
    throw new Error('useCompanyManagement must be used within a PlatformProvider');
  }
  return context;
}

export function usePlatformBilling() {
  const context = useContext(BillingContext);
  if (!context) {
    throw new Error('usePlatformBilling must be used within a PlatformProvider');
  }
  return context;
}

export function usePlatformLicense() {
  const context = useContext(LicenseContext);
  if (!context) {
    throw new Error('usePlatformLicense must be used within a PlatformProvider');
  }
  return context;
}
