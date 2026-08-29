import React from 'react';
import { useApp } from '../contexts/AppContext';
import Dashboard from '../components/Dashboard';
import Receipts from '../components/Receipts';
import TechnicalVisits from '../components/TechnicalVisits';
import LabelGenerator from '../components/LabelGenerator';
import UsedSales from '../components/UsedSales';
import SpareParts from '../components/SpareParts';
import ApplianceExpert from '../components/ApplianceExpert';
import TechnicalLibraryView from '../components/TechnicalLibraryView';
import CollaborativeNetworkView from '../components/CollaborativeNetworkView';
import Clients from '../components/Clients';
import Employees from '../components/Employees';
import TenantUsersManager from './TenantUsersManager';
import TenantCompanySettings from './TenantCompanySettings';
import TenantMyProfile from './TenantMyProfile';
import Reports from '../components/Reports';
import CashFlow from '../components/CashFlow';
import TrashBin from '../components/TrashBin';
import TenantPermissionGuard from './TenantPermissionGuard';
import { playNotificationChime } from '../utils';
import { DEFAULT_API_CONFIG } from '../utils/constants';
import { TENANT_ROUTES } from './ProtectedTenantRoute';

export default function TenantViewDispatcher() {
  const {
    currentView, setCurrentView,
    companies,
    clients,
    receipts,
    employees,
    spareParts,
    transactions,
    technicalVisits,
    apiConfig,
    activeCompanyId, handleActiveCompanyChange,
    scanResults,
    userRole,
    loggedEmployeeId, handleLoggedEmployeeIdChange,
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
    refreshLogs,
    setNewBudgetAlert,
    handleBatchCloseCash
  } = useApp();

  const activeApiConfig = apiConfig || DEFAULT_API_CONFIG;

  const handleTriggerTestBudgetNotification = () => {
    playNotificationChime();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') triggerNativeTestNotification();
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

  const deletedReceipts = receipts.filter(r => r.deleted);
  const deletedClients = clients.filter(c => c.deleted);
  const deletedVisits = technicalVisits.filter(v => v.deleted);

  if (!TENANT_ROUTES.has(currentView)) {
    console.warn(`[TenantViewDispatcher] Rota não-pertencente ao domínio Tenant recebida: "${currentView}". Mantendo exibição no módulo Tenant seguro sem resetar estado ou alterar Layout.`);
  }

  switch (currentView) {
    case 'my_profile': {
      const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
      return (
        <TenantMyProfile
          company={activeComp}
          loggedEmployeeId={loggedEmployeeId}
          employees={employees}
          onShowNotification={showNotification}
          onSelectEmployee={handleLoggedEmployeeIdChange}
        />
      );
    }
    case 'dashboard':
      return (
        <TenantPermissionGuard permissionKey="dashboard.view" companyId={activeCompanyId}>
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
            apiConfig={activeApiConfig}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    case 'receipts':
      return (
        <TenantPermissionGuard permissionKey="os.view" companyId={activeCompanyId}>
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
            apiConfig={activeApiConfig}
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
        </TenantPermissionGuard>
      );
    case 'technical_visits':
      return (
        <TenantPermissionGuard permissionKey="os.view" companyId={activeCompanyId}>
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
            apiConfig={activeApiConfig}
            loggedEmployeeId={loggedEmployeeId}
          />
        </TenantPermissionGuard>
      );
    case 'budgets':
      return (
        <TenantPermissionGuard permissionKey="os.view" companyId={activeCompanyId}>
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
            apiConfig={activeApiConfig}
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
        </TenantPermissionGuard>
      );
    case 'label_generator':
      return (
        <TenantPermissionGuard permissionKey="os.view" companyId={activeCompanyId}>
          <LabelGenerator
            receipts={activeReceipts}
            clients={activeClients}
            visits={activeTechnicalVisits}
            companies={companies}
            activeCompanyId={activeCompanyId}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    case 'technical_library':
      {
        const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
        return (
          <TenantPermissionGuard permissionKey="tech_library.view" companyId={activeCompanyId}>
            <TechnicalLibraryView
              activeCompanyId={activeCompanyId}
              companyName={activeComp?.name || 'Sua Empresa'}
              userRole={userRole}
              onShowNotification={showNotification}
            />
          </TenantPermissionGuard>
        );
      }
    case 'collaborative_network':
      {
        const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
        return (
          <TenantPermissionGuard permissionKey="tech_library.view" companyId={activeCompanyId}>
            <CollaborativeNetworkView
              companyId={activeCompanyId}
              companyName={activeComp?.name || 'Sua Empresa'}
              userRole={userRole}
              onShowNotification={showNotification}
            />
          </TenantPermissionGuard>
        );
      }
    case 'used_sales':
      return (
        <TenantPermissionGuard permissionKey="stock.view" companyId={activeCompanyId}>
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
            apiConfig={activeApiConfig}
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
        </TenantPermissionGuard>
      );
    case 'spare_parts':
      return (
        <TenantPermissionGuard permissionKey="stock.view" companyId={activeCompanyId}>
          <SpareParts
            parts={spareParts}
            onAddPart={handleAddSparePart}
            onUpdatePart={handleUpdateSparePart}
            onDeletePart={handleDeleteSparePart}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    case 'appliance_expert':
      return (
        <TenantPermissionGuard permissionKey="tech_library.view" companyId={activeCompanyId}>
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
        </TenantPermissionGuard>
      );
    case 'clients':
      return (
        <TenantPermissionGuard permissionKey="clients.view" companyId={activeCompanyId}>
          <Clients
            clients={activeClients}
            onAddClient={handleAddClient}
            onUpdateClient={handleUpdateClient}
            onDeleteClient={handleDeleteClient}
            onShowNotification={showNotification}
            receipts={activeReceipts}
            visits={activeTechnicalVisits}
          />
        </TenantPermissionGuard>
      );
    case 'employees':
    case 'users': {
      const activeComp = companies.find(c => c.id === activeCompanyId) || companies[0];
      return (
        <TenantPermissionGuard permissionKey="users.view" companyId={activeCompanyId}>
          <TenantUsersManager
            companyId={activeCompanyId}
            companyName={activeComp?.name || 'Empresa'}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    }
    case 'companies': {
      const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
      return (
        <TenantPermissionGuard permissionKey="settings.company" companyId={activeCompanyId}>
          <TenantCompanySettings
            company={activeCompany}
            onUpdateCompany={handleUpdateCompany}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    }
    case 'reports':
      return (
        <TenantPermissionGuard permissionKey="reports.view" companyId={activeCompanyId}>
          <Reports
            companies={companies}
            clients={activeClients}
            receipts={activeReceipts}
            activeCompanyId={activeCompanyId}
            onShowNotification={showNotification}
          />
        </TenantPermissionGuard>
      );
    case 'cash_flow':
      return (
        <TenantPermissionGuard permissionKey="finance.view" companyId={activeCompanyId}>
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
        </TenantPermissionGuard>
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
  }
}
