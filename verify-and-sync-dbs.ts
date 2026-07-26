import { initializeApp, deleteApp } from 'firebase/app';
import { 
  initializeFirestore, 
  collection, 
  getDocs,
  doc,
  setDoc,
  terminate
} from 'firebase/firestore';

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

const mainDbId = "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77";
const legacyDbId = "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75";

const collections = [
  "companies",
  "clients",
  "receipts",
  "employees",
  "logs",
  "spare_parts",
  "transactions",
  "technical_visits",
  "apiConfig",
  "settings"
];

async function run() {
  console.log("=== VERIFICANDO E COMPARANDO BANCOS DE DADOS ===");

  const appLegacy = initializeApp(legacyConfig, "legacyCheck");
  const dbLegacy = initializeFirestore(appLegacy, {}, legacyDbId);

  const appMain = initializeApp(deftBraidConfig, "mainCheck");
  const dbMain = initializeFirestore(appMain, {}, mainDbId);

  const report: Record<string, { legacyCount: number; mainCount: number }> = {};

  for (const collName of collections) {
    let legacyCount = 0;
    let mainCount = 0;

    try {
      const snapL = await getDocs(collection(dbLegacy, collName));
      legacyCount = snapL.size;
    } catch (e: any) {
      // ignore
    }

    try {
      const snapM = await getDocs(collection(dbMain, collName));
      mainCount = snapM.size;
    } catch (e: any) {
      // ignore
    }

    report[collName] = { legacyCount, mainCount };
  }

  console.log("\n--- RELATÓRIO DE CONTAGEM DE DOCUMENTOS ---");
  console.table(report);

  await terminate(dbLegacy);
  await deleteApp(appLegacy);
  await terminate(dbMain);
  await deleteApp(appMain);

  process.exit(0);
}

run().catch(console.error);
