import React, { useState, useRef, useEffect } from 'react';
import { Company } from '../types';
import { 
  Building2, Save, Upload, Check, AlertCircle, Phone, 
  Mail, MapPin, Globe, Sparkles, FileText, Palette, ShieldCheck,
  Users, Clock, Lock, BookOpen, Zap, Activity
} from 'lucide-react';
import { formatCPFCNPJ, formatBRPhone } from '../utils';
import CompanyAdminPlaceholder from './CompanyAdminPlaceholder';
import TenantUsersManager from './TenantUsersManager';
import TenantRolesManager from './TenantRolesManager';
import TenantSecuritySettings from './TenantSecuritySettings';
import TenantAuditLogManager from './TenantAuditLogManager';

interface TenantCompanySettingsProps {
  company: Company;
  onUpdateCompany: (company: Company) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

const ADMIN_MENU_ITEMS = [
  { id: 'company_data', label: 'Dados da Empresa', icon: Building2 },
  { id: 'users', label: 'Usuários', icon: Users },
  { id: 'roles_permissions', label: 'Cargos e Permissões', icon: ShieldCheck },
  { id: 'work_schedule', label: 'Horários de Trabalho', icon: Clock },
  { id: 'security', label: 'Segurança', icon: Lock },
  { id: 'tech_library', label: 'Meu Acervo', icon: BookOpen },
  { id: 'integrations', label: 'Integrações', icon: Zap },
  { id: 'audit', label: 'Auditoria', icon: Activity },
];

const DEFAULT_LOGO_BASE64 =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+CiAgPHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIHJ4PSIxNSIgZmlsbD0iIzEwYjk4MSIvPgogIDxwYXRoIGQ9Ik0zMCAzNSBINTAgTTMwIDUwIEg3MCBNMzAgNjUgSDcwIE03MCAzMCBWNzUgTDU1IDcwIEw0MCA3NSBMMzAgNzAgVjMwIEg3MFoiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iNSIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPg==';

const COLOR_PRESETS = [
  { name: 'Esmeralda / Verde', primary: '#10b981', secondary: '#065f46' },
  { name: 'Azul Celeste', primary: '#0284c7', secondary: '#0f172a' },
  { name: 'Azul Real', primary: '#1e40af', secondary: '#1e293b' },
  { name: 'Roxo Imperial', primary: '#6d28d9', secondary: '#1e1b4b' },
  { name: 'Laranja Industrial', primary: '#ea580c', secondary: '#27272a' },
  { name: 'Safira Escura', primary: '#0f172a', secondary: '#38bdf8' }
];

export default function TenantCompanySettings({
  company,
  onUpdateCompany,
  onShowNotification
}: TenantCompanySettingsProps) {
  // Navigation sub-tab state
  const [activeAdminTab, setActiveAdminTab] = useState<string>('company_data');

  // Form state
  const [name, setName] = useState(company?.name || '');
  const [tradeName, setTradeName] = useState(company?.tradeName || company?.name || '');
  const [taxDocument, setTaxDocument] = useState(company?.document || '');
  const [stateRegistration, setStateRegistration] = useState(company?.stateRegistration || '');
  const [cityRegistration, setCityRegistration] = useState(company?.cityRegistration || '');
  const [phone, setPhone] = useState(company?.phone || '');
  const [phone2, setPhone2] = useState(company?.phone2 || '');
  const [email, setEmail] = useState(company?.email || '');
  const [website, setWebsite] = useState(company?.website || '');

  // Address
  const [postalCode, setPostalCode] = useState(company?.postalCode || '');
  const [address, setAddress] = useState(company?.address || '');
  const [number, setNumber] = useState(company?.number || '');
  const [neighborhood, setNeighborhood] = useState(company?.neighborhood || '');
  const [city, setCity] = useState(company?.city || '');
  const [state, setState] = useState(company?.state || '');

  // Branding & Configuration
  const [logoUrl, setLogoUrl] = useState(company?.logoUrl || DEFAULT_LOGO_BASE64);
  const [primaryColor, setPrimaryColor] = useState(company?.primaryColor || '#10b981');
  const [secondaryColor, setSecondaryColor] = useState(company?.secondaryColor || '#065f46');
  const [docStartNumber, setDocStartNumber] = useState<number>(company?.docStartNumber || 1001);
  const [sendCopyActive, setSendCopyActive] = useState(company?.sendCopyActive || false);
  const [copyPhones, setCopyPhones] = useState(company?.copyPhones || '');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync state if company prop changes
  useEffect(() => {
    if (company) {
      setName(company.name || '');
      setTradeName(company.tradeName || company.name || '');
      setTaxDocument(company.document || '');
      setStateRegistration(company.stateRegistration || '');
      setCityRegistration(company.cityRegistration || '');
      setPhone(company.phone || '');
      setPhone2(company.phone2 || '');
      setEmail(company.email || '');
      setWebsite(company.website || '');
      setPostalCode(company.postalCode || '');
      setAddress(company.address || '');
      setNumber(company.number || '');
      setNeighborhood(company.neighborhood || '');
      setCity(company.city || '');
      setState(company.state || '');
      setLogoUrl(company.logoUrl || DEFAULT_LOGO_BASE64);
      setPrimaryColor(company.primaryColor || '#10b981');
      setSecondaryColor(company.secondaryColor || '#065f46');
      setDocStartNumber(company.docStartNumber || 1001);
      setSendCopyActive(company.sendCopyActive || false);
      setCopyPhones(company.copyPhones || '');
    }
  }, [company]);

  // Handle Logo Upload & Convert/Resize via Canvas
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const TARGET_WIDTH = 280;
        const TARGET_HEIGHT = 140;

        const canvas = document.createElement('canvas');
        canvas.width = TARGET_WIDTH;
        canvas.height = TARGET_HEIGHT;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

          const imgWidth = img.width;
          const imgHeight = img.height;
          const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
          const imgRatio = imgWidth / imgHeight;

          let renderWidth = TARGET_WIDTH;
          let renderHeight = TARGET_HEIGHT;
          let dx = 0;
          let dy = 0;

          if (imgRatio > targetRatio) {
            renderHeight = TARGET_WIDTH / imgRatio;
            dy = (TARGET_HEIGHT - renderHeight) / 2;
          } else {
            renderWidth = TARGET_HEIGHT * imgRatio;
            dx = (TARGET_WIDTH - renderWidth) / 2;
          }

          ctx.drawImage(img, dx, dy, renderWidth, renderHeight);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setLogoUrl(compressedDataUrl);
          onShowNotification('Logo ajustada com sucesso!', 'success');
        } else {
          setLogoUrl(event.target?.result as string);
          onShowNotification('Logo importada!', 'success');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !taxDocument || !phone) {
      onShowNotification('Preencha os campos obrigatórios (Razão Social, CNPJ e Telefone).', 'error');
      return;
    }

    const fullAddress = [address, number, neighborhood, city, state].filter(Boolean).join(', ') || address;

    const updatedCompany: Company = {
      ...company,
      name,
      tradeName: tradeName || name,
      document: taxDocument,
      stateRegistration,
      cityRegistration,
      phone,
      phone2,
      email,
      website,
      postalCode,
      address: fullAddress,
      number,
      neighborhood,
      city,
      state,
      logoUrl,
      primaryColor,
      secondaryColor,
      docStartNumber,
      sendCopyActive,
      copyPhones
    };

    onUpdateCompany(updatedCompany);
    onShowNotification(`Configurações da empresa "${name}" salvas com sucesso!`, 'success');
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8 max-w-5xl mx-auto">
      {/* NAVEGAÇÃO DE MENU ADMINISTRATIVO DA EMPRESA */}
      <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-2 shadow-xl overflow-x-auto scrollbar-none">
        <div className="flex items-center space-x-1 min-w-max">
          {ADMIN_MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeAdminTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveAdminTab(item.id)}
                className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 border border-emerald-400/30 scale-[1.01]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DISPATCHER DAS TELAS DO MENU ADMINISTRATIVO */}
      {activeAdminTab === 'company_data' && (
        <>
          {/* HEADER BANNER */}
          <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Dados da Empresa
                  </span>
                  {(company.isPartner || company.licenseType === 'partner') && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400" /> Empresa Parceira Credenciada
                    </span>
                  )}
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight mt-1">
                  {name || 'Minha Empresa'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Gerencie a identidade visual, dados fiscais, logotipo e informações de contato impressas nos recibos e ordens de serviço.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleSubmit}
                  className="inline-flex items-center space-x-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black px-6 py-3 rounded-2xl text-xs shadow-lg shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                >
                  <Save className="w-4 h-4 stroke-[2.5px]" />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* LOGO E IDENTIDADE VISUAL */}
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
              <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
                <Palette className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Logotipo & Identidade Visual</h3>
                  <p className="text-xs text-slate-400">Esta marca será impressa no cabeçalho dos comprovantes e PDFs gerados.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                {/* Logo Preview */}
                <div className="flex flex-col items-center justify-center p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-3">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Logotipo Atual</span>
                  <div className="w-48 h-24 bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-center overflow-hidden shadow-inner">
                    <img
                      src={logoUrl || DEFAULT_LOGO_BASE64}
                      alt="Logo"
                      className="max-w-full max-h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold rounded-xl border border-slate-700 transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Alterar Imagem</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </div>

                {/* Colors Preset Picker */}
                <div className="md:col-span-2 space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Paleta de Cores de Destaque
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {COLOR_PRESETS.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setPrimaryColor(p.primary);
                            setSecondaryColor(p.secondary);
                          }}
                          className={`p-2.5 rounded-xl border text-left flex items-center space-x-2.5 transition-all cursor-pointer ${
                            primaryColor === p.primary
                              ? 'bg-emerald-500/10 border-emerald-400 ring-2 ring-emerald-400/20'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex -space-x-1">
                            <div className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: p.primary }} />
                            <div className="w-4 h-4 rounded-full border border-white/20" style={{ backgroundColor: p.secondary }} />
                          </div>
                          <span className="text-xs font-bold text-slate-200 truncate">{p.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Cor Primária (Hex)
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                        />
                        <input
                          type="text"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Cor Secundária (Hex)
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="color"
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                        />
                        <input
                          type="text"
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* IDENTIFICAÇÃO E DADOS FISCAIS */}
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
              <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
                <Building2 className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Identificação & Dados Cadastrais</h3>
                  <p className="text-xs text-slate-400">Dados da pessoa jurídica ou física para identificação em comprovantes.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Razão Social / Nome Completo <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Eletro Refrigeração Ltda"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Nome Fantasia
                  </label>
                  <input
                    type="text"
                    value={tradeName}
                    onChange={(e) => setTradeName(e.target.value)}
                    placeholder="Ex: Eletro Refrigeração"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    CNPJ / CPF <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={taxDocument}
                    onChange={(e) => setTaxDocument(formatCPFCNPJ(e.target.value))}
                    placeholder="00.000.000/0001-00"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Inscrição Estadual (IE)
                  </label>
                  <input
                    type="text"
                    value={stateRegistration}
                    onChange={(e) => setStateRegistration(e.target.value)}
                    placeholder="Isento ou código IE"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Inscrição Municipal (IM)
                  </label>
                  <input
                    type="text"
                    value={cityRegistration}
                    onChange={(e) => setCityRegistration(e.target.value)}
                    placeholder="Código IM municipal"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* CONTATO E ENDEREÇO */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Contatos */}
              <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
                  <Phone className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-extrabold text-white">Contatos Comerciais</h3>
                    <p className="text-xs text-slate-400">Canais diretos de atendimento ao cliente.</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Telefone Principal (WhatsApp) <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(formatBRPhone(e.target.value))}
                      placeholder="+55 (62) 99999-9999"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Telefone Secundário / Fixo
                    </label>
                    <input
                      type="tel"
                      value={phone2}
                      onChange={(e) => setPhone2(formatBRPhone(e.target.value))}
                      placeholder="+55 (62) 3333-3333"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      E-mail Oficial da Empresa
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contato@mmeletro.com.br"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Website / Link Comercial
                    </label>
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://mmeletrorefrigeracao.com.br"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Endereço */}
              <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
                <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
                  <MapPin className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-extrabold text-white">Endereço Comercial</h3>
                    <p className="text-xs text-slate-400">Sede física exibida nos documentos.</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        CEP
                      </label>
                      <input
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="74000-000"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Cidade / UF
                      </label>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Goiânia"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <input
                          type="text"
                          value={state}
                          onChange={(e) => setState(e.target.value.toUpperCase())}
                          placeholder="GO"
                          maxLength={2}
                          className="w-16 bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs text-center font-bold text-white uppercase focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Logradouro / Rua
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Av. T-9, Setor Bueno"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Número
                      </label>
                      <input
                        type="text"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="1502"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="Setor Bueno"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* NUMERAÇÃO & AUTOMAÇÕES */}
            <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-6 space-y-5 shadow-xl">
              <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
                <FileText className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Numeração e Envio de Cópias</h3>
                  <p className="text-xs text-slate-400">Ajustes operacionais dos recibos e notificações.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Número de Início dos Recibos / OS
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={docStartNumber}
                    onChange={(e) => setDocStartNumber(parseInt(e.target.value) || 1001)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Os novos documentos começarão a ser sequenciados a partir deste número.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="flex items-center space-x-3 cursor-pointer pt-2">
                    <input
                      type="checkbox"
                      checked={sendCopyActive}
                      onChange={(e) => setSendCopyActive(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-800 focus:ring-emerald-500"
                    />
                    <span className="text-xs font-bold text-slate-200">
                      Enviar Cópia para WhatsApp da Empresa ao Emitir Recibo
                    </span>
                  </label>

                  {sendCopyActive && (
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Telefones para Receber Cópia (separados por vírgula)
                      </label>
                      <input
                        type="text"
                        value={copyPhones}
                        onChange={(e) => setCopyPhones(e.target.value)}
                        placeholder="62999999999, 62988888888"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* BOTTOM SAVE BUTTON */}
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center space-x-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black px-8 py-3.5 rounded-2xl text-xs shadow-xl shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
              >
                <Save className="w-4 h-4 stroke-[2.5px]" />
                <span>Salvar Configurações da Empresa</span>
              </button>
            </div>
          </form>
        </>
      )}

      {activeAdminTab === 'users' && (
        <TenantUsersManager
          companyId={company.id}
          companyName={company.name}
          onShowNotification={onShowNotification}
        />
      )}

      {activeAdminTab === 'roles_permissions' && (
        <TenantRolesManager
          companyId={company.id}
          companyName={company.name}
          onShowNotification={onShowNotification}
        />
      )}

      {activeAdminTab === 'work_schedule' && (
        <CompanyAdminPlaceholder
          title="Horários de Trabalho"
          description="Configuração da jornada de trabalho, escalas de atendimento de técnicos, turnos e expediente da empresa."
          icon={Clock}
          buttonText="Novo Horário"
        />
      )}

      {activeAdminTab === 'security' && (
        <TenantSecuritySettings
          companyId={company.id}
          companyName={company.name}
          onShowNotification={onShowNotification}
        />
      )}

      {activeAdminTab === 'tech_library' && (
        <CompanyAdminPlaceholder
          title="Meu Acervo"
          description="Acervo de manuais de serviço, esquemas elétricos, guias de manutenção e catálogos técnicos."
          icon={BookOpen}
          buttonText="Novo Documento"
        />
      )}

      {activeAdminTab === 'integrations' && (
        <CompanyAdminPlaceholder
          title="Integrações"
          description="Gerenciamento de conexões externas, APIs de pagamento, emissão de NFe, mensagens e Webhooks."
          icon={Zap}
          buttonText="Nova Integração"
        />
      )}

      {activeAdminTab === 'audit' && (
        <TenantAuditLogManager
          companyId={company.id}
          companyName={company.name}
          onShowNotification={onShowNotification}
        />
      )}
    </div>
  );
}
