import React, { useState } from 'react';
import { Company } from '../types';
import { getStoredCompanies, saveCompanies, getActiveCompanyId, setActiveCompanyId } from '../utils';
import { CompanyService } from '../services/CompanyService';
import { SettingsService } from '../services/SettingsService';
import { SaasManagementService } from '../services/SaasManagementService';

interface UseCompaniesProps {
  db: any;
  showNotification: (message: string, type: 'success' | 'error') => void;
}

export function useCompanies({ db, showNotification }: UseCompaniesProps) {
  const [companies, setCompanies] = useState<Company[]>(() => getStoredCompanies());
  const [activeCompanyId, setActiveCompanyIdState] = useState<string>(() => getActiveCompanyId());

  const handleActiveCompanyChange = async (id: string) => {
    setActiveCompanyIdState(id);
    setActiveCompanyId(id);
    try {
      await SettingsService.setActiveCompany(db, id);
    } catch (e) {
      console.error("Erro ao salvar activeCompany no Firestore:", e);
    }
  };

  const handleAddCompany = async (newComp: Omit<Company, 'id' | 'createdAt'>) => {
    const nowISO = new Date().toISOString();
    const fresh: Company = {
      status: 'active',
      plan: 'pro',
      currency: 'BRL',
      timezone: 'America/Sao_Paulo',
      language: 'pt-BR',
      country: 'Brasil',
      storageUsedMB: 1.2,
      lastAccess: nowISO,
      auditLogs: [
        {
          id: 'log-' + Date.now(),
          timestamp: nowISO,
          user: newComp.adminUser?.email || 'admin@sistema',
          action: 'Criação do Tenant',
          details: `Empresa "${newComp.name}" criada com sucesso.`
        }
      ],
      ...newComp,
      id: 'comp-' + Date.now(),
      createdAt: nowISO
    };

    const list = [...companies, fresh];
    setCompanies(list);
    saveCompanies(list);

    if (fresh.licenseType || fresh.isPartner) {
      const licType = fresh.licenseType || (fresh.isPartner ? 'partner' : 'commercial');
      SaasManagementService.changeTenantLicense(fresh.id, licType);
    }

    try {
      await CompanyService.add(db, fresh);
      showNotification(`Empresa ${fresh.name} cadastrada com sucesso!`, 'success');
    } catch (e: any) {
      console.error(e);
      showNotification('Empresa cadastrada localmente!', 'success');
    }

    if (companies.length === 0 || !activeCompanyId) {
      handleActiveCompanyChange(fresh.id);
    }
  };

  const handleUpdateCompany = async (updated: Company) => {
    const nowISO = new Date().toISOString();
    const existingLog = updated.auditLogs || [];
    const updatedWithAudit: Company = {
      ...updated,
      lastAccess: nowISO,
      auditLogs: [
        {
          id: 'log-' + Date.now(),
          timestamp: nowISO,
          user: updated.adminUser?.email || 'admin@sistema',
          action: 'Atualização do Tenant',
          details: `Dados da empresa "${updated.name}" atualizados.`
        },
        ...existingLog
      ]
    };

    const list = companies.map(c => c.id === updatedWithAudit.id ? updatedWithAudit : c);
    setCompanies(list);
    saveCompanies(list);

    if (updatedWithAudit.licenseType || updatedWithAudit.isPartner !== undefined) {
      const licType = updatedWithAudit.licenseType || (updatedWithAudit.isPartner ? 'partner' : 'commercial');
      SaasManagementService.changeTenantLicense(updatedWithAudit.id, licType);
    }

    try {
      await CompanyService.update(db, updatedWithAudit);
      showNotification('Empresa atualizada com sucesso!', 'success');
    } catch (e: any) {
      console.error(e);
      showNotification('Empresa atualizada localmente!', 'success');
    }
  };

  const handleDeleteCompany = async (id: string) => {
    const list = companies.filter(c => c.id !== id);
    setCompanies(list);
    saveCompanies(list);

    try {
      await CompanyService.delete(db, id);
      showNotification('Empresa removida!', 'success');
    } catch (e: any) {
      console.error("Erro ao remover empresa do Firebase:", e);
    }
    
    if (activeCompanyId === id) {
      const remaining = companies.filter(c => c.id !== id);
      if (remaining.length > 0) {
        handleActiveCompanyChange(remaining[0].id);
      } else {
        handleActiveCompanyChange('');
      }
    }
  };

  return {
    companies,
    setCompanies,
    activeCompanyId,
    setActiveCompanyIdState,
    handleAddCompany,
    handleUpdateCompany,
    handleDeleteCompany,
    handleActiveCompanyChange,
  };
}
