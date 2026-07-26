import { useReceipts } from './useReceipts';

export function useWorkOrders(db?: any, activeCompanyId: string = 'comp-1') {
  const receipts = useReceipts({
    db,
    activeCompanyId,
    spareParts: [],
    setSpareParts: () => {},
    showNotification: () => {},
    setCurrentView: () => {},
  });
  return {
    workOrders: receipts.receipts,
    handleAddWorkOrder: receipts.handleAddReceipt,
    handleUpdateWorkOrder: receipts.handleUpdateReceipt,
    handleDeleteWorkOrder: receipts.handleDeleteReceipt,
    handleRestoreWorkOrder: receipts.handleRestoreReceipt,
    handlePermanentDeleteWorkOrder: receipts.handlePermanentDeleteReceipt,
    handleUpdateWorkOrderStatus: receipts.handleUpdateReceiptStatus,
    handleConvertBudgetToWorkOrder: receipts.handleConvertBudgetToReceipt,
  };
}
