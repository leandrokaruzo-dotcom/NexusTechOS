import { useParts } from './useParts';

export function useEquipment(db?: any, activeCompanyId: string = 'comp-1') {
  const parts = useParts({ db, activeCompanyId });
  return {
    equipmentParts: parts.spareParts,
    handleAddEquipmentPart: parts.handleAddSparePart,
    handleUpdateEquipmentPart: parts.handleUpdateSparePart,
    handleDeleteEquipmentPart: parts.handleDeleteSparePart,
  };
}
