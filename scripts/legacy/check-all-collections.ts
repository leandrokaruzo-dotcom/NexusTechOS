/**
 * SCRIPT LEGADO DE USO MANUAL.
 * Não é carregado pela aplicação.
 * Não executar em produção sem backup e validação explícita.
 */

import { initializeApp } from 'firebase/app';
import { 
  initializeFirestore, 
  collection, 
  getDocs 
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

const collectionsToCheck = [
  "companies",
  "clients",
  "receipts",
  "employees",
  "logs",
  "spare_parts",
  "transactions",
  "technical_visits",
  "apiConfig",
  "settings",
  "auto_suggestions",
  "system_logs",
  "billing_items"
];

async function inspectDb(name: string, config: any, dbId?: string) {
  console.log(`\n========================================`);
  console.log(`INSPECTING: ${name} (proj: ${config.projectId}, dbId: ${dbId || '(default)'})`);
  console.log(`========================================`);
  try {
    const app = initializeApp(config, `app_${Math.random()}`);
    const db = dbId ? initializeFirestore(app, {}, dbId) : initializeFirestore(app, {});
    
    let totalDocs = 0;
    for (const collName of collectionsToCheck) {
      try {
        const snap = await getDocs(collection(db, collName));
        if (snap.size > 0) {
          console.log(`  [FOUND] Collection "${collName}": ${snap.size} documents`);
          totalDocs += snap.size;
          // Print sample doc IDs
          const sampleIds = snap.docs.slice(0, 3).map(d => d.id);
          console.log(`          Sample IDs: ${sampleIds.join(', ')}`);
        } else {
          console.log(`  [EMPTY] Collection "${collName}": 0 documents`);
        }
      } catch (err: any) {
        console.log(`  [ERROR] Collection "${collName}": ${err.message}`);
      }
    }
    console.log(`TOTAL DOCUMENTS IN ${name}: ${totalDocs}`);
    return totalDocs;
  } catch (err: any) {
    console.log(`FAILED TO CONNECT: ${err.message}`);
    return 0;
  }
}

async function run() {
  await inspectDb("Legacy Project (custom-karst-bwjkk) - Custom DB ID", legacyConfig, "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75");
  await inspectDb("Legacy Project (custom-karst-bwjkk) - (default) DB", legacyConfig);
  await inspectDb("Active Project (deft-braid-4wjrd) - ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa", deftBraidConfig, "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa");
  await inspectDb("Active Project (deft-braid-4wjrd) - ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77", deftBraidConfig, "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77");
  await inspectDb("Active Project (deft-braid-4wjrd) - (default) DB", deftBraidConfig);
  process.exit(0);
}

run();
