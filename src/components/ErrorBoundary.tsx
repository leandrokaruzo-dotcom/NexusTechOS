import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { PlatformBrand } from '../core/brand/PlatformBrand';
import { NexusTechLogo } from './NexusTechLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const brand = PlatformBrand.get();
      return (
        <div className="min-h-screen bg-[#07090e] text-white flex items-center justify-center p-6 font-sans">
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400" />
            
            <div className="flex justify-center pt-2">
              <NexusTechLogo size="md" variant="full" showTagline={false} />
            </div>

            <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center justify-center text-amber-400 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-white">Recuperação de Interface — {brand.name}</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              {brand.tagline}. Foi identificada uma inconsistência temporária de carregamento.
            </p>
            {this.state.error?.message && (
              <div className="p-3 bg-[#06080d] border border-slate-800 rounded-xl text-left text-[11px] font-mono text-slate-400 max-h-32 overflow-y-auto">
                {this.state.error.message}
              </div>
            )}
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recarregar Plataforma</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
