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
  setDoc,
  writeBatch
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

const collectionsToMigrate = [
  "companies",
  "clients",
  "receipts",
  "employees",
  "logs",
  "spare_parts",
  "transactions",
  "apiConfig",
  "settings",
  "auto_suggestions"
];

async function runRestore() {
  console.log("=== INICIANDO RESTAURAÇÃO COMPLETA DE DADOS DO BANCO LEGADO ===");
  
  // 1. Initialize legacy app and database
  const legacyApp = initializeApp(legacyConfig, "legacyApp");
  const legacyDb = initializeFirestore(legacyApp, {}, legacyDbId);
  console.log("Conectado com sucesso ao Banco de Dados Legado.");

  // 2. Initialize target app and database
  const activeApp = initializeApp(activeConfig, "activeApp");
  const activeDb = initializeFirestore(activeApp, {}, activeCustomDbId);
  console.log("Conectado com sucesso ao Banco de Dados de Produção.");

  for (const collName of collectionsToMigrate) {
    console.log(`\nProcessando coleção: "${collName}"...`);
    try {
      const snap = await getDocs(collection(legacyDb, collName));
      console.log(`Coleção "${collName}" no banco legado possui ${snap.size} documentos.`);
      
      if (snap.empty) {
        console.log(`Coleção "${collName}" está vazia, pulando.`);
        continue;
      }

      // We migrate documents in batches to handle Firestore write batch limits (max 500 documents per batch)
      const docsToMigrate = snap.docs;
      const batchSize = 400;
      
      for (let i = 0; i < docsToMigrate.length; i += batchSize) {
        const chunk = docsToMigrate.slice(i, i + batchSize);
        const batch = writeBatch(activeDb);
        
        chunk.forEach((docSnap) => {
          const docData = docSnap.data();
          const targetDocRef = doc(activeDb, collName, docSnap.id);
          batch.set(targetDocRef, docData, { merge: true });
        });
        
        await batch.commit();
        console.log(`  -> Gravado lote de ${chunk.length} documentos em "${collName}" no banco de produção.`);
      }
      
      console.log(`[SUCESSO] Coleção "${collName}" restaurada com sucesso!`);
    } catch (err: any) {
      console.error(`[ERRO] Falha ao migrar coleção "${collName}":`, err.message);
    }
  }

  console.log("\n=== PROCESSO DE RESTAURAÇÃO CONCLUÍDO COM SUCESSO! ===");
  process.exit(0);
}

runRestore().catch((err) => {
  console.error("Erro fatal durante a restauração:", err);
  process.exit(1);
});
