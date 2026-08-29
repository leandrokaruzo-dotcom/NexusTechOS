import fs from 'fs';
import path from 'path';

const backupPath = path.join(process.cwd(), 'multirecibo_backup_2026-08-02.json');
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

console.log("=== MULTIRECIBO BACKUP AUDIT ===");
console.log("1. BACKUP EMPLOYEES:");
console.dir(backup.employees, { depth: null });

console.log("\n2. BACKUP USERS:");
console.dir(backup.users, { depth: null });

console.log("\n3. BACKUP ROLES:");
console.dir(backup.roles, { depth: null });
