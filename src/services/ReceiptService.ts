import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc, writeBatch } from '../firebase';
import { Receipt } from '../types';

export class ReceiptService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "receipts"), onNext, onError);
  }

  static async set(db: any, tenantId: string, receipt: Receipt): Promise<void> {
    const tid = tenantId || receipt.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "receipts", receipt.id), receipt);
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "receipts", id));
  }

  static async addReceiptWithBatch(db: any, tenantId: string, fresh: Receipt, autoReceipt?: Receipt): Promise<void> {
    const tid = tenantId || fresh.companyId || 'comp-1';
    const batch = writeBatch(db);
    if (autoReceipt) {
      batch.set(doc(db, "tenants", tid, "receipts", autoReceipt.id), autoReceipt);
    }
    batch.set(doc(db, "tenants", tid, "receipts", fresh.id), fresh);
    await batch.commit();
  }

  static async updateReceiptWithBatch(db: any, tenantId: string, updated: Receipt, autoReceipt?: Receipt, originalBudget?: Receipt): Promise<void> {
    const tid = tenantId || updated.companyId || 'comp-1';
    const batch = writeBatch(db);
    if (autoReceipt) {
      batch.set(doc(db, "tenants", tid, "receipts", autoReceipt.id), autoReceipt);
    }
    if (originalBudget) {
      batch.set(doc(db, "tenants", tid, "receipts", originalBudget.id), originalBudget);
    }
    batch.set(doc(db, "tenants", tid, "receipts", updated.id), updated);
    await batch.commit();
  }

  static async updateStatusWithBatch(db: any, tenantId: string, targetRec: Receipt, updatedRec: Receipt, autoReceipt?: Receipt): Promise<void> {
    const tid = tenantId || targetRec.companyId || 'comp-1';
    const batch = writeBatch(db);
    batch.set(doc(db, "tenants", tid, "receipts", targetRec.id), updatedRec);
    if (autoReceipt) {
      batch.set(doc(db, "tenants", tid, "receipts", autoReceipt.id), autoReceipt);
    }
    await batch.commit();
  }

  static async convertBudgetWithBatch(db: any, tenantId: string, budgetId: string, updatedBudget: Receipt, autoReceipt: Receipt): Promise<void> {
    const tid = tenantId || updatedBudget.companyId || 'comp-1';
    const batch = writeBatch(db);
    batch.set(doc(db, "tenants", tid, "receipts", budgetId), updatedBudget);
    batch.set(doc(db, "tenants", tid, "receipts", autoReceipt.id), autoReceipt);
    await batch.commit();
  }
}
