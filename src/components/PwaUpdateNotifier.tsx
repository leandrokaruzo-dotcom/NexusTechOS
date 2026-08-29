import React, { useState, useEffect } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { APP_BUILD_ID } from '../version';

export function PwaUpdateNotifier() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Log do identificador de build no console para fins de auditoria em runtime
    console.log(`%c[NEXUSTECH BUILD] ${APP_BUILD_ID}`, 'background: #0284c7; color: white; padding: 2px 8px; border-radius: 4px; font-weight: bold;');

    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;

      // Se já houver um worker em espera (instalado mas aguardando ativação)
      if (reg.waiting) {
        setWaitingWorker(reg.waiting);
        setUpdateAvailable(true);
      }

      // Escutar quando um novo worker for encontrado
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
              setUpdateAvailable(true);
            }
          });
        }
      });
    }).catch((err) => {
      console.warn('[PWA] Verificação de atualização falhou silenciosamente:', err);
    });
  }, []);

  const handleApplyUpdate = () => {
    setIsUpdating(true);
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  if (!updateAvailable || isDismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-[9999] max-w-sm w-[calc(100vw-2rem)] bg-slate-900/95 border border-sky-500/40 backdrop-blur-md rounded-2xl p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300 text-white">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-sky-500/20 rounded-xl text-sky-400 shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0 pr-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
            Nova Atualização Disponível
          </h4>
          <p className="text-[11px] text-slate-300 mt-1 leading-snug">
            Uma versão mais recente do NexusTech OS foi publicada com melhorias técnicas.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyUpdate}
              disabled={isUpdating}
              className="px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              {isUpdating ? 'Atualizando...' : 'Atualizar Agora'}
            </button>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              className="px-2.5 py-1.5 text-slate-400 hover:text-white text-xs font-medium rounded-xl transition-colors cursor-pointer"
            >
              Depois
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          className="text-slate-500 hover:text-slate-300 p-1 -mr-1 -mt-1 rounded-lg transition-colors cursor-pointer"
          title="Fechar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
