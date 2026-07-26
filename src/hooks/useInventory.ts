import { useParts } from './useParts';

export function useInventory(db?: any, activeCompanyId: string = 'comp-1') {
  const parts = useParts({ db, activeCompanyId });
  return {
    items: parts.spareParts,
    handleAddItem: parts.handleAddSparePart,
    handleUpdateItem: parts.handleUpdateSparePart,
    handleDeleteItem: parts.handleDeleteSparePart,
  };
}
