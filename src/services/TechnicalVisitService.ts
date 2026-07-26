import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { TechnicalVisit } from '../types';

export class TechnicalVisitService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "technical_visits"), onNext, onError);
  }

  static async add(db: any, tenantId: string, visit: TechnicalVisit): Promise<void> {
    const tid = tenantId || visit.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "technical_visits", visit.id), visit);
  }

  static async update(db: any, tenantId: string, visit: TechnicalVisit): Promise<void> {
    const tid = tenantId || visit.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "technical_visits", visit.id), visit);
  }

  static async softDelete(db: any, tenantId: string, id: string, deletedDoc: TechnicalVisit): Promise<void> {
    const tid = tenantId || deletedDoc.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "technical_visits", id), deletedDoc);
  }

  static async restore(db: any, tenantId: string, id: string, restoredDoc: TechnicalVisit): Promise<void> {
    const tid = tenantId || restoredDoc.companyId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "technical_visits", id), restoredDoc);
  }

  static async permanentDelete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "technical_visits", id));
  }
}
