import React, { useState, useEffect } from 'react';
import { TechnicalVisit, MessageAPIConfig, Employee, Client, Company } from '../types';
import { getStoredTechnicalVisits, saveTechnicalVisits, sendTechnicianVisitAlertAPI } from '../utils';
import { TechnicalVisitService } from '../services/TechnicalVisitService';

interface UseTechnicalVisitsProps {
  db: any;
  apiConfig: MessageAPIConfig | null;
  employees: Employee[];
  clients: Client[];
  companies: Company[];
  activeCompanyId: string;
  showNotification: (message: string, type: 'success' | 'error') => void;
}

export function useTechnicalVisits({
  db,
  apiConfig,
  employees,
  clients,
  companies,
  activeCompanyId,
  showNotification,
}: UseTechnicalVisitsProps) {
  const [technicalVisits, setTechnicalVisits] = useState<TechnicalVisit[]>(() => getStoredTechnicalVisits(activeCompanyId));

  useEffect(() => {
    setTechnicalVisits(getStoredTechnicalVisits(activeCompanyId));
  }, [activeCompanyId]);

  const handleAddTechnicalVisit = async (newVisit: Omit<TechnicalVisit, 'id' | 'createdAt'>) => {
    const fresh: TechnicalVisit = {
      ...newVisit,
      companyId: activeCompanyId,
      id: 'visit-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString()
    };

    const list = [fresh, ...technicalVisits];
    setTechnicalVisits(list);
    saveTechnicalVisits(list, activeCompanyId);

    try {
      await TechnicalVisitService.add(db, activeCompanyId, fresh);
      showNotification('Visita técnica agendada com sucesso!', 'success');

      if (apiConfig && apiConfig.provider !== 'whatsapp_web' && fresh.employeeId) {
        const technician = employees.find(emp => emp.id === fresh.employeeId);
        const client = clients.find(cli => cli.id === fresh.clientId);
        const company = companies.find(comp => comp.id === activeCompanyId);
        if (technician && client && company) {
          sendTechnicianVisitAlertAPI(apiConfig, technician, company, fresh, client)
            .then(res => {
              if (res.success) {
                showNotification(`Alerta enviado para o WhatsApp do Técnico!`, 'success');
              }
            })
            .catch(err => console.error("Erro no envio do alerta de visita:", err));
        }
      }
    } catch (e: any) {
      console.error("Erro de sincronização ao adicionar visita técnica:", e);
    }
  };

  const handleUpdateTechnicalVisit = async (updated: TechnicalVisit) => {
    const list = technicalVisits.map(v => v.id === updated.id ? updated : v);
    setTechnicalVisits(list);
    saveTechnicalVisits(list, activeCompanyId);

    try {
      await TechnicalVisitService.update(db, activeCompanyId, updated);
      showNotification('Visita técnica atualizada com sucesso!', 'success');

      if (apiConfig && apiConfig.provider !== 'whatsapp_web' && updated.employeeId) {
        const technician = employees.find(emp => emp.id === updated.employeeId);
        const client = clients.find(cli => cli.id === updated.clientId);
        const company = companies.find(comp => comp.id === activeCompanyId);
        if (technician && client && company) {
          sendTechnicianVisitAlertAPI(apiConfig, technician, company, updated, client)
            .then(res => {
              if (res.success) {
                showNotification(`Aviso de alteração enviado para o WhatsApp do Técnico!`, 'success');
              }
            })
            .catch(err => console.error("Erro no envio do alerta de visita:", err));
        }
      }
    } catch (e: any) {
      console.error("Erro de sincronização ao atualizar visita técnica:", e);
    }
  };

  const handleDeleteTechnicalVisit = async (id: string) => {
    const target = technicalVisits.find(v => v.id === id);
    if (!target) return;

    const deletedDoc = {
      ...target,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    const updatedList = technicalVisits.map(v => v.id === id ? deletedDoc : v);
    setTechnicalVisits(updatedList);
    saveTechnicalVisits(updatedList, activeCompanyId);

    try {
      await TechnicalVisitService.softDelete(db, activeCompanyId, id, deletedDoc);
      showNotification('Visita técnica enviada para a lixeira!', 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar exclusão da visita:", e);
      showNotification('Visita técnica enviada para a lixeira local.', 'success');
    }
  };

  const handleRestoreTechnicalVisit = async (id: string) => {
    const target = technicalVisits.find(v => v.id === id);
    if (!target) return;

    const restoredDoc = { ...target };
    delete restoredDoc.deleted;
    delete restoredDoc.deletedAt;

    const updatedList = technicalVisits.map(v => v.id === id ? restoredDoc : v);
    setTechnicalVisits(updatedList);
    saveTechnicalVisits(updatedList, activeCompanyId);

    try {
      await TechnicalVisitService.restore(db, activeCompanyId, id, restoredDoc);
      showNotification('Visita técnica restaurada com sucesso!', 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar restauração da visita:", e);
      showNotification('Visita técnica restaurada localmente.', 'success');
    }
  };

  const handlePermanentDeleteTechnicalVisit = async (id: string) => {
    const updatedList = technicalVisits.filter(v => v.id !== id);
    setTechnicalVisits(updatedList);
    saveTechnicalVisits(updatedList, activeCompanyId);

    try {
      await TechnicalVisitService.permanentDelete(db, activeCompanyId, id);
      showNotification('Visita técnica excluída permanentemente!', 'success');
    } catch (e: any) {
      console.error("Erro ao excluir permanentemente a visita:", e);
      showNotification('Visita técnica excluída permanentemente local.', 'success');
    }
  };

  return {
    technicalVisits,
    setTechnicalVisits,
    handleAddTechnicalVisit,
    handleUpdateTechnicalVisit,
    handleDeleteTechnicalVisit,
    handleRestoreTechnicalVisit,
    handlePermanentDeleteTechnicalVisit,
  };
}
