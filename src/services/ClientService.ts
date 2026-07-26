import { collection, doc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc, writeBatch } from '../firebase';
import { Client, Receipt } from '../types';

export class ClientService {
  static subscribe(db: any, tenantId: string, onNext: (clients: Client[]) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "clients"), (snapshot) => {
      const list: Client[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Client);
      });
      onNext(list);
    }, onError);
  }

  static async add(db: any, tenantId: string, newCli: Omit<Client, 'id' | 'createdAt'>): Promise<Client> {
    const tid = tenantId || 'comp-1';
    const fresh: Client = {
      ...newCli,
      id: 'cli-' + Date.now(),
      createdAt: new Date().toISOString()
    };
    await setDoc(doc(db, "tenants", tid, "clients", fresh.id), fresh);
    return fresh;
  }

  static async update(db: any, tenantId: string, updated: Client): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "clients", updated.id), updated);
  }

  static async delete(db: any, tenantId: string, id: string, clientDoc: Client, receiptsToSoftDelete: Receipt[]): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "clients", id), clientDoc);
    if (receiptsToSoftDelete.length > 0) {
      const batch = writeBatch(db);
      receiptsToSoftDelete.forEach(r => {
        batch.set(doc(db, "tenants", tid, "receipts", r.id), {
          ...r,
          deleted: true,
          deletedAt: new Date().toISOString(),
          cascadeDeletedByClientId: id
        });
      });
      await batch.commit();
    }
  }

  static async restore(db: any, tenantId: string, id: string, restoredDoc: Client, receiptsToRestore: Receipt[]): Promise<void> {
    const tid = tenantId || 'comp-1';
    await setDoc(doc(db, "tenants", tid, "clients", id), restoredDoc);
    if (receiptsToRestore.length > 0) {
      const batch = writeBatch(db);
      receiptsToRestore.forEach(r => {
        const rRestored = { ...r };
        delete rRestored.deleted;
        delete rRestored.deletedAt;
        delete rRestored.cascadeDeletedByClientId;
        batch.set(doc(db, "tenants", tid, "receipts", r.id), rRestored);
      });
      await batch.commit();
    }
  }

  static async permanentDelete(db: any, tenantId: string, id: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    await deleteDoc(doc(db, "tenants", tid, "clients", id));
  }
}
