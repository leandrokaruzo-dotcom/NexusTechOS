import { initializeApp } from 'firebase/app';
import { initializeFirestore, collection, getDocs } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

// Read config
const appletConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));

const firebaseConfig = {
  apiKey: appletConfig.apiKey,
  authDomain: appletConfig.authDomain || "nexustech-os-web.firebaseapp.com",
  databaseURL: "https://nexustech-os-web-default-rtdb.firebaseio.com/",
  projectId: appletConfig.projectId || "nexustech-os-web",
  storageBucket: appletConfig.storageBucket || "nexustech-os-web.firebasestorage.app",
  messagingSenderId: appletConfig.messagingSenderId,
  appId: appletConfig.appId
};

const OFFICIAL_DATABASE_ID = appletConfig.firestoreDatabaseId || "ai-studio-nexustechos-d0df8dcc-9d99-4919-b85b-e903bc37adaa";

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {}, OFFICIAL_DATABASE_ID);

async function runAudit() {
  console.log("=== FIRESTORE USER & EMPLOYEE AUDIT FOR COMP-1 ===");

  const fetchCol = async (pathStr: string) => {
    try {
      const snap = await getDocs(collection(db, pathStr));
      return snap.docs.map(d => ({ docId: d.id, path: `${pathStr}/${d.id}`, ...d.data() }));
    } catch (e: any) {
      return [{ error: e.message }];
    }
  };

  const compUsers = await fetchCol('companies/comp-1/users');
  const compEmployees = await fetchCol('companies/comp-1/employees');
  const tenantUsers = await fetchCol('tenants/comp-1/users');
  const tenantEmployees = await fetchCol('tenants/comp-1/employees');
  const globalUsers = await fetchCol('users');

  console.log("\n--- 1. companies/comp-1/users ---");
  console.dir(compUsers, { depth: null });

  console.log("\n--- 2. companies/comp-1/employees ---");
  console.dir(compEmployees, { depth: null });

  console.log("\n--- 3. tenants/comp-1/users ---");
  console.dir(tenantUsers, { depth: null });

  console.log("\n--- 4. tenants/comp-1/employees ---");
  console.dir(tenantEmployees, { depth: null });

  console.log("\n--- 5. global users ---");
  console.dir(globalUsers.filter((u: any) => u.companyId === 'comp-1' || u.tenantId === 'comp-1' || u.email?.includes('mmeletro') || u.email?.includes('jesus')), { depth: null });

  process.exit(0);
}

runAudit();
