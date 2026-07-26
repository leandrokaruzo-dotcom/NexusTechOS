import { db, setDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { Transaction } from '../../types';
import { doc, collection, query, orderBy } from 'firebase/firestore';

export class CashFlowService {
  private static collectionName = 'transactions';

  static getDocRef(transactionId: string) {
    return doc(db, this.collectionName, transactionId);
  }

  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  static async getAll(): Promise<Transaction[]> {
    const q = query(this.getCollectionRef(), orderBy('date', 'desc'));
    const snapshot = await getDocs(q);
    const list: Transaction[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as Transaction);
    });
    return list;
  }

  static async save(transaction: Transaction): Promise<void> {
    const docRef = this.getDocRef(transaction.id);
    await setDoc(docRef, transaction);
  }

  static async delete(transactionId: string): Promise<void> {
    const docRef = this.getDocRef(transactionId);
    await deleteDoc(docRef);
  }

  static subscribe(onUpdate: (transactions: Transaction[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef());
    return onSnapshot(q,
      (snapshot) => {
        const list: Transaction[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as Transaction);
        });
        const sorted = list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        onUpdate(sorted);
      },
      (error) => {
        console.error("Erro no Listener de Transações de Fluxo de Caixa:", error);
        if (onError) onError(error);
      }
    );
  }
}
