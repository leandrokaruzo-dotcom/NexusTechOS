import { collection, doc, getDoc } from 'firebase/firestore';
import { onSnapshot, setDoc, deleteDoc } from '../firebase';
import { Company } from '../types';

export interface CompanySnapshotMetadata {
  fromCache?: boolean;
  hasPendingWrites?: boolean;
}

export class CompanyService {
  /**
   * Safe multi-tenant company subscription.
   * - SuperAdmin: Subscribes to entire 'companies' collection.
   * - Tenant User: Subscribes ONLY to doc(db, "companies", tenantId).
   */
  static subscribe(
    db: any,
    isSuperAdmin: boolean,
    tenantId: string,
    onNext: (companies: Company[], metadata?: CompanySnapshotMetadata) => void,
    onError: (err: any) => void
  ) {
    if (isSuperAdmin) {
      return onSnapshot(
        collection(db, "companies"),
        (snapshot) => {
          const list: Company[] = [];
          snapshot.forEach((docSnap) => {
            if (docSnap.exists()) {
              list.push({ id: docSnap.id, ...docSnap.data() } as Company);
            }
          });
          onNext(list, {
            fromCache: snapshot.metadata?.fromCache,
            hasPendingWrites: snapshot.metadata?.hasPendingWrites,
          });
        },
        (err) => {
          console.warn("[CompanyService] Erro ao listar empresas (SuperAdmin):", err);
          onError(err);
        }
      );
    } else {
      if (!tenantId) {
        console.warn("[CompanyService] Nenhum tenantId fornecido para assinatura de usuário de tenant.");
        onNext([], { fromCache: false, hasPendingWrites: false });
        return () => {};
      }
      return onSnapshot(
        doc(db, "companies", tenantId),
        (docSnap) => {
          if (docSnap.exists()) {
            const companyData = { id: docSnap.id, ...docSnap.data() } as Company;
            onNext([companyData], {
              fromCache: docSnap.metadata?.fromCache,
              hasPendingWrites: docSnap.metadata?.hasPendingWrites,
            });
          } else {
            console.warn(`[CompanyService] Empresa ${tenantId} não encontrada no Firestore.`);
            onNext([], {
              fromCache: docSnap.metadata?.fromCache,
              hasPendingWrites: docSnap.metadata?.hasPendingWrites,
            });
          }
        },
        (err) => {
          console.warn(`[CompanyService] Erro ao ouvir empresa do tenant (${tenantId}):`, err);
          onError(err);
        }
      );
    }
  }

  static async getCompanyById(db: any, id: string): Promise<Company | null> {
    if (!id) return null;
    try {
      const docRef = doc(db, "companies", id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return { id: snap.id, ...snap.data() } as Company;
      }
    } catch (e) {
      console.warn(`[CompanyService] Erro ao buscar empresa ${id}:`, e);
    }
    return null;
  }

  static async add(db: any, fresh: Company): Promise<void> {
    await setDoc(doc(db, "companies", fresh.id), fresh, { merge: true });
  }

  static async update(db: any, updated: Company): Promise<void> {
    await setDoc(doc(db, "companies", updated.id), updated, { merge: true });
  }

  static async delete(db: any, id: string): Promise<void> {
    await deleteDoc(doc(db, "companies", id));
  }
}

