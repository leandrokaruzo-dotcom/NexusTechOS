/**
 * documentMemorySanitizer.ts
 *
 * Utilitários para sanitização de memória de documentos técnicos e globais,
 * removendo campos base64/payloads pesados e prevenindo vazamentos de memória na UI.
 */

export function sanitizeDocumentForMemory<T extends Record<string, any>>(doc: T): T {
  if (!doc || typeof doc !== 'object') return doc;

  const copy: any = { ...doc };

  // Remover URLs base64 pesadas
  if (typeof copy.fileDataUrl === 'string' && copy.fileDataUrl.startsWith('data:')) {
    delete copy.fileDataUrl;
  }

  if (typeof copy.urlStorage === 'string' && copy.urlStorage.startsWith('data:')) {
    copy.urlStorage = '';
  }

  if (typeof copy.base64Data === 'string') {
    delete copy.base64Data;
  }

  if (typeof copy.pdfDataUrl === 'string') {
    delete copy.pdfDataUrl;
  }

  return copy as T;
}

export function sanitizeDocumentForQueue<T extends Record<string, any>>(item: T): T {
  if (!item || typeof item !== 'object') return item;
  const copy: any = { ...item };
  if (copy.docData) {
    copy.docData = sanitizeDocumentForMemory(copy.docData);
  }
  return copy as T;
}

export function sanitizeDocumentForReactState<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map(item => sanitizeDocumentForMemory(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    return sanitizeDocumentForMemory(input as any) as T;
  }
  return input;
}

export function hasDocumentListChanged(prev: any[], next: any[]): boolean {
  if (!prev || !next) return true;
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i]?.id !== next[i]?.id || prev[i]?.updatedAt !== next[i]?.updatedAt || prev[i]?.statusSync !== next[i]?.statusSync) {
      return true;
    }
  }
  return false;
}

