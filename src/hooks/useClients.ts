import React, { useState, useEffect } from 'react';
import { Client, Receipt } from '../types';
import { getStoredClients, saveClients, saveReceipts } from '../utils';
import { ClientService } from '../services/ClientService';

interface UseClientsProps {
  db: any;
  activeCompanyId: string;
  receipts: Receipt[];
  setReceipts: React.Dispatch<React.SetStateAction<Receipt[]>>;
  showNotification: (message: string, type: 'success' | 'error') => void;
}

export function useClients({ db, activeCompanyId, receipts, setReceipts, showNotification }: UseClientsProps) {
  const [clients, setClients] = useState<Client[]>(() => getStoredClients(activeCompanyId));

  // Reload local state buffer whenever activeCompanyId changes
  useEffect(() => {
    setClients(getStoredClients(activeCompanyId));
  }, [activeCompanyId]);

  const handleAddClient = async (newCli: Omit<Client, 'id' | 'createdAt'>): Promise<Client> => {
    let fresh: Client;
    try {
      fresh = await ClientService.add(db, activeCompanyId, newCli);
      showNotification('Cliente cadastrado com sucesso!', 'success');
    } catch (e: any) {
      console.error(e);
      fresh = {
        ...newCli,
        id: 'cli-' + Date.now(),
        createdAt: new Date().toISOString()
      };
      const list = [...clients, fresh];
      setClients(list);
      saveClients(list, activeCompanyId);
    }
    return fresh;
  };

  const handleUpdateClient = async (updated: Client) => {
    try {
      await ClientService.update(db, activeCompanyId, updated);
      showNotification('Cliente atualizado com sucesso!', 'success');
    } catch (e: any) {
      console.error(e);
      const list = clients.map(c => c.id === updated.id ? updated : c);
      setClients(list);
      saveClients(list, activeCompanyId);
    }
  };

  const handleDeleteClient = async (id: string) => {
    const target = clients.find(c => c.id === id);
    if (!target) return;

    const deletedDoc = {
      ...target,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    const updatedClients = clients.map(c => c.id === id ? deletedDoc : c);
    setClients(updatedClients);
    saveClients(updatedClients, activeCompanyId);

    const receiptsToSoftDelete = receipts.filter(r => r.clientId === id && !r.deleted);
    if (receiptsToSoftDelete.length > 0) {
      const updatedReceipts = receipts.map(r => {
        if (r.clientId === id && !r.deleted) {
          return {
            ...r,
            deleted: true,
            deletedAt: new Date().toISOString(),
            cascadeDeletedByClientId: id
          };
        }
        return r;
      });
      setReceipts(updatedReceipts);
      saveReceipts(updatedReceipts, activeCompanyId);
    }

    try {
      await ClientService.delete(db, activeCompanyId, id, deletedDoc, receiptsToSoftDelete);
      showNotification('Cliente enviado para a lixeira!', 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar exclusão do cliente:", e);
      showNotification('Cliente enviado para a lixeira local.', 'success');
    }
  };

  const handleRestoreClient = async (id: string) => {
    const target = clients.find(c => c.id === id);
    if (!target) return;

    const restoredDoc = { ...target };
    delete restoredDoc.deleted;
    delete restoredDoc.deletedAt;

    const updatedClients = clients.map(c => c.id === id ? restoredDoc : c);
    setClients(updatedClients);
    saveClients(updatedClients, activeCompanyId);

    const receiptsToRestore = receipts.filter(r => r.cascadeDeletedByClientId === id);
    if (receiptsToRestore.length > 0) {
      const updatedReceipts = receipts.map(r => {
        if (r.cascadeDeletedByClientId === id) {
          const rRestored = { ...r };
          delete rRestored.deleted;
          delete rRestored.deletedAt;
          delete rRestored.cascadeDeletedByClientId;
          return rRestored;
        }
        return r;
      });
      setReceipts(updatedReceipts);
      saveReceipts(updatedReceipts, activeCompanyId);
    }

    try {
      await ClientService.restore(db, activeCompanyId, id, restoredDoc, receiptsToRestore);
      showNotification('Cliente restaurado com sucesso!', 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar restauração do cliente:", e);
      showNotification('Cliente restaurado localmente.', 'success');
    }
  };

  const handlePermanentDeleteClient = async (id: string) => {
    const updatedClients = clients.filter(c => c.id !== id);
    setClients(updatedClients);
    saveClients(updatedClients, activeCompanyId);

    try {
      await ClientService.permanentDelete(db, activeCompanyId, id);
      showNotification('Cliente excluído permanentemente!', 'success');
    } catch (e: any) {
      console.error("Erro ao excluir permanentemente o cliente:", e);
      showNotification('Cliente excluído permanentemente local.', 'success');
    }
  };

  return {
    clients,
    setClients,
    handleAddClient,
    handleUpdateClient,
    handleDeleteClient,
    handleRestoreClient,
    handlePermanentDeleteClient,
  };
}
