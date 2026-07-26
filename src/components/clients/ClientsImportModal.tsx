import React, { useState } from 'react';
import { Client } from '../../types';
import { Users, X, Phone, Upload, Search } from 'lucide-react';
import { formatBRPhone } from '../../utils';
import { parseVCF, parseCSV } from '../../utils/parsers';

const normalizeString = (str: string) => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

interface ClientsImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddClient: (client: Omit<Client, 'id' | 'createdAt'>) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  googleUser: any;
  googleToken: string | null;
  googleContacts: any[];
  isFetchingGoogle: boolean;
  onGoogleConnect: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
  onLoadGoogleContacts: (token: string) => Promise<any[]>;
}

export default function ClientsImportModal({
  isOpen,
  onClose,
  onAddClient,
  onShowNotification,
  googleUser,
  googleToken,
  googleContacts,
  isFetchingGoogle,
  onGoogleConnect,
  onGoogleDisconnect,
  onLoadGoogleContacts,
}: ClientsImportModalProps) {
  const [parsedContacts, setParsedContacts] = useState<{ name: string; phone: string; email: string; document: string; address: string }[]>([]);
  const [selectedImportIndexes, setSelectedImportIndexes] = useState<number[]>([]);
  const [importSearchTerm, setImportSearchTerm] = useState('');

  if (!isOpen) return null;

  const handleDeviceContactPicker = async () => {
    if (typeof window === 'undefined') return;
    if (!('contacts' in navigator && 'ContactsManager' in window)) {
      onShowNotification('Importação direta não suportada neste navegador. Por favor, arraste ou escolha um arquivo de contatos (.vcf ou .csv)!', 'error');
      return;
    }
    try {
      const props = ['name', 'tel', 'email'];
      const opts = { multiple: true };
      const contacts = await (navigator as any).contacts.select(props, opts);
      if (contacts && contacts.length > 0) {
        const imported: any[] = [];
        contacts.forEach((c: any) => {
          const contactName = c.name?.[0] || '';
          const contactPhone = c.tel?.[0] || '';
          const contactEmail = c.email?.[0] || '';
          if (contactName) {
            imported.push({
              name: contactName,
              phone: formatBRPhone(contactPhone),
              email: contactEmail,
              document: '',
              address: ''
            });
          }
        });
        if (imported.length > 0) {
          setParsedContacts(imported);
          setSelectedImportIndexes(imported.map((_, i) => i));
          onShowNotification(`${imported.length} contatos carregados da sua agenda!`, 'success');
        } else {
          onShowNotification('Nenhum contato válido encontrado.', 'error');
        }
      }
    } catch (err: any) {
      console.error(err);
      if (err.name === 'AbortError') {
        return;
      }
      const isIframe = window.self !== window.top;
      if (isIframe || (err.message && err.message.toLowerCase().includes('top frame'))) {
        onShowNotification('Acesso à agenda bloqueado no editor (limitação de iframe). Por favor, abra o aplicativo em uma Nova Aba (ícone no canto superior direito do visualizador) ou utilize a importação por arquivo .vcf/.csv abaixo!', 'error');
      } else {
        onShowNotification('Erro ao acessar a agenda do celular: ' + err.message, 'error');
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      let contacts: any[] = [];
      
      if (file.name.endsWith('.vcf')) {
        contacts = parseVCF(text);
      } else if (file.name.endsWith('.csv')) {
        contacts = parseCSV(text);
      } else {
        onShowNotification('Formato de arquivo não suportado. Use .vcf ou .csv', 'error');
        return;
      }
      
      if (contacts.length === 0) {
        onShowNotification('Nenhum contato encontrado no arquivo.', 'error');
      } else {
        setParsedContacts(contacts);
        setSelectedImportIndexes(contacts.map((_, i) => i));
        onShowNotification(`${contacts.length} contatos carregados com sucesso!`, 'success');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-blue-600">
            <Users className="w-5 h-5" />
            <div>
              <h3 className="text-xs font-bold text-gray-900">Importador de Contatos</h3>
              <p className="text-[10px] text-gray-500">Importe contatos da sua agenda ou arquivos .vcf / .csv</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={() => {
              onClose();
              setParsedContacts([]);
              setSelectedImportIndexes([]);
              setImportSearchTerm('');
            }}
            className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 flex-1 overflow-y-auto space-y-4">
          
          {/* Import Options */}
          {parsedContacts.length === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Option 1: Mobile Contact Picker */}
              <button
                type="button"
                onClick={handleDeviceContactPicker}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 hover:border-blue-500 rounded-xl hover:bg-blue-50/20 transition-all text-center group cursor-pointer"
              >
                <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform mb-3">
                  <Phone className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-gray-800">Agenda do Celular</span>
                <p className="text-[10px] text-gray-500 mt-1 max-w-[200px]">
                  Acesse contatos locais do seu smartphone (apenas navegadores móveis)
                </p>
              </button>

              {/* Option 2: File Upload (.vcf or .csv) */}
              <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 hover:border-blue-500 rounded-xl hover:bg-blue-50/20 transition-all text-center group cursor-pointer">
                <input
                  type="file"
                  accept=".vcf,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-gray-800">Arquivo (.vcf / .csv)</span>
                <p className="text-[10px] text-gray-500 mt-1 max-w-[200px]">
                  Arraste ou escolha um arquivo exportado (.vcf, Google CSV)
                </p>
              </label>

              {/* Option 3: Import from Google Contacts Cloud */}
              <button
                type="button"
                onClick={async () => {
                  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
                  if (isIframe) {
                    onShowNotification('Limitação de iframe: Por favor, clique no ícone "Abrir em Nova Aba" (canto superior direito) para fazer login com o Google!', 'error');
                    return;
                  }
                  let currentToken = googleToken;
                  if (!currentToken) {
                    try {
                      await onGoogleConnect();
                    } catch (err: any) {
                      console.error(err);
                      return;
                    }
                  }
                  
                  // Re-check token after login try
                  const activeToken = googleToken;
                  if (activeToken) {
                    const fetched = await onLoadGoogleContacts(activeToken);
                    if (fetched && fetched.length > 0) {
                      setParsedContacts(fetched);
                      setSelectedImportIndexes(fetched.map((_, i) => i));
                      onShowNotification(`${fetched.length} contatos sincronizados da sua conta do Google!`, 'success');
                    } else {
                      onShowNotification('Nenhum contato encontrado na sua conta do Google.', 'error');
                    }
                  }
                }}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 hover:border-blue-500 rounded-xl hover:bg-blue-50/20 transition-all text-center group cursor-pointer"
              >
                <div className="w-11 h-11 bg-red-50 text-red-600 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform mb-3">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#EA4335" d="M12.24 10.285V13.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.866-3.577-7.866-8s3.536-8 7.866-8c2.46 0 4.105 1.025 5.047 1.926l2.427-2.334C17.955 2.192 15.34 1 12.24 1 6.033 1 12.24s5.033 11.24 11.24 11.24c6.478 0 10.793-4.537 10.793-10.986 0-.743-.08-1.3-.178-1.855H12.24z" />
                  </svg>
                </div>
                <span className="text-xs font-bold text-gray-800">Sincronizar Conta Google</span>
                <p className="text-[10px] text-gray-500 mt-1 max-w-[200px]">
                  Puxe contatos direto da sua conta Google Nuvem de forma segura
                </p>
              </button>
            </div>
          )}

          {/* Parsed Contacts Listing & Selection */}
          {parsedContacts.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    value={importSearchTerm}
                    onChange={(e) => setImportSearchTerm(e.target.value)}
                    placeholder="Filtrar contatos carregados..."
                    className="w-full bg-gray-50 border border-gray-200 rounded-lg pl-9 pr-3 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
                  />
                </div>
                
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedImportIndexes(parsedContacts.map((_, i) => i))}
                    className="text-blue-600 hover:underline font-semibold cursor-pointer"
                  >
                    Selecionar Todos
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedImportIndexes([])}
                    className="text-gray-500 hover:underline font-semibold cursor-pointer"
                  >
                    Limpar Seleção
                  </button>
                </div>
              </div>

              <div className="border border-gray-150 rounded-lg overflow-hidden divide-y divide-gray-100 max-h-[40vh] overflow-y-auto bg-gray-50/30">
                {parsedContacts
                  .filter(c => {
                    const q = normalizeString(importSearchTerm);
                    return normalizeString(c.name).includes(q) || c.phone.replace(/\D/g, '').includes(q) || c.email.toLowerCase().includes(q);
                  })
                  .map((contact, index) => {
                    const originalIndex = parsedContacts.indexOf(contact);
                    const isSelected = selectedImportIndexes.includes(originalIndex);
                    return (
                      <div 
                        key={index}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedImportIndexes(selectedImportIndexes.filter(i => i !== originalIndex));
                          } else {
                            setSelectedImportIndexes([...selectedImportIndexes, originalIndex]);
                          }
                        }}
                        className={`p-3 flex items-center justify-between gap-3 text-xs transition-colors hover:bg-gray-50 cursor-pointer ${isSelected ? 'bg-blue-50/20' : ''}`}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}} // handled by parent div onClick
                            className="rounded text-blue-600 focus:ring-blue-500"
                          />
                          <div className="min-w-0">
                            <h5 className="font-semibold text-gray-800 truncate">{contact.name}</h5>
                            <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-0.5">
                              {contact.phone && <span className="truncate">📞 {contact.phone}</span>}
                              {contact.email && <span className="truncate">✉️ {contact.email}</span>}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full uppercase font-mono tracking-wider shrink-0">
                          {contact.phone ? 'Válido' : 'Sem Fone'}
                        </span>
                      </div>
                    );
                  })}
              </div>

              <div className="bg-blue-50 text-blue-800 p-2.5 rounded-lg text-[10px] leading-relaxed flex items-start gap-2">
                <Users className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  Você selecionou <strong>{selectedImportIndexes.length}</strong> de <strong>{parsedContacts.length}</strong> contatos para importar. Ao confirmar, todos eles serão adicionados à sua base de clientes cadastrados.
                </span>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-gray-100 flex items-center justify-between bg-gray-50">
          {parsedContacts.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setParsedContacts([]);
                setSelectedImportIndexes([]);
              }}
              className="px-3 py-1.5 hover:bg-gray-150 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Voltar / Carregar Outro
            </button>
          ) : (
            <div />
          )}
          
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                setParsedContacts([]);
                setSelectedImportIndexes([]);
                setImportSearchTerm('');
              }}
              className="px-3.5 py-2 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              Fechar
            </button>
            {parsedContacts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const toImport = parsedContacts.filter((_, i) => selectedImportIndexes.includes(i));
                  if (toImport.length === 0) {
                    onShowNotification('Por favor, selecione pelo menos um contato para importar.', 'error');
                    return;
                  }
                  toImport.forEach(contact => {
                    onAddClient({
                      name: contact.name,
                      document: contact.document,
                      address: contact.address,
                      phone: contact.phone,
                      email: contact.email
                    });
                  });
                  onShowNotification(`${toImport.length} clientes importados e salvos com sucesso!`, 'success');
                  onClose();
                  setParsedContacts([]);
                  setSelectedImportIndexes([]);
                }}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95"
              >
                Importar Selecionados ({selectedImportIndexes.length})
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
