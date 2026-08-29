/**
 * SCRIPT LEGADO DE USO MANUAL.
 * Não é carregado pela aplicação.
 * Não executar em produção sem backup e validação explícita.
 */

import { initializeApp } from 'firebase/app';
import { 
  initializeFirestore, 
  collection, 
  getDocs,
  doc,
  getDoc
} from 'firebase/firestore';
import {
  getAuth,
  signInAnonymously
} from 'firebase/auth';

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
  { name: "Legacy custom-karst-bwjkk", config: legacyConfig, dbId: "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75" },
  { name: "Deft-Braid nexus-techos (Current Config)", config: deftBraidConfig, dbId: "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa" },
  { name: "Deft-Braid remixremixremixr (06b42861)", config: deftBraidConfig, dbId: "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77" },
  { name: "Deft-Braid remixremixgerenc (51728abf)", config: deftBraidConfig, dbId: "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75" },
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

async function testTarget(target: typeof dbIdsToTest[0]) {
  console.log(`\n==================================================`);
  console.log(`TESTING TARGET: ${target.name}`);
  console.log(`Project: ${target.config.projectId} | DB ID: ${target.dbId}`);
  console.log(`==================================================`);

  try {
    const app = initializeApp(target.config, `app_${Math.random()}`);
    const auth = getAuth(app);
    
    // Try signing in anonymously if enabled
    try {
      await signInAnonymously(auth);
      console.log(`[AUTH] Anonymous sign-in succeeded.`);
    } catch (aErr: any) {
      console.log(`[AUTH] Anonymous sign-in failed: ${aErr.message}`);
    }

    const db = target.dbId === "(default)"
      ? initializeFirestore(app, {})
      : initializeFirestore(app, {}, target.dbId);

    // Test settings first
    try {
      const setSnap = await getDocs(collection(db, "settings"));
      console.log(`[SETTINGS COLLECTION] Count: ${setSnap.size}`);
      setSnap.docs.forEach(d => console.log(`   doc id: ${d.id} =>`, d.data()));
    } catch (sErr: any) {
      console.log(`[SETTINGS ERROR] ${sErr.message}`);
    }

    for (const coll of collections) {
      if (coll === "settings") continue;
      try {
        const snap = await getDocs(collection(db, coll));
        console.log(`[COLLECTION "${coll}"] Count: ${snap.size}`);
        if (snap.size > 0) {
          snap.docs.slice(0, 3).forEach(d => {
            console.log(`   doc ${d.id}:`, JSON.stringify(d.data()).substring(0, 150));
          });
        }
      } catch (cErr: any) {
        console.log(`[COLLECTION "${coll}" ERROR]: ${cErr.message}`);
      }
    }

  } catch (err: any) {
    console.log(`[TARGET FAILED]: ${err.message}`);
  }
}

async function runAll() {
  for (const t of dbIdsToTest) {
    await testTarget(t);
  }
  process.exit(0);
}

runAll();
