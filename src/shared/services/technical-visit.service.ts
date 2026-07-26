import { db, setDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { TechnicalVisit } from '../../types';
import { doc, collection, query, orderBy } from 'firebase/firestore';

export class TechnicalVisitService {
  private static collectionName = 'technical_visits';

  static getDocRef(visitId: string) {
    return doc(db, this.collectionName, visitId);
  }

  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  static async getAll(): Promise<TechnicalVisit[]> {
    const q = query(this.getCollectionRef(), orderBy('date', 'desc'));
    const snapshot = await getDocs(q);
    const list: TechnicalVisit[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as TechnicalVisit);
    });
    return list;
  }

  static async save(visit: TechnicalVisit): Promise<void> {
    const docRef = this.getDocRef(visit.id);
    await setDoc(docRef, visit);
  }

  static async delete(visitId: string): Promise<void> {
    const docRef = this.getDocRef(visitId);
    await deleteDoc(docRef);
  }

  static subscribe(onUpdate: (visits: TechnicalVisit[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef());
    return onSnapshot(q,
      (snapshot) => {
        const list: TechnicalVisit[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as TechnicalVisit);
        });
        const sorted = list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        onUpdate(sorted);
      },
      (error) => {
        console.error("Erro no Listener de Visitas Técnicas:", error);
        if (onError) onError(error);
      }
    );
  }
}
