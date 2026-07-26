import { collection } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { Company } from '../types';
import { doc } from 'firebase/firestore';

export class CompanyService {
  static subscribe(db: any, onNext: (companies: Company[]) => void, onError: (err: any) => void) {
    return onSnapshot(collection(db, "companies"), (snapshot) => {
      const list: Company[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Company);
      });
      onNext(list);
    }, onError);
  }

  static async add(db: any, fresh: Company): Promise<void> {
    await setDoc(doc(db, "companies", fresh.id), fresh);
  }

  static async update(db: any, updated: Company): Promise<void> {
    await setDoc(doc(db, "companies", updated.id), updated);
  }

  static async delete(db: any, id: string): Promise<void> {
    await deleteDoc(doc(db, "companies", id));
  }
}
