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

async function run() {
  console.log(`Testing (default) database`);
  const app = initializeApp(activeConfig, "defaultDbApp");
  try {
    const db = initializeFirestore(app, {});
    const testRef = doc(db, "settings", "write_test");
    await setDoc(testRef, { timestamp: Date.now() }, { merge: true });
    console.log(`[SUCCESS] (default) Database is WRITABLE!`);
    const compSnap = await getDocs(collection(db, "companies"));
    console.log(`Companies count: ${compSnap.size}`);
    process.exit(0);
  } catch (err: any) {
    console.log(`[ERROR] (default) Database error: ${err.message}`);
    process.exit(1);
  }
}

run().catch(console.error);
