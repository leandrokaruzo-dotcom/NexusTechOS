import { db, setDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { Client } from '../../types';
import { doc, collection, query, orderBy } from 'firebase/firestore';

export class ClientService {
  private static collectionName = 'clients';

  static getDocRef(clientId: string) {
    return doc(db, this.collectionName, clientId);
  }

  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  static async getAll(): Promise<Client[]> {
    const q = query(this.getCollectionRef(), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const list: Client[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as Client);
    });
    return list;
  }

  static async save(client: Client): Promise<void> {
    const docRef = this.getDocRef(client.id);
    await setDoc(docRef, client);
  }

  static async delete(clientId: string): Promise<void> {
    const docRef = this.getDocRef(clientId);
    await deleteDoc(docRef);
  }

  static subscribe(onUpdate: (clients: Client[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef(), orderBy('createdAt', 'desc'));
    return onSnapshot(q,
      (snapshot) => {
        const list: Client[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as Client);
        });
        onUpdate(list);
      },
      (error) => {
        console.error("Erro no Listener de Clientes:", error);
        if (onError) onError(error);
      }
    );
  }
}
