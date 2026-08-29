import React, { useState, useEffect } from 'react';
import { Receipt, SparePart, Transaction, RealCase } from '../types';
import { getStoredReceipts, saveReceipts, saveSpareParts } from '../utils';
import { ReceiptService } from '../services/ReceiptService';
import { PartsService } from '../services/PartsService';

interface UseReceiptsProps {
  db: any;
  activeCompanyId: string;
  spareParts: SparePart[];
  setSpareParts: React.Dispatch<React.SetStateAction<SparePart[]>>;
  showNotification: (message: string, type: 'success' | 'error') => void;
  setCurrentView: React.Dispatch<React.SetStateAction<string>>;
  transactions?: Transaction[];
  onAddTransaction?: (tx: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void> | void;
  onAddRealCase?: (caseData: Omit<RealCase, 'id' | 'createdAt'>) => Promise<void> | void;
}

export function useReceipts({ db, activeCompanyId, spareParts, setSpareParts, showNotification, setCurrentView, transactions, onAddTransaction, onAddRealCase }: UseReceiptsProps) {
  const [receipts, setReceipts] = useState<Receipt[]>(() => getStoredReceipts(activeCompanyId));
  const [editingReceipt, setEditingReceipt] = useState<Receipt | null>(null);

  useEffect(() => {
    setReceipts(getStoredReceipts(activeCompanyId));
  }, [activeCompanyId]);

  // --- Equipment details extraction for Continuous Learning ---
  const parseEquipmentDetails = (equipment: string) => {
    const eq = (equipment || '').trim();
    if (!eq) {
      return { brand: 'Outro', model: 'Outro' };
    }
    
    const lower = eq.toLowerCase();
    const brands = [
      'brastemp', 'consul', 'electrolux', 'lg', 'samsung', 'midea', 'panasonic', 
      'carrier', 'fujitsu', 'gree', 'elgin', 'philco', 'ge', 'bosch', 'continental', 
      'dako', 'smeg', 'whirlpool', 'brava', 'komeco', 'springer'
    ];
    
    let brand = 'Outro';
    for (const b of brands) {
      if (lower.includes(b)) {
        brand = b.charAt(0).toUpperCase() + b.slice(1);
        break;
      }
    }
    
    if (brand === 'Outro') {
      const firstWord = eq.split(' ')[0];
      brand = firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
    }
    
    const words = eq.split(/[\s,]+/);
    let model = '';
    for (const word of words) {
      const hasLetters = /[a-zA-Z]/.test(word);
      const hasNumbers = /[0-9]/.test(word);
      if (hasLetters && hasNumbers && word.length >= 3) {
        model = word.toUpperCase();
        break;
      }
    }
    
    if (!model) {
      for (const word of words) {
        if (word.toUpperCase() === word && word.length >= 3 && word.toLowerCase() !== brand.toLowerCase()) {
          model = word;
          break;
        }
      }
    }
    
    if (!model) {
      const lastWord = words[words.length - 1];
      if (lastWord && lastWord.length >= 3) {
        model = lastWord.toUpperCase();
      } else {
        model = 'Não Informado';
      }
    }
    
    return { brand, model };
  };

  const triggerContinuousLearning = (receipt: Receipt) => {
    if (!onAddRealCase) return;
    if (receipt.type !== 'budget' || receipt.budgetStatus !== 'approved') return;

    const { brand, model } = parseEquipmentDetails(receipt.equipment || '');
    const partsReplaced = receipt.budgetItems?.map(item => item.description).join(', ') || 'Nenhuma peça';
    
    onAddRealCase({
      companyId: receipt.companyId || activeCompanyId,
      receiptId: receipt.id,
      equipment: receipt.equipment || 'Não informado',
      brand,
      model,
      symptom: receipt.defect || 'Não informado',
      defect: receipt.diagnosis || 'Não informado',
      rootCause: 'Falha ou desgaste de componentes no circuito elétrico/mecânico',
      partReplaced: partsReplaced,
      procedure: 'Diagnóstico técnico especializado seguido pela substituição preventiva/corretiva dos componentes avariados',
      repairTime: '1h - 2h',
      result: 'Conserto finalizado com sucesso e funcionamento certificado sob testes',
      warranty: true,
      observations: receipt.observations || 'Caso técnico gerado por aprendizado contínuo na aprovação da OS.'
    });
  };

  // --- Cash Flow Auto-Integration Helper ---
  const registerTransactionFromReceipt = (receipt: Receipt) => {
    if (!onAddTransaction) return;
    if (receipt.status !== 'paid' || !receipt.amount || receipt.amount <= 0) return;

    if (transactions && transactions.some(t => t.referenceId === receipt.id && !t.deleted)) {
      return;
    }

    let category = 'Serviços';
    if (receipt.type === 'used_sale') {
      category = 'Venda de Usado';
    } else if (receipt.type === 'budget') {
      category = 'Ordem de Serviço (OS)';
    } else if (receipt.type === 'receipt') {
      const desc = (receipt.description || '').toLowerCase();
      if (desc.includes('pequeno reparo')) {
        category = 'Pequeno Reparo';
      } else if (desc.includes('visita técnica')) {
        category = 'Taxa de Visita';
      } else {
        category = 'Recibo / Serviço';
      }
    }

    onAddTransaction({
      companyId: receipt.companyId || activeCompanyId,
      type: 'income',
      amount: receipt.amount,
      date: receipt.date || new Date().toISOString().split('T')[0],
      category,
      description: receipt.description || `Ref. ao ${receipt.type === 'budget' ? 'Orçamento/OS' : 'Recibo'} nº ${receipt.receiptNumber}`,
      paymentMethod: receipt.paymentMethod || 'pix',
      status: 'paid',
      referenceId: receipt.id,
      referenceType: receipt.type || 'receipt'
    });
  };

  // --- Stock Deduction Helper for Budget Spare Parts ---
  const deductSparePartsStock = async (items?: any[]) => {
    if (!items || items.length === 0) return;
    const itemsWithParts = items.filter(item => item.sparePartId);
    if (itemsWithParts.length === 0) return;

    for (const item of itemsWithParts) {
      const part = spareParts.find(p => p.id === item.sparePartId);
      if (part) {
        const currentStock = part.stock ?? 0;
        const qtyToDeduct = parseInt(item.quantity) || 1;
        const newStock = Math.max(0, currentStock - qtyToDeduct);
        const updatedPart = { ...part, stock: newStock };
        try {
          await PartsService.update(db, activeCompanyId, updatedPart);
          console.log(`Estoque atualizado para a peça ${part.name}: ${newStock}`);
        } catch (e) {
          console.error(`Erro ao atualizar estoque da peça ${part.id} offline:`, e);
          const updatedPartsList = spareParts.map(p => p.id === part.id ? updatedPart : p);
          setSpareParts(updatedPartsList);
          saveSpareParts(updatedPartsList, activeCompanyId);
        }
      }
    }
  };

  const handleAddReceipt = async (newRec: Omit<Receipt, 'id' | 'createdAt'>) => {
    const fresh: Receipt = {
      ...newRec,
      companyId: activeCompanyId,
      id: 'rec-' + Date.now(),
      createdAt: new Date().toISOString()
    };
    
    let autoReceipt: Receipt | undefined;
    let nextRecNum = 'RC-0001';
    
    if (fresh.type === 'budget' && fresh.budgetStatus === 'approved') {
      const compReceipts = receipts.filter(r => r.companyId === fresh.companyId && (r.type || 'receipt') === 'receipt');
      if (compReceipts.length > 0) {
        const numbers = compReceipts.map(r => {
          const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
          return numPart ? parseInt(numPart, 10) : 0;
        });
        const maxNum = Math.max(...numbers, 0);
        nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
      }

      autoReceipt = {
        id: 'rec-' + (Date.now() + 1),
        companyId: fresh.companyId,
        clientId: fresh.clientId,
        amount: fresh.amount,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: fresh.paymentMethod || 'pix',
        status: 'paid',
        description: `Ref. à Ordem de Serviço nº ${fresh.receiptNumber}${fresh.equipment ? ` - ${fresh.equipment}` : ''}`,
        receiptNumber: nextRecNum,
        type: 'receipt',
        observations: fresh.observations || '',
        createdAt: new Date().toISOString(),
        fromBudgetNumber: fresh.receiptNumber,
        
        equipment: fresh.equipment,
        defect: fresh.defect,
        diagnosis: fresh.diagnosis,
        warranty: fresh.warranty,
        budgetItems: fresh.budgetItems,
        originalAmount: fresh.amount,
        discount: 0
      };
    }

    const baseList = [fresh, ...receipts];
    const finalOptimisticList = autoReceipt ? [autoReceipt, ...baseList] : baseList;
    setReceipts(finalOptimisticList);
    saveReceipts(finalOptimisticList, activeCompanyId);

    if (fresh.type === 'budget' && fresh.budgetStatus === 'approved') {
      triggerContinuousLearning(fresh);
    }

    if (fresh.status === 'paid') {
      registerTransactionFromReceipt(fresh);
    }
    if (autoReceipt && autoReceipt.status === 'paid') {
      registerTransactionFromReceipt(autoReceipt);
    }
    
    try {
      if (fresh.type === 'budget' && fresh.budgetStatus === 'approved' && autoReceipt) {
        showNotification(`OS ${fresh.receiptNumber} Aprovada! Recibo de pagamento ${nextRecNum} gerado automaticamente.`, 'success');
      }

      await ReceiptService.addReceiptWithBatch(db, activeCompanyId, fresh, autoReceipt);
      
      if (fresh.budgetItems) {
        await deductSparePartsStock(fresh.budgetItems);
      }
      
      showNotification(`${fresh.type === 'budget' ? 'Ordem de Serviço (OS) emitida' : 'Recibo emitido'} com sucesso!`, 'success');
    } catch (e: any) {
      console.error("Erro de sincronização ao adicionar documento:", e);
    }
  };

  const handleUpdateReceipt = async (updated: Receipt) => {
    let autoReceipt: Receipt | undefined;
    let originalBudget: Receipt | undefined;
    let nextRecNum = 'RC-0001';
    
    if (updated.type === 'budget' && updated.budgetStatus === 'approved') {
      const alreadyHasReceipt = receipts.some(r => r.type === 'receipt' && r.fromBudgetNumber === updated.receiptNumber && r.companyId === updated.companyId);
      if (!alreadyHasReceipt) {
        const compReceipts = receipts.filter(r => r.companyId === updated.companyId && (r.type || 'receipt') === 'receipt');
        if (compReceipts.length > 0) {
          const numbers = compReceipts.map(r => {
            const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
            return numPart ? parseInt(numPart, 10) : 0;
          });
          const maxNum = Math.max(...numbers, 0);
          nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
        }

        autoReceipt = {
          id: 'rec-' + (Date.now() + 1),
          companyId: updated.companyId,
          clientId: updated.clientId,
          amount: updated.amount,
          date: new Date().toISOString().split('T')[0],
          paymentMethod: updated.paymentMethod || 'pix',
          status: 'paid',
          description: `Ref. à Ordem de Serviço nº ${updated.receiptNumber}${updated.equipment ? ` - ${updated.equipment}` : ''}`,
          receiptNumber: nextRecNum,
          type: 'receipt',
          observations: updated.observations || '',
          createdAt: new Date().toISOString(),
          fromBudgetNumber: updated.receiptNumber,
          
          equipment: updated.equipment,
          defect: updated.defect,
          diagnosis: updated.diagnosis,
          warranty: updated.warranty,
          budgetItems: updated.budgetItems,
          originalAmount: updated.amount,
          discount: 0
        };
      }
    }

    if (updated.type === 'receipt' && updated.fromBudgetNumber) {
      const targetBudget = receipts.find(r => r.type === 'budget' && r.receiptNumber === updated.fromBudgetNumber && r.companyId === updated.companyId);
      if (targetBudget && targetBudget.budgetStatus !== 'approved') {
        originalBudget = { ...targetBudget, budgetStatus: 'approved' };
      }
    }

    let updatedList = receipts.map(r => r.id === updated.id ? updated : r);
    if (originalBudget) {
      const targetBId = originalBudget.id;
      updatedList = updatedList.map(r => r.id === targetBId ? originalBudget! : r);
    }
    const finalOptimisticList = autoReceipt ? [autoReceipt, ...updatedList] : updatedList;
    setReceipts(finalOptimisticList);
    saveReceipts(finalOptimisticList, activeCompanyId);

    if (updated.type === 'budget' && updated.budgetStatus === 'approved') {
      triggerContinuousLearning(updated);
    }

    const oldDoc = receipts.find(r => r.id === updated.id);
    if (updated.status === 'paid' && (!oldDoc || oldDoc.status !== 'paid')) {
      registerTransactionFromReceipt(updated);
    }
    if (autoReceipt && autoReceipt.status === 'paid') {
      registerTransactionFromReceipt(autoReceipt);
    }

    try {
      if (updated.type === 'budget' && updated.budgetStatus === 'approved' && autoReceipt) {
        showNotification(`OS ${updated.receiptNumber} Aprovada! Recibo de pagamento ${nextRecNum} gerado automaticamente.`, 'success');
      }

      await ReceiptService.updateReceiptWithBatch(db, activeCompanyId, updated, autoReceipt, originalBudget);

      if (updated.budgetItems) {
        const originalDoc = receipts.find(r => r.id === updated.id);
        const originalItems = originalDoc?.budgetItems || [];
        
        const newOrIncreasedItems = updated.budgetItems.filter(newItem => {
          if (!newItem.sparePartId) return false;
          const origItem = originalItems.find(o => o.sparePartId === newItem.sparePartId);
          if (!origItem) return true;
          return newItem.quantity > origItem.quantity;
        }).map(newItem => {
          const origItem = originalItems.find(o => o.sparePartId === newItem.sparePartId);
          const quantityDiff = origItem ? (newItem.quantity - origItem.quantity) : newItem.quantity;
          return { ...newItem, quantity: quantityDiff };
        });

        if (newOrIncreasedItems.length > 0) {
          await deductSparePartsStock(newOrIncreasedItems);
        }
      }

      showNotification('Registro atualizado com sucesso!', 'success');
    } catch (e: any) {
      console.error("Erro de sincronização ao atualizar documento:", e);
    }
  };

  const handleDeleteReceipt = async (id: string) => {
    const target = receipts.find(r => r.id === id);
    if (!target) return;

    const deletedDoc = {
      ...target,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    const updatedList = receipts.map(r => r.id === id ? deletedDoc : r);
    setReceipts(updatedList);
    saveReceipts(updatedList, activeCompanyId);

    try {
      await ReceiptService.set(db, activeCompanyId, deletedDoc);
      showNotification(`${target.type === 'budget' ? 'OS' : 'Documento'} enviado para a lixeira!`, 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar exclusão do documento:", e);
      showNotification('Registro enviado para a lixeira local.', 'success');
    }
  };

  const handleRestoreReceipt = async (id: string) => {
    const target = receipts.find(r => r.id === id);
    if (!target) return;

    const restoredDoc = { ...target };
    delete restoredDoc.deleted;
    delete restoredDoc.deletedAt;
    if (restoredDoc.cascadeDeletedByClientId) {
      delete restoredDoc.cascadeDeletedByClientId;
    }

    const updatedList = receipts.map(r => r.id === id ? restoredDoc : r);
    setReceipts(updatedList);
    saveReceipts(updatedList, activeCompanyId);

    try {
      await ReceiptService.set(db, activeCompanyId, restoredDoc);
      showNotification(`${target.type === 'budget' ? 'OS' : 'Documento'} restaurado com sucesso!`, 'success');
    } catch (e: any) {
      console.error("Erro ao sincronizar restauração do documento:", e);
      showNotification('Registro restaurado localmente.', 'success');
    }
  };

  const handlePermanentDeleteReceipt = async (id: string) => {
    const updatedList = receipts.filter(r => r.id !== id);
    setReceipts(updatedList);
    saveReceipts(updatedList, activeCompanyId);

    try {
      await ReceiptService.delete(db, activeCompanyId, id);
      showNotification('Registro excluído permanentemente!', 'success');
    } catch (e: any) {
      console.error("Erro ao excluir permanentemente do Firestore:", e);
      showNotification('Registro excluído permanentemente local.', 'success');
    }
  };

  const handleUpdateReceiptStatus = async (id: string, status: 'paid' | 'pending') => {
    const targetRec = receipts.find(r => r.id === id);
    if (!targetRec) return;

    try {
      if (targetRec.type === 'budget') {
        const nextStatusMap: Record<string, 'pending_approval' | 'approved' | 'rejected'> = {
          'pending_approval': 'approved',
          'approved': 'rejected',
          'rejected': 'pending_approval'
        };
        const currentBStatus = targetRec.budgetStatus || 'pending_approval';
        const nextBStatus = nextStatusMap[currentBStatus];
        const statusLabels = {
          'approved': 'Aprovado',
          'rejected': 'Reprovado',
          'pending_approval': 'Aguardando'
        };

        const updatedBudget = { ...targetRec, budgetStatus: nextBStatus };
        let autoReceipt: Receipt | undefined;

        if (nextBStatus === 'approved') {
          const alreadyHasReceipt = receipts.some(r => r.type === 'receipt' && r.fromBudgetNumber === targetRec.receiptNumber && r.companyId === targetRec.companyId);
          if (!alreadyHasReceipt) {
            const compReceipts = receipts.filter(r => r.companyId === targetRec.companyId && (r.type || 'receipt') === 'receipt');
            let nextRecNum = 'RC-0001';
            if (compReceipts.length > 0) {
              const numbers = compReceipts.map(r => {
                const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
                return numPart ? parseInt(numPart, 10) : 0;
              });
              const maxNum = Math.max(...numbers, 0);
              nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
            }

            autoReceipt = {
              id: 'rec-' + Date.now(),
              companyId: targetRec.companyId,
              clientId: targetRec.clientId,
              amount: targetRec.amount,
              date: new Date().toISOString().split('T')[0],
              paymentMethod: targetRec.paymentMethod || 'pix',
              status: 'paid',
              description: `Ref. à Ordem de Serviço nº ${targetRec.receiptNumber}${targetRec.equipment ? ` - ${targetRec.equipment}` : ''}`,
              receiptNumber: nextRecNum,
              type: 'receipt',
              observations: targetRec.observations || '',
              createdAt: new Date().toISOString(),
              fromBudgetNumber: targetRec.receiptNumber,
              
              equipment: targetRec.equipment,
              defect: targetRec.defect,
              diagnosis: targetRec.diagnosis,
              warranty: targetRec.warranty,
              budgetItems: targetRec.budgetItems,
              originalAmount: targetRec.amount,
              discount: 0
            };

            showNotification(`OS ${targetRec.receiptNumber} Aprovada! Recibo de pagamento ${nextRecNum} gerado automaticamente com sucesso.`, 'success');
          } else {
            showNotification(`Situação da OS alterada para: ${statusLabels[nextBStatus]}.`, 'success');
          }
        } else {
          showNotification(`Situação da OS alterada para: ${statusLabels[nextBStatus]}.`, 'success');
        }

        let updatedList = receipts.map(r => r.id === targetRec.id ? updatedBudget : r);
        const finalOptimisticList = autoReceipt ? [autoReceipt, ...updatedList] : updatedList;
        setReceipts(finalOptimisticList);
        saveReceipts(finalOptimisticList, activeCompanyId);

        if (updatedBudget.budgetStatus === 'approved') {
          triggerContinuousLearning(updatedBudget);
        }

        if (autoReceipt && autoReceipt.status === 'paid') {
          registerTransactionFromReceipt(autoReceipt);
        }

        await ReceiptService.updateStatusWithBatch(db, activeCompanyId, targetRec, updatedBudget, autoReceipt);
      } else {
        const updatedReceipt = { ...targetRec, status };
        
        const updatedList = receipts.map(r => r.id === targetRec.id ? updatedReceipt : r);
        setReceipts(updatedList);
        saveReceipts(updatedList, activeCompanyId);

        if (status === 'paid' && targetRec.status !== 'paid') {
          registerTransactionFromReceipt(updatedReceipt);
        }

        await ReceiptService.set(db, activeCompanyId, updatedReceipt);
        showNotification(`Status do recibo atualizado para ${status === 'paid' ? 'Pago' : 'Pendente'}.`, 'success');
      }
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleConvertBudgetToReceipt = async (budget: Receipt) => {
    const alreadyHasReceipt = receipts.some(r => r.type === 'receipt' && r.fromBudgetNumber === budget.receiptNumber && r.companyId === budget.companyId);
    if (alreadyHasReceipt) {
      showNotification(`Esta OS já possui um recibo associado.`, 'error');
      return;
    }

    const updatedBudget: Receipt = { ...budget, budgetStatus: 'approved' as const };

    const compReceipts = receipts.filter(r => r.companyId === budget.companyId && (r.type || 'receipt') === 'receipt');
    let nextRecNum = 'RC-0001';
    if (compReceipts.length > 0) {
      const numbers = compReceipts.map(r => {
        const numPart = (r.receiptNumber || '').replace(/[^0-9]/g, '');
        return numPart ? parseInt(numPart, 10) : 0;
      });
      const maxNum = Math.max(...numbers, 0);
      nextRecNum = `RC-${String(maxNum + 1).padStart(4, '0')}`;
    }

    const autoReceipt: Receipt = {
      id: 'rec-' + Date.now(),
      companyId: budget.companyId,
      clientId: budget.clientId,
      amount: budget.amount,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: budget.paymentMethod || 'pix',
      status: 'paid',
      description: `Ref. à Ordem de Serviço nº ${budget.receiptNumber}${budget.equipment ? ` - ${budget.equipment}` : ''}`,
      receiptNumber: nextRecNum,
      type: 'receipt',
      observations: budget.observations || '',
      createdAt: new Date().toISOString(),
      fromBudgetNumber: budget.receiptNumber,
      
      equipment: budget.equipment,
      defect: budget.defect,
      diagnosis: budget.diagnosis,
      warranty: budget.warranty,
      budgetItems: budget.budgetItems,
      originalAmount: budget.amount,
      discount: 0
    };

    const updatedList = receipts.map(r => r.id === budget.id ? updatedBudget : r);
    const finalList = [autoReceipt, ...updatedList];
    setReceipts(finalList);
    saveReceipts(finalList, activeCompanyId);

    triggerContinuousLearning(updatedBudget);

    if (autoReceipt && autoReceipt.status === 'paid') {
      registerTransactionFromReceipt(autoReceipt);
    }

    try {
      await ReceiptService.convertBudgetWithBatch(db, activeCompanyId, budget.id, updatedBudget, autoReceipt);

      setCurrentView('receipts');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showNotification(`Sucesso! OS ${budget.receiptNumber} foi faturada e o recibo de pagamento ${nextRecNum} faturado automaticamente.`, 'success');
    } catch (e: any) {
      console.error(e);
      setCurrentView('receipts');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showNotification(`Sucesso! OS ${budget.receiptNumber} foi faturada e o recibo de pagamento ${nextRecNum} faturado automaticamente.`, 'success');
    }
  };

  return {
    receipts,
    setReceipts,
    editingReceipt,
    setEditingReceipt,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleRestoreReceipt,
    handlePermanentDeleteReceipt,
    handleUpdateReceiptStatus,
    handleConvertBudgetToReceipt,
  };
}
