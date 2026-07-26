import React from 'react';
import { Client } from '../../types';
import { Phone, Mail, MapPin, Navigation, History, Edit2, Trash2, Users } from 'lucide-react';
import { normalizePhoneForWhatsApp } from '../../utils';

interface ClientsTableProps {
  clients: Client[];
  onOpenEdit: (client: Client) => void;
  onDelete: (id: string) => void;
  onOpenHistory: (client: Client) => void;
  onOpenNavigation: (name: string, address: string) => void;
}

export default function ClientsTable({
  clients,
  onOpenEdit,
  onDelete,
  onOpenHistory,
  onOpenNavigation,
}: ClientsTableProps) {
  if (clients.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center animate-fade-in">
        <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
        <h4 className="text-gray-800 font-bold text-xs">Nenhum cliente encontrado</h4>
        <p className="text-[11px] text-gray-400 mt-1">
          Sua busca não retornou resultados ou você não possui clientes cadastrados.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {clients.map((c) => (
        <div
          key={c.id}
          className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between hover:shadow transition-shadow"
        >
          <div className="space-y-3">
            {/* Header profile initials */}
            <div className="flex items-center space-x-3 pb-2.5 border-b border-gray-50">
              <div className="w-9 h-9 bg-blue-50 text-blue-700 rounded-lg font-bold text-xs flex items-center justify-center shrink-0">
                {c.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-bold text-gray-800 text-xs truncate">{c.name}</h4>
                <span className="text-[9px] font-mono font-bold text-gray-400 uppercase">
                  DOC: {c.document || 'Não informado'}
                </span>
              </div>
            </div>

            {/* Contact specifications */}
            <div className="space-y-2 text-xs text-gray-600">
              <div className="flex items-center justify-between gap-2 group">
                <div className="flex items-center space-x-2 min-w-0">
                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate text-gray-500">{c.phone || 'Sem telefone'}</span>
                </div>
                {c.phone && (
                  <a
                    href={`https://wa.me/${normalizePhoneForWhatsApp(c.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 hover:text-emerald-800 border border-emerald-100 rounded-md text-[10px] font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
                    title="Conversar via WhatsApp"
                  >
                    <svg className="w-3 h-3 fill-current text-emerald-500" viewBox="0 0 24 24">
                      <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984a9.96 9.96 0 0 0 1.333 4.993L2 22l5.135-1.347a9.928 9.928 0 0 0 4.877 1.28c5.505 0 9.988-4.478 9.989-9.984C22 6.478 17.517 2 12.012 2zm6.39 14.122c-.274.767-1.585 1.401-2.185 1.484-.543.074-1.244.131-3.64-1.242-3.064-1.758-5.012-4.864-5.165-5.068-.152-.204-1.22-1.626-1.22-3.107 0-1.48.777-2.209 1.05-2.505.275-.296.609-.37.813-.37.204 0 .406.002.583.009.186.008.435-.072.68.513.25.597.857 2.083.931 2.233.074.15.124.324.025.522-.1.198-.148.32-.295.49-.148.172-.313.385-.447.517-.15.148-.306.31-.132.61.174.3.774 1.274 1.66 2.062.146.129.28.243.401.341 1.139.92 1.79.79 2.083.486.253-.263.857-1.026 1.156-1.375.3-.349.6-.291.956-.16.356.131 2.261 1.066 2.361 1.116.1.05.167.149.217.234.05.084.05.49-.125 1.258z"/>
                    </svg>
                    <span>Conversar</span>
                  </a>
                )}
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate text-gray-500">{c.email || 'Sem e-mail'}</span>
              </div>
              <div className="flex items-start justify-between gap-1 group">
                <div 
                  onClick={() => c.address && onOpenNavigation(c.name, c.address)}
                  className={`flex items-start space-x-2 min-w-0 ${c.address ? 'cursor-pointer hover:text-blue-600 transition-colors' : ''}`}
                  title={c.address ? "Clique para abrir o Painel de Navegação Inteligente" : undefined}
                >
                  <MapPin className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${c.address ? 'text-red-500' : 'text-gray-400'}`} />
                  <span className="line-clamp-2 leading-relaxed text-gray-500" title={c.address}>
                    {c.address || 'Sem endereço'}
                  </span>
                </div>
                {c.address && (
                  <button
                    onClick={() => onOpenNavigation(c.name, c.address)}
                    className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 rounded shrink-0 transition-all cursor-pointer shadow-sm"
                    title="Abrir Painel de Navegação Inteligente (Google Maps, Waze)"
                  >
                    <Navigation className="w-2.5 h-2.5 rotate-45 text-blue-500" />
                    <span>Navegar</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Actions footer */}
          <div className="mt-4 pt-2.5 border-t border-gray-100 flex items-center justify-between">
            <span className="text-[9px] font-mono text-gray-400">
              Cadastrado em {new Date(c.createdAt).toLocaleDateString('pt-BR')}
            </span>

            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => onOpenHistory(c)}
                className="p-1 px-1.5 bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 border border-slate-100 hover:border-indigo-100 rounded-lg transition-all cursor-pointer flex items-center space-x-1 shrink-0"
                title="Ver histórico de atendimentos, visitas e OS"
              >
                <History className="w-3 h-3 text-indigo-500" />
                <span className="text-[9px] font-bold text-indigo-700">Histórico</span>
              </button>
              
              <button
                onClick={() => onOpenEdit(c)}
                className="p-1 hover:bg-gray-50 text-gray-400 hover:text-blue-600 rounded transition-colors cursor-pointer"
                title="Editar cadastro"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onDelete(c.id)}
                className="p-1 hover:bg-gray-50 text-gray-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                title="Remover cliente"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
