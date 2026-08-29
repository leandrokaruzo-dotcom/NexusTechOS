import React, { useState, useEffect } from 'react';
import { RealCase } from '../types';
import { getStoredRealCases, saveRealCases } from '../utils';
import { RealCaseService } from '../services/RealCaseService';

interface UseRealCasesProps {
  db: any;
  activeCompanyId: string;
}

export function useRealCases({ db, activeCompanyId }: UseRealCasesProps) {
  const [realCases, setRealCases] = useState<RealCase[]>(() => getStoredRealCases(activeCompanyId));

  useEffect(() => {
    setRealCases(getStoredRealCases(activeCompanyId));
  }, [activeCompanyId]);

  const handleAddRealCase = async (newCase: Omit<RealCase, 'id' | 'createdAt'> & { id?: string }) => {
    if (newCase.receiptId) {
      const exists = realCases.some(c => c.receiptId === newCase.receiptId);
      if (exists) {
        console.log("RealCase already exists for receiptId:", newCase.receiptId);
        return;
      }
    }

    const fresh: RealCase = {
      ...newCase,
      companyId: activeCompanyId,
      id: newCase.id || 'case-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString()
    };
    
    const list = [fresh, ...realCases];
    setRealCases(list);
    saveRealCases(list, activeCompanyId);

    try {
      await RealCaseService.add(db, activeCompanyId, fresh);
    } catch (e: any) {
      console.error("Erro ao sincronizar novo caso real com o Firebase:", e);
    }
  };

  const handleUpdateRealCase = async (updatedCase: RealCase) => {
    const list = realCases.map(c => c.id === updatedCase.id ? updatedCase : c);
    setRealCases(list);
    saveRealCases(list, activeCompanyId);

    try {
      await RealCaseService.update(db, activeCompanyId, updatedCase);
    } catch (e: any) {
      console.error("Erro ao sincronizar atualização do caso real com o Firebase:", e);
    }
  };

  const handleDeleteRealCase = async (id: string) => {
    const list = realCases.filter(c => c.id !== id);
    setRealCases(list);
    saveRealCases(list, activeCompanyId);

    try {
      await RealCaseService.delete(db, activeCompanyId, id);
    } catch (e: any) {
      console.error("Erro ao sincronizar exclusão do caso real com o Firebase:", e);
    }
  };

  return {
    realCases,
    setRealCases,
    handleAddRealCase,
    handleUpdateRealCase,
    handleDeleteRealCase,
  };
}
