import { db, setDoc, getDoc, getDocs, deleteDoc, onSnapshot } from '../../firebase';
import { Company } from '../../types';
import { doc, collection, query, orderBy } from 'firebase/firestore';

export class CompanyService {
  private static collectionName = 'companies';

  /**
   * Obtém a referência do documento da empresa
   */
  static getDocRef(companyId: string) {
    return doc(db, this.collectionName, companyId);
  }

  /**
   * Obtém a referência da coleção de empresas
   */
  static getCollectionRef() {
    return collection(db, this.collectionName);
  }

  /**
   * Busca todas as empresas ordenadas por data de criação
   */
  static async getAll(): Promise<Company[]> {
    const q = query(this.getCollectionRef(), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const list: Company[] = [];
    snapshot.forEach((doc) => {
      list.push({ id: doc.id, ...doc.data() } as Company);
    });
    return list;
  }

  /**
   * Registra ou atualiza uma empresa no Firestore
   */
  static async save(company: Company): Promise<void> {
    const docRef = this.getDocRef(company.id);
    await setDoc(docRef, company);
  }

  /**
   * Remove uma empresa do Firestore
   */
  static async delete(companyId: string): Promise<void> {
    const docRef = this.getDocRef(companyId);
    await deleteDoc(docRef);
  }

  /**
   * Escuta atualizações em tempo real das empresas
   */
  static subscribe(onUpdate: (companies: Company[]) => void, onError?: (error: any) => void) {
    const q = query(this.getCollectionRef(), orderBy('createdAt', 'desc'));
    return onSnapshot(q, 
      (snapshot) => {
        const list: Company[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() } as Company);
        });
        onUpdate(list);
      },
      (error) => {
        console.error("Erro no Listener de Empresas:", error);
        if (onError) onError(error);
      }
    );
  }
}
