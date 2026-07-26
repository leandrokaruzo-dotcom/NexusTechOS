import React, { createContext, useContext, ReactNode } from 'react';
import { useApp } from './AppContext';

interface TenantContextType {
  activeCompanyId: string;
  activeCompany: any;
  clients: any[];
  receipts: any[];
  transactions: any[];
  employees: any[];
  spareParts: any[];
  technicalVisits: any[];
  userRole: string;
  isSuperAdmin: boolean;
  exitTenant?: () => void;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);
const ClientContext = createContext<any>(undefined);
const EmployeeContext = createContext<any>(undefined);
const EquipmentContext = createContext<any>(undefined);
const WorkOrderContext = createContext<any>(undefined);
const FinancialContext = createContext<any>(undefined);
const InventoryContext = createContext<any>(undefined);

export function TenantProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  const currentCompany = app.companies.find(c => c.id === app.activeCompanyId) || app.companies[0];

  const tenantValue: TenantContextType = {
    activeCompanyId: app.activeCompanyId,
    activeCompany: currentCompany,
    clients: app.clients,
    receipts: app.receipts,
    transactions: app.transactions,
    employees: app.employees,
    spareParts: app.spareParts,
    technicalVisits: app.technicalVisits,
    userRole: app.userRole,
    isSuperAdmin: app.userRole === 'super_admin',
    exitTenant: app.exitTenant,
  };

  const clientValue = { clients: app.clients, handleAddClient: app.handleAddClient, handleUpdateClient: app.handleUpdateClient, handleDeleteClient: app.handleDeleteClient };
  const employeeValue = { employees: app.employees, handleAddEmployee: app.handleAddEmployee, handleUpdateEmployee: app.handleUpdateEmployee, handleDeleteEmployee: app.handleDeleteEmployee };
  const equipmentValue = { spareParts: app.spareParts, handleAddSparePart: app.handleAddSparePart, handleUpdateSparePart: app.handleUpdateSparePart, handleDeleteSparePart: app.handleDeleteSparePart };
  const workOrderValue = { receipts: app.receipts, handleAddReceipt: app.handleAddReceipt, handleUpdateReceipt: app.handleUpdateReceipt, handleDeleteReceipt: app.handleDeleteReceipt };
  const financialValue = { transactions: app.transactions, handleAddTransaction: app.handleAddTransaction, handleUpdateTransaction: app.handleUpdateTransaction, handleDeleteTransaction: app.handleDeleteTransaction };
  const inventoryValue = { spareParts: app.spareParts, handleAddSparePart: app.handleAddSparePart, handleUpdateSparePart: app.handleUpdateSparePart, handleDeleteSparePart: app.handleDeleteSparePart };

  return (
    <TenantContext.Provider value={tenantValue}>
      <ClientContext.Provider value={clientValue}>
        <EmployeeContext.Provider value={employeeValue}>
          <EquipmentContext.Provider value={equipmentValue}>
            <WorkOrderContext.Provider value={workOrderValue}>
              <FinancialContext.Provider value={financialValue}>
                <InventoryContext.Provider value={inventoryValue}>
                  {children}
                </InventoryContext.Provider>
              </FinancialContext.Provider>
            </WorkOrderContext.Provider>
          </EquipmentContext.Provider>
        </EmployeeContext.Provider>
      </ClientContext.Provider>
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
}

export function useTenantClient() {
  const context = useContext(ClientContext);
  if (!context) throw new Error('useTenantClient must be used within TenantProvider');
  return context;
}

export function useTenantEmployee() {
  const context = useContext(EmployeeContext);
  if (!context) throw new Error('useTenantEmployee must be used within TenantProvider');
  return context;
}

export function useTenantEquipment() {
  const context = useContext(EquipmentContext);
  if (!context) throw new Error('useTenantEquipment must be used within TenantProvider');
  return context;
}

export function useTenantWorkOrder() {
  const context = useContext(WorkOrderContext);
  if (!context) throw new Error('useTenantWorkOrder must be used within TenantProvider');
  return context;
}

export function useTenantFinancial() {
  const context = useContext(FinancialContext);
  if (!context) throw new Error('useTenantFinancial must be used within TenantProvider');
  return context;
}

export function useTenantInventory() {
  const context = useContext(InventoryContext);
  if (!context) throw new Error('useTenantInventory must be used within TenantProvider');
  return context;
}
