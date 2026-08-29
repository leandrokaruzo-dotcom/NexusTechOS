import React, { useState, useEffect } from 'react';
import { SparePart } from '../types';
import { getStoredSpareParts, saveSpareParts } from '../utils';
import { PartsService } from '../services/PartsService';

interface UsePartsProps {
  db: any;
  activeCompanyId: string;
}

export function useParts({ db, activeCompanyId }: UsePartsProps) {
  const [spareParts, setSpareParts] = useState<SparePart[]>(() => getStoredSpareParts(activeCompanyId));

  useEffect(() => {
    setSpareParts(getStoredSpareParts(activeCompanyId));
  }, [activeCompanyId]);

  const handleAddSparePart = async (newPart: Omit<SparePart, 'id' | 'createdAt'> & { id?: string }) => {
    const fresh: SparePart = {
      ...newPart,
      id: newPart.id || 'part-' + Date.now(),
      createdAt: new Date().toISOString()
    };
    
    const list = [...spareParts, fresh];
    setSpareParts(list);
    saveSpareParts(list, activeCompanyId);

    try {
      await PartsService.add(db, activeCompanyId, fresh);
    } catch (e: any) {
      console.error("Erro ao sincronizar nova peça com o Firebase:", e);
    }
  };

  const handleUpdateSparePart = async (updatedPart: SparePart) => {
    const list = spareParts.map(part => part.id === updatedPart.id ? updatedPart : part);
    setSpareParts(list);
    saveSpareParts(list, activeCompanyId);

    try {
      await PartsService.update(db, activeCompanyId, updatedPart);
    } catch (e: any) {
      console.error("Erro ao sincronizar atualização da peça com o Firebase:", e);
    }
  };

  const handleDeleteSparePart = async (id: string) => {
    const list = spareParts.filter(part => part.id !== id);
    setSpareParts(list);
    saveSpareParts(list, activeCompanyId);

    try {
      await PartsService.delete(db, activeCompanyId, id);
    } catch (e: any) {
      console.error("Erro ao sincronizar exclusão da peça com o Firebase:", e);
    }
  };

  return {
    spareParts,
    setSpareParts,
    handleAddSparePart,
    handleUpdateSparePart,
    handleDeleteSparePart,
  };
}
