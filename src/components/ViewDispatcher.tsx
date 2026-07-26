import { useApp } from '../contexts/AppContext';
import Dashboard from './Dashboard';
import Receipts from './Receipts';
import TechnicalVisits from './TechnicalVisits';
import LabelGenerator from './LabelGenerator';
import UsedSales from './UsedSales';
import SpareParts from './SpareParts';
import ApplianceExpert from './ApplianceExpert';
import TechnicalLibraryView from './TechnicalLibraryView';
import Clients from './Clients';
import Employees from './Employees';
import TenantUsersManager from '../tenant/TenantUsersManager';
import Companies from './Companies';
import Reports from './Reports';
import CashFlow from './CashFlow';
import APIIntegration from './APIIntegration';
import TrashBin from './TrashBin';
import SaasManagementCenter from './SaasManagementCenter';
import ExtensionMarketplaceCenter from './ExtensionMarketplaceCenter';
import PlatformOperationsCenter from './PlatformOperationsCenter';
import SecurityGovernanceCenter from './SecurityGovernanceCenter';
import ExperienceCenter from './ExperienceCenter';
import ReleaseManagementCenter from './ReleaseManagementCenter';
import PlatformValidationSuite from './PlatformValidationSuite';

import { playNotificationChime } from '../utils';

export default function ViewDispatcher() {
  const {
    currentView, setCurrentView,
    viewMode,
    isSupportMode,
    handleEnterTenantSupport,
    handleExitTenantSupport,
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
    loggedEmployeeId,
    financePassword, setFinancePassword,
    editingReceipt, setEditingReceipt,
    showNotification,
    handleAddEmployee,
    handleUpdateEmployee,
    handleDeleteEmployee,
    handleUnlinkDeviceForEmployee,
    handleAddSparePart,
    handleUpdateSparePart,
    handleDeleteSparePart,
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
    handleUpdateClient,
    handleDeleteClient,
    handleRestoreClient,
    handlePermanentDeleteClient,
    handleAddTechnicalVisit,
    handleUpdateTechnicalVisit,
    handleDeleteTechnicalVisit,
    handleRestoreTechnicalVisit,
    handlePermanentDeleteTechnicalVisit,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleRestoreReceipt,
    handlePermanentDeleteReceipt,
    handleUpdateReceiptStatus,
    handleConvertBudgetToReceipt,
    handleUpdateAPIConfig,
    handleClearLogs,
    refreshLogs,
    setNewBudgetAlert,
    handleBatchCloseCash
  } = useApp();

  if (!apiConfig) return null;

  const handleTriggerTestBudgetNotification = () => {
    // 1. Play high-quality sound
    playNotificationChime();

    // 2. Request and trigger native notification if allowed
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            triggerNativeTestNotification();
          }
        });
      } else if (Notification.permission === 'granted') {
        triggerNativeTestNotification();
      }
    }

    function triggerNativeTestNotification() {
      try {
        const bodyText = `Cliente: Jesus Leandro da Silva\nEndereço: Av. T-9, n 1502, Setor Bueno, Goiânia - GO\nAparelho: Ar Condicionado Split 12000 BTUs`;
        const nativeNotification = new Notification(`Nova OS: OS-5092`, {
          body: bodyText,
          tag: 'test-budget-id-5092',
          requireInteraction: true
        });
        
        nativeNotification.onclick = () => {
          window.focus();
          setCurrentView('budgets');
          setNewBudgetAlert(null);
        };
      } catch (err) {
        console.warn('Erro ao disparar notificação nativa:', err);
      }
    }

    // 3. Show control card
    setNewBudgetAlert({
      id: 'test-budget-id-5092',
      receiptNumber: 'OR-5092',
      clientName: 'Jesus Leandro da Silva',
      clientAddress: 'Av. T-9, n 1502, Setor Bueno, Goiânia - GO',
      equipment: 'Ar Condicionado Split 12000 BTUs',
      defect: 'Compressor não parte, capacitor estufado',
      amount: 480.00
    });

    showNotification('Notificação de teste disparada com som!', 'success');
  };

  const activeReceipts = receipts.filter(r => !r.deleted);
  const activeClients = clients.filter(c => !c.deleted);
  const activeTechnicalVisits = technicalVisits.filter(v => !v.deleted);
  const activeTransactions = transactions.filter(t => !t.deleted);
  const currentCompany = companies.find(c => c.id === activeCompanyId) || companies[0];

  const deletedReceipts = receipts.filter(r => r.deleted);
  const deletedClients = clients.filter(c => c.deleted);
  const deletedVisits = technicalVisits.filter(v => v.deleted);

  switch (currentView) {
    case 'dashboard':
      return (
        <Dashboard
          companies={companies}
          clients={activeClients}
          receipts={activeReceipts}
          activeCompanyId={activeCompanyId}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onEditReceipt={(rec) => {
            setEditingReceipt(rec);
            setCurrentView('receipts');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onDeleteReceipt={handleDeleteReceipt}
          onUpdateReceiptStatus={handleUpdateReceiptStatus}
          apiConfig={apiConfig}
          onShowNotification={showNotification}
        />
      );
    case 'receipts':
      return (
        <Receipts
          receipts={activeReceipts}
          clients={activeClients}
          companies={companies}
          activeCompanyId={activeCompanyId}
          employees={employees}
          spareParts={spareParts}
          onAddReceipt={handleAddReceipt}
          onUpdateReceipt={handleUpdateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
          onUpdateReceiptStatus={handleUpdateReceiptStatus}
          apiConfig={apiConfig}
          onShowNotification={(msg, type) => {
            showNotification(msg, type);
            refreshLogs();
          }}
          editingReceiptData={editingReceipt}
          onClearEditingReceipt={() => setEditingReceipt(null)}
          onSetEditingReceipt={setEditingReceipt}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          viewMode="receipt"
          onConvertBudgetToReceipt={handleConvertBudgetToReceipt}
          onUpdateSparePart={handleUpdateSparePart}
          onAddSparePart={handleAddSparePart}
          userRole={userRole}
        />
      );
    case 'technical_visits':
      return (
        <TechnicalVisits
          visits={activeTechnicalVisits}
          clients={activeClients}
          companies={companies}
          employees={employees}
          activeCompanyId={activeCompanyId}
          onAddVisit={handleAddTechnicalVisit}
          onUpdateVisit={handleUpdateTechnicalVisit}
          onDeleteVisit={handleDeleteTechnicalVisit}
          onAddClient={handleAddClient}
          onAddReceipt={handleAddReceipt}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onShowNotification={showNotification}
          userRole={userRole}
          receipts={activeReceipts}
          apiConfig={apiConfig}
          loggedEmployeeId={loggedEmployeeId}
        />
      );
    case 'budgets':
      return (
        <Receipts
          receipts={activeReceipts}
          clients={activeClients}
          companies={companies}
          activeCompanyId={activeCompanyId}
          employees={employees}
          spareParts={spareParts}
          onAddReceipt={handleAddReceipt}
          onUpdateReceipt={handleUpdateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
          onUpdateReceiptStatus={handleUpdateReceiptStatus}
          apiConfig={apiConfig}
          onShowNotification={(msg, type) => {
            showNotification(msg, type);
            refreshLogs();
          }}
          editingReceiptData={editingReceipt}
          onClearEditingReceipt={() => setEditingReceipt(null)}
          onSetEditingReceipt={setEditingReceipt}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          viewMode="budget"
          onConvertBudgetToReceipt={handleConvertBudgetToReceipt}
          onUpdateSparePart={handleUpdateSparePart}
          onAddSparePart={handleAddSparePart}
          userRole={userRole}
          onTriggerTestBudgetNotification={handleTriggerTestBudgetNotification}
        />
      );
    case 'label_generator':
      return (
        <LabelGenerator
          receipts={activeReceipts}
          clients={activeClients}
          visits={activeTechnicalVisits}
          companies={companies}
          activeCompanyId={activeCompanyId}
          onShowNotification={showNotification}
        />
      );
    case 'used_sales':
      return (
        <UsedSales
          receipts={activeReceipts}
          clients={activeClients}
          companies={companies}
          activeCompanyId={activeCompanyId}
          employees={employees}
          onAddReceipt={handleAddReceipt}
          onUpdateReceipt={handleUpdateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
          onUpdateReceiptStatus={handleUpdateReceiptStatus}
          apiConfig={apiConfig}
          onShowNotification={(msg, type) => {
            showNotification(msg, type);
            refreshLogs();
          }}
          editingReceiptData={editingReceipt}
          onClearEditingReceipt={() => setEditingReceipt(null)}
          onSetEditingReceipt={setEditingReceipt}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    case 'technical_library':
      {
        const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
        return (
          <TechnicalLibraryView
            activeCompanyId={activeCompanyId}
            companyName={activeComp?.name || 'Sua Empresa'}
            userRole={userRole}
            onShowNotification={showNotification}
          />
        );
      }
    case 'spare_parts':
      return (
        <SpareParts
          parts={spareParts}
          onAddPart={handleAddSparePart}
          onUpdatePart={handleUpdateSparePart}
          onDeletePart={handleDeleteSparePart}
          onShowNotification={showNotification}
        />
      );
    case 'appliance_expert':
      return (
        <ApplianceExpert
          parts={spareParts}
          receipts={activeReceipts}
          clients={activeClients}
          visits={activeTechnicalVisits}
          onAddSparePart={handleAddSparePart}
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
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
        <CashFlow
          companies={companies}
          clients={activeClients}
          receipts={activeReceipts}
          transactions={activeTransactions}
          activeCompanyId={activeCompanyId}
          onAddTransaction={handleAddTransaction}
          onUpdateTransaction={handleUpdateTransaction}
          onDeleteTransaction={handleDeleteTransaction}
          onShowNotification={showNotification}
          employees={employees}
          onUpdateReceipt={handleUpdateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
          onBatchClose={handleBatchCloseCash}
        />
      );
    case 'saas_users':
      return (
        <Employees
          employees={employees}
          activeCompanyId={activeCompanyId}
          onAddEmployee={handleAddEmployee}
          onUpdateEmployee={handleUpdateEmployee}
          onDeleteEmployee={handleDeleteEmployee}
          onShowNotification={showNotification}
          userRole={userRole}
          onUnlinkDeviceForEmployee={handleUnlinkDeviceForEmployee}
          isPlatformCore={true}
          companies={companies}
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
          activeCompanyId={activeCompanyId}
          onShowNotification={showNotification}
        />
      );
    case 'saas_integrations':
      return (
        <APIIntegration
          apiConfig={apiConfig}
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
    case 'clients':
      return (
        <Clients
          clients={activeClients}
          onAddClient={handleAddClient}
          onUpdateClient={handleUpdateClient}
          onDeleteClient={handleDeleteClient}
          onShowNotification={showNotification}
          receipts={activeReceipts}
          visits={activeTechnicalVisits}
        />
      );
    case 'employees':
    case 'users': {
      const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
      return (
        <TenantUsersManager
          companyId={activeCompanyId}
          companyName={activeComp?.name || 'Empresa'}
          onShowNotification={showNotification}
        />
      );
    }
    case 'companies':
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
        />
      );
    case 'reports':
      return (
        <Reports
          companies={companies}
          clients={activeClients}
          receipts={activeReceipts}
          activeCompanyId={activeCompanyId}
          onShowNotification={showNotification}
        />
      );
    case 'cash_flow':
      return (
        <CashFlow
          companies={companies}
          clients={activeClients}
          receipts={activeReceipts}
          transactions={activeTransactions}
          activeCompanyId={activeCompanyId}
          onAddTransaction={handleAddTransaction}
          onUpdateTransaction={handleUpdateTransaction}
          onDeleteTransaction={handleDeleteTransaction}
          onShowNotification={showNotification}
          employees={employees}
          onUpdateReceipt={handleUpdateReceipt}
          onDeleteReceipt={handleDeleteReceipt}
          onBatchClose={handleBatchCloseCash}
        />
      );
    case 'api_integration':
      return (
        <APIIntegration
          apiConfig={apiConfig}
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
    case 'trash':
      return (
        <TrashBin
          companies={companies}
          activeCompanyId={activeCompanyId}
          deletedReceipts={deletedReceipts}
          deletedVisits={deletedVisits}
          deletedClients={deletedClients}
          onRestoreReceipt={handleRestoreReceipt}
          onRestoreVisit={handleRestoreTechnicalVisit}
          onRestoreClient={handleRestoreClient}
          onPermanentDeleteReceipt={handlePermanentDeleteReceipt}
          onPermanentDeleteVisit={handlePermanentDeleteTechnicalVisit}
          onPermanentDeleteClient={handlePermanentDeleteClient}
          onShowNotification={showNotification}
          onNavigate={(view) => {
            setCurrentView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    default:
      return <div className="text-center p-8 text-slate-500">Página não encontrada</div>;
  }
}
