import { Receipt, BudgetItem, TimelineEvent, TechnicalMeasurement, TechnicalPhoto, PartialPayment, PaymentMethod, ReceiptStatus } from '../types';

export const CURRENT_SERVICE_ORDER_SCHEMA_VERSION = 131; // Build 1.3.1

export interface NormalizationLog {
  receiptId: string;
  receiptNumber: string;
  originalVersion: number | string;
  targetVersion: number;
  fieldsAdded: string[];
  fieldsCorrected: string[];
  fieldsConverted: string[];
  durationMs: number;
  isValid: boolean;
  timestamp: string;
  summary: string;
}

export interface NormalizedServiceOrderResult {
  data: Receipt;
  log: NormalizationLog;
  wasMigrated: boolean;
}

// --- Safe Primitive Converters ---

export function safeString(val: any, defaultVal: string = ''): string {
  if (val === null || val === undefined) return defaultVal;
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    if (val.name) return String(val.name);
    if (val.title) return String(val.title);
    if (val.value) return String(val.value);
    try {
      return JSON.stringify(val);
    } catch {
      return defaultVal;
    }
  }
  return defaultVal;
}

export function safeNumber(val: any, defaultVal: number = 0): number {
  if (val === null || val === undefined) return defaultVal;
  if (typeof val === 'number') return isNaN(val) || !isFinite(val) ? defaultVal : val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.,-]/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) || !isFinite(parsed) ? defaultVal : parsed;
  }
  if (typeof val === 'boolean') return val ? 1 : 0;
  return defaultVal;
}

export function safeBoolean(val: any, defaultVal: boolean = false): boolean {
  if (val === null || val === undefined) return defaultVal;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (['true', '1', 'sim', 'yes', 's', 'on', 'approved', 'pago', 'paid'].includes(lower)) return true;
    if (['false', '0', 'não', 'nao', 'no', 'n', 'off', 'pending', 'cancelado'].includes(lower)) return false;
  }
  return !!val;
}

export function safeArray<T = any>(val: any, defaultVal: T[] = []): T[] {
  if (Array.isArray(val)) return val;
  if (val === null || val === undefined) return defaultVal;
  if (typeof val === 'object') {
    return Object.values(val) as T[];
  }
  return [val as T];
}

export function safeObject<T = Record<string, any>>(val: any, defaultVal: T = {} as T): T {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val as T;
  return defaultVal;
}

// --- Defensive String & Array Methods ---

export function safeUpper(val: any): string {
  return safeString(val).toUpperCase();
}

export function safeLower(val: any): string {
  return safeString(val).toLowerCase();
}

export function safeTrim(val: any): string {
  return safeString(val).trim();
}

export function safeSplit(val: any, separator: string | RegExp = ','): string[] {
  const str = safeString(val);
  if (!str) return [];
  return str.split(separator).map(s => s.trim()).filter(Boolean);
}

export function safeIncludes(val: any, needle: any): boolean {
  const haystack = safeString(val).toLowerCase();
  const target = safeString(needle).toLowerCase();
  if (!target) return false;
  return haystack.includes(target);
}

export function safeStartsWith(val: any, prefix: any): boolean {
  return safeString(val).startsWith(safeString(prefix));
}

export function safeEndsWith(val: any, suffix: any): boolean {
  return safeString(val).endsWith(safeString(suffix));
}

export function safeSubstring(val: any, start: number, end?: number): string {
  return safeString(val).substring(start, end);
}

export function safeReplace(val: any, pattern: string | RegExp, replacement: string): string {
  return safeString(val).replace(pattern, replacement);
}

export function safeCharAt(val: any, index: number = 0): string {
  return safeString(val).charAt(index);
}

export function safeMap<T, R>(arr: any, fn: (item: T, index: number) => R): R[] {
  return safeArray<T>(arr).map(fn);
}

export function safeFilter<T>(arr: any, fn: (item: T, index: number) => boolean): T[] {
  return safeArray<T>(arr).filter(fn);
}

// --- Version Detection Helper ---

function detectSchemaVersion(doc: any): number {
  if (!doc || typeof doc !== 'object') return 1;
  if (typeof doc.schemaVersion === 'number') return doc.schemaVersion;
  if (typeof doc.version === 'number') return doc.version;
  if (typeof doc.osVersion === 'number') return doc.osVersion;

  if (doc.rootCauseSymptom || doc.diagnosticSession || (Array.isArray(doc.timeline) && doc.timeline.length > 0)) {
    return 130;
  }
  if (doc.type || doc.budgetStatus || Array.isArray(doc.budgetItems)) {
    return 2;
  }
  return 1;
}

// --- Main Normalization Engine ---

export function normalizeServiceOrder(raw: any, activeCompanyId?: string): NormalizedServiceOrderResult {
  const startTime = performance.now();
  const fieldsAdded: string[] = [];
  const fieldsCorrected: string[] = [];
  const fieldsConverted: string[] = [];

  const doc: Record<string, any> = safeObject<Record<string, any>>(raw, {});
  const originalVersion = detectSchemaVersion(doc);

  // 1. Identify primary fields and legacy aliases
  const rawId = doc.id || doc._id || doc.codigo || doc.osId || doc.receiptId;
  const id = safeString(rawId, 'os-' + Math.random().toString(36).substring(2, 9));
  if (!doc.id) {
    if (rawId) fieldsConverted.push('id (mapped from alias)');
    else fieldsAdded.push('id');
  }

  const rawNum = doc.receiptNumber || doc.numero || doc.numeroRecibo || doc.num_recibo || doc.os || doc.numero_os || doc.codigoOS || doc.numeroOS;
  let receiptNumber = safeString(rawNum, '');
  if (!receiptNumber) {
    receiptNumber = '#0001';
    fieldsAdded.push('receiptNumber');
  } else if (doc.numero || doc.numero_os || doc.os) {
    fieldsConverted.push('receiptNumber (mapped from legacy alias)');
  }

  const companyId = safeString(doc.companyId || doc.tenantId || doc.empresa_id || doc.idEmpresa, activeCompanyId || 'comp-1');
  if (!doc.companyId) {
    fieldsAdded.push('companyId');
  }

  const tenantId = safeString(doc.tenantId || companyId, companyId);
  if (!doc.tenantId) {
    fieldsAdded.push('tenantId');
  }

  const clientId = safeString(doc.clientId || doc.cliente_id || doc.idCliente || doc.client?.id, '');
  if (!doc.clientId && (doc.cliente_id || doc.idCliente || doc.client?.id)) {
    fieldsConverted.push('clientId');
  }

  const clientName = safeString(doc.clientName || doc.cliente || doc.nomeCliente || doc.client?.name, 'Cliente Não Informado');
  const clientPhone = safeString(doc.clientPhone || doc.telefone || doc.celular || doc.client?.phone, '');
  const clientAddress = safeString(doc.clientAddress || doc.endereco || doc.client?.address, '');

  // 2. Type & Statuses
  let type: 'receipt' | 'budget' | 'used_sale' = 'budget';
  const rawType = safeLower(doc.type || doc.tipo || (doc.isBudget || doc.orcamento ? 'budget' : ''));
  if (['budget', 'orcamento', 'os', 'ordem_servico', 'service_order'].includes(rawType)) {
    type = 'budget';
  } else if (['receipt', 'recibo', 'venda', 'sale'].includes(rawType)) {
    type = 'receipt';
  } else if (['used_sale', 'venda_usado', 'usado'].includes(rawType)) {
    type = 'used_sale';
  } else if (doc.equipment || doc.defect || doc.diagnosis || (Array.isArray(doc.budgetItems) && doc.budgetItems.length > 0)) {
    type = 'budget';
  } else {
    type = 'receipt';
  }
  if (!doc.type) fieldsAdded.push('type');

  let status: ReceiptStatus = 'pending';
  const rawStatus = safeLower(doc.status || (doc.pago ? 'paid' : (doc.pendente ? 'pending' : '')));
  if (['paid', 'pago', 'faturado', 'concluido', 'concluded'].includes(rawStatus)) {
    status = 'paid';
  } else {
    status = 'pending';
  }
  if (!doc.status) fieldsAdded.push('status');

  let budgetStatus: 'approved' | 'rejected' | 'pending_approval' | 'concluded' = 'pending_approval';
  const rawBudgetStatus = safeLower(doc.budgetStatus || doc.status_orcamento || doc.statusOrcamento || (status === 'paid' ? 'concluded' : ''));
  if (['approved', 'aprovado'].includes(rawBudgetStatus)) {
    budgetStatus = 'approved';
  } else if (['rejected', 'recusado', 'rejeitado'].includes(rawBudgetStatus)) {
    budgetStatus = 'rejected';
  } else if (['concluded', 'concluido', 'finalizado', 'entregue'].includes(rawBudgetStatus)) {
    budgetStatus = 'concluded';
  } else {
    budgetStatus = 'pending_approval';
  }
  if (!doc.budgetStatus && type === 'budget') fieldsAdded.push('budgetStatus');

  let paymentMethod: PaymentMethod = 'pix';
  const rawPayment = safeLower(doc.paymentMethod || doc.formaPagamento || doc.forma_pagamento);
  if (['dinheiro', 'cash', 'money'].includes(rawPayment)) {
    paymentMethod = 'money';
  } else if (['cartao', 'card', 'credito', 'credit'].includes(rawPayment)) {
    paymentMethod = 'credit';
  } else if (['debito', 'debit'].includes(rawPayment)) {
    paymentMethod = 'debit';
  } else if (['transferencia', 'transfer'].includes(rawPayment)) {
    paymentMethod = 'transfer';
  } else if (['fiado', 'installment', 'parcelado'].includes(rawPayment)) {
    paymentMethod = 'fiado';
  } else {
    paymentMethod = 'pix';
  }
  if (!doc.paymentMethod) fieldsAdded.push('paymentMethod');

  // 3. Financial values
  const amount = safeNumber(doc.amount ?? doc.valor ?? doc.valorTotal ?? doc.total ?? doc.preco, 0);
  const originalAmount = safeNumber(doc.originalAmount ?? doc.valorOriginal ?? amount, amount);
  const discount = safeNumber(doc.discount ?? doc.desconto, 0);

  // 4. Dates
  const nowIso = new Date().toISOString();
  const date = safeString(doc.date || doc.data || doc.dataEmissao || doc.created_at || nowIso.substring(0, 10));
  const createdAt = safeString(doc.createdAt || doc.created_at || doc.dataCadastro || nowIso);
  const updatedAt = safeString(doc.updatedAt || doc.updated_at || createdAt);

  // 5. Technical Details & Equipment
  const equipment = safeString(doc.equipment || doc.equipamento || doc.aparelho || doc.modelo, '');
  const defect = safeString(doc.defect || doc.defeito || doc.problema || doc.sintoma, '');
  const diagnosis = safeString(doc.diagnosis || doc.diagnostico || doc.solucao || doc.laudo, '');
  const warranty = safeString(doc.warranty || doc.garantia, '90 dias');
  const warrantyEndDate = safeString(doc.warrantyEndDate || doc.dataFimGarantia, '');
  const serialNumber = safeString(doc.serialNumber || doc.numeroSérie || doc.numero_serie || doc.numSerie, '');
  const equipmentCondition = safeString(doc.equipmentCondition || doc.estadoEquipamento || doc.condicao, '');
  const observations = safeString(doc.observations || doc.observacoes || doc.observacao || doc.obs, '');
  const description = safeString(doc.description || doc.descricao || doc.servico || observations, '');

  // 6. Technician Details
  const employeeId = safeString(doc.employeeId || doc.tecnicoId || doc.idTecnico, '');
  const employeeName = safeString(doc.employeeName || doc.tecnico || doc.nomeTecnico, 'Não Atribuído');
  const employeeRole = safeString(doc.employeeRole || doc.cargoTecnico, 'Técnico');
  const employeeSignatureUrl = safeString(doc.employeeSignatureUrl || doc.assinaturaTecnico, '');

  // 7. Budget Items (Peças e Serviços)
  const rawItems = safeArray(doc.budgetItems || doc.items || doc.pecas || doc.spareParts);
  const budgetItems: BudgetItem[] = rawItems.map((item: any, idx: number) => {
    const itemObj = safeObject(item);
    const itemQty = safeNumber(itemObj.quantity ?? itemObj.qtd ?? itemObj.quantidade, 1);
    const itemPrice = safeNumber(itemObj.unitPrice ?? itemObj.preco ?? itemObj.valorUnitario ?? itemObj.marketPrice, 0);
    const itemTotal = safeNumber(itemObj.total ?? itemObj.totalPrice ?? (itemQty * itemPrice), itemQty * itemPrice);

    return {
      id: safeString(itemObj.id || `bi-${idx + 1}`),
      description: safeString(itemObj.description || itemObj.descricao || itemObj.nome || itemObj.name || 'Item sem descrição'),
      quantity: itemQty > 0 ? itemQty : 1,
      unitPrice: itemPrice >= 0 ? itemPrice : 0,
      total: itemTotal >= 0 ? itemTotal : 0,
      sparePartId: itemObj.sparePartId ? safeString(itemObj.sparePartId) : undefined
    };
  });

  if (!doc.budgetItems && rawItems.length > 0) {
    fieldsConverted.push('budgetItems (mapped from pecas/items)');
  }

  // 8. Technical Timeline
  const rawTimeline = safeArray(doc.timeline);
  const timeline: TimelineEvent[] = rawTimeline.map((ev: any, idx: number) => {
    const evObj = safeObject(ev);
    return {
      id: safeString(evObj.id || `tl-${idx + 1}`),
      date: safeString(evObj.date || nowIso.substring(0, 10)),
      time: safeString(evObj.time || nowIso.substring(11, 16)),
      employeeName: safeString(evObj.employeeName || employeeName),
      eventType: (evObj.eventType || 'other') as TimelineEvent['eventType'],
      description: safeString(evObj.description || evObj.detalhes || '')
    };
  });

  // 9. Measurements & Photos
  const rawMeasurements = safeArray(doc.measurements);
  const measurements: TechnicalMeasurement[] = rawMeasurements.map((m: any, idx: number) => {
    const mObj = safeObject(m);
    return {
      id: safeString(mObj.id || `tm-${idx + 1}`),
      parameter: safeString(mObj.parameter || mObj.parametro || 'Parâmetro'),
      value: safeString(mObj.value || mObj.valor || '0'),
      unit: safeString(mObj.unit || mObj.unidade || ''),
      ok: safeBoolean(mObj.ok, true),
      timestamp: safeString(mObj.timestamp || nowIso)
    };
  });

  const rawPhotos = safeArray(doc.photos);
  const photos: TechnicalPhoto[] = rawPhotos.map((p: any, idx: number) => {
    if (typeof p === 'string') {
      return {
        id: `photo-${idx + 1}`,
        url: p,
        description: 'Foto do Equipamento',
        date: nowIso.substring(0, 10)
      };
    }
    const pObj = safeObject(p);
    return {
      id: safeString(pObj.id || `photo-${idx + 1}`),
      url: safeString(pObj.url || pObj.src || ''),
      description: safeString(pObj.description || 'Foto do Equipamento'),
      date: safeString(pObj.date || nowIso.substring(0, 10))
    };
  });

  // 10. Root Cause Engine fields
  const rootCauseSymptom = safeString(doc.rootCauseSymptom || defect || '');
  const rootCauseDefect = safeString(doc.rootCauseDefect || diagnosis || '');
  const rootCauseReason = safeString(doc.rootCauseReason || doc.causaRaiz || '');
  const rootCauseDefectiveComp = safeString(doc.rootCauseDefectiveComp || doc.componenteDefeituoso || '');
  const rootCauseReplacedComp = safeString(doc.rootCauseReplacedComp || doc.componenteSubstituido || '');
  const rootCauseProcedure = safeString(doc.rootCauseProcedure || doc.procedimento || '');
  const rootCauseRepairTime = safeString(doc.rootCauseRepairTime || doc.tempoReparo || '');
  const rootCauseResult = safeString(doc.rootCauseResult || doc.resultadoReparo || '');

  // 11. Delivery & Queue Tracker
  const deliveryDate = safeString(doc.deliveryDate || doc.dataEntrega || '');
  const deliveryTime = safeString(doc.deliveryTime || doc.horaEntrega || '');
  const deliveryNotificationEnabled = safeBoolean(doc.deliveryNotificationEnabled, false);
  const deliveryNotified = safeBoolean(doc.deliveryNotified, false);

  const installments = safeNumber(doc.installments, 1);
  const installmentAmount = safeNumber(doc.installmentAmount, amount);
  const rawPartials = safeArray(doc.partialPayments);
  const partialPayments: PartialPayment[] = rawPartials.map((pp: any, idx: number) => {
    const ppObj = safeObject(pp);
    return {
      id: safeString(ppObj.id || `pp-${idx + 1}`),
      amount: safeNumber(ppObj.amount ?? ppObj.valor, 0),
      date: safeString(ppObj.date || ppObj.data || nowIso.substring(0, 10)),
      paymentMethod: (ppObj.paymentMethod || 'pix') as PartialPayment['paymentMethod'],
      notes: ppObj.notes ? safeString(ppObj.notes) : undefined,
      employeeName: ppObj.employeeName ? safeString(ppObj.employeeName) : undefined,
      employeeId: ppObj.employeeId ? safeString(ppObj.employeeId) : undefined,
      closed: safeBoolean(ppObj.closed, false),
      closureId: ppObj.closureId ? safeString(ppObj.closureId) : undefined
    };
  });

  // Soft delete & Cash closures
  const deleted = safeBoolean(doc.deleted || doc.deletado, false);
  const deletedAt = doc.deletedAt ? safeString(doc.deletedAt) : undefined;
  const cascadeDeletedByClientId = doc.cascadeDeletedByClientId ? safeString(doc.cascadeDeletedByClientId) : undefined;
  const closed = safeBoolean(doc.closed, false);
  const closureId = doc.closureId ? safeString(doc.closureId) : undefined;

  // Final Normalized Receipt Structure
  const normalizedData: Receipt = {
    id,
    receiptNumber,
    companyId,
    tenantId,
    clientId,
    clientName,
    clientPhone,
    clientAddress,
    amount,
    originalAmount,
    discount,
    date,
    description,
    paymentMethod,
    status,
    budgetStatus,
    type,
    createdAt,
    updatedAt,
    equipment,
    defect,
    diagnosis,
    warranty,
    warrantyEndDate,
    serialNumber,
    equipmentCondition,
    observations,
    employeeId,
    employeeName,
    employeeRole,
    employeeSignatureUrl,
    fromBudgetNumber: safeString(doc.fromBudgetNumber, ''),
    budgetItems,
    timeline,
    measurements,
    photos,
    rootCauseSymptom,
    rootCauseDefect,
    rootCauseReason,
    rootCauseDefectiveComp,
    rootCauseReplacedComp,
    rootCauseProcedure,
    rootCauseRepairTime,
    rootCauseResult,
    deliveryDate,
    deliveryTime,
    deliveryNotificationEnabled,
    deliveryNotified,
    installments,
    installmentAmount,
    partialPayments,
    deleted,
    deletedAt,
    cascadeDeletedByClientId,
    closed,
    closureId,
    schemaVersion: CURRENT_SERVICE_ORDER_SCHEMA_VERSION
  };

  const durationMs = performance.now() - startTime;
  const wasMigrated = originalVersion < CURRENT_SERVICE_ORDER_SCHEMA_VERSION || fieldsAdded.length > 0 || fieldsConverted.length > 0;

  const log: NormalizationLog = {
    receiptId: id,
    receiptNumber,
    originalVersion,
    targetVersion: CURRENT_SERVICE_ORDER_SCHEMA_VERSION,
    fieldsAdded,
    fieldsCorrected,
    fieldsConverted,
    durationMs: Math.round(durationMs * 100) / 100,
    isValid: true,
    timestamp: new Date().toISOString(),
    summary: wasMigrated 
      ? `OS ${receiptNumber} (v${originalVersion}) normalizada com sucesso para v${CURRENT_SERVICE_ORDER_SCHEMA_VERSION} em ${durationMs.toFixed(2)}ms.`
      : `OS ${receiptNumber} já está no formato atual v${CURRENT_SERVICE_ORDER_SCHEMA_VERSION}.`
  };

  return {
    data: normalizedData,
    log,
    wasMigrated
  };
}

// --- Helper Functions ---

export function normalizeReceipt(doc: any, activeCompanyId?: string): Receipt {
  return normalizeServiceOrder(doc, activeCompanyId).data;
}

export function normalizeReceipts(docs: any[], activeCompanyId?: string): Receipt[] {
  if (!Array.isArray(docs)) return [];
  return docs.map(doc => normalizeReceipt(doc, activeCompanyId));
}
