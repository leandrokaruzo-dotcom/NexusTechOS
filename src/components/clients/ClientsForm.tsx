import React, { useState, useEffect, useRef } from 'react';
import { Client } from '../../types';
import { Users, CloudLightning, MapPin, Map as MapIcon, RefreshCw } from 'lucide-react';
import { formatCPFCNPJ, formatBRPhone } from '../../utils';

const BRAZILIAN_STATES = [
  { value: 'AC', label: 'Acre (AC)' },
  { value: 'AL', label: 'Alagoas (AL)' },
  { value: 'AP', label: 'Amapá (AP)' },
  { value: 'AM', label: 'Amazonas (AM)' },
  { value: 'BA', label: 'Bahia (BA)' },
  { value: 'CE', label: 'Ceará (CE)' },
  { value: 'DF', label: 'Distrito Federal (DF)' },
  { value: 'ES', label: 'Espírito Santo (ES)' },
  { value: 'GO', label: 'Goiás (GO)' },
  { value: 'MA', label: 'Maranhão (MA)' },
  { value: 'MT', label: 'Mato Grosso (MT)' },
  { value: 'MS', label: 'Mato Grosso do Sul (MS)' },
  { value: 'MG', label: 'Minas Gerais (MG)' },
  { value: 'PA', label: 'Pará (PA)' },
  { value: 'PB', label: 'Paraíba (PB)' },
  { value: 'PR', label: 'Paraná (PR)' },
  { value: 'PE', label: 'Pernambuco (PE)' },
  { value: 'PI', label: 'Piauí (PI)' },
  { value: 'RJ', label: 'Rio de Janeiro (RJ)' },
  { value: 'RN', label: 'Rio Grande do Norte (RN)' },
  { value: 'RS', label: 'Rio Grande do Sul (RS)' },
  { value: 'RO', label: 'Rondônia (RO)' },
  { value: 'RR', label: 'Roraima (RR)' },
  { value: 'SC', label: 'Santa Catarina (SC)' },
  { value: 'SP', label: 'São Paulo (SP)' },
  { value: 'SE', label: 'Sergipe (SE)' },
  { value: 'TO', label: 'Tocantins (TO)' }
];

const normalizeString = (str: string) => {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
};

const parseAddressString = (addrStr: string) => {
  let parsedCEP = '';
  let parsedStreet = '';
  let parsedNumber = '';
  let parsedComplement = '';
  let parsedNeighborhood = '';
  let parsedCity = '';
  let parsedState = '';

  if (!addrStr) {
    return { parsedCEP, parsedStreet, parsedNumber, parsedComplement, parsedNeighborhood, parsedCity, parsedState };
  }

  // Try to extract CEP
  const cepMatch = addrStr.match(/(\d{5})[- ]?(\d{3})/);
  if (cepMatch) {
    parsedCEP = `${cepMatch[1]}-${cepMatch[2]}`;
  }

  // Clean address string slightly for splitting
  let cleanedStr = addrStr.replace(/CEP:?\s*(\d{5})[- ]?(\d{3})/i, '').trim();

  // Try to split by comma
  const parts = cleanedStr.split(',').map(p => p.trim()).filter(Boolean);
  
  if (parts.length >= 1) {
    parsedStreet = parts[0];
  }
  
  if (parts.length >= 2) {
    const numAndComp = parts[1];
    const subParts = numAndComp.split(/[-/]/).map(sp => sp.trim()).filter(Boolean);
    parsedNumber = subParts[0] || '';
    if (subParts.length > 1) {
      parsedComplement = subParts.slice(1).join(' - ');
    }
  }

  if (parts.length >= 3) {
    parsedNeighborhood = parts[2];
  }

  if (parts.length >= 4) {
    const cityState = parts[3];
    const subParts = cityState.split(/[-/]/).map(sp => sp.trim()).filter(Boolean);
    parsedCity = subParts[0] || '';
    if (subParts.length > 1) {
      parsedState = subParts[1].substring(0, 2).toUpperCase();
    }
  }

  if (!parsedState) {
    const stateMatch = addrStr.match(/\b([A-Z]{2})\b/);
    if (stateMatch) {
      parsedState = stateMatch[1];
    }
  }

  return {
    parsedCEP,
    parsedStreet,
    parsedNumber,
    parsedComplement,
    parsedNeighborhood,
    parsedCity,
    parsedState
  };
};

interface ClientsFormProps {
  editingClient: Client | null;
  onAddClient: (client: Omit<Client, 'id' | 'createdAt'>) => void;
  onUpdateClient: (client: Client) => void;
  onCancel: () => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  googleUser: any;
  googleToken: string | null;
  googleContacts: any[];
  isFetchingGoogle: boolean;
  onGoogleConnect: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
}

export default function ClientsForm({
  editingClient,
  onAddClient,
  onUpdateClient,
  onCancel,
  onShowNotification,
  googleUser,
  googleToken,
  googleContacts,
  isFetchingGoogle,
  onGoogleConnect,
  onGoogleDisconnect,
}: ClientsFormProps) {
  // Form states
  const [name, setName] = useState('');
  const [document, setDocument] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Brazilian detailed address states
  const [cep, setCep] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [isSearchingCEP, setIsSearchingCEP] = useState(false);

  // Suggestions state
  const [activeSuggestionField, setActiveSuggestionField] = useState<'name' | 'phone' | null>(null);

  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Synchronize internal state on edit client load
  useEffect(() => {
    if (editingClient) {
      setName(editingClient.name);
      setDocument(editingClient.document);
      setPhone(editingClient.phone);
      setEmail(editingClient.email);
      
      // Set separate fields if they exist, or parse from address
      if (editingClient.street || editingClient.cep || editingClient.neighborhood) {
        setCep(editingClient.cep || '');
        setStreet(editingClient.street || '');
        setNumber(editingClient.number || '');
        setComplement(editingClient.complement || '');
        setNeighborhood(editingClient.neighborhood || '');
        setCity(editingClient.city || '');
        setState(editingClient.state || '');
        setAddress(editingClient.address);
      } else {
        // Parse the string
        const parsed = parseAddressString(editingClient.address);
        setCep(parsed.parsedCEP);
        setStreet(parsed.parsedStreet);
        setNumber(parsed.parsedNumber);
        setComplement(parsed.parsedComplement);
        setNeighborhood(parsed.parsedNeighborhood);
        setCity(parsed.parsedCity);
        setState(parsed.parsedState);
        setAddress(editingClient.address);
      }
    } else {
      setName('');
      setDocument('');
      setAddress('');
      setCep('');
      setStreet('');
      setNumber('');
      setComplement('');
      setNeighborhood('');
      setCity('');
      setState('');
      setPhone('');
      setEmail('');
    }
  }, [editingClient]);

  // Handle CEP Input changes & search trigger
  const handleCEPChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 8) value = value.substring(0, 8);
    
    // Apply mask: XXXXX-XXX
    if (value.length > 5) {
      value = `${value.substring(0, 5)}-${value.substring(5)}`;
    }
    
    setCep(value);
    
    // Auto lookup on 8 digits
    const clean = value.replace(/\D/g, '');
    if (clean.length === 8) {
      handleCEPLookup(clean);
    }
  };

  const handleCEPLookup = async (cepValue: string) => {
    const cleanedCEP = cepValue.replace(/\D/g, '');
    if (cleanedCEP.length !== 8) return;
    
    setIsSearchingCEP(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanedCEP}/json/`);
      const data = await response.json();
      if (!data.erro) {
        setStreet(data.logradouro || '');
        setNeighborhood(data.bairro || '');
        setCity(data.localidade || '');
        setState(data.uf || '');
        onShowNotification('Endereço preenchido automaticamente via CEP!', 'success');
      } else {
        onShowNotification('CEP não encontrado.', 'error');
      }
    } catch (err) {
      console.error('Erro ao consultar CEP:', err);
      onShowNotification('Erro de rede ao consultar CEP.', 'error');
    } finally {
      setIsSearchingCEP(false);
    }
  };

  // Auto-assemble full address when individual fields change
  useEffect(() => {
    if (street || number || complement || neighborhood || city || state || cep) {
      const parts: string[] = [];
      if (street) parts.push(street);
      if (number) parts.push(number);
      if (complement) parts.push(complement);
      if (neighborhood) parts.push(neighborhood);
      if (city || state) {
        const cityState = [city, state].filter(Boolean).join(' - ');
        parts.push(cityState);
      }
      if (cep) parts.push(`CEP: ${cep}`);
      setAddress(parts.join(', '));
    }
  }, [cep, street, number, complement, neighborhood, city, state]);

  // Handle click outside to close suggestions popup
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
        setActiveSuggestionField(null);
      }
    };
    window.document.addEventListener('mousedown', handleClickOutside);
    return () => window.document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleImportFromContactsInForm = async () => {
    if (typeof window === 'undefined') return;
    if (!('contacts' in navigator && 'ContactsManager' in window)) {
      onShowNotification('A API Contact Picker não é suportada por este navegador. Use um celular compatível ou digite os dados manualmente!', 'error');
      return;
    }
    try {
      const props = ['name', 'tel', 'email'];
      const opts = { multiple: false };
      const contacts = await (navigator as any).contacts.select(props, opts);
      if (contacts && contacts.length > 0) {
        const contact = contacts[0];
        const contactName = contact.name?.[0] || '';
        const contactPhone = contact.tel?.[0] || '';
        const contactEmail = contact.email?.[0] || '';
        
        if (contactName) {
          setName(contactName);
        }
        if (contactPhone) {
          setPhone(formatBRPhone(contactPhone));
        }
        if (contactEmail) {
          setEmail(contactEmail);
        }
        onShowNotification('Dados do contato importados com sucesso!', 'success');
      }
    } catch (err: any) {
      console.error(err);
      if (err.name === 'AbortError') {
        return;
      }
      const isIframe = window.self !== window.top;
      if (isIframe || (err.message && err.message.toLowerCase().includes('top frame'))) {
        onShowNotification('Acesso à agenda bloqueado no editor (limitação de iframe). Por favor, abra o aplicativo em uma Nova Aba (ícone no canto superior direito do visualizador) para usar esta função!', 'error');
      } else {
        onShowNotification('Erro ao acessar a agenda do celular: ' + err.message, 'error');
      }
    }
  };

  const getSuggestions = () => {
    if (activeSuggestionField === 'name' && name.trim().length >= 2) {
      const q = normalizeString(name);
      return googleContacts.filter(c => normalizeString(c.name).includes(q));
    }
    if (activeSuggestionField === 'phone' && phone.replace(/\D/g, '').length >= 2) {
      const q = phone.replace(/\D/g, '');
      return googleContacts.filter(c => c.phone.replace(/\D/g, '').includes(q));
    }
    return [];
  };

  const suggestions = getSuggestions().slice(0, 5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      onShowNotification('Por favor, preencha o nome do cliente.', 'error');
      return;
    }

    const payload = {
      name,
      document,
      address,
      phone,
      email,
      cep,
      street,
      number,
      complement,
      neighborhood,
      city,
      state
    };

    if (editingClient) {
      onUpdateClient({
        ...editingClient,
        ...payload
      });
      onShowNotification('Cliente atualizado com sucesso!', 'success');
    } else {
      onAddClient(payload);
      onShowNotification('Cliente cadastrado com sucesso!', 'success');
    }
    onCancel();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 flex-wrap gap-2">
        <h3 className="text-sm font-bold text-gray-800">
          {editingClient ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}
        </h3>
        <button
          type="button"
          onClick={handleImportFromContactsInForm}
          className="flex items-center space-x-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-100 font-semibold px-2.5 py-1 rounded-md text-[11px] transition-all cursor-pointer active:scale-95"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Importar dos Contatos</span>
        </button>
      </div>

      {/* Google Sync Status Banner */}
      <div className="bg-slate-50 border border-slate-150 p-3 rounded-lg flex items-center justify-between flex-wrap gap-2 text-xs">
        {googleUser ? (
          <div className="flex items-center space-x-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-gray-600 text-[11px]">
              Conectado como <strong className="text-slate-800">{googleUser.displayName || googleUser.email}</strong>. Busca rápida ativa ao digitar nome ou fone.
            </span>
          </div>
        ) : (
          <div className="flex items-center space-x-2">
            <CloudLightning className="w-4 h-4 text-amber-500 animate-bounce" />
            <span className="text-gray-500 text-[11px]">
              Quer sugerir automaticamente ao digitar? Conecte sua conta Google!
            </span>
          </div>
        )}
        
        {googleUser ? (
          <button
            type="button"
            onClick={onGoogleDisconnect}
            className="text-[10px] text-red-600 hover:underline font-bold cursor-pointer"
          >
            Desconectar Google
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoogleConnect}
            disabled={isFetchingGoogle}
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-100 border border-gray-200 text-gray-700 px-2 py-1 rounded-md text-[10px] font-bold shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{isFetchingGoogle ? 'Sincronizando...' : 'Conectar Conta Google'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2 relative">
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            Nome do Cliente / Razão Social <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setActiveSuggestionField('name');
            }}
            onFocus={() => setActiveSuggestionField('name')}
            placeholder="Ex: Carlos Henrique Silva"
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
          />
          {activeSuggestionField === 'name' && name.trim().length >= 2 && suggestions.length > 0 && (
            <div ref={suggestionsRef} className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-gray-100">
              <div className="bg-slate-50 px-2 py-1 text-[9px] font-bold text-gray-400 uppercase tracking-wider">Contatos do Google Encontrados</div>
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setName(s.name);
                    if (s.phone) setPhone(s.phone);
                    if (s.email) setEmail(s.email);
                    setActiveSuggestionField(null);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-gray-700">{s.name}</p>
                    {s.phone && <p className="text-[10px] text-gray-400 font-mono">{s.phone}</p>}
                  </div>
                  {s.email && <span className="text-[9px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded truncate max-w-[120px]">{s.email}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            CPF / CNPJ (Opcional)
          </label>
          <input
            type="text"
            value={document}
            onChange={(e) => setDocument(formatCPFCNPJ(e.target.value))}
            placeholder="Ex: 123.456.789-00 ou 00.000.000/0001-00"
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
          />
        </div>

        <div className="relative">
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            WhatsApp / Celular (Opcional)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(formatBRPhone(e.target.value));
              setActiveSuggestionField('phone');
            }}
            onFocus={() => setActiveSuggestionField('phone')}
            placeholder="Ex: (11) 99999-9999"
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
          />
          {activeSuggestionField === 'phone' && phone.replace(/\D/g, '').length >= 2 && suggestions.length > 0 && (
            <div ref={suggestionsRef} className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-gray-100">
              <div className="bg-slate-50 px-2 py-1 text-[9px] font-bold text-gray-400 uppercase tracking-wider">Contatos do Google Encontrados</div>
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setName(s.name);
                    if (s.phone) setPhone(s.phone);
                    if (s.email) setEmail(s.email);
                    setActiveSuggestionField(null);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-gray-700">{s.name}</p>
                    {s.phone && <p className="text-[10px] text-gray-400 font-mono">{s.phone}</p>}
                  </div>
                  {s.email && <span className="text-[9px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded truncate max-w-[120px]">{s.email}</span>}
                </button>
              ))}
            </div>
          )}
          <span className="text-[9px] text-gray-400 mt-0.5 block">Formato brasileiro automático com DDD</span>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
            E-mail de Contato (Opcional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Ex: cliente@email.com"
            className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
          />
        </div>

        <div className="sm:col-span-2 border-t border-gray-100 pt-4 mt-2">
          <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-red-500" />
            Endereço do Cliente (Padrão Brasileiro para GPS)
          </h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
            {/* CEP */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                CEP (Autocomplete)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={cep}
                  onChange={handleCEPChange}
                  placeholder="Ex: 01311-200"
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-3 pr-10 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleCEPLookup(cep)}
                  disabled={isSearchingCEP || cep.replace(/\D/g, '').length !== 8}
                  className="absolute right-1 top-1 bottom-1 px-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-600 rounded-md text-[10px] font-bold flex items-center justify-center transition-colors border border-gray-200/50 cursor-pointer"
                  title="Buscar Endereço via CEP"
                >
                  {isSearchingCEP ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  ) : (
                    <span>Buscar</span>
                  )}
                </button>
              </div>
            </div>

            {/* Rua */}
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Rua / Logradouro
              </label>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Ex: Avenida Paulista"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            {/* Número */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Número
              </label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="Ex: 1000"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-bold"
              />
            </div>

            {/* Complemento */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Complemento (Opcional)
              </label>
              <input
                type="text"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
                placeholder="Ex: Apto 12"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            {/* Bairro */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Bairro
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ex: Bela Vista"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            {/* Cidade */}
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Cidade
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ex: São Paulo"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            {/* Estado */}
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Estado (UF)
              </label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
              >
                <option value="">Selecione...</option>
                {BRAZILIAN_STATES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Format preview for GPS and verification */}
          <div className="mt-4 bg-slate-50 border border-slate-200/60 p-3 rounded-2xl flex items-start gap-2.5">
            <MapIcon className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Endereço Formatado Completo (GPS):</span>
              <p className="text-xs font-bold text-slate-700 mt-0.5 leading-relaxed break-words">
                {address || 'Preencha os campos para ver a formatação final automática.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95"
        >
          {editingClient ? 'Salvar Alterações' : 'Confirmar Cadastro'}
        </button>
      </div>
    </form>
  );
}
