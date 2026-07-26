import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Smartphone,
  Globe,
  Monitor,
  Clock,
  AlertTriangle,
  LogOut,
  Save,
  CheckCircle2,
  RefreshCw,
  User,
  ShieldAlert,
  Info
} from 'lucide-react';
import {
  TenantSecurityConfig,
  TenantSession,
  TenantAuditLog
} from '../types';
import {
  getTenantSecurityConfig,
  saveTenantSecurityConfig,
  getTenantActiveSessions,
  terminateSession,
  terminateAllSessions,
  getTenantAuditLogs
} from '../utils/tenantAuditLogger';

interface TenantSecuritySettingsProps {
  companyId: string;
  companyName: string;
  onShowNotification: (message: string, type: 'success' | 'error') => void;
}

export default function TenantSecuritySettings({
  companyId,
  companyName,
  onShowNotification
}: TenantSecuritySettingsProps) {
  const [config, setConfig] = useState<TenantSecurityConfig>(() =>
    getTenantSecurityConfig(companyId)
  );
  const [sessions, setSessions] = useState<TenantSession[]>(() =>
    getTenantActiveSessions(companyId)
  );
  const [loginHistory, setLoginHistory] = useState<TenantAuditLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [terminatingAll, setTerminatingAll] = useState(false);
  const [showConfirmTerminateAll, setShowConfirmTerminateAll] = useState(false);

  useEffect(() => {
    // Carrega logs de login do audit log
    const allLogs = getTenantAuditLogs(companyId);
    const loginLogs = allLogs.filter(
      (l) =>
        l.action === 'Login' ||
        l.action === 'Logout' ||
        l.action === 'Falha de Login' ||
        l.action === 'Troca de Senha' ||
        l.action === 'Recuperação de Senha'
    );
    setLoginHistory(loginLogs.slice(0, 10));
  }, [companyId]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTenantSecurityConfig(companyId, config, 'Administrador');
      onShowNotification('Políticas de segurança atualizadas com sucesso!', 'success');
    } catch (err) {
      console.error(err);
      onShowNotification('Erro ao salvar políticas de segurança.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTerminateSession = async (sessionId: string, userName: string) => {
    if (!window.confirm(`Tem certeza que deseja encerrar a sessão de ${userName}?`)) {
      return;
    }
    try {
      await terminateSession(companyId, sessionId, 'Administrador');
      setSessions(getTenantActiveSessions(companyId));
      onShowNotification(`Sessão de ${userName} encerrada com sucesso!`, 'success');
    } catch (err) {
      console.error(err);
      onShowNotification('Erro ao encerrar sessão.', 'error');
    }
  };

  const handleConfirmTerminateAll = async () => {
    setTerminatingAll(true);
    try {
      const count = await terminateAllSessions(companyId, 'Administrador');
      setSessions(getTenantActiveSessions(companyId));
      setShowConfirmTerminateAll(false);
      onShowNotification(`${count} sessões remotas foram encerradas com sucesso!`, 'success');
    } catch (err) {
      console.error(err);
      onShowNotification('Erro ao encerrar todas as sessões.', 'error');
    } finally {
      setTerminatingAll(false);
    }
  };

  const activeSessionsCount = sessions.filter((s) => s.status === 'Ativa').length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/10 shrink-0 mt-1">
              <ShieldCheck className="w-7 h-7 stroke-[2.25px]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Segurança do Tenant
                </span>
                <span className="text-xs font-bold text-slate-400">
                  {companyName}
                </span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight mt-1">
                Políticas de Acesso & Proteção de Credenciais
              </h2>
              <p className="text-xs text-slate-400 max-w-2xl mt-1 leading-relaxed">
                Gerencie regras corporativas para senhas, sessões ativas de usuários, autenticação em dois fatores (2FA) e encerramento de dispositivos remotos.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 self-start md:self-auto bg-slate-950/80 border border-slate-800 p-3 rounded-2xl">
            <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
            <div className="text-left">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Isolamento Multi-Tenant</p>
              <p className="text-xs font-black text-slate-200">{activeSessionsCount} Sessão(ões) Ativa(s)</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 Cols): Password Policy & Session Settings */}
        <div className="lg:col-span-2 space-y-8">
          {/* Password Policy Card */}
          <form onSubmit={handleSavePolicy} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
                  <KeyRound className="w-5 h-5 stroke-[2px]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Política Corporativa de Senhas
                  </h3>
                  <p className="text-xs text-slate-400">
                    Defina requisitos mínimos de complexidade para criação de senhas de usuários
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Minimum Length */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Comprimento Mínimo (Caracteres)
                </label>
                <input
                  type="number"
                  min={6}
                  max={32}
                  value={config.passwordPolicy.minLength}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      passwordPolicy: {
                        ...config.passwordPolicy,
                        minLength: parseInt(e.target.value) || 8
                      }
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 transition-colors"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Recomendado mínimo de 8 caracteres para maior segurança.
                </p>
              </div>

              {/* Password Expiration */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Expiração Obrigatória de Senha
                </label>
                <select
                  value={config.passwordPolicy.expirationDays}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      passwordPolicy: {
                        ...config.passwordPolicy,
                        expirationDays: parseInt(e.target.value) || 0
                      }
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value={0}>Sem expiração (Permanente)</option>
                  <option value={30}>A cada 30 dias</option>
                  <option value={60}>A cada 60 dias</option>
                  <option value={90}>A cada 90 dias (Recomendado)</option>
                  <option value={180}>A cada 180 dias</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Força os colaboradores a renovarem a senha periodicamente.
                </p>
              </div>
            </div>

            {/* Checkboxes for Complexity */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                Regras de Complexidade Exigidas
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center space-x-3 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl cursor-pointer hover:border-slate-700 transition-colors">
                  <input
                    type="checkbox"
                    checked={config.passwordPolicy.requireUppercase}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        passwordPolicy: {
                          ...config.passwordPolicy,
                          requireUppercase: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500/20 bg-slate-900"
                  />
                  <span className="text-xs font-medium text-slate-200">
                    Exigir letras maiúsculas (A-Z)
                  </span>
                </label>

                <label className="flex items-center space-x-3 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl cursor-pointer hover:border-slate-700 transition-colors">
                  <input
                    type="checkbox"
                    checked={config.passwordPolicy.requireLowercase}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        passwordPolicy: {
                          ...config.passwordPolicy,
                          requireLowercase: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500/20 bg-slate-900"
                  />
                  <span className="text-xs font-medium text-slate-200">
                    Exigir letras minúsculas (a-z)
                  </span>
                </label>

                <label className="flex items-center space-x-3 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl cursor-pointer hover:border-slate-700 transition-colors">
                  <input
                    type="checkbox"
                    checked={config.passwordPolicy.requireNumbers}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        passwordPolicy: {
                          ...config.passwordPolicy,
                          requireNumbers: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500/20 bg-slate-900"
                  />
                  <span className="text-xs font-medium text-slate-200">
                    Exigir números (0-9)
                  </span>
                </label>

                <label className="flex items-center space-x-3 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-2xl cursor-pointer hover:border-slate-700 transition-colors">
                  <input
                    type="checkbox"
                    checked={config.passwordPolicy.requireSpecialChars}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        passwordPolicy: {
                          ...config.passwordPolicy,
                          requireSpecialChars: e.target.checked
                        }
                      })
                    }
                    className="w-4 h-4 rounded border-slate-700 text-emerald-500 focus:ring-emerald-500/20 bg-slate-900"
                  />
                  <span className="text-xs font-medium text-slate-200">
                    Exigir caracteres especiais (!@#$%)
                  </span>
                </label>
              </div>
            </div>

            {/* Password History Limit */}
            <div className="pt-2">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Histórico de Senhas Bloqueadas
              </label>
              <select
                value={config.passwordPolicy.passwordHistoryLimit}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    passwordPolicy: {
                      ...config.passwordPolicy,
                      passwordHistoryLimit: parseInt(e.target.value) || 0
                    }
                  })
                }
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value={0}>Permitir reutilizar qualquer senha antiga</option>
                <option value={3}>Bloquear últimas 3 senhas utilizadas</option>
                <option value={5}>Bloquear últimas 5 senhas utilizadas (Recomendado)</option>
                <option value={10}>Bloquear últimas 10 senhas utilizadas</option>
              </select>
            </div>

            {/* Submit button */}
            <div className="pt-4 border-t border-slate-800 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center space-x-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black px-6 py-3 rounded-2xl text-xs shadow-xl shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 stroke-[2.5px]" />
                )}
                <span>Salvar Política de Senhas</span>
              </button>
            </div>
          </form>

          {/* Session Duration & Auto Lock Settings Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400">
                <Clock className="w-5 h-5 stroke-[2px]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Duração da Sessão e Inatividade
                </h3>
                <p className="text-xs text-slate-400">
                  Defina o tempo máximo de permanência logado e bloqueio automático por ausência
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Tempo Máximo de Sessão Ativa
                </label>
                <select
                  value={config.sessionPolicy.maxSessionDurationMinutes}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      sessionPolicy: {
                        ...config.sessionPolicy,
                        maxSessionDurationMinutes: parseInt(e.target.value) || 480
                      }
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-teal-500 transition-colors"
                >
                  <option value={60}>1 Hora</option>
                  <option value={240}>4 Horas</option>
                  <option value={480}>8 Horas (Jornada Padrão)</option>
                  <option value={720}>12 Horas</option>
                  <option value={1440}>24 Horas</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Bloqueio Automático por Inatividade
                </label>
                <select
                  value={config.sessionPolicy.autoLockInactivityMinutes}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      sessionPolicy: {
                        ...config.sessionPolicy,
                        autoLockInactivityMinutes: parseInt(e.target.value) || 30
                      }
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-white focus:outline-none focus:border-teal-500 transition-colors"
                >
                  <option value={15}>15 Minutos de Ausência</option>
                  <option value={30}>30 Minutos de Ausência</option>
                  <option value={60}>1 Hora de Ausência</option>
                  <option value={0}>Desativado (Não Bloquear)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Sessions & Connected Devices Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
                  <Monitor className="w-5 h-5 stroke-[2px]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Sessões Ativas & Dispositivos Conectados
                  </h3>
                  <p className="text-xs text-slate-400">
                    Monitore usuários logados no tenant e encerre sessões remotamente
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowConfirmTerminateAll(true)}
                className="inline-flex items-center space-x-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
              >
                <LogOut className="w-4 h-4 stroke-[2.25px]" />
                <span>Encerrar Todas as Sessões</span>
              </button>
            </div>

            {/* Sessions Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="pb-3 px-2">Usuário</th>
                    <th className="pb-3 px-2">Dispositivo / OS</th>
                    <th className="pb-3 px-2">Navegador</th>
                    <th className="pb-3 px-2">IP Address</th>
                    <th className="pb-3 px-2">Status</th>
                    <th className="pb-3 px-2 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {sessions.map((session) => (
                    <tr key={session.id} className="hover:bg-slate-950/40 transition-colors">
                      <td className="py-3.5 px-2">
                        <div className="font-bold text-white flex items-center space-x-2">
                          <span>{session.userName}</span>
                          {session.isCurrentSession && (
                            <span className="px-2 py-0.5 rounded-md text-[9px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              Sua Sessão
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">{session.userRole}</div>
                      </td>
                      <td className="py-3.5 px-2">
                        <div className="text-slate-200 font-medium">{session.device}</div>
                        <div className="text-[11px] text-slate-500">{session.os}</div>
                      </td>
                      <td className="py-3.5 px-2 text-slate-300">
                        {session.browser}
                      </td>
                      <td className="py-3.5 px-2 font-mono text-[11px] text-slate-400">
                        {session.ipAddress}
                      </td>
                      <td className="py-3.5 px-2">
                        {session.status === 'Ativa' ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>Ativa</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            <span>Encerrada</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-2 text-right">
                        {session.status === 'Ativa' && !session.isCurrentSession && (
                          <button
                            onClick={() => handleTerminateSession(session.id, session.userName)}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 border border-transparent hover:border-rose-500/30 transition-all cursor-pointer"
                            title="Encerrar esta sessão"
                          >
                            <LogOut className="w-4 h-4 stroke-[2px]" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): 2FA Status & Login History */}
        <div className="space-y-8">
          {/* Two-Factor Authentication (2FA) Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6 shadow-xl">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-emerald-400">
                <Smartphone className="w-5 h-5 stroke-[2px]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Autenticação em Dois Fatores (2FA)
                </h3>
                <p className="text-xs text-slate-400">
                  Proteção por código temporário OTP
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">
                    2FA Global
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        sessionPolicy: {
                          ...config.sessionPolicy,
                          enableTwoFactor: !config.sessionPolicy.enableTwoFactor
                        }
                      })
                    }
                    className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                      config.sessionPolicy.enableTwoFactor
                        ? 'bg-emerald-500 justify-end'
                        : 'bg-slate-800 justify-start'
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full bg-white shadow-md" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Permite aos colaboradores ativarem aplicativos autenticadores (Google Authenticator / Authy) em suas contas.
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">
                    Exigir para Administradores
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig({
                        ...config,
                        sessionPolicy: {
                          ...config.sessionPolicy,
                          enforceTwoFactorForAdmins: !config.sessionPolicy.enforceTwoFactorForAdmins
                        }
                      })
                    }
                    className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                      config.sessionPolicy.enforceTwoFactorForAdmins
                        ? 'bg-emerald-500 justify-end'
                        : 'bg-slate-800 justify-start'
                    }`}
                  >
                    <div className="w-4 h-4 rounded-full bg-white shadow-md" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Obriga perfis administradores a utilizarem autenticação em duas etapas para acesso ao tenant.
                </p>
              </div>
            </div>

            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex items-start space-x-3 text-xs text-emerald-300">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Estrutura 2FA Preparada</p>
                <p className="text-[11px] text-emerald-400/80">
                  Compatível com os principais geradores de tokens TOTP do mercado.
                </p>
              </div>
            </div>
          </div>

          {/* Login History Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400">
                  <Globe className="w-4 h-4 stroke-[2px]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Histórico de Logins & Acessos
                  </h3>
                  <p className="text-[11px] text-slate-400">Últimos eventos do tenant</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {loginHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-2xl flex items-start justify-between text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-200">{item.userName}</span>
                      <span className="text-[10px] text-slate-500">({item.userRole})</span>
                    </div>
                    <p className="text-[11px] text-slate-400">{item.description}</p>
                    <div className="flex items-center space-x-3 text-[10px] text-slate-500 pt-0.5">
                      <span>{new Date(item.timestamp).toLocaleString('pt-BR')}</span>
                      <span>•</span>
                      <span className="font-mono">{item.ipAddress || '127.0.0.1'}</span>
                    </div>
                  </div>

                  {item.result === 'Sucesso' ? (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                      Sucesso
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0">
                      Falha
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Terminate All Sessions */}
      {showConfirmTerminateAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6 relative overflow-hidden animate-in fade-in zoom-in-95">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400 shadow-xl shadow-rose-500/10">
              <ShieldAlert className="w-7 h-7 stroke-[2.25px]" />
            </div>

            <div className="space-y-2 text-center">
              <h3 className="text-xl font-black text-white tracking-tight">
                Encerrar Todas as Sessões?
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Esta ação desconectará imediatamente todos os usuários e dispositivos ativos na empresa <strong className="text-slate-200">{companyName}</strong>, exceto a sua sessão atual.
              </p>
            </div>

            <div className="flex items-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmTerminateAll(false)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-2xl text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={terminatingAll}
                onClick={handleConfirmTerminateAll}
                className="flex-1 bg-rose-500 hover:bg-rose-400 text-slate-950 font-black py-3 rounded-2xl text-xs shadow-lg shadow-rose-500/20 transition-all cursor-pointer flex items-center justify-center space-x-2"
              >
                {terminatingAll ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <LogOut className="w-4 h-4 stroke-[2.5px]" />
                    <span>Confirmar Encerramento</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
