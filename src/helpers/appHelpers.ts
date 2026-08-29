import { Company, Client, Receipt, Employee, SendingLog, SparePart, Transaction, TechnicalVisit, PaymentMethod, ReceiptStatus } from '../types';
import { DEFAULT_LOGO_BASE64 } from '../utils/constants';
import { normalizeReceipts } from '../utils/serviceOrderNormalizer';

export function generateCompanyInitialsLogoSvg(name: string): string {
  const cleanName = (name || 'Empresa').trim();
  const words = cleanName.split(/\s+/).filter(w => w.length > 0 && !['de', 'da', 'do', 'e', 'ltda', 'me', 'epp', 'sa', 's/a'].includes(w.toLowerCase()));
  let initials = words[0] ? words[0][0].toUpperCase() : 'E';
  if (words.length > 1 && words[1]) {
    initials += words[1][0].toUpperCase();
  } else if (words[0] && words[0].length > 1) {
    initials += words[0][1].toUpperCase();
  }
  initials = initials.substring(0, 2);

  let hash = 0;
  for (let i = 0; i < cleanName.length; i++) {
    hash = cleanName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const uHash = Math.abs(hash);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="bg_${uHash}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#3b4858" />
        <stop offset="50%" stop-color="#2a3442" />
        <stop offset="100%" stop-color="#1b222c" />
      </linearGradient>
      <linearGradient id="accent_${uHash}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#38bdf8" />
        <stop offset="50%" stop-color="#22d3ee" />
        <stop offset="100%" stop-color="#34d399" />
      </linearGradient>
      <radialGradient id="glow_${uHash}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.3" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0" />
      </radialGradient>
      <filter id="shadow_${uHash}" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="2" flood-color="#000000" flood-opacity="0.4" />
      </filter>
    </defs>
    <rect x="3" y="3" width="114" height="114" rx="30" fill="url(#bg_${uHash})" stroke="#4c5d73" stroke-width="1.8"/>
    <circle cx="60" cy="60" r="48" fill="url(#glow_${uHash})"/>
    <rect x="5" y="5" width="110" height="110" rx="28" fill="none" stroke="white" stroke-opacity="0.18" stroke-width="1.2"/>
    <path d="M60 22 L94 38 V66 C94 84 60 98 60 98 C60 98 26 84 26 66 V38 Z" fill="none" stroke="url(#accent_${uHash})" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.8" filter="url(#shadow_${uHash})"/>
    <circle cx="60" cy="22" r="3" fill="#38bdf8"/>
    <circle cx="26" cy="38" r="2.5" fill="#22d3ee"/>
    <circle cx="94" cy="38" r="2.5" fill="#34d399"/>
    <text x="60" y="62" font-family="'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" font-size="38" font-weight="900" fill="#ffffff" text-anchor="middle" dominant-baseline="central" letter-spacing="-1" filter="url(#shadow_${uHash})">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

export function getCompanyLogoUrl(company?: { id?: string; name?: string; tradeName?: string; logoUrl?: string } | null): string {
  if (!company) return DEFAULT_LOGO_BASE64;

  const isMM = company.id === 'comp-1' || (company.name && company.name.toLowerCase().includes('m&m'));

  if (company.logoUrl && company.logoUrl.trim() !== '') {
    if (company.logoUrl === '/logo.jpg' && !isMM) {
      return generateCompanyInitialsLogoSvg(company.tradeName || company.name || 'Empresa');
    }
    return company.logoUrl;
  }

  if (isMM) {
    return '/logo.jpg';
  }

  return generateCompanyInitialsLogoSvg(company.tradeName || company.name || 'Empresa');
}

export function detectDeviceInfo(): string {
  const ua = window.navigator.userAgent;
  let os = "Sistema desconhecido";
  let browser = "Navegador desconhecido";

  // Simple OS detection
  if (/android/i.test(ua)) os = "Android";
  else if (/iPad|iPhone|iPod/.test(ua)) os = "iOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/macintosh|mac os x/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  // Simple Browser detection
  if (/chrome|crios/i.test(ua) && !/edge|opr|brave/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua) && !/chrome|crios|android/i.test(ua)) browser = "Safari";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/edge|edg/i.test(ua)) browser = "Edge";
  else if (/opr|opera/i.test(ua)) browser = "Opera";
  else if (/brave/i.test(ua)) browser = "Brave";

  const width = window.screen.width;
  const height = window.screen.height;
  const pixelRatio = window.devicePixelRatio;

  let conn = "";
  if ('connection' in window.navigator) {
    const connection = (window.navigator as any).connection;
    if (connection) {
      conn = ` (${connection.effectiveType || ''} ${connection.type || ''})`.trim();
      if (conn === "()") conn = "";
    }
  }

  return `${os} / ${browser} (${width}x${height} px, DPR ${pixelRatio})${conn}`;
}

export function normalizeImportedCompanies(raw: any[]): Company[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c: any) => {
    const name = c.name || c.nome || c.razaoSocial || c.razao_social || c.empresa || c.nomeFantasia || c.tradeName || 'Empresa';
    const document = c.document || c.cnpj || c.cpf || c.cpf_cnpj || c.cpfCnpj || c.doc || '';
    const phone = c.phone || c.telefone || c.celular || c.fone || c.contato || '';
    const email = c.email || c.e_mail || c.correio || '';
    const address = c.address || c.endereco || c.rua || [c.logradouro, c.numero, c.bairro, c.cidade, c.estado].filter(Boolean).join(', ') || '';
    return {
      id: String(c.id || c._id || c.codigo || 'comp-' + Math.random().toString(36).substring(2, 9)),
      name: String(name),
      tradeName: String(c.tradeName || c.nomeFantasia || c.fantasia || name),
      document: String(document),
      phone: String(phone),
      email: String(email),
      address: String(address),
      createdAt: String(c.createdAt || c.data_cadastro || new Date().toISOString()),
      logoUrl: String(c.logoUrl || c.logo || '')
    };
  });
}

export function normalizeImportedClients(raw: any[]): Client[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c: any) => {
    const name = c.name || c.nome || c.cliente || c.nomeCliente || c.razaoSocial || 'Cliente';
    const document = c.document || c.cnpj || c.cpf || c.cpf_cnpj || c.cpfCnpj || c.doc || '';
    const phone = c.phone || c.telefone || c.celular || c.fone || c.contato || '';
    const email = c.email || c.e_mail || '';
    const address = c.address || c.endereco || c.rua || [c.logradouro, c.numero, c.bairro, c.cidade].filter(Boolean).join(', ') || '';
    return {
      id: String(c.id || c._id || c.codigo || 'cli-' + Math.random().toString(36).substring(2, 9)),
      name: String(name),
      document: String(document),
      phone: String(phone),
      email: String(email),
      address: String(address),
      createdAt: String(c.createdAt || c.data_cadastro || c.created_at || new Date().toISOString()),
      deleted: !!(c.deleted || c.deletado || c.excluido),
      deletedAt: c.deletedAt ? String(c.deletedAt) : null
    };
  });
}

export function normalizeImportedReceipts(raw: any[]): Receipt[] {
  if (!Array.isArray(raw)) return [];
  return normalizeReceipts(raw);
}

export function normalizeImportedEmployees(raw: any[]): Employee[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((e: any) => ({
    id: String(e.id || e._id || 'emp-' + Math.random().toString(36).substring(2, 9)),
    name: String(e.name || e.nome || e.funcionario || 'Funcionário'),
    document: String(e.document || e.cpf || ''),
    phone: String(e.phone || e.telefone || e.celular || ''),
    email: String(e.email || ''),
    role: String(e.role || e.cargo || 'Técnico'),
    companyId: String(e.companyId || e.empresa_id || ''),
    accessRole: (e.accessRole || e.funcao || 'employee') as 'admin' | 'employee',
    createdAt: String(e.createdAt || e.data_cadastro || new Date().toISOString()),
    deviceIdToken: e.deviceIdToken ? String(e.deviceIdToken) : null,
    signatureUrl: e.signatureUrl ? String(e.signatureUrl) : null,
    updatedAt: e.updatedAt ? String(e.updatedAt) : null
  }));
}

export function normalizeImportedLogs(raw: any[]): SendingLog[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((l: any) => ({
    id: String(l.id || l._id || 'log-' + Math.random().toString(36).substring(2, 9)),
    receiptId: String(l.receiptId || l.reciboId || ''),
    receiptNumber: String(l.receiptNumber || l.numeroRecibo || ''),
    clientName: String(l.clientName || l.cliente || ''),
    recipientPhone: String(l.recipientPhone || l.telefone || ''),
    status: (l.status || 'success') as 'simulated' | 'success' | 'failed',
    message: String(l.message || l.mensagem || ''),
    sentAt: String(l.sentAt || l.data || new Date().toISOString())
  }));
}

export function normalizeImportedSpareParts(raw: any[]): SparePart[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s: any) => ({
    id: String(s.id || s._id || 'sp-' + Math.random().toString(36).substring(2, 9)),
    name: String(s.name || s.nome || s.peca || s.produto || s.descricao || 'Peça'),
    category: String(s.category || s.categoria || 'Peças'),
    marketPrice: Number(s.marketPrice ?? s.preco ?? s.valor ?? s.precoVenda ?? 0),
    createdAt: String(s.createdAt || new Date().toISOString()),
    stock: s.stock !== undefined ? Number(s.stock) : (s.estoque !== undefined ? Number(s.estoque) : 0)
  }));
}

export function normalizeImportedTransactions(raw: any[]): Transaction[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((t: any) => ({
    id: String(t.id || t._id || 'tx-' + Math.random().toString(36).substring(2, 9)),
    companyId: String(t.companyId || t.empresa_id || ''),
    type: (t.type || t.tipo === 'receita' ? 'income' : 'expense') as 'income' | 'expense',
    amount: Number(t.amount ?? t.valor ?? 0),
    date: String(t.date || t.data || new Date().toISOString().substring(0, 10)),
    category: String(t.category || t.categoria || ''),
    description: String(t.description || t.descricao || ''),
    paymentMethod: (t.paymentMethod || t.formaPagamento || 'pix') as PaymentMethod,
    status: (t.status || 'paid') as 'paid' | 'pending',
    createdAt: String(t.createdAt || new Date().toISOString())
  }));
}

export function normalizeImportedTechnicalVisits(raw: any[]): TechnicalVisit[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((v: any) => ({
    id: String(v.id || v._id || 'tv-' + Math.random().toString(36).substring(2, 9)),
    companyId: String(v.companyId || v.empresa_id || ''),
    clientId: String(v.clientId || v.cliente_id || ''),
    clientName: String(v.clientName || v.cliente || ''),
    clientPhone: String(v.clientPhone || v.telefone || ''),
    clientAddress: String(v.clientAddress || v.endereco || ''),
    date: String(v.date || v.data || new Date().toISOString().substring(0, 10)),
    timePeriod: String(v.timePeriod || v.periodo || 'afternoon'),
    status: String(v.status || 'pending'),
    createdAt: String(v.createdAt || new Date().toISOString()),
    equipment: String(v.equipment || v.equipamento || ''),
    defect: String(v.defect || v.defeito || ''),
    employeeId: String(v.employeeId || v.tecnico_id || ''),
    employeeName: String(v.employeeName || v.tecnico || ''),
    fee: Number(v.fee ?? v.taxa ?? 0),
    observations: String(v.observations || v.observacao || ''),
    deleted: !!(v.deleted || v.deletado),
    deletedAt: v.deletedAt ? String(v.deletedAt) : null
  }));
}

export function parseCSVText(csvText: string): any[] {
  const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(';') ? ';' : (lines[0].includes('\t') ? '\t' : ',');
  const headers = lines[0].split(delimiter).map(h => h.replace(/^["']|["']$/g, '').trim().toLowerCase());

  const rows: any[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(delimiter).map(v => v.replace(/^["']|["']$/g, '').trim());
    if (values.length === 0 || (values.length === 1 && !values[0])) continue;
    
    const rowObj: any = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] || '';
    });
    rows.push(rowObj);
  }
  return rows;
}

export function parseRawImportData(input: any) {
  let parsedObj = input;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        parsedObj = JSON.parse(trimmed);
      } catch (err) {
        parsedObj = parseCSVText(trimmed);
      }
    } else {
      parsedObj = parseCSVText(trimmed);
    }
  }

  let rawComps: any[] = [];
  let rawClients: any[] = [];
  let rawReceipts: any[] = [];
  let rawEmployees: any[] = [];
  let rawLogs: any[] = [];
  let rawSpareParts: any[] = [];
  let rawTransactions: any[] = [];
  let rawVisits: any[] = [];

  if (Array.isArray(parsedObj)) {
    // Array of elements - auto-categorize each element
    parsedObj.forEach((item: any) => {
      if (!item || typeof item !== 'object') return;
      if (item.receiptNumber || item.numeroRecibo || item.os || item.valor || item.amount || item.servico) {
        rawReceipts.push(item);
      } else if (item.stock !== undefined || item.estoque !== undefined || item.peca || item.marketPrice) {
        rawSpareParts.push(item);
      } else if (item.cnpj || item.razao_social || item.razaoSocial || item.docStartNumber) {
        rawComps.push(item);
      } else if (item.role || item.cargo || item.accessRole) {
        rawEmployees.push(item);
      } else {
        rawClients.push(item);
      }
    });
  } else if (parsedObj && typeof parsedObj === 'object') {
    rawComps = Array.isArray(parsedObj.companies || parsedObj.empresas) ? (parsedObj.companies || parsedObj.empresas) : [];
    rawClients = Array.isArray(parsedObj.clients || parsedObj.clientes) ? (parsedObj.clients || parsedObj.clientes) : [];
    rawReceipts = Array.isArray(parsedObj.receipts || parsedObj.recibos || parsedObj.ordens_servico || parsedObj.os) ? (parsedObj.receipts || parsedObj.recibos || parsedObj.ordens_servico || parsedObj.os) : [];
    rawEmployees = Array.isArray(parsedObj.employees || parsedObj.funcionarios) ? (parsedObj.employees || parsedObj.funcionarios) : [];
    rawLogs = Array.isArray(parsedObj.logs) ? parsedObj.logs : [];
    rawSpareParts = Array.isArray(parsedObj.spare_parts || parsedObj.spareParts || parsedObj.pecas) ? (parsedObj.spare_parts || parsedObj.spareParts || parsedObj.pecas) : [];
    rawTransactions = Array.isArray(parsedObj.transactions || parsedObj.transacoes || parsedObj.financeiro) ? (parsedObj.transactions || parsedObj.transacoes || parsedObj.financeiro) : [];
    rawVisits = Array.isArray(parsedObj.technical_visits || parsedObj.technicalVisits || parsedObj.visitas) ? (parsedObj.technical_visits || parsedObj.technicalVisits || parsedObj.visitas) : [];
  }

  return {
    companies: normalizeImportedCompanies(rawComps),
    clients: normalizeImportedClients(rawClients),
    receipts: normalizeImportedReceipts(rawReceipts),
    employees: normalizeImportedEmployees(rawEmployees),
    logs: normalizeImportedLogs(rawLogs),
    spare_parts: normalizeImportedSpareParts(rawSpareParts),
    transactions: normalizeImportedTransactions(rawTransactions),
    technical_visits: normalizeImportedTechnicalVisits(rawVisits),
    api_config: parsedObj?.api_config || parsedObj?.apiConfig || null
  };
}
