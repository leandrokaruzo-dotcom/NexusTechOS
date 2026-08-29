import React from 'react';
import { useApp } from '../contexts/AppContext';
import SaasManagementCenter from '../components/SaasManagementCenter';
import Companies from '../components/Companies';
import CashFlow from '../components/CashFlow';
import Employees from '../components/Employees';
import PlatformOperationsCenter from '../components/PlatformOperationsCenter';
import SecurityGovernanceCenter from '../components/SecurityGovernanceCenter';
import ExperienceCenter from '../components/ExperienceCenter';
import ReleaseManagementCenter from '../components/ReleaseManagementCenter';
import ExtensionMarketplaceCenter from '../components/ExtensionMarketplaceCenter';
import Reports from '../components/Reports';
import APIIntegration from '../components/APIIntegration';
import PlatformValidationSuite from '../components/PlatformValidationSuite';
import PlatformBrandingCenter from '../components/PlatformBrandingCenter';
import TechnicalLibraryView from '../components/TechnicalLibraryView';
import PlatformKnowledgeManagementCenter from '../components/PlatformKnowledgeManagementCenter';
import { DEFAULT_API_CONFIG } from '../utils/constants';
import { PLATFORM_ROUTES } from './ProtectedPlatformRoute';

export default function PlatformViewDispatcher() {
  const {
    currentView, setCurrentView,
    viewMode,
    isSupportMode,
    handleEnterTenantSupport,
    companies,
    clients,
    receipts,
    employees,
    spareParts,
    transactions,
    technicalVisits,
    apiConfig,
    logs,
    activeCompanyId, handleActiveCompanyChange,
    scanResults,
    userRole,
    financePassword, setFinancePassword,
    showNotification,
    handleAddEmployee,
    handleUpdateEmployee,
    handleDeleteEmployee,
    handleUnlinkDeviceForEmployee,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleRestoreFromCandidate,
    handleWipeAndReset,
    handleManualDeepScanRecovery,
    handleExportBackup,
    handleImportBackup,
    handleAddCompany,
    handleUpdateCompany,
    handleDeleteCompany,
    handleAddClient,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleUpdateAPIConfig,
    handleClearLogs,
    handleBatchCloseCash
  } = useApp();

  const activeApiConfig = apiConfig || DEFAULT_API_CONFIG;

  const activeReceipts = receipts.filter(r => !r.deleted);
  const activeClients = clients.filter(c => !c.deleted);
  const activeTransactions = transactions.filter(t => !t.deleted);
  const currentCompany = companies.find(c => c.id === activeCompanyId) || companies[0];

  if (!PLATFORM_ROUTES.has(currentView)) {
    console.warn(`[PlatformViewDispatcher] Rota não-pertencente ao domínio Platform recebida: "${currentView}". Mantendo exibição no módulo Platform seguro sem resetar estado ou alterar Layout.`);
  }

  switch (currentView) {
    case 'saas_official_base':
      return (
        <PlatformKnowledgeManagementCenter
          userRole="super_admin"
          activeCompanyId={activeCompanyId}
          companyName={currentCompany?.name || 'NexusTech Platform Core'}
          onShowNotification={showNotification}
        />
      );
    case 'saas_center':
    case 'saas_plans':
      return (
        <SaasManagementCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    case 'saas_companies':
      return (
        <Companies
          companies={companies}
          activeCompanyId={activeCompanyId}
          onAddCompany={handleAddCompany}
          onUpdateCompany={handleUpdateCompany}
          onDeleteCompany={handleDeleteCompany}
          onActiveCompanyChange={handleActiveCompanyChange}
          onShowNotification={showNotification}
          onDeepScanRecovery={handleManualDeepScanRecovery}
          onImportBackup={handleImportBackup}
          onExportBackup={handleExportBackup}
          scanResults={scanResults}
          onRestoreCandidate={handleRestoreFromCandidate}
          onWipeAndReset={handleWipeAndReset}
          clients={activeClients}
          receipts={activeReceipts}
          onAddClient={handleAddClient}
          onAddReceipt={handleAddReceipt}
          isPlatformCore={true}
          onEnterSupportMode={handleEnterTenantSupport}
        />
      );
    case 'saas_billing':
      return (
        <SaasManagementCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          initialTab="billing"
        />
      );
    case 'saas_users':
      return (
        <SaasManagementCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          initialTab="tenants"
        />
      );
    case 'platform_operations':
    case 'saas_monitoring':
      return (
        <PlatformOperationsCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentCompany={currentCompany}
        />
      );
    case 'security_governance':
    case 'saas_audit':
      return (
        <SecurityGovernanceCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentCompany={currentCompany}
        />
      );
    case 'experience_center':
      return (
        <ExperienceCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentCompany={currentCompany}
        />
      );
    case 'release_management':
    case 'saas_updates':
      return (
        <ReleaseManagementCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentCompany={currentCompany}
        />
      );
    case 'marketplace_extensions':
    case 'saas_marketplace':
      return (
        <ExtensionMarketplaceCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          currentCompany={currentCompany}
        />
      );
    case 'saas_bi':
      return (
        <Reports
          companies={companies}
          clients={activeClients}
          receipts={activeReceipts}
          activeCompanyId="all"
          onShowNotification={showNotification}
        />
      );
    case 'saas_integrations':
      return (
        <APIIntegration
          apiConfig={activeApiConfig}
          onUpdateConfig={handleUpdateAPIConfig}
          logs={logs}
          onClearLogs={handleClearLogs}
          onShowNotification={showNotification}
          financePassword={financePassword}
          onUpdateFinancePassword={(pw) => {
            localStorage.setItem('multirecibo_finance_password', pw);
            setFinancePassword(pw);
          }}
        />
      );
    case 'saas_validation':
      return (
        <PlatformValidationSuite
          companies={companies}
          clients={clients}
          receipts={receipts}
          transactions={transactions}
          employees={employees}
          spareParts={spareParts}
          technicalVisits={technicalVisits}
          activeCompanyId={activeCompanyId}
          userRole={userRole}
          viewMode={viewMode}
          isSupportMode={isSupportMode}
          onShowNotification={showNotification}
        />
      );
    case 'saas_branding':
      return (
        <PlatformBrandingCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    default:
      return (
        <SaasManagementCenter
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
  }
}
