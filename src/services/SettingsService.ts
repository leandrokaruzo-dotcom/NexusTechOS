import { collection, doc, getDoc, getDocs, initializeFirestore } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { setDoc, onSnapshot, writeBatch } from '../firebase';
import { MessageAPIConfig } from '../types';

export class SettingsService {
  static createCustomDbInstance(config: any, databaseId: string, appName: string) {
    const app = initializeApp(config, appName);
    return initializeFirestore(app, {}, databaseId);
  }

  static async getAppRouting(db: any) {
    return await getDoc(doc(db, "settings", "app_routing"));
  }

  static async setAppRouting(db: any, data: any) {
    await setDoc(doc(db, "settings", "app_routing"), data, { merge: true });
  }

  static async getActiveCompany(db: any) {
    return await getDoc(doc(db, "settings", "activeCompany"));
  }

  static async setActiveCompany(db: any, id: string) {
    await setDoc(doc(db, "settings", "activeCompany"), { id });
  }

  static subscribeActiveCompany(db: any, onNext: (data: any) => void, onError: (err: any) => void) {
    return onSnapshot(doc(db, "settings", "activeCompany"), (docSnap) => {
      if (docSnap.exists()) {
        onNext(docSnap.data());
      }
    }, onError);
  }

  static async getApiConfig(db: any) {
    return await getDoc(doc(db, "apiConfig", "default"));
  }

  static async setApiConfig(db: any, config: MessageAPIConfig) {
    await setDoc(doc(db, "apiConfig", "default"), config);
  }

  static subscribeApiConfig(db: any, onNext: (config: MessageAPIConfig | null) => void, onError: (err: any) => void) {
    return onSnapshot(doc(db, "apiConfig", "default"), (docSnap) => {
      if (docSnap.exists()) {
        onNext(docSnap.data() as MessageAPIConfig);
      } else {
        onNext(null);
      }
    }, onError);
  }

  static subscribeSystemVersion(db: any, onNext: (data: any) => void, onError: (err: any) => void) {
    return onSnapshot(doc(db, "settings", "systemVersion"), (docSnap) => {
      if (docSnap.exists()) {
        onNext(docSnap.data());
      } else {
        onNext(null);
      }
    }, onError);
  }

  static async setSystemVersion(db: any, version: string) {
    await setDoc(doc(db, "settings", "systemVersion"), {
      version,
      updatedAt: new Date().toISOString()
    });
  }

  static async testWrite(db: any, timestamp: number) {
    await setDoc(doc(db, "settings", "write_test"), { timestamp }, { merge: true });
  }

  static subscribeLogs(db: any, tenantId: string, onNext: (snapshot: any) => void, onError: (err: any) => void) {
    const tid = tenantId || 'comp-1';
    return onSnapshot(collection(db, "tenants", tid, "logs"), onNext, onError);
  }

  static async clearLogs(db: any, tenantId?: string): Promise<void> {
    const tid = tenantId || 'comp-1';
    const batch = writeBatch(db);
    const querySnap = await getDocs(collection(db, "tenants", tid, "logs"));
    querySnap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  }

  static async getDocsFromInstance(dbInstance: any, collectionName: string) {
    return await getDocs(collection(dbInstance, collectionName));
  }

  static async batchSet(db: any, ops: { collectionName: string; id: string; data: any }[]): Promise<void> {
    if (ops.length > 0) {
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const migrationBatch = writeBatch(db);
        chunk.forEach(op => {
          migrationBatch.set(doc(db, op.collectionName, op.id), op.data);
        });
        await migrationBatch.commit();
      }
    }
  }
}
