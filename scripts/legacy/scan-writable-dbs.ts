/**
 * SCRIPT LEGADO DE USO MANUAL.
 * Não é carregado pela aplicação.
 * Não executar em produção sem backup e validação explícita.
 */

import { initializeApp } from 'firebase/app';
import { 
  initializeFirestore, 
  doc, 
  setDoc
} from 'firebase/firestore';

const activeConfig = {
  projectId: "deft-braid-4wjrd",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "deft-braid-4wjrd.firebaseapp.com",
  storageBucket: "deft-braid-4wjrd.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const appSlugs = [
  "remixremixgerenc",
  "remixremixremixr",
  "remixgerenc",
  "remixremix",
  "remix",
  "remixr",
  "gerenc",
  "eletrorefrigeracao",
  "eletrorefrigerac",
  "eletrorefrigera",
  "eletrorefriger",
  "eletrorefrig",
  "eletrorefrige",
  "eletrore",
  "eletro",
  "refrigeracao",
  "refrigera",
  "mmeletrorefrigeracao",
  "mmeletrorefriger",
  "mmeletrorefrig",
  "m_meletrorefrig",
  "m_meletrorefriger",
  "m_meletrorefrigeracao",
  "m_m_eletro_refr",
  "m-meletrorefrig",
  "m-meletrorefriger",
  "m-meletrorefrigeracao",
  "mmeletro",
  "m_m_eletro",
  "m-m-eletro",
  "mmer",
  "m-m-er",
  "mm-er",
  "mme",
  "mm",
  "m-m",
  "m-m-e-r",
  "mmrefrigeracao",
  "mmerrefrigeracao",
  "m-m-refrigeracao",
  "m-m-eletrorefrigeracao",
  "mm-eletrorefrigeracao",
  "remix-remix-gerenciador-de-recibos-multi-empresa",
  "remix-remix-gerenciador-de-recibos-multi-emp",
  "remix-remix-gerenciador-de-recibos-multi",
  "remix-remix-gerenciador-de-recibos-mul",
  "remix-remix-gerenciador-de-recibos-mu",
  "remix-remix-gerenciador-de-recibos-m",
  "remix-remix-gerenciador-de-recib",
  "remix-remix-gerenciador-de-reci",
  "remix-remix-gerenciador-de-rec",
  "remix-remix-gerenciador-de-re",
  "remix-remix-gerenciador-de-r",
  "remix-remix-gerenciador-de",
  "remix-remix-gerenciador-d",
  "remix-remix-gerenciador",
  "remix-remix-gerenciado",
  "remix-remix-gerenciad",
  "remix-remix-gerencia",
  "remix-remix-gerenci",
  "remix-remix-gerenc",
  "remix-remix-geren",
  "remix-remix-gere",
  "remix-remix-ger",
  "remix-remix-ge",
  "remix-remix-g",
  "remix-remix",
  "remixremixgerenciadorderecibosmultiempresa",
  "remixremixgerenciadorderecibosmultiemp",
  "remixremixgerenciadorderecibosmulti",
  "remixremixgerenciadorderecibosmul",
  "remixremixgerenciadorderecibosmu",
  "remixremixgerenciadorderecibosm",
  "remixremixgerenciadorderecib",
  "remixremixgerenciadordereci",
  "remixremixgerenciadorderec",
  "remixremixgerenciadordere",
  "remixremixgerenciadorder",
  "remixremixgerenciadorde",
  "remixremixgerenciadord",
  "remixremixgerenciador",
  "remixremixgerenciado",
  "remixremixgerenciad",
  "remixremixgerencia",
  "remixremixgerenci",
  "remixremixgeren",
  "remixremixgere",
  "remixremixger",
  "remixremixge",
  "remixremixg"
];

const appletIds = [
  "06b42861-6eae-420c-b625-b3efb7314b77",
  "51728abf-2dfd-4094-b776-a56b6df68c75"
];

const knownDatabaseIds = [
  "ai-studio-remixremixgerenc-51728abf-2dfd-4094-b776-a56b6df68c75",
  "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77",
  "ai-studio-remixremixgerenc-06b42861-6eae-420c-b625-b3efb7314b77",
  "ai-studio-remixremixremixr-51728abf-2dfd-4094-b776-a56b6df68c75"
];

const allDbsToTest: string[] = ["(default)", ...knownDatabaseIds];

appSlugs.forEach((slug) => {
  appletIds.forEach((appletId) => {
    const fullDbId = `ai-studio-${slug}-${appletId}`;
    if (!allDbsToTest.includes(fullDbId)) {
      allDbsToTest.push(fullDbId);
    }
  });
});

async function scan() {
  console.log(`Starting scan of ${allDbsToTest.length} databases on project "deft-braid-4wjrd"...`);
  
  const app = initializeApp(activeConfig, "testScanApp");
  
  const writableDbs: string[] = [];
  const otherErrorDbs: { id: string; error: string }[] = [];

  for (let i = 0; i < allDbsToTest.length; i++) {
    const dbId = allDbsToTest[i];
    try {
      const dbInstance = dbId === "(default)" 
        ? initializeFirestore(app, {})
        : initializeFirestore(app, {}, dbId);
        
      const testRef = doc(dbInstance, "settings", "write_test");
      await setDoc(testRef, { timestamp: Date.now() }, { merge: true });
      console.log(`[SUCCESS] Database is writable: ${dbId}`);
      writableDbs.push(dbId);
    } catch (err: any) {
      if (err.message.includes("NOT_FOUND")) {
        // DB doesn't exist, ignore
      } else {
        console.log(`[ERROR] Database ${dbId} returned: ${err.message}`);
        otherErrorDbs.push({ id: dbId, error: err.message });
      }
    }
  }

  console.log("\n--- SCAN SUMMARY ---");
  console.log("Writable Databases:", writableDbs);
  console.log("Other error Databases:", otherErrorDbs.length);
}

scan().catch(console.error);
