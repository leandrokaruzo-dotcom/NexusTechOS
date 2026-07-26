import { initializeApp, deleteApp } from 'firebase/app';
import { 
  initializeFirestore, 
  collection, 
  getDocs,
  doc,
  setDoc,
  writeBatch,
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

async function syncLogs() {
  console.log("=== SINCRONIZANDO LOGS LEGADOS PARA O BANCO PRINCIPAL ===");

  const appLegacy = initializeApp(legacyConfig, "legacySyncLogs");
  const dbLegacy = initializeFirestore(appLegacy, {}, legacyDbId);

  const appMain = initializeApp(deftBraidConfig, "mainSyncLogs");
  const dbMain = initializeFirestore(appMain, {}, mainDbId);

  try {
    const snapL = await getDocs(collection(dbLegacy, "logs"));
    console.log(`Encontrados ${snapL.size} logs no banco legado.`);

    if (snapL.size > 0) {
      const batch = writeBatch(dbMain);
      let count = 0;
      snapL.docs.forEach((docSnap) => {
        const targetRef = doc(dbMain, "logs", docSnap.id);
        batch.set(targetRef, docSnap.data(), { merge: true });
        count++;
      });
      await batch.commit();
      console.log(`[SUCESSO] ${count} logs copiados/sincronizados para o banco de produção!`);
    }

    const snapM = await getDocs(collection(dbMain, "logs"));
    console.log(`Contagem atual de logs no banco de produção: ${snapM.size}`);

  } catch (err: any) {
    console.error("Erro durante sincronização de logs:", err.message);
  } finally {
    await terminate(dbLegacy);
    await deleteApp(appLegacy);
    await terminate(dbMain);
    await deleteApp(appMain);
    process.exit(0);
  }
}

syncLogs();
