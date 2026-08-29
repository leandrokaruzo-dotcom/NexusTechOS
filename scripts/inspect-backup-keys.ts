import fs from 'fs';
import path from 'path';

const backupPath = path.join(process.cwd(), 'multirecibo_backup_2026-08-02.json');
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

console.log("Keys in backup:", Object.keys(backup));
for (const key of Object.keys(backup)) {
  if (Array.isArray(backup[key])) {
    console.log(`Key: ${key}, Count: ${backup[key].length}`);
  } else {
    console.log(`Key: ${key}, Type: ${typeof backup[key]}`);
  }
}
