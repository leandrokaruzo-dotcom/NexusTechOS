import { PaymentMethod, ReceiptStatus } from '../types';

export function formatCPFCNPJ(value: string): string {
  const clean = value.replace(/\D/g, '').slice(0, 14);
  if (clean.length <= 11) {
    // CPF: 000.000.000-00
    return clean
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  } else {
    // CNPJ: 00.000.000/0000-00
    return clean
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  }
}

export function formatBRPhone(value: string): string {
  const hasPlus = value.startsWith('+');
  const clean = value.replace(/\D/g, '');
  
  let phoneDigits = clean;
  // If clean starts with 55 and length is 12 or 13, it has country code.
  const hasCountryCode = (hasPlus && clean.startsWith('55')) || (!hasPlus && clean.startsWith('55') && (clean.length === 12 || clean.length === 13));
  
  if (hasCountryCode) {
    phoneDigits = clean.slice(2);
  }
  
  const useDDI = hasPlus || hasCountryCode;
  
  if (phoneDigits.length === 0) {
    return useDDI ? '+55 ' : '';
  }
  
  // limit to 11 digits
  const truncated = phoneDigits.slice(0, 11);
  
  let formatted = '';
  if (truncated.length <= 2) {
    formatted = `(${truncated}`;
  } else if (truncated.length <= 6) {
    formatted = `(${truncated.slice(0, 2)}) ${truncated.slice(2)}`;
  } else if (truncated.length <= 10) {
    formatted = `(${truncated.slice(0, 2)}) ${truncated.slice(2, 6)}-${truncated.slice(6)}`;
  } else {
    formatted = `(${truncated.slice(0, 2)}) ${truncated.slice(2, 7)}-${truncated.slice(7)}`;
  }
  
  return useDDI ? `+55 ${formatted}` : formatted;
}

export function normalizePhoneForWhatsApp(phone: string): string {
  // Strip everything except digits
  let digits = phone.replace(/[^0-9]/g, '');
  
  // If it starts with 0, remove it
  if (digits.startsWith('0') && digits.length > 10) {
    digits = digits.substring(1);
  }
  
  // If length is 10 or 11, it's a Brazilian number without country code
  if (digits.length === 10 || digits.length === 11) {
    return '55' + digits;
  }
  
  return digits;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

export function formatDateBR(dateString: string): string {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length !== 3) return dateString;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeBR(isoString: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function getPaymentMethodName(method: PaymentMethod): string {
  const names: Record<PaymentMethod, string> = {
    money: 'Dinheiro',
    pix: 'PIX',
    credit: 'Cartão de Crédito',
    debit: 'Cartão de Débito',
    transfer: 'Transferência Bancária',
    fiado: 'Fiado / Crediário'
  };
  return names[method] || method;
}

export function getStatusName(status: ReceiptStatus): string {
  return status === 'paid' ? 'Pago' : 'Pendente';
}

/**
 * Se o endereço conter número, tenta remover o número para criar um endereço de fallback mais garantido no Google Maps.
 */
export function getFallbackAddress(address: string): string {
  if (!address) return '';

  let cleaned = address;
  
  // Remove block references (qd, q., quadra)
  cleaned = cleaned.replace(/(?:,\s*|\s+)(?:qd\.?|q\.|quadra)\s*\d+[a-zA-Z]?/ig, '');
  
  // Remove lot references (lt, l., lote)
  cleaned = cleaned.replace(/(?:,\s*|\s+)(?:lt\.?|l\.|lote)\s*\d+[a-zA-Z]?/ig, '');
  
  // Remove house/unit/room numbers
  cleaned = cleaned.replace(/(?:,\s*|\s+)(?:nº|no\.|num\.|número|numero|n\s+)\s*\d+[a-zA-Z]?/ig, '');
  
  // Remove direct numbers preceded by a comma
  cleaned = cleaned.replace(/(?:,\s*)(\d+)(?=\s|,|$)/g, '');

  cleaned = cleaned.replace(/\s+/g, ' ')
                   .replace(/,\s*,/g, ',')
                   .replace(/^\s*,|,\s*$/g, '')
                   .trim();

  if (cleaned && cleaned !== address && cleaned.length > 5) {
    return cleaned;
  }

  let normalized = address;
  const commaCount = (address.match(/,/g) || []).length;
  if (commaCount === 0) {
    const hyphenCount = (address.match(/-/g) || []).length;
    if (hyphenCount >= 2) {
      normalized = address.replace(/-/g, ',');
    }
  }

  const parts = normalized.split(',').map(p => p.trim());
  if (parts.length <= 1) {
    return address;
  }

  let numberIndex = -1;
  for (let i = 1; i < parts.length; i++) {
    const partLower = parts[i].toLowerCase();
    const isPureDigits = /^\d+$/.test(partLower);
    const isNumberKeyword = partLower === 's/n' || 
                            partLower === 'sn' || 
                            partLower.includes('nº') || 
                            partLower.includes('no.') || 
                            partLower.includes('num.') || 
                            partLower.includes('numero') || 
                            partLower.includes('número') ||
                            partLower.startsWith('n ') ||
                            partLower.startsWith('q.') ||
                            partLower.startsWith('qd') ||
                            partLower.startsWith('lt') ||
                            partLower.startsWith('lote');

    const isShortAndHasDigits = partLower.length <= 6 && /\d/.test(partLower);

    if (isPureDigits || isNumberKeyword || isShortAndHasDigits) {
      numberIndex = i;
      break;
    }
  }

  if (numberIndex !== -1) {
    const fallbackParts = parts.filter((_, idx) => idx !== numberIndex);
    return fallbackParts.join(', ');
  }

  return address;
}
