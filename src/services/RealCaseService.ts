import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { RealCase } from '../types';

export class RealCaseService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "real_cases"), onNext, onError);
  }

  static async add(db: any, tenantId: string, realCase: RealCase): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "real_cases", realCase.id), realCase);
  }

  static async update(db: any, tenantId: string, realCase: RealCase): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "real_cases", realCase.id), realCase);
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "real_cases", id));
  }
}
