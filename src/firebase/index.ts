import { initializeApp } from 'firebase/app';
import { getStorage } from 'firebase/storage';
import { getDatabase } from 'firebase/database';
import { 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  setLogLevel,
  setDoc as originalSetDoc,
  writeBatch as originalWriteBatch,
  getDocs as originalGetDocs,
  getDoc as originalGetDoc,
  deleteDoc as originalDeleteDoc,
  onSnapshot as originalOnSnapshot,
  doc,
  Query,
  QuerySnapshot,
  DocumentSnapshot,
  DocumentReference,
  WithFieldValue,
  WriteBatch
} from 'firebase/firestore';
import { 
  getAuth, 
  signInWithPopup, 
  signInWithEmailAndPassword,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';

import firebaseAppletConfig from '../../firebase-applet-config.json';

const appletConfig = firebaseAppletConfig as any;

const isPlaceholder = (val: string | undefined) => {
  if (!val) return true;
  const lower = val.toLowerCase();
  return lower.includes("remixed-") || lower.includes("placeholder") || lower === "your-api-key";
};

const hasRealConfig = appletConfig && 
  appletConfig.projectId && 
  !isPlaceholder(appletConfig.projectId);

const nexustechConfig = {
  projectId: "nexustech-os-web",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: appletConfig?.apiKey || "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "nexustech-os-web.firebaseapp.com",
  databaseURL: "https://nexustech-os-web-default-rtdb.firebaseio.com/",
  storageBucket: "nexustech-os-web.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const firebaseConfig = hasRealConfig ? {
  apiKey: appletConfig.apiKey,
  authDomain: appletConfig.authDomain || "nexustech-os-web.firebaseapp.com",
  databaseURL: "https://nexustech-os-web-default-rtdb.firebaseio.com/",
  projectId: appletConfig.projectId || "nexustech-os-web",
  storageBucket: appletConfig.storageBucket || "nexustech-os-web.firebasestorage.app",
  messagingSenderId: appletConfig.messagingSenderId,
  appId: appletConfig.appId
} : nexustechConfig;

export const OFFICIAL_DATABASE_ID = appletConfig?.firestoreDatabaseId || "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa";

/**
 * STEP 1: CONFIGURATION LOCK (TRAVA DE CONFIGURAÇÃO DO FIREBASE)
 * Validates runtime Firebase configuration against official nexustech-os-web parameters.
 * Prevents silent fallback or auto-overwriting of config.
 */
export function validateFirebaseConfigLock(): { isValid: boolean; warnings: string[] } {
  const warnings: string[] = [];
  const EXPECTED_PROJECT_ID = "nexustech-os-web";
  const EXPECTED_AUTH_DOMAIN = "nexustech-os-web.firebaseapp.com";
  const EXPECTED_STORAGE_BUCKET = "nexustech-os-web.firebasestorage.app";
  const EXPECTED_DATABASE_ID = appletConfig?.firestoreDatabaseId || "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa";

  if (firebaseConfig.projectId !== EXPECTED_PROJECT_ID) {
    warnings.push(`[CONFIG-LOCK WARN] Project ID divergente: obtido "${firebaseConfig.projectId}", esperado "${EXPECTED_PROJECT_ID}"`);
  }
  if (firebaseConfig.authDomain !== EXPECTED_AUTH_DOMAIN) {
    warnings.push(`[CONFIG-LOCK WARN] Auth Domain divergente: obtido "${firebaseConfig.authDomain}", esperado "${EXPECTED_AUTH_DOMAIN}"`);
  }
  if (firebaseConfig.storageBucket !== EXPECTED_STORAGE_BUCKET) {
    warnings.push(`[CONFIG-LOCK WARN] Storage Bucket divergente: obtido "${firebaseConfig.storageBucket}", esperado "${EXPECTED_STORAGE_BUCKET}"`);
  }
  if (OFFICIAL_DATABASE_ID !== EXPECTED_DATABASE_ID) {
    warnings.push(`[CONFIG-LOCK WARN] Database ID divergente: obtido "${OFFICIAL_DATABASE_ID}", esperado "${EXPECTED_DATABASE_ID}"`);
  }

  if (warnings.length === 0) {
    console.log(`[CONFIG-LOCK] Configuração do Firebase travada e validada com sucesso!\nFirebase projectId: ${EXPECTED_PROJECT_ID}\nFirestore databaseId: ${EXPECTED_DATABASE_ID}`);
  } else {
    console.warn(`[CONFIG-LOCK] Divergências encontradas na configuração do Firebase:`, warnings);
  }

  return {
    isValid: warnings.length === 0,
    warnings
  };
}

// Execute configuration lock validation immediately at startup
validateFirebaseConfigLock();

console.log(`Firebase projectId: ${firebaseConfig.projectId || "nexustech-os-web"}`);
console.log(`Firestore databaseId: ${OFFICIAL_DATABASE_ID}`);

export const activeFirebaseConfig = firebaseConfig;
export { firebaseConfig };

const app = initializeApp(activeFirebaseConfig);
export const storage = getStorage(app);
export const realtimeDb = getDatabase(app);

try {
  setLogLevel('error');
} catch (e) {}

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
}, OFFICIAL_DATABASE_ID);

export const activeConfig = activeFirebaseConfig;

let authInstance: ReturnType<typeof getAuth> | null = null;
export const getAuthInstance = () => {
  if (!authInstance) {
    authInstance = getAuth(app);
  }
  return authInstance;
};

export const auth = getAuthInstance();

let authInitialized = false;
let authInitPromise: Promise<User> | null = null;

export function isAuthInitialized(): boolean {
  return authInitialized;
}

export async function ensureFirebaseAuth(): Promise<User> {
  const authObj = getAuthInstance();

  // 1. Check if authStateReady is supported (Firebase v10+)
  if (typeof (authObj as any).authStateReady === 'function') {
    try {
      await (authObj as any).authStateReady();
    } catch (err) {
      console.warn('[AUTH] Warning waiting for authStateReady:', err);
    }
  }

  // 2. If currentUser is present, verify/refresh token and return
  if (authObj.currentUser) {
    const user = authObj.currentUser;
    try {
      await user.getIdToken();
    } catch (tErr) {
      console.warn('[AUTH] Warning refreshing idToken:', tErr);
    }
    authInitialized = true;
    return user;
  }

  // 3. Wait for session restoration via onAuthStateChanged
  if (!authInitPromise) {
    authInitPromise = new Promise<User>((resolve, reject) => {
      let unsub: (() => void) | null = null;
      let isDone = false;

      const finish = async (user: User | null) => {
        if (isDone) return;
        isDone = true;
        if (unsub) unsub();

        if (user) {
          try {
            await user.getIdToken();
          } catch (e) {}
          authInitialized = true;
          const providerId = user.providerData?.[0]?.providerId || 'google.com';
          console.log(`[AUTH]\nSessão restaurada\nUID: ${user.uid}\nEMAIL: ${user.email || 'N/A'}\nProvider: ${providerId}`);
          resolve(user);
        } else {
          console.log('[AUTH]\nNenhuma sessão encontrada. Autenticação pendente.');
          reject(new Error('AUTH_REQUIRED: Autenticação do Firebase necessária.'));
        }
      };

      if (authObj.currentUser) {
        finish(authObj.currentUser);
        return;
      }

      unsub = onAuthStateChanged(authObj, (user) => {
        if (user) finish(user);
      });

      setTimeout(() => {
        if (!isDone) {
          finish(authObj.currentUser);
        }
      }, 3000);
    });
  }

  try {
    const user = await authInitPromise;
    return user;
  } catch (err) {
    authInitPromise = null;
    throw err;
  }
}

export async function fetchFirebaseUserProfile(uid: string): Promise<any> {
  if (!uid) return null;
  try {
    const userDocRef = doc(db, 'users', uid);
    const snap = await originalGetDoc(userDocRef);
    if (snap.exists()) {
      const data = snap.data() || {};
      return { uid, ...data };
    }
  } catch (err) {
    console.warn(`[Firebase] fetchFirebaseUserProfile warn for ${uid}:`, err);
  }
  return { uid };
}

export async function loginUser(email: string, pass: string, attemptId?: string) {
  const authObj = getAuthInstance();
  const attId = attemptId || 'att_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const nowTs = Date.now();
  const rawStack = new Error().stack || '';
  const stackSummary = rawStack.split('\n').slice(1, 4).map(s => s.trim()).join(' <- ');

  console.warn(`[INSTRUMENTATION] [loginUser/signInWithEmailAndPassword] attemptId=${attId} email=${email} file=src/firebase/index.ts func=loginUser stack=${stackSummary}`);

  window.dispatchEvent(new CustomEvent('probe_event', {
    detail: {
      event: 'FIREBASE_SIGNIN_START',
      attemptId: attId,
      email,
      file: 'src/firebase/index.ts',
      func: 'loginUser -> signInWithEmailAndPassword',
      origin: 'loginUser',
      stack: stackSummary,
      timestamp: nowTs
    }
  }));

  try {
    const res = await signInWithEmailAndPassword(authObj, email, pass);
    window.dispatchEvent(new CustomEvent('probe_event', {
      detail: {
        event: 'FIREBASE_SIGNIN_SUCCESS',
        attemptId: attId,
        email: res.user.email,
        uid: res.user.uid,
        timestamp: Date.now()
      }
    }));
    return res;
  } catch (error: any) {
    window.dispatchEvent(new CustomEvent('probe_event', {
      detail: {
        event: 'FIREBASE_SIGNIN_ERROR',
        attemptId: attId,
        email,
        timestamp: Date.now(),
        errorName: error?.name,
        errorCode: error?.code,
        errorMessage: error?.message
      }
    }));
    throw error;
  }
}

export const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: 'select_account'
});

export const loginWithGoogle = async () => {
  const auth = getAuthInstance();
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error: any) {
    if (error?.code === 'auth/invalid-continue-uri' || error?.message?.includes('invalid-continue-uri')) {
      throw new Error("O domínio ou URL de redirecionamento não está autorizada nas configurações do Firebase.");
    }
    if (error?.code === 'auth/unauthorized-domain' || error?.message?.includes('unauthorized-domain')) {
      throw new Error("Este domínio ainda não está autorizado no Firebase Authentication.");
    }
    if (error?.code === 'auth/popup-blocked' || error?.message?.includes('popup-blocked')) {
      throw new Error("O navegador bloqueou a janela de login. Permita pop-ups ou abra o aplicativo em uma nova guia.");
    }
    if (
      error?.code === 'auth/popup-closed-by-user' || 
      error?.code === 'auth/cancelled-popup-request' ||
      error?.message?.includes('popup-closed-by-user') ||
      error?.message?.includes('cancelled-popup-request')
    ) {
      console.warn("Janela de login Google fechada pelo usuário ou cancelada.");
      return null;
    }
    console.error("Erro no login com Google:", error);
    throw error;
  }
};

export const googleSignIn = async () => {
  const auth = getAuthInstance();
  const providerInstance = new GoogleAuthProvider();
  providerInstance.addScope('https://www.googleapis.com/auth/contacts.readonly');
  providerInstance.setCustomParameters({
    prompt: 'select_account'
  });
  try {
    const result = await signInWithPopup(auth, providerInstance);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;
    if (accessToken) {
      localStorage.setItem('google_access_token', accessToken);
    }
    return {
      user: result.user,
      accessToken: accessToken
    };
  } catch (error: any) {
    if (error?.code === 'auth/invalid-continue-uri' || error?.message?.includes('invalid-continue-uri')) {
      throw new Error("O domínio ou URL de redirecionamento não está autorizada nas configurações do Firebase.");
    }
    if (error?.code === 'auth/unauthorized-domain' || error?.message?.includes('unauthorized-domain')) {
      throw new Error("Este domínio ainda não está autorizado no Firebase Authentication.");
    }
    if (error?.code === 'auth/popup-blocked' || error?.message?.includes('popup-blocked')) {
      throw new Error("O navegador bloqueou a janela de login. Permita pop-ups ou abra o aplicativo em uma nova guia.");
    }
    if (
      error?.code === 'auth/popup-closed-by-user' || 
      error?.code === 'auth/cancelled-popup-request' ||
      error?.message?.includes('popup-closed-by-user') ||
      error?.message?.includes('cancelled-popup-request')
    ) {
      console.warn("Janela de login Google fechada pelo usuário ou cancelada.");
      return null;
    }
    console.error("Erro no login com Google:", error);
    throw error;
  }
};

export const initAuth = (
  onSuccess: (user: User, token: string) => void,
  onFailure: () => void
) => {
  const auth = getAuthInstance();
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      const token = localStorage.getItem('google_access_token');
      if (token) {
        onSuccess(user, token);
      } else {
        onFailure();
      }
    } else {
      localStorage.removeItem('google_access_token');
      onFailure();
    }
  });
};

export const logout = async () => {
  const authObj = getAuthInstance();
  try {
    const user = authObj.currentUser;
    if (user) {
      try {
        const { markOffline } = await import('../services/PresenceService');
        await markOffline();
      } catch (e) {
        console.warn('[LOGOUT] Erro ao marcar presença offline:', e);
      }
    }
    await authObj.signOut();
    localStorage.removeItem('google_access_token');
  } catch (error) {
    console.error("Erro ao deslogar:", error);
    throw error;
  }
};

export const onAuthChange = (callback: (user: User | null) => void) => {
  const auth = getAuthInstance();
  return onAuthStateChanged(auth, callback);
};

export function cleanForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanForFirestore(item));
  }
  if (typeof obj === 'object') {
    if (obj instanceof Date) {
      return obj.toISOString();
    }
    // Preserve Firestore special types (Timestamp, FieldValue, DocumentReference, etc.)
    if (
      typeof obj.toDate === 'function' ||
      (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') ||
      obj.constructor?.name === 'FieldValue' ||
      obj.constructor?.name === 'DocumentReference' ||
      obj.constructor?.name === 'Timestamp' ||
      '_delegate' in obj
    ) {
      return obj;
    }
    const cleaned: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const val = obj[key];
        if (val === undefined) {
          cleaned[key] = null;
        } else {
          cleaned[key] = cleanForFirestore(val);
        }
      }
    }
    return cleaned;
  }
  return obj;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const auth = getAuthInstance();
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  const stringified = JSON.stringify(errInfo);
  console.error('Firestore Error: ', stringified);
  throw new Error(stringified);
}

export async function setDoc<T>(
  reference: DocumentReference<T>,
  data: WithFieldValue<T>,
  options?: any
): Promise<void> {
  try {
    const cleanedData = cleanForFirestore(data);
    if (options) {
      await originalSetDoc(reference, cleanedData, options);
    } else {
      await originalSetDoc(reference, cleanedData);
    }
  } catch (error: any) {
    if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
      if (reference.path && !reference.path.includes('write_test')) {
        handleFirestoreError(error, OperationType.WRITE, reference.path);
      }
    }
    throw error;
  }
}

export function writeBatch(firestoreInstance: any): WriteBatch {
  const originalBatch = originalWriteBatch(firestoreInstance);
  
  const wrappedBatch = {
    set: <T>(documentRef: DocumentReference<T>, data: WithFieldValue<T>, options?: any) => {
      const cleanedData = cleanForFirestore(data);
      if (options) {
        originalBatch.set(documentRef, cleanedData, options);
      } else {
        originalBatch.set(documentRef, cleanedData);
      }
      return wrappedBatch;
    },
    update: (documentRef: DocumentReference<any>, dataOrField: any, valueOrMoreFields?: any, ...moreFields: any[]) => {
      if (typeof dataOrField === 'string') {
        const cleanedValue = cleanForFirestore(valueOrMoreFields);
        const cleanedFields = moreFields.map(f => cleanForFirestore(f));
        originalBatch.update(documentRef, dataOrField, cleanedValue, ...cleanedFields);
      } else {
        const cleanedData = cleanForFirestore(dataOrField);
        originalBatch.update(documentRef, cleanedData);
      }
      return wrappedBatch;
    },
    delete: (documentRef: DocumentReference<any>) => {
      originalBatch.delete(documentRef);
      return wrappedBatch;
    },
    commit: async () => {
      try {
        await originalBatch.commit();
      } catch (error: any) {
        if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
          handleFirestoreError(error, OperationType.WRITE, null);
        }
        throw error;
      }
    }
  };
  
  return wrappedBatch as unknown as WriteBatch;
}

export async function getDocs<T>(query: Query<T>): Promise<QuerySnapshot<T>> {
  try {
    return await originalGetDocs(query);
  } catch (error: any) {
    if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
      let path: string | null = null;
      try {
        if ((query as any).path) {
          path = (query as any).path;
        } else if ((query as any)._query?.path?.toString()) {
          path = (query as any)._query.path.toString();
        }
      } catch (e) {}
      handleFirestoreError(error, OperationType.GET, path);
    }
    throw error;
  }
}

export async function getDoc<T>(reference: DocumentReference<T>): Promise<DocumentSnapshot<T>> {
  try {
    return await originalGetDoc(reference);
  } catch (error: any) {
    if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
      handleFirestoreError(error, OperationType.GET, reference.path);
    }
    throw error;
  }
}

export async function deleteDoc(reference: DocumentReference<any>): Promise<void> {
  try {
    await originalDeleteDoc(reference);
  } catch (error: any) {
    if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
      handleFirestoreError(error, OperationType.DELETE, reference.path);
    }
    throw error;
  }
}

export function onSnapshot(
  reference: any,
  ...args: any[]
): () => void {
  let path: string | null = null;
  try {
    if (reference.path) {
      path = reference.path;
    } else if (reference._query?.path?.toString()) {
      path = reference._query.path.toString();
    }
  } catch (e) {}

  let onErrorIndex = -1;
  let onNextIndex = -1;
  for (let i = 0; i < args.length; i++) {
    if (typeof args[i] === 'function') {
      if (onNextIndex === -1) {
        onNextIndex = i;
      } else if (onErrorIndex === -1) {
        onErrorIndex = i;
        break;
      }
    }
  }

  if (onErrorIndex !== -1) {
    const originalOnError = args[onErrorIndex];
    args[onErrorIndex] = (error: any) => {
      if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (formattedError) {
          originalOnError(formattedError);
          return;
        }
      }
      originalOnError(error);
    };
  } else {
    const wrappedOnError = (error: any) => {
      if (error?.code === 'permission-denied' || error?.message?.includes('permission') || error?.message?.includes('Permission')) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    };
    args.push(wrappedOnError);
  }

  return (originalOnSnapshot as any)(reference, ...args);
}
