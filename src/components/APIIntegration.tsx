import React, { useState } from 'react';
import { MessageAPIConfig, SendingLog, APIProvider } from '../types';
import { getStoredSendingLogs, saveSendingLogs, formatDateTimeBR, DEFAULT_BUDGET_TEMPLATE } from '../utils';
import { 
  Settings, Save, RefreshCw, Trash2, Shield, Share2, HelpCircle, AlertCircle, 
  CheckCircle, AlertTriangle, Bell, Volume2, Smartphone, Laptop, Lock, Monitor,
  MapPin, Map, Users
} from 'lucide-react';
import { playNotificationChime } from '../utils/sound';
import { useApp } from '../contexts/AppContext';
import { PLATFORM_LOGO_URL } from '../branding/platformBrandAssets';

interface APIIntegrationProps {
  apiConfig: MessageAPIConfig;
  onUpdateConfig: (config: MessageAPIConfig) => void;
  logs: SendingLog[];
  onClearLogs: () => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  financePassword?: string;
  onUpdateFinancePassword?: (pw: string) => void;
}

export default function APIIntegration({
  apiConfig,
  onUpdateConfig,
  logs,
  onClearLogs,
  onShowNotification,
  financePassword = '',
  onUpdateFinancePassword,
}: APIIntegrationProps) {
  const { companies, activeCompanyId } = useApp();
  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  // Local form states
  const [provider, setProvider] = useState<APIProvider>(apiConfig.provider);
  const [apiUrl, setApiUrl] = useState(apiConfig.apiUrl);
  const [apiToken, setApiToken] = useState(apiConfig.apiToken);
  const [instanceName, setInstanceName] = useState(apiConfig.instanceName);
  const [twilioAccountSid, setTwilioAccountSid] = useState(apiConfig.twilioAccountSid);
  const [twilioAuthToken, setTwilioAuthToken] = useState(apiConfig.twilioAuthToken);
  const [twilioFromNumber, setTwilioFromNumber] = useState(apiConfig.twilioFromNumber);
  const [customTemplate, setCustomTemplate] = useState(apiConfig.customTemplate);
  const [customTemplateBudget, setCustomTemplateBudget] = useState(apiConfig.customTemplateBudget || DEFAULT_BUDGET_TEMPLATE);
  const [newAdminPassword, setNewAdminPassword] = useState(financePassword);
  
  // Remote employee and distance restriction states
  const [employeeCanScheduleVisits, setEmployeeCanScheduleVisits] = useState(apiConfig.employeeCanScheduleVisits ?? true);
  const [employeeCanDeleteVisits, setEmployeeCanDeleteVisits] = useState(apiConfig.employeeCanDeleteVisits ?? false);
  const [maxVisitDistanceKm, setMaxVisitDistanceKm] = useState(apiConfig.maxVisitDistanceKm ?? 25);
  const [companyAddressForDistance, setCompanyAddressForDistance] = useState(apiConfig.companyAddressForDistance ?? 'Rua São Paulo, 1500 - Centro, São Caetano do Sul - SP, 09521-160');

  const [nativePerm, setNativePerm] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );

  const [activeTab, setActiveTab] = useState<'config' | 'logs' | 'notifications'>('config');
  const [showClearLogsConfirm, setShowClearLogsConfirm] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateConfig({
      provider,
      apiUrl,
      apiToken,
      instanceName,
      twilioAccountSid,
      twilioAuthToken,
      twilioFromNumber,
      customTemplate,
      customTemplateBudget,
      employeeCanScheduleVisits,
      employeeCanDeleteVisits,
      maxVisitDistanceKm,
      companyAddressForDistance
    });
    onShowNotification('Configurações de integração salvas com sucesso!', 'success');
  };

  const handleResetTemplate = () => {
    setCustomTemplate(
      `📄 *COMPROVANTE DE PAGAMENTO*
───────────────────────────

Olá, *{{cliente_nome}}*
👤 *CPF/CNPJ:* {{cliente_documento}}

Segue o comprovante eletrônico emitido por *{{empresa_nome}}*:

━━━━━━━━━━━━━━━━━━━━━━━━━━━
ℹ️ *DETALHES DO RECIBO*
• *Recibo Nº:* {{recibo_numero}}
• *Valor:* {{recibo_valor}}
• *Data de Pagto:* {{recibo_data}}
• *Forma de Pagto:* {{forma_pagamento}}
• *Situação:* {{recibo_situacao}}
━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 *DESCRIÇÃO / SERVIÇOS:*
{{recibo_descricao}}

───────────────────────────
Agradecemos a sua preferência!
✨ *{{empresa_nome}}*`
    );
    onShowNotification('Template de Recibo restaurado para o padrão.', 'success');
  };

  const handleResetTemplateBudget = () => {
    setCustomTemplateBudget(DEFAULT_BUDGET_TEMPLATE);
    onShowNotification('Template de OS restaurado para o padrão.', 'success');
  };
  return (
    <div className="space-y-5 pb-20 md:pb-6">
      
      {/* Title block */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-800 tracking-tight">Integração de Mensagens</h2>
          <p className="text-xs text-gray-500 mt-0.5">Configure o envio automático de comprovantes via WhatsApp e consulte os logs de entrega</p>
        </div>

        {/* Tab switcher */}
        <div className="flex flex-wrap gap-1 bg-gray-100 p-0.5 rounded-lg border border-gray-200/50">
          <button
            onClick={() => setActiveTab('config')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'config' 
                ? 'bg-white text-gray-800 shadow-sm' 
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Configurações API
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'logs' 
                ? 'bg-white text-gray-800 shadow-sm' 
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Logs de Envio ({logs.length})
          </button>
          <button
            onClick={() => setActiveTab('notifications')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'notifications' 
                ? 'bg-white text-gray-800 shadow-sm' 
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Permissões & Notificações</span>
          </button>
        </div>
      </div>

      {activeTab === 'config' && (
        <>
          <form onSubmit={handleSave} className="space-y-4">
          {/* Section: Provider selector */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2 pb-2 border-b border-gray-50">
              <Shield className="w-4 h-4 text-blue-600" />
              <span>Selecione o Provedor de Mensagens</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {/* Option 1: WhatsApp Web (Default) */}
              <div
                onClick={() => setProvider('whatsapp_web')}
                className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                  provider === 'whatsapp_web'
                    ? 'border-blue-600 bg-blue-50/10 shadow-sm'
                    : 'border-gray-100 hover:border-gray-200 bg-gray-50/50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    provider === 'whatsapp_web' ? 'border-blue-600' : 'border-gray-300'
                  }`}>
                    {provider === 'whatsapp_web' && <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-xs">Link WhatsApp Web</h4>
                    <span className="text-[9px] text-gray-400">Sem custos / Manual</span>
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                  Gera um link do WhatsApp clique-para-conversar. Abre o chat do cliente com o texto preenchido.
                </p>
              </div>

              {/* Option 2: Evolution API */}
              <div
                onClick={() => setProvider('evolution_api')}
                className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                  provider === 'evolution_api'
                    ? 'border-blue-600 bg-blue-50/10 shadow-sm'
                    : 'border-gray-100 hover:border-gray-200 bg-gray-50/50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    provider === 'evolution_api' ? 'border-blue-600' : 'border-gray-300'
                  }`}>
                    {provider === 'evolution_api' && <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-xs">Evolution API</h4>
                    <span className="text-[9px] text-gray-400">Automação REST</span>
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                  Envio 100% automático em segundo plano integrado à API Evolution conectada ao seu número.
                </p>
              </div>

              {/* Option 3: WPPConnect */}
              <div
                onClick={() => setProvider('wppconnect')}
                className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                  provider === 'wppconnect'
                    ? 'border-blue-600 bg-blue-50/10 shadow-sm'
                    : 'border-gray-100 hover:border-gray-200 bg-gray-50/50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    provider === 'wppconnect' ? 'border-blue-600' : 'border-gray-300'
                  }`}>
                    {provider === 'wppconnect' && <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-xs">WPPConnect</h4>
                    <span className="text-[9px] text-gray-400">Código Aberto</span>
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                  Integração para servidores WPPConnect auto-hospedados com segurança Bearer Token.
                </p>
              </div>

              {/* Option 4: Twilio */}
              <div
                onClick={() => setProvider('twilio')}
                className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all ${
                  provider === 'twilio'
                    ? 'border-blue-600 bg-blue-50/10 shadow-sm'
                    : 'border-gray-100 hover:border-gray-200 bg-gray-50/50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    provider === 'twilio' ? 'border-blue-600' : 'border-gray-300'
                  }`}>
                    {provider === 'twilio' && <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-800 text-xs">Twilio WhatsApp</h4>
                    <span className="text-[9px] text-gray-400">Oficial / Meta API</span>
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 mt-2 leading-relaxed">
                  Conexão oficial empresarial da Twilio (com Account SID e Tokens). Excelente para alta escala.
                </p>
              </div>
            </div>
          </div>

          {/* Section: Conditional API parameters */}
          {provider !== 'whatsapp_web' && (
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3 animate-fade-in">
              <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2 pb-2 border-b border-gray-50">
                <Settings className="w-4 h-4 text-gray-500" />
                <span>Credenciais de Conexão da API ({provider === 'twilio' ? 'Twilio' : 'Evolution / WPP'})</span>
              </h3>

              {provider === 'twilio' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Account SID <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={twilioAccountSid}
                      onChange={(e) => setTwilioAccountSid(e.target.value)}
                      placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Auth Token <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={twilioAuthToken}
                      onChange={(e) => setTwilioAuthToken(e.target.value)}
                      placeholder="Sua senha secreta de acesso"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Número Origem Twilio WhatsApp <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={twilioFromNumber}
                      onChange={(e) => setTwilioFromNumber(e.target.value)}
                      placeholder="+14155238886"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-mono"
                    />
                    <span className="text-[9px] text-gray-400 mt-1 block">Número habilitado com sandbox Twilio</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      URL Endpoint do Envio de Mensagem <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="url"
                      required
                      value={apiUrl}
                      onChange={(e) => setApiUrl(e.target.value)}
                      placeholder="https://api.meuservidor.com/v1/send"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Chave API / Token Secreto <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={apiToken}
                      onChange={(e) => setApiToken(e.target.value)}
                      placeholder="ApiKey / Bearer Token"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                    />
                  </div>
                  {provider === 'evolution_api' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                        Nome da Instância Evolution <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={instanceName}
                        onChange={(e) => setInstanceName(e.target.value)}
                        placeholder="Ex: minha-instancia-wpp"
                        className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-mono"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Section: Custom Template markup */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Receipt Template */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-gray-50">
                <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2">
                  <Share2 className="w-4 h-4 text-blue-600" />
                  <span>Template de Mensagem (Recibo)</span>
                </h3>
                <button
                  type="button"
                  onClick={handleResetTemplate}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Restaurar Padrão</span>
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Conteúdo Texto da Mensagem do Recibo
                </label>
                <textarea
                  rows={8}
                  value={customTemplate}
                  onChange={(e) => setCustomTemplate(e.target.value)}
                  placeholder="Olá, {{cliente_nome}}..."
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all resize-none leading-relaxed font-sans"
                />
              </div>
            </div>

            {/* Budget Template */}
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-gray-50">
                <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2">
                  <Share2 className="w-4 h-4 text-green-600" />
                  <span>Template de Mensagem (Ordem de Serviço - OS)</span>
                </h3>
                <button
                  type="button"
                  onClick={handleResetTemplateBudget}
                  className="text-[10px] font-bold text-green-600 hover:text-green-700 flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Restaurar Padrão</span>
                </button>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Conteúdo Texto da Mensagem da OS
                </label>
                <textarea
                  rows={8}
                  value={customTemplateBudget}
                  onChange={(e) => setCustomTemplateBudget(e.target.value)}
                  placeholder="Olá, {{cliente_nome}}..."
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-green-500 focus:border-green-500 focus:outline-none transition-all resize-none leading-relaxed font-sans"
                />
              </div>
            </div>
          </div>

          {/* Tags Helper */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
            <div className="bg-gray-50/50 p-3 rounded-lg border border-gray-100 space-y-2">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block flex items-center space-x-1">
                <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
                <span>Tags dinâmicas disponíveis para preenchimento automático</span>
              </span>
              <div className="flex flex-wrap gap-1 text-[9px]">
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{cliente_nome}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{cliente_telefone}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{cliente_documento}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{empresa_nome}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_numero}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_valor}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_descricao}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{forma_pagamento}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_situacao}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_data}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_vencimento}}"}</span>
                <span className="bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded font-mono">{"{{recibo_observacoes}}"}</span>
              </div>
              
              <div className="pt-2 border-t border-gray-100 space-y-1">
                <span className="text-[9px] font-bold text-green-700 uppercase tracking-wider block">Tags Exclusivas de OS:</span>
                <div className="flex flex-wrap gap-1 text-[9px]">
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{equipamento}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{defeito}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{diagnostico}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{garantia}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{entrega_realizacao}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{data_entrega}}"}</span>
                  <span className="bg-green-50/50 border border-green-200 text-green-700 px-2 py-0.5 rounded font-mono">{"{{hora_entrega}}"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section: Remote Employee Control and Distance Constraints */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <div className="pb-3 border-b border-gray-50 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>Controle de Funcionários e Restrições Geográficas (À Distância)</span>
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5">Defina limites geográficos e permissões remotas de agendamento de visitas técnicas para as contas de funcionários.</p>
              </div>
              <span className="bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                Sincronização em Nuvem Ativa
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Scheduling toggles */}
              <div className="space-y-3.5">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">Permissões Remotas do Funcionário</span>
                
                <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100/80 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">📅 Agendamento de Visitas</span>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    O agendamento de novas visitas técnicas e a edição estão <span className="font-bold text-emerald-600">Totalmente Liberados</span> para contas de funcionários, sujeitos apenas às restrições geográficas (distância máxima) configuradas ao lado.
                  </p>
                </div>

                <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-lg border border-slate-100/80">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">Funcionários podem excluir visitas</span>
                    <span className="text-[9px] text-slate-400 block">Permite que contas do tipo funcionário excluam visitas</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmployeeCanDeleteVisits(!employeeCanDeleteVisits)}
                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${employeeCanDeleteVisits ? 'bg-amber-600' : 'bg-gray-200'}`}
                  >
                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${employeeCanDeleteVisits ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              {/* Geofencing & Distance limits */}
              <div className="space-y-3.5">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  <span>Limites de Distância (Raio de Atendimento)</span>
                </span>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-800">Distância Máxima para Visita</label>
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      {maxVisitDistanceKm === 0 ? 'Sem Limite' : `${maxVisitDistanceKm} Km`}
                    </span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={maxVisitDistanceKm}
                      onChange={(e) => setMaxVisitDistanceKm(Number(e.target.value))}
                      className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                    />
                  </div>
                  <p className="text-[9px] text-gray-400">Visitas agendadas por funcionários além deste raio exibirão um alerta de restrição.</p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Endereço de Origem (Sede da Empresa)</label>
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                    <input
                      type="text"
                      value={companyAddressForDistance}
                      onChange={(e) => setCompanyAddressForDistance(e.target.value)}
                      placeholder="Ex: Av. Paulista, 1000 - São Paulo, SP"
                      className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:ring-1 focus:ring-amber-500 focus:border-amber-500 focus:outline-none transition-all leading-relaxed"
                    />
                  </div>
                  <p className="text-[9px] text-gray-400">Endereço base usado para calcular a distância estimada até os clientes.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Form Save Action */}
          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
            >
              <Save className="w-3.5 h-3.5 text-white" />
              <span>Salvar Configurações</span>
            </button>
          </div>
        </form>
        
        {/* Section: Admin Access Password */}
        {onUpdateFinancePassword && (
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <div className="pb-3 border-b border-gray-50">
              <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>Senha de Segurança do Administrador</span>
              </h3>
              <p className="text-[10px] text-gray-400">Esta senha protege a transição do Perfil de Funcionário (Restrito) de volta ao Perfil de Administrador.</p>
            </div>

            <div className="flex flex-col sm:flex-row items-end gap-3 max-w-md">
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Senha de Segurança (mín. 4 dígitos)
                </label>
                <input
                  type="password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Digite a nova senha"
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-mono tracking-wider"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (newAdminPassword.trim().length < 4 && newAdminPassword.trim().length > 0) {
                    onShowNotification('A senha de segurança deve conter pelo menos 4 caracteres.', 'error');
                    return;
                  }
                  onUpdateFinancePassword(newAdminPassword.trim());
                  onShowNotification('Senha de segurança do administrador atualizada com sucesso!', 'success');
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
              >
                Salvar Senha
              </button>
            </div>
          </div>
        )}
        </>
      )}

      {activeTab === 'logs' && (
        /* Message Auditing screen */
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-gray-800">Histórico de Disparos de Recibos</h3>
              <p className="text-[10px] text-gray-400">Todos os disparos efetuados pelo sistema com status e logs de rastreabilidade</p>
            </div>
            {logs.length > 0 && (
              <button
                onClick={() => setShowClearLogsConfirm(true)}
                className="text-[10px] text-rose-600 hover:text-rose-700 font-bold flex items-center space-x-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar Histórico</span>
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="p-10 text-center text-gray-500 animate-fade-in">
              <Share2 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h4 className="text-gray-700 font-bold text-xs">Nenhuma mensagem disparada</h4>
              <p className="text-[10px] text-gray-400 mt-1">Os comprovantes enviados via WhatsApp aparecerão aqui para auditoria em tempo real.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {logs.map((log) => (
                <div key={log.id} className="p-4 hover:bg-gray-50/20 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                  <div className="space-y-1.5 max-w-full sm:max-w-[75%]">
                    {/* Log details */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-gray-800 font-mono text-xs shrink-0">
                        {log.receiptNumber}
                      </span>
                      <span className="text-gray-300">•</span>
                      <span className="font-semibold text-gray-700 truncate">
                        {log.clientName} ({log.recipientPhone})
                      </span>
                      <span className="text-gray-300">•</span>
                      <span className="text-gray-400 text-[10px] font-mono">
                        {formatDateTimeBR(log.sentAt)}
                      </span>
                    </div>

                    {/* Sent Copy */}
                    <div className="bg-gray-50/50 p-2.5 rounded-lg border border-gray-100/50 text-[11px] font-sans text-gray-600 italic whitespace-pre-wrap leading-relaxed">
                      {log.message}
                    </div>

                    {/* Error display if failed */}
                    {log.error && (
                      <div className="bg-rose-50 border border-rose-100 p-2 rounded-lg text-[10px] font-mono text-rose-600 flex items-start space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                        <span>LOG ERRO: {log.error}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Indicator Badge */}
                  <div className="shrink-0 flex sm:flex-col items-start sm:items-end justify-between sm:justify-start gap-1">
                    {log.status === 'success' && (
                      <span className="inline-flex items-center space-x-1 bg-blue-50 border border-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        <CheckCircle className="w-3 h-3 text-blue-500 fill-white" />
                        <span>Disparado</span>
                      </span>
                    )}
                    {log.status === 'simulated' && (
                      <span className="inline-flex items-center space-x-1 bg-gray-50 border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        <Share2 className="w-3 h-3 text-gray-500" />
                        <span>Simulado Link</span>
                      </span>
                    )}
                    {log.status === 'failed' && (
                      <span className="inline-flex items-center space-x-1 bg-rose-50 border border-rose-100 text-rose-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                        <AlertCircle className="w-3 h-3 text-rose-500 fill-white" />
                        <span>Falha</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="space-y-4 animate-fade-in">
          {/* Status Card */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div className="flex items-center space-x-2.5">
                <Bell className="w-5 h-5 text-blue-600 animate-pulse" />
                <div>
                  <h3 className="text-sm font-bold text-gray-800">Status das Notificações do Dispositivo</h3>
                  <p className="text-[10px] text-gray-400">Verifique se o aplicativo está autorizado a enviar alertas flutuantes no seu celular ou PC</p>
                </div>
              </div>

              {/* Dynamic Status Badge */}
              <div className="shrink-0">
                {nativePerm === 'granted' ? (
                  <span className="inline-flex items-center space-x-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Permitido / Ativo</span>
                  </span>
                ) : nativePerm === 'denied' ? (
                  <span className="inline-flex items-center space-x-1.5 bg-rose-50 border border-rose-200 text-rose-700 px-3 py-1 rounded-full text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>Bloqueado / Desativado</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1.5 bg-amber-50 border border-amber-200 text-amber-700 px-3 py-1 rounded-full text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Pendente</span>
                  </span>
                )}
              </div>
            </div>

            {/* Notification Actions / Requests */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-700">1. Solicitar Permissão</h4>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Para que os alertas do sistema apareçam no topo do seu celular (mesmo com outros aplicativos abertos) ou na tela de bloqueio, primeiro o navegador precisa de autorização.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined' && 'Notification' in window) {
                      Notification.requestPermission().then(permission => {
                        setNativePerm(permission);
                        if (permission === 'granted') {
                          onShowNotification('Permissão de notificações concedida com sucesso!', 'success');
                        } else if (permission === 'denied') {
                          onShowNotification('Permissão negada. Você precisará redefinir as permissões do site nas configurações do navegador.', 'error');
                        }
                      }).catch(err => {
                        console.error('Erro ao pedir permissão:', err);
                        onShowNotification('Não foi possível solicitar permissão neste navegador.', 'error');
                      });
                    } else {
                      onShowNotification('Este dispositivo ou navegador não suporta notificações nativas.', 'error');
                    }
                  }}
                  disabled={nativePerm === 'granted'}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center space-x-2 border cursor-pointer active:scale-95 ${
                    nativePerm === 'granted'
                      ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 border-blue-600 text-white shadow-sm'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  <span>{nativePerm === 'granted' ? 'Permissão Já Concedida' : 'Solicitar Permissão do Sistema'}</span>
                </button>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-700">2. Testar Disparo e Som</h4>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Dispare um alerta simulado de ordem de serviço (OS) para certificar-se de que o som e o banner estão aparecendo corretamente no topo do celular.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    // Toca o chime de notificação
                    playNotificationChime();
                    
                    if (typeof window !== 'undefined' && 'Notification' in window) {
                      if (Notification.permission === 'granted') {
                        try {
                          if ('vibrate' in navigator) {
                            navigator.vibrate([200, 100, 200]);
                          }
                          const testNotification = new Notification(`OS de Teste - ${activeCompany?.tradeName || activeCompany?.name || 'Empresa'}`, {
                            body: 'Cliente: Jesus Leandro da Silva\nAparelho: Ar Condicionado Split\nToque de alerta ativado!',
                            icon: activeCompany?.logoUrl || PLATFORM_LOGO_URL,
                            requireInteraction: true // Mantém flutuando na tela
                          });
                          testNotification.onclick = () => {
                            window.focus();
                            onShowNotification('Você clicou na notificação de teste!', 'success');
                          };
                        } catch (e) {
                          onShowNotification('Não foi possível disparar o banner nativo. Use o app instalado para suporte completo.', 'error');
                        }
                      } else {
                        onShowNotification('Permissão de notificações ainda não foi concedida.', 'error');
                      }
                    } else {
                      onShowNotification('Notificações nativas não são suportadas por este navegador.', 'error');
                    }
                  }}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 border border-emerald-600 text-white rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center space-x-2 cursor-pointer active:scale-95 shadow-sm"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Testar Alerta com Som</span>
                </button>
              </div>
            </div>
          </div>

          {/* Troubleshooting and Cache Clearing */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2 pb-2 border-b border-gray-100">
              <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" style={{ animationDuration: '3s' }} />
              <span>Forçar Atualização / Limpar Cache do Celular</span>
            </h3>

            <p className="text-[11px] text-gray-500 leading-relaxed">
              Se as atualizações de tela, novos menus, ou o <strong>Especialista Linha Branca</strong> não estiverem aparecendo no seu celular devido ao cache agressivo do navegador, você pode forçar a limpeza total do cache local do PWA e forçar uma atualização completa com o botão abaixo:
            </p>

            <button
              type="button"
              onClick={async () => {
                if ('serviceWorker' in navigator) {
                  try {
                    const registrations = await navigator.serviceWorker.getRegistrations();
                    for (let registration of registrations) {
                      await registration.unregister();
                    }
                  } catch (e) {
                    console.error('Erro ao desregistrar service worker:', e);
                  }
                }
                
                if ('caches' in window) {
                  try {
                    const keys = await caches.keys();
                    await Promise.all(keys.map(key => caches.delete(key)));
                  } catch (e) {
                    console.error('Erro ao limpar caches:', e);
                  }
                }

                onShowNotification('Caches limpos com sucesso! Recarregando sistema...', 'success');
                setTimeout(() => {
                  window.location.reload();
                }, 1500);
              }}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all text-center flex items-center justify-center space-x-2 cursor-pointer active:scale-95 shadow-md hover:shadow-lg"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Limpar Cache & Forçar Recarga Agora</span>
            </button>
          </div>

          {/* Detailed OS Guides */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-gray-800 flex items-center space-x-2 pb-2 border-b border-gray-100">
              <Smartphone className="w-4 h-4 text-gray-500" />
              <span>Como configurar sobreposição e exibição na Tela de Bloqueio</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Android Guide */}
              <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-3">
                <div className="flex items-center space-x-2">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-gray-800">📱 Celulares Android (Samsung, Xiaomi, Motorola, etc.)</h4>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Por padrão, o Android pode ocultar notificações na tela de bloqueio ou impedir que apareçam no topo de outros apps para economizar bateria. Siga esses passos rápidos para ajustar:
                </p>
                <ol className="text-[11px] text-gray-600 space-y-2 list-decimal pl-4 font-medium leading-relaxed">
                  <li>Abra as <span className="font-bold">Configurações</span> do seu celular.</li>
                  <li>Acesse <span className="font-bold">Aplicativos</span> (ou Apps) e selecione <span className="font-bold">EletroRefrigeração</span> (ou o navegador Chrome se estiver usando por lá).</li>
                  <li>Clique em <span className="font-bold">Notificações</span>.</li>
                  <li>Certifique-se de que a opção <span className="font-bold">"Exibir notificações"</span> esteja totalmente ativada.</li>
                  <li>Ative a permissão de <span className="font-bold">"Notificações flutuantes"</span> ou <span className="font-bold">"Pop-up" / "Exibir no topo"</span> (isso permite sobrepor outros apps com um banner).</li>
                  <li>Na seção <span className="font-bold">Tela de Bloqueio</span>, marque <span className="font-bold">"Mostrar conteúdo"</span> ou <span className="font-bold">"Importante / Alta prioridade"</span>.</li>
                </ol>
              </div>

              {/* iOS Guide */}
              <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-3">
                <div className="flex items-center space-x-2">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold text-gray-800">🍎 iPhones / iPads (iOS)</h4>
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  No iOS, notificações de PWAs só funcionam se você instalar o aplicativo na tela inicial do aparelho. Veja como garantir os avisos na tela bloqueada:
                </p>
                <ol className="text-[11px] text-gray-600 space-y-2 list-decimal pl-4 font-medium leading-relaxed">
                  <li>No Safari, clique no botão de <span className="font-bold">Compartilhar</span> (ícone de seta para cima) e selecione <span className="font-bold">"Adicionar à Tela de Início"</span>.</li>
                  <li>Abra o aplicativo recém-instalado no seu menu de aplicativos.</li>
                  <li>Aceite a solicitação de permissão de notificações que aparecerá.</li>
                  <li>Para certificar-se, abra os <span className="font-bold">Ajustes</span> do iOS, vá em <span className="font-bold">Notificações</span>, procure por <span className="font-bold">EletroRefrigeração</span>.</li>
                  <li>Certifique-se de que os três alertas estejam marcados: <span className="font-bold">Tela Bloqueada</span>, <span className="font-bold">Central de Notificações</span> e <span className="font-bold">Banners</span>, além de <span className="font-bold">Sons</span>.</li>
                </ol>
              </div>
            </div>

            {/* PC/Mac Guide */}
            <div className="bg-amber-50/40 p-4 rounded-xl border border-amber-100 space-y-2">
              <div className="flex items-center space-x-2">
                <Laptop className="w-4 h-4 text-amber-700" />
                <h4 className="text-xs font-bold text-amber-900">💻 Computadores (Windows / macOS)</h4>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Para computadores de mesa ou notebooks, garanta que o navegador tenha permissão clicando no <span className="font-bold">ícone de cadeado</span> ao lado do endereço na barra de busca e definindo Notificações como <span className="font-bold">"Permitir"</span>. Além disso, verifique se o assistente de foco (Não Perturbe) do Windows ou Mac está desligado, pois ele bloqueia todos os avisos do sistema.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Custom Clear Logs Confirmation Modal */}
      {showClearLogsConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-3 text-amber-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-xs font-bold text-gray-900">Confirmar Limpeza</h3>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed">
              Deseja realmente limpar todos os logs de envio de mensagens? Essa ação irá esvaziar todo o histórico.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearLogsConfirm(false)}
                className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearLogs();
                  onShowNotification('Histórico de logs limpo com sucesso.', 'success');
                  setShowClearLogsConfirm(false);
                }}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Limpar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
