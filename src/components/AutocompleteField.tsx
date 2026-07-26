import React, { useState, useEffect, useRef } from 'react';
import { Save, Trash2 } from 'lucide-react';

export interface AutoSuggestion {
  id: string;
  field: 'equipment' | 'defect' | 'diagnosis' | 'warranty' | 'description' | 'observations';
  text: string;
  isDefault?: boolean;
}

export const DEFAULT_SUGGESTIONS: Omit<AutoSuggestion, 'id'>[] = [
  // Equipment
  { field: 'equipment', text: 'Ar Condicionado Split 12000 BTUs' },
  { field: 'equipment', text: 'Ar Condicionado Inverter 9000 BTUs' },
  { field: 'equipment', text: 'Geladeira Duplex Frost Free' },
  { field: 'equipment', text: 'Máquina de Lavar Roupas 12kg' },
  { field: 'equipment', text: 'Micro-ondas 30L' },
  { field: 'equipment', text: 'Forno Elétrico de Embutir' },
  // Defect
  { field: 'defect', text: 'Não gela, compressor não parte' },
  { field: 'defect', text: 'Não liga, totalmente inativo' },
  { field: 'defect', text: 'Vazamento de água pela parte inferior' },
  { field: 'defect', text: 'Barulho excessivo ao centrifugar' },
  { field: 'defect', text: 'Não inicia o ciclo de lavagem' },
  { field: 'defect', text: 'Exibindo código de erro no painel' },
  // Diagnosis
  { field: 'diagnosis', text: 'Troca do capacitor de partida do compressor' },
  { field: 'diagnosis', text: 'Carga de gás refrigerante e reparo de vazamento na tubulação' },
  { field: 'diagnosis', text: 'Substituição do motor ventilador da evaporadora' },
  { field: 'diagnosis', text: 'Substituição da placa eletrônica de potência' },
  { field: 'diagnosis', text: 'Troca do conjunto mecânico e rolamentos da lavadora' },
  { field: 'diagnosis', text: 'Limpeza química completa e higienização' },
  // Warranty
  { field: 'warranty', text: '90 dias de garantia na mão de obra e peças substituídas' },
  { field: 'warranty', text: '6 meses de garantia para o compressor novo' },
  { field: 'warranty', text: '30 dias de garantia para serviços de manutenção preventiva' },
  { field: 'warranty', text: '120 dias de garantia contratual' },
  // Description
  { field: 'description', text: 'Serviço de assistência técnica especializada efetuado conforme diagnóstico. Substituição de componentes danificados por originais.' },
  { field: 'description', text: 'Instalação completa de infraestrutura e ar condicionado, incluindo testes de pressão e vácuo na tubulação.' },
  { field: 'description', text: 'Manutenção corretiva com substituição de peças genuínas e testes rigorosos de funcionamento e consumo elétrico.' },
  // Observations
  { field: 'observations', text: 'Pagamento facilitado: 50% de entrada + saldo restante na entrega do aparelho.' },
  { field: 'observations', text: 'Aparelho testado em bancada por 24 horas consecutivas com pleno funcionamento.' },
  { field: 'observations', text: 'Ordem de Serviço (OS) válida por 10 dias a contar da data de emissão.' },
];

export interface AutocompleteFieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  fieldKey: 'equipment' | 'defect' | 'diagnosis' | 'warranty' | 'description' | 'observations';
  isTextArea?: boolean;
  suggestions: AutoSuggestion[];
  onSaveSuggestion: (field: 'equipment' | 'defect' | 'diagnosis' | 'warranty' | 'description' | 'observations', text: string) => void;
  onDeleteSuggestion: (id: string, text: string) => void;
  required?: boolean;
  rows?: number;
}

export default function AutocompleteField({
  label,
  value,
  onChange,
  placeholder,
  fieldKey,
  isTextArea = false,
  suggestions,
  onSaveSuggestion,
  onDeleteSuggestion,
  required = false,
  rows = 2
}: AutocompleteFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter suggestions
  const filterIgnored = (text: string) => {
    try {
      const localIgnored = localStorage.getItem('ignored_suggestions');
      if (!localIgnored) return true;
      const ignoredList = JSON.parse(localIgnored);
      return !ignoredList.includes(text.toLowerCase().trim());
    } catch {
      return true;
    }
  };

  const filteredSuggestions = suggestions.filter(sug => {
    // Filter out ignored templates
    if (!filterIgnored(sug.text)) return false;
    
    if (!value.trim()) return true; // Show all if input is empty
    return sug.text.toLowerCase().includes(value.toLowerCase());
  });

  const isAlreadySuggested = suggestions.some(
    sug => sug.text.toLowerCase().trim() === value.toLowerCase().trim()
  );

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center justify-between mb-1">
        <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {value.trim() && !isAlreadySuggested && (
          <button
            type="button"
            onClick={() => onSaveSuggestion(fieldKey, value)}
            className="text-[9px] font-extrabold text-indigo-600 hover:text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100/95 uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 cursor-pointer px-1.5 py-0.5 rounded-md"
            title="Gravar este texto para sugestões rápidas"
          >
            <Save className="w-2.5 h-2.5 text-indigo-600" />
            <span>Gravar</span>
          </button>
        )}
      </div>

      <div className="relative">
        {isTextArea ? (
          <textarea
            required={required}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setIsOpen(true)}
            placeholder={placeholder}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all font-semibold text-gray-700 leading-relaxed resize-none dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100"
          />
        ) : (
          <input
            type="text"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setIsOpen(true)}
            placeholder={placeholder}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none transition-all font-semibold text-gray-700 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100"
          />
        )}
      </div>

      {isOpen && filteredSuggestions.length > 0 && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-gray-200/90 rounded-xl shadow-2xl max-h-52 overflow-y-auto py-1 animate-fade-in scrollbar-thin divide-y divide-gray-50 dark:bg-zinc-900 dark:border-zinc-800 dark:divide-zinc-800">
          <div className="px-3 py-1.5 bg-slate-50 text-[9px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between sticky top-0 dark:bg-zinc-800 dark:text-zinc-400">
            <span>Sugestões rápidas</span>
            <span>{filteredSuggestions.length} itens</span>
          </div>
          {filteredSuggestions.map((sug) => (
            <div 
              key={sug.id}
              className="group flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 transition-colors text-left w-full cursor-pointer dark:hover:bg-zinc-800"
              onClick={() => {
                onChange(sug.text);
                setIsOpen(false);
              }}
            >
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-gray-700 font-semibold break-words leading-relaxed dark:text-zinc-200">{sug.text}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {sug.isDefault ? (
                  <span className="text-[9px] font-bold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded uppercase tracking-wider scale-90 dark:bg-zinc-800 dark:text-zinc-400">Padrão</span>
                ) : (
                  <span className="text-[9px] font-bold bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded uppercase tracking-wider scale-90 dark:bg-indigo-950/50 dark:text-indigo-400">Salvo</span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSuggestion(sug.id, sug.text);
                  }}
                  className="p-1 text-gray-300 hover:text-rose-600 hover:bg-rose-50 rounded transition-all cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
                  title="Excluir sugestão"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
