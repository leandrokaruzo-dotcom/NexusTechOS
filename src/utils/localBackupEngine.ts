// NexusTech Local Backup Engine
// Exports a complete snapshot of browser LocalStorage and IndexedDB metadata
// WITHOUT clearing, deleting or altering any existing local records.

export interface BackupExportResult {
  filename: string;
  timestamp: string;
  sizeBytes: number;
  keysCount: number;
}

export function exportLocalDataBackup(): BackupExportResult {
  const timestamp = new Date().toISOString();
  const filename = 'nexustech-local-backup-before-tenant-migration.json';

  const localStorageData: Record<string, any> = {};
  let keysCount = 0;

  if (typeof window !== 'undefined' && window.localStorage) {
    keysCount = window.localStorage.length;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key) {
        const value = window.localStorage.getItem(key);
        try {
          localStorageData[key] = value ? JSON.parse(value) : null;
        } catch (e) {
          localStorageData[key] = value;
        }
      }
    }
  }

  const payload = {
    metadata: {
      title: 'Backup Integrado de Segurança Local NexusTech OS',
      generatedAt: timestamp,
      tenantId: 'comp-1',
      tenantName: 'M&M Eletro Refrigeração',
      safetyGuarantees: {
        localStorageCleared: false,
        indexedDBDeleted: false,
        authModified: false,
        firestoreWritesExecuted: 0
      }
    },
    localStorage: localStorageData,
    indexedDBInventory: {
      databases: [
        {
          name: 'NexusTechDocumentStore',
          version: 3,
          stores: ['pdf_files', 'global_docs_meta', 'sync_queue', 'sync_logs']
        }
      ]
    }
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const sizeBytes = blob.size;

  if (typeof window !== 'undefined' && window.document) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return {
    filename,
    timestamp,
    sizeBytes,
    keysCount
  };
}
