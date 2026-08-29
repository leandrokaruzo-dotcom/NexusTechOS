import React, { useState, useEffect, useRef } from 'react';
import { Search, X, User, FileText, Package, Cpu, AlertTriangle, ArrowRight, CornerDownLeft, Eye, Link, HelpCircle } from 'lucide-react';
import { Client, Receipt, SparePart } from '../types';
import { 
  INITIAL_COMPONENTS, 
  INITIAL_ERROR_CODES, 
  INITIAL_DEFECTS, 
  INITIAL_SYMPTOMS 
} from '../data/technicalDatabase';

interface UniversalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  receipts: Receipt[];
  spareParts: SparePart[];
  onNavigate: (view: string) => void;
  onSetEditingReceipt?: (receipt: Receipt) => void;
}

type SearchCategory = 'client' | 'os' | 'part' | 'component' | 'errorCode' | 'defect' | 'symptom';

interface SearchResult {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle: string;
  badge?: string;
  meta?: any;
  originalData: any;
}

export default function UniversalSearchModal({
  isOpen,
  onClose,
  clients,
  receipts,
  spareParts,
  onNavigate,
  onSetEditingReceipt
}: UniversalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedDetail, setSelectedDetail] = useState<SearchResult | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setSelectedDetail(null);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Handle hotkeys (ESC to close, Up/Down to navigate, Enter to select)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        if (selectedDetail) {
          setSelectedDetail(null);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (results.length > 0 && results[selectedIndex]) {
          handleSelect(results[selectedIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, selectedIndex, selectedDetail]);

  // Index and search across multiple datasets
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setSelectedIndex(0);
      return;
    }

    const term = query.toLowerCase();
    const searchMatches: SearchResult[] = [];

    // 1. Search Clients (Name, Phone, Email)
    (clients || []).forEach((c) => {
      if (!c) return;
      const name = c.name || '';
      const phone = c.phone || '';
      const email = c.email || '';
      if (
        name.toLowerCase().includes(term) ||
        phone.includes(term) ||
        email.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `client-${c.id}`,
          category: 'client',
          title: name || 'Cliente sem nome',
          subtitle: `Telefone: ${phone || 'N/A'} • CPF/CNPJ: ${c.document || 'N/A'}`,
          badge: 'Cliente',
          originalData: c
        });
      }
    });

    // 2. Search Receipts / OSs (Receipt Number, Equipment, Defect, Diagnosis, Serial Number)
    (receipts || []).forEach((r) => {
      if (!r) return;
      const matchNum = r.receiptNumber ? r.receiptNumber.toLowerCase().includes(term) : false;
      const matchClientName = r.clientName ? r.clientName.toLowerCase().includes(term) : false;
      const matchEquipment = r.equipment ? r.equipment.toLowerCase().includes(term) : false;
      const matchDefect = r.defect ? r.defect.toLowerCase().includes(term) : false;
      const matchDiag = r.diagnosis ? r.diagnosis.toLowerCase().includes(term) : false;
      const matchSerial = r.serialNumber ? r.serialNumber.toLowerCase().includes(term) : false;

      if (matchNum || matchClientName || matchEquipment || matchDefect || matchDiag || matchSerial) {
        const docLabel = r.type === 'budget' ? 'Ordem de Serviço' : r.type === 'used_sale' ? 'Venda de Usado' : 'Recibo';
        searchMatches.push({
          id: `os-${r.id}`,
          category: 'os',
          title: `${docLabel} #${r.receiptNumber || r.id}`,
          subtitle: `Cliente: ${r.clientName || 'N/A'} • Equipamento: ${r.equipment || 'N/A'}`,
          badge: r.type === 'budget' ? 'OS' : r.type === 'used_sale' ? 'Venda' : 'Recibo',
          originalData: r
        });
      }
    });

    // 3. Search Active Spare Parts (Code, Name, Brand, Category)
    (spareParts || []).forEach((p) => {
      if (!p) return;
      const name = p.name || '';
      const code = p.code || '';
      const brand = p.brand || '';
      const category = p.category || '';
      if (
        name.toLowerCase().includes(term) ||
        code.toLowerCase().includes(term) ||
        brand.toLowerCase().includes(term) ||
        category.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `part-${p.id}`,
          category: 'part',
          title: name || 'Peça sem nome',
          subtitle: `Código: ${code || 'N/A'} • Marca: ${brand || 'N/A'} • Estoque: ${p.stock ?? 0} un.`,
          badge: 'Estoque',
          originalData: p
        });
      }
    });

    // 4. Search Technical components library
    (INITIAL_COMPONENTS || []).forEach((comp) => {
      if (!comp) return;
      const name = comp.name || '';
      const desc = comp.description || '';
      const func = comp.function || '';
      const equiv = comp.equivalents || '';
      if (
        name.toLowerCase().includes(term) ||
        desc.toLowerCase().includes(term) ||
        func.toLowerCase().includes(term) ||
        equiv.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `comp-${comp.id}`,
          category: 'component',
          title: name,
          subtitle: `${comp.type || 'Componente'} • Função: ${func}`,
          badge: 'Componente Técnico',
          originalData: comp
        });
      }
    });

    // 5. Search Technical Error codes library
    (INITIAL_ERROR_CODES || []).forEach((err) => {
      if (!err) return;
      const code = err.code || '';
      const name = err.name || '';
      const desc = err.description || '';
      const prob = err.probableCause || '';
      if (
        code.toLowerCase().includes(term) ||
        name.toLowerCase().includes(term) ||
        desc.toLowerCase().includes(term) ||
        prob.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `err-${err.id}`,
          category: 'errorCode',
          title: `Código de Erro ${code}`,
          subtitle: `${name} • Causa provável: ${prob}`,
          badge: 'Código de Erro',
          originalData: err
        });
      }
    });

    // 6. Search Technical Defects library
    (INITIAL_DEFECTS || []).forEach((def) => {
      if (!def) return;
      const name = def.name || '';
      const desc = def.description || '';
      const prob = def.probableCause || '';
      if (
        name.toLowerCase().includes(term) ||
        desc.toLowerCase().includes(term) ||
        prob.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `def-${def.id}`,
          category: 'defect',
          title: name,
          subtitle: `Defeito • Causa provável: ${prob}`,
          badge: 'Defeito Comum',
          originalData: def
        });
      }
    });

    // 7. Search Technical Symptoms library
    (INITIAL_SYMPTOMS || []).forEach((sym) => {
      if (!sym) return;
      const name = sym.name || '';
      const desc = sym.description || '';
      if (
        name.toLowerCase().includes(term) ||
        desc.toLowerCase().includes(term)
      ) {
        searchMatches.push({
          id: `sym-${sym.id}`,
          category: 'symptom',
          title: name,
          subtitle: `Sintoma • Descrição: ${desc}`,
          badge: 'Sintoma',
          originalData: sym
        });
      }
    });

    setResults(searchMatches);
    setSelectedIndex(0);
  }, [query, clients, receipts, spareParts]);

  // Keep selected item in view while using keyboard
  useEffect(() => {
    if (scrollContainerRef.current) {
      const activeEl = scrollContainerRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  const handleSelect = (item: SearchResult) => {
    // If it's a technical catalog item, show instant detail pane
    if (['component', 'errorCode', 'defect', 'symptom'].includes(item.category)) {
      setSelectedDetail(item);
    } else {
      // Execute page navigation based on category
      onClose();
      if (item.category === 'client') {
        onNavigate('clients');
      } else if (item.category === 'part') {
        onNavigate('spare_parts');
      } else if (item.category === 'os') {
        const r = item.originalData as Receipt;
        if (onSetEditingReceipt) {
          // Set active edit mode for the OS
          onSetEditingReceipt(r);
        }
        onNavigate(r.type === 'budget' ? 'budgets' : r.type === 'used_sale' ? 'used_sales' : 'receipts');
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[9999] flex items-start justify-center p-4 pt-10 md:pt-24 animate-fade-in">
      <div 
        className="bg-white dark:bg-[#121214] border border-slate-200 dark:border-zinc-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh] animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center space-x-3 bg-slate-50/50 dark:bg-zinc-900/30">
          <Search className="w-5 h-5 text-slate-400 dark:text-zinc-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquise cliente, telefone, OS, código de erro, peça, defeito..."
            className="w-full text-sm bg-transparent outline-none border-none text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500"
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="p-1 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-full transition-all"
            >
              <X className="w-4 h-4 text-slate-400" />
            </button>
          )}
          <span className="hidden sm:inline-block text-[10px] font-bold text-slate-400 dark:text-zinc-500 bg-slate-100 dark:bg-zinc-800 px-2 py-1 rounded-md shrink-0 font-mono">
            ESC para sair
          </span>
        </div>

        {/* Search Content */}
        <div className="flex-1 flex overflow-hidden min-h-[300px]">
          {/* Results List */}
          <div 
            ref={scrollContainerRef}
            className={`flex-1 overflow-y-auto p-2 space-y-1 ${selectedDetail ? 'hidden md:block' : ''}`}
          >
            {results.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-zinc-500 space-y-3">
                <div className="p-3 bg-slate-50 dark:bg-zinc-900 rounded-2xl border border-slate-100 dark:border-zinc-800">
                  <Search className="w-6 h-6 text-slate-300 dark:text-zinc-600" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                    {!query.trim() ? 'Digite algo para pesquisar' : 'Nenhum resultado encontrado'}
                  </h4>
                  <p className="text-[10px] max-w-xs leading-normal">
                    {!query.trim() 
                      ? 'Nossa pesquisa integrada faz buscas em clientes, ordens de serviço, peças em estoque e no catálogo técnico.' 
                      : 'Verifique se há erros de digitação ou tente usar termos mais simples como "lavadora", "F1", ou o nome do cliente.'}
                  </p>
                </div>
              </div>
            ) : (
              results.map((item, idx) => {
                const isActive = idx === selectedIndex;
                const Icon = 
                  item.category === 'client' ? User :
                  item.category === 'os' ? FileText :
                  item.category === 'part' ? Package :
                  item.category === 'component' ? Cpu :
                  item.category === 'errorCode' ? AlertTriangle : HelpCircle;

                return (
                  <button
                    key={item.id}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => handleSelect(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full text-left p-3 rounded-2xl flex items-center justify-between transition-all border outline-none ${
                      isActive 
                        ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/60 shadow-sm' 
                        : 'bg-transparent border-transparent'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className={`p-2 rounded-xl shrink-0 ${
                        isActive 
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/10' 
                          : 'bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border border-slate-100 dark:border-zinc-800'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-slate-800 dark:text-zinc-200 truncate">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className={`text-[8px] font-extrabold tracking-wider uppercase px-1.5 py-0.5 rounded ${
                              item.category === 'client' ? 'bg-blue-500/10 text-blue-500' :
                              item.category === 'os' ? 'bg-emerald-500/10 text-emerald-500' :
                              item.category === 'part' ? 'bg-amber-500/10 text-amber-500' :
                              'bg-indigo-500/10 text-indigo-500'
                            }`}>
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 text-slate-400 dark:text-zinc-500 shrink-0">
                      {['component', 'errorCode', 'defect', 'symptom'].includes(item.category) ? (
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                          <Eye className="w-3 h-3" /> Consultar
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold flex items-center gap-1">
                          Acessar <ArrowRight className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Technical Details Side Pane (if selected) */}
          {selectedDetail && (
            <div className="w-full md:w-80 border-l border-slate-100 dark:border-zinc-800 p-4 overflow-y-auto space-y-4 bg-slate-50/50 dark:bg-zinc-900/10 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-zinc-800">
                <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> Ficha Técnica
                </span>
                <button 
                  onClick={() => setSelectedDetail(null)}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-full transition-all text-slate-400 shrink-0"
                  title="Voltar aos resultados"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Component Info */}
              {selectedDetail.category === 'component' && (
                <div className="space-y-3.5 text-xs">
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-800 dark:text-zinc-100">{selectedDetail.originalData.name}</h4>
                    <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-500 px-2 py-0.5 rounded-full mt-1 inline-block">
                      {selectedDetail.originalData.type}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Descrição:</span>
                    <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium">{selectedDetail.originalData.description}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Função Principal:</span>
                    <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium bg-slate-100/50 dark:bg-zinc-900 p-2 rounded-xl border border-slate-100 dark:border-zinc-800">
                      {selectedDetail.originalData.function}
                    </p>
                  </div>

                  {selectedDetail.originalData.equivalents && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Equivalentes:</span>
                      <p className="text-slate-600 dark:text-zinc-300 font-bold">{selectedDetail.originalData.equivalents}</p>
                    </div>
                  )}

                  {selectedDetail.originalData.substitutions && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Instruções de Substituição:</span>
                      <p className="text-amber-700 dark:text-amber-400 bg-amber-500/5 dark:bg-amber-500/10 p-2.5 rounded-xl border border-amber-100 dark:border-amber-900/40 leading-relaxed font-medium">
                        {selectedDetail.originalData.substitutions}
                      </p>
                    </div>
                  )}

                  {selectedDetail.originalData.datasheet && selectedDetail.originalData.datasheet !== 'N/A' && (
                    <a
                      href={selectedDetail.originalData.datasheet}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-850 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 rounded-xl font-bold text-xs cursor-pointer transition-all active:scale-95 text-center"
                    >
                      <Link className="w-3.5 h-3.5" />
                      <span>Ver Datasheet</span>
                    </a>
                  )}
                </div>
              )}

              {/* Error Code Info */}
              {selectedDetail.category === 'errorCode' && (
                <div className="space-y-3.5 text-xs">
                  <div>
                    <h4 className="font-extrabold text-sm text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Erro {selectedDetail.originalData.code}
                    </h4>
                    <p className="text-xs font-bold text-slate-800 dark:text-zinc-200 mt-1">{selectedDetail.originalData.name}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Descrição Técnico:</span>
                    <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium">{selectedDetail.originalData.description}</p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-rose-500 uppercase tracking-wider">Causa Provável:</span>
                    <p className="text-rose-800 dark:text-rose-400 bg-rose-500/5 dark:bg-rose-950/20 p-2.5 border border-rose-100 dark:border-rose-900/40 rounded-xl leading-relaxed font-bold">
                      {selectedDetail.originalData.probableCause}
                    </p>
                  </div>

                  {selectedDetail.originalData.relatedTrace && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider font-mono">Linha Relacionada:</span>
                      <p className="text-slate-600 dark:text-zinc-300 font-bold">{selectedDetail.originalData.relatedTrace}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Defect / Symptom Info */}
              {(selectedDetail.category === 'defect' || selectedDetail.category === 'symptom') && (
                <div className="space-y-3.5 text-xs">
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-800 dark:text-zinc-100">{selectedDetail.originalData.name}</h4>
                    <span className="text-[9px] font-bold bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded-full mt-1 inline-block">
                      {selectedDetail.category === 'defect' ? 'Defeito Comum' : 'Sintoma Típico'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Descrição:</span>
                    <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium bg-slate-100/50 dark:bg-zinc-900 p-2 rounded-xl border border-slate-100 dark:border-zinc-800">
                      {selectedDetail.originalData.description}
                    </p>
                  </div>

                  {selectedDetail.originalData.probableCause && (
                    <div className="space-y-1">
                      <span className="text-[9px] font-bold text-rose-500 uppercase tracking-wider">Causa Provável:</span>
                      <p className="text-slate-700 dark:text-zinc-300 leading-relaxed font-bold">{selectedDetail.originalData.probableCause}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search Footer info */}
        <div className="p-3 border-t border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/30 flex items-center justify-between text-[10px] text-slate-400 dark:text-zinc-500">
          <div className="flex items-center space-x-3">
            <span className="flex items-center gap-1 font-medium">
              <CornerDownLeft className="w-3 h-3" /> Executar ação
            </span>
            <span className="flex items-center gap-1 font-medium">
              ↑↓ Navegar
            </span>
          </div>
          <span className="font-bold text-indigo-500 dark:text-indigo-400 bg-indigo-500/5 px-2 py-1 rounded border border-indigo-100 dark:border-indigo-950">
            Multi-Indexado em Tempo Real
          </span>
        </div>
      </div>
    </div>
  );
}
