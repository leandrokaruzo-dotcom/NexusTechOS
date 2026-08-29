import React, { useState } from 'react';
import { 
  Building2, ShieldCheck, Globe, Search, ArrowRight, 
  CheckCircle2, Layers, Shield, Sparkles, X, User, Lock, AlertCircle, ToggleLeft, ToggleRight
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AuditService } from '../services/AuditService';
import { NexusTechLogo } from './NexusTechLogo';
import { 
  saveSuperAdminLastEnv, 
  saveSuperAdminLastPlatform,
  saveSuperAdminLastTenant,
  getStoredSuperAdminAutoEnter, 
  saveSuperAdminAutoEnter,
  getStoredSuperAdminLastEnv 
} from '../utils';

interface EnvironmentSelectorModalProps {
  isOpen: boolean;
  onClose?: () => void;
}

export default function EnvironmentSelectorModal({ isOpen, onClose }: EnvironmentSelectorModalProps) {
  const {
    companies,
    isCompaniesLoading,
    companiesError,
    activeCompanyId,
    handleActiveCompanyChange,
    viewMode,
    setViewMode,
    setCurrentView,
    userRole,
    setShowEnvironmentSelector,
    showNotification
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [accessReason, setAccessReason] = useState('Suporte e Gestão Operacional');
  const [autoEnter, setAutoEnter] = useState<boolean>(() => getStoredSuperAdminAutoEnter());

  if (!isOpen) return null;

  const lastEnv = getStoredSuperAdminLastEnv();
  const isLastEnvRevoked = lastEnv?.viewMode === 'tenant' && lastEnv.tenantId && !companies.some(c => c.id === lastEnv.tenantId);

  const searchTermClean = searchTerm.trim().toLowerCase();
  const filteredCompanies = companies.filter(c => {
    const name = (c?.name || '').toLowerCase();
    const doc = (c?.document || '').toLowerCase();
    const city = (c?.city || '').toLowerCase();
    return name.includes(searchTermClean) || doc.includes(searchTermClean) || city.includes(searchTermClean);
  });

  const handleToggleAutoEnter = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setAutoEnter(checked);
    saveSuperAdminAutoEnter(checked);
    showNotification(
      checked 
        ? 'Entrada automática no último ambiente ATIVADA com sucesso!' 
        : 'Entrada automática DESATIVADA. A tela de seleção será exibida ao iniciar.',
      'success'
    );
  };

  const handleSelectPlatformCore = () => {
    saveSuperAdminLastPlatform({ viewMode: 'platform_core', view: 'saas_companies' });
    saveSuperAdminLastEnv({ viewMode: 'platform_core' });

    // Register audit log
    AuditService.logAction(
      'SUPER_ADMIN_PLATFORM_ACCESS',
      'SUPER_ADMIN',
      'Super Administrador acessou a Central da Plataforma (Platform Core)'
    );

    setViewMode('platform_core');
    setCurrentView('saas_companies');
    if (setShowEnvironmentSelector) setShowEnvironmentSelector(false);
    if (onClose) onClose();
    showNotification('Ambiente selecionado: NexusTech Platform (Control Center)', 'success');
  };

  const handleSelectTenant = (company: any) => {
    saveSuperAdminLastTenant({ viewMode: 'tenant', tenantId: company.id });
    saveSuperAdminLastEnv({ viewMode: 'tenant', tenantId: company.id });

    // Prompt reason or use set access reason
    const now = new Date();
    const formattedDate = now.toLocaleDateString('pt-BR');
    const formattedTime = now.toLocaleTimeString('pt-BR');

    AuditService.logAction(
      'SUPER_ADMIN_TENANT_ACCESS',
      'SUPER_ADMIN',
      `Super Administrador acessou o Tenant: ${company.name} (CNPJ: ${company.document || 'N/A'}) - Motivo: ${accessReason} [${formattedDate} ${formattedTime}]`,
      company.id
    );

    handleActiveCompanyChange(company.id);
    setViewMode('tenant');
    setCurrentView('dashboard');
    if (setShowEnvironmentSelector) setShowEnvironmentSelector(false);
    if (onClose) onClose();
    showNotification(`Ambiente ativado: ${company.name}`, 'success');
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 md:p-6 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-4xl bg-[#121315] text-white border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        
        {/* Header Branding */}
        <div className="p-6 md:p-8 bg-gradient-to-r from-zinc-900 via-indigo-950/40 to-zinc-900 border-b border-zinc-800 flex items-center justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10 flex items-center space-x-4">
            <NexusTechLogo size="lg" variant="icon" />
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl md:text-2xl font-black tracking-tight text-white">
                  Selecionar Ambiente
                </h2>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-purple-300 bg-purple-500/20 border border-purple-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Shield className="w-3 h-3 text-purple-400" />
                  SUPER_ADMIN
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Escolha o ambiente de trabalho: Plataforma Central ou Empresa Autorizada
              </p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="relative z-10 p-2.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-all cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6 flex-1">
          
          {/* Revoked or Missing Last Tenant Warning */}
          {isLastEnvRevoked && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center space-x-3 text-amber-300 text-xs">
              <AlertCircle className="w-5 h-5 shrink-0 text-amber-400" />
              <span>O último ambiente/tenant acessado anteriormente não está disponível ou teve seu acesso revogado. Selecione um novo ambiente abaixo.</span>
            </div>
          )}

          {/* Preferences Card: Auto-enter last environment */}
          <div className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-indigo-500/10 rounded-xl border border-indigo-500/20 text-indigo-400">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Preferência de Login do SUPER_ADMIN</h4>
                <p className="text-[11px] text-zinc-400">Entrar automaticamente no último ambiente utilizado</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input 
                type="checkbox" 
                checked={autoEnter} 
                onChange={handleToggleAutoEnter} 
                className="sr-only peer" 
              />
              <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>
          
          {/* Section 1: NexusTech Platform (Control Center) */}
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <Globe className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-zinc-400">
                Administração Global da Plataforma
              </h3>
            </div>

            <div 
              onClick={handleSelectPlatformCore}
              className={`
                group relative p-6 bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-zinc-900 border rounded-2xl cursor-pointer transition-all hover:shadow-xl hover:shadow-indigo-500/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4
                ${viewMode === 'platform_core' 
                  ? 'border-indigo-500 shadow-indigo-500/10 bg-indigo-950/30' 
                  : 'border-indigo-500/30 hover:border-indigo-500'
                }
              `}
            >
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h4 className="text-lg font-extrabold text-white group-hover:text-indigo-300 transition-colors">
                      🏛 NexusTech Platform
                    </h4>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      Control Center
                    </span>
                    {viewMode === 'platform_core' && (
                      <span className="text-[10px] font-bold text-indigo-300 bg-indigo-500/20 px-2 py-0.5 rounded-md border border-indigo-500/30">
                        Atual
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed max-w-xl">
                    Gestão centralizada de Tenants, Cadastro de Empresas, Planos & Licenciamento, Faturamento, Auditoria Global, BI e Configurações Gerais.
                  </p>
                </div>
              </div>

              <button className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black tracking-wide flex items-center space-x-2 shadow-lg shadow-indigo-600/30 group-hover:translate-x-1 transition-all shrink-0">
                <span>Acessar Platform</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Section 2: Empresas Cadastradas (Tenants) */}
          <div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-400">
                  Empresas Cadastradas (Tenants Operacionais)
                </h3>
                <span className="text-[10px] font-bold text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded-full">
                  {companies.length}
                </span>
              </div>

              {/* Search Bar */}
              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar empresa ou CNPJ..."
                  className="w-full bg-zinc-900/90 text-white text-xs pl-9 pr-3 py-2 rounded-xl border border-zinc-800 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {/* Reason input for audit compliance */}
            <div className="mb-4 p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center space-x-3">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span className="text-[11px] font-bold text-zinc-400 whitespace-nowrap">Motivo da Auditoria/Acesso:</span>
                <input
                  type="text"
                  value={accessReason}
                  onChange={(e) => setAccessReason(e.target.value)}
                  placeholder="Ex: Suporte técnico ao cliente, Auditoria fiscal..."
                  className="w-full bg-zinc-950 text-xs text-white px-3 py-1.5 rounded-lg border border-zinc-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Companies List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {isCompaniesLoading && companies.length === 0 ? (
                <div className="col-span-2 p-8 text-center bg-zinc-900/40 rounded-2xl border border-zinc-800/60 text-zinc-400 text-xs flex flex-col items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  <span>Carregando empresas...</span>
                </div>
              ) : companiesError && companies.length === 0 ? (
                <div className="col-span-2 p-8 text-center bg-red-950/20 rounded-2xl border border-red-500/30 text-red-400 text-xs flex flex-col items-center justify-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-400" />
                  <span>Não foi possível carregar as empresas.</span>
                  <span className="text-[10px] text-zinc-500">{companiesError}</span>
                </div>
              ) : companies.length === 0 ? (
                <div className="col-span-2 p-8 text-center bg-zinc-900/40 rounded-2xl border border-zinc-800/60 text-zinc-500 text-xs">
                  Nenhuma empresa cadastrada.
                </div>
              ) : filteredCompanies.length === 0 ? (
                <div className="col-span-2 p-8 text-center bg-zinc-900/40 rounded-2xl border border-zinc-800/60 text-zinc-500 text-xs">
                  {searchTerm.trim() ? `Nenhuma empresa encontrada com o termo "${searchTerm}".` : 'Nenhuma empresa encontrada para esta busca.'}
                </div>
              ) : (
                filteredCompanies.map((company) => {
                  const isCurrentActive = viewMode === 'tenant' && company.id === activeCompanyId;
                  return (
                    <div
                      key={company.id}
                      onClick={() => handleSelectTenant(company)}
                      className={`
                        group p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-4
                        ${isCurrentActive 
                          ? 'bg-emerald-950/20 border-emerald-500/50 hover:border-emerald-500 shadow-lg shadow-emerald-500/5' 
                          : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900'
                        }
                      `}
                    >
                      <div className="flex items-start justify-between space-x-3">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className={`
                            w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm text-white shrink-0 shadow-md
                            ${isCurrentActive ? 'bg-emerald-600' : 'bg-zinc-800 border border-zinc-700'}
                          `}>
                            {company.name?.charAt(0) || 'E'}
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-sm text-white truncate group-hover:text-emerald-400 transition-colors">
                              🏢 {company.name}
                            </h4>
                            {company.document && (
                              <p className="text-[11px] font-mono text-zinc-400 truncate">
                                CNPJ/CPF: {company.document}
                              </p>
                            )}
                          </div>
                        </div>

                        {isCurrentActive && (
                          <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            Ativo
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80 text-[11px] text-zinc-400">
                        <span className="truncate">
                          {company.city ? `${company.city} - ${company.state || 'BR'}` : 'Localização não inf.'}
                        </span>

                        <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          Acessar Tenant <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-zinc-950 border-t border-zinc-800 text-center text-xs text-zinc-500 flex flex-col md:flex-row items-center justify-between gap-2">
          <span className="text-[11px]">
            🔒 Todo acesso a Tenants pelo SUPER_ADMIN é auditado em conformidade com as políticas de governança.
          </span>
          <span className="text-[10px] font-mono text-zinc-600">
            NexusTech Multi-Tenant OS v1.0.0-005
          </span>
        </div>

      </div>
    </div>
  );
}
