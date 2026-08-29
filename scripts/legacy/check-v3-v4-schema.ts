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

const deftBraidConfig = {
  projectId: "deft-braid-4wjrd",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "deft-braid-4wjrd.firebaseapp.com",
  storageBucket: "deft-braid-4wjrd.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const mainDbId = "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77";

async function validateSchema() {
  console.log("=== VERIFICANDO COMPATIBILIDADE DE CAMPOS v3 / v4 ===");

  const app = initializeApp(deftBraidConfig, "schemaCheck");
  const db = initializeFirestore(app, {}, mainDbId);

  // 1. Check Companies
  const companiesSnap = await getDocs(collection(db, "companies"));
  console.log(`Companies found: ${companiesSnap.size}`);
  companiesSnap.docs.forEach(doc => {
    const data = doc.data();
    console.log(`  Company ID: ${doc.id} -> name: "${data.name}", document: "${data.document}"`);
  });

  // 2. Check Clients
  const clientsSnap = await getDocs(collection(db, "clients"));
  console.log(`Clients found: ${clientsSnap.size}`);
  let legacyClientsWithNoCompanyId = 0;
  clientsSnap.docs.forEach(doc => {
    const data = doc.data();
    if (!data.companyId) legacyClientsWithNoCompanyId++;
  });
  console.log(`  Clients without explicit companyId (global/v3 compatibility): ${legacyClientsWithNoCompanyId}`);

  // 3. Check Receipts
  const receiptsSnap = await getDocs(collection(db, "receipts"));
  console.log(`Receipts found: ${receiptsSnap.size}`);
  let receiptsWithoutCompanyId = 0;
  receiptsSnap.docs.forEach(doc => {
    const data = doc.data();
    if (!data.companyId) receiptsWithoutCompanyId++;
  });
  console.log(`  Receipts without companyId: ${receiptsWithoutCompanyId}`);

  // 4. Check Employees
  const empSnap = await getDocs(collection(db, "employees"));
  console.log(`Employees found: ${empSnap.size}`);
  empSnap.docs.forEach(doc => {
    const data = doc.data();
    console.log(`  Employee: ${data.name || doc.id} (role: ${data.role}, accessRole: ${data.accessRole})`);
  });

  // 5. Check Spare Parts
  const partsSnap = await getDocs(collection(db, "spare_parts"));
  console.log(`Spare Parts found: ${partsSnap.size}`);

  // 6. Check Technical Visits
  const visitSnap = await getDocs(collection(db, "technical_visits"));
  console.log(`Technical Visits found: ${visitSnap.size}`);

  // 7. Check Transactions
  const txSnap = await getDocs(collection(db, "transactions"));
  console.log(`Transactions found: ${txSnap.size}`);

  // 8. Check API Config
  const apiSnap = await getDocs(collection(db, "apiConfig"));
  console.log(`API Config found: ${apiSnap.size}`);

  // 9. Check Settings
  const setSnap = await getDocs(collection(db, "settings"));
  console.log(`Settings found: ${setSnap.size}`);

  await terminate(db);
  await deleteApp(app);
  process.exit(0);
}

validateSchema().catch(console.error);
