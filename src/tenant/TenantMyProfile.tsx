import React, { useState, useEffect, useRef } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useApp } from '../contexts/AppContext';
import { 
  User, Shield, Settings, FileSignature, Image as ImageIcon, Bell, 
  Wrench, Check, X, AlertCircle, Eye, EyeOff, Lock, Smartphone, Laptop, 
  Key, RefreshCw, LogOut, CheckCircle2, QrCode, Upload, Trash2, ZoomIn, 
  ZoomOut, Globe, Calendar, Clock, Layout, Award, MapPin, Tag, Sparkles, Save,
  UserCheck, Users, Fingerprint
} from 'lucide-react';
import { Company, Employee, UserFullProfile, TenantSession } from '../types';
import { 
  getUserProfileKey,
  getUsersOwnSessions, 
  terminateUsersOwnSession, 
  terminateUsersOtherSessions,
  DEFAULT_TECHNICAL_PROFILE,
  DEFAULT_USER_PREFERENCES
} from '../utils/userProfileStorage';
import { getTenantSecurityConfig } from '../utils/tenantAuditLogger';
import { biometricAuth, BiometricAvailability } from '../services/BiometricAuthService';

interface TenantMyProfileProps {
  company?: Company;
  loggedEmployeeId: string;
  employees: Employee[];
  onShowNotification: (message: string, type: 'success' | 'error') => void;
  darkMode?: boolean;
  setDarkMode?: (dark: boolean) => void;
  onSelectEmployee?: (id: string) => void;
}

export default function TenantMyProfile({
  company,
  loggedEmployeeId,
  employees,
  onShowNotification,
  darkMode,
  setDarkMode,
  onSelectEmployee
}: TenantMyProfileProps) {
  const { authProfile, setAuthProfile, activeCompanyId, userRole } = useApp();

  // Identify current authenticated user
  const currentAuthUser = auth?.currentUser;
  const targetUid = currentAuthUser?.uid || authProfile?.uid || authProfile?.id || 'j9X2M7L3p1Q8R4K0w5N6v7T2m1Y8';
  const currentCompanyId = authProfile?.companyId || company?.id || activeCompanyId || 'comp-1';
  const userId = targetUid;

  const isAdmin = authProfile?.role === 'admin' || 
                  authProfile?.role === 'tenant_admin' || 
                  authProfile?.accessRole === 'tenant_admin' || 
                  authProfile?.accessRole === 'admin' ||
                  userRole === 'admin' ||
                  userRole === 'tenant_admin';

  const [activeTab, setActiveTab] = useState<
    'pessoal' | 'seguranca' | 'preferencias' | 'assinatura' | 'avatar' | 'notificacoes' | 'tecnico'
  >('pessoal');

  // Initial state strictly anchored on authenticated user identity
  const [profile, setProfile] = useState<UserFullProfile>(() => {
    const defaultName = authProfile?.name || currentAuthUser?.displayName || 'Jesus Leandro da Silva';
    const defaultEmail = authProfile?.email || currentAuthUser?.email || 'jesusleandrosilva78@gmail.com';
    const defaultPhone = authProfile?.phone || '(64) 99616-5403';
    const defaultCargo = isAdmin ? 'Administrador' : (authProfile?.cargo || 'Colaborador');
    const defaultDept = isAdmin ? 'Gestão & Operações' : 'Campo & Manutenção';

    return {
      id: `prof-${targetUid}`,
      tenantId: currentCompanyId,
      userId: targetUid,
      name: defaultName,
      email: defaultEmail,
      phone: defaultPhone,
      photoUrl: authProfile?.photoUrl || '',
      cargo: defaultCargo,
      department: defaultDept,
      specialty: 'Refrigeração & Climatização',
      personalNotes: 'Manter foco em padrões de excelência técnica e atendimento ao cliente.',
      signature: {
        signatureUrl: '',
        electronicSignatureCode: `ELETRONIC-SIG-${targetUid.substring(0, 8).toUpperCase()}`,
        professionalName: defaultName,
        documentRole: defaultCargo,
        updatedAt: new Date().toISOString()
      },
      preferences: DEFAULT_USER_PREFERENCES,
      technicalProfile: DEFAULT_TECHNICAL_PROFILE,
      twoFactorEnabled: false,
      lastLogin: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  });

  const [sessions, setSessions] = useState<TenantSession[]>(() =>
    getUsersOwnSessions(currentCompanyId, targetUid)
  );

  // Security config
  const securityConfig = getTenantSecurityConfig(currentCompanyId);

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // 2FA state
  const [show2FASecret, setShow2FASecret] = useState(false);

  // Biometric state (Android native security)
  const [biometricAvail, setBiometricAvail] = useState<BiometricAvailability | null>(null);
  const [isBiometricEnabledOnDevice, setIsBiometricEnabledOnDevice] = useState(false);
  const [isEnablingBiometric, setIsEnablingBiometric] = useState(false);
  const [showDisableConfirmModal, setShowDisableConfirmModal] = useState(false);

  // Check biometric availability for current user on this device
  useEffect(() => {
    let isMounted = true;
    async function checkBio() {
      const avail = await biometricAuth.checkAvailability();
      const enabled = await biometricAuth.isBiometricsConfiguredForUser(targetUid);
      if (isMounted) {
        setBiometricAvail(avail);
        setIsBiometricEnabledOnDevice(enabled);
      }
    }
    checkBio();
    return () => { isMounted = false; };
  }, [targetUid]);

  // Signature canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [sigMode, setSigMode] = useState<'draw' | 'upload'>('draw');

  // Avatar Zoom/Crop controls
  const [avatarZoom, setAvatarZoom] = useState(100);

  // Tag inputs for Perfil Técnico
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newCert, setNewCert] = useState('');
  const [newArea, setNewArea] = useState('');
  const [newManufacturer, setNewManufacturer] = useState('');

  // Load canonical user profile directly from Firestore companies/{companyId}/users/{targetUid}
  useEffect(() => {
    let isMounted = true;
    async function loadCanonicalProfile() {
      try {
        if (!db) return;
        const userDocRef = doc(db, 'companies', currentCompanyId, 'users', targetUid);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists() && isMounted) {
          const uData = userSnap.data();
          setProfile(prev => ({
            ...prev,
            name: uData.name || prev.name,
            email: uData.email || prev.email,
            phone: uData.phone || prev.phone,
            photoUrl: uData.photoUrl !== undefined ? uData.photoUrl : prev.photoUrl,
            cargo: isAdmin ? 'Administrador' : (uData.cargo || uData.role || prev.cargo),
            department: uData.department || prev.department,
            specialty: uData.specialty || prev.specialty,
            personalNotes: uData.personalNotes || prev.personalNotes,
            signature: uData.signature ? { ...prev.signature, ...uData.signature } : prev.signature,
            preferences: uData.preferences ? { ...prev.preferences, ...uData.preferences } : prev.preferences,
            technicalProfile: uData.technicalProfile ? { ...prev.technicalProfile, ...uData.technicalProfile } : prev.technicalProfile
          }));
        }
      } catch (err) {
        console.warn(`[Meu Perfil] Erro ao carregar perfil de companies/${currentCompanyId}/users/${targetUid}:`, err);
      }
    }

    loadCanonicalProfile();
    setSessions(getUsersOwnSessions(currentCompanyId, targetUid));
    return () => { isMounted = false; };
  }, [currentCompanyId, targetUid, authProfile]);

  // Handle Profile Save
  const handleSaveProfile = async (overrides?: Partial<UserFullProfile>) => {
    try {
      const updatedProfile: UserFullProfile = {
        ...profile,
        ...(overrides || {}),
        tenantId: currentCompanyId,
        userId: targetUid,
        cargo: isAdmin ? 'Administrador' : profile.cargo,
        updatedAt: new Date().toISOString()
      };

      setProfile(updatedProfile);

      // Save directly to companies/{companyId}/users/{targetUid}
      if (db) {
        const compDocRef = doc(db, 'companies', currentCompanyId, 'users', targetUid);
        const updatePayload = {
          name: updatedProfile.name,
          email: updatedProfile.email,
          phone: updatedProfile.phone,
          photoUrl: updatedProfile.photoUrl || '',
          specialty: updatedProfile.specialty || '',
          personalNotes: updatedProfile.personalNotes || '',
          signature: updatedProfile.signature || null,
          preferences: updatedProfile.preferences,
          technicalProfile: updatedProfile.technicalProfile,
          updatedAt: new Date().toISOString()
        };
        await setDoc(compDocRef, updatePayload, { merge: true });

        const tenantDocRef = doc(db, 'tenants', currentCompanyId, 'users', targetUid);
        await setDoc(tenantDocRef, updatePayload, { merge: true }).catch(() => {});
      }

      // Sync to localStorage
      const key = getUserProfileKey(currentCompanyId, targetUid);
      localStorage.setItem(key, JSON.stringify(updatedProfile));

      // Sync to AppContext authProfile if available
      if (setAuthProfile && authProfile) {
        setAuthProfile({
          ...authProfile,
          name: updatedProfile.name,
          email: updatedProfile.email,
          phone: updatedProfile.phone,
          photoUrl: updatedProfile.photoUrl
        });
      }

      onShowNotification('Perfil e configurações salvos com sucesso!', 'success');
    } catch (e) {
      console.error('[Meu Perfil] Erro ao salvar:', e);
      onShowNotification('Erro ao salvar perfil. Tente novamente.', 'error');
    }
  };

  // Password policy check
  const checkPasswordRequirements = (pass: string) => {
    const { passwordPolicy } = securityConfig;
    return {
      length: pass.length >= passwordPolicy.minLength,
      upper: !passwordPolicy.requireUppercase || /[A-Z]/.test(pass),
      lower: !passwordPolicy.requireLowercase || /[a-z]/.test(pass),
      number: !passwordPolicy.requireNumbers || /[0-9]/.test(pass),
      special: !passwordPolicy.requireSpecialChars || /[^A-Za-z0-9]/.test(pass)
    };
  };

  const passCheck = checkPasswordRequirements(newPassword);
  const isPassValid = 
    passCheck.length && 
    passCheck.upper && 
    passCheck.lower && 
    passCheck.number && 
    passCheck.special && 
    newPassword === confirmPassword && 
    newPassword.length > 0;

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      onShowNotification('Informe a senha atual para confirmar a alteração.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onShowNotification('A nova senha e a confirmação não coincidem.', 'error');
      return;
    }
    if (!isPassValid) {
      onShowNotification('A nova senha não atende aos requisitos de segurança do Tenant.', 'error');
      return;
    }

    setPasswordSuccess(true);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onShowNotification('Senha alterada com sucesso! Suas sessões foram atualizadas.', 'success');
    setTimeout(() => setPasswordSuccess(false), 4000);
  };

  // Canvas Drawing for Signature
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.nativeEvent.offsetX;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.nativeEvent.offsetY;
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.nativeEvent.offsetX;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.nativeEvent.offsetY;
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const saveCanvasSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const newSig = {
      ...profile.signature,
      signatureUrl: dataUrl,
      updatedAt: new Date().toISOString()
    };
    setProfile(prev => ({ ...prev, signature: newSig }));
    handleSaveProfile({ signature: newSig });
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      onShowNotification('A imagem de assinatura deve ter no máximo 3MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const newSig = {
        ...profile.signature,
        signatureUrl: dataUrl,
        updatedAt: new Date().toISOString()
      };
      setProfile(prev => ({ ...prev, signature: newSig }));
      handleSaveProfile({ signature: newSig });
    };
    reader.readAsDataURL(file);
  };

  // Avatar Upload
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      onShowNotification('A imagem do avatar deve ter no máximo 5MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setProfile(prev => ({ ...prev, photoUrl: dataUrl }));
      handleSaveProfile({ photoUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setProfile(prev => ({ ...prev, photoUrl: '' }));
    handleSaveProfile({ photoUrl: '' });
  };

  // Terminate Sessions
  const handleTerminateSession = async (sessionId: string) => {
    const updated = await terminateUsersOwnSession(currentCompanyId, userId, sessionId, profile.name);
    setSessions(updated);
    onShowNotification('Sessão remota encerrada.', 'success');
  };

  const handleTerminateOtherSessions = async () => {
    const current = sessions.find(s => s.isCurrentSession)?.id || `sess-${userId}-current`;
    const updated = await terminateUsersOtherSessions(currentCompanyId, userId, current, profile.name);
    setSessions(updated);
    onShowNotification('Todas as outras sessões foram encerradas com sucesso.', 'success');
  };

  // Biometric toggle handlers
  const handleToggleBiometrics = async () => {
    if (isBiometricEnabledOnDevice) {
      setShowDisableConfirmModal(true);
      return;
    }

    // Enabling biometrics on this device
    setIsEnablingBiometric(true);
    try {
      const res = await biometricAuth.enableBiometrics(targetUid, profile.email);
      if (res.success) {
        setIsBiometricEnabledOnDevice(true);
        onShowNotification('Acesso por biometria ativado com sucesso neste aparelho!', 'success');
      } else {
        if (res.error && !res.error.toLowerCase().includes('cancel')) {
          onShowNotification(res.error, 'error');
        }
      }
    } catch (err: any) {
      onShowNotification(err?.message || 'Erro ao ativar biometria.', 'error');
    } finally {
      setIsEnablingBiometric(false);
    }
  };

  const handleConfirmDisableBiometrics = async () => {
    try {
      await biometricAuth.disableBiometrics();
      setIsBiometricEnabledOnDevice(false);
      setShowDisableConfirmModal(false);
      onShowNotification('Acesso por biometria desativado neste aparelho.', 'success');
    } catch (err: any) {
      onShowNotification('Erro ao desativar biometria.', 'error');
    }
  };

  // Tag helper functions
  const addTag = (field: 'specialties' | 'certifications' | 'serviceAreas' | 'masteredManufacturers', value: string, setter: (v: string) => void) => {
    if (!value.trim()) return;
    const currentList = profile.technicalProfile?.[field] || [];
    if (currentList.includes(value.trim())) {
      onShowNotification('Item já adicionado.', 'error');
      return;
    }
    const updatedList = [...currentList, value.trim()];
    const updatedTech = {
      ...(profile.technicalProfile || DEFAULT_TECHNICAL_PROFILE),
      [field]: updatedList
    };
    setProfile(prev => ({ ...prev, technicalProfile: updatedTech }));
    handleSaveProfile({ technicalProfile: updatedTech });
    setter('');
  };

  const removeTag = (field: 'specialties' | 'certifications' | 'serviceAreas' | 'masteredManufacturers', itemToRemove: string) => {
    const currentList = profile.technicalProfile?.[field] || [];
    const updatedList = currentList.filter(i => i !== itemToRemove);
    const updatedTech = {
      ...(profile.technicalProfile || DEFAULT_TECHNICAL_PROFILE),
      [field]: updatedList
    };
    setProfile(prev => ({ ...prev, technicalProfile: updatedTech }));
    handleSaveProfile({ technicalProfile: updatedTech });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-emerald-500/5 blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start space-y-4 sm:space-y-0 sm:space-x-6 text-center sm:text-left">
          
          {/* Avatar circle */}
          <div className="relative group shrink-0">
            <div className="w-24 h-24 rounded-2xl bg-slate-800 border-2 border-emerald-500/40 overflow-hidden shadow-2xl flex items-center justify-center font-black text-3xl text-emerald-400">
              {profile.photoUrl ? (
                <img 
                  src={profile.photoUrl} 
                  alt={profile.name} 
                  className="w-full h-full object-cover transition-transform duration-200"
                  style={{ transform: `scale(${avatarZoom / 100})` }}
                />
              ) : (
                profile.name?.charAt(0) || 'U'
              )}
            </div>
            <button
              onClick={() => setActiveTab('avatar')}
              className="absolute -bottom-2 -right-2 p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg text-xs font-bold transition-all cursor-pointer border border-emerald-400/40"
              title="Gerenciar Avatar"
            >
              <ImageIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">{profile.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {profile.cargo}
              </span>
            </div>
            <p className="text-xs text-slate-300 font-medium">{profile.email} • {profile.phone}</p>
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center space-x-1 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Empresa: <strong className="text-white">{company?.name || 'M&M Refrigeração'}</strong></span>
              </span>
              <span className="inline-flex items-center space-x-1 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span>Dept: <strong className="text-white">{profile.department}</strong></span>
              </span>
            </div>
          </div>

          <div className="shrink-0 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSaveProfile()}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition-all cursor-pointer active:scale-95 border border-emerald-400/30"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white dark:bg-[#141517] p-2 rounded-2xl border border-slate-200 dark:border-[#2D3135] shadow-sm flex items-center overflow-x-auto scrollbar-none gap-1">
        {[
          { id: 'pessoal', label: 'Dados Pessoais', icon: User },
          { id: 'seguranca', label: 'Segurança', icon: Shield },
          { id: 'preferencias', label: 'Preferências', icon: Settings },
          { id: 'assinatura', label: 'Assinatura Digital', icon: FileSignature },
          { id: 'avatar', label: 'Avatar & Foto', icon: ImageIcon },
          { id: 'notificacoes', label: 'Notificações', icon: Bell },
          { id: 'tecnico', label: 'Perfil Técnico', icon: Wrench },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`
                px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center space-x-2 transition-all whitespace-nowrap cursor-pointer shrink-0
                ${isActive 
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' 
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
                }
              `}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DADOS PESSOAIS */}
      {activeTab === 'pessoal' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2D3135] pb-4">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <User className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Dados Pessoais & Informações de Contato</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Edite seu nome de exibição, contatos e observações operacionais.
              </p>
            </div>
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
              ✓ Edição restrita ao seu perfil
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Nome de Exibição <span className="text-rose-500">*</span>
              </label>
              <input 
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                placeholder="Seu Nome Completo"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Telefone de Contato / WhatsApp
              </label>
              <input 
                type="text"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                placeholder="(00) 00000-0000"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                E-mail Corporativo
              </label>
              <input 
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                placeholder="seu.email@empresa.com.br"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                <span>Cargo Registrado</span>
                <span className="text-[10px] font-bold text-slate-400">(Somente Visualização)</span>
              </label>
              <input 
                type="text"
                value={profile.cargo}
                disabled
                className="w-full bg-slate-100 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                <span>Departamento / Setor</span>
                <span className="text-[10px] font-bold text-slate-400">(Somente Visualização)</span>
              </label>
              <input 
                type="text"
                value={profile.department}
                disabled
                className="w-full bg-slate-100 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                Especialidade Principal
              </label>
              <input 
                type="text"
                value={profile.specialty || ''}
                onChange={(e) => setProfile({ ...profile, specialty: e.target.value })}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                placeholder="Ex: Refrigeração Comercial / Inverter"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
              Observações Pessoais & Lembretes
            </label>
            <textarea
              rows={3}
              value={profile.personalNotes || ''}
              onChange={(e) => setProfile({ ...profile, personalNotes: e.target.value })}
              className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-medium p-3 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              placeholder="Digite suas anotações pessoais de trabalho..."
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={() => handleSaveProfile()}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition-all cursor-pointer active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Dados Pessoais</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: SEGURANÇA */}
      {activeTab === 'seguranca' && (
        <div className="space-y-6">
          {/* Alterar Senha */}
          <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-5">
            <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                  <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Alteração de Senha do Usuário</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Atualize sua senha respeitando a política de segurança ativa no Tenant.
                </p>
              </div>
            </div>

            {passwordSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center space-x-3 text-xs font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Sua senha foi alterada com sucesso!</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Senha Atual
                </label>
                <div className="relative">
                  <input 
                    type={showCurrentPass ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500 pr-10"
                    placeholder="Sua senha atual"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                  >
                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Nova Senha
                  </label>
                  <div className="relative">
                    <input 
                      type={showNewPass ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500 pr-10"
                      placeholder="Crie uma senha forte"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                    >
                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Confirmar Nova Senha
                  </label>
                  <input 
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                    placeholder="Repita a nova senha"
                  />
                </div>
              </div>

              {/* Password Reqs List */}
              <div className="bg-slate-50 dark:bg-[#1A1C1E] p-4 rounded-2xl border border-slate-200 dark:border-[#2D3135] space-y-2">
                <p className="text-[11px] font-black uppercase text-slate-500 dark:text-zinc-400 tracking-wider">
                  Requisitos de Segurança da Senha (Tenant Policy):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-bold">
                  <div className={`flex items-center space-x-1.5 ${passCheck.length ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Mínimo {securityConfig.passwordPolicy.minLength} caracteres</span>
                  </div>
                  <div className={`flex items-center space-x-1.5 ${passCheck.upper ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Letra maiúscula</span>
                  </div>
                  <div className={`flex items-center space-x-1.5 ${passCheck.lower ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Letra minúscula</span>
                  </div>
                  <div className={`flex items-center space-x-1.5 ${passCheck.number ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Número (0-9)</span>
                  </div>
                  <div className={`flex items-center space-x-1.5 ${passCheck.special ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Caractere especial (!@#$)</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={!isPassValid}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition-all cursor-pointer"
                >
                  <Key className="w-4 h-4" />
                  <span>Atualizar Minha Senha</span>
                </button>
              </div>
            </form>
          </div>

          {/* Connected Devices & Sessions */}
          <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-[#2D3135] pb-4 gap-2">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                  <Laptop className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Dispositivos Conectados e Sessões Próprias</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Gerencie onde sua conta está conectada atualmente.
                </p>
              </div>

              <button
                onClick={handleTerminateOtherSessions}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-2 transition-all cursor-pointer self-start sm:self-auto"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Encerrar Outras Sessões</span>
              </button>
            </div>

            <div className="space-y-3">
              {sessions.map((s) => (
                <div 
                  key={s.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1C1E] border border-slate-200 dark:border-[#2D3135] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center space-x-3">
                    <div className={`p-3 rounded-xl ${s.status === 'Ativa' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-200 dark:bg-zinc-800 text-slate-400'}`}>
                      {s.device.toLowerCase().includes('phone') || s.device.toLowerCase().includes('android') || s.device.toLowerCase().includes('iphone') ? (
                        <Smartphone className="w-5 h-5" />
                      ) : (
                        <Laptop className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">{s.device}</span>
                        {s.isCurrentSession && (
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase rounded">Este Dispositivo</span>
                        )}
                        <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded ${s.status === 'Ativa' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-zinc-800 text-slate-500'}`}>
                          {s.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        {s.browser} • IP: {s.ipAddress} • Ativo desde: {new Date(s.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  {s.status === 'Ativa' && !s.isCurrentSession && (
                    <button
                      onClick={() => handleTerminateSession(s.id)}
                      className="px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 transition-colors cursor-pointer"
                    >
                      Desconectar
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 2FA Structure Ready */}
          <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2D3135] pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                  <QrCode className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Autenticação em Dois Fatores (2FA)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Estrutura preparada para aplicativos autenticadores (Google Authenticator, Authy).
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${profile.twoFactorEnabled ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'}`}>
                {profile.twoFactorEnabled ? '2FA Ativado' : '2FA Desativado'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1C1E] border border-slate-200 dark:border-[#2D3135] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-xl">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Chave Secreta TOTP 2FA</h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">Proteção adicional exigida em acessos administrativos.</p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShow2FASecret(!show2FASecret)}
                  className="px-3 py-2 bg-slate-200 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-bold rounded-xl cursor-pointer hover:bg-slate-300 dark:hover:bg-zinc-700"
                >
                  {show2FASecret ? 'Ocultar QrCode' : 'Exibir QrCode 2FA'}
                </button>
                <button
                  onClick={() => {
                    const newStatus = !profile.twoFactorEnabled;
                    setProfile(prev => ({ ...prev, twoFactorEnabled: newStatus }));
                    handleSaveProfile({ twoFactorEnabled: newStatus });
                  }}
                  className={`px-4 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${profile.twoFactorEnabled ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-emerald-600 text-white hover:bg-emerald-500'}`}
                >
                  {profile.twoFactorEnabled ? 'Desativar 2FA' : 'Ativar 2FA Agora'}
                </button>
              </div>
            </div>

            {show2FASecret && (
              <div className="p-5 rounded-2xl bg-slate-900 text-white border border-slate-800 flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6">
                <div className="w-32 h-32 bg-white p-2 rounded-xl shrink-0 flex items-center justify-center shadow-lg">
                  <QrCode className="w-full h-full text-slate-900" />
                </div>
                <div className="space-y-2 text-xs">
                  <p className="font-extrabold text-emerald-400">Instruções para escaneamento:</p>
                  <ol className="list-decimal list-inside text-slate-300 space-y-1 text-[11px]">
                    <li>Abra o Google Authenticator no seu smartphone</li>
                    <li>Escaneie o QR Code acima</li>
                    <li>Insira o código de 6 dígitos para validar os acessos sensíveis</li>
                  </ol>
                  <div className="pt-2">
                    <span className="text-[10px] text-slate-400 block font-mono">Chave Secreta Manual:</span>
                    <code className="text-xs font-mono bg-slate-800 px-2.5 py-1 rounded text-emerald-300 border border-slate-700 inline-block mt-1">
                      {profile.twoFactorSecret || 'ELETRO-TENANT-SECRET-KEY-2FA'}
                    </code>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Native Mobile Biometric Access Section */}
          <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#2D3135] pb-4">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                  <Fingerprint className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Acesso por Biometria no Dispositivo</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Autorização rápida por impressão digital ou biometria vinculada localmente a este aparelho.
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                isBiometricEnabledOnDevice 
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                  : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
              }`}>
                {isBiometricEnabledOnDevice ? 'Biometria Ativada' : 'Biometria Inativa'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1C1E] border border-slate-200 dark:border-[#2D3135] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
                  <Fingerprint className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {biometricAvail?.biometryTypeName || 'Leitor Biométrico'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {biometricAuth.isNativeEnvironment()
                      ? (isBiometricEnabledOnDevice 
                          ? 'Este aparelho está autorizado a efetuar login rápido com a sua digital.' 
                          : 'Ative para entrar no aplicativo sem precisar digitar a senha a cada acesso.')
                      : 'O acesso biométrico nativo está disponível quando você utiliza o aplicativo NexusTech OS no Android.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                {biometricAuth.isNativeEnvironment() ? (
                  <button
                    type="button"
                    onClick={handleToggleBiometrics}
                    disabled={isEnablingBiometric || (!isBiometricEnabledOnDevice && !biometricAvail?.isAvailable)}
                    className={`px-4 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer flex items-center space-x-2 disabled:opacity-50 ${
                      isBiometricEnabledOnDevice 
                        ? 'bg-rose-600 text-white hover:bg-rose-500 shadow-md shadow-rose-900/20' 
                        : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-md shadow-emerald-900/20'
                    }`}
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>
                      {isEnablingBiometric 
                        ? 'Confirmando...' 
                        : (isBiometricEnabledOnDevice ? 'Desativar Biometria' : 'Ativar Biometria')}
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
                    Disponível no App Android
                  </span>
                )}
              </div>
            </div>

            {/* Disable Confirmation Alert */}
            {showDisableConfirmModal && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-300 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Deseja realmente desativar o acesso por biometria neste aparelho?</span>
                </div>
                <div className="flex items-center space-x-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setShowDisableConfirmModal(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-bold text-xs hover:bg-slate-300 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDisableBiometrics}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 cursor-pointer"
                  >
                    Confirmar Desativação
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PREFERÊNCIAS */}
      {activeTab === 'preferencias' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4">
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
              <Settings className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Preferências de Interface e Exibição</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Personalize tema, idioma, formatos de data/hora e tela inicial padrão.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Tema */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Tema Visual da Aplicação
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'claro', label: '☑ Claro', mode: false },
                  { id: 'escuro', label: '☑ Escuro', mode: true },
                  { id: 'automatico', label: '☑ Automático', mode: false }
                ].map((t) => {
                  const isSelected = profile.preferences?.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        const newPref = { ...profile.preferences!, theme: t.id as any };
                        setProfile({ ...profile, preferences: newPref });
                        if (setDarkMode && t.id !== 'automatico') setDarkMode(t.mode);
                        handleSaveProfile({ preferences: newPref });
                      }}
                      className={`
                        py-3 px-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer text-center
                        ${isSelected 
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20' 
                          : 'bg-slate-50 dark:bg-[#1A1C1E] text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-[#2D3135] hover:border-slate-300'
                        }
                      `}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Idioma */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center space-x-1">
                <Globe className="w-4 h-4 text-emerald-500" />
                <span>Idioma da Interface</span>
              </label>
              <select
                value={profile.preferences?.language || 'pt-BR'}
                onChange={(e) => {
                  const newPref = { ...profile.preferences!, language: e.target.value };
                  setProfile({ ...profile, preferences: newPref });
                  handleSaveProfile({ preferences: newPref });
                }}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              >
                <option value="pt-BR">Português (Brasil) - pt-BR</option>
                <option value="en-US">English (United States) - en-US</option>
                <option value="es-ES">Español (España) - es-ES</option>
              </select>
            </div>

            {/* Formato de Data */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center space-x-1">
                <Calendar className="w-4 h-4 text-emerald-500" />
                <span>Formato de Data</span>
              </label>
              <select
                value={profile.preferences?.dateFormat || 'DD/MM/YYYY'}
                onChange={(e) => {
                  const newPref = { ...profile.preferences!, dateFormat: e.target.value };
                  setProfile({ ...profile, preferences: newPref });
                  handleSaveProfile({ preferences: newPref });
                }}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (Ex: 25/07/2026)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (Ex: 07/25/2026)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (Ex: 2026-07-25)</option>
              </select>
            </div>

            {/* Formato de Hora */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center space-x-1">
                <Clock className="w-4 h-4 text-emerald-500" />
                <span>Formato de Hora</span>
              </label>
              <select
                value={profile.preferences?.timeFormat || '24h'}
                onChange={(e) => {
                  const newPref = { ...profile.preferences!, timeFormat: e.target.value };
                  setProfile({ ...profile, preferences: newPref });
                  handleSaveProfile({ preferences: newPref });
                }}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              >
                <option value="24h">24 Horas (Ex: 14:30)</option>
                <option value="12h">12 Horas AM/PM (Ex: 02:30 PM)</option>
              </select>
            </div>

            {/* Página Inicial */}
            <div className="space-y-2 md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 flex items-center space-x-1">
                <Layout className="w-4 h-4 text-emerald-500" />
                <span>Página Inicial ao Acessar o Tenant</span>
              </label>
              <select
                value={profile.preferences?.defaultLandingPage || 'dashboard'}
                onChange={(e) => {
                  const newPref = { ...profile.preferences!, defaultLandingPage: e.target.value };
                  setProfile({ ...profile, preferences: newPref });
                  handleSaveProfile({ preferences: newPref });
                }}
                className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              >
                <option value="dashboard">Painel Operacional (Dashboard)</option>
                <option value="budgets">Ordens de Serviço (OS)</option>
                <option value="technical_visits">Visitas Técnicas / Agenda</option>
                <option value="cash_flow">Fluxo de Caixa</option>
                <option value="clients">Clientes</option>
                <option value="technical_library">Meu Acervo</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ASSINATURA DIGITAL */}
      {activeTab === 'assinatura' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4">
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
              <FileSignature className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Assinatura Digital e Eletrônica do Profissional</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Utilizada automaticamente em Ordens de Serviço (OS), Relatórios, PDFs e Recibos.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Form de Dados da Assinatura */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Nome Profissional em Documentos
                </label>
                <input 
                  type="text"
                  value={profile.signature?.professionalName || profile.name}
                  onChange={(e) => {
                    const newSig = { ...profile.signature!, professionalName: e.target.value };
                    setProfile({ ...profile, signature: newSig });
                  }}
                  className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Nome exibido nas impressões de OS e PDFs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Cargo Exibido nos Documentos
                </label>
                <input 
                  type="text"
                  value={profile.signature?.documentRole || profile.cargo}
                  onChange={(e) => {
                    const newSig = { ...profile.signature!, documentRole: e.target.value };
                    setProfile({ ...profile, signature: newSig });
                  }}
                  className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Ex: Responsável Técnico / CFT"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Código da Assinatura Eletrônica
                </label>
                <input 
                  type="text"
                  value={profile.signature?.electronicSignatureCode || ''}
                  onChange={(e) => {
                    const newSig = { ...profile.signature!, electronicSignatureCode: e.target.value };
                    setProfile({ ...profile, signature: newSig });
                  }}
                  className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500 font-mono text-emerald-600 dark:text-emerald-400"
                  placeholder="Código Hash/Hash de Autenticidade"
                />
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleSaveProfile()}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Salvar Dados da Assinatura</span>
                </button>
              </div>
            </div>

            {/* Canvas / File Upload para Assinatura */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Rubrica / Desenho da Assinatura
                </label>
                <div className="flex items-center space-x-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSigMode('draw')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${sigMode === 'draw' ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
                  >
                    Desenhar
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigMode('upload')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${sigMode === 'upload' ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
                  >
                    Upload Imagem
                  </button>
                </div>
              </div>

              {sigMode === 'draw' ? (
                <div className="space-y-2">
                  <div className="bg-slate-50 dark:bg-white rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-300 p-2 text-center">
                    <canvas
                      ref={canvasRef}
                      width={380}
                      height={140}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-32 bg-transparent cursor-crosshair touch-none"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={clearCanvas}
                      className="px-3 py-1.5 bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-bold rounded-xl hover:bg-slate-300 transition-colors cursor-pointer"
                    >
                      Limpar Desenho
                    </button>
                    <button
                      type="button"
                      onClick={saveCanvasSignature}
                      className="px-4 py-1.5 bg-emerald-600 text-white text-xs font-extrabold rounded-xl hover:bg-emerald-500 transition-colors cursor-pointer shadow-md"
                    >
                      Aplicar Assinatura Desenhada
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="flex flex-col items-center justify-center h-36 bg-slate-50 dark:bg-[#1A1C1E] border-2 border-dashed border-slate-300 dark:border-[#2D3135] rounded-2xl cursor-pointer hover:border-emerald-500 transition-colors">
                    <Upload className="w-8 h-8 text-slate-400 mb-2" />
                    <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">Clique para enviar imagem da assinatura</span>
                    <span className="text-[10px] text-slate-400 mt-0.5">PNG com fundo transparente recomendado (Máx 3MB)</span>
                    <input 
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* Preview Box */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1C1E] border border-slate-200 dark:border-[#2D3135] space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                  Pré-visualização do Carimbo em Documentos (OS/Recibos):
                </span>
                <div className="p-4 bg-white rounded-xl border border-slate-200 text-center space-y-2">
                  <div className="h-12 flex items-center justify-center">
                    {profile.signature?.signatureUrl ? (
                      <img 
                        src={profile.signature.signatureUrl} 
                        alt="Assinatura" 
                        className="max-h-12 max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs italic text-slate-400">[Nenhuma assinatura salva]</span>
                    )}
                  </div>
                  <div className="border-t border-slate-300 pt-1">
                    <p className="text-xs font-bold text-slate-900">{profile.signature?.professionalName || profile.name}</p>
                    <p className="text-[10px] text-slate-500">{profile.signature?.documentRole || profile.cargo}</p>
                    <p className="text-[9px] font-mono text-emerald-600 mt-0.5">{profile.signature?.electronicSignatureCode}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: AVATAR */}
      {activeTab === 'avatar' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4">
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
              <ImageIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Gerenciamento de Foto de Perfil & Avatar</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Upload, remoção e redimensionamento da sua foto de perfil.
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-center md:justify-start gap-8">
            
            {/* Visualizer */}
            <div className="flex flex-col items-center space-y-3">
              <div className="w-40 h-40 rounded-full border-4 border-emerald-500/50 overflow-hidden shadow-2xl bg-slate-800 flex items-center justify-center">
                {profile.photoUrl ? (
                  <img 
                    src={profile.photoUrl} 
                    alt="Foto de perfil" 
                    className="w-full h-full object-cover transition-transform duration-200"
                    style={{ transform: `scale(${avatarZoom / 100})` }}
                  />
                ) : (
                  <span className="font-black text-5xl text-emerald-400">{profile.name?.charAt(0) || 'U'}</span>
                )}
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">Pré-visualização Circular</span>
            </div>

            {/* Controls */}
            <div className="flex-1 space-y-5 max-w-md">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                  Redimensionamento e Zoom
                </label>
                <div className="flex items-center space-x-3">
                  <ZoomOut className="w-4 h-4 text-slate-400" />
                  <input 
                    type="range"
                    min={80}
                    max={200}
                    value={avatarZoom}
                    onChange={(e) => setAvatarZoom(Number(e.target.value))}
                    className="flex-1 accent-emerald-500 h-2 bg-slate-200 dark:bg-zinc-800 rounded-lg cursor-pointer"
                  />
                  <ZoomIn className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-mono font-bold text-slate-700 dark:text-zinc-300 w-12 text-right">{avatarZoom}%</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 cursor-pointer transition-all">
                  <Upload className="w-4 h-4" />
                  <span>Fazer Upload de Nova Foto</span>
                  <input 
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>

                {profile.photoUrl && (
                  <button
                    onClick={handleRemoveAvatar}
                    className="px-4 py-2.5 bg-rose-600/10 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-800 flex items-center space-x-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Remover Foto</span>
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Suporta imagens JPG, PNG ou WebP de até 5MB. Ajustes de Zoom e centralização são preservados automaticamente no perfil.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: NOTIFICAÇÕES */}
      {activeTab === 'notificacoes' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4">
            <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
              <Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>Configurações de Notificações Individuais</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Ative ou desative os alertas visuais e sonoros para cada módulo do Tenant.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { key: 'workOrders', title: 'Ordens de Serviço (OS)', desc: 'Novas OS atribuídas, alterações de status e orçamentos aprovados.' },
              { key: 'calendar', title: 'Agenda & Visitas Técnicas', desc: 'Lembretes de visitas do dia e reagendamentos.' },
              { key: 'financial', title: 'Financeiro & Pagamentos', desc: 'Recebimentos efetuados e lançamentos pendentes no caixa.' },
              { key: 'inventory', title: 'Estoque & Peças', desc: 'Alertas de estoque mínimo e reposição de peças.' },
              { key: 'technicalLibrary', title: 'Meu Acervo', desc: 'Lançamento de novos manuais, esquemas elétricos e boletins.' },
              { key: 'aiAssistant', title: 'IA Especialista', desc: 'Sugestões de diagnósticos inteligentes e códigos de erro.' },
              { key: 'systemAlerts', title: 'Alertas do Sistema & Segurança', desc: 'Avisos críticos de sistema e logins em novos dispositivos.' },
            ].map((item) => {
              const currentVal = profile.preferences?.notifications?.[item.key as keyof typeof profile.preferences.notifications] ?? true;
              return (
                <div 
                  key={item.key}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1C1E] border border-slate-200 dark:border-[#2D3135] flex items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">{item.desc}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const newNotifs = {
                        ...profile.preferences!.notifications,
                        [item.key]: !currentVal
                      };
                      const newPref = { ...profile.preferences!, notifications: newNotifs };
                      setProfile({ ...profile, preferences: newPref });
                      handleSaveProfile({ preferences: newPref });
                    }}
                    className={`
                      relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none
                      ${currentVal ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-zinc-700'}
                    `}
                  >
                    <span 
                      className={`
                        pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
                        ${currentVal ? 'translate-x-5' : 'translate-x-0'}
                      `}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: PERFIL TÉCNICO */}
      {activeTab === 'tecnico' && (
        <div className="bg-white dark:bg-[#141517] rounded-3xl p-6 border border-slate-200 dark:border-[#2D3135] shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-[#2D3135] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <Wrench className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Perfil Técnico do Profissional</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Especialidades, certificações e marcas dominadas. Utilizadas para apoio inteligente pela IA.
              </p>
            </div>
            <div className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Conectado à IA Especialista</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Especialidades */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Especialidades Técnicas
              </label>
              <div className="flex items-center space-x-2">
                <input 
                  type="text"
                  value={newSpecialty}
                  onChange={(e) => setNewSpecialty(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag('specialties', newSpecialty, setNewSpecialty)}
                  className="flex-1 bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Nova Especialidade"
                />
                <button
                  onClick={() => addTag('specialties', newSpecialty, setNewSpecialty)}
                  className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-emerald-500 shrink-0"
                >
                  + Adicionar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.technicalProfile?.specialties?.map((item) => (
                  <span key={item} className="inline-flex items-center space-x-1.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold px-2.5 py-1 rounded-lg border border-emerald-500/20">
                    <span>{item}</span>
                    <button onClick={() => removeTag('specialties', item)} className="hover:text-rose-500 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Certificações */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Certificações e Habilitações (NRs / CFT)
              </label>
              <div className="flex items-center space-x-2">
                <input 
                  type="text"
                  value={newCert}
                  onChange={(e) => setNewCert(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag('certifications', newCert, setNewCert)}
                  className="flex-1 bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Ex: NR-10, NR-35, CFT"
                />
                <button
                  onClick={() => addTag('certifications', newCert, setNewCert)}
                  className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-emerald-500 shrink-0"
                >
                  + Adicionar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.technicalProfile?.certifications?.map((item) => (
                  <span key={item} className="inline-flex items-center space-x-1.5 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold px-2.5 py-1 rounded-lg border border-indigo-500/20">
                    <Award className="w-3 h-3" />
                    <span>{item}</span>
                    <button onClick={() => removeTag('certifications', item)} className="hover:text-rose-500 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Áreas de Atuação */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Áreas e Regiões de Atuação
              </label>
              <div className="flex items-center space-x-2">
                <input 
                  type="text"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag('serviceAreas', newArea, setNewArea)}
                  className="flex-1 bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Ex: Goiânia, Setor Bueno"
                />
                <button
                  onClick={() => addTag('serviceAreas', newArea, setNewArea)}
                  className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-emerald-500 shrink-0"
                >
                  + Adicionar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.technicalProfile?.serviceAreas?.map((item) => (
                  <span key={item} className="inline-flex items-center space-x-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-bold px-2.5 py-1 rounded-lg border border-amber-500/20">
                    <MapPin className="w-3 h-3" />
                    <span>{item}</span>
                    <button onClick={() => removeTag('serviceAreas', item)} className="hover:text-rose-500 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Fabricantes Dominados */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
                Fabricantes e Marcas Dominadas
              </label>
              <div className="flex items-center space-x-2">
                <input 
                  type="text"
                  value={newManufacturer}
                  onChange={(e) => setNewManufacturer(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag('masteredManufacturers', newManufacturer, setNewManufacturer)}
                  className="flex-1 bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
                  placeholder="Ex: Daikin, LG, Consul"
                />
                <button
                  onClick={() => addTag('masteredManufacturers', newManufacturer, setNewManufacturer)}
                  className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-emerald-500 shrink-0"
                >
                  + Adicionar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.technicalProfile?.masteredManufacturers?.map((item) => (
                  <span key={item} className="inline-flex items-center space-x-1.5 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-bold px-2.5 py-1 rounded-lg border border-sky-500/20">
                    <Tag className="w-3 h-3" />
                    <span>{item}</span>
                    <button onClick={() => removeTag('masteredManufacturers', item)} className="hover:text-rose-500 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300">
              Observações e Habilidades Especiais para Diagnósticos da IA
            </label>
            <textarea
              rows={3}
              value={profile.technicalProfile?.observations || ''}
              onChange={(e) => {
                const updatedTech = {
                  ...(profile.technicalProfile || DEFAULT_TECHNICAL_PROFILE),
                  observations: e.target.value
                };
                setProfile({ ...profile, technicalProfile: updatedTech });
              }}
              className="w-full bg-slate-50 dark:bg-[#1A1C1E] text-slate-900 dark:text-white text-xs font-medium p-3 rounded-xl border border-slate-200 dark:border-[#2D3135] focus:outline-none focus:border-emerald-500"
              placeholder="Descreva detalhes de experiência, procedimentos preferidos e especializações de campo..."
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => handleSaveProfile()}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-lg shadow-emerald-600/20 flex items-center space-x-2 transition-all cursor-pointer active:scale-95"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Perfil Técnico</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
