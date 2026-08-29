import React, { useState, useEffect } from 'react';
import { Transaction } from '../types';
import { getStoredTransactions, saveTransactions } from '../utils';
import { CashFlowService } from '../services/CashFlowService';

interface UseCashFlowProps {
  db: any;
  activeCompanyId: string;
  showNotification: (message: string, type: 'success' | 'error') => void;
  setCurrentView: React.Dispatch<React.SetStateAction<string>>;
}

export function useCashFlow({ db, activeCompanyId, showNotification, setCurrentView }: UseCashFlowProps) {
  const [transactions, setTransactions] = useState<Transaction[]>(() => getStoredTransactions(activeCompanyId));

  useEffect(() => {
    setTransactions(getStoredTransactions(activeCompanyId));
  }, [activeCompanyId]);

  const [financePassword, setFinancePassword] = useState<string>(() => localStorage.getItem('multirecibo_finance_password') || '');
  const [isFinanceUnlocked, setIsFinanceUnlocked] = useState<boolean>(false);
  const [passwordAttempt, setPasswordAttempt] = useState<string>('');

  const handleAddTransaction = async (newTx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const tx: Transaction = {
      ...newTx,
      companyId: activeCompanyId,
      id: 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString()
    };

    const list = [tx, ...transactions];
    setTransactions(list);
    saveTransactions(list, activeCompanyId);

    CashFlowService.add(db, activeCompanyId, tx).catch((e: any) => {
      console.error("Erro ao sincronizar nova transação com o Firebase:", e);
    });
  };

  const handleUpdateTransaction = async (updatedTx: Transaction) => {
    const list = transactions.map(t => t.id === updatedTx.id ? updatedTx : t);
    setTransactions(list);
    saveTransactions(list, activeCompanyId);

    CashFlowService.update(db, activeCompanyId, updatedTx).catch((e: any) => {
      console.error("Erro ao sincronizar atualização de transação com o Firebase:", e);
    });
  };

  const handleDeleteTransaction = async (id: string) => {
    const target = transactions.find(t => t.id === id);
    if (!target) return;

    const deletedDoc: Transaction = {
      ...target,
      deleted: true,
      deletedAt: new Date().toISOString()
    };

    const list = transactions.filter(t => t.id !== id);
    setTransactions(list);
    saveTransactions(list, activeCompanyId);

    CashFlowService.softDelete(db, activeCompanyId, id, deletedDoc).catch((e: any) => {
      console.error("Erro ao sincronizar exclusão lógica de transação com o Firebase:", e);
    });
  };

  const handleLockFinance = () => {
    if (isFinanceUnlocked) {
      setIsFinanceUnlocked(false);
      setPasswordAttempt('');
      showNotification('Área financeira protegida e bloqueada com sucesso!', 'success');
    } else {
      setCurrentView('api_integration');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleUnlockFinance = () => {
    if (passwordAttempt === financePassword) {
      setIsFinanceUnlocked(true);
      setPasswordAttempt('');
      showNotification('Acesso concedido com sucesso!', 'success');
    } else {
      showNotification('Senha incorreta. Tente novamente.', 'error');
    }
  };

  return {
    transactions,
    setTransactions,
    financePassword,
    setFinancePassword,
    isFinanceUnlocked,
    setIsFinanceUnlocked,
    passwordAttempt,
    setPasswordAttempt,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleLockFinance,
    handleUnlockFinance,
  };
}
