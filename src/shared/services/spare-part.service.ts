import { db, setDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { SparePart } from '../../types';
import { doc, collection, query } from 'firebase/firestore';

export class SparePartService {
  private static collectionName = 'spare_parts';

  static getDocRef(partId: string) {
    return doc(db, this.collectionName, partId);
  }

  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  static async getAll(): Promise<SparePart[]> {
    const q = query(this.getCollectionRef());
    const snapshot = await getDocs(q);
    const list: SparePart[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as SparePart);
    });
    return list;
  }

  static async save(part: SparePart): Promise<void> {
    const docRef = this.getDocRef(part.id);
    await setDoc(docRef, part);
  }

  static async delete(partId: string): Promise<void> {
    const docRef = this.getDocRef(partId);
    await deleteDoc(docRef);
  }

  static subscribe(onUpdate: (parts: SparePart[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef());
    return onSnapshot(q,
      (snapshot) => {
        const list: SparePart[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as SparePart);
        });
        onUpdate(list);
      },
      (error) => {
        console.error("Erro no Listener de Peças de Reposição:", error);
        if (onError) onError(error);
      }
    );
  }
}
