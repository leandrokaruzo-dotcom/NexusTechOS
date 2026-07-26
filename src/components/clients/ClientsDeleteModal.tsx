import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ClientsDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ClientsDeleteModal({
  isOpen,
  onClose,
  onConfirm,
}: ClientsDeleteModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-sm w-full p-5 space-y-4">
        <div className="flex items-center space-x-3 text-amber-600">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h3 className="text-xs font-bold text-gray-900">Confirmar Exclusão</h3>
        </div>
        <p className="text-[11px] text-gray-500 leading-relaxed">
          Deseja realmente excluir este cliente? Todos os recibos deste cliente também serão removidos do sistema.
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
          >
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}
