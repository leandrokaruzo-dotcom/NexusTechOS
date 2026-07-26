import { formatBRPhone } from './formatters';

// Simple vCard (.vcf) Parser
export const parseVCF = (text: string) => {
  const contacts: any[] = [];
  const cards = text.split(/BEGIN:VCARD/i);
  
  cards.forEach(card => {
    if (!card.trim()) return;
    let name = '';
    let phone = '';
    let email = '';
    
    const lines = card.split(/\r?\n/);
    lines.forEach(line => {
      if (line.toUpperCase().startsWith('FN:')) {
        name = line.substring(3).trim();
      } else if (line.toUpperCase().startsWith('N:') && !name) {
        const parts = line.substring(2).split(';');
        const last = parts[0] || '';
        const first = parts[1] || '';
        const mid = parts[2] || '';
        name = `${first} ${mid} ${last}`.replace(/\s+/g, ' ').trim();
      } else if (line.toUpperCase().startsWith('TEL')) {
        const index = line.indexOf(':');
        if (index !== -1) {
          phone = line.substring(index + 1).trim();
        }
      } else if (line.toUpperCase().startsWith('EMAIL')) {
        const index = line.indexOf(':');
        if (index !== -1) {
          email = line.substring(index + 1).trim();
        }
      }
    });
    
    if (name) {
      contacts.push({
        name,
        phone: formatBRPhone(phone),
        email,
        document: '',
        address: ''
      });
    }
  });
  
  return contacts;
};

// Simple CSV Parser
export const parseCSV = (text: string) => {
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) return [];
  
  const header = lines[0];
  const delimiter = header.includes(';') ? ';' : ',';
  
  const parseCSVLine = (line: string) => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };
  
  const headers = parseCSVLine(header).map(h => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  
  const nameIndex = headers.findIndex(h => h.includes('nome') || h.includes('name') || h.includes('cliente'));
  const phoneIndex = headers.findIndex(h => h.includes('fone') || h.includes('tel') || h.includes('cel') || h.includes('phone') || h.includes('contato'));
  const emailIndex = headers.findIndex(h => h.includes('email') || h.includes('e-mail') || h.includes('mail'));
  const docIndex = headers.findIndex(h => h.includes('doc') || h.includes('cpf') || h.includes('cnpj') || h.includes('ident'));
  const addressIndex = headers.findIndex(h => h.includes('end') || h.includes('rua') || h.includes('addr') || h.includes('casa'));
  
  const imported: any[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    
    const columns = parseCSVLine(line);
    if (columns.length === 0) continue;
    
    const name = nameIndex !== -1 ? columns[nameIndex] || '' : '';
    let phone = phoneIndex !== -1 ? columns[phoneIndex] || '' : '';
    const email = emailIndex !== -1 ? columns[emailIndex] || '' : '';
    const docNum = docIndex !== -1 ? columns[docIndex] || '' : '';
    const address = addressIndex !== -1 ? columns[addressIndex] || '' : '';
    
    if (phone) {
      phone = formatBRPhone(phone);
    }
    
    if (name) {
      imported.push({
        name,
        phone,
        email,
        document: docNum,
        address
      });
    }
  }
  
  return imported;
};
