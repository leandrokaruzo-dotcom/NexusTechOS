import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { initCapacitorApp } from './utils/capacitorMobile.ts';
import './index.css';

// Initialize Capacitor plugins if running on Android/iOS mobile runtime
initCapacitorApp();

// Interceptor global para silenciar apenas avisos e erros de rede/HMR conhecidos no console do navegador
if (typeof window !== 'undefined') {
  const originalWarn = console.warn;
  const originalError = console.error;

  console.warn = (...args) => {
    const msg = args.map(arg => typeof arg === 'string' ? arg : (arg?.message || String(arg))).join(' ');
    if (
      msg.includes('failed to connect to websocket') ||
      msg.includes('WebSocket') ||
      msg.includes('HMR')
    ) {
      return;
    }
    originalWarn.apply(console, args);
  };

  console.error = (...args) => {
    const msg = args.map(arg => typeof arg === 'string' ? arg : (arg?.message || String(arg))).join(' ');
    if (
      msg.includes('failed to connect to websocket') ||
      msg.includes('WebSocket') ||
      msg.includes('HMR')
    ) {
      return;
    }
    originalError.apply(console, args);
  };
}

// Service Worker registration with automatic update checks on focus
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const env = (import.meta as any).env;
  const isDev = env?.DEV || window.location.hostname === 'localhost' || (window.location.hostname.includes('run.app') && !window.location.hostname.includes('ais-pre'));
  
  if (isDev) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    }).catch(() => {});
  } else {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then((registration) => {
        // Checar atualizações sempre que a aba voltar ao foco
        window.addEventListener('focus', () => {
          registration.update().catch(() => {});
        });
      }).catch((err) => console.warn('Erro SW:', err));
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

