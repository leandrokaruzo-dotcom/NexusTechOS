import React, { useState, useEffect, useRef } from 'react';
import { Client, Receipt, TechnicalVisit, Company } from '../types';
import { Tag, Printer, Search, RefreshCw, Layers, CheckSquare, ShieldCheck, QrCode, Sparkles, Smartphone, Settings, Info, ArrowRight, Eye, X } from 'lucide-react';
import { getCompanyLogoUrl } from '../helpers/appHelpers';

function extractBrand(text: string): string {
  if (!text) return '';
  const brands = ['Brastemp', 'Consul', 'Electrolux', 'Samsung', 'LG', 'Midea', 'Gree', 'Springer', 'Carrier', 'Esmaltec', 'Dako', 'Atlas', 'Continental', 'Panasonic', 'Philco', 'Mondial', 'Arno'];
  const lower = text.toLowerCase();
  for (const b of brands) {
    if (lower.includes(b.toLowerCase())) {
      return b;
    }
  }
  return '';
}

interface LabelGeneratorProps {
  receipts: Receipt[];
  clients: Client[];
  visits: TechnicalVisit[];
  companies: Company[];
  activeCompanyId: string;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

type LabelModel = 'identification' | 'maintenance' | 'ready' | 'cable' | 'warranty_seal' | 'qrcode_only' | 'premium_os';

export default function LabelGenerator({
  receipts,
  clients,
  visits,
  companies,
  activeCompanyId,
  onShowNotification,
}: LabelGeneratorProps) {
  // Label custom fields
  const [selectedModel, setSelectedModel] = useState<LabelModel>('premium_os');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [equipment, setEquipment] = useState('');
  const [brand, setBrand] = useState('');
  const [modelName, setModelName] = useState('');
  const [osNumber, setOsNumber] = useState('');
  const [entryDate, setEntryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [customText, setCustomText] = useState('Garantia de 90 dias');
  const [activeMobileTab, setActiveMobileTab] = useState<'form' | 'preview'>('form');
  
  // Searching / auto-fill helpers
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
  const companyLogoUrl = getCompanyLogoUrl(activeCompany);

  // Set defaults or auto-fill when component mounts or activeCompany changes
  useEffect(() => {
    setEntryDate(new Date().toISOString().split('T')[0]);

    // Check for pending label generation redirect
    const pendingOSNum = localStorage.getItem('multirecibo_pending_label_os');
    if (pendingOSNum) {
      localStorage.removeItem('multirecibo_pending_label_os');
      const foundOS = receipts.find(r => r.receiptNumber === pendingOSNum && r.type === 'budget');
      if (foundOS) {
        const client = clients.find(c => c.id === foundOS.clientId);
        setClientName(client ? client.name : '');
        setClientPhone(client ? client.phone : '');
        setEquipment(foundOS.equipment || '');
        setBrand(extractBrand(foundOS.equipment || ''));
        setModelName('');
        setOsNumber(foundOS.receiptNumber);
        setEntryDate(foundOS.date);
        setNotes(foundOS.defect || '');
        onShowNotification(`Dados da OS ${foundOS.receiptNumber} carregados para impressão!`, 'success');
      }
    }
  }, [activeCompanyId, receipts, clients]);

  // Filter OS (type === 'budget') and visits
  const activeOSs = receipts.filter(r => r.companyId === activeCompanyId && r.type === 'budget' && !r.deleted);

  // Filter results based on search query (by OS number, client name, or equipment)
  const filteredSearchResults = searchQuery.trim() === '' ? [] : activeOSs.filter(os => {
    const client = clients.find(c => c.id === os.clientId);
    const cName = client && client.name ? client.name.toLowerCase() : '';
    const osNum = os.receiptNumber ? os.receiptNumber.toLowerCase() : '';
    const equip = (os.equipment || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    return osNum.includes(query) || cName.includes(query) || equip.includes(query);
  }).slice(0, 5);

  const handleSelectOS = (os: Receipt) => {
    const client = clients.find(c => c.id === os.clientId);
    setClientName(client ? client.name : '');
    setClientPhone(client ? client.phone : '');
    setEquipment(os.equipment || '');
    setBrand(extractBrand(os.equipment || ''));
    setModelName('');
    setOsNumber(os.receiptNumber);
    setEntryDate(os.date);
    setNotes(os.defect || '');
    setSearchQuery('');
    setShowSearchResults(false);
    onShowNotification(`Dados da OS ${os.receiptNumber} importados com sucesso!`, 'success');
  };

  const handleClearFields = () => {
    setClientName('');
    setClientPhone('');
    setEquipment('');
    setBrand('');
    setModelName('');
    setOsNumber('');
    setEntryDate(new Date().toISOString().split('T')[0]);
    setNotes('');
    setCustomText('Garantia de 90 dias');
    onShowNotification('Campos limpos. Você pode preencher manualmente.', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  // Generate QR Code URL
  // QR data contains key info for scanning
  const qrData = `OS:${osNumber || '0000'}|Cli:${clientName || 'N/A'}|Tel:${clientPhone || 'N/A'}|Equip:${equipment || 'N/A'}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrData)}`;

  return (
    <div id="label-generator-container" className="p-4 md:p-8 pb-36 lg:pb-8 space-y-8 max-w-7xl mx-auto dark:text-zinc-100 print:p-0 print:m-0 print:bg-white">
      {/* Styles for print output */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }
          /* Hide everything except the print-target */
          header, footer, aside, nav, button, .no-print, #sidebar, #header, .print\\:hidden {
            display: none !important;
          }
          #label-generator-container {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }
          .print-label-wrapper {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-label-card {
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 12px !important;
            background: white !important;
            color: black !important;
            page-break-inside: avoid;
            page-break-after: always;
          }
          
          /* Screen preview responsiveness */
          @media screen and (max-width: 520px) {
            .print-label-wrapper {
              padding: 12px 6px !important;
              min-h-[380px] !important;
            }
            .print-label-card {
              max-width: calc(100vw - 28px) !important;
              transform-origin: center center;
              scale: 0.82;
            }
          }
          @media screen and (min-width: 521px) and (max-width: 640px) {
            .print-label-card {
              scale: 0.92;
            }
          }
          
          /* Model-specific printable dimensions on thermal label printers */
          ${selectedModel === 'identification' ? `
            @page { size: 70mm 40mm; margin: 0; }
            .print-label-card { width: 70mm; height: 40mm; }
          ` : selectedModel === 'maintenance' ? `
            @page { size: 80mm 50mm; margin: 0; }
            .print-label-card { width: 80mm; height: 50mm; }
          ` : selectedModel === 'ready' ? `
            @page { size: 80mm 50mm; margin: 0; }
            .print-label-card { width: 80mm; height: 50mm; }
          ` : selectedModel === 'cable' ? `
            @page { size: 100mm 30mm; margin: 0; }
            .print-label-card { width: 100mm; height: 30mm; }
          ` : selectedModel === 'warranty_seal' ? `
            @page { size: 60mm 30mm; margin: 0; }
            .print-label-card { width: 60mm; height: 30mm; }
          ` : selectedModel === 'qrcode_only' ? `
            @page { size: 40mm 40mm; margin: 0; }
            .print-label-card { width: 40mm; height: 40mm; }
          ` : `
            @page { size: 100mm 80mm; margin: 0; }
            .print-label-card { width: 100mm; height: 80mm; }
          `}
        }
      `}</style>

      {/* Screen Title Block */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
        <div className="flex items-start space-x-4">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400">
            <Tag className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-gray-900 dark:text-zinc-50">Gerador de Etiquetas Profissionais</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-1 max-w-xl">
              Crie, preencha e imprima etiquetas de identificação, manutenção, lacres e garantia em alta definição para a 
              <strong className="text-indigo-600 dark:text-indigo-400"> {activeCompany?.tradeName || activeCompany?.name || 'sua empresa'}</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            id="btn-clear-fields"
            onClick={handleClearFields}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-transparent hover:border-slate-300/40"
          >
            Limpar Campos
          </button>
          <button
            id="btn-trigger-print"
            onClick={handlePrint}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer shadow-sm shadow-indigo-600/10 active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Etiqueta</span>
          </button>
        </div>
      </div>

      {/* Mobile Tab Selector */}
      <div className="no-print lg:hidden flex p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-xl border border-slate-200/50 dark:border-zinc-800/60 shadow-xs">
        <button
          onClick={() => setActiveMobileTab('form')}
          className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-2 ${
            activeMobileTab === 'form'
              ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Preencher Dados</span>
        </button>
        <button
          onClick={() => setActiveMobileTab('preview')}
          className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center space-x-2 ${
            activeMobileTab === 'preview'
              ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-gray-500 dark:text-zinc-400 hover:text-gray-700 dark:hover:text-zinc-200'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>Visualizar Etiqueta</span>
        </button>
      </div>

      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Controls & Input Form */}
        <div className={`lg:col-span-5 space-y-6 lg:block ${activeMobileTab === 'form' ? 'block' : 'hidden'}`}>
          
          {/* OS Auto-fill Search */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-2xs space-y-3">
            <h3 className="text-xs font-black text-gray-900 dark:text-zinc-100 uppercase tracking-wider flex items-center space-x-2">
              <Search className="w-4 h-4 text-indigo-500" />
              <span>Importar Dados de OS</span>
            </h3>
            <p className="text-[10px] text-gray-500 dark:text-zinc-400">Pesquise por número da OS, cliente ou equipamento cadastrado para auto-preencher:</p>
            
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                onFocus={() => setShowSearchResults(true)}
                placeholder="Ex: OS-0001, Leandro, Geladeira..."
                className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none transition-all placeholder-gray-400 font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearchResults(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Autocomplete Results dropdown */}
              {showSearchResults && filteredSearchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl shadow-lg z-20 overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800 max-h-64 overflow-y-auto">
                  {filteredSearchResults.map((os) => {
                    const client = clients.find(c => c.id === os.clientId);
                    return (
                      <button
                        key={os.id}
                        type="button"
                        onClick={() => handleSelectOS(os)}
                        className="w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 block">{os.receiptNumber}</span>
                          <span className="font-semibold text-gray-800 dark:text-zinc-200 block truncate">{client ? client.name : 'Cliente Desconhecido'}</span>
                          <span className="text-[10px] text-gray-500 dark:text-zinc-400 block truncate mt-0.5">{os.equipment || 'Equipamento sem nome'}</span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}

              {showSearchResults && searchQuery.trim() !== '' && filteredSearchResults.length === 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-4 text-center text-gray-400 text-xs shadow-lg z-20">
                  Nenhuma ordem de serviço (OS) ativa encontrada.
                </div>
              )}
            </div>
          </div>

          {/* Model Selector Card */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-2xs space-y-4">
            <h3 className="text-xs font-black text-gray-900 dark:text-zinc-100 uppercase tracking-wider flex items-center space-x-2">
              <Layers className="w-4 h-4 text-indigo-500" />
              <span>Escolher Modelo de Etiqueta</span>
            </h3>

            <div className="grid grid-cols-1 gap-2.5">
              {[
                { id: 'premium_os', title: 'Premium Completa (100x80 mm)', desc: 'Identificação completa do cliente, aparelho, laudo e QR Code.' },
                { id: 'identification', title: 'Identificação Equipamento (70x40 mm)', desc: 'Compacto para colar direto no aparelho.' },
                { id: 'maintenance', title: 'Etiqueta "Em Manutenção" (80x50 mm)', desc: 'Aviso de status com espaço para laudo.' },
                { id: 'ready', title: 'Etiqueta "Pronto para Retirada"', desc: 'Aparelho concluído com destaque em verde.' },
                { id: 'cable', title: 'Cabo de Energia (Tag de Dobra)', desc: 'Etiqueta wrap-around específica para prender em cabos.' },
                { id: 'warranty_seal', title: 'Lacre de Garantia (Anti-Violação)', desc: 'Lacre com grid de datas e aviso de perda de garantia.' },
                { id: 'qrcode_only', title: 'Simplificada (Apenas QR + OS)', desc: 'Ideal para leitura rápida via câmera do celular.' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id as LabelModel)}
                  className={`w-full p-3 rounded-xl text-left border transition-all flex flex-col cursor-pointer ${
                    selectedModel === m.id
                      ? 'bg-indigo-50/55 dark:bg-indigo-950/20 border-indigo-500 text-indigo-950 dark:text-indigo-200'
                      : 'bg-white dark:bg-zinc-900 border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/40 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  <span className="text-xs font-bold block">{m.title}</span>
                  <span className="text-[10px] text-gray-500 dark:text-zinc-400 mt-0.5 leading-relaxed">{m.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Form Fields Editor */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-2xs space-y-4">
            <h3 className="text-xs font-black text-gray-900 dark:text-zinc-100 uppercase tracking-wider flex items-center space-x-2">
              <Settings className="w-4 h-4 text-indigo-500" />
              <span>Personalizar Dados da Etiqueta</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Número da OS</label>
                <input
                  type="text"
                  value={osNumber}
                  onChange={(e) => setOsNumber(e.target.value)}
                  placeholder="Ex: OS-0021"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-mono font-bold text-indigo-600 dark:text-indigo-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Data de Entrada</label>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Nome do Cliente</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Nome do Cliente"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Telefone</label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="Telefone"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Equipamento</label>
                <input
                  type="text"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  placeholder="Ex: Geladeira Frost Free"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Marca</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ex: Brastemp"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Modelo</label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="Ex: BRM45HB"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Defeito / Sintoma</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Não gela a parte inferior"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider">Texto Customizado / Termos</label>
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Ex: Garantia de 90 dias nas peças"
                  className="w-full bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none text-slate-700 dark:text-zinc-300"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Realistic Live Preview */}
        <div className={`lg:col-span-7 flex flex-col items-center justify-center space-y-6 lg:sticky lg:top-24 lg:flex ${activeMobileTab === 'preview' ? 'flex' : 'hidden'}`}>
          <div className="w-full flex items-center justify-between px-2 bg-slate-50 dark:bg-zinc-900/40 py-2 rounded-xl border border-slate-100 dark:border-zinc-800">
            <span className="text-[11px] font-bold text-gray-500 flex items-center space-x-1.5">
              <Eye className="w-3.5 h-3.5 text-indigo-500" />
              <span>Visualização Realista da Etiqueta Adesiva</span>
            </span>
            <span className="text-[10px] text-gray-400 font-mono">Alta Resolução • Vetorizado</span>
          </div>

          {/* REALISTIC GRAPHIC WRAPPER */}
          <div className="print-label-wrapper w-full flex items-center justify-center p-8 bg-slate-100 dark:bg-zinc-950/80 rounded-2xl border border-slate-200/50 dark:border-zinc-800/80 shadow-inner min-h-[460px] overflow-hidden relative">
            
            {/* The actual label markup */}
            <div 
              id="printed-label"
              className="print-label-card bg-white text-slate-900 border border-gray-300 rounded-lg shadow-xl p-4 flex flex-col justify-between font-sans select-none relative animate-fade-in text-left overflow-hidden"
              style={{
                width: selectedModel === 'identification' ? '370px' : 
                       selectedModel === 'maintenance' ? '420px' : 
                       selectedModel === 'ready' ? '420px' : 
                       selectedModel === 'cable' ? '450px' : 
                       selectedModel === 'warranty_seal' ? '340px' : 
                       selectedModel === 'qrcode_only' ? '280px' : '455px',
                height: selectedModel === 'identification' ? '210px' : 
                        selectedModel === 'maintenance' ? '265px' : 
                        selectedModel === 'ready' ? '265px' : 
                        selectedModel === 'cable' ? '135px' : 
                        selectedModel === 'warranty_seal' ? '170px' : 
                        selectedModel === 'qrcode_only' ? '280px' : '365px',
                borderWidth: '1px',
                borderColor: '#e2e8f0',
                borderRadius: '8px',
                boxSizing: 'border-box',
              }}
            >
              {/* MODEL 1: EQUIPMENT IDENTIFICATION (70x40 mm) */}
              {selectedModel === 'identification' && (
                <div className="flex flex-col h-full justify-between">
                  {/* Top Bar with company logo & brand */}
                  <div className="flex items-center justify-between border-b border-blue-200 pb-1">
                    <div className="flex items-center space-x-1.5 min-w-0 pr-1">
                      <img 
                        src={companyLogoUrl} 
                        alt="Logo" 
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 object-contain shrink-0 rounded bg-white"
                      />
                      <div className="truncate leading-tight">
                        <span className="text-[10px] font-black tracking-tight text-blue-900 block truncate">
                          {activeCompany?.tradeName || activeCompany?.name || 'EMPRESA'}
                        </span>
                        {activeCompany?.document && (
                          <span className="text-[6.5px] text-gray-500 font-mono block leading-none">
                            CNPJ: {activeCompany.document}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[9px] font-mono font-extrabold px-1.5 py-0.5 bg-blue-50 text-blue-800 rounded border border-blue-200 shrink-0">
                      {osNumber || 'OS-0000'}
                    </span>
                  </div>

                  {/* Body Info + Centered QR Code */}
                  <div className="flex items-center justify-between gap-2 py-1 flex-1">
                    <div className="grid grid-cols-2 gap-1 flex-1 text-[8.5px] min-w-0">
                      <div className="col-span-2 truncate">
                        <strong className="text-gray-400 font-bold">CLIENTE:</strong> <span className="font-extrabold text-slate-800">{clientName || '________________________'}</span>
                      </div>
                      <div className="col-span-2 truncate">
                        <strong className="text-gray-400 font-bold">APARELHO:</strong> <span className="font-bold text-slate-800">{equipment || '________________________'}</span>
                      </div>
                      <div className="truncate">
                        <strong className="text-gray-400 font-bold">MARCA:</strong> <span className="font-semibold text-slate-800">{brand || '______'}</span>
                      </div>
                      <div className="truncate">
                        <strong className="text-gray-400 font-bold">MODELO:</strong> <span className="font-mono text-slate-800">{modelName || '______'}</span>
                      </div>
                    </div>

                    {/* Right Centered QR Code */}
                    <div className="w-16 h-16 border border-slate-200 rounded p-1 bg-white shadow-3xs flex items-center justify-center shrink-0 my-auto self-center">
                      <img 
                        src={qrCodeUrl} 
                        alt="QR OS" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain mx-auto"
                      />
                    </div>
                  </div>

                  {/* Footer Bar */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[8px] text-gray-500 font-medium">
                    <span>Entrada: {entryDate ? new Date(entryDate).toLocaleDateString('pt-BR') : '___/___/___'}</span>
                    <span className="text-blue-700 font-bold">{clientPhone || activeCompany?.phone || 'Assistência'}</span>
                  </div>
                </div>
              )}

              {/* MODEL 2: "EM MANUTENÇÃO" (80x50 mm) */}
              {selectedModel === 'maintenance' && (
                <div className="flex flex-col h-full justify-between">
                  {/* Status header bar: Red warning border */}
                  <div className="flex items-center justify-between bg-amber-500 text-white px-2 py-1 rounded border border-amber-600 shadow-3xs">
                    <span className="text-[10px] font-extrabold tracking-wider uppercase flex items-center space-x-1 animate-pulse">
                      <span>●</span> <span>EM MANUTENÇÃO</span>
                    </span>
                    <span className="text-[10px] font-mono font-black">{osNumber || 'OS-PENDENTE'}</span>
                  </div>

                  {/* Body fields */}
                  <div className="grid grid-cols-3 gap-1 py-2 flex-1 text-[9px]">
                    <div className="col-span-3 truncate">
                      <strong className="text-gray-400">Cliente:</strong> <span className="font-bold text-slate-800">{clientName || '___________________________'}</span>
                    </div>
                    <div className="col-span-2 truncate">
                      <strong className="text-gray-400">Aparelho:</strong> <span className="font-bold text-slate-800">{equipment || '___________________'}</span>
                    </div>
                    <div className="col-span-1 truncate">
                      <strong className="text-gray-400">Entrada:</strong> <span className="font-semibold text-slate-800">{entryDate ? new Date(entryDate).toLocaleDateString('pt-BR') : '___/___/___'}</span>
                    </div>
                    <div className="col-span-3 text-[8px] text-amber-800 bg-amber-50 p-1.5 rounded border border-amber-100 italic leading-snug mt-1">
                      <strong className="font-bold">Defeito Reclamado:</strong> {notes || 'Não informado'}
                    </div>
                  </div>

                  {/* Logo footer */}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-1 text-[8px] text-gray-500 font-bold">
                    <div className="flex items-center space-x-1 min-w-0 pr-1">
                      <img 
                        src={companyLogoUrl} 
                        alt="Logo" 
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 object-contain shrink-0 rounded bg-white"
                      />
                      <span className="text-blue-900 truncate">{activeCompany?.tradeName || activeCompany?.name || 'Assistência Técnica'}</span>
                    </div>
                    <span className="text-red-600 shrink-0 font-extrabold">Não ligar sem verificar</span>
                  </div>
                </div>
              )}

              {/* MODEL 3: "PRONTO PARA RETIRADA" (80x50 mm) */}
              {selectedModel === 'ready' && (
                <div className="flex flex-col h-full justify-between">
                  {/* Status header bar: Green check */}
                  <div className="flex items-center justify-between bg-emerald-600 text-white px-2.5 py-1 rounded border border-emerald-700 shadow-3xs">
                    <span className="text-[10px] font-extrabold tracking-wider uppercase flex items-center space-x-1">
                      <span>✓</span> <span>PRONTO PARA RETIRADA</span>
                    </span>
                    <span className="text-[10px] font-mono font-black">{osNumber || 'OS-PRONTA'}</span>
                  </div>

                  {/* Body fields */}
                  <div className="grid grid-cols-1 gap-1.5 py-2 flex-1 text-[9px]">
                    <div className="truncate">
                      <strong className="text-gray-400">Cliente:</strong> <span className="font-bold text-slate-800">{clientName || '___________________________'}</span>
                    </div>
                    <div className="truncate">
                      <strong className="text-gray-400">Aparelho:</strong> <span className="font-bold text-emerald-800">{equipment || '___________________'}</span>
                    </div>
                    <div className="bg-emerald-50 text-emerald-800 px-2 py-1.5 rounded border border-emerald-100 font-semibold text-[8px] leading-tight">
                      {customText || `Testado e verificado com garantia ${activeCompany?.tradeName || activeCompany?.name || 'da empresa'}.`}
                    </div>
                  </div>

                  {/* Logo footer */}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-1 text-[8px] text-gray-500 font-bold">
                    <div className="flex items-center space-x-1 min-w-0 pr-1">
                      <img 
                        src={companyLogoUrl} 
                        alt="Logo" 
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 object-contain shrink-0 rounded bg-white"
                      />
                      <span className="text-blue-900 truncate">{activeCompany?.tradeName || activeCompany?.name || 'Assistência Técnica'}</span>
                    </div>
                    <span className="text-emerald-700 shrink-0">{clientPhone || activeCompany?.phone || 'Assistência'}</span>
                  </div>
                </div>
              )}

              {/* MODEL 4: CABO DE ENERGIA (Cable Wrap) */}
              {selectedModel === 'cable' && (
                <div className="flex items-center justify-between h-full py-1">
                  {/* Left segment */}
                  <div className="flex flex-col justify-between h-full w-[45%] border-r border-dashed border-slate-200 pr-2 text-left">
                    <div>
                      <div className="flex items-center space-x-1 mb-0.5">
                        <img src={companyLogoUrl} alt="Logo" className="w-3.5 h-3.5 object-contain rounded bg-white shrink-0" />
                        <span className="text-[7px] font-black text-blue-900 truncate">{activeCompany?.tradeName || activeCompany?.name || 'ASSISTÊNCIA'}</span>
                      </div>
                      <span className="text-[11px] font-mono font-extrabold text-red-600 block">{osNumber || 'OS-0000'}</span>
                    </div>
                    <div className="text-[8px] text-gray-500 truncate">
                      <span className="font-bold block text-slate-800">{clientName || 'Cliente'}</span>
                      <span className="block mt-0.5">{equipment || 'Aparelho'}</span>
                    </div>
                  </div>

                  {/* Fold visual indicator line */}
                  <div className="absolute top-0 bottom-0 left-[48%] border-l-2 border-dashed border-indigo-400/30 flex items-center justify-center no-print">
                    <span className="bg-indigo-600 text-white text-[6px] font-bold px-1 rounded transform -rotate-90">DOBRA</span>
                  </div>

                  {/* Right segment (inverted or duplicated for folded tag) */}
                  <div className="flex flex-col justify-between h-full w-[45%] pl-2 text-left">
                    <div className="text-right">
                      <div className="flex items-center justify-end space-x-1 mb-0.5">
                        <span className="text-[7px] font-black text-blue-900 truncate">{activeCompany?.tradeName || activeCompany?.name || 'ASSISTÊNCIA'}</span>
                        <img src={companyLogoUrl} alt="Logo" className="w-3.5 h-3.5 object-contain rounded bg-white shrink-0" />
                      </div>
                      <span className="text-[11px] font-mono font-extrabold text-indigo-600 block">{osNumber || 'OS-0000'}</span>
                    </div>
                    <div className="text-[8px] text-gray-400 text-right">
                      <span className="font-bold text-slate-800 block">{brand || 'Marca'} / {modelName || 'Modelo'}</span>
                      <span className="text-[7px] text-red-600 font-semibold block uppercase">Cabo Pertencente</span>
                    </div>
                  </div>
                </div>
              )}

              {/* MODEL 5: WARRANTY SEAL (Lacre de Garantia) */}
              {selectedModel === 'warranty_seal' && (
                <div className="flex flex-col h-full justify-between">
                  {/* Seal alert header */}
                  <div className="bg-red-600 text-white text-center rounded py-0.5 border border-red-700 shadow-3xs">
                    <span className="text-[9px] font-black tracking-widest uppercase block leading-none">LACRE DE SEGURANÇA</span>
                    <span className="text-[6px] text-red-100 font-bold uppercase tracking-wider block mt-0.5">GARANTIA INVIABILIZADA SE ROMPIDO</span>
                  </div>

                  {/* Date matrix grid */}
                  <div className="grid grid-cols-12 gap-0.5 border border-slate-300 text-[8px] font-bold text-center select-none py-1 rounded bg-slate-50 my-1">
                    {/* Years row */}
                    <div className="col-span-3 border-r border-slate-200 bg-slate-200/80 text-[7px] flex items-center justify-center">ANO</div>
                    <div className="col-span-3 border-r border-slate-200">26</div>
                    <div className="col-span-3 border-r border-slate-200">27</div>
                    <div className="col-span-3">28</div>

                    {/* Months row */}
                    <div className="col-span-3 border-r border-slate-200 border-t border-slate-200 bg-slate-200/80 text-[7px] flex items-center justify-center">MÊS</div>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(m => (
                      <div key={m} className="col-span-1 border-r border-slate-200 border-t border-slate-200 text-[6.5px] font-bold text-gray-700 flex items-center justify-center">{m}</div>
                    ))}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between text-[7px] text-gray-500 font-black border-t border-slate-100 pt-1">
                    <div className="flex items-center space-x-1 min-w-0 pr-1">
                      <img src={companyLogoUrl} alt="Logo" className="w-3 h-3 object-contain rounded bg-white shrink-0" />
                      <span className="text-blue-900 truncate">{activeCompany?.tradeName || activeCompany?.name || 'ASSISTÊNCIA'}</span>
                    </div>
                    <span className="text-red-600 shrink-0">OS: {osNumber || '____'}</span>
                  </div>
                </div>
              )}

              {/* MODEL 6: QR CODE & OS simplificada */}
              {selectedModel === 'qrcode_only' && (
                <div className="flex flex-col h-full items-center justify-between text-center py-2 px-1">
                  {/* Top Header */}
                  <div className="text-center w-full">
                    <div className="flex items-center justify-center space-x-1.5 w-full px-1 mb-0.5">
                      <img src={companyLogoUrl} alt="Logo" className="w-4 h-4 object-contain rounded bg-white shrink-0" />
                      <span className="text-[10px] font-black text-blue-900 truncate max-w-[150px]">{activeCompany?.tradeName || activeCompany?.name || 'ASSISTÊNCIA'}</span>
                    </div>
                    <span className="text-[12px] font-mono font-black text-red-600 block">{osNumber || 'OS-0000'}</span>
                  </div>

                  {/* QR Code image - Centered */}
                  <div className="flex-1 flex flex-col items-center justify-center my-auto w-full">
                    <div className="relative w-28 h-28 border border-slate-200 rounded-lg p-1 bg-white shadow-2xs flex items-center justify-center mx-auto">
                      <img 
                        src={qrCodeUrl} 
                        alt="QR OS" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain mx-auto"
                      />
                    </div>
                    <span className="text-[7px] text-gray-500 font-bold mt-1 tracking-wider uppercase text-center block">
                      ESCANEIE ACESSO
                    </span>
                  </div>

                  {/* Footer metadata */}
                  <div className="text-center text-[8px] text-gray-500 font-bold px-1 truncate w-full pt-1 border-t border-slate-100">
                    {clientName || 'Consumidor Final'}
                  </div>
                </div>
              )}

              {/* MODEL 7: PREMIUM OS COMPLETA (100x80 mm) */}
              {selectedModel === 'premium_os' && (
                <div className="flex flex-col h-full justify-between">
                  {/* Top branding section */}
                  <div className="flex items-center justify-between border-b-2 border-blue-900 pb-2 shrink-0">
                    <div className="flex items-center space-x-2 min-w-0 pr-2">
                      <img 
                        src={companyLogoUrl} 
                        alt="Logo" 
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 object-contain rounded-lg border border-slate-200 p-0.5 bg-white shadow-2xs shrink-0"
                      />
                      <div className="leading-tight min-w-0">
                        <span className="text-[11px] font-black text-blue-950 block uppercase tracking-wide truncate">
                          {activeCompany?.tradeName || activeCompany?.name || 'ASSISTÊNCIA TÉCNICA'}
                        </span>
                        <span className="text-[7.5px] font-bold text-red-600 block uppercase tracking-wider">
                          {activeCompany?.document ? `CNPJ: ${activeCompany.document}` : 'Alta Performance & Serviços'}
                        </span>
                        {activeCompany?.phone && (
                          <span className="text-[7px] text-slate-500 font-medium block">
                            Contato: {activeCompany.phone}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[8px] font-bold text-gray-400 block uppercase tracking-wider">Número da OS</span>
                      <span className="text-sm font-mono font-black text-red-600 tracking-tight block">
                        {osNumber || 'OS-0001'}
                      </span>
                    </div>
                  </div>

                  {/* Customer & Equipment Fields (Full Width) */}
                  <div className="py-1.5 space-y-1.5 text-[10px] shrink-0">
                    <div className="grid grid-cols-3 gap-2 pb-1 border-b border-slate-100">
                      <div className="col-span-2">
                        <span className="text-[8px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Cliente</span>
                        <span className="font-extrabold text-slate-900 truncate block text-xs mt-0.5">{clientName || '_________________________'}</span>
                      </div>
                      <div>
                        <span className="text-[8px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Telefone</span>
                        <span className="font-bold text-slate-800 block truncate text-xs mt-0.5">{clientPhone || '_______________'}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[7.5px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Aparelho</span>
                        <span className="font-bold text-slate-800 block truncate">{equipment || '_______________'}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Marca</span>
                        <span className="font-semibold text-slate-800 block truncate">{brand || '_________'}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Modelo</span>
                        <span className="font-mono text-slate-800 block truncate">{modelName || '_________'}</span>
                      </div>
                    </div>

                    {notes && (
                      <div className="pt-0.5">
                        <span className="text-[7px] font-bold text-gray-400 block uppercase tracking-wider leading-none">Laudo / Defeito</span>
                        <span className="text-[8.5px] font-medium text-amber-700 italic block leading-snug truncate mt-0.5">{notes}</span>
                      </div>
                    )}
                  </div>

                  {/* CENTERED QR CODE SECTION */}
                  <div className="flex flex-col items-center justify-center my-auto py-1 text-center w-full flex-1">
                    <div className="w-24 h-24 border-2 border-slate-200 rounded-xl p-1 bg-white shadow-2xs flex items-center justify-center mx-auto">
                      <img 
                        src={qrCodeUrl} 
                        alt="QR OS" 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain mx-auto"
                      />
                    </div>
                    <span className="text-[8px] font-extrabold text-slate-600 tracking-wider uppercase mt-1 text-center block">
                      ESCANEIE PARA ACESSO À OS
                    </span>
                  </div>

                  {/* Safety warranty footer */}
                  <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-[8.5px] text-gray-500 font-semibold bg-slate-50/50 px-1 min-w-0 shrink-0">
                    <span className="shrink-0">Entrada: {entryDate ? new Date(entryDate).toLocaleDateString('pt-BR') : '___/___/___'}</span>
                    <span className="text-red-600 font-bold text-[8px] uppercase tracking-tight truncate max-w-[240px] text-right">
                      {customText || `GARANTIA DE 90 DIAS ${activeCompany?.tradeName || activeCompany?.name || ''}`}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Sticker adhesive border simulation */}
            <div className="absolute top-4 right-4 pointer-events-none text-[9px] font-bold uppercase text-slate-400 bg-slate-200/50 rounded px-1.5 py-0.5 border border-slate-300 shadow-3xs no-print">
              Etiqueta Termoadesiva
            </div>
          </div>

          {/* Quick instructions panel */}
          <div className="no-print w-full bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-2xs space-y-3">
            <h4 className="text-xs font-black text-gray-900 dark:text-zinc-100 uppercase tracking-wider flex items-center space-x-2">
              <Info className="w-4 h-4 text-indigo-500" />
              <span>Instruções de Impressão</span>
            </h4>
            
            <ul className="text-xs text-gray-500 dark:text-zinc-400 space-y-2 list-disc list-inside">
              <li>O sistema utiliza <strong className="text-slate-800 dark:text-zinc-200">dimensões exatas</strong> configuradas no arquivo CSS para impressoras térmicas (Ex: Brother, Zebra, Elgin).</li>
              <li>Na janela de impressão, configure o <strong className="text-slate-800 dark:text-zinc-200">tamanho do papel</strong> correspondente ao modelo selecionado.</li>
              <li>Ajuste as margens de impressão para <strong className="text-slate-800 dark:text-zinc-200">"Nenhuma" (None)</strong> e certifique-se de que os cabeçalhos/rodapés do navegador estejam desativados.</li>
              <li>Para melhor qualidade, configure a escala como <strong className="text-slate-800 dark:text-zinc-200">"Padrão" (100%)</strong>.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Persistent Mobile Bottom Action Bar (positioned beautifully above the main bottom navigation bar) */}
      <div className="no-print lg:hidden fixed bottom-14 left-0 right-0 py-2.5 px-4 bg-white/95 dark:bg-zinc-900/95 border-t border-slate-200 dark:border-zinc-800/80 backdrop-blur-md z-40 flex items-center justify-between gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="flex flex-col text-left min-w-0">
          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-none">Modelo</span>
          <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 truncate mt-0.5">
            {selectedModel === 'premium_os' ? 'Premium (100x80)' :
             selectedModel === 'identification' ? 'Identif. (70x40)' :
             selectedModel === 'maintenance' ? 'Manut. (80x50)' :
             selectedModel === 'ready' ? 'Pronto (80x50)' :
             selectedModel === 'cable' ? 'Cabo Energia' :
             selectedModel === 'warranty_seal' ? 'Lacre Seg.' : 'Simplif. QR'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveMobileTab(activeMobileTab === 'form' ? 'preview' : 'form')}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-transparent flex items-center space-x-1"
          >
            {activeMobileTab === 'form' ? (
              <>
                <Eye className="w-3.5 h-3.5 text-indigo-500" />
                <span>Ver Etiqueta</span>
              </>
            ) : (
              <>
                <Settings className="w-3.5 h-3.5 text-indigo-500" />
                <span>Editar Dados</span>
              </>
            )}
          </button>
          
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer shadow-md shadow-indigo-600/10 active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
