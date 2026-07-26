import React from 'react';
import { Search, Plus, Users } from 'lucide-react';

interface ClientsHeaderProps {
  isFormOpen: boolean;
  onOpenCreate: () => void;
  onOpenImport: () => void;
}

export function ClientsHeader({
  isFormOpen,
  onOpenCreate,
  onOpenImport,
}: ClientsHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
      <div>
        <h2 className="text-lg font-bold text-gray-800 tracking-tight">Cadastro de Clientes</h2>
        <p className="text-xs text-gray-500 mt-0.5">Registre e gerencie a base de clientes pagadores do seu sistema</p>
      </div>
      {!isFormOpen && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenImport}
            className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold px-3 py-1.5 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Importar Agenda/Contatos</span>
          </button>
          <button
            onClick={onOpenCreate}
            className="flex items-center space-x-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs transition-all shadow-sm cursor-pointer active:scale-95"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5px]" />
            <span>Novo Cliente</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface ClientsSearchProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
}

export function ClientsSearch({
  searchTerm,
  onSearchChange,
}: ClientsSearchProps) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Buscar clientes por nome, CPF/CNPJ, e-mail ou WhatsApp..."
        className="w-full bg-white border border-gray-200 rounded-lg pl-10 pr-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all shadow-sm"
      />
    </div>
  );
}
