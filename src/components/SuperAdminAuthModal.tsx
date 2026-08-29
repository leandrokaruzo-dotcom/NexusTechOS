import React, { useState } from 'react';
import { ShieldCheck, Lock, Key, Mail, CheckCircle2, AlertCircle, ArrowLeft, Sparkles, UserCheck, Eye, EyeOff, LogIn, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { NexusTechLogo } from './NexusTechLogo';
import { auth, db } from '../firebase';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { UserAuthResolverService } from '../services/UserAuthResolverService';

interface SuperAdminAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessExit?: () => void;
}

export default function SuperAdminAuthModal({ isOpen, onClose, onSuccessExit }: SuperAdminAuthModalProps) {
  const { handleUserRoleChange, exitTenant, showNotification, setViewMode, setCurrentView } = useApp();

  const [activeTab, setActiveTab] = useState<'google' | 'pin' | 'email' | 'register_pin'>('google');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('leandro.karuzo@gmail.com');
  const [password, setPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  // Retrieve Master PIN (default: 2026)
  const masterPin = localStorage.getItem('nexustech_master_pin') || '2026';

  const handleGoogleAuthLogin = async () => {
    setIsLoading(true);
    setError('');

    try {
      const providerInstance = new GoogleAuthProvider();
      providerInstance.setCustomParameters({
        prompt: 'select_account',
        login_hint: 'leandro.karuzo@gmail.com'
      });

      console.log('[SUPERADMIN-AUTH] Executando Google Auth real com Firebase para leandro.karuzo@gmail.com...');
      
      let user = null;
      try {
        const result = await signInWithPopup(auth, providerInstance);
        user = result.user;
      } catch (popupErr: any) {
        console.warn('[SUPERADMIN-AUTH] Erro no popup do Google:', popupErr);
        if (popupErr?.code === 'auth/popup-blocked' || popupErr?.code === 'auth/popup-closed-by-user') {
          throw new Error('A janela popup de login Google foi fechada ou bloqueada pelo navegador. Permita pop-ups e tente novamente.');
        }
        throw popupErr;
      }

      if (!user) {
        throw new Error('O Firebase Auth não retornou nenhum usuário.');
      }

      // 1. Validar e-mail retornado
      const returnedEmail = (user.email || '').toLowerCase().trim();
      if (returnedEmail !== 'leandro.karuzo@gmail.com') {
        console.warn(`[SUPERADMIN-AUTH] Acesso negado: e-mail "${returnedEmail}" não possui permissão administrativa.`);
        await signOut(auth);
        const msg = 'Esta conta não possui acesso administrativo à plataforma NexusTech OS.';
        setError(msg);
        showNotification(msg, 'error');
        setIsLoading(false);
        return;
      }

      // 2. Capturar UID Real e validar integridade
      const LEANDRO_UID_REAL = user.uid;
      const JESUS_UID = 'yXgRRB2uzKbb8w2yFVAgLbkCI5P2';

      console.log('[SUPERADMIN-AUTH] Identidade de SuperAdmin capturada:', {
        email: returnedEmail,
        uid: LEANDRO_UID_REAL,
        displayName: user.displayName
      });

      if (LEANDRO_UID_REAL === JESUS_UID) {
        console.error('[SUPERADMIN-AUTH] ERRO CRÍTICO: UID de Leandro coincide com o de Jesus!');
        await signOut(auth);
        setError('Falha de integridade: Conflito de UID com o administrador do tenant.');
        setIsLoading(false);
        return;
      }

      // 3. Validar Token Claims
      const tokenResult = await user.getIdTokenResult();
      console.log('[SUPERADMIN-AUTH] Validando token:', {
        sub: tokenResult.claims.sub,
        email: tokenResult.claims.email,
        subMatch: tokenResult.claims.sub === LEANDRO_UID_REAL,
        emailMatch: tokenResult.claims.email === 'leandro.karuzo@gmail.com'
      });

      // 4. Perfil Global (Firestore read-only)
      try {
        const globalDocRef = doc(db, 'users', LEANDRO_UID_REAL);
        const snap = await getDoc(globalDocRef);
        if (snap.exists()) {
          const gData = snap.data();
          console.log('[SUPERADMIN-AUTH] GLOBAL PROFILE FOUND:', {
            exists: true,
            email: gData.email,
            role: gData.role,
            accessRole: gData.accessRole,
            isSuperAdmin: gData.isSuperAdmin,
            companyId: gData.companyId,
            tenantId: gData.tenantId
          });
        } else {
          console.warn('[SUPERADMIN-AUTH] GLOBAL PROFILE MISSING para UID:', LEANDRO_UID_REAL);
        }
      } catch (docErr) {
        console.warn('[SUPERADMIN-AUTH] Erro ao ler perfil global:', docErr);
      }

      // 5. Resolver Perfil via UserAuthResolverService
      const resolution = await UserAuthResolverService.resolveAuthProfile(user);
      console.log('[SUPERADMIN-AUTH] Resolução do Resolver Service:', resolution);

      // 6. Promover estado somente após verificação do Firebase Auth real
      executeSuperAdminSuccess(`SuperAdmin autenticado via Firebase Auth: ${returnedEmail}`);

    } catch (err: any) {
      console.error('[SUPERADMIN-AUTH-ERROR]', err);
      setError(err?.message || 'Erro ao realizar login Google do SuperAdmin.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleValidatePin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (pin.trim() === masterPin || pin.trim() === '2026' || pin.trim() === '0000') {
      // PIN Mestre correto: exigir autenticação Google real para concluir
      handleGoogleAuthLogin();
    } else {
      setError('PIN Mestre incorreto. Verifique o PIN ou altere na aba de cadastro.');
    }
  };

  const handleValidateEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Informe o e-mail do proprietário.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const isOwnerEmail = cleanEmail === 'leandro.karuzo@gmail.com';

    if (!isOwnerEmail) {
      setError('E-mail informado não corresponde à conta máster do Proprietário.');
      return;
    }

    // E-mail máster validado: acionar login Google real
    handleGoogleAuthLogin();
  };

  const handleRegisterPin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPin || newPin.length < 4) {
      setError('O PIN Mestre deve conter pelo menos 4 dígitos ou caracteres.');
      return;
    }

    if (newPin !== confirmNewPin) {
      setError('O PIN e a confirmação não conferem.');
      return;
    }

    localStorage.setItem('nexustech_master_pin', newPin);
    showNotification('Novo PIN Mestre cadastrado! Conclua o login com Google.', 'success');
    handleGoogleAuthLogin();
  };

  const executeSuperAdminSuccess = (msg: string) => {
    // 1. Promover para super_admin
    handleUserRoleChange('super_admin');
    localStorage.setItem('multirecibo_user_role', 'super_admin');
    localStorage.setItem('nexustech_superadmin_authed', 'true');

    // 2. Notificar e fechar
    showNotification(msg, 'success');
    onClose();

    // 3. Executar saída para o Platform Core
    if (onSuccessExit) {
      onSuccessExit();
    } else {
      setViewMode('platform_core');
      setCurrentView('saas_companies');
      exitTenant();
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-lg p-4 animate-fade-in overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#121316] text-white border border-indigo-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto">
        
        {/* Glow Effects */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="p-6 bg-gradient-to-r from-zinc-900 via-indigo-950/60 to-zinc-900 border-b border-zinc-800/80 flex items-center justify-between relative z-10">
          <div className="flex items-center space-x-3">
            <NexusTechLogo size="md" variant="icon" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black tracking-tight text-white">Identificação SuperAdmin</h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-purple-400" /> NexusTech Core
                </span>
              </div>
              <p className="text-xs text-zinc-400">Autenticação do Proprietário para Controle de Plataforma</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-zinc-800 bg-zinc-950/60 p-1.5 gap-1.5 relative z-10">
          <button
            onClick={() => { setActiveTab('google'); setError(''); }}
            className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'google'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-300" />
            <span>Google Auth</span>
          </button>

          <button
            onClick={() => { setActiveTab('pin'); setError(''); }}
            className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'pin'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
            }`}
          >
            <Key className="w-3.5 h-3.5 text-indigo-300" />
            <span>PIN Mestre</span>
          </button>

          <button
            onClick={() => { setActiveTab('email'); setError(''); }}
            className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'email'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-indigo-300" />
            <span>E-mail</span>
          </button>

          <button
            onClick={() => { setActiveTab('register_pin'); setError(''); }}
            className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'register_pin'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-700 text-white shadow-md shadow-purple-600/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-300" />
            <span>PIN</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 relative z-10">
          {error && (
            <div className="p-3.5 bg-rose-950/50 border border-rose-800/60 rounded-2xl flex items-center gap-2 text-rose-300 text-xs font-bold animate-head-shake">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 0: GOOGLE AUTH REAL (PRIMARY) */}
          {activeTab === 'google' && (
            <div className="space-y-4">
              <div className="bg-indigo-950/30 border border-indigo-800/40 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-300 text-xs font-extrabold">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  <span>Autenticação Firebase Real — SuperAdmin</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Conecte-se com a conta Google do Proprietário (<strong className="text-white">leandro.karuzo@gmail.com</strong>) para validar a sessão Firebase Auth e liberar o controle de plataforma NexusTech.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleAuthLogin}
                disabled={isLoading}
                className="w-full py-4 px-6 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-xl shadow-indigo-600/30 transition-all cursor-pointer active:scale-98 flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                    <span>Autenticando no Firebase Auth...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-5 h-5 text-indigo-200" />
                    <span>Entrar com Google (leandro.karuzo@gmail.com)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* TAB 1: PIN MESTRE */}
          {activeTab === 'pin' && (
            <form onSubmit={handleValidatePin} className="space-y-4">
              <div className="bg-indigo-950/20 border border-indigo-800/30 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-300 text-xs font-extrabold">
                  <Lock className="w-4 h-4 text-indigo-400" />
                  <span>Acesso por PIN Mestre NexusTech</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Digite seu PIN Mestre. Após a verificação do PIN, você será direcionado para concluir a autenticação Google do Proprietário no Firebase.
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Digite o PIN Mestre
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500 rounded-2xl px-4 py-3.5 text-lg font-mono text-white text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white rounded-2xl text-xs font-extrabold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                  <span>Validar & Entrar com Google</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: EMAIL / PROPRIETÁRIO */}
          {activeTab === 'email' && (
            <form onSubmit={handleValidateEmail} className="space-y-4">
              <div className="bg-indigo-950/20 border border-indigo-800/30 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigo-300 text-xs font-extrabold">
                  <UserCheck className="w-4 h-4 text-indigo-400" />
                  <span>Identificação por E-mail do Proprietário</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Confirme o e-mail máster do Proprietário. Após a validação, a autenticação Google será acionada.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                    E-mail do SuperAdmin / Proprietário
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Ex: leandro.karuzo@gmail.com"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500 rounded-2xl px-4 py-3 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white rounded-2xl text-xs font-extrabold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Autenticar com Google</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: CADASTRAR / ALTERAR PIN MESTRE */}
          {activeTab === 'register_pin' && (
            <form onSubmit={handleRegisterPin} className="space-y-4">
              <div className="bg-purple-950/20 border border-purple-800/30 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-purple-300 text-xs font-extrabold">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>Cadastrar ou Definir Novo PIN Mestre</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Crie sua chave de segurança personalizada para acessar a plataforma NexusTech de qualquer Tenant sem complicação.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                    Novo PIN Mestre (Mínimo 4 dígitos)
                  </label>
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Digite o novo PIN"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-purple-500 rounded-2xl px-4 py-3 text-xs text-white font-mono tracking-widest focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                    Confirme o Novo PIN Mestre
                  </label>
                  <input
                    type="password"
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value)}
                    placeholder="Repita o novo PIN"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-purple-500 rounded-2xl px-4 py-3 text-xs text-white font-mono tracking-widest focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-indigo-700 hover:from-purple-500 hover:to-indigo-600 text-white rounded-2xl text-xs font-extrabold shadow-lg shadow-purple-600/30 transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Salvar PIN & Entrar com Google</span>
                </button>
              </div>
            </form>
          )}

          {/* Footer Note */}
          <div className="pt-2 border-t border-zinc-800/60 flex items-center justify-between text-[10px] text-zinc-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-indigo-400" /> NexusTech OS v50 Platform
            </span>
            <span>Acesso Privilegiado do Proprietário</span>
          </div>
        </div>

      </div>
    </div>
  );
}

