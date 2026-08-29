import fs from 'fs';
import path from 'path';

// Read multirecibo backup
const backupPath = path.join(process.cwd(), 'multirecibo_backup_2026-08-02.json');
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

console.log("=== BACKUP DATA FOR COMP-1 ===");
const backupEmployees = (backup.employees || []).filter((e: any) => e.companyId === 'comp-1' || e.tenantId === 'comp-1');
console.log("Backup Employees in comp-1:", backupEmployees.map((e: any) => ({
  id: e.id,
  name: e.name,
  email: e.email,
  role: e.role,
  cargo: e.cargo,
  phone: e.phone
})));

const backupUsers = (backup.users || []).filter((u: any) => u.companyId === 'comp-1' || u.tenantId === 'comp-1');
console.log("Backup Users in comp-1:", backupUsers.map((u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role
})));
