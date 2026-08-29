import fs from 'fs';
import path from 'path';

const backupPath = path.join(process.cwd(), 'multirecibo_backup_2026-08-02.json');
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

console.log("=== ALL 4 EMPLOYEES IN BACKUP ===");
backup.employees.forEach((emp: any, idx: number) => {
  console.log(`\nEmployee #${idx + 1}:`);
  console.log(`  id: ${emp.id}`);
  console.log(`  name: ${emp.name}`);
  console.log(`  email: ${emp.email}`);
  console.log(`  phone: ${emp.phone}`);
  console.log(`  role: ${emp.role}`);
  console.log(`  accessRole: ${emp.accessRole}`);
  console.log(`  document: ${emp.document}`);
  console.log(`  companyId: ${emp.companyId}`);
});
