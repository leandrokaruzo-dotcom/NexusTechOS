import { useCashFlow } from './useCashFlow';

export function useFinancial(db?: any, activeCompanyId: string = 'comp-1') {
  const cashFlow = useCashFlow({
    db,
    activeCompanyId,
    showNotification: () => {},
    setCurrentView: () => {},
  });
  return {
    transactions: cashFlow.transactions,
    handleAddTransaction: cashFlow.handleAddTransaction,
    handleUpdateTransaction: cashFlow.handleUpdateTransaction,
    handleDeleteTransaction: cashFlow.handleDeleteTransaction,
  };
}
