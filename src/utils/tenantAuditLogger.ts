import { doc, collection, setDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { getTenantKey } from './storage';
import {
  TenantSecurityConfig,
  TenantSession,
  TenantAuditLog,
  AuditActionType,
  AuditModuleType
} from '../types';
import jsPDF from 'jspdf';
import { formatDateBR } from './formatters';

export const DEFAULT_SECURITY_CONFIG: TenantSecurityConfig = {
  tenantId: 'comp-1',
  passwordPolicy: {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    expirationDays: 90,
    passwordHistoryLimit: 3
  },
  sessionPolicy: {
    maxSessionDurationMinutes: 480, // 8 Horas
    autoLockInactivityMinutes: 30,  // 30 Minutos
    enableTwoFactor: false,
    enforceTwoFactorForAdmins: true
  }
};

// ==========================================
// 1. TENANT SECURITY CONFIG
// ==========================================
export function getTenantSecurityConfig(companyId: string): TenantSecurityConfig {
  const key = getTenantKey('security_config', companyId);
  const raw = localStorage.getItem(key);
  if (!raw) {
    const initialConfig = { ...DEFAULT_SECURITY_CONFIG, tenantId: companyId };
    localStorage.setItem(key, JSON.stringify(initialConfig));
    return initialConfig;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SECURITY_CONFIG, tenantId: companyId };
  }
}

export async function saveTenantSecurityConfig(
  companyId: string,
  config: TenantSecurityConfig,
  updatedBy: string = 'Administrador'
): Promise<void> {
  const key = getTenantKey('security_config', companyId);
  const updated = {
    ...config,
    tenantId: companyId,
    updatedAt: new Date().toISOString(),
    updatedBy
  };
  localStorage.setItem(key, JSON.stringify(updated));

  try {
    if (db) {
      const docRef = doc(db, 'tenants', companyId, 'security', 'config');
      await setDoc(docRef, updated, { merge: true });
    }
  } catch (err) {
    console.warn('[TenantSecurity] Erro ao sincronizar configurações no Firestore:', err);
  }

  // Registra no Log de Auditoria
  await logTenantEvent({
    companyId,
    userName: updatedBy,
    userRole: 'Administrador',
    action: 'Configuração',
    module: 'Segurança',
    description: 'Atualizou as políticas de segurança, senhas e tempo limite de sessão do tenant.',
    affectedRecord: `Config de Segurança (${companyId})`,
    result: 'Sucesso'
  });
}

// ==========================================
// 2. TENANT SESSIONS
// ==========================================
export function getTenantActiveSessions(companyId: string): TenantSession[] {
  const key = getTenantKey('sessions', companyId);
  const raw = localStorage.getItem(key);
  if (!raw) {
    const mockSessions: TenantSession[] = [
      {
        id: `sess-${companyId}-1`,
        tenantId: companyId,
        userId: 'usr-1',
        userName: 'Magno Junio',
        userRole: 'Gerente Administrativo',
        device: 'MacBook Pro 16"',
        os: 'macOS Sonoma 14.5',
        browser: 'Chrome 126.0 (64-bit)',
        ipAddress: '187.54.120.42',
        startedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        lastActiveAt: new Date().toISOString(),
        status: 'Ativa',
        isCurrentSession: true
      },
      {
        id: `sess-${companyId}-2`,
        tenantId: companyId,
        userId: 'usr-2',
        userName: 'Carlos Silva',
        userRole: 'Técnico de Campo',
        device: 'Samsung Galaxy S24',
        os: 'Android 14',
        browser: 'Mobile Chrome 125',
        ipAddress: '177.12.89.105',
        startedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
        lastActiveAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        status: 'Ativa',
        isCurrentSession: false
      },
      {
        id: `sess-${companyId}-3`,
        tenantId: companyId,
        userId: 'usr-3',
        userName: 'Maria Fernandes',
        userRole: 'Financeiro',
        device: 'Dell Latitude 5420',
        os: 'Windows 11 Pro',
        browser: 'Microsoft Edge 125',
        ipAddress: '200.189.40.18',
        startedAt: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
        lastActiveAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
        status: 'Ativa',
        isCurrentSession: false
      }
    ];
    localStorage.setItem(key, JSON.stringify(mockSessions));
    return mockSessions;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function saveTenantActiveSessions(
  companyId: string,
  sessions: TenantSession[]
): Promise<void> {
  const key = getTenantKey('sessions', companyId);
  localStorage.setItem(key, JSON.stringify(sessions));

  try {
    if (db) {
      for (const s of sessions) {
        const docRef = doc(db, 'tenants', companyId, 'sessions', s.id);
        await setDoc(docRef, s, { merge: true });
      }
    }
  } catch (err) {
    console.warn('[TenantSessions] Erro ao sincronizar sessões no Firestore:', err);
  }
}

export async function terminateSession(
  companyId: string,
  sessionId: string,
  terminatedBy: string = 'Administrador'
): Promise<void> {
  const sessions = getTenantActiveSessions(companyId);
  let terminatedSession: TenantSession | undefined;

  const updated = sessions.map((s) => {
    if (s.id === sessionId) {
      terminatedSession = s;
      return { ...s, status: 'Encerrada' as const, lastActiveAt: new Date().toISOString() };
    }
    return s;
  });

  await saveTenantActiveSessions(companyId, updated);

  await logTenantEvent({
    companyId,
    userName: terminatedBy,
    userRole: 'Administrador',
    action: 'Bloqueio',
    module: 'Segurança',
    description: `Encerrou a sessão ativa do usuário ${terminatedSession?.userName || sessionId} (${terminatedSession?.device || 'Dispositivo'}).`,
    affectedRecord: `Sessão: ${sessionId}`,
    ipAddress: terminatedSession?.ipAddress,
    device: terminatedSession?.device,
    result: 'Sucesso'
  });
}

export async function terminateAllSessions(
  companyId: string,
  terminatedBy: string = 'Administrador'
): Promise<number> {
  const sessions = getTenantActiveSessions(companyId);
  let count = 0;

  const updated = sessions.map((s) => {
    if (!s.isCurrentSession && s.status === 'Ativa') {
      count++;
      return { ...s, status: 'Encerrada' as const, lastActiveAt: new Date().toISOString() };
    }
    return s;
  });

  await saveTenantActiveSessions(companyId, updated);

  await logTenantEvent({
    companyId,
    userName: terminatedBy,
    userRole: 'Administrador',
    action: 'Bloqueio',
    module: 'Segurança',
    description: `Executou 'Encerrar todas as sessões': ${count} sessões remotas foram encerradas com sucesso.`,
    affectedRecord: `Tenant: ${companyId}`,
    result: 'Sucesso'
  });

  return count;
}

// ==========================================
// 3. TENANT AUDIT LOGS
// ==========================================
export function getInitialMockAuditLogs(companyId: string): TenantAuditLog[] {
  const now = Date.now();
  return [
    {
      id: `log-${companyId}-1`,
      tenantId: companyId,
      timestamp: new Date(now - 10 * 60 * 1000).toISOString(),
      userName: 'Magno Junio',
      userRole: 'Gerente Administrativo',
      action: 'Login',
      module: 'Segurança',
      description: 'Login efetuado com sucesso no painel do tenant.',
      affectedRecord: 'Sessão Web',
      ipAddress: '187.54.120.42',
      device: 'MacBook Pro / Chrome',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-2`,
      tenantId: companyId,
      timestamp: new Date(now - 35 * 60 * 1000).toISOString(),
      userName: 'Carlos Silva',
      userRole: 'Técnico',
      action: 'Ordem de Serviço',
      module: 'Ordens de Serviço',
      description: 'Atualizou status da OS #1004 para "Concluído com Garantia".',
      affectedRecord: 'OS #1004',
      ipAddress: '177.12.89.105',
      device: 'Samsung Galaxy / Android',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-3`,
      tenantId: companyId,
      timestamp: new Date(now - 2 * 3600 * 1000).toISOString(),
      userName: 'Maria Fernandes',
      userRole: 'Financeiro',
      action: 'Alteração Financeira',
      module: 'Financeiro & Caixa',
      description: 'Registrou recebimento via PIX no valor de R$ 450,00 da OS #1002.',
      affectedRecord: 'Lançamento #TRX-892',
      ipAddress: '200.189.40.18',
      device: 'Windows 11 / Edge',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-4`,
      tenantId: companyId,
      timestamp: new Date(now - 4 * 3600 * 1000).toISOString(),
      userName: 'Magno Junio',
      userRole: 'Gerente Administrativo',
      action: 'Edição',
      module: 'Usuários e Cargos',
      description: 'Alterou as permissões do perfil "Técnico de Campo" ativando módulo de Biblioteca Técnica.',
      affectedRecord: 'Cargo: Técnico de Campo',
      ipAddress: '187.54.120.42',
      device: 'MacBook Pro / Chrome',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-5`,
      tenantId: companyId,
      timestamp: new Date(now - 6 * 3600 * 1000).toISOString(),
      userName: 'Desconhecido',
      userRole: 'Visitante',
      action: 'Falha de Login',
      module: 'Segurança',
      description: 'Tentativa indevida de login com e-mail inexistente.',
      affectedRecord: 'login@desconhecido.com',
      ipAddress: '189.120.33.10',
      device: 'Linux / Firefox',
      result: 'Erro',
      errorDetails: 'Credenciais inválidas'
    },
    {
      id: `log-${companyId}-6`,
      tenantId: companyId,
      timestamp: new Date(now - 24 * 3600 * 1000).toISOString(),
      userName: 'Magno Junio',
      userRole: 'Gerente Administrativo',
      action: 'Criação',
      module: 'Clientes',
      description: 'Cadastrou novo cliente "Restaurante Sabor & Arte" (CNPJ: 12.345.678/0001-90).',
      affectedRecord: 'Cliente #CLI-402',
      ipAddress: '187.54.120.42',
      device: 'MacBook Pro / Chrome',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-7`,
      tenantId: companyId,
      timestamp: new Date(now - 36 * 3600 * 1000).toISOString(),
      userName: 'Maria Fernandes',
      userRole: 'Financeiro',
      action: 'Exportação',
      module: 'Financeiro & Caixa',
      description: 'Exportou relatório mensal de Fluxo de Caixa referente a Junho/2026.',
      affectedRecord: 'Relatório Financeiro PDF',
      ipAddress: '200.189.40.18',
      device: 'Windows 11 / Edge',
      result: 'Sucesso'
    },
    {
      id: `log-${companyId}-8`,
      tenantId: companyId,
      timestamp: new Date(now - 48 * 3600 * 1000).toISOString(),
      userName: 'Magno Junio',
      userRole: 'Gerente Administrativo',
      action: 'Configuração',
      module: 'Configurações do Tenant',
      description: 'Atualizou dados do cabeçalho do recibo e chave PIX padrão da empresa.',
      affectedRecord: 'Dados da Empresa',
      ipAddress: '187.54.120.42',
      device: 'MacBook Pro / Chrome',
      result: 'Sucesso'
    }
  ];
}

export function getTenantAuditLogs(companyId: string): TenantAuditLog[] {
  const key = getTenantKey('audit_logs', companyId);
  const raw = localStorage.getItem(key);
  if (!raw) {
    const initial = getInitialMockAuditLogs(companyId);
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export interface LogTenantEventParams {
  companyId: string;
  userName: string;
  userRole: string;
  userId?: string;
  action: AuditActionType;
  module: AuditModuleType;
  description: string;
  affectedRecord?: string;
  result?: 'Sucesso' | 'Erro';
  errorDetails?: string;
  ipAddress?: string;
  device?: string;
}

export async function logTenantEvent(params: LogTenantEventParams): Promise<TenantAuditLog> {
  const {
    companyId,
    userName,
    userRole,
    userId,
    action,
    module,
    description,
    affectedRecord = '-',
    result = 'Sucesso',
    errorDetails,
    ipAddress = '187.54.120.42',
    device = 'Navegador Web'
  } = params;

  const logId = `log-${companyId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const newLog: TenantAuditLog = {
    id: logId,
    tenantId: companyId,
    timestamp: new Date().toISOString(),
    userName: userName || 'Usuário do Tenant',
    userRole: userRole || 'Colaborador',
    userId,
    action,
    module,
    description,
    affectedRecord,
    result,
    errorDetails,
    ipAddress,
    device
  };

  const key = getTenantKey('audit_logs', companyId);
  const existing = getTenantAuditLogs(companyId);
  const updatedLogs = [newLog, ...existing];
  
  // Limita o histórico local aos últimos 1000 registros para otimizar desempenho
  const trimmed = updatedLogs.slice(0, 1000);
  localStorage.setItem(key, JSON.stringify(trimmed));

  // Tenta persistir no Firestore sob o isolamento do tenant
  try {
    if (db) {
      const logDocRef = doc(db, 'tenants', companyId, 'audit_logs', logId);
      await setDoc(logDocRef, newLog);
    }
  } catch (err) {
    console.warn('[TenantAuditLogger] Erro ao gravar log de auditoria no Firestore:', err);
  }

  return newLog;
}

// ==========================================
// 4. AUDIT EXPORT HELPERS (CSV, EXCEL, PDF)
// ==========================================

export function exportAuditLogsCSV(logs: TenantAuditLog[], companyName: string) {
  const headers = ['ID', 'Data/Hora', 'Usuário', 'Cargo', 'Ação', 'Módulo', 'Descrição', 'Registro Afetado', 'IP', 'Dispositivo', 'Resultado'];
  const rows = logs.map((l) => [
    l.id,
    new Date(l.timestamp).toLocaleString('pt-BR'),
    `"${l.userName.replace(/"/g, '""')}"`,
    `"${l.userRole.replace(/"/g, '""')}"`,
    l.action,
    l.module,
    `"${l.description.replace(/"/g, '""')}"`,
    `"${(l.affectedRecord || '-').replace(/"/g, '""')}"`,
    l.ipAddress || '-',
    `"${(l.device || '-').replace(/"/g, '""')}"`,
    l.result
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `auditoria_${companyName.toLowerCase().replace(/\s+/g, '_')}_${formatDateBR(new Date().toISOString()).replace(/\//g, '-')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAuditLogsExcel(logs: TenantAuditLog[], companyName: string) {
  // Gera formato CSV delimitado por Ponto e Vírgula (;) com BOM UTF-8 para Excel
  const headers = ['ID', 'Data/Hora', 'Usuário', 'Cargo', 'Ação', 'Módulo', 'Descrição', 'Registro Afetado', 'Endereço IP', 'Dispositivo', 'Resultado'];
  const rows = logs.map((l) => [
    l.id,
    new Date(l.timestamp).toLocaleString('pt-BR'),
    l.userName,
    l.userRole,
    l.action,
    l.module,
    l.description,
    l.affectedRecord || '-',
    l.ipAddress || '-',
    l.device || '-',
    l.result
  ]);

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `auditoria_excel_${companyName.toLowerCase().replace(/\s+/g, '_')}_${formatDateBR(new Date().toISOString()).replace(/\//g, '-')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAuditLogsPDF(logs: TenantAuditLog[], companyName: string) {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.width;
  const pageHeight = pdf.internal.pageSize.height;
  const margin = 12;

  // Cabeçalho do PDF
  pdf.setFillColor(15, 23, 42); // slate-900
  pdf.rect(0, 0, pageWidth, 22, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(255, 255, 255);
  pdf.text(`RELATÓRIO DE AUDITORIA E SEGURANÇA — ${companyName.toUpperCase()}`, margin, 12);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(148, 163, 184);
  pdf.text(`Emitido em: ${new Date().toLocaleString('pt-BR')} | Total de registros: ${logs.length} | Status: Documento Oficial Imutável`, margin, 18);

  // Tabela
  let currentY = 28;
  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'bold');
  pdf.setFillColor(241, 245, 249); // slate-100
  pdf.setTextColor(30, 41, 59);
  pdf.rect(margin, currentY, pageWidth - (margin * 2), 8, 'F');

  pdf.text('Data/Hora', margin + 2, currentY + 5.5);
  pdf.text('Usuário', margin + 35, currentY + 5.5);
  pdf.text('Ação', margin + 75, currentY + 5.5);
  pdf.text('Módulo', margin + 110, currentY + 5.5);
  pdf.text('Descrição', margin + 150, currentY + 5.5);
  pdf.text('Resultado', pageWidth - margin - 22, currentY + 5.5);

  currentY += 8;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);

  logs.forEach((log, index) => {
    if (currentY > pageHeight - 15) {
      pdf.addPage();
      currentY = 15;
      
      // Re-desenha cabeçalho
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setFillColor(241, 245, 249);
      pdf.setTextColor(30, 41, 59);
      pdf.rect(margin, currentY, pageWidth - (margin * 2), 8, 'F');
      pdf.text('Data/Hora', margin + 2, currentY + 5.5);
      pdf.text('Usuário', margin + 35, currentY + 5.5);
      pdf.text('Ação', margin + 75, currentY + 5.5);
      pdf.text('Módulo', margin + 110, currentY + 5.5);
      pdf.text('Descrição', margin + 150, currentY + 5.5);
      pdf.text('Resultado', pageWidth - margin - 22, currentY + 5.5);
      currentY += 8;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
    }

    if (index % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, currentY, pageWidth - (margin * 2), 7, 'F');
    }

    pdf.setTextColor(51, 65, 85);
    pdf.text(new Date(log.timestamp).toLocaleString('pt-BR'), margin + 2, currentY + 4.8);
    pdf.text(log.userName.substring(0, 22), margin + 35, currentY + 4.8);
    pdf.text(log.action.substring(0, 18), margin + 75, currentY + 4.8);
    pdf.text(log.module.substring(0, 20), margin + 110, currentY + 4.8);
    pdf.text(log.description.substring(0, 60), margin + 150, currentY + 4.8);

    if (log.result === 'Sucesso') {
      pdf.setTextColor(16, 185, 129);
      pdf.text('Sucesso', pageWidth - margin - 22, currentY + 4.8);
    } else {
      pdf.setTextColor(239, 68, 68);
      pdf.text('Erro', pageWidth - margin - 22, currentY + 4.8);
    }

    currentY += 7;
  });

  pdf.save(`relatorio_auditoria_${companyName.toLowerCase().replace(/\s+/g, '_')}_${formatDateBR(new Date().toISOString()).replace(/\//g, '-')}.pdf`);
}
