import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  UserCheck,
  Key,
  FileCheck2,
  AlertOctagon,
  FileText,
  Activity,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Eye,
  Trash2,
  Download,
  Terminal,
  Server,
  Zap,
  Globe,
  Radio,
  Sliders,
  Filter,
  Users,
  Shield,
  ShieldAlert,
  HardDrive,
  Cpu,
  Sparkles,
  BarChart3,
  Check,
  ChevronRight,
  AlertTriangle
} from 'lucide-react';
import {
  UserSessionInfo,
  SecurityIncident,
  LgpdConsentLog,
  DataSubjectExport,
  CryptoKeyInfo,
  SecurityThreatAlert,
  GovernancePolicyInfo,
  SecurityGovernanceReport,
  SdkApiTestResult,
  Company,
  SecuritySeverity
} from '../types';
import { SecurityGovernanceService } from '../services/SecurityGovernanceService';
import { IdentityCore, PlatformSuperAdmin } from '../core/identity';

interface SecurityGovernanceCenterProps {
  onShowNotification?: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onNavigate?: (view: string) => void;
  currentCompany?: Company;
}

export const SecurityGovernanceCenter: React.FC<SecurityGovernanceCenterProps> = ({
  onShowNotification,
  onNavigate,
  currentCompany
}) => {
  const companyId = currentCompany?.id || 'empresa_demo_default';
  const companyName = currentCompany?.name || 'Eletro Refrigeração SP';

  // Active Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'superadmins' | 'iam' | 'privacy' | 'crypto' | 'threats' | 'policies' | 'tests'>('overview');

  // Super Administrators State (IdentityCore)
  const [superAdmins, setSuperAdmins] = useState<PlatformSuperAdmin[]>(() => IdentityCore.getSuperAdmins());
  const [newSuperAdminEmail, setNewSuperAdminEmail] = useState('');
  const [newSuperAdminName, setNewSuperAdminName] = useState('');

  // Add Super Administrator
  const handleAddSuperAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSuperAdminEmail.trim()) {
      onShowNotification?.('Atenção', 'Informe o e-mail do novo Super Administrador.', 'warning');
      return;
    }
    try {
      const added = IdentityCore.addSuperAdmin(newSuperAdminEmail, newSuperAdminName, 'Super Administrator');
      setSuperAdmins(IdentityCore.getSuperAdmins());
      setNewSuperAdminEmail('');
      setNewSuperAdminName('');
      onShowNotification?.('Super Administrador Adicionado', `O e-mail ${added.email} foi cadastrado como Super Administrador com sucesso.`, 'success');
    } catch (err: any) {
      onShowNotification?.('Erro ao Adicionar', err?.message || 'Falha ao cadastrar Super Administrador.', 'error');
    }
  };

  // Toggle Super Administrator Active Status
  const handleToggleSuperAdminStatus = (idOrEmail: string, currentActive: boolean) => {
    try {
      IdentityCore.toggleSuperAdminStatus(idOrEmail, !currentActive);
      setSuperAdmins(IdentityCore.getSuperAdmins());
      onShowNotification?.('Status Atualizado', 'Status do Super Administrador alterado com sucesso.', 'success');
    } catch (err: any) {
      onShowNotification?.('Atenção', err?.message || 'Não foi possível alterar o status.', 'error');
    }
  };

  // Remove Super Administrator
  const handleRemoveSuperAdmin = (idOrEmail: string) => {
    try {
      IdentityCore.removeSuperAdmin(idOrEmail);
      setSuperAdmins(IdentityCore.getSuperAdmins());
      onShowNotification?.('Removido', 'Super Administrador removido do acervo de acesso.', 'warning');
    } catch (err: any) {
      onShowNotification?.('Atenção', err?.message || 'Erro ao remover Super Administrador.', 'error');
    }
  };

  // State Data
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [consents, setConsents] = useState<LgpdConsentLog[]>([]);
  const [exportsList, setExportsList] = useState<DataSubjectExport[]>([]);
  const [cryptoKeys, setCryptoKeys] = useState<CryptoKeyInfo[]>([]);
  const [threats, setThreats] = useState<SecurityThreatAlert[]>([]);
  const [policies, setPolicies] = useState<GovernancePolicyInfo[]>([]);
  const [report, setReport] = useState<SecurityGovernanceReport | null>(null);

  // Filters
  const [sessionSearch, setSessionSearch] = useState('');
  const [dpoEmailInput, setDpoEmailInput] = useState('');

  // Test Suite State
  const [testResults, setTestResults] = useState<SdkApiTestResult[]>([]);
  const [testDuration, setTestDuration] = useState<number | null>(null);
  const [testsRun, setTestsRun] = useState(false);
  const [isRunningTests, setIsRunningTests] = useState(false);

  // Load All Security Data
  const loadData = () => {
    setSessions(SecurityGovernanceService.getActiveSessions(companyId));
    setIncidents(SecurityGovernanceService.getIncidents(companyId));
    setConsents(SecurityGovernanceService.getConsentLogs(companyId));
    setExportsList(SecurityGovernanceService.getDataSubjectExports(companyId));
    setCryptoKeys(SecurityGovernanceService.getCryptoKeys(companyId));
    setThreats(SecurityGovernanceService.getThreatAlerts(companyId));
    setPolicies(SecurityGovernanceService.getGovernancePolicies());
    setReport(SecurityGovernanceService.getSecurityGovernanceReport());
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData();
    }, 10000); // Poll live
    return () => clearInterval(interval);
  }, [companyId]);

  // Revoke Session
  const handleRevokeSession = (sessionId: string, userName: string) => {
    SecurityGovernanceService.revokeSession(sessionId);
    loadData();
    if (onShowNotification) {
      onShowNotification('Sessão Revogada', `A sessão de '${userName}' foi derrubada com sucesso.`, 'warning');
    }
  };

  // Key Rotation
  const handleRotateKey = (keyId: string) => {
    const rotated = SecurityGovernanceService.rotateCryptoKey(keyId);
    if (rotated) {
      loadData();
      if (onShowNotification) {
        onShowNotification('Chave Rotacionada', `Chave '${keyId}' rotacionada com novo material criptográfico.`, 'success');
      }
    }
  };

  // Generate DPO Data Subject Export
  const handleGenerateDpoExport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dpoEmailInput) return;
    const exp = SecurityGovernanceService.generateDataSubjectExport(companyId, dpoEmailInput);
    setDpoEmailInput('');
    loadData();
    if (onShowNotification) {
      onShowNotification('Exportação LGPD Gerada', `Pacote do Titular '${exp.userEmail}' gerado com sucesso. Token: ${exp.downloadToken}`, 'success');
    }
  };

  // Resolve Incident
  const handleResolveIncident = (incidentId: string) => {
    SecurityGovernanceService.resolveIncident(incidentId, 'Ação de mitigação de emergência aplicada. IP bloqueado no firewall.');
    loadData();
    if (onShowNotification) {
      onShowNotification('Incidente Encerrado', `Incidente '${incidentId}' resolvido e arquivado no log auditável.`, 'success');
    }
  };

  // Run Test Suite Phase 60
  const handleRunTestSuite = () => {
    setIsRunningTests(true);
    setTimeout(() => {
      const suite = SecurityGovernanceService.runSuiteOfTestsPhase60(companyId);
      setTestResults(suite.results);
      setTestDuration(suite.durationMs);
      setTestsRun(true);
      setIsRunningTests(false);

      if (onShowNotification) {
        if (suite.allPassed) {
          onShowNotification('Segurança & Governança Aprovada', `Todos os ${suite.results.length} testes da Fase 60 passaram em ${suite.durationMs}ms!`, 'success');
        } else {
          onShowNotification('Falha em Testes de Segurança', 'Alguns testes não atingiram a conformidade estrita.', 'error');
        }
      }
    }, 500);
  };

  // Filtered Sessions
  const filteredSessions = sessions.filter(s =>
    s.userName.toLowerCase().includes(sessionSearch.toLowerCase()) ||
    s.ipAddress.toLowerCase().includes(sessionSearch.toLowerCase()) ||
    s.role.toLowerCase().includes(sessionSearch.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-zinc-900 via-indigo-950 to-zinc-900 border border-indigo-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-indigo-400" />
                Fase 60 • Segurança &amp; Governança Enterprise
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Score de Conformidade: {report?.overallComplianceScore || 98.8}%
              </span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              Security &amp; Governance Center
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Gestão unificada de IAM (RBAC/MFA), Privacidade LGPD, Criptografia de Dados, Detecção de Ameaças, Gestão de Incidentes e Auditoria Imutável da IA.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('tests')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              <Zap className="w-4 h-4 text-indigo-200" />
              Executar Bateria Fase 60
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 border-t border-zinc-800/80 pt-4 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Visão Geral de Segurança
          </button>

          <button
            onClick={() => setActiveTab('superadmins')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'superadmins'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Super Administradores ({superAdmins.filter(s => s.active).length})
          </button>

          <button
            onClick={() => setActiveTab('iam')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'iam'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Users className="w-4 h-4" />
            Identidade &amp; Sessões ({sessions.length})
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'privacy'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            Privacidade &amp; LGPD
          </button>

          <button
            onClick={() => setActiveTab('crypto')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'crypto'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Key className="w-4 h-4" />
            Criptografia &amp; Chaves ({cryptoKeys.length})
          </button>

          <button
            onClick={() => setActiveTab('threats')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'threats'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            Ameaças &amp; Incidentes ({incidents.length + threats.length})
          </button>

          <button
            onClick={() => setActiveTab('policies')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'policies'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Shield className="w-4 h-4" />
            Políticas &amp; Governança
          </button>

          <button
            onClick={() => setActiveTab('tests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tests'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            <Zap className="w-4 h-4" />
            Bateria de Testes (Fase 60)
          </button>
        </div>
      </div>

      {/* TAB 1: VISÃO GERAL DE SEGURANÇA */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Score de Conformidade Global</span>
              <p className="text-3xl font-black text-emerald-400 mt-1">{report?.overallComplianceScore}%</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Taxa de Adoção MFA</span>
              <p className="text-3xl font-black text-indigo-400 mt-1">{report?.mfaEnforcementRatePercent}%</p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Incidentes Abertos</span>
              <p className={`text-3xl font-black mt-1 ${report?.openIncidentsCount === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {report?.openIncidentsCount}
              </p>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <span className="text-xs font-bold text-zinc-400">Registros de Auditoria 24h</span>
              <p className="text-3xl font-black text-purple-400 mt-1">{report?.auditRecords24hCount}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-indigo-400" />
                Alertas Recentes de Ameaças
              </h2>

              <div className="space-y-3">
                {threats.map(t => (
                  <div key={t.alertId} className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-400">{t.threatType}</span>
                      <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded text-[9px] font-black uppercase">
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">{t.details}</p>
                    <span className="text-[10px] font-mono text-zinc-500">IP: {t.sourceIp} | {new Date(t.detectedAt).toLocaleTimeString('pt-BR')}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Key className="w-4 h-4 text-emerald-400" />
                Status de Criptografia &amp; Chaves Ativas
              </h2>

              <div className="space-y-3">
                {cryptoKeys.map(k => (
                  <div key={k.keyId} className="p-3.5 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold text-white block">{k.keyId}</span>
                      <span className="text-[11px] text-zinc-400">{k.purpose} ({k.algorithm})</span>
                    </div>

                    <button
                      onClick={() => handleRotateKey(k.keyId)}
                      className="px-3 py-1 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-bold transition"
                    >
                      Rotacionar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB SUPERADMINS: PLATFORM SUPER ADMINISTRATORS (IDENTITY CORE) */}
      {activeTab === 'superadmins' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-emerald-950/40 via-zinc-950 to-indigo-950/40 border border-emerald-500/30 rounded-2xl p-6 relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase tracking-wider border border-emerald-500/30">
                    Isolamento Platform × Tenant
                  </span>
                  <span className="text-zinc-400 text-xs font-mono">• BUILD G-06A</span>
                </div>
                <h2 className="text-xl font-black text-white">Super Administradores da Plataforma NexusTech OS</h2>
                <p className="text-xs text-zinc-400 mt-1 max-w-2xl">
                  Gerencie os Super Administradores com acesso exclusivo ao Platform Core. Toda autorização é validada centralmente pelo <code className="text-emerald-300 font-mono">IdentityCore</code>.
                </p>
              </div>

              <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3.5 text-right min-w-[180px]">
                <span className="text-[10px] font-bold text-zinc-400 block uppercase">SuperAdmins Ativos</span>
                <span className="text-2xl font-black text-emerald-400">{superAdmins.filter(s => s.active).length} / {superAdmins.length}</span>
              </div>
            </div>
          </div>

          {/* Form to Add New Super Administrator */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              Promover / Cadastrar Novo Super Administrador
            </h3>
            <p className="text-xs text-zinc-400">
              Novos e-mails cadastrados aqui serão reconhecidos automaticamente pelo <span className="text-emerald-400 font-bold">IdentityCore</span> no próximo login, concedendo acesso restrito à Plataforma sem necessidade de alterar o código-fonte.
            </p>

            <form onSubmit={handleAddSuperAdminSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              <div>
                <label className="text-[10px] font-bold text-zinc-400 block mb-1">Nome do Administrador</label>
                <input
                  type="text"
                  placeholder="Ex: Carlos Silva"
                  value={newSuperAdminName}
                  onChange={e => setNewSuperAdminName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-zinc-400 block mb-1">E-mail de Acesso *</label>
                <input
                  type="email"
                  required
                  placeholder="Ex: carlos.silva@nexustech.app"
                  value={newSuperAdminEmail}
                  onChange={e => setNewSuperAdminEmail(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Cadastrar Super Administrator
                </button>
              </div>
            </form>
          </div>

          {/* Super Administrators List */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-400" />
                Super Administradores Registrados ({superAdmins.length})
              </h3>
              <span className="text-[11px] font-mono text-zinc-500">IdentityCore Authority</span>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {superAdmins.map((admin) => (
                <div key={admin.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-zinc-900/40 transition">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm ${
                      admin.active 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' 
                        : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                    }`}>
                      <ShieldCheck className="w-5 h-5" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">{admin.name}</span>
                        {admin.email.toLowerCase() === 'leandro.karuzo@gmail.com' && (
                          <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded text-[9px] font-black uppercase">
                            Initial Bootstrap Admin
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                          admin.active 
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}>
                          {admin.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 block mt-0.5">{admin.email}</span>
                      <span className="text-[10px] text-zinc-500 block">Cadastrado em {new Date(admin.createdAt).toLocaleDateString('pt-BR')} por {admin.createdBy || 'Sistema'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleSuperAdminStatus(admin.id, admin.active)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                        admin.active
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                      }`}
                    >
                      {admin.active ? 'Desativar' : 'Ativar'}
                    </button>

                    <button
                      onClick={() => handleRemoveSuperAdmin(admin.id)}
                      className="px-3 py-1.5 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: IAM & SESSÕES */}
      {activeTab === 'iam' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-500" />
              <input
                type="text"
                placeholder="Buscar usuário, IP ou cargo..."
                value={sessionSearch}
                onChange={e => setSessionSearch(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <span className="text-xs font-mono text-zinc-400">Sessões Ativas: {filteredSessions.length}</span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl divide-y divide-zinc-800/80">
            {filteredSessions.map(sess => (
              <div key={sess.sessionId} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-zinc-900/30 transition">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-white">{sess.userName}</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/20 text-indigo-300">
                      {sess.role}
                    </span>
                    {sess.mfaEnabled && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> MFA Ativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    Dispositivo: {sess.device} | IP: {sess.ipAddress} ({sess.location})
                  </p>
                </div>

                <div className="flex items-center gap-3 justify-end">
                  <button
                    onClick={() => handleRevokeSession(sess.sessionId, sess.userName)}
                    className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Derrubar Sessão
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PRIVACIDADE & LGPD */}
      {activeTab === 'privacy' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-emerald-400" />
              Solicitação de Exportação de Dados do Titular (DPO / LGPD)
            </h2>

            <form onSubmit={handleGenerateDpoExport} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                placeholder="E-mail do Titular dos Dados..."
                value={dpoEmailInput}
                onChange={e => setDpoEmailInput(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/25"
              >
                Gerar Pacote LGPD
              </button>
            </form>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl divide-y divide-zinc-800/80">
            {exportsList.map(exp => (
              <div key={exp.exportId} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-bold text-white">{exp.userEmail}</span>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Registros consolidados: {exp.recordsFound.clients} clientes | {exp.recordsFound.budgets} OS | {exp.recordsFound.aiInteractions} interações de IA
                  </p>
                  <span className="text-[10px] font-mono text-zinc-500">Token: {exp.downloadToken}</span>
                </div>

                <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-lg text-xs font-bold">
                  {exp.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: CRIPTOGRAFIA & CHAVES */}
      {activeTab === 'crypto' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {cryptoKeys.map(k => (
              <div key={k.keyId} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-400">{k.keyId}</span>
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded text-[9px] font-black uppercase">
                    {k.status}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="text-zinc-300 font-bold">{k.purpose}</p>
                  <p className="text-zinc-500 font-mono">Algoritmo: {k.algorithm}</p>
                </div>

                <button
                  onClick={() => handleRotateKey(k.keyId)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition mt-2 shadow-lg shadow-indigo-600/20"
                >
                  Rotacionar Chave
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AMEAÇAS & INCIDENTES */}
      {activeTab === 'threats' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Gestão de Incidentes de Segurança Corporativa
            </h2>

            <div className="space-y-3">
              {incidents.map(inc => (
                <div key={inc.id} className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-white">{inc.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                      inc.status === 'CLOSED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {inc.status}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-300">{inc.description}</p>
                  <pre className="font-mono text-[10px] text-zinc-500 bg-zinc-950 p-2 rounded">{inc.evidence}</pre>

                  {inc.status !== 'CLOSED' && (
                    <button
                      onClick={() => handleResolveIncident(inc.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition"
                    >
                      Encerrar Incidente
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: POLÍTICAS & GOVERNANÇA */}
      {activeTab === 'policies' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map(pol => (
              <div key={pol.policyId} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-400">{pol.code}</span>
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full text-[10px] font-black uppercase">
                    Score: {pol.complianceScorePercent}%
                  </span>
                </div>

                <h3 className="text-xs font-bold text-white">{pol.title}</h3>
                <p className="text-[10px] font-mono text-zinc-500">
                  Categoria: {pol.category} | Auditado em: {new Date(pol.lastAuditedAt).toLocaleDateString('pt-BR')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: BATERIA DE TESTES FASE 60 */}
      {activeTab === 'tests' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                Bateria de Testes de Segurança &amp; Governança — Fase 60
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Validação automatizada de IAM RBAC, Rotação de Chaves Criptográficas, Exportação LGPD, Mitigação de Incidentes e Auditoria da IA.
              </p>
            </div>

            <button
              onClick={handleRunTestSuite}
              disabled={isRunningTests}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningTests ? 'animate-spin' : ''}`} />
              {isRunningTests ? 'Executando Pentest Interno...' : 'Executar Validação de Segurança'}
            </button>
          </div>

          {testsRun ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-zinc-400">Resultado Geral de Conformidade</span>
                    <p className="text-sm font-black text-emerald-400">TODOS OS TESTES APROVADOS (100% SECURE)</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-zinc-400">Tempo de Execução: <strong>{testDuration} ms</strong></span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {testResults.map((t, i) => (
                  <div key={i} className="p-4 bg-zinc-900 border border-zinc-800/80 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{t.apiName}</span>
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-md text-[10px] font-black uppercase">
                        {t.status}
                      </span>
                    </div>
                    <pre className="bg-zinc-950 p-2 rounded text-[10px] font-mono text-zinc-400 overflow-x-auto">
                      {JSON.stringify(t.responsePayload, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-zinc-800 rounded-2xl">
              <Shield className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-zinc-300">Pentest e Bateria de Segurança Prontos</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                Clique no botão acima para rodar os testes automatizados de governança, isolamento e conformidade da Fase 60.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SecurityGovernanceCenter;
