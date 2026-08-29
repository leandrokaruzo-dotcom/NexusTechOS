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
  setDoc
} from 'firebase/firestore';

const legacyConfig = {
  apiKey: "AIzaSyDgMoHqlPIz7immTg0DtNoMbNLlq7pwF88",
  authDomain: "custom-karst-bwjkk.firebaseapp.com",
  projectId: "custom-karst-bwjkk",
  storageBucket: "custom-karst-bwjkk.firebasestorage.app",
  messagingSenderId: "375366186814",
  appId: "1:375366186814:web:ec91bd1f988d7e058c5e6f"
};

const activeConfig = {
  projectId: "deft-braid-4wjrd",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "deft-braid-4wjrd.firebaseapp.com",
  storageBucket: "deft-braid-4wjrd.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const legacyDbId = "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75";
const activeCustomDbId = "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77";

async function runTest() {
  console.log("--- STARTING DATABASE DIAGNOSTICS ---");

  // 1. Check Legacy Database
  try {
    const legacyApp = initializeApp(legacyConfig, "legacyApp");
    const legacyDb = initializeFirestore(legacyApp, {}, (legacyConfig as any).firestoreDatabaseId || legacyDbId);
    console.log("Legacy DB Connection Initialized.");
    const compSnap = await getDocs(collection(legacyDb, "companies"));
    console.log(`Legacy DB "companies" count: ${compSnap.size}`);
    const clientSnap = await getDocs(collection(legacyDb, "clients"));
    console.log(`Legacy DB "clients" count: ${clientSnap.size}`);
    const receiptSnap = await getDocs(collection(legacyDb, "receipts"));
    console.log(`Legacy DB "receipts" count: ${receiptSnap.size}`);
  } catch (err: any) {
    console.error("Error accessing Legacy DB:", err.message);
  }

  // 2. Check Active Database (Custom database ID)
  try {
    const activeApp1 = initializeApp(activeConfig, "activeApp1");
    const activeCustomDb = initializeFirestore(activeApp1, {}, activeCustomDbId);
    console.log("\nActive Custom DB Initialized:", activeCustomDbId);
    
    // Try to write
    const testRef = doc(activeCustomDb, "settings", "write_test");
    await setDoc(testRef, { timestamp: Date.now() }, { merge: true });
    console.log("Active Custom DB is WRITABLE!");
    
    const compSnap = await getDocs(collection(activeCustomDb, "companies"));
    console.log(`Active Custom DB "companies" count: ${compSnap.size}`);
    const clientSnap = await getDocs(collection(activeCustomDb, "clients"));
    console.log(`Active Custom DB "clients" count: ${clientSnap.size}`);
    const receiptSnap = await getDocs(collection(activeCustomDb, "receipts"));
    console.log(`Active Custom DB "receipts" count: ${receiptSnap.size}`);
  } catch (err: any) {
    console.error("Active Custom DB error (write or read):", err.message);
  }

  // 3. Check Active Database ((default) database ID)
  try {
    const activeApp2 = initializeApp(activeConfig, "activeApp2");
    const activeDefaultDb = initializeFirestore(activeApp2, {});
    console.log("\nActive (default) DB Initialized.");
    
    // Try to write
    const testRef = doc(activeDefaultDb, "settings", "write_test");
    await setDoc(testRef, { timestamp: Date.now() }, { merge: true });
    console.log("Active (default) DB is WRITABLE!");
    
    const compSnap = await getDocs(collection(activeDefaultDb, "companies"));
    console.log(`Active (default) DB "companies" count: ${compSnap.size}`);
  } catch (err: any) {
    console.error("Active (default) DB error (write or read):", err.message);
  }
}

runTest().catch(console.error);
