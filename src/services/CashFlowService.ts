import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc } from '../firebase';
import { Transaction } from '../types';

export class CashFlowService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "transactions"), onNext, onError);
  }

  static async add(db: any, tenantId: string, tx: Transaction): Promise<void> {
    const tid = tenantId || tx.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "transactions", tx.id), tx);
  }

  static async update(db: any, tenantId: string, tx: Transaction): Promise<void> {
    const tid = tenantId || tx.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "transactions", tx.id), tx);
  }

  static async softDelete(db: any, tenantId: string, id: string, deletedDoc: Transaction): Promise<void> {
    const tid = tenantId || deletedDoc.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "transactions", id), deletedDoc);
  }
}
