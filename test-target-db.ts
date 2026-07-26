import { initializeApp } from 'firebase/app';
import { 
  initializeFirestore, 
  doc, 
  setDoc,
  getDocs,
  collection
} from 'firebase/firestore';

const activeConfig = {
  projectId: "deft-braid-4wjrd",
  appId: "1:90488444487:web:a23d95bc808b13c78a0362",
  apiKey: "AIzaSyC3zdehRlaMt6xx6uhz3-ZIguaoDQETA_Q",
  authDomain: "deft-braid-4wjrd.firebaseapp.com",
  storageBucket: "deft-braid-4wjrd.firebasestorage.app",
  messagingSenderId: "90488444487"
};

const dbId = "ai-studio-remixremixremixr-06b42861-6eae-420c-b625-b3efb7314b77";

async function run() {
  console.log(`Testing target database: ${dbId}`);
  const app = initializeApp(activeConfig, "targetDbApp");
  try {
    const db = initializeFirestore(app, {}, dbId);
    const testRef = doc(db, "settings", "write_test");
    await setDoc(testRef, { timestamp: Date.now() }, { merge: true });
    console.log(`[SUCCESS] Database is WRITABLE!`);
    const compSnap = await getDocs(collection(db, "companies"));
    console.log(`Companies count: ${compSnap.size}`);
    process.exit(0);
  } catch (err: any) {
    console.log(`[ERROR] Database error: ${err.message}`);
    process.exit(1);
  }
}

run().catch(console.error);
