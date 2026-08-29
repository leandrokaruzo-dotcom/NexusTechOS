import React, { useState, useRef } from 'react';
import { 
  Palette, Image as ImageIcon, Shield, Smartphone, Globe, 
  Sparkles, Layers, Sliders, Check, Copy, RefreshCw, Eye, Info, Type, Upload, RotateCcw, Trash2
} from 'lucide-react';
import { PlatformBrand } from '../core/brand/PlatformBrand';
import { NexusTechLogo } from './NexusTechLogo';

interface PlatformBrandingCenterProps {
  onShowNotification?: (message: string, type: 'success' | 'error' | 'info') => void;
  onNavigate?: (viewId: string) => void;
}

export default function PlatformBrandingCenter({ onShowNotification, onNavigate }: PlatformBrandingCenterProps) {
  const [brandConfig, setBrandConfig] = useState(PlatformBrand.get());
  const [activeTab, setActiveTab] = useState<'overview' | 'assets' | 'palette' | 'pwa_android'>('overview');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const copyToken = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    onShowNotification?.(`${label} copiado para a área de transferência!`, 'success');
  };

  const handleResetBrand = () => {
    const updated = PlatformBrand.resetToDefault();
    setBrandConfig(updated);
    onShowNotification?.('Logo e favicon restaurados para os arquivos padrão da plataforma!', 'info');
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onShowNotification?.('Por favor, selecione um arquivo de imagem válido (PNG, JPG, SVG ou WEBP).', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Url = event.target?.result as string;
      if (base64Url) {
        const updated = PlatformBrand.updateConfig({ 
          logoUrl: base64Url,
          iconUrl: base64Url,
          faviconUrl: base64Url,
          splashUrl: base64Url
        });
        setBrandConfig(updated);
        onShowNotification?.('Logo e Favicon oficiais do NexusTech OS atualizados em toda a plataforma!', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6 text-slate-100 pb-12">
      {/* Header Banner */}
      <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-500 p-0.5 shadow-xl shadow-indigo-500/20 shrink-0">
              <div className="w-full h-full bg-[#0a0d14] rounded-[14px] flex items-center justify-center">
                <Palette className="w-7 h-7 text-cyan-400" />
              </div>
            </div>

            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-xl font-black text-white tracking-tight">Platform Branding</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  BUILD C-03
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-1">
                Gerenciamento Central da Identidade Visual Institucional do NexusTech OS
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onShowNotification?.('Arquitetura de Branding sincronizada com PlatformBrand.', 'info')}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              <span>Sincronizar Brand</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-1 border-b border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Visão Geral & Token</span>
        </button>

        <button
          onClick={() => setActiveTab('assets')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'assets'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>Ativos Visuais & Logos</span>
        </button>

        <button
          onClick={() => setActiveTab('palette')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'palette'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Paleta Institucional</span>
        </button>

        <button
          onClick={() => setActiveTab('pwa_android')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            activeTab === 'pwa_android'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>PWA & Android App</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Identity Metadata Box */}
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Shield className="w-4 h-4 text-indigo-400" />
                <span>Identidade Institucional da Plataforma</span>
              </h3>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                SaaS Central
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Nome Oficial:</span>
                <span className="font-bold text-white font-mono">{brandConfig.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Nome Curto:</span>
                <span className="font-bold text-white font-mono">{brandConfig.shortName}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Subtítulo / Tagline:</span>
                <span className="font-medium text-slate-200">{brandConfig.tagline}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Versão da Plataforma:</span>
                <span className="font-bold text-indigo-400 font-mono">{brandConfig.version} ({brandConfig.build})</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-800">
                <span className="text-slate-400">Isolamento Tenant x SaaS:</span>
                <span className="font-bold text-emerald-400">100% Garantido</span>
              </div>
            </div>
          </div>

          {/* Realtime Live Logo Preview Box */}
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Eye className="w-4 h-4 text-cyan-400" />
                  <span>Preview Oficial do Logotipo</span>
                </h3>
                
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleLogoFileUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleResetBrand}
                    title="Restaurar logo e favicon para os arquivos padrão de fábrica"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer border border-slate-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                    <span>Restaurar</span>
                  </button>

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer shadow-md shadow-indigo-600/20"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Substituir Logo & Favicon</span>
                  </button>
                </div>
              </div>

              <p className="text-xs text-slate-400 mb-4">
                Exibição do arquivo oficial exclusivo da plataforma NexusTech OS
              </p>

              <div className="bg-[#07090e] border border-slate-800 rounded-xl p-6 flex items-center justify-center min-h-[120px]">
                <NexusTechLogo size="lg" variant="full" showTagline={true} />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="truncate max-w-[220px]">Arquivo: <strong className="text-white font-mono">{brandConfig.logoUrl}</strong></span>
              <button 
                onClick={() => copyToken(brandConfig.logoUrl, 'Caminho do Logo')} 
                className="text-cyan-400 hover:underline flex items-center space-x-1 shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>Copiar Path</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ASSETS */}
      {activeTab === 'assets' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Asset 1: Official Logo */}
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">Logo Oficial (SaaS)</h4>
              <span className="text-[10px] font-mono text-cyan-400">Master Asset</span>
            </div>
            <div className="bg-[#06080d] border border-slate-800/80 rounded-xl p-4 flex items-center justify-center h-28">
              <img src={brandConfig.logoUrl} alt="Logo" className="max-h-20 object-contain" />
            </div>
            <p className="text-[11px] text-slate-400 font-mono truncate">{brandConfig.logoUrl}</p>
          </div>

          {/* Asset 2: Vector Icon */}
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">Ícone Vetorial (Favicon)</h4>
              <span className="text-[10px] font-mono text-cyan-400">SVG Asset</span>
            </div>
            <div className="bg-[#06080d] border border-slate-800/80 rounded-xl p-4 flex items-center justify-center h-28">
              <NexusTechLogo size="lg" variant="icon" />
            </div>
            <p className="text-[11px] text-slate-400 font-mono truncate">{brandConfig.iconUrl}</p>
          </div>

          {/* Asset 3: PWA & Android Splash */}
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">Splash Screen / Loading</h4>
              <span className="text-[10px] font-mono text-cyan-400">Mobile Splash</span>
            </div>
            <div className="bg-[#06080d] border border-slate-800/80 rounded-xl p-4 flex items-center justify-center h-28">
              <NexusTechLogo size="md" variant="compact" />
            </div>
            <p className="text-[11px] text-slate-400 font-mono truncate">{brandConfig.splashUrl}</p>
          </div>
        </div>
      )}

      {/* TAB 3: PALETTE */}
      {activeTab === 'palette' && (
        <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-6 space-y-6">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <Palette className="w-4 h-4 text-cyan-400" />
            <span>Paleta Institucional Oficial da Plataforma</span>
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <div className="w-full h-10 rounded-lg bg-[#082a45] border border-slate-700" />
              <p className="text-xs font-bold text-white">Primary Navy</p>
              <p className="text-[11px] font-mono text-slate-400">{brandConfig.palette.primary}</p>
            </div>

            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <div className="w-full h-10 rounded-lg bg-[#00c2ff] border border-slate-700" />
              <p className="text-xs font-bold text-white">Secondary Cyan</p>
              <p className="text-[11px] font-mono text-slate-400">{brandConfig.palette.secondary}</p>
            </div>

            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <div className="w-full h-10 rounded-lg bg-[#38bdf8] border border-slate-700" />
              <p className="text-xs font-bold text-white">Accent Sky</p>
              <p className="text-[11px] font-mono text-slate-400">{brandConfig.palette.accent}</p>
            </div>

            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <div className="w-full h-10 rounded-lg bg-[#07090e] border border-slate-700" />
              <p className="text-xs font-bold text-white">Background Dark</p>
              <p className="text-[11px] font-mono text-slate-400">{brandConfig.palette.bgDark}</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PWA & ANDROID */}
      {activeTab === 'pwa_android' && (
        <div className="bg-[#0e131d] border border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span>Configurações PWA e Android APK</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <span className="text-slate-400">Package Name (Android):</span>
              <p className="font-mono font-bold text-indigo-400">{brandConfig.android.packageName}</p>
            </div>
            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <span className="text-slate-400">App Name:</span>
              <p className="font-mono font-bold text-white">{brandConfig.android.appName}</p>
            </div>
            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <span className="text-slate-400">URL Scheme:</span>
              <p className="font-mono font-bold text-emerald-400">{brandConfig.android.scheme}://</p>
            </div>
            <div className="bg-[#07090e] border border-slate-800 p-4 rounded-xl space-y-2">
              <span className="text-slate-400">Version Code:</span>
              <p className="font-mono font-bold text-cyan-400">{brandConfig.android.versionCode}</p>
            </div>
          </div>
        </div>
      )}

      {/* Architecture Notice Footer */}
      <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-4 text-xs text-indigo-200 flex items-start space-x-3">
        <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-white">Arquitetura PlatformBrand Preparada</p>
          <p className="text-slate-300 leading-relaxed">
            No Build C-03, a arquitetura do PlatformBrand foi completamente isolada da marca dos Tenants. O Platform Brand Manager está pronto para permitir futuramente a alteração dinâmica de logos, favicons, cores e splash sem necessidade de alterar o código da plataforma.
          </p>
        </div>
      </div>
    </div>
  );
}
