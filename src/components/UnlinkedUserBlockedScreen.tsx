import React from 'react';
import { LogOut, ShieldAlert, Building2 } from 'lucide-react';
import { auth } from '../firebase';

interface UnlinkedUserBlockedScreenProps {
  message?: string;
  userEmail?: string | null;
  onLogout?: () => void;
}

export default function UnlinkedUserBlockedScreen({
  message,
  userEmail,
  onLogout
}: UnlinkedUserBlockedScreenProps) {
  const emailToDisplay = userEmail || auth?.currentUser?.email || 'N/A';
  const displayMsg = message || 'Usuário autenticado, mas sem vínculo ativo com uma empresa.';

  const handleSignOut = async () => {
    if (onLogout) {
      onLogout();
    } else {
      try {
        await auth.signOut();
      } catch (e) {
        console.error('Error logging out:', e);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 antialiased">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center animate-fade-in">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold uppercase tracking-wider">
            <Building2 className="w-3.5 h-3.5" />
            <span>Acesso Restrito</span>
          </span>
          <h2 className="text-xl font-black text-white tracking-tight">
            Vínculo com Empresa Ausente
          </h2>
          <p className="text-sm text-slate-300 font-medium leading-relaxed">
            {displayMsg}
          </p>
        </div>

        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/60 text-left space-y-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Conta Autenticada:</p>
          <p className="text-xs font-mono font-bold text-emerald-400 truncate">{emailToDisplay}</p>
          <p className="text-[11px] text-slate-400 pt-1">
            Entre em contato com o administrador do tenant para cadastrar seu e-mail como colaborador ativo.
          </p>
        </div>

        <button
          onClick={handleSignOut}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-black text-sm rounded-2xl shadow-lg shadow-rose-600/25 flex items-center justify-center space-x-2 transition-all cursor-pointer active:scale-95 border border-rose-400/30"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair e Entrar com Outra Conta</span>
        </button>
      </div>
    </div>
  );
}
