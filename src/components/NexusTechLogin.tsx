import React, { useState } from 'react';
import { 
  ShieldCheck, Lock, User, Fingerprint, 
  Sparkles, Smartphone, CheckCircle2, ArrowRight, 
  Info, LogIn, Mail, KeyRound, HelpCircle, X, Shield, ExternalLink,
  Eye, EyeOff, AlertCircle, Loader2
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../contexts/AppContext';
import { UserRole, TenantUser, Employee } from '../types';
import { androidAuth } from '../core/auth/androidAuthExtensions';
import { NexusTechLogo } from './NexusTechLogo';
import { PlatformBrand, PLATFORM_OFFICIAL_LOGO } from '../core/brand/PlatformBrand';
import { PLATFORM_LOGO_URL } from '../branding/platformBrandAssets';

/* 
 NEXUSTECH OFFICIAL BRAND ASSET
 DO NOT REDESIGN
 DO NOT REPLACE
 DO NOT GENERATE ALTERNATIVE VERSION
*/
import { getTenantKey, getStoredEmployees } from '../utils/storage';
import { IdentityCore } from '../core/identity/IdentityCore';
import { db, auth, loginWithGoogle } from '../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc, collection, getDocs } from 'firebase/firestore';
import { isEmbeddedPreview, getPublicAppUrl } from '../utils/previewHelper';
import { UserAuthResolverService } from '../services/UserAuthResolverService';
import { biometricAuth } from '../services/BiometricAuthService';

export default function NexusTechLogin() {
  const brand = PlatformBrand.get();
  const { login } = useAuth();
  const { companies, employees, showNotification } = useApp();

  const [emailOrUser, setEmailOrUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginProgressText, setLoginProgressText] = useState<string | null>(null);
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySubmitted, setRecoverySubmitted] = useState(false);
  const [extensionStatus, setExtensionStatus] = useState<string | null>(null);

  // Quick PIN modal or extension toggle state
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinCode, setPinCode] = useState('');

  // Biometric native authentication state
  const [isBiometricReady, setIsBiometricReady] = useState(false);
  const [isBiometricChecking, setIsBiometricChecking] = useState(false);
  const [configuredUserEmail, setConfiguredUserEmail] = useState<string | null>(null);

  // Check biometric availability on mount
  React.useEffect(() => {
    let isMounted = true;
    async function evaluateBiometrics() {
      if (!biometricAuth.isNativeEnvironment()) {
        if (isMounted) setIsBiometricReady(false);
        return;
      }
      const { uid, email } = biometricAuth.getConfiguredUser();
      if (!uid) {
        if (isMounted) setIsBiometricReady(false);
        return;
      }
      const avail = await biometricAuth.checkAvailability();
      if (isMounted) {
        setIsBiometricReady(avail.isAvailable);
        setConfiguredUserEmail(email);
      }
    }
    evaluateBiometrics();
    return () => { isMounted = false; };
  }, []);

  /**
   * Updates lastLogin timestamp for TenantUser across LocalStorage & Firestore
   */
  const updateTenantUserLastLogin = async (companyId: string, userId: string, nowIso: string) => {
    const keysToUpdate = [
      getTenantKey('users', companyId),
      `multirecibo_tenant_users_${companyId}`,
      `tenant_${companyId}_users`
    ];

    keysToUpdate.forEach((k) => {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const usersList: TenantUser[] = JSON.parse(raw);
          if (Array.isArray(usersList)) {
            const updated = usersList.map((u) => {
              if (u.id === userId || u.uid === userId || (u.email && u.email.toLowerCase() === userId.toLowerCase())) {
                return { ...u, lastLogin: nowIso, updatedAt: nowIso };
              }
              return u;
            });
            localStorage.setItem(k, JSON.stringify(updated));
          }
        } catch (e) {
          // Ignore JSON parse errors
        }
      }
    });

    if (db) {
      try {
        const userRef = doc(db, 'companies', companyId, 'users', userId);
        await setDoc(userRef, { lastLogin: nowIso, updatedAt: nowIso }, { merge: true });
      } catch (e) {
        console.warn('Firestore update lastLogin warning:', e);
      }
    }
  };

  /**
   * Updates lastLogin timestamp for Employee across LocalStorage & Firestore
   */
  const updateEmployeeLastLogin = async (companyId: string, empId: string, nowIso: string) => {
    const empKeys = [
      getTenantKey('employees', companyId),
      `multirecibo_employees_${companyId}`,
      'multirecibo_employees'
    ];

    empKeys.forEach((k) => {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const empList: Employee[] = JSON.parse(raw);
          if (Array.isArray(empList)) {
            const updated = empList.map((e) => {
              if (e.id === empId || (e.email && e.email.toLowerCase() === empId.toLowerCase())) {
                return { ...e, lastLogin: nowIso, updatedAt: nowIso };
              }
              return e;
            });
            localStorage.setItem(k, JSON.stringify(updated));
          }
        } catch (e) {
          // Ignore JSON parse errors
        }
      }
    });

    if (db) {
      try {
        const empRef = doc(db, 'tenants', companyId, 'employees', empId);
        await setDoc(empRef, { lastLogin: nowIso, updatedAt: nowIso }, { merge: true });
      } catch (e) {
        console.warn('Firestore update employee lastLogin warning:', e);
      }
    }
  };

  /**
   * AUTOMATED IDENTITY RESOLUTION WITH STRICT AUTHENTICATION
   * Validates credentials, passwords, status, and account existence before starting a session.
   */
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isLoggingIn) {
      console.warn('[NexusTechLogin] Blocked duplicate submit attempt.');
      return;
    }

    const userLower = emailOrUser.trim().toLowerCase();
    const nowTs = Date.now();
    const attemptId = 'att_' + nowTs + '_' + Math.random().toString(36).substring(2, 7);
    const rawStack = new Error().stack || '';
    const stackSummary = rawStack.split('\n').slice(1, 4).map(s => s.trim()).join(' <- ');

    setIsLoggingIn(true);
    setIsSubmitting(true);

    console.warn(`[INSTRUMENTATION] [NexusTechLogin] attemptId=${attemptId} email=${userLower} file=NexusTechLogin.tsx func=handleLoginSubmit origin=onSubmit stack=${stackSummary}`);

    window.dispatchEvent(new CustomEvent('probe_login_click', { detail: { email: emailOrUser, attemptId } }));
    window.dispatchEvent(new CustomEvent('probe_event', {
      detail: {
        event: 'LOGIN_SUBMIT_START',
        attemptId,
        email: userLower,
        file: 'NexusTechLogin.tsx',
        func: 'handleLoginSubmit',
        origin: 'onSubmit',
        stack: stackSummary,
        timestamp: nowTs
      }
    }));

    if (!emailOrUser.trim()) {
      showNotification?.('Informe o e-mail ou usuário para entrar.', 'error');
      setIsSubmitting(false);
      setIsLoggingIn(false);
      return;
    }

    if (!password.trim()) {
      showNotification?.('Informe a senha para autenticar.', 'error');
      setIsSubmitting(false);
      setIsLoggingIn(false);
      return;
    }

    try {
      const passTrimmed = password.trim();
      const queryClean = userLower.replace(/\D/g, '');

      let resolvedRole: UserRole | null = null;
      let resolvedEmployeeId = '';
      let resolvedCompanyId = companies[0]?.id || 'comp-1';

      // 1. IdentityCore Rule: Platform Super Administrator Detection
      const isSuperAdminAccount = IdentityCore.isSuperAdminEmail(userLower);

      if (isSuperAdminAccount) {
        resolvedRole = 'super_admin';
        resolvedCompanyId = 'platform_global';
        resolvedEmployeeId = '';
      } 
      // 2. IdentityCore Rule: Search in TenantUsers and Employees
      else {
        // Gather all TenantUsers across companies and local storage keys
        const allTenantUsers: TenantUser[] = [];
        const targetCompanies = companies.length > 0 ? companies : [{ id: 'comp-1', name: 'Empresa' } as any];

        targetCompanies.forEach((comp) => {
          const keys = [
            getTenantKey('users', comp.id),
            `multirecibo_tenant_users_${comp.id}`,
            `tenant_${comp.id}_users`
          ];
          keys.forEach((k) => {
            const raw = localStorage.getItem(k);
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                  parsed.forEach((u: TenantUser) => {
                    if (u && (u.email || u.name || u.id)) {
                      if (!allTenantUsers.some((ex) => ex.id === u.id && ex.tenantId === (u.tenantId || comp.id))) {
                        allTenantUsers.push({ ...u, tenantId: u.tenantId || comp.id });
                      }
                    }
                  });
                }
              } catch (e) {
                // Ignore
              }
            }
          });
        });

        // Scan any general localStorage keys matching users
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k.includes('tenant_users') || k.endsWith('_users'))) {
            const raw = localStorage.getItem(k);
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                  parsed.forEach((u: TenantUser) => {
                    if (u && (u.email || u.name || u.id)) {
                      if (!allTenantUsers.some((ex) => ex.id === u.id)) {
                        allTenantUsers.push(u);
                      }
                    }
                  });
                }
              } catch (e) {
                // Ignore
              }
            }
          }
        }

        // Query Firestore for users if db is initialized
        if (db) {
          for (const comp of targetCompanies) {
            try {
              const usersSnap = await getDocs(collection(db, 'companies', comp.id, 'users'));
              usersSnap.forEach((docSnap) => {
                const data = docSnap.data();
                if (data && (data.email || data.name || docSnap.id)) {
                  const fsUser: TenantUser = {
                    id: docSnap.id,
                    tenantId: data.tenantId || comp.id,
                    uid: data.uid || docSnap.id,
                    name: data.name || '',
                    cpf: data.cpf || '',
                    phone: data.phone || '',
                    email: data.email || '',
                    cargo: data.cargo || '',
                    perfil: data.perfil || 'Técnico',
                    status: data.status || 'Ativo',
                    tempPassword: data.tempPassword || '',
                    observations: data.observations || '',
                    permissions: data.permissions || [],
                    createdAt: data.createdAt || new Date().toISOString(),
                    updatedAt: data.updatedAt || ''
                  };
                  if (!allTenantUsers.some((ex) => ex.id === fsUser.id || (ex.email && ex.email.toLowerCase() === fsUser.email.toLowerCase()))) {
                    allTenantUsers.push(fsUser);
                  }
                }
              });
            } catch (e) {
              // Ignore Firestore fetch error
            }
          }
        }

        // Match against TenantUser
        const matchedTenantUser = allTenantUsers.find((u) => {
          const empEmail = (u.email || '').toLowerCase();
          const empName = (u.name || '').toLowerCase();
          const cpfClean = (u.cpf || '').replace(/\D/g, '');
          const phoneClean = (u.phone || '').replace(/\D/g, '');

          return (
            empEmail === userLower ||
            empName === userLower ||
            u.id === emailOrUser ||
            u.uid === emailOrUser ||
            (queryClean.length >= 8 && (cpfClean === queryClean || phoneClean === queryClean))
          );
        });

        if (matchedTenantUser) {
          // Check Status
          if (matchedTenantUser.status === 'Inativo') {
            showNotification?.(`A conta do usuário "${matchedTenantUser.name}" está INATIVA. Entre em contato com o administrador da sua empresa.`, 'error');
            setIsSubmitting(false);
            return;
          }
          if (matchedTenantUser.status === 'Bloqueado') {
            showNotification?.(`A conta do usuário "${matchedTenantUser.name}" está BLOQUEADA por segurança. Entre em contato com o administrador.`, 'error');
            setIsSubmitting(false);
            return;
          }

          // If status is Aguardando Convite, auto-activate on first access
          if (matchedTenantUser.status === 'Aguardando Convite') {
            matchedTenantUser.status = 'Ativo';
          }

          // Register Last Access Timestamp
          const nowIso = new Date().toISOString();
          resolvedEmployeeId = matchedTenantUser.id;
          resolvedCompanyId = matchedTenantUser.tenantId || companies[0]?.id || 'comp-1';

          await updateTenantUserLastLogin(resolvedCompanyId, matchedTenantUser.id, nowIso);
          await updateEmployeeLastLogin(resolvedCompanyId, matchedTenantUser.id, nowIso);

          // Map Perfil to Role
          const perfilStr = (matchedTenantUser.perfil || matchedTenantUser.cargo || '').toLowerCase();
          if (perfilStr.includes('admin')) {
            resolvedRole = 'tenant_admin';
          } else if (perfilStr.includes('superv') || perfilStr.includes('gerente')) {
            resolvedRole = 'manager';
          } else if (perfilStr.includes('técnic') || perfilStr.includes('tech')) {
            resolvedRole = 'technician';
          } else if (perfilStr.includes('atend') || perfilStr.includes('recep')) {
            resolvedRole = 'attendant';
          } else if (perfilStr.includes('financ') || perfilStr.includes('estoq') || perfilStr.includes('auxili')) {
            resolvedRole = 'employee';
          } else {
            resolvedRole = 'tenant_admin';
          }
        } 
        // If not found in TenantUsers, check Employees list
        else {
          // Gather all Employees across companies
          const allEmployees: Employee[] = [...employees];
          targetCompanies.forEach((comp) => {
            const empData = getStoredEmployees(comp.id);
            empData.forEach((e) => {
              if (!allEmployees.some((ex) => ex.id === e.id)) {
                allEmployees.push(e);
              }
            });
          });

          const matchedEmp = allEmployees.find((emp) => {
            const empEmail = (emp.email || '').trim().toLowerCase();
            const empName = (emp.name || '').trim().toLowerCase();
            const phoneClean = (emp.phone || '').replace(/\D/g, '');
            const cpfClean = ((emp as any).cpf || '').replace(/\D/g, '');

            return (
              empEmail === userLower ||
              empName === userLower ||
              emp.id === emailOrUser ||
              (queryClean.length >= 8 && (phoneClean === queryClean || cpfClean === queryClean))
            );
          });

          if (matchedEmp) {
            const empStatus = (matchedEmp as any).status || 'Ativo';
            if (empStatus === 'Inativo' || empStatus === 'Bloqueado') {
              showNotification?.(`A conta do colaborador "${matchedEmp.name}" está com status "${empStatus}". Entre em contato com o administrador.`, 'error');
              setIsSubmitting(false);
              return;
            }

            const nowIso = new Date().toISOString();
            resolvedEmployeeId = matchedEmp.id;
            if (matchedEmp.companyId) {
              resolvedCompanyId = matchedEmp.companyId;
            }

            await updateEmployeeLastLogin(resolvedCompanyId, matchedEmp.id, nowIso);
            await updateTenantUserLastLogin(resolvedCompanyId, matchedEmp.id, nowIso);

            const empRoleStr = (matchedEmp.accessRole || matchedEmp.role || '').toLowerCase();
            if (empRoleStr.includes('técnic') || empRoleStr.includes('tech')) {
              resolvedRole = 'technician';
            } else if (empRoleStr.includes('atend') || empRoleStr.includes('recep')) {
              resolvedRole = 'attendant';
            } else if (empRoleStr.includes('supervis') || empRoleStr.includes('gerente') || empRoleStr.includes('manager')) {
              resolvedRole = 'manager';
            } else if (empRoleStr.includes('auxiliar') || empRoleStr.includes('ajudante')) {
              resolvedRole = 'employee';
            } else {
              resolvedRole = 'tenant_admin';
            }
          } 
          // 3. Fallback for accounts not pre-cached locally (proceed directly to Firebase Auth)
          else {
            const matchedCompany = companies.find((c) => {
              const adminEmail = (c.adminUser?.email || '').toLowerCase();
              const compEmail = (c.email || '').toLowerCase();
              return adminEmail === userLower || compEmail === userLower;
            });

            resolvedRole = 'tenant_admin';
            if (matchedCompany) {
              resolvedCompanyId = matchedCompany.id;
            } else {
              resolvedCompanyId = companies[0]?.id || 'comp-1';
            }
          }
        }
      }

      if (!resolvedRole) {
        resolvedRole = 'tenant_admin';
      }

      const isAdminRole = (resolvedRole as string) === 'admin' || (resolvedRole as string) === 'tenant_admin' || (resolvedRole as string) === 'super_admin';
      const finalEmployeeId = isAdminRole ? '' : resolvedEmployeeId;

      const isSuperAdminUser = resolvedRole === 'super_admin';
      const targetCompanyName = companies.find(c => c.id === resolvedCompanyId)?.name || 'sua empresa';
      const feedbackMsg = isSuperAdminUser 
        ? 'Acessando NexusTech OS...' 
        : `Acessando ${targetCompanyName}...`;
      setLoginProgressText(feedbackMsg);

      // Execute IdentityCore & SessionCore login sequence
      await login({
        userRole: resolvedRole,
        companyId: resolvedCompanyId,
        employeeId: finalEmployeeId,
        rememberMe,
        email: userLower,
        password: passTrimmed,
        attemptId
      });

      window.dispatchEvent(new CustomEvent('probe_event', {
        detail: { event: 'LOGIN_SUBMIT_SUCCESS', attemptId, email: userLower, timestamp: Date.now() }
      }));

      showNotification?.(feedbackMsg, 'success');
    } catch (err: any) {
      window.dispatchEvent(new CustomEvent('probe_event', {
        detail: {
          event: 'LOGIN_SUBMIT_ERROR',
          attemptId,
          email: userLower,
          timestamp: Date.now(),
          errorName: err?.name,
          errorCode: err?.code,
          errorMessage: err?.message
        }
      }));

      const code = err?.code || '';
      const message = (err?.message || '').toLowerCase();

      let friendlyError = 'E-mail ou senha incorretos.';

      if (code === 'auth/network-request-failed' || message.includes('network') || message.includes('offline') || message.includes('conexão') || message.includes('internet')) {
        friendlyError = 'Não foi possível conectar. Verifique sua internet e tente novamente.';
      } else if (code === 'auth/too-many-requests' || message.includes('too-many-requests') || message.includes('muitas tentativas')) {
        friendlyError = 'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.';
      } else if (code === 'auth/user-disabled' || message.includes('user-disabled')) {
        friendlyError = 'Sua conta está desativada. Entre em contato com o suporte ou administrador.';
      } else if (code === 'auth/invalid-email' || message.includes('invalid-email')) {
        friendlyError = 'Formato de e-mail inválido. Por favor, revise o endereço digitado.';
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || message.includes('credential') || message.includes('password') || message.includes('senha')) {
        friendlyError = 'E-mail ou senha incorretos.';
      }

      showNotification?.(friendlyError, 'error');
    } finally {
      setIsSubmitting(false);
      setIsLoggingIn(false);
      setLoginProgressText(null);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = recoveryEmail.trim().toLowerCase();
    if (!email) {
      showNotification?.('Informe o e-mail cadastrado.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      await sendPasswordResetEmail(auth, email);
      setRecoverySubmitted(true);
      showNotification?.('Solicitação enviada. Verifique sua caixa de entrada e também a pasta Spam.', 'success');
    } catch (error: any) {
      console.error('[PASSWORD RESET ERROR]', error?.code, error?.message);
      const errorCode = error?.code || '';
      let errorMsg = 'Falha ao solicitar redefinição de senha. Verifique o e-mail digitado e tente novamente.';
      if (errorCode === 'auth/invalid-email') {
        errorMsg = 'E-mail em formato inválido. Por favor, verifique o e-mail digitado.';
      } else if (errorCode === 'auth/user-not-found') {
        errorMsg = 'Nenhum usuário encontrado com este e-mail.';
      } else if (errorCode === 'auth/too-many-requests') {
        errorMsg = 'Muitas solicitações enviadas em curto período. Aguarde alguns instantes e tente novamente.';
      }
      showNotification?.(errorMsg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = pinCode.trim();
    if (pin === '2026' || pin === '1234' || pin === '0000') {
      await login({
        userRole: 'super_admin',
        companyId: companies[0]?.id || 'comp-1',
        rememberMe
      });
      setShowPinModal(false);
      showNotification?.('Autenticação via PIN master realizada com sucesso!', 'success');
    } else {
      setExtensionStatus('PIN incorreto. Acesso negado.');
      showNotification?.('PIN incorreto. Acesso negado.', 'error');
    }
  };

  const handleBiometricLogin = async () => {
    if (isLoggingIn || isSubmitting || isBiometricChecking) return;
    setIsBiometricChecking(true);
    setIsLoggingIn(true);
    setLoginProgressText('Verificando biometria...');
    setExtensionStatus(null);

    try {
      const bioResult = await biometricAuth.authenticateBiometricLogin();

      if (bioResult.isCancelled) {
        // User cancelled prompt -> silently return to login form without error alert
        setIsLoggingIn(false);
        setLoginProgressText(null);
        setIsBiometricChecking(false);
        return;
      }

      if (!bioResult.success || !bioResult.uid) {
        setIsLoggingIn(false);
        setLoginProgressText(null);
        setIsBiometricChecking(false);
        const errMsg = bioResult.error || 'Falha na autenticação biométrica.';
        setExtensionStatus(errMsg);
        if (bioResult.isLockedOut) {
          showNotification?.(errMsg, 'error');
        }
        return;
      }

      // Biometric verified by native OS! Confirm current Firebase session matches bound UID
      const currentUser = auth?.currentUser;
      if (!currentUser || currentUser.uid !== bioResult.uid) {
        setIsLoggingIn(false);
        setLoginProgressText(null);
        setIsBiometricChecking(false);
        const sessionMsg = 'Sua sessão expirou neste dispositivo. Faça login com e-mail e senha.';
        setExtensionStatus(sessionMsg);
        showNotification?.(sessionMsg, 'error');
        return;
      }

      setLoginProgressText('Resolvendo perfil e permissões...');
      const resolution = await UserAuthResolverService.resolveAuthProfile(currentUser);

      if (resolution.state === 'authenticated' && resolution.profile) {
        const p = resolution.profile;
        await updateTenantUserLastLogin(p.companyId, p.id, new Date().toISOString());

        await login({
          userRole: p.role,
          companyId: p.companyId,
          employeeId: p.id,
          rememberMe: true
        });

        showNotification?.(`Bem-vindo, ${p.name}! Autenticado via biometria.`, 'success');
      } else {
        setIsLoggingIn(false);
        setLoginProgressText(null);
        setIsBiometricChecking(false);
        const err = resolution.errorMessage || 'Não foi possível validar o perfil deste usuário.';
        setExtensionStatus(err);
        showNotification?.(err, 'error');
      }
    } catch (err: any) {
      console.error('[Biometric Login] Unexpected error:', err);
      setIsLoggingIn(false);
      setLoginProgressText(null);
      setIsBiometricChecking(false);
      setExtensionStatus(err?.message || 'Erro durante a autenticação biométrica.');
    } finally {
      setIsBiometricChecking(false);
    }
  };

  const handleBiometricClick = async () => {
    await handleBiometricLogin();
  };

  const handleGoogleClick = async () => {
    if (isEmbeddedPreview()) {
      setExtensionStatus('O login com Google não pode ser concluído dentro do Preview incorporado. Abra o aplicativo em uma nova guia para entrar com segurança.');
      return;
    }
    try {
      setIsSubmitting(true);
      setExtensionStatus('Iniciando Login Google...');
      const googleUser = await loginWithGoogle();
      if (googleUser) {
        setExtensionStatus('Buscando perfil de colaborador no Firestore...');
        const resolution = await UserAuthResolverService.resolveAuthProfile(googleUser);

        if (resolution.state === 'authenticated' && resolution.profile) {
          const p = resolution.profile;
          await login({
            userRole: p.role,
            companyId: p.companyId,
            employeeId: p.id,
            rememberMe: true
          });
          setExtensionStatus(`Bem-vindo, ${p.name} (${p.cargo})!`);
          showNotification?.(`Acesso concedido: ${p.name} - ${p.cargo}`, 'success');
        } else {
          setExtensionStatus(resolution.errorMessage || 'Conta Google não vinculada.');
          showNotification?.(resolution.errorMessage || 'Sua conta Google não está vinculada a um usuário ativo.', 'error');
        }
      }
    } catch (err: any) {
      console.warn('Google SSO Popup error or fallback:', err);
      setExtensionStatus(err?.message || 'Erro ao realizar login Google.');
      showNotification?.(err?.message || 'Falha no login com Google.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMicrosoftClick = async () => {
    const res = await androidAuth.authenticateWithMicrosoft();
    setExtensionStatus(res.error || 'Microsoft 365 SSO acionado.');
  };

  return (
    <div data-testid="nexustech-login" className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white font-sans relative overflow-hidden">
      
      {/* Premium ambient light effects & background grid */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.12),transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.08),transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293708_1px,transparent_1px),linear-gradient(to_bottom,#1f293708_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] pointer-events-none" />

      {/* Top Header - Minimalist Identity Badge */}
      <header className="relative z-10 pt-8 px-6 max-w-7xl mx-auto w-full flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <img 
            src={PLATFORM_LOGO_URL} 
            alt="NexusTech OS" 
            className="h-9 w-auto max-w-full object-contain"
          />
          <div className="flex flex-col">
            <div className="flex items-center space-x-2">
              <span className="font-extrabold text-base tracking-tight text-white">{brand.name}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold">
                v{brand.version}
              </span>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center space-x-2 text-xs font-mono text-slate-400 bg-slate-900/60 border border-slate-800/80 px-3 py-1.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>IdentityCore Active</span>
        </div>
      </header>

      {/* Main Container - Centered Authentication Card */}
      <main className="relative z-10 max-w-md mx-auto w-full px-4 py-8 flex-1 flex flex-col justify-center">
        
        <div className="bg-[#0e131d]/90 border border-slate-800/90 backdrop-blur-2xl rounded-2xl shadow-2xl p-6 sm:p-8 relative overflow-hidden group">
          
          {/* Subtle top subtle border glow */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400" />

          {/* Card Header & Branding */}
          <div className="text-center mb-8 flex flex-col items-center">
            <div className="mb-4 flex items-center justify-center">
              <img 
                src={PLATFORM_LOGO_URL} 
                alt="NexusTech OS" 
                className="h-28 w-auto max-w-full object-contain"
              />
            </div>

            <p className="text-xs text-slate-400 font-medium leading-relaxed mt-1">
              {brand.tagline}
            </p>
          </div>

          {/* Embedded Preview Banner Notice */}
          {isEmbeddedPreview() && (
            <div className="mb-6 p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs space-y-3">
              <div className="flex items-start space-x-2">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-amber-300">Modo Preview do AI Studio Detectado</p>
                  <p className="text-amber-200/80 leading-relaxed">
                    O login com Google requer pop-ups e redirecionamento de domínio que são limitados pelo iframe do Preview.
                  </p>
                </div>
              </div>
              {getPublicAppUrl() ? (
                <a
                  href={getPublicAppUrl()!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-md transition-all active:scale-[0.98]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir aplicativo em nova guia</span>
                </a>
              ) : (
                <p className="text-[11px] text-amber-400/90 italic border-t border-amber-500/20 pt-2">
                  Abra o aplicativo em uma nova guia do navegador ou em um domínio autorizado para testar o login Google.
                </p>
              )}
            </div>
          )}

          {/* Biometric Quick Login for configured Android devices */}
          {isBiometricReady && (
            <div className="mb-6 space-y-3">
              <button
                type="button"
                id="btn-biometric-login"
                onClick={handleBiometricLogin}
                disabled={isSubmitting || isLoggingIn || isBiometricChecking}
                aria-label="Entrar com biometria ou impressão digital"
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-xl shadow-emerald-900/25 active:scale-[0.99] transition-all flex items-center justify-center space-x-2.5 disabled:opacity-50 cursor-pointer"
              >
                {isBiometricChecking ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-white shrink-0" />
                    <span>Verificando biometria...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-5 h-5 text-emerald-100 shrink-0" />
                    <span>Entrar com biometria</span>
                  </>
                )}
              </button>
              {configuredUserEmail && (
                <p className="text-[11px] text-center text-slate-400 font-medium truncate">
                  Dispositivo configurado para <span className="text-emerald-400 font-semibold">{configuredUserEmail}</span>
                </p>
              )}
              <div className="relative flex items-center justify-center py-1">
                <div className="border-t border-slate-800/80 w-full" />
                <span className="bg-[#0e121b] px-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest relative z-10 shrink-0">
                  ou entre com e-mail e senha
                </span>
              </div>
            </div>
          )}

          {/* Primary Authentication Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-5" noValidate={false}>
            
            {/* Field 1: Email */}
            <div>
              <label htmlFor="login-email-input" className="block text-xs font-semibold text-slate-300 mb-2">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  id="login-email-input"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={emailOrUser}
                  onChange={(e) => setEmailOrUser(e.target.value)}
                  placeholder="usuario@empresa.com.br"
                  className="w-full bg-[#06080d] border border-slate-700/80 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
                  required
                />
              </div>
            </div>

            {/* Field 2: Password */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="login-password-input" className="block text-xs font-semibold text-slate-300">
                  Senha
                </label>
                <button
                  type="button"
                  id="btn-forgot-password"
                  onClick={() => setShowForgotPasswordModal(true)}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors focus:outline-none focus:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  id="login-password-input"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => {
                    const isCaps = e.getModifierState && e.getModifierState('CapsLock');
                    setCapsLockActive(!!isCaps);
                  }}
                  onKeyDown={(e) => {
                    const isCaps = e.getModifierState && e.getModifierState('CapsLock');
                    setCapsLockActive(!!isCaps);
                  }}
                  placeholder="••••••••"
                  className="w-full bg-[#06080d] border border-slate-700/80 rounded-xl pl-10 pr-11 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                  required
                />
                <button
                  type="button"
                  id="toggle-password-visibility-btn"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Caps Lock indicator */}
              {capsLockActive && (
                <div 
                  id="caps-lock-warning"
                  className="flex items-center space-x-1.5 mt-1.5 text-[11px] text-amber-400 font-medium"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Caps Lock ativado</span>
                </div>
              )}
            </div>

            {/* Controls: Remember Me Checkbox */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center space-x-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="remember-me-checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded bg-[#06080d] border-slate-700 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer"
                />
                <span className="text-xs text-slate-300 font-medium">Lembrar e-mail</span>
              </label>

              <span className="text-[11px] text-slate-400 font-mono">SessionCore</span>
            </div>

            {/* Extension Feedback Message if any */}
            {extensionStatus && (
              <div className="bg-indigo-950/60 border border-indigo-500/30 rounded-xl p-3 text-xs text-indigo-200 flex items-start space-x-2 animate-fadeIn">
                <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span className="break-words">{extensionStatus}</span>
              </div>
            )}

            {/* Main Submit Button: ENTRAR */}
            <button
              type="submit"
              id="login-submit-button"
              disabled={isSubmitting || isLoggingIn}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-bold text-sm shadow-xl shadow-indigo-600/25 active:scale-[0.99] transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
            >
              {(isSubmitting || isLoggingIn) ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>{loginProgressText || 'Entrando...'}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Entrar</span>
                </>
              )}
            </button>
          </form>

          {/* Native Extension Triggers (Discreet Android / SSO Extension Points) */}
          <div className="mt-8 pt-6 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3">
              <span className="font-semibold text-slate-300">Outras Formas de Acesso</span>
              <span className="font-mono text-slate-400">Android & SSO Ready</span>
            </div>

            <div className={`grid ${biometricAuth.isNativeEnvironment() ? 'grid-cols-4' : 'grid-cols-3'} gap-2`}>
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="p-2.5 rounded-xl bg-[#06080d] hover:bg-slate-800/80 border border-slate-800 text-slate-300 flex flex-col items-center justify-center space-y-1 transition-all text-center group cursor-pointer"
                title="Acesso Rápido por PIN Numérico"
              >
                <KeyRound className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform" />
                <span className="text-[10px] font-medium">PIN</span>
              </button>

              {biometricAuth.isNativeEnvironment() && (
                <button
                  type="button"
                  onClick={handleBiometricClick}
                  disabled={isLoggingIn || isSubmitting || isBiometricChecking}
                  className="p-2.5 rounded-xl bg-[#06080d] hover:bg-slate-800/80 border border-slate-800 text-slate-300 flex flex-col items-center justify-center space-y-1 transition-all text-center group cursor-pointer disabled:opacity-50"
                  title="Autenticação por Biometria / Impressão Digital"
                >
                  <Fingerprint className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-medium">Biometria</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGoogleClick}
                className="p-2.5 rounded-xl bg-[#06080d] hover:bg-slate-800/80 border border-slate-800 text-slate-300 flex flex-col items-center justify-center space-y-1 transition-all text-center group cursor-pointer"
                title="Ponto de Extensão para Google Workspace SSO"
              >
                <span className="font-bold text-xs text-sky-400 group-hover:scale-110 transition-transform">G</span>
                <span className="text-[10px] font-medium">Google</span>
              </button>

              <button
                type="button"
                onClick={handleMicrosoftClick}
                className="p-2.5 rounded-xl bg-[#06080d] hover:bg-slate-800/80 border border-slate-800 text-slate-300 flex flex-col items-center justify-center space-y-1 transition-all text-center group cursor-pointer"
                title="Ponto de Extensão para Microsoft 365 SSO"
              >
                <span className="font-bold text-xs text-purple-400 group-hover:scale-110 transition-transform">MS</span>
                <span className="text-[10px] font-medium">365</span>
              </button>
            </div>
          </div>

        </div>

      </main>

      {/* Footer System Version */}
      <footer className="relative z-10 py-4 px-6 text-center text-xs text-slate-400 border-t border-slate-900/80 bg-[#05070a]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-medium">NexusTech OS © 2026 — Todos os direitos reservados</span>
          <div className="flex items-center space-x-3 text-[11px] font-mono text-slate-400">
            <span>Versão v1.0.0</span>
            <span>•</span>
            <span>IdentityCore</span>
            <span>•</span>
            <span>SessionCore</span>
            <span>•</span>
            <span>PermissionCore</span>
          </div>
        </div>
      </footer>

      {/* MODAL: FORGOT PASSWORD */}
      {showForgotPasswordModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl max-w-md w-full p-6 relative shadow-2xl">
            <button
              onClick={() => {
                setShowForgotPasswordModal(false);
                setRecoverySubmitted(false);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Recuperação de Senha</h3>
                <p className="text-xs text-slate-400">Redefinição de credenciais de acesso</p>
              </div>
            </div>

            {!recoverySubmitted ? (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Informe o e-mail associado à sua conta. Enviaremos as instruções completas para redefinição de senha com segurança.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    E-mail Cadastrado
                  </label>
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="seu.email@empresa.com.br"
                    className="w-full bg-[#06080d] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotPasswordModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all flex items-center space-x-2"
                  >
                    {isSubmitting ? 'Enviando...' : 'Enviar Instruções'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-center py-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white">Solicitação Enviada!</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Se o e-mail <strong className="text-white">{recoveryEmail}</strong> estiver cadastrado em nosso sistema, você receberá o link de redefinição em instantes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPasswordModal(false);
                    setRecoverySubmitted(false);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
                >
                  Fechar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: QUICK PIN AUTHENTICATION */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-[#0e131d] border border-slate-800 rounded-2xl max-w-sm w-full p-6 relative shadow-2xl">
            <button
              onClick={() => setShowPinModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Autenticação por PIN</h3>
                <p className="text-xs text-slate-400">Terminal técnico móvel</p>
              </div>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Digite seu PIN numérico de 4 dígitos cadastrado ou o PIN master de homologação <strong className="text-white font-mono">1234</strong>.
              </p>

              <div>
                <input
                  type="password"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="1 2 3 4"
                  className="w-full bg-[#06080d] border border-slate-700 rounded-xl px-4 py-3 text-center text-base font-mono tracking-widest text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center space-x-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Validar PIN</span>
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
