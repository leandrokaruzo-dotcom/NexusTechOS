/**
 * SCRIPT LEGADO DE USO MANUAL.
 * Não é carregado pela aplicação.
 * Não executar em produção sem backup e validação explícita.
 */

import { initializeApp, deleteApp } from 'firebase/app';
import { 
  initializeFirestore, 
  collection, 
  getDocs,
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

const dbIdsToTest = [
  { name: "Deft-Braid nexus-techos (Current Config in firebase-applet-config.json)", config: deftBraidConfig, dbId: "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa" },
  { name: "Deft-Braid remixremixremixr (06b42861)", config: deftBraidConfig, dbId: "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77" },
  { name: "Legacy custom-karst-bwjkk (v3 original)", config: legacyConfig, dbId: "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75" },
  { name: "Deft-Braid (default)", config: deftBraidConfig, dbId: "(default)" }
];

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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timeout (${ms}ms) on ${label}`)), ms))
  ]);
}

async function testTarget(target: typeof dbIdsToTest[0]) {
  console.log(`\n==================================================`);
  console.log(`TESTING TARGET: ${target.name}`);
  console.log(`Project: ${target.config.projectId} | DB ID: ${target.dbId}`);
  console.log(`==================================================`);

  let app: any = null;
  let db: any = null;

  try {
    app = initializeApp(target.config, `app_${Math.random()}`);
    db = target.dbId === "(default)"
      ? initializeFirestore(app, {})
      : initializeFirestore(app, {}, target.dbId);

    for (const coll of collections) {
      try {
        const snap = await withTimeout(getDocs(collection(db, coll)), 4000, coll);
        console.log(`  [COLLECTION "${coll}"] Count: ${snap.size}`);
        if (snap.size > 0) {
          const sampleNames = snap.docs.slice(0, 3).map(d => {
            const data = d.data();
            return d.id + " (" + (data.name || data.receiptNumber || data.clientName || 'doc') + ")";
          });
          console.log(`     Sample docs:`, sampleNames.join(', '));
        }
      } catch (cErr: any) {
        console.log(`  [COLLECTION "${coll}"] Error: ${cErr.message}`);
      }
    }

  } catch (err: any) {
    console.log(`[TARGET FAILED]: ${err.message}`);
  } finally {
    if (db) {
      try { await terminate(db); } catch (e) {}
    }
    if (app) {
      try { await deleteApp(app); } catch (e) {}
    }
  }
}

async function runAll() {
  for (const t of dbIdsToTest) {
    await testTarget(t);
  }
  console.log("\nFINISHED ALL TARGET TESTS.");
  process.exit(0);
}

runAll();
