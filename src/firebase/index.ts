import { initializeApp } from 'firebase/app';
import { 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  setDoc as originalSetDoc,
  writeBatch as originalWriteBatch,
  getDocs as originalGetDocs,
  getDoc as originalGetDoc,
  deleteDoc as originalDeleteDoc,
  onSnapshot as originalOnSnapshot,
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

const legacyConfig = {
  apiKey: "AIzaSyDgMoHqlPIz7immTg0DtNoMbNLlq7pwF88",
  authDomain: "custom-karst-bwjkk.firebaseapp.com",
  projectId: "custom-karst-bwjkk",
  storageBucket: "custom-karst-bwjkk.firebasestorage.app",
  messagingSenderId: "375366186814",
  appId: "1:375366186814:web:ec91bd1f988d7e058c5e6f"
};

const deftBraidConfig = {
  projectId: "deft-braid-4wjrd",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "deft-braid-4wjrd.firebaseapp.com",
  storageBucket: "deft-braid-4wjrd.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const firebaseConfig = hasRealConfig ? {
  apiKey: appletConfig.apiKey,
  authDomain: appletConfig.authDomain,
  projectId: appletConfig.projectId,
  storageBucket: appletConfig.storageBucket,
  messagingSenderId: appletConfig.messagingSenderId,
  appId: appletConfig.appId
} : deftBraidConfig;

const storedDbId = typeof window !== 'undefined' ? localStorage.getItem('selected_firestore_database_id') : null;
const storedProjId = typeof window !== 'undefined' ? localStorage.getItem('selected_firestore_project_id') : null;

function getProjConfig(projId: string) {
  if (projId === "deft-braid-4wjrd") {
    return deftBraidConfig;
  }
  if (projId === "custom-karst-bwjkk") {
    return legacyConfig;
  }
  return firebaseConfig;
}

const activeProjId = storedProjId || (hasRealConfig ? appletConfig.projectId : "deft-braid-4wjrd");
const activeDbId = storedDbId || (hasRealConfig ? appletConfig.firestoreDatabaseId : "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77");

const activeFirebaseConfig = getProjConfig(activeProjId);

const app = initializeApp(activeFirebaseConfig);
export let db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
}, activeDbId);

export function setDbInstance(newInstance: any) {
  db = newInstance;
}

export const activeConfig = activeFirebaseConfig;

export interface CandidateDb {
  id: string;
  name: string;
  projectId: string;
  databaseId: string;
  instance: any;
}

export const candidateDbs: CandidateDb[] = [];

// Helper array of configurations we want to scan
const projectConfigs = [
  { key: "active", name: "Projeto Ativo", config: activeConfig },
  { key: "deft_braid", name: "Projeto Base (deft-braid-4wjrd)", config: deftBraidConfig },
  { key: "legacy", name: "Projeto Legado (custom-karst-bwjkk)", config: legacyConfig }
];

// Generate all possible database names that might have been created dynamically in the past
const appSlugs = [
  "remixremixgerenc",
  "remixremixremixr",
  "remixgerenc",
  "remixremix",
  "remix",
  "remixr",
  "gerenc",
  "eletrorefrigeracao",
  "eletro",
  "mmeletro"
];

const appletIds = [
  "06b42861-6eae-420c-b625-b3efb7314b77",
  "51728abf-2dfd-4094-b776-a56b6df68c75",
  "a6ddda59-3fb9-45cd-a404-8f91ec0b9b07" // Current Applet ID
];

const generatedDatabaseIds: { id: string; label: string }[] = [];

// Standard known ones
generatedDatabaseIds.push(
  { id: "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75", label: "Banco de Gerenciamento Anterior (51728abf)" },
  { id: "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77", label: "Banco Principal EletroRefrigeração (06b42861)" },
  { id: "ai-studio-remixremixgerenc-06b42861-6eae-420c-b625-b3efb7314b77", label: "Banco de Recuperação Secundário (06b42861)" },
  { id: "ai-studio-remixremixremixr-51728abf-2dfd-4094-b776-a56b6df68c75", label: "Banco de Recuperação Histórico (51728abf)" }
);

// Dynamic combinations of slugs and applet IDs
appSlugs.forEach((slug) => {
  appletIds.forEach((appletId) => {
    const fullDbId = `ai-studio-${slug}-${appletId}`;
    if (!generatedDatabaseIds.some(item => item.id === fullDbId)) {
      const shortAppletId = appletId.split("-")[0];
      let prettySlug = slug.charAt(0).toUpperCase() + slug.slice(1);
      if (slug.toLowerCase().includes('remix')) {
        prettySlug = 'EletroRefrigeração';
      } else if (slug.toLowerCase().includes('gerenc')) {
        prettySlug = 'Gerenciamento';
      }
      generatedDatabaseIds.push({
        id: fullDbId,
        label: `Banco ${prettySlug} (${shortAppletId})`
      });
    }
  });
});

// Always include default database
generatedDatabaseIds.push({ id: "(default)", label: "Banco Padrão (default)" });

const databaseIds = generatedDatabaseIds;

let isInitializedCandidateDbs = false;

// Dynamically build and initialize all candidate connection combinations (Lazy Loading)
export function initCandidateDbs(): CandidateDb[] {
  if (isInitializedCandidateDbs) return candidateDbs;

  projectConfigs.forEach((proj) => {
    databaseIds.forEach((dbInfo) => {
      try {
        const appName = `app_${proj.key}_${dbInfo.id.replace(/[^a-zA-Z0-9]/g, "_")}`;
        const firebaseAppInstance = initializeApp(proj.config, appName);
        
        const firestoreInstance = dbInfo.id === "(default)" 
          ? initializeFirestore(firebaseAppInstance, {})
          : initializeFirestore(firebaseAppInstance, {}, dbInfo.id);

        candidateDbs.push({
          id: `${proj.key}_${dbInfo.id.substring(0, 15)}`,
          name: `${proj.name} - ${dbInfo.label}`,
          projectId: proj.config.projectId,
          databaseId: dbInfo.id,
          instance: firestoreInstance
        });
      } catch (e) {
        // Ignore failures for databases that are not provisioned in specific projects
      }
    });
  });

  isInitializedCandidateDbs = true;
  return candidateDbs;
}

let legacyDbInstance: any = null;

export function getLegacyDbInstance() {
  if (!legacyDbInstance) {
    const found = candidateDbs.find(c => c.databaseId === "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75");
    if (found) {
      legacyDbInstance = found.instance;
    } else {
      const appNameLegacy = `legacy_fallback_custom_karst_bwjkk`;
      const legacyApp = initializeApp(legacyConfig, appNameLegacy);
      legacyDbInstance = initializeFirestore(legacyApp, {}, "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75");
    }
  }
  return legacyDbInstance;
}

export const legacyDb = getLegacyDbInstance();

let authInstance: ReturnType<typeof getAuth> | null = null;
export const getAuthInstance = () => {
  if (!authInstance) {
    authInstance = getAuth(app);
  }
  return authInstance;
};

export const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: 'select_account'
});

export const loginWithGoogle = async () => {
  const auth = getAuthInstance();
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error) {
    console.error("Erro no login com Google:", error);
    throw error;
  }
};

export const googleSignIn = async () => {
  const auth = getAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/contacts.readonly');
  provider.setCustomParameters({
    prompt: 'select_account'
  });
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;
    if (accessToken) {
      localStorage.setItem('google_access_token', accessToken);
    }
    return {
      user: result.user,
      accessToken: accessToken
    };
  } catch (error) {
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
  const auth = getAuthInstance();
  try {
    await auth.signOut();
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
