import React, { useState, useEffect } from 'react';
import { 
  X, MapPin, Navigation, Copy, Check, ExternalLink, 
  Map, AlertCircle, RefreshCw, Compass, ArrowRight
} from 'lucide-react';
import { getFallbackAddress } from '../utils';

interface NavigationModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  address: string;
}

export default function NavigationModal({ isOpen, onClose, clientName, address }: NavigationModalProps) {
  const [editableAddress, setEditableAddress] = useState(address);
  const [copiedText, setCopiedText] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);

  // Sync state with prop when modal opens
  useEffect(() => {
    if (isOpen) {
      setEditableAddress(address);
      
      // Basic mobile device detection
      const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
      if (/android|ipad|iphone|ipod/i.test(userAgent.toLowerCase())) {
        setIsMobileDevice(true);
      }
    }
  }, [isOpen, address]);

  if (!isOpen) return null;

  const fallbackAddressNoNumber = getFallbackAddress(address);

  // Custom regex to extract street + neighborhood cleanly
  const getStreetAndNeighborhood = (addr: string): string => {
    if (!addr) return '';
    let cleaned = addr;
    // Remove Qd, Lt, Quadra, Lote and numbers
    cleaned = cleaned.replace(/(?:,\s*|\s+)(?:qd\.?|q\.|quadra)\s*\d+[a-zA-Z]?/ig, '');
    cleaned = cleaned.replace(/(?:,\s*|\s+)(?:lt\.?|l\.|lote)\s*\d+[a-zA-Z]?/ig, '');
    cleaned = cleaned.replace(/(?:,\s*|\s+)(?:nº|no\.|num\.|número|numero|n\s+)\s*\d+[a-zA-Z]?/ig, '');
    cleaned = cleaned.replace(/(?:,\s*)(\d+)(?=\s|,|$)/g, '');
    
    const parts = cleaned.split(/[,-]/).map(p => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const filtered = parts.filter(p => !/\b[A-Z]{2}\b/.test(p) && !/\d{5}-\d{3}/.test(p));
      if (filtered.length >= 2) {
        return `${filtered[0]}, ${filtered[1]}`;
      }
      if (filtered.length >= 1) return filtered[0];
    }
    return cleaned;
  };

  const streetAndBairro = getStreetAndNeighborhood(address);

  // Generates URLs dynamically based on the CURRENT editableAddress state
  const getGoogleMapsDirUrl = (addr: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`;
  const getGoogleMapsSearchUrl = (addr: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
  const getWazeUrl = (addr: string) => `https://waze.com/ul?q=${encodeURIComponent(addr)}&navigate=yes`;
  
  // Native deep links (fluid on mobile as they directly boot the respective native app)
  const getGoogleMapsNativeIntent = (addr: string) => `google.navigation:q=${encodeURIComponent(addr)}`;
  const getWazeNativeIntent = (addr: string) => `waze://?q=${encodeURIComponent(addr)}&navigate=yes`;
  const getAppleMapsNativeIntent = (addr: string) => `maps://?q=${encodeURIComponent(addr)}`;

  const currentGoogleMapsDir = getGoogleMapsDirUrl(editableAddress);
  const currentGoogleMapsSearch = getGoogleMapsSearchUrl(editableAddress);
  const currentWazeDir = getWazeUrl(editableAddress);

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch (err) {
      console.error('Falha ao copiar:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" id="nav-modal-container">
      <div 
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[95vh] animate-scale-up"
        id="nav-modal-content"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 text-white px-6 py-5 flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-white/10 rounded-xl">
              <Navigation className="w-5 h-5 rotate-45 text-white animate-pulse" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg leading-tight tracking-tight">Navegação Inteligente</h3>
              <p className="text-xs text-indigo-100/90 mt-0.5 font-medium">Selecione o aplicativo de GPS para traçar a rota</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 hover:bg-white/15 rounded-full transition-all cursor-pointer active:scale-95"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Client & Original Address Card */}
          <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cliente</span>
              <span className="text-[10px] font-bold bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full uppercase">OS / Atendimento</span>
            </div>
            <div className="font-extrabold text-slate-800 text-base">{clientName}</div>
            
            <div className="pt-2.5 border-t border-slate-200/60 space-y-2">
              <div className="text-xs font-semibold text-slate-400">Endereço de Cadastro:</div>
              <div className="text-xs text-slate-600 font-semibold bg-white p-2.5 rounded-xl border border-slate-100 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{address}</span>
              </div>
            </div>
          </div>

          {/* Interactive Address Editor & Auto-simplifier */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-indigo-500" />
                Ajustar Endereço para Navegação (GPS)
              </label>
              <button
                type="button"
                onClick={() => setEditableAddress(address)}
                className="text-[9px] font-extrabold text-slate-400 hover:text-indigo-600 flex items-center gap-1 transition-all"
                title="Restaurar endereço original de cadastro"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                <span>Restaurar</span>
              </button>
            </div>

            {/* Quick Simplification Pills */}
            <div className="flex flex-wrap gap-1.5">
              {streetAndBairro && streetAndBairro !== address && (
                <button
                  type="button"
                  onClick={() => setEditableAddress(streetAndBairro)}
                  className="text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-2.5 py-1 rounded-full transition-colors border border-indigo-100/40 cursor-pointer"
                >
                  📍 Apenas Rua e Bairro
                </button>
              )}
              {fallbackAddressNoNumber && fallbackAddressNoNumber !== address && (
                <button
                  type="button"
                  onClick={() => setEditableAddress(fallbackAddressNoNumber)}
                  className="text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full transition-colors border border-amber-100/40 cursor-pointer"
                >
                  ⚠️ Sem Número/Lote
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditableAddress(address)}
                className="text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full transition-colors cursor-pointer"
              >
                📋 Endereço Original
              </button>
            </div>

            {/* Editable Text Area with Large Touch Surface */}
            <div className="relative">
              <textarea
                value={editableAddress}
                onChange={(e) => setEditableAddress(e.target.value)}
                rows={3}
                placeholder="Insira ou edite o endereço para abrir no GPS..."
                className="w-full bg-slate-50 border-2 border-slate-200/80 rounded-2xl px-4 py-3 text-xs font-bold text-slate-700 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all leading-relaxed"
              />
              <div className="absolute bottom-2.5 right-2.5 text-[9px] text-slate-400 font-extrabold uppercase bg-white px-2 py-0.5 rounded border border-slate-100">
                Editável
              </div>
            </div>
          </div>

          {/* Quick Warning / Helper Tip */}
          <div className="bg-amber-50/80 rounded-2xl p-3 border border-amber-100 flex gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 leading-relaxed font-semibold">
              <p className="font-extrabold text-amber-900 mb-0.5">Dica de Rota:</p>
              Muitos números ou quadras/lotes específicos confundem os aplicativos de GPS no Brasil. Se a rota falhar, use o botão <strong className="text-indigo-700">"Apenas Rua e Bairro"</strong> acima para chegar até a rua correta, localizando o número visualmente ao chegar.
            </div>
          </div>

          {/* NAVIGATION ACTION GRID (Tappable and huge) */}
          <div className="space-y-3">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Iniciar Navegação GPS</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Google Maps Direct App Navigation */}
              <a
                href={isMobileDevice ? getGoogleMapsNativeIntent(editableAddress) : currentGoogleMapsDir}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-4 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-white/10 rounded-lg">
                    <Navigation className="w-5 h-5 rotate-45 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="font-extrabold text-sm leading-tight">Google Rota</div>
                    <div className="text-[10px] text-blue-100 font-semibold">Navegação GPS no App</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-200" />
              </a>

              {/* Waze Direct App Navigation */}
              <a
                href={isMobileDevice ? getWazeNativeIntent(editableAddress) : currentWazeDir}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-4 py-4 bg-cyan-500 hover:bg-cyan-600 text-white rounded-2xl shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-white/10 rounded-lg">
                    <Map className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="font-extrabold text-sm leading-tight">Waze Rota</div>
                    <div className="text-[10px] text-cyan-50 font-semibold">Iniciar Rota no Waze</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-cyan-100" />
              </a>

              {/* Apple Maps Link - Shown as secondary or alternative */}
              {isMobileDevice && (
                <a
                  href={getAppleMapsNativeIntent(editableAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sm:col-span-2 flex items-center justify-between gap-3 px-4 py-3.5 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Compass className="w-4 h-4 text-teal-400" />
                    <span className="font-bold text-xs">Abrir no Mapas da Apple (iOS)</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </a>
              )}
            </div>

            {/* Alternative Actions: Search and Copy */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={currentGoogleMapsSearch}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-3 py-3 border-2 border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-600 rounded-xl text-xs font-extrabold transition-all cursor-pointer bg-white"
              >
                <ExternalLink className="w-4 h-4 text-slate-400" />
                <span>Apenas Buscar</span>
              </a>

              <button
                type="button"
                onClick={() => copyToClipboard(editableAddress)}
                className="flex items-center justify-center gap-2 px-3 py-3 border-2 border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-800 rounded-xl text-xs font-extrabold transition-all cursor-pointer bg-white"
              >
                {copiedText ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span className="text-emerald-600 font-black">Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-400" />
                    <span>Copiar Endereço</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs rounded-xl transition-all cursor-pointer active:scale-95"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
