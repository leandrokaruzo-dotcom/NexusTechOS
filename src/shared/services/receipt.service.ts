import { db, setDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { Receipt } from '../../types';
import { doc, collection, query, orderBy } from 'firebase/firestore';

export class ReceiptService {
  private static collectionName = 'receipts';

  static getDocRef(receiptId: string) {
    return doc(db, this.collectionName, receiptId);
  }

  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  static async getAll(): Promise<Receipt[]> {
    const q = query(this.getCollectionRef(), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const list: Receipt[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as Receipt);
    });
    return list;
  }

  static async save(receipt: Receipt): Promise<void> {
    const docRef = this.getDocRef(receipt.id);
    await setDoc(docRef, receipt);
  }

  static async delete(receiptId: string): Promise<void> {
    const docRef = this.getDocRef(receiptId);
    await deleteDoc(docRef);
  }

  static subscribe(onUpdate: (receipts: Receipt[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef());
    return onSnapshot(q,
      (snapshot) => {
        const list: Receipt[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as Receipt);
        });
        const sorted = list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
        onUpdate(sorted);
      },
      (error) => {
        console.error("Erro no Listener de Recibos:", error);
        if (onError) onError(error);
      }
    );
  }
}
