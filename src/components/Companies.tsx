import React, { useState, useRef } from 'react';
import { collection, query, where, getDocs, doc, getDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { Company, LicenseType } from '../types';
import {
  Building2,
  Plus,
  Trash2,
  Edit2,
  Upload,
  AlertCircle,
  Check,
  AlertTriangle,
  Database,
  Download,
  FileJson,
  Search,
  ShieldCheck,
  Users,
  CheckCircle2,
  X,
  ArrowRight,
  RefreshCw,
  Archive,
  Power,
  Layers,
  Activity,
  HardDrive,
  Lock,
  Settings,
  Globe,
  History,
  Sparkles,
  ChevronRight,
  FileSpreadsheet
} from 'lucide-react';
import { formatCPFCNPJ, formatBRPhone } from '../utils';
import { parseRawImportData } from '../helpers/appHelpers';

interface CompaniesProps {
  companies: Company[];
  activeCompanyId: string;
  onAddCompany: (company: Omit<Company, 'id' | 'createdAt'>) => void;
  onUpdateCompany: (company: Company) => void;
  onDeleteCompany: (id: string) => void;
  onActiveCompanyChange: (id: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
  onDeepScanRecovery?: (customProjectId?: string, customDatabaseId?: string) => Promise<void>;
  onImportBackup?: (backupData: any) => Promise<void>;
  onExportBackup?: () => void;
  scanResults?: any[];
  onRestoreCandidate?: (cand: any) => Promise<void>;
  onWipeAndReset?: () => Promise<void>;
  clients?: any[];
  receipts?: any[];
  onAddClient?: (client: any) => void;
  onAddReceipt?: (receipt: any) => void;
  isPlatformCore?: boolean;
  onEnterSupportMode?: (tenantId: string) => void;
}

const DEFAULT_LOGO_BASE64 =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+CiAgPHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIHJ4PSIxNSIgZmlsbD0iIzEwYjk4MSIvPgogIDxwYXRoIGQ9Ik0zMCAzNSBINTAgTTMwIDUwIEg3MCBNMzAgNjUgSDcwIE03MCAzMCBWNzUgTDU1IDcwIEw0MCA3NSBMMzAgNzAgVjMwIEg3MFoiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iNSIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPg==';

const COLOR_PRESETS = [
  { name: 'Celeste / Escuro', primary: '#0284c7', secondary: '#0f172a' },
  { name: 'Esmeralda', primary: '#10b981', secondary: '#374151' },
  { name: 'Azul Real', primary: '#1e40af', secondary: '#1e293b' },
  { name: 'Roxo Premium', primary: '#6d28d9', secondary: '#1e1b4b' },
  { name: 'Laranja', primary: '#ea580c', secondary: '#27272a' },
  { name: 'Preto / Safira', primary: '#0f172a', secondary: '#38bdf8' }
];

export default function Companies({
  companies,
  activeCompanyId,
  onAddCompany,
  onUpdateCompany,
  onDeleteCompany,
  onActiveCompanyChange,
  onShowNotification,
  onDeepScanRecovery,
  onImportBackup,
  onExportBackup,
  scanResults,
  onRestoreCandidate,
  onWipeAndReset,
  clients,
  receipts,
  onAddClient,
  onAddReceipt,
  isPlatformCore = false,
  onEnterSupportMode
}: CompaniesProps) {
  // Navigation & View Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'archived'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals & Wizard States
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [licenseType, setLicenseType] = useState<LicenseType>('commercial');
  const [companyToDelete, setCompanyToDelete] = useState<string | null>(null);

  // Migration Assistant State
  const [isMigrationOpen, setIsMigrationOpen] = useState(false);
  const [targetCompanyForMigration, setTargetCompanyForMigration] = useState<Company | null>(null);
  const [sourceCompanyId, setSourceCompanyId] = useState<string>('');
  const [importScope, setImportScope] = useState({
    clients: true,
    equipment: true,
    budgetsAndReceipts: true,
    cashFlow: true,
    settings: true
  });
  const [isSimulatingMigration, setIsSimulatingMigration] = useState(false);
  const [migrationSimulationReport, setMigrationSimulationReport] = useState<{
    valid: boolean;
    clientsCount: number;
    receiptsCount: number;
    conflicts: string[];
  } | null>(null);

  // Tenant Audit Modal State
  const [selectedAuditTenant, setSelectedAuditTenant] = useState<Company | null>(null);

  // Import Studio Modal State
  const [isImportStudioOpen, setIsImportStudioOpen] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const importStudioFileInputRef = useRef<HTMLInputElement>(null);

  // Recovery & Backup Panel State
  const [showBackupPanel, setShowBackupPanel] = useState(false);
  const [showAdvancedRecovery, setShowAdvancedRecovery] = useState(false);
  const [customProjectId, setCustomProjectId] = useState('');
  const [customDatabaseId, setCustomDatabaseId] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);

  // Form Fields for Wizard / Edit Tenant
  const [name, setName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [document, setDocument] = useState('');
  const [stateRegistration, setStateRegistration] = useState('');
  const [cityRegistration, setCityRegistration] = useState('');
  const [phone, setPhone] = useState('');
  const [phone2, setPhone2] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  
  // Address Fields
  const [postalCode, setPostalCode] = useState('');
  const [address, setAddress] = useState('');
  const [number, setNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('Brasil');

  // Configs & Theme
  const [logoUrl, setLogoUrl] = useState(DEFAULT_LOGO_BASE64);
  const [primaryColor, setPrimaryColor] = useState('#0284c7');
  const [secondaryColor, setSecondaryColor] = useState('#0f172a');
  const [currency, setCurrency] = useState('BRL');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [language, setLanguage] = useState('pt-BR');
  const [docStartNumber, setDocStartNumber] = useState<number>(1001);
  const [theme, setTheme] = useState<'dark' | 'light' | 'system'>('dark');
  const [sendCopyActive, setSendCopyActive] = useState(false);
  const [copyPhones, setCopyPhones] = useState('');

  // Admin User Fields & Binding State
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [isSearchingUser, setIsSearchingUser] = useState(false);
  const [adminLookupStatus, setAdminLookupStatus] = useState<'idle' | 'found' | 'not_found' | 'error'>('idle');
  const [adminLookupError, setAdminLookupError] = useState<string | null>(null);
  const [foundUser, setFoundUser] = useState<{ uid: string; name: string; email: string; role?: string } | null>(null);
  const [boundAdminInfo, setBoundAdminInfo] = useState<{ uid: string; name: string; email: string; status: string } | null>(null);
  const [alreadyBoundWarning, setAlreadyBoundWarning] = useState<string | null>(null);
  const [isBindingAdmin, setIsBindingAdmin] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Handle Logo Upload & Convert/Resize via Canvas
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const TARGET_WIDTH = 280;
        const TARGET_HEIGHT = 140;

        const canvas = window.document.createElement('canvas');
        canvas.width = TARGET_WIDTH;
        canvas.height = TARGET_HEIGHT;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

          const imgWidth = img.width;
          const imgHeight = img.height;
          const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
          const imgRatio = imgWidth / imgHeight;

          let renderWidth = TARGET_WIDTH;
          let renderHeight = TARGET_HEIGHT;
          let dx = 0;
          let dy = 0;

          if (imgRatio > targetRatio) {
            renderHeight = TARGET_WIDTH / imgRatio;
            dy = (TARGET_HEIGHT - renderHeight) / 2;
          } else {
            renderWidth = TARGET_HEIGHT * imgRatio;
            dx = (TARGET_WIDTH - renderWidth) / 2;
          }

          ctx.drawImage(img, dx, dy, renderWidth, renderHeight);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setLogoUrl(compressedDataUrl);
          onShowNotification('Logo ajustada na proporção 70x35mm com sucesso!', 'success');
        } else {
          setLogoUrl(event.target?.result as string);
          onShowNotification('Logo importada!', 'success');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Open Wizard for Creation
  const handleOpenCreateWizard = () => {
    setEditingCompany(null);
    setLicenseType('commercial');
    setWizardStep(1);
    setName('');
    setTradeName('');
    setDocument('');
    setStateRegistration('');
    setCityRegistration('');
    setPhone('');
    setPhone2('');
    setEmail('');
    setWebsite('');
    setPostalCode('');
    setAddress('');
    setNumber('');
    setNeighborhood('');
    setCity('');
    setState('');
    setCountry('Brasil');
    setLogoUrl(DEFAULT_LOGO_BASE64);
    setPrimaryColor('#0284c7');
    setSecondaryColor('#0f172a');
    setCurrency('BRL');
    setTimezone('America/Sao_Paulo');
    setLanguage('pt-BR');
    setDocStartNumber(1001);
    setTheme('dark');
    setSendCopyActive(false);
    setCopyPhones('');
    setAdminName('Administrador');
    setAdminEmail('');
    setAdminPhone('');
    setIsSearchingUser(false);
    setAdminLookupStatus('idle');
    setAdminLookupError(null);
    setFoundUser(null);
    setBoundAdminInfo(null);
    setAlreadyBoundWarning(null);
    setIsWizardOpen(true);
  };

  // Open Wizard/Edit for Updating Existing Tenant
  const handleOpenEditWizard = async (comp: Company) => {
    setEditingCompany(comp);
    setLicenseType(comp.licenseType || (comp.isPartner ? 'partner' : 'commercial'));
    setWizardStep(1);
    setName(comp.name || '');
    setTradeName(comp.tradeName || comp.name || '');
    setDocument(comp.document || '');
    setStateRegistration(comp.stateRegistration || '');
    setCityRegistration(comp.cityRegistration || '');
    setPhone(comp.phone || '');
    setPhone2(comp.phone2 || '');
    setEmail(comp.email || '');
    setWebsite(comp.website || '');
    setPostalCode(comp.postalCode || '');
    setAddress(comp.address || '');
    setNumber(comp.number || '');
    setNeighborhood(comp.neighborhood || '');
    setCity(comp.city || '');
    setState(comp.state || '');
    setCountry(comp.country || 'Brasil');
    setLogoUrl(comp.logoUrl || DEFAULT_LOGO_BASE64);
    setPrimaryColor(comp.primaryColor || '#0284c7');
    setSecondaryColor(comp.secondaryColor || '#0f172a');
    setCurrency(comp.currency || 'BRL');
    setTimezone(comp.timezone || 'America/Sao_Paulo');
    setLanguage(comp.language || 'pt-BR');
    setDocStartNumber(comp.docStartNumber || 1001);
    setTheme(comp.theme || 'dark');
    setSendCopyActive(comp.sendCopyActive || false);
    setCopyPhones(comp.copyPhones || '');
    setAdminName(comp.adminUser?.name || 'Administrador');
    setAdminEmail(comp.adminUser?.email || comp.email || '');
    setAdminPhone(comp.adminUser?.phone || comp.phone || '');

    setIsSearchingUser(false);
    setAdminLookupStatus('idle');
    setAdminLookupError(null);
    setFoundUser(null);
    setAlreadyBoundWarning(null);

    const currentAdminUid = comp.adminId || comp.adminUid;
    if (currentAdminUid) {
      try {
        const memberRef = doc(db, 'companies', comp.id, 'users', currentAdminUid);
        const snap = await getDoc(memberRef);
        if (snap.exists()) {
          const mData = snap.data();
          setBoundAdminInfo({
            uid: currentAdminUid,
            name: mData.name || comp.adminUser?.name || 'Administrador',
            email: mData.email || comp.adminUser?.email || '',
            status: mData.status || 'active'
          });
        } else {
          const uSnap = await getDoc(doc(db, 'users', currentAdminUid));
          if (uSnap.exists()) {
            const uData = uSnap.data();
            setBoundAdminInfo({
              uid: currentAdminUid,
              name: uData.name || comp.adminUser?.name || 'Administrador',
              email: uData.email || comp.adminUser?.email || '',
              status: 'active'
            });
          } else {
            setBoundAdminInfo({
              uid: currentAdminUid,
              name: comp.adminUser?.name || 'Administrador',
              email: comp.adminUser?.email || '',
              status: 'active'
            });
          }
        }
      } catch (err) {
        console.warn('Erro ao carregar membership do administrador:', err);
        setBoundAdminInfo({
          uid: currentAdminUid,
          name: comp.adminUser?.name || 'Administrador',
          email: comp.adminUser?.email || '',
          status: 'active'
        });
      }
    } else {
      setBoundAdminInfo(null);
    }

    setIsWizardOpen(true);
  };

  // Search existing user in Firestore 'users' collection by email
  const handleSearchExistingUser = async () => {
    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setAdminLookupStatus('error');
      setAdminLookupError('Informe o e-mail do administrador para pesquisar.');
      return;
    }

    setIsSearchingUser(true);
    setAdminLookupStatus('idle');
    setAdminLookupError(null);
    setFoundUser(null);
    setAlreadyBoundWarning(null);

    try {
      const q = query(collection(db, 'users'), where('email', '==', cleanEmail));
      const snap = await getDocs(q);

      if (snap.empty) {
        setAdminLookupStatus('not_found');
        setAdminLookupError(
          'Este usuário ainda não possui uma conta de acesso. Crie ou convide o usuário antes de vinculá-lo como administrador.'
        );
        setFoundUser(null);
      } else {
        const userDoc = snap.docs[0];
        const userData = userDoc.data();
        const found = {
          uid: userDoc.id,
          name: userData.name || userData.displayName || adminName || 'Administrador',
          email: userData.email || cleanEmail,
          role: userData.role || 'user'
        };
        setFoundUser(found);
        setAdminLookupStatus('found');
        if (found.name && found.name !== 'Administrador') {
          setAdminName(found.name);
        }

        const currentAdminUid = editingCompany?.adminId || editingCompany?.adminUid;
        if (currentAdminUid && currentAdminUid !== found.uid) {
          setAlreadyBoundWarning(
            `Aviso: Este tenant já possui um administrador vinculado (UID: ${currentAdminUid}).`
          );
        }
      }
    } catch (err: any) {
      console.error('Erro ao pesquisar usuário no Firestore:', err);
      setAdminLookupStatus('error');
      setAdminLookupError('Erro ao consultar a coleção de usuários no Firestore.');
    } finally {
      setIsSearchingUser(false);
    }
  };

  // Atomic Write & Readback Confirmation for Admin Binding
  const executeAdminBindingAndSave = async (
    tenantData: any,
    targetTenantId: string,
    targetUid: string,
    userEmail: string,
    userName: string,
    userPhone: string
  ): Promise<boolean> => {
    setIsBindingAdmin(true);
    try {
      const batch = writeBatch(db);
      const nowISO = new Date().toISOString();

      const companyRef = doc(db, 'companies', targetTenantId);
      const updatedCompanyData = {
        ...tenantData,
        id: targetTenantId,
        adminId: targetUid,
        adminUid: targetUid,
        adminUser: {
          name: userName,
          email: userEmail,
          phone: userPhone,
          role: 'admin'
        },
        updatedAt: nowISO
      };
      batch.set(companyRef, updatedCompanyData, { merge: true });

      const userRef = doc(db, 'users', targetUid);
      batch.set(
        userRef,
        {
          role: 'admin',
          accessRole: 'admin',
          companyId: targetTenantId,
          tenantId: targetTenantId,
          updatedAt: nowISO
        },
        { merge: true }
      );

      const memberRef = doc(db, 'companies', targetTenantId, 'users', targetUid);
      batch.set(
        memberRef,
        {
          uid: targetUid,
          email: userEmail,
          name: userName,
          role: 'admin',
          accessRole: 'admin',
          companyId: targetTenantId,
          tenantId: targetTenantId,
          employeeId: null,
          status: 'active',
          updatedAt: nowISO
        },
        { merge: true }
      );

      await batch.commit();

      // Readback verification
      const [compSnap, userSnap, memberSnap] = await Promise.all([
        getDoc(companyRef),
        getDoc(userRef),
        getDoc(memberRef)
      ]);

      const compData = compSnap.data();
      const memberData = memberSnap.data();

      const isCompOk = compSnap.exists() && (compData?.adminId === targetUid || compData?.adminUid === targetUid);
      const isUserOk = userSnap.exists();
      const isMemberOk =
        memberSnap.exists() && memberData?.role === 'admin' && memberData?.tenantId === targetTenantId;

      if (isCompOk && isUserOk && isMemberOk) {
        onShowNotification('Administrador vinculado com sucesso.', 'success');
        return true;
      } else {
        onShowNotification('Falha ao confirmar vinculação no Firestore (Readback falhou).', 'error');
        return false;
      }
    } catch (err: any) {
      console.error('Erro na vinculação do administrador no Firestore:', err);
      onShowNotification(`Erro ao vincular administrador: ${err?.message || 'Falha de gravação'}`, 'error');
      return false;
    } finally {
      setIsBindingAdmin(false);
    }
  };

  // Submit Form (Create or Edit Tenant)
  const handleSubmitTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !document || !phone || !email) {
      onShowNotification('Preencha os campos obrigatórios (Razão Social, CNPJ, Telefone e E-mail).', 'error');
      return;
    }

    const fullAddress = [address, number, neighborhood, city, state].filter(Boolean).join(', ') || address;
    const cleanAdminEmail = adminEmail.trim().toLowerCase();

    const payload = {
      name,
      tradeName: tradeName || name,
      document,
      stateRegistration,
      cityRegistration,
      phone,
      phone2,
      email,
      website,
      postalCode,
      address: fullAddress,
      number,
      neighborhood,
      city,
      state,
      country,
      logoUrl,
      primaryColor,
      secondaryColor,
      currency,
      timezone,
      language,
      docStartNumber,
      theme,
      sendCopyActive,
      copyPhones,
      status: editingCompany?.status || 'active',
      plan: editingCompany?.plan || 'pro',
      licenseType,
      isPartner: licenseType === 'partner',
      isInternalCompany: licenseType === 'internal',
      isChargesWaived: licenseType === 'partner' || licenseType === 'internal',
      adminUser: {
        name: adminName || 'Administrador',
        email: cleanAdminEmail || email,
        phone: adminPhone || phone,
        role: 'admin' as const
      }
    };

    const targetTenantId = editingCompany ? editingCompany.id : ('comp-' + Date.now());

    if (cleanAdminEmail) {
      let targetUid = foundUser?.email.toLowerCase() === cleanAdminEmail ? foundUser.uid : null;

      if (!targetUid) {
        try {
          const q = query(collection(db, 'users'), where('email', '==', cleanAdminEmail));
          const snap = await getDocs(q);

          if (snap.empty) {
            onShowNotification(
              'Este usuário ainda não possui uma conta de acesso. Crie ou convide o usuário antes de vinculá-lo como administrador.',
              'error'
            );
            return;
          }
          targetUid = snap.docs[0].id;
          const uData = snap.docs[0].data();
          setFoundUser({
            uid: targetUid,
            name: uData.name || adminName || 'Administrador',
            email: cleanAdminEmail
          });
        } catch (err) {
          onShowNotification('Erro ao verificar e-mail do administrador no Firestore.', 'error');
          return;
        }
      }

      const currentAdminUid = editingCompany?.adminId || editingCompany?.adminUid;
      if (currentAdminUid && currentAdminUid !== targetUid) {
        onShowNotification('Este tenant já possui administrador vinculado.', 'error');
        return;
      }

      const success = await executeAdminBindingAndSave(
        payload,
        targetTenantId,
        targetUid,
        cleanAdminEmail,
        adminName || 'Administrador',
        adminPhone || phone
      );

      if (!success) {
        return;
      }

      if (editingCompany) {
        onUpdateCompany({ ...editingCompany, ...payload, adminId: targetUid, adminUid: targetUid });
      } else {
        onAddCompany({ ...payload, adminId: targetUid, adminUid: targetUid });
      }

      setIsWizardOpen(false);
      return;
    }

    if (editingCompany) {
      onUpdateCompany({
        ...editingCompany,
        ...payload
      });
      onShowNotification(`Empresa "${name}" atualizada com sucesso!`, 'success');
    } else {
      onAddCompany(payload);
      onShowNotification(`Empresa "${name}" criada e configurada com sucesso!`, 'success');
    }

    setIsWizardOpen(false);
  };

  // Toggle Tenant Status (Active / Inactive / Archived)
  const handleToggleStatus = (comp: Company, newStatus: 'active' | 'inactive' | 'archived') => {
    const updated: Company = {
      ...comp,
      status: newStatus
    };
    onUpdateCompany(updated);
    const labels = { active: 'ativada', inactive: 'desativada', archived: 'arquivada' };
    onShowNotification(`Empresa "${comp.name}" foi ${labels[newStatus]} com sucesso.`, 'success');
  };

  // Filtered List of Companies
  const filteredCompanies = companies.filter((c) => {
    const currentStatus = c.status || 'active';
    if (statusFilter !== 'all' && currentStatus !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        (c.tradeName && c.tradeName.toLowerCase().includes(q)) ||
        c.document.includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.city && c.city.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Calculate Metrics
  const totalCount = companies.length;
  const activeCount = companies.filter((c) => (c.status || 'active') === 'active').length;
  const inactiveCount = companies.filter((c) => c.status === 'inactive').length;
  const archivedCount = companies.filter((c) => c.status === 'archived').length;

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 border border-sky-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-400 border border-sky-500/30">
                Multiempresa (Tenants)
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight mt-1">
              Central de Empresas
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Gerencie e cadastre múltiplas empresas independentes na plataforma com isolamento absoluto de dados, regras fiscais e usuários.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowBackupPanel(!showBackupPanel)}
              className="inline-flex items-center space-x-2 bg-slate-800/90 hover:bg-slate-700 text-slate-300 font-bold px-4 py-2.5 rounded-2xl text-xs border border-slate-700 transition-all cursor-pointer active:scale-95"
            >
              <Database className="w-4 h-4 text-sky-400" />
              <span>{showBackupPanel ? 'Ocultar Ferramentas' : 'Backup & Recovery'}</span>
            </button>

            <button
              onClick={handleOpenCreateWizard}
              className="inline-flex items-center space-x-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-black px-5 py-2.5 rounded-2xl text-xs shadow-lg shadow-sky-500/20 transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[3px]" />
              <span>Nova Empresa (Tenant)</span>
            </button>
          </div>
        </div>

        {/* METRICS STRIP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800/80">
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Total de Empresas</span>
            <span className="text-xl font-black text-white font-mono mt-0.5 block">{totalCount}</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">Ativas</span>
            <span className="text-xl font-black text-emerald-400 font-mono mt-0.5 block">{activeCount}</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">Inativas / Arquivadas</span>
            <span className="text-xl font-black text-amber-400 font-mono mt-0.5 block">{inactiveCount + archivedCount}</span>
          </div>

          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 block">Isolamento Multi-Tenant</span>
            <span className="text-xs font-black text-emerald-400 mt-1 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% Protegido
            </span>
          </div>
        </div>
      </div>

      {/* BACKUP & RECOVERY PANEL (EXPANDABLE) */}
      {showBackupPanel && (
        <div className="bg-slate-900/90 rounded-3xl border border-slate-800 p-5 space-y-4 shadow-xl">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-800">
            <Database className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Centro de Backup e Restauração de Dados</h3>
              <p className="text-[11px] text-slate-400">Varredura profunda de servidores Firestore e exportação de backups físicos JSON</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Cloud Varredura */}
            <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800 space-y-3">
              <h4 className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5 uppercase tracking-wide">
                <span>☁️ Varredura Profunda na Nuvem</span>
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Varra os servidores do Google Cloud para localizar tenants e recuperar empresas associadas.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {onDeepScanRecovery && (
                  <button
                    type="button"
                    disabled={isRecovering}
                    onClick={async () => {
                      if (confirm("Iniciar varredura em todos os bancos associados?")) {
                        try {
                          setIsRecovering(true);
                          await onDeepScanRecovery();
                        } finally {
                          setIsRecovering(false);
                        }
                      }
                    }}
                    className="inline-flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800 text-white font-bold px-3.5 py-2 rounded-xl text-[11px] shadow-sm transition-all cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRecovering ? 'animate-spin' : ''}`} />
                    <span>{isRecovering ? 'Varrendo...' : 'Varredura Automática'}</span>
                  </button>
                )}

                {onExportBackup && (
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="inline-flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-[11px] shadow-sm transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Backup JSON</span>
                  </button>
                )}
              </div>
            </div>

            {/* Physical JSON / CSV / Text Import */}
            <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800 space-y-3">
              <h4 className="text-xs font-extrabold text-cyan-400 flex items-center gap-1.5 uppercase tracking-wide">
                <FileSpreadsheet className="w-4 h-4" />
                <span>Importação Inteligente (JSON, CSV, V3)</span>
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Importe arquivos de backup do Gerenciador v3, planilhas CSV ou cole os dados diretamente.
              </p>

              {onImportBackup && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsImportStudioOpen(true)}
                    className="inline-flex items-center space-x-1.5 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-black px-4 py-2 rounded-xl text-[11px] shadow-md shadow-sky-500/20 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Estúdio de Importação / Colar Texto</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="inline-flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-3.5 py-2 rounded-xl text-[11px] border border-slate-700 transition-all cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>Carregar Arquivo (.json, .csv, .txt)</span>
                  </button>

                  <input
                    type="file"
                    ref={backupInputRef}
                    accept=".json,.csv,.tsv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async (event) => {
                        try {
                          const content = event.target?.result as string;
                          if (confirm(`Deseja importar e processar o arquivo "${file.name}"?`)) {
                            await onImportBackup(content);
                          }
                        } catch (err: any) {
                          onShowNotification(`Erro ao ler o arquivo: ${err.message || err}`, 'error');
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FILTER & SEARCH CONTROLS */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/80 p-4 rounded-2xl border border-slate-800/80">
        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `Todas (${totalCount})` },
            { id: 'active', label: `Ativas (${activeCount})` },
            { id: 'inactive', label: `Inativas (${inactiveCount})` },
            { id: 'archived', label: `Arquivadas (${archivedCount})` }
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStatusFilter(pill.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all duration-200 border ${
                statusFilter === pill.id
                  ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
          <input
            type="text"
            placeholder="Pesquisar por nome, CNPJ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-all"
          />
        </div>
      </div>

      {/* TENANT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCompanies.map((comp) => {
          const isActive = comp.id === activeCompanyId;
          const status = comp.status || 'active';

          return (
            <div
              key={comp.id}
              className={`bg-slate-900/90 rounded-2xl border p-5 transition-all duration-200 relative flex flex-col justify-between ${
                isActive
                  ? 'border-sky-400 ring-2 ring-sky-400/20 shadow-xl shadow-sky-500/10'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Active Badge */}
              {isActive && (
                <div className="absolute top-4 right-4 bg-sky-500 text-slate-950 font-black px-2.5 py-1 rounded-full text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-md">
                  <Check className="w-3 h-3 stroke-[3px]" />
                  Tenant Ativo
                </div>
              )}

              <div>
                {/* Logo & Identidade */}
                <div className="flex items-start gap-4">
                  <div className="w-20 h-10 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex items-center justify-center p-1 shrink-0">
                    <img
                      src={comp.logoUrl || DEFAULT_LOGO_BASE64}
                      alt={comp.name}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="space-y-1 min-w-0 pr-16">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-extrabold text-white text-sm truncate">{comp.name}</h4>
                      {status === 'active' && (
                        <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="Empresa Ativa" />
                      )}
                      {status === 'inactive' && (
                        <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Empresa Inativa" />
                      )}
                      {status === 'archived' && (
                        <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" title="Empresa Arquivada" />
                      )}
                      {(comp.isPartner || comp.licenseType === 'partner') && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1 shrink-0">
                          <ShieldCheck className="w-3 h-3 text-purple-400" /> Parceiro
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-sky-400 font-mono font-bold">CNPJ: {comp.document}</p>
                    {comp.tradeName && comp.tradeName !== comp.name && (
                      <p className="text-[10px] text-slate-400 truncate">Fantasia: {comp.tradeName}</p>
                    )}
                    <p className="text-[10px] text-slate-400 truncate">{comp.address}</p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {comp.phone} • {comp.email}
                    </p>
                  </div>
                </div>

                {/* Info Pills Strip */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-800/80 text-[10px]">
                  <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block font-semibold uppercase text-[8px]">Plano</span>
                    <span className="text-white font-extrabold uppercase">{comp.plan || 'Pro'}</span>
                  </div>

                  <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block font-semibold uppercase text-[8px]">Espaço Em Uso</span>
                    <span className="text-sky-400 font-extrabold font-mono">{comp.storageUsedMB || 1.2} MB</span>
                  </div>

                  <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block font-semibold uppercase text-[8px]">Admin do Tenant</span>
                    <span className="text-slate-300 font-bold truncate block">{comp.adminUser?.name || 'Administrador'}</span>
                  </div>
                </div>
              </div>

              {/* ACTION BUTTONS FOOTER */}
              <div className="mt-5 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                {!isActive ? (
                  <button
                    onClick={() => onActiveCompanyChange(comp.id)}
                    className="px-3 py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer active:scale-95"
                  >
                    Selecionar Tenant
                  </button>
                ) : (
                  <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Sessão Ativa
                  </span>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEditWizard(comp)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Editar Dados e Configurações"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      setTargetCompanyForMigration(comp);
                      setIsMigrationOpen(true);
                    }}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Importar / Migrar Dados de Outra Empresa"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setSelectedAuditTenant(comp)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 text-indigo-400 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Logs de Auditoria e Saúde"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>

                  {/* Toggle Status Actions */}
                  {status === 'active' && (
                    <button
                      onClick={() => handleToggleStatus(comp, 'inactive')}
                      className="p-2 bg-slate-800 hover:bg-amber-500/20 text-amber-400 rounded-xl border border-slate-700 transition-all cursor-pointer"
                      title="Desativar Empresa"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {status !== 'active' && (
                    <button
                      onClick={() => handleToggleStatus(comp, 'active')}
                      className="p-2 bg-slate-800 hover:bg-emerald-500/20 text-emerald-400 rounded-xl border border-slate-700 transition-all cursor-pointer"
                      title="Ativar Empresa"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => setCompanyToDelete(comp.id)}
                    className="p-2 bg-slate-800 hover:bg-rose-500/20 text-rose-400 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    title="Excluir Tenant"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* MULTI-STEP WIZARD MODAL (CADASTRO E CONFIGURAÇÃO) */}
      {isWizardOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-5 my-8">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                  {editingCompany ? 'Edição de Tenant' : 'Assistente de Configuração Inicial'}
                </span>
                <h3 className="text-lg font-black text-white">
                  {editingCompany ? editingCompany.name : 'Cadastrar Nova Empresa (Tenant)'}
                </h3>
              </div>
              <button
                onClick={() => setIsWizardOpen(false)}
                className="p-2 bg-slate-800 text-slate-400 hover:text-white rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Indicators */}
            <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-black uppercase">
              <div className={`p-2 rounded-xl border ${wizardStep === 1 ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>
                1. Identificação
              </div>
              <div className={`p-2 rounded-xl border ${wizardStep === 2 ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>
                2. Endereço
              </div>
              <div className={`p-2 rounded-xl border ${wizardStep === 3 ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>
                3. Marca & Cores
              </div>
              <div className={`p-2 rounded-xl border ${wizardStep === 4 ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-slate-950 border-slate-800 text-slate-500'}`}>
                4. Administrador
              </div>
            </div>

            <form onSubmit={handleSubmitTenant} className="space-y-4">
              {/* STEP 1: IDENTIFICAÇÃO */}
              {wizardStep === 1 && (
                <div className="space-y-3">
                  <div className="sm:col-span-2 bg-purple-950/30 border border-purple-800/40 rounded-xl p-3 space-y-1.5">
                    <label className="block text-[10px] font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400" /> Categoria de Licença / Empresa Parceira
                    </label>
                    <select
                      value={licenseType}
                      onChange={(e) => setLicenseType(e.target.value as LicenseType)}
                      className="w-full bg-slate-950 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                    >
                      <option value="commercial">Empresa Comercial Standard (Cobrança Ativa)</option>
                      <option value="partner">Empresa Parceira Credenciada (Isenção Total & Desbloqueio Permanente)</option>
                      <option value="internal">Empresa Interna / Matriz NexusTech (Isenção Total)</option>
                      <option value="trial">Empresa em Degustação / Trial</option>
                    </select>
                    {licenseType === 'partner' && (
                      <p className="text-[11px] text-purple-300 font-medium">
                        ✨ <strong>Empresa Parceira:</strong> Possui isenção permanente de cobrança, acesso a todas as ferramentas do NexusTechOS e imunidade contra travamento por expiração.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Razão Social / Nome Oficial <span className="text-sky-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex: Refrigeração Karuzo Ltda"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Nome Fantasia
                      </label>
                      <input
                        type="text"
                        value={tradeName}
                        onChange={(e) => setTradeName(e.target.value)}
                        placeholder="Ex: Karuzo Refrigeração"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        CNPJ / CPF <span className="text-sky-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={document}
                        onChange={(e) => setDocument(formatCPFCNPJ(e.target.value))}
                        placeholder="00.000.000/0001-00"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Inscrição Estadual (IE)
                      </label>
                      <input
                        type="text"
                        value={stateRegistration}
                        onChange={(e) => setStateRegistration(e.target.value)}
                        placeholder="Isento ou código IE"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Inscrição Municipal (IM)
                      </label>
                      <input
                        type="text"
                        value={cityRegistration}
                        onChange={(e) => setCityRegistration(e.target.value)}
                        placeholder="Código IM municipal"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Telefone Principal <span className="text-sky-400">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(formatBRPhone(e.target.value))}
                        placeholder="+55 (11) 99999-9999"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        E-mail Comercial <span className="text-sky-400">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="contato@empresa.com"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: ENDEREÇO */}
              {wizardStep === 2 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        CEP
                      </label>
                      <input
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="00000-000"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Rua / Logradouro <span className="text-sky-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Av. Paulista"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Número
                      </label>
                      <input
                        type="text"
                        value={number}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="1000"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="Centro"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Cidade
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="São Paulo"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Estado (UF)
                      </label>
                      <input
                        type="text"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="SP"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: MARCA & CORES */}
              {wizardStep === 3 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 bg-slate-950 p-3 rounded-2xl border border-slate-800">
                    <div className="w-24 h-12 bg-slate-900 rounded-xl overflow-hidden p-1 flex items-center justify-center border border-slate-800">
                      <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-sky-500/20 text-sky-400 border border-sky-500/30 rounded-xl text-xs font-bold"
                      >
                        Upload de Logo (70x35mm)
                      </button>
                      <input type="file" ref={fileInputRef} onChange={handleLogoUpload} accept="image/*" className="hidden" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Cor Primária</label>
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-full h-9 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Cor Secundária</label>
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="w-full h-9 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: ADMINISTRADOR */}
              {wizardStep === 4 && (
                <div className="space-y-4">
                  <div className="bg-sky-500/10 border border-sky-500/20 rounded-2xl p-3 text-xs text-sky-300">
                    Vincule uma conta de acesso já existente ao tenant como Administrador Principal.
                  </div>

                  {/* Bound Admin Status Card */}
                  {boundAdminInfo && (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3 text-xs space-y-1">
                      <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        Administrador Vinculado ao Tenant
                      </div>
                      <div className="text-slate-300">
                        <span className="font-semibold text-white">{boundAdminInfo.name}</span> ({boundAdminInfo.email})
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        UID: {boundAdminInfo.uid} | Status: {boundAdminInfo.status}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      E-mail do Administrador (Usuário Existente)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => {
                          setAdminEmail(e.target.value);
                          setAdminLookupStatus('idle');
                          setAdminLookupError(null);
                          setFoundUser(null);
                          setAlreadyBoundWarning(null);
                        }}
                        placeholder="admin@empresa.com"
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                      />
                      <button
                        type="button"
                        onClick={handleSearchExistingUser}
                        disabled={isSearchingUser || !adminEmail.trim()}
                        className="px-3 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                      >
                        {isSearchingUser ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        Verificar Usuário
                      </button>
                    </div>
                  </div>

                  {/* Search Result Feedback */}
                  {adminLookupStatus === 'not_found' && adminLookupError && (
                    <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-3 text-xs text-rose-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>{adminLookupError}</div>
                    </div>
                  )}

                  {adminLookupStatus === 'found' && foundUser && (
                    <div className="bg-sky-500/10 border border-sky-500/30 rounded-2xl p-3 text-xs text-sky-200 space-y-1">
                      <div className="font-bold text-sky-400 flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-sky-400" />
                        Conta Encontrada no Sistema
                      </div>
                      <div className="text-white font-semibold">
                        {foundUser.name} <span className="text-slate-400 font-normal">({foundUser.email})</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        UID: {foundUser.uid}
                      </div>
                    </div>
                  )}

                  {alreadyBoundWarning && (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 text-xs text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>{alreadyBoundWarning}</div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Nome de Exibição do Administrador
                    </label>
                    <input
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Ex: Leandro Karuzo"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Telefone de Contato
                    </label>
                    <input
                      type="text"
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(formatBRPhone(e.target.value))}
                      placeholder="(11) 99999-9999"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              )}

              {/* Wizard Nav Controls */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                {wizardStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => (s - 1) as any)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold"
                  >
                    Anterior
                  </button>
                ) : (
                  <div />
                )}

                {wizardStep < 4 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => (s + 1) as any)}
                    className="px-5 py-2 bg-sky-500 text-slate-950 font-black rounded-xl text-xs"
                  >
                    Próximo Passo
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-sky-500 to-cyan-400 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-sky-500/20"
                  >
                    Concluir e Salvar Empresa
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MIGRATION / IMPORT ASSISTANT MODAL */}
      {isMigrationOpen && targetCompanyForMigration && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-cyan-400">Assistente de Migração</span>
                <h3 className="text-sm font-black text-white">Importar Dados para {targetCompanyForMigration.name}</h3>
              </div>
              <button onClick={() => setIsMigrationOpen(false)} className="p-1.5 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Empresa de Origem</label>
                <select
                  value={sourceCompanyId}
                  onChange={(e) => setSourceCompanyId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="">Selecione uma empresa...</option>
                  {companies
                    .filter((c) => c.id !== targetCompanyForMigration.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.document})
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1.5 pt-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Escopo da Importação</span>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={importScope.clients}
                    onChange={(e) => setImportScope((s) => ({ ...s, clients: e.target.checked }))}
                    className="rounded bg-slate-950 border-slate-800 text-sky-500"
                  />
                  <span>Somente Clientes</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={importScope.equipment}
                    onChange={(e) => setImportScope((s) => ({ ...s, equipment: e.target.checked }))}
                    className="rounded bg-slate-950 border-slate-800 text-sky-500"
                  />
                  <span>Somente Equipamentos & Peças</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={importScope.settings}
                    onChange={(e) => setImportScope((s) => ({ ...s, settings: e.target.checked }))}
                    className="rounded bg-slate-950 border-slate-800 text-sky-500"
                  />
                  <span>Somente Configurações</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button onClick={() => setIsMigrationOpen(false)} className="px-3.5 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl">
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (!sourceCompanyId) {
                    onShowNotification('Selecione uma empresa de origem.', 'error');
                    return;
                  }

                  const srcClients = (clients || []).filter(c => c.companyId === sourceCompanyId || !c.companyId);
                  const srcReceipts = (receipts || []).filter(r => r.companyId === sourceCompanyId);

                  let clientsMigrated = 0;
                  let receiptsMigrated = 0;

                  if (importScope.clients && onAddClient) {
                    srcClients.forEach(c => {
                      onAddClient({
                        ...c,
                        id: 'cli-' + Math.random().toString(36).substring(2, 9),
                        companyId: targetCompanyForMigration.id,
                        createdAt: new Date().toISOString()
                      });
                      clientsMigrated++;
                    });
                  }

                  if (importScope.equipment && onAddReceipt) {
                    srcReceipts.forEach(r => {
                      onAddReceipt({
                        ...r,
                        id: 'rec-' + Math.random().toString(36).substring(2, 9),
                        companyId: targetCompanyForMigration.id,
                        receiptNumber: String(Math.floor(1000 + Math.random() * 9000)),
                        createdAt: new Date().toISOString()
                      });
                      receiptsMigrated++;
                    });
                  }

                  onShowNotification(`Migração concluída com sucesso! ${clientsMigrated} clientes e ${receiptsMigrated} recibos/OS clonados para ${targetCompanyForMigration.name}.`, 'success');
                  setIsMigrationOpen(false);
                }}
                className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black rounded-xl transition-all cursor-pointer"
              >
                Executar Migração
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT STUDIO & DATA PASTE MODAL */}
      {isImportStudioOpen && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-sky-500/10 border border-sky-500/20 rounded-2xl text-sky-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">Gerenciador v3 & Importação Universal</span>
                  <h3 className="text-sm font-black text-white">Estúdio de Importação de Dados</h3>
                </div>
              </div>
              <button onClick={() => setIsImportStudioOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Cole abaixo o texto copiado de backups do <strong className="text-sky-300">Gerenciador de Recibos v3</strong>, dados em formato <strong className="text-cyan-300">JSON</strong>, tabelas de planilhas <strong className="text-emerald-300">CSV/Excel</strong>, ou selecione um arquivo do computador. O sistema mapeia automaticamente empresas, clientes, recibos e peças.
            </p>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wide">
                  Conteúdo do Backup / Dados Pastados
                </label>
                <button
                  type="button"
                  onClick={() => importStudioFileInputRef.current?.click()}
                  className="text-xs text-cyan-400 hover:text-cyan-300 font-bold flex items-center space-x-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Carregar de arquivo...</span>
                </button>
                <input
                  type="file"
                  ref={importStudioFileInputRef}
                  accept=".json,.csv,.tsv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                      setImportRawText(evt.target?.result as string || '');
                    };
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <textarea
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder='Cole aqui seu JSON, CSV ou texto de backup do Gerenciador de Recibos v3...&#10;Exemplo JSON: { "clientes": [...], "recibos": [...] }&#10;Exemplo CSV: nome;telefone;documento;endereco'
                className="w-full h-44 bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500 transition-all resize-none"
              />

              {/* Real-time Detection Preview */}
              {importRawText.trim().length > 0 && (() => {
                const parsed = parseRawImportData(importRawText);
                const hasData = parsed.companies.length > 0 || parsed.clients.length > 0 || parsed.receipts.length > 0 || parsed.spare_parts.length > 0 || parsed.employees.length > 0;
                return (
                  <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2">
                    <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
                      {hasData ? '✅ Itens Detectados pelo Importador:' : '⚠️ Aguardando formato de dados reconhecível...'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-xl font-bold">
                        🏢 {parsed.companies.length} Empresas
                      </span>
                      <span className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 rounded-xl font-bold">
                        👥 {parsed.clients.length} Clientes
                      </span>
                      <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl font-bold">
                        🧾 {parsed.receipts.length} Recibos / OS
                      </span>
                      <span className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl font-bold">
                        🔧 {parsed.spare_parts.length} Peças
                      </span>
                      <span className="px-2.5 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-xl font-bold">
                        👷 {parsed.employees.length} Funcionários
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsImportStudioOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!importRawText.trim() || isProcessingImport}
                onClick={async () => {
                  if (!onImportBackup) return;
                  try {
                    setIsProcessingImport(true);
                    await onImportBackup(importRawText);
                    setImportRawText('');
                    setIsImportStudioOpen(false);
                  } catch (err: any) {
                    onShowNotification(`Falha ao importar: ${err.message || err}`, 'error');
                  } finally {
                    setIsProcessingImport(false);
                  }
                }}
                className="px-5 py-2.5 bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-black rounded-xl text-xs shadow-lg shadow-sky-500/20 disabled:opacity-50 transition-all cursor-pointer flex items-center space-x-1.5"
              >
                {isProcessingImport ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processando Importação...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirmar e Processar Importação</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOGS MODAL */}
      {selectedAuditTenant && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-indigo-400">Auditoria do Tenant</span>
                <h3 className="text-sm font-black text-white">{selectedAuditTenant.name}</h3>
              </div>
              <button onClick={() => setSelectedAuditTenant(null)} className="p-1.5 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {(selectedAuditTenant.auditLogs || []).length > 0 ? (
                selectedAuditTenant.auditLogs?.map((log) => (
                  <div key={log.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-400 font-mono text-[9px]">
                      <span>{new Date(log.timestamp).toLocaleString('pt-BR')}</span>
                      <span className="text-sky-400 font-bold">{log.user}</span>
                    </div>
                    <div className="font-bold text-white">{log.action}</div>
                    <div className="text-slate-400 text-[11px]">{log.details}</div>
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-500">Nenhum evento registrado no log do tenant.</div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedAuditTenant(null)} className="px-4 py-2 bg-slate-800 text-white text-xs font-bold rounded-xl">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {companyToDelete && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-3 text-rose-500">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-xs font-black text-white uppercase tracking-wider">Confirmar Exclusão</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Deseja realmente excluir este Tenant? Todos os acessos dessa empresa serão encerrados.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCompanyToDelete(null)}
                className="px-3.5 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCompany(companyToDelete);
                  onShowNotification('Empresa removida com sucesso.', 'success');
                  setCompanyToDelete(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs"
              >
                Excluir Tenant
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
