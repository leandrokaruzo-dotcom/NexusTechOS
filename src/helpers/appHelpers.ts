import { Company, Client, Receipt, Employee, SendingLog, SparePart, Transaction, TechnicalVisit, PaymentMethod, ReceiptStatus } from '../types';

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
  return raw.map((r: any) => {
    const receiptNumber = r.receiptNumber || r.numero || r.numeroRecibo || r.num_recibo || r.os || r.numero_os || r.codigo || String(Math.floor(1000 + Math.random() * 9000));
    const amountVal = r.amount ?? r.valor ?? r.valorTotal ?? r.total ?? r.preco ?? 0;
    const amount = typeof amountVal === 'number' ? amountVal : Number(String(amountVal).replace(/[^0-9.,]/g, '').replace(',', '.')) || 0;
    const statusVal = String(r.status || (r.pago ? 'paid' : (r.pendente ? 'pending' : 'pending'))).toLowerCase();
    const status: ReceiptStatus = (['pending', 'paid', 'cancelled', 'budget'].includes(statusVal) ? statusVal : (statusVal === 'pago' ? 'paid' : 'pending')) as ReceiptStatus;

    return {
      id: String(r.id || r._id || r.codigo || 'rec-' + Math.random().toString(36).substring(2, 9)),
      receiptNumber: String(receiptNumber),
      companyId: String(r.companyId || r.empresa_id || r.idEmpresa || ''),
      clientId: String(r.clientId || r.cliente_id || r.idCliente || ''),
      amount,
      date: String(r.date || r.data || r.dataEmissao || r.created_at || new Date().toISOString().substring(0, 10)),
      description: String(r.description || r.descricao || r.servico || r.observacao || r.obs || ''),
      paymentMethod: (r.paymentMethod || r.formaPagamento || r.forma_pagamento || 'pix') as PaymentMethod,
      status,
      createdAt: String(r.createdAt || r.created_at || new Date().toISOString()),
      deleted: !!(r.deleted || r.deletado || r.excluido),
      deletedAt: r.deletedAt ? String(r.deletedAt) : null,
      cascadeDeletedByClientId: r.cascadeDeletedByClientId ? String(r.cascadeDeletedByClientId) : null,
      equipment: String(r.equipment || r.equipamento || r.aparelho || r.modelo || ''),
      defect: String(r.defect || r.defeito || r.problema || r.sintoma || ''),
      spareParts: Array.isArray(r.spareParts || r.pecas) ? (r.spareParts || r.pecas) : [],
      isBudget: !!(r.isBudget || r.orcamento || r.tipo === 'orcamento' || r.is_budget),
      discount: Number(r.discount || r.desconto || 0),
      subtotal: Number(r.subtotal || r.sub_total || (amount + Number(r.discount || r.desconto || 0)))
    };
  });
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
