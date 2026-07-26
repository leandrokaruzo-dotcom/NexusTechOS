import { useState, useEffect } from 'react';
import { X, Smartphone, Apple, Chrome, Share2, PlusSquare, MoreVertical, Download, Sparkles, Laptop, ExternalLink, AlertCircle, Check, QrCode } from 'lucide-react';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerNativeInstall?: () => void;
  hasNativePrompt: boolean;
}

export default function PWAInstallModal({
  isOpen,
  onClose,
  onTriggerNativeInstall,
  hasNativePrompt
}: PWAInstallModalProps) {
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'desktop'>('android');
  const [detectedOS, setDetectedOS] = useState<'android' | 'ios' | 'desktop' | 'unknown'>('unknown');
  const [isCopied, setIsCopied] = useState(false);
  const [appUrl, setAppUrl] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (typeof window !== 'undefined') {
      let currentUrl = window.location.href;
      // Se estiver rodando dentro do ambiente do AI Studio (iframe ou proxy),
      // forçamos o uso do link público compartilhado para evitar o erro 403 Forbidden no celular.
      if (
        currentUrl.includes('aistudio.google.com') || 
        currentUrl.includes('googleusercontent.com') ||
        currentUrl.includes('localhost')
      ) {
        currentUrl = 'https://ais-pre-4qkerfxxn7wefbtfndjtec-156239843181.us-east1.run.app';
      }
      setAppUrl(currentUrl);
    }

    // Detect User Agent
    const userAgent = window.navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
    const isAndroid = /Android/i.test(userAgent);
    
    if (isIOS) {
      setDetectedOS('ios');
      setActiveTab('ios');
    } else if (isAndroid) {
      setDetectedOS('android');
      setActiveTab('android');
    } else {
      setDetectedOS('desktop');
      setActiveTab('desktop');
    }
  }, [isOpen]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl || window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div id="pwa-install-modal-overlay" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div 
        id="pwa-install-modal-content"
        className="relative w-full max-w-xl bg-white dark:bg-zinc-950 rounded-3xl border border-slate-200/80 dark:border-zinc-800/80 shadow-2xl overflow-hidden flex flex-col my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative background */}
        <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-indigo-50 dark:from-indigo-950/20 to-transparent pointer-events-none" />

        {/* Header */}
        <div className="relative p-6 pb-4 border-b border-slate-100 dark:border-zinc-800/60 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl text-indigo-600 dark:text-indigo-400 shadow-inner">
              <Smartphone className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-black tracking-widest text-indigo-600 dark:text-indigo-400 uppercase">Instalação Nativa</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              </div>
              <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                Como Instalar no Celular / PC
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-zinc-900 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content Area */}
        <div className="relative p-6 overflow-y-auto max-h-[70vh] space-y-5">
          {/* Detected Device Banner */}
          <div className="p-3.5 bg-slate-50 dark:bg-zinc-900/40 rounded-2xl border border-slate-100 dark:border-zinc-800/40 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">Dispositivo detectado:</span>
            <span className="px-2.5 py-1 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full font-bold uppercase tracking-wider text-[10px]">
              {detectedOS === 'ios' ? ' iPhone / iPad' : detectedOS === 'android' ? '🤖 Android' : '💻 Computador'}
            </span>
          </div>

          {/* QR Code Quick Scan Area */}
          <div className="p-5 bg-gradient-to-br from-indigo-500/5 via-indigo-500/[0.02] to-transparent dark:from-indigo-500/10 dark:via-zinc-950 dark:to-zinc-950 rounded-3xl border border-indigo-100/60 dark:border-indigo-950/40 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-3 rounded-2xl shadow-xl shadow-indigo-500/5 border border-slate-100 dark:border-zinc-800/60 flex-shrink-0 flex items-center justify-center relative group">
              <div className="absolute inset-0 bg-indigo-500/5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
              {appUrl ? (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&color=4f46e5&data=${encodeURIComponent(appUrl)}`}
                  alt="QR Code de Instalação"
                  className="w-36 h-36 object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-36 h-36 bg-slate-100 dark:bg-zinc-900 rounded-xl animate-pulse flex items-center justify-center">
                  <QrCode className="w-8 h-8 text-slate-300 animate-spin" />
                </div>
              )}
            </div>
            <div className="text-center sm:text-left space-y-2 flex-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-full font-bold text-[9px] uppercase tracking-wider">
                <QrCode className="w-3 h-3 text-indigo-500" />
                Acesso Rápido Mobile
              </div>
              <h4 className="font-extrabold text-sm text-slate-950 dark:text-white">Escaneie com seu Celular</h4>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed font-medium">
                Abra a câmera do celular e aponte para o código acima para carregar o aplicativo instantaneamente no seu smartphone e seguir as instruções nativas de instalação abaixo.
              </p>
              <div className="pt-1 flex items-center justify-center sm:justify-start gap-2">
                <button
                  onClick={handleCopyLink}
                  className="py-1.5 px-3 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800/80 border border-slate-200 dark:border-zinc-800 text-[10px] font-bold text-slate-700 dark:text-zinc-300 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500 font-extrabold" /> : <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />}
                  {isCopied ? 'Link Copiado!' : 'Copiar Link do App'}
                </button>
              </div>
            </div>
          </div>

          {/* Explanation of the 'Shortcuts' issue */}
          <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20 flex gap-3 text-xs text-slate-700 dark:text-zinc-300">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-amber-700 dark:text-amber-400">Importante: Evite Atalhos de Navegador!</p>
              <p className="leading-relaxed">
                Adicionar como "Atalho" pelo navegador ou abrir dentro do navegador interno do <strong>WhatsApp</strong> faz com que o sistema exiba barras de navegação e limites. 
                Siga as etapas abaixo para instalar o <strong>Aplicativo Oficial</strong> de tela cheia que roda de forma 100% nativa.
              </p>
            </div>
          </div>

          {/* Interactive Platform Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-zinc-900 rounded-xl">
            <button
              onClick={() => setActiveTab('android')}
              className={`py-2 px-1 text-xs font-bold rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'android'
                  ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
            >
              <Chrome className="w-4 h-4" />
              <span>Android</span>
            </button>
            <button
              onClick={() => setActiveTab('ios')}
              className={`py-2 px-1 text-xs font-bold rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'ios'
                  ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
            >
              <Apple className="w-4 h-4" />
              <span>iPhone/iOS</span>
            </button>
            <button
              onClick={() => setActiveTab('desktop')}
              className={`py-2 px-1 text-xs font-bold rounded-lg flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'desktop'
                  ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
            >
              <Laptop className="w-4 h-4" />
              <span>Computador</span>
            </button>
          </div>

          {/* Steps Content */}
          <div className="space-y-4 pt-1">
            {activeTab === 'android' && (
              <div className="space-y-3.5">
                {/* Native Prompt Option (if available) */}
                {hasNativePrompt && onTriggerNativeInstall && (
                  <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl flex flex-col items-center text-center gap-3">
                    <div className="p-2 bg-indigo-600 text-white rounded-full">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                      <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">Instalação Automática Disponível!</h4>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">Seu dispositivo suporta a instalação direta em um clique.</p>
                    </div>
                    <button
                      onClick={onTriggerNativeInstall}
                      className="w-full py-2 px-4 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-xs font-bold text-white rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Instalar Aplicativo Oficial
                    </button>
                  </div>
                )}

                {/* Step by Step Manual */}
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-zinc-300">
                  Passo a Passo Manual (Recomendado):
                </h4>

                <div className="relative border-l border-slate-200 dark:border-zinc-800 pl-5 ml-2.5 space-y-5">
                  {/* Step 1 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      1
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Abra no Google Chrome</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5">
                      Certifique-se de que não está usando o navegador embutido do WhatsApp ou Instagram. Se necessário, copie o link e cole diretamente no Google Chrome.
                    </p>
                  </div>

                  {/* Step 2 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      2
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Acesse o Menu</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5 flex items-center gap-1">
                      Toque no ícone de três pontinhos <MoreVertical className="w-3.5 h-3.5 inline text-slate-400" /> no canto superior direito do Chrome.
                    </p>
                  </div>

                  {/* Step 3 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      3
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Instalar Aplicativo</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5">
                      Selecione <strong className="text-slate-800 dark:text-zinc-200">"Instalar aplicativo"</strong> ou <strong className="text-slate-800 dark:text-zinc-200">"Adicionar à tela inicial"</strong>. O ícone oficial de EletroRefrigeração será instalado diretamente no menu do seu celular!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ios' && (
              <div className="space-y-3.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-zinc-300">
                  Passo a Passo para iPhone/iOS (Obrigatório Safari):
                </h4>

                <div className="relative border-l border-slate-200 dark:border-zinc-800 pl-5 ml-2.5 space-y-5">
                  {/* Step 1 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      1
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Abra no Navegador Safari</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5">
                      No iPhone, a instalação de PWAs funciona <strong>apenas pelo navegador Safari original</strong>. Toque em copiar link abaixo e cole-o no Safari:
                    </p>
                    <button
                      onClick={handleCopyLink}
                      className="mt-2 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-[10px] font-bold text-slate-700 dark:text-zinc-300 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      {isCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <ExternalLink className="w-3 h-3" />}
                      {isCopied ? 'Link Copiado!' : 'Copiar Link para abrir no Safari'}
                    </button>
                  </div>

                  {/* Step 2 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      2
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Toque em Compartilhar</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5 flex items-center gap-1">
                      Toque no ícone de <strong className="text-slate-800 dark:text-zinc-200 flex items-center gap-1 font-extrabold"><Share2 className="w-3.5 h-3.5 inline text-indigo-500" /> Compartilhar</strong> (o quadrado com uma seta para cima na barra inferior do Safari).
                    </p>
                  </div>

                  {/* Step 3 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      3
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Adicionar à Tela de Início</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5 flex items-center gap-1.5">
                      Role o menu para baixo e toque em <strong className="text-slate-800 dark:text-zinc-200 flex items-center gap-1"><PlusSquare className="w-3.5 h-3.5 inline text-indigo-500" /> Adicionar à Tela de Início</strong>.
                    </p>
                  </div>

                  {/* Step 4 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      4
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Finalizar Instalação</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5">
                      Toque em <strong className="text-slate-800 dark:text-zinc-200">"Adicionar"</strong> no canto superior direito. Pronto! O app aparecerá na tela inicial como um aplicativo oficial em tela cheia de verdade!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'desktop' && (
              <div className="space-y-3.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-zinc-300">
                  Instalação no Computador (Chrome/Edge):
                </h4>

                <div className="relative border-l border-slate-200 dark:border-zinc-800 pl-5 ml-2.5 space-y-5">
                  {/* Step 1 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      1
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Ícone na Barra de Endereço</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5">
                      No Google Chrome ou Microsoft Edge no computador, você verá um ícone de computador pequeno com uma setinha de download (<strong className="text-indigo-500 font-bold font-mono">+</strong>) no lado direito da barra de links.
                    </p>
                  </div>

                  {/* Step 2 */}
                  <div className="relative">
                    <span className="absolute -left-[31px] top-0.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-black border-4 border-white dark:border-zinc-950">
                      2
                    </span>
                    <h5 className="font-extrabold text-xs text-slate-900 dark:text-white">Confirmar Instalação</h5>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed mt-0.5 flex items-center gap-1">
                      Clique nesse ícone ou acesse o menu de três pontinhos (⋮) no navegador e selecione <strong className="text-slate-800 dark:text-zinc-200">"Instalar EletroRefrigeração"</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 dark:border-zinc-800/60 bg-slate-50/50 dark:bg-zinc-900/20 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
            <span>Desenvolvido com tecnologia PWA Avançada</span>
            <span>Versão Segura (HTTPS)</span>
          </div>
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-extrabold text-slate-700 dark:text-zinc-300 rounded-2xl transition-all cursor-pointer text-center"
          >
            Entendi, vou instalar
          </button>
        </div>
      </div>
    </div>
  );
}
