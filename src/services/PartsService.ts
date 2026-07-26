import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { SparePart } from '../types';

export class PartsService {
  static subscribe(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "spare_parts"), onNext, onError);
  }

  static async add(db: any, tenantId: string, part: SparePart): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "spare_parts", part.id), part);
  }

  static async update(db: any, tenantId: string, part: SparePart): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "spare_parts", part.id), part);
  }

  static async delete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "spare_parts", id));
  }
}
