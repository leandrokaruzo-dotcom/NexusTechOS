import { useState, useEffect } from 'react';
import { Company, Client, Receipt, MessageAPIConfig, SendingLog, Employee, SparePart, Transaction, TechnicalVisit, RealCase } from '../types';
import { 
  getStoredCompanies, saveCompanies, 
  getStoredClients, saveClients, 
  getStoredReceipts, saveReceipts, 
  getStoredAPIConfig, saveAPIConfig, 
  getStoredSendingLogs, saveSendingLogs, 
  getActiveCompanyId, setActiveCompanyId,
  getStoredEmployees, saveEmployees,
  sendTechnicianVisitAlertAPI,
  getStoredSpareParts, saveSpareParts,
  getStoredTransactions, saveTransactions,
  playNotificationChime,
  getStoredTechnicalVisits, saveTechnicalVisits,
  getStoredRealCases, saveRealCases,
  getStoredSuperAdminLastEnv, saveSuperAdminLastEnv,
  getStoredSuperAdminLastPlatform, saveSuperAdminLastPlatform,
  getStoredSuperAdminLastTenant, saveSuperAdminLastTenant,
  getStoredSuperAdminAutoEnter, saveSuperAdminAutoEnter,
  runTenantDataMigration, runFirestoreGlobalToTenantMigration
} from '../utils';

import { 
  db as defaultDb, 
  candidateDbs, 
  setDbInstance,
  activeConfig,
  onAuthChange,
  initCandidateDbs
} from '../firebase';

import { ClientService } from '../services/ClientService';
import { CompanyService } from '../services/CompanyService';
import { EmployeeService } from '../services/EmployeeService';
import { ReceiptService } from '../services/ReceiptService';
import { CashFlowService } from '../services/CashFlowService';
import { TechnicalVisitService } from '../services/TechnicalVisitService';
import { PartsService } from '../services/PartsService';
import { SettingsService } from '../services/SettingsService';
import { RealCaseService } from '../services/RealCaseService';

import { useClients } from './useClients';
import { useCompanies } from './useCompanies';
import { useReceipts } from './useReceipts';
import { useEmployees } from './useEmployees';
import { useCashFlow } from './useCashFlow';
import { useTechnicalVisits } from './useTechnicalVisits';
import { useParts } from './useParts';
import { useRealCases } from './useRealCases';

import { detectDeviceInfo, normalizeImportedCompanies, normalizeImportedClients, normalizeImportedReceipts, normalizeImportedEmployees, normalizeImportedLogs, normalizeImportedSpareParts, normalizeImportedTransactions, normalizeImportedTechnicalVisits, parseRawImportData } from '../helpers/appHelpers';
import { CURRENT_APP_VERSION } from '../utils/changelog';

export function useAppState() {
  // Navigation & Shell Views
  const [currentView, setCurrentView] = useState('saas_companies');
  const [selectedTechnicalModel, setSelectedTechnicalModel] = useState<string | null>(null);
  const [pendingTechnicalDiagnosis, setPendingTechnicalDiagnosis] = useState<{ equipment: string; defect: string; diagnosis: string } | null>(null);

  // Platform Core vs Tenant Environment States (Fase 63 & BUILD 1.0.0-005)
  const [viewMode, setViewMode] = useState<'platform_core' | 'tenant'>(() => {
    const role = localStorage.getItem('multirecibo_user_role');
    if (role === 'admin' || role === 'employee' || role === 'client' || role === 'tenant_admin' || role === 'manager' || role === 'technician' || role === 'attendant') {
      return 'tenant';
    }
    // SUPER_ADMIN last environment auto-enter logic
    const autoEnter = getStoredSuperAdminAutoEnter();
    const lastEnv = getStoredSuperAdminLastEnv();
    if (autoEnter && lastEnv) {
      if (lastEnv.viewMode === 'tenant' && lastEnv.tenantId) {
        const storedCompanies = getStoredCompanies();
        if (storedCompanies.some(c => c.id === lastEnv.tenantId)) {
          return 'tenant';
        }
      } else if (lastEnv.viewMode === 'platform_core') {
        return 'platform_core';
      }
    }
    return 'platform_core';
  });

  const [showEnvironmentSelector, setShowEnvironmentSelector] = useState<boolean>(() => {
    const role = localStorage.getItem('multirecibo_user_role');
    if (role !== 'super_admin' && role !== null && role !== '') return false;

    const autoEnter = getStoredSuperAdminAutoEnter();
    const lastEnv = getStoredSuperAdminLastEnv();

    if (!autoEnter || !lastEnv) return true;

    if (lastEnv.viewMode === 'tenant' && lastEnv.tenantId) {
      const storedCompanies = getStoredCompanies();
      if (!storedCompanies.some(c => c.id === lastEnv.tenantId)) {
        return true; // Revoked or deleted company -> force selection
      }
    }
    return false;
  });

  const [isSupportMode, setIsSupportMode] = useState<boolean>(false);
  const [supportTenantId, setSupportTenantId] = useState<string | null>(null);

  // Legacy Redirect States & Effects
  const [isLegacyRedirect, setIsLegacyRedirect] = useState<boolean>(false);
  const [redirectUrl, setRedirectUrl] = useState<string>('https://remix-remix-remix-recibos-mu-90488444487.us-east1.run.app');
  const [redirectCountdown, setRedirectCountdown] = useState<number>(4);

  const [activeDb, setActiveDb] = useState(defaultDb);
  const db = activeDb;

  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('multirecibo_dark_mode') === 'true';
  });

  // Custom Toast Notification State
  const [notification, setNotification] = useState<{
    message: string;
    type: 'success' | 'error';
  } | null>(null);

  // Custom Toast showNotification trigger
  const showNotification = (message: string, type: 'success' | 'error') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((curr) => {
        if (curr?.message === message) return null;
        return curr;
      });
    }, 4500);
  };

  // Storage State Buffers
  const [apiConfig, setApiConfig] = useState<MessageAPIConfig | null>(() => getStoredAPIConfig());
  const [logs, setLogs] = useState<SendingLog[]>(() => getStoredSendingLogs());

  const {
    companies,
    setCompanies,
    activeCompanyId,
    setActiveCompanyIdState,
    handleAddCompany,
    handleUpdateCompany,
    handleDeleteCompany,
    handleActiveCompanyChange,
  } = useCompanies({ db, showNotification });

  // Run initial data migration from legacy global keys to activeCompanyId keys once
  useEffect(() => {
    runTenantDataMigration();
  }, []);

  const {
    spareParts,
    setSpareParts,
    handleAddSparePart,
    handleUpdateSparePart,
    handleDeleteSparePart,
  } = useParts({ db, activeCompanyId });

  const {
    transactions,
    setTransactions,
    financePassword,
    setFinancePassword,
    isFinanceUnlocked,
    setIsFinanceUnlocked,
    passwordAttempt,
    setPasswordAttempt,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleLockFinance,
    handleUnlockFinance,
  } = useCashFlow({ db, activeCompanyId, showNotification, setCurrentView });

  const {
    realCases,
    setRealCases,
    handleAddRealCase,
    handleUpdateRealCase,
    handleDeleteRealCase,
  } = useRealCases({ db, activeCompanyId });

  const {
    receipts,
    setReceipts,
    editingReceipt,
    setEditingReceipt,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleRestoreReceipt,
    handlePermanentDeleteReceipt,
    handleUpdateReceiptStatus,
    handleConvertBudgetToReceipt,
  } = useReceipts({ db, activeCompanyId, spareParts, setSpareParts, showNotification, setCurrentView, transactions, onAddTransaction: handleAddTransaction, onAddRealCase: handleAddRealCase });

  const {
    clients,
    setClients,
    handleAddClient,
    handleUpdateClient,
    handleDeleteClient,
    handleRestoreClient,
    handlePermanentDeleteClient,
  } = useClients({ db, activeCompanyId, receipts, setReceipts, showNotification });

  const {
    employees,
    setEmployees,
    userRole,
    setUserRole,
    handleUserRoleChange,
    loggedEmployeeId,
    setLoggedEmployeeId,
    handleLoggedEmployeeIdChange,
    handleAddEmployee,
    handleUpdateEmployee,
    handleDeleteEmployee,
    handleLinkDeviceToEmployee,
    handleUnlinkDeviceForEmployee,
  } = useEmployees({ db, activeCompanyId, showNotification, setCurrentView });

  const {
    technicalVisits,
    setTechnicalVisits,
    handleAddTechnicalVisit,
    handleUpdateTechnicalVisit,
    handleDeleteTechnicalVisit,
    handleRestoreTechnicalVisit,
    handlePermanentDeleteTechnicalVisit,
  } = useTechnicalVisits({
    db,
    apiConfig,
    employees,
    clients,
    companies,
    activeCompanyId,
    showNotification,
  });

  // Scan & Recovery logs state
  const [scanResults, setScanResults] = useState<any[]>([]);

  // PWA Installation States
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPWAInstallBanner, setShowPWAInstallBanner] = useState<boolean>(true);
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [showInstallInstructionsModal, setShowInstallInstructionsModal] = useState<boolean>(false);

  // Changelog & Updates States
  const [showChangelogModal, setShowChangelogModal] = useState<boolean>(false);

  // Beautiful Floating Alert for New Budgets
  const [newBudgetAlert, setNewBudgetAlert] = useState<{
    id: string;
    receiptNumber: string;
    clientName: string;
    clientAddress: string;
    equipment?: string;
    defect?: string;
    amount: number;
  } | null>(null);
  const [alertCopied, setAlertCopied] = useState(false);

  // Beautiful Floating Alert for New Technical Visits
  const [newTechnicalVisitAlert, setNewTechnicalVisitAlert] = useState<{
    id: string;
    clientName: string;
    clientAddress: string;
    clientPhone: string;
    date: string;
    timePeriod: string;
    scheduledTime?: string;
    equipment?: string;
    defect?: string;
    fee?: number;
    observations?: string;
    technicianName: string;
    technicianPhone: string;
  } | null>(null);
  const [alertVisitCopied, setAlertVisitCopied] = useState(false);

  // Real-time synchronization state
  const [isSyncing, setIsSyncing] = useState(true);
  const [cloudConnectionStatus, setCloudConnectionStatus] = useState<'syncing' | 'online' | 'offline'>('syncing');

  // Legacy Routing Check & Setup
  useEffect(() => {
    const hostname = window.location.hostname;
    if (hostname.includes('remix-remix-remix-remix-gerenciador-de-recibos-mu-90488444487')) {
      setIsLegacyRedirect(true);
      
      const fetchAppRouting = async () => {
        try {
          const docSnap = await SettingsService.getAppRouting(db);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data && data.activeProductionUrl && !data.activeProductionUrl.includes('remix-remix-remix-remix-gerenciador-de-recibos-mu-90488444487')) {
              setRedirectUrl(data.activeProductionUrl);
            }
          }
        } catch (e) {
          console.error("Error reading dynamic app_routing setting:", e);
        }
      };
      fetchAppRouting();
    } else {
      const registerCurrentUrl = async () => {
        try {
          const currentOrigin = window.location.origin;
          if (currentOrigin && 
              !currentOrigin.includes('localhost') && 
              !currentOrigin.includes('127.0.0.1') && 
              !currentOrigin.includes('ais-dev') && 
              !currentOrigin.includes('remix-remix-remix-remix-gerenciador-de-recibos-mu-90488444487')) {
            await SettingsService.setAppRouting(db, {
              activeProductionUrl: currentOrigin,
              updatedAt: new Date().toISOString()
            });
            console.log("Successfully registered current origin as active routing destination:", currentOrigin);
          }
        } catch (err) {
          console.warn("Could not register active production URL:", err);
        }
      };
      
      const timer = setTimeout(() => {
        registerCurrentUrl();
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [db]);

  // Countdown timer for automatic redirect
  useEffect(() => {
    if (!isLegacyRedirect) return;
    
    if (redirectCountdown <= 0) {
      window.location.replace(redirectUrl);
      return;
    }
    
    const interval = setInterval(() => {
      setRedirectCountdown(prev => prev - 1);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [isLegacyRedirect, redirectCountdown, redirectUrl]);

  // Dark mode side effect
  useEffect(() => {
    localStorage.setItem('multirecibo_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'only light';
    }
  }, [darkMode]);

  // Global keyboard shortcuts (Ctrl+K or Cmd+K to focus search, Esc to blur)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('global-search-input');
        if (searchInput) {
          searchInput.focus();
        }
      }
      if (e.key === 'Escape') {
        const searchInput = document.getElementById('global-search-input');
        if (searchInput && document.activeElement === searchInput) {
          searchInput.blur();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto-sync SUPER_ADMIN last environment selection to persistence
  useEffect(() => {
    if (userRole === 'super_admin') {
      if (viewMode === 'tenant' && activeCompanyId) {
        saveSuperAdminLastEnv({ viewMode: 'tenant', tenantId: activeCompanyId });
      } else if (viewMode === 'platform_core') {
        saveSuperAdminLastEnv({ viewMode: 'platform_core' });
      }
    }
  }, [userRole, viewMode, activeCompanyId]);

  // Enforce SUPER_ADMIN vs common user environment restrictions
  useEffect(() => {
    if (userRole !== 'super_admin') {
      if (viewMode === 'platform_core') {
        setViewMode('tenant');
        setCurrentView('dashboard');
      }
      if (showEnvironmentSelector) {
        setShowEnvironmentSelector(false);
      }
    }
  }, [userRole, viewMode, showEnvironmentSelector]);

  // Enforce employee / technician / attendant navigation restriction
  useEffect(() => {
    if ((userRole === 'employee' || userRole === 'technician') && 
        currentView !== 'clients' && 
        currentView !== 'budgets' && 
        currentView !== 'technical_visits' && 
        currentView !== 'label_generator' && 
        currentView !== 'appliance_expert' &&
        currentView !== 'spare_parts') {
      setCurrentView('clients');
    } else if (userRole === 'attendant' &&
        currentView !== 'clients' &&
        currentView !== 'technical_visits' &&
        currentView !== 'budgets' &&
        currentView !== 'receipts' &&
        currentView !== 'label_generator') {
      setCurrentView('clients');
    }
  }, [userRole, currentView]);

  const handleSwitchEnvironment = () => {
    if (userRole === 'super_admin') {
      setShowEnvironmentSelector(true);
    } else {
      showNotification('Apenas o perfil Super Administrador pode alternar ambientes.', 'error');
    }
  };

  // Changelog modal popup trigger on updated app version
  useEffect(() => {
    const lastViewedVersion = localStorage.getItem('multirecibo_viewed_version');
    if (lastViewedVersion !== CURRENT_APP_VERSION) {
      const timer = setTimeout(() => {
        setShowChangelogModal(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  // PWA standalone state detection and standard install event hooks
  useEffect(() => {
    const isRunningStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                               (window.navigator as any).standalone === true;
    setIsStandalone(isRunningStandalone);

    const userAgent = window.navigator.userAgent || '';
    const isIosDevice = /iphone|ipad|ipod/i.test(userAgent);
    setIsIOS(isIosDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      console.log('pwa beforeinstallprompt capturado com sucesso.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  // Firebase Auth sync -> ensure user employee document exists
  useEffect(() => {
    const unsub = onAuthChange(async (user) => {
      if (user && db && activeCompanyId) {
        try {
          const empDocSnap = await EmployeeService.getEmployee(db, activeCompanyId, user.uid);
          if (!empDocSnap.exists()) {
            const isEmailAdmin = user.email === 'admin@mmeletrorefrigeracao.com.br' || user.email === 'marcelo@mmeletrorefrigeracao.com.br';
            const emailMatch = employees.find(e => e.email?.toLowerCase() === user.email?.toLowerCase());
            
            const newEmpData: Partial<Employee> = {
              id: user.uid,
              name: user.displayName || emailMatch?.name || (user.email ? user.email.split('@')[0] : 'Usuário Autenticado'),
              email: user.email || '',
              phone: user.phoneNumber || emailMatch?.phone || '',
              role: emailMatch?.role || 'Administrador de Refrigeração',
              companyId: activeCompanyId,
              accessRole: isEmailAdmin ? 'admin' : 'employee',
              createdAt: new Date().toISOString()
            };
            
            await EmployeeService.add(db, activeCompanyId, newEmpData as Employee);
            console.log("Criado documento de funcionário/admin automático para usuário autenticado:", user.uid);
            
            setEmployees(prev => {
              if (!prev.some(e => e.id === user.uid)) {
                const updated = [...prev, newEmpData as any];
                saveEmployees(updated, activeCompanyId);
                return updated;
              }
              return prev;
            });
          } else {
            const data = empDocSnap.data() as Employee;
            setEmployees(prev => {
              if (!prev.some(e => e.id === user.uid)) {
                const updated = [...prev, data];
                saveEmployees(updated, activeCompanyId);
                return updated;
              }
              return prev;
            });
          }
        } catch (err) {
          console.error("Erro ao garantir documento de funcionário admin para o auth:", err);
        }
      }
    });
    return () => unsub();
  }, [employees.length, activeCompanyId, db]);

  // Auto clean trash bin scheduler (expired deleted documents > 30 days old)
  useEffect(() => {
    if (!activeCompanyId) return;
    if (receipts.length === 0 && technicalVisits.length === 0 && clients.length === 0) return;
    
    const now = new Date();
    const cleanExpiredTrash = async () => {
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      
      const expiredReceipts = receipts.filter(r => r.deleted && r.deletedAt && (now.getTime() - new Date(r.deletedAt).getTime() > thirtyDaysMs));
      for (const r of expiredReceipts) {
        try {
          await ReceiptService.delete(db, activeCompanyId, r.id);
          console.log(`Auto-cleaned expired receipt ${r.receiptNumber} from Trash Bin`);
        } catch (e) {
          console.error(e);
        }
      }

      const expiredVisits = technicalVisits.filter(v => v.deleted && v.deletedAt && (now.getTime() - new Date(v.deletedAt).getTime() > thirtyDaysMs));
      for (const v of expiredVisits) {
        try {
          await TechnicalVisitService.permanentDelete(db, activeCompanyId, v.id);
          console.log(`Auto-cleaned expired visit ${v.id} from Trash Bin`);
        } catch (e) {
          console.error(e);
        }
      }

      const expiredClients = clients.filter(c => c.deleted && c.deletedAt && (now.getTime() - new Date(c.deletedAt).getTime() > thirtyDaysMs));
      for (const c of expiredClients) {
        try {
          await ClientService.permanentDelete(db, activeCompanyId, c.id);
          console.log(`Auto-cleaned expired client ${c.name} from Trash Bin`);
        } catch (e) {
          console.error(e);
        }
      }
    };

    const timer = setTimeout(() => {
      cleanExpiredTrash().catch(err => console.error("Error auto-cleaning trash:", err));
    }, 10000);

    return () => clearTimeout(timer);
  }, [receipts, technicalVisits, clients, db, activeCompanyId]);

  // Title, Favicon & Manifest sync based on selected company metadata
  useEffect(() => {
    const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];
    const logo = (activeCompany && activeCompany.logoUrl) || "/logo.jpg";
    const appName = "EletroRefrigeração";
    const shortName = "EletroRefrigeração";

    document.title = appName;

    let appleTitleMeta: HTMLMetaElement | null = document.querySelector("meta[name='apple-mobile-web-app-title']");
    if (!appleTitleMeta) {
      appleTitleMeta = document.createElement('meta');
      appleTitleMeta.name = 'apple-mobile-web-app-title';
      document.head.appendChild(appleTitleMeta);
    }
    appleTitleMeta.content = appName;

    const selectors = [
      "link[rel='icon']",
      "link[rel='shortcut icon']",
      "link[rel='apple-touch-icon']"
    ];
    selectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => el.parentNode?.removeChild(el));
    });

    const favIcon = document.createElement('link');
    favIcon.rel = 'icon';
    favIcon.type = logo.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
    favIcon.href = logo;
    document.head.appendChild(favIcon);

    const shortcutIcon = document.createElement('link');
    shortcutIcon.rel = 'shortcut icon';
    shortcutIcon.type = logo.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
    shortcutIcon.href = logo;
    document.head.appendChild(shortcutIcon);

    const appleIcon = document.createElement('link');
    appleIcon.rel = 'apple-touch-icon';
    appleIcon.href = logo;
    document.head.appendChild(appleIcon);

    if (typeof window !== 'undefined' && 'caches' in window) {
      const dynamicManifest = {
        short_name: shortName,
        name: appName,
        description: activeCompany ? `Sistema de recibos e ordens de serviço (OS) para ${activeCompany.name}` : "Sistema de recibos e ordens de serviço (OS) EletroRefrigeração",
        icons: [
          {
            src: logo,
            type: logo.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
            sizes: "512x512",
            purpose: "any maskable"
          },
          {
            src: logo,
            type: logo.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
            sizes: "192x192",
            purpose: "any maskable"
          }
        ],
        start_url: "/",
        background_color: "#f8fafc",
        theme_color: activeCompany?.primaryColor || "#4f46e5",
        display: "standalone",
        orientation: "portrait"
      };

      try {
        const response = new Response(JSON.stringify(dynamicManifest), {
          headers: { 'Content-Type': 'application/json' }
        });
        caches.open('mm-er-v2').then((cache) => {
          cache.put('custom-manifest-data', response);
          console.log('Manifest dinâmico atualizado no Cache Storage.');
        }).catch(err => {
          console.warn('Erro ao atualizar manifest no cache:', err);
        });
      } catch (e) {
        console.warn('Erro ao criar resposta do manifest cache:', e);
      }
    }
  }, [companies, activeCompanyId]);

  // Request browser notification permissions on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(err => {
          console.warn('Erro ao solicitar permissão de notificações:', err);
        });
      }
    }
  }, []);

  // Main real-time Firestore database listener subscriptions
  useEffect(() => {
    let active = true;
    let unsubscribes: (() => void)[] = [];

    async function initializeAndSubscribe() {
      try {
        let isWritable = false;
        try {
          await SettingsService.testWrite(db, Date.now());
          isWritable = true;
          console.log("Banco de dados ativo padrão está totalmente disponível para gravação.");
          if (active) setCloudConnectionStatus('online');
        } catch (writeErr) {
          console.warn("Banco de dados ativo padrão NÃO é gravável (permissão negada ou não configurado):", writeErr);
        }

        const hasManuallySelected = typeof window !== 'undefined' && !!localStorage.getItem('selected_firestore_database_id');
        if (!isWritable && !hasManuallySelected) {
          console.log("Procurando por um banco de dados candidato que aceite gravações...");
          let foundWritable = null;
          for (const cand of candidateDbs) {
            try {
              await SettingsService.testWrite(cand.instance, Date.now());
              console.log(`Candidato gravável encontrado: ${cand.name}!`);
              foundWritable = cand;
              break;
            } catch (candErr) {
              console.warn(`Candidato ${cand.name} não aceita gravações:`, candErr);
            }
          }

          if (foundWritable) {
            console.log(`Redirecionando banco ativo global para: ${foundWritable.name}`);
            setDbInstance(foundWritable.instance);
            setActiveDb(foundWritable.instance);
            if (active) setCloudConnectionStatus('online');
          } else {
            console.error("Nenhum servidor de banco de dados gravável foi detectado!");
            if (active) setCloudConnectionStatus('offline');
          }
        }

        const currentTenantId = activeCompanyId || 'comp-1';

        if (active) {
          const localCompanies = getStoredCompanies();
          const localClients = getStoredClients(currentTenantId);
          const localReceipts = getStoredReceipts(currentTenantId);
          const localEmployees = getStoredEmployees(currentTenantId);
          const localSpareParts = getStoredSpareParts(currentTenantId);
          const localTransactions = getStoredTransactions(currentTenantId);
          const localConfig = getStoredAPIConfig();
          const localLogs = getStoredSendingLogs(currentTenantId);
          const localActiveId = getActiveCompanyId();
          const localRealCases = getStoredRealCases(currentTenantId);
          const localVisits = getStoredTechnicalVisits(currentTenantId);

          setCompanies(localCompanies);
          setClients(localClients);
          setReceipts(localReceipts);
          setEmployees(localEmployees);
          setSpareParts(localSpareParts);
          setTransactions(localTransactions);
          setApiConfig(localConfig);
          setLogs(localLogs);
          setRealCases(localRealCases);
          setTechnicalVisits(localVisits);
          if (localActiveId) {
            setActiveCompanyIdState(localActiveId);
            setActiveCompanyId(localActiveId);
          }

          const ops: { collectionName: string; id: string; data: any }[] = [];

          const [configDocSnap, activeCompDocSnap] = await Promise.all([
            SettingsService.getApiConfig(db),
            SettingsService.getActiveCompany(db)
          ]);

          if (!configDocSnap.exists() && localConfig) {
            console.log("Migrating apiConfig to Firestore...");
            ops.push({ collectionName: "apiConfig", id: "default", data: localConfig });
          }

          if (!activeCompDocSnap.exists() && localActiveId) {
            console.log("Migrating active company settings to Firestore...");
            ops.push({ collectionName: "settings", id: "activeCompany", data: { id: localActiveId } });
          }

          if (ops.length > 0) {
            await SettingsService.batchSet(db, ops);
            console.log("Sincronização básica concluída com sucesso!");
          }

          // Trigger Firestore migration from legacy global collections to tenant comp-1
          await runFirestoreGlobalToTenantMigration(db);
        }
      } catch (e: any) {
        console.error("Erro durante sincronização/migração para o Firestore:", e);
        showNotification('Operando em modo offline. Dados salvos localmente.', 'success');
        if (active) {
          setCloudConnectionStatus('offline');
        }
      } finally {
        if (active) {
          setIsSyncing(false);
        }
      }

      if (!active) return;

      const currentTenantId = activeCompanyId || 'comp-1';

      try {
        const unsubCompanies = CompanyService.subscribe(db, (list) => {
          let companiesList = [...list];

          if (active) {
            setCloudConnectionStatus('online');
            setCompanies(companiesList);
            saveCompanies(companiesList);
            
            if (!activeCompanyId || !companiesList.some(c => c.id === activeCompanyId)) {
              const defaultId = companiesList[0]?.id || '';
              setActiveCompanyIdState(defaultId);
              setActiveCompanyId(defaultId);
            }
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção 'companies':", error);
          if (active) {
            setCloudConnectionStatus('offline');
          }
        });
        unsubscribes.push(unsubCompanies);

        const unsubClients = ClientService.subscribe(db, currentTenantId, (list) => {
          if (active) {
            setClients(list);
            saveClients(list, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de clientes do tenant:", error);
        });
        unsubscribes.push(unsubClients);

        const unsubEmployees = EmployeeService.subscribe(db, currentTenantId, (list) => {
          if (active) {
            setEmployees(list);
            saveEmployees(list, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de funcionários do tenant:", error);
        });
        unsubscribes.push(unsubEmployees);

        let isInitialLoad = true;
        const unsubReceipts = ReceiptService.subscribe(db, currentTenantId, (snapshot: any) => {
          const list: Receipt[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as Receipt);
          });
          const sorted = list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
          
          snapshot.docChanges().forEach((change: any) => {
            if (change.type === "added") {
              const rec = change.doc.data() as Receipt;
              if (rec.type === 'budget') {
                const createdAtStr = rec.createdAt || rec.date;
                if (createdAtStr) {
                  const createdAtTime = new Date(createdAtStr).getTime();
                  const diffMs = Math.abs(Date.now() - createdAtTime);
                  
                  if (!isInitialLoad || diffMs < 120000) {
                    const localClients = getStoredClients(currentTenantId);
                    const client = localClients.find(c => c.id === rec.clientId);
                    const clientAddress = client ? client.address : 'Endereço não cadastrado';
                    const clientName = client ? client.name : (rec.clientName || 'Cliente sem nome');
                    
                    if (active) {
                      playNotificationChime();

                      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                        try {
                          const bodyText = `Cliente: ${clientName}\nEndereço: ${clientAddress}${rec.equipment ? `\nAparelho: ${rec.equipment}` : ''}`;
                          const nativeNotification = new Notification(`Nova OS: ${rec.receiptNumber}`, {
                            body: bodyText,
                            tag: rec.id,
                            requireInteraction: true
                          });
                          
                          nativeNotification.onclick = () => {
                            window.focus();
                            setCurrentView('budgets');
                            setNewBudgetAlert(null);
                          };
                        } catch (err) {
                          console.warn('Erro ao disparar notificação nativa do sistema:', err);
                        }
                      }

                      setNewBudgetAlert({
                        id: rec.id,
                        receiptNumber: rec.receiptNumber,
                        clientName,
                        clientAddress,
                        equipment: rec.equipment,
                        defect: rec.defect,
                        amount: rec.amount
                      });
                    }
                  }
                }
              }
            }
          });

          isInitialLoad = false;

          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredReceipts(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for receipts returned empty from cache; preserving local data.");
                return;
              }
            }
            setReceipts(sorted);
            saveReceipts(sorted, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de recibos/OS do tenant:", error);
        });
        unsubscribes.push(unsubReceipts);

        const unsubConfig = SettingsService.subscribeApiConfig(db, (cfg) => {
          if (active) {
            if (cfg) {
              setApiConfig(cfg);
              saveAPIConfig(cfg);
            } else {
              const defaultCfg = getStoredAPIConfig();
              setApiConfig(defaultCfg);
            }
          }
        }, (error) => {
          console.warn("Erro ao ouvir o documento 'apiConfig':", error);
        });
        unsubscribes.push(unsubConfig);

        const unsubActiveCompany = SettingsService.subscribeActiveCompany(db, (data) => {
          if (active) {
            const id = data?.id || '';
            setActiveCompanyIdState(id);
            setActiveCompanyId(id);
          }
        }, (error) => {
          console.warn("Erro ao ouvir o documento 'activeCompany':", error);
        });
        unsubscribes.push(unsubActiveCompany);

        const unsubLogs = SettingsService.subscribeLogs(db, currentTenantId, (snapshot: any) => {
          const list: SendingLog[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as SendingLog);
          });
          const sorted = list.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredSendingLogs(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for logs returned empty from cache; preserving local data.");
                return;
              }
            }
            setLogs(sorted);
            saveSendingLogs(sorted, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção 'logs':", error);
        });
        unsubscribes.push(unsubLogs);

        const unsubSpareParts = PartsService.subscribe(db, currentTenantId, (snapshot: any) => {
          const list: SparePart[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as SparePart);
          });
          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredSpareParts(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for spare_parts returned empty from cache; preserving local data.");
                return;
              }
            }
            setSpareParts(list);
            saveSpareParts(list, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de peças do tenant:", error);
        });
        unsubscribes.push(unsubSpareParts);

        const unsubRealCases = RealCaseService.subscribe(db, currentTenantId, (snapshot: any) => {
          const list: RealCase[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as RealCase);
          });
          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredRealCases(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for real_cases returned empty from cache; preserving local data.");
                return;
              }
            }
            setRealCases(list);
            saveRealCases(list, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de casos reais do tenant:", error);
        });
        unsubscribes.push(unsubRealCases);

        const unsubTransactions = CashFlowService.subscribe(db, currentTenantId, (snapshot: any) => {
          const list: Transaction[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as Transaction);
          });
          const sorted = list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredTransactions(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for transactions returned empty from cache; preserving local data.");
                return;
              }
            }
            setTransactions(sorted);
            saveTransactions(sorted, currentTenantId);
          }
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de transações do tenant:", error);
        });
        unsubscribes.push(unsubTransactions);

        let isInitialVisitsLoad = true;
        const unsubTechnicalVisits = TechnicalVisitService.subscribe(db, currentTenantId, (snapshot: any) => {
          const list: TechnicalVisit[] = [];
          snapshot.forEach((docSnap: any) => {
            list.push(docSnap.data() as TechnicalVisit);
          });
          const sorted = list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          if (active) {
            if (snapshot.metadata.fromCache && list.length === 0) {
              const local = getStoredTechnicalVisits(currentTenantId);
              if (local.length > 0) {
                console.log("onSnapshot for technical_visits returned empty from cache; preserving local data.");
                return;
              }
            }

            snapshot.docChanges().forEach((change: any) => {
              if (change.type === "added") {
                const visit = change.doc.data() as TechnicalVisit;
                const createdAtStr = visit.createdAt || visit.date;
                if (createdAtStr) {
                  const createdAtTime = new Date(createdAtStr).getTime();
                  const diffMs = Math.abs(Date.now() - createdAtTime);
                  
                  if (!isInitialVisitsLoad || diffMs < 120000) {
                    if (userRole === 'employee' && loggedEmployeeId && visit.employeeId !== loggedEmployeeId) {
                      return;
                    }

                    const localClients = getStoredClients(currentTenantId);
                    const client = localClients.find(c => c.id === visit.clientId);
                    const clientAddress = client ? client.address : (visit.clientAddress || 'Endereço não cadastrado');
                    const clientName = client ? client.name : (visit.clientName || 'Cliente sem nome');
                    const clientPhone = client ? client.phone : (visit.clientPhone || 'Não informado');
                    
                    const localEmployees = getStoredEmployees(currentTenantId);
                    const technician = localEmployees.find(e => e.id === visit.employeeId);
                    const technicianName = technician ? technician.name : 'Não designado';
                    const technicianPhone = technician ? technician.phone : '';

                    playNotificationChime();

                    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                      try {
                        const bodyText = `Cliente: ${clientName}\nEndereço: ${clientAddress}\nEquipamento: ${visit.equipment || 'Não informado'}\nTécnico: ${technicianName}`;
                        const nativeNotification = new Notification(`Agendamento de Visita: ${clientName}`, {
                          body: bodyText,
                          tag: visit.id,
                          requireInteraction: true
                        });
                        
                        nativeNotification.onclick = () => {
                          window.focus();
                          setCurrentView('technical_visits');
                          setNewTechnicalVisitAlert(null);
                        };
                      } catch (err) {
                        console.warn('Erro ao disparar notificação nativa:', err);
                      }
                    }

                    setNewTechnicalVisitAlert({
                      id: visit.id,
                      clientName,
                      clientAddress,
                      clientPhone,
                      date: visit.date,
                      timePeriod: visit.timePeriod,
                      scheduledTime: visit.scheduledTime,
                      equipment: visit.equipment,
                      defect: visit.defect,
                      fee: visit.fee,
                      observations: visit.observations,
                      technicianName,
                      technicianPhone
                    });
                  }
                }
              }
            });

            setTechnicalVisits(sorted);
            saveTechnicalVisits(sorted, currentTenantId);
          }
          isInitialVisitsLoad = false;
        }, (error) => {
          console.warn("Erro ao ouvir a coleção de visitas do tenant:", error);
        });
        unsubscribes.push(unsubTechnicalVisits);

        const unsubVersion = SettingsService.subscribeSystemVersion(db, async (data) => {
          if (!active) return;
          
          if (!data) {
            console.log("Nenhuma versão remota encontrada no banco. Registrando versão local:", CURRENT_APP_VERSION);
            try {
              await SettingsService.setSystemVersion(db, CURRENT_APP_VERSION);
            } catch (err) {
              console.warn("Falha ao definir versão inicial no banco:", err);
            }
          } else {
            const cloudVersion = data.version;
            console.log(`Verificação de versão - Local: ${CURRENT_APP_VERSION}, Cloud: ${cloudVersion}`);
            
            if (cloudVersion && cloudVersion !== CURRENT_APP_VERSION) {
              if (CURRENT_APP_VERSION > cloudVersion) {
                console.log("Código local é mais recente. Atualizando versão no banco para:", CURRENT_APP_VERSION);
                try {
                  await SettingsService.setSystemVersion(db, CURRENT_APP_VERSION);
                } catch (err) {
                  console.warn("Falha ao atualizar versão no banco:", err);
                }
              } else {
                console.log("Aplicativo desatualizado detectado. Forçando recarga em 4 segundos...");
                showNotification("Uma nova atualização do sistema está disponível! O aplicativo será atualizado automaticamente em instantes...", "success");
                
                setTimeout(() => {
                  window.location.reload();
                }, 4000);
              }
            }
          }
        }, (error) => {
          console.warn("Erro ao ouvir o documento 'systemVersion':", error);
        });
        unsubscribes.push(unsubVersion);

      } catch (err) {
        console.error("Erro ao registrar os ouvintes do Firestore:", err);
      }
    }

    initializeAndSubscribe();

    return () => {
      active = false;
      unsubscribes.forEach((unsub) => {
        try {
          unsub();
        } catch (e) {
          console.error("Erro ao remover ouvinte:", e);
        }
      });
    };
  }, [activeDb, db, activeCompanyId]);

  // Refresh logs dynamically
  const refreshLogs = () => {
    setLogs(getStoredSendingLogs(activeCompanyId));
  };

  const handleRestoreFromCandidate = async (candResult: any) => {
    try {
      showNotification(`Restaurando dados do banco "${candResult.name}"...`, 'success');
      console.log(`Iniciando restauração manual a partir de "${candResult.name}"`, candResult);
      
      const { companies: cComps, clients: cClients, receipts: cReceipts, employees: cEmployees, logs: cLogs, spare_parts: cSpare, transactions: cTx } = candResult.data;

      localStorage.setItem('selected_firestore_database_id', candResult.databaseId);
      localStorage.setItem('selected_firestore_project_id', candResult.projectId);

      const matchingCand = candidateDbs.find((c: any) => c.id === candResult.id);
      if (matchingCand) {
        console.log(`Switching active database connection to selected candidate: ${matchingCand.name}`);
        setDbInstance(matchingCand.instance);
        setActiveDb(matchingCand.instance);
      }

      const tenantId = activeCompanyId || 'comp-1';

      saveCompanies(cComps);
      saveClients(cClients, tenantId);
      saveReceipts(cReceipts, tenantId);
      saveEmployees(cEmployees, tenantId);
      saveSendingLogs(cLogs, tenantId);
      saveSpareParts(cSpare, tenantId);
      saveTransactions(cTx, tenantId);

      setCompanies(cComps);
      setClients(cClients);
      setReceipts(cReceipts);
      setEmployees(cEmployees);
      setSpareParts(cSpare);
      setTransactions(cTx);
      setLogs(cLogs);

      const mmComp = cComps.find((c: any) => c.name && (c.name.toLowerCase().includes("m&m") || c.name.toLowerCase().includes("refrigera"))) || cComps[0];
      if (mmComp) {
        setActiveCompanyId(mmComp.id);
        setActiveCompanyIdState(mmComp.id);
      }

      showNotification(`Sucesso! Banco de dados ativo alterado para "${candResult.name}". ${cComps.length} empresas, ${cClients.length} clientes e ${cReceipts.length} recibos/OS foram restabelecidos e sincronizados!`, 'success');
    } catch (err: any) {
      console.error('Erro ao restaurar dados do candidato:', err);
      showNotification(`Falha na restauração: ${err.message || err}`, 'error');
    }
  };

  const handleWipeAndReset = async () => {
    try {
      localStorage.clear();
      
      if ('caches' in window) {
        try {
          const cacheNames = await caches.keys();
          await Promise.all(cacheNames.map(name => caches.delete(name)));
        } catch (e) {
          console.warn("Erro ao limpar caches:", e);
        }
      }

      if ('serviceWorker' in navigator) {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map(reg => reg.unregister()));
        } catch (e) {
          console.warn("Erro ao remover service workers:", e);
        }
      }

      showNotification('Todos os dados locais e caches foram limpos com sucesso! O aplicativo será reiniciado limpo.', 'success');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      console.error("Erro ao redefinir dados:", err);
      showNotification(`Erro ao limpar dados: ${err.message || err}`, 'error');
    }
  };

  const handleManualDeepScanRecovery = async (customProjectId?: string, customDatabaseId?: string) => {
    try {
      showNotification('Iniciando varredura profunda nos servidores de banco de dados. Por favor, aguarde...', 'success');
      console.log("Iniciando varredura profunda manual...", { customProjectId, customDatabaseId });

      const targets = initCandidateDbs();
      let scanTargets = [...targets];

      if (customProjectId && customDatabaseId) {
        try {
          const customConfig = {
            ...activeConfig,
            projectId: customProjectId,
            authDomain: `${customProjectId}.firebaseapp.com`,
            storageBucket: `${customProjectId}.firebasestorage.app`,
          };
          const appName = `customApp_${Date.now()}`;
          const customInstance = SettingsService.createCustomDbInstance(customConfig, customDatabaseId, appName);
          
          scanTargets.unshift({
            id: `custom_${Date.now()}`,
            name: `Servidor Customizado (${customProjectId} / ${customDatabaseId})`,
            projectId: customProjectId,
            databaseId: customDatabaseId,
            instance: customInstance
          });
          console.log(`Servidor customizado adicionado aos alvos de varredura: ${customProjectId} / ${customDatabaseId}`);
        } catch (initErr: any) {
          console.error("Erro ao inicializar conexão com servidor customizado:", initErr);
          showNotification(`Erro ao conectar com servidor customizado: ${initErr.message || initErr}`, 'error');
          return;
        }
      }

      let isWritable = false;
      try {
        await SettingsService.testWrite(db, Date.now());
        isWritable = true;
      } catch (e) {
        console.warn("Active database not writable during manual recovery check, finding a writable one...", e);
      }

      if (!isWritable) {
        let foundWritable = null;
        for (const cand of scanTargets) {
          try {
            await SettingsService.testWrite(cand.instance, Date.now());
            foundWritable = cand;
            break;
          } catch (candErr) {
            console.warn(`Candidate ${cand.name} not writable during recovery:`, candErr);
          }
        }
        if (foundWritable) {
          console.log(`Setting db instance to writable: ${foundWritable.name}`);
          setDbInstance(foundWritable.instance);
          setActiveDb(foundWritable.instance);
        } else {
          console.warn("Nenhum servidor de banco de dados gravável foi encontrado. Apenas leituras serão possíveis.");
        }
      }

      const results: any[] = [];
      let bestCandidate = null;
      let maxScore = -1;

      const safeGetDocsCandidate = async (dbInstance: any, collectionName: string) => {
        try {
          return await SettingsService.getDocsFromInstance(dbInstance, collectionName);
        } catch (err) {
          console.warn(`Could not load collection ${collectionName} from candidate db:`, err);
          return { empty: true, docs: [] } as any;
        }
      };

      for (const cand of scanTargets) {
        try {
          console.log(`Varrendo candidato: ${cand.name}...`);
          const [candCompSnap, candCliSnap, candRecSnap] = await Promise.all([
            safeGetDocsCandidate(cand.instance, "companies"),
            safeGetDocsCandidate(cand.instance, "clients"),
            safeGetDocsCandidate(cand.instance, "receipts")
          ]);

          const comps: Company[] = [];
          candCompSnap.docs.forEach(d => { const data = d.data() as Company; if (data) comps.push(data); });

          const clis: Client[] = [];
          candCliSnap.docs.forEach(d => { const data = d.data() as Client; if (data) clis.push(data); });

          const recs: Receipt[] = [];
          candRecSnap.docs.forEach(d => { const data = d.data() as Receipt; if (data) recs.push(data); });

          let emps: Employee[] = [];
          let lgS: SendingLog[] = [];
          let spares: SparePart[] = [];
          let txs: Transaction[] = [];

          if (comps.length > 0 || clis.length > 0 || recs.length > 0) {
            try {
              const [candEmp, candLog, candSpare, candTx] = await Promise.all([
                safeGetDocsCandidate(cand.instance, "employees"),
                safeGetDocsCandidate(cand.instance, "logs"),
                safeGetDocsCandidate(cand.instance, "spare_parts"),
                safeGetDocsCandidate(cand.instance, "transactions")
              ]);
              candEmp.docs.forEach(d => { const data = d.data() as Employee; if (data) emps.push(data); });
              candLog.docs.forEach(d => { const data = d.data() as SendingLog; if (data) lgS.push(data); });
              candSpare.docs.forEach(d => { const data = d.data() as SparePart; if (data) spares.push(data); });
              candTx.docs.forEach(d => { const data = d.data() as Transaction; if (data) txs.push(data); });
            } catch (e) {
              console.warn(`Could not load secondary collections for ${cand.name}`, e);
            }
          }

          const customCompanies = comps.filter(c => c.id !== "comp-1" && c.id !== "comp-2");
          const customClients = clis.filter(c => c.id !== "cli-1" && c.id !== "cli-2" && c.id !== "cli-3");
          const customReceipts = recs.filter(r => r.id !== "rec-1" && r.id !== "rec-2" && r.id !== "rec-3" && r.id !== "rec-4");

          const hasMMEmpresa = comps.some(c => c.name && (c.name.toLowerCase().includes("m&m") || c.name.toLowerCase().includes("refrigera")));

          const score = (hasMMEmpresa ? 50 : 0) + 
                        (customCompanies.length * 20) + 
                        (customClients.length * 10) + 
                        (customReceipts.length * 5) +
                        (clis.length > 3 ? 15 : 0) +
                        (recs.length > 4 ? 20 : 0);

          console.log(`Candidato "${cand.name}" resultado - Empresas: ${comps.length}, Clientes: ${clis.length}, Recibos: ${recs.length}. Score: ${score}`);

          const candResult = {
            id: cand.id,
            name: cand.name,
            projectId: cand.projectId,
            databaseId: cand.databaseId,
            counts: {
              companies: comps.length,
              clients: clis.length,
              receipts: recs.length,
              employees: emps.length,
              spare_parts: spares.length,
              transactions: txs.length
            },
            score,
            data: {
              companies: comps,
              clients: clis,
              receipts: recs,
              employees: emps,
              logs: lgS,
              spare_parts: spares,
              transactions: txs
            }
          };

          results.push(candResult);

          if (score > 0 && score > maxScore) {
            maxScore = score;
            bestCandidate = candResult;
          }
        } catch (candErr) {
          console.error(`Erro ao escanear banco candidato ${cand.name}:`, candErr);
        }
      }

      setScanResults(results);

      if (bestCandidate) {
        console.log(`Melhor candidato encontrado automaticamente: "${bestCandidate.name}" (Score: ${maxScore})`);
        const localComps = getStoredCompanies();
        const hasCustomComps = localComps.filter((c: any) => c.id !== "comp-1" && c.id !== "comp-2").length > 0;
        
        if (!hasCustomComps) {
          showNotification(`Dados de maior pontuação encontrados em "${bestCandidate.name}". Restaurando automaticamente...`, 'success');
          await handleRestoreFromCandidate(bestCandidate);
        } else {
          showNotification(`Varredura completa! Encontramos dados em alguns servidores. Veja a lista abaixo para escolher qual deseja restaurar ou manter os dados atuais.`, 'success');
        }
      } else {
        showNotification('Nenhum dado real foi encontrado nos servidores anteriores. Certifique-se de que a empresa foi criada previamente ou use um arquivo de backup físico.', 'error');
      }
    } catch (err: any) {
      console.error("Erro no deep scan manual:", err);
      showNotification(`Erro durante a varredura: ${err.message || err}`, 'error');
    }
  };

  const handleExportBackup = () => {
    try {
      const backupData = {
        companies,
        clients,
        receipts,
        employees,
        spare_parts: spareParts,
        transactions,
        logs,
        technical_visits: technicalVisits,
        api_config: apiConfig
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `multirecibo_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      
      showNotification('Arquivo de backup JSON gerado e baixado com sucesso!', 'success');
    } catch (err: any) {
      console.error('Erro ao exportar backup:', err);
      showNotification('Falha ao exportar backup.', 'error');
    }
  };

  const handleImportBackup = async (backupData: any) => {
    try {
      if (!backupData) {
        throw new Error('Formato ou conteúdo de arquivo inválido.');
      }

      const parsed = parseRawImportData(backupData);

      const importedComps = parsed.companies;
      const importedClients = parsed.clients;
      const importedReceipts = parsed.receipts;
      const importedEmployees = parsed.employees;
      const importedLogs = parsed.logs;
      const importedSpareParts = parsed.spare_parts;
      const importedTransactions = parsed.transactions;
      const importedTechnicalVisits = parsed.technical_visits;
      const rawApiConfig = parsed.api_config;

      if (
        importedComps.length === 0 &&
        importedClients.length === 0 &&
        importedReceipts.length === 0 &&
        importedSpareParts.length === 0 &&
        importedEmployees.length === 0 &&
        importedTechnicalVisits.length === 0
      ) {
        throw new Error('Nenhum dado válido (empresas, clientes, recibos, peças ou visitas) foi encontrado no arquivo ou texto.');
      }

      showNotification('Importando e mesclando dados no sistema...', 'success');

      const tenantId = activeCompanyId || 'comp-1';

      const currentComps = companies.length > 0 ? companies : getStoredCompanies();
      const currentClients = clients.length > 0 ? clients : getStoredClients(tenantId);
      const currentReceipts = receipts.length > 0 ? receipts : getStoredReceipts(tenantId);
      const currentEmployees = employees.length > 0 ? employees : getStoredEmployees(tenantId);
      const currentSpareParts = spareParts.length > 0 ? spareParts : getStoredSpareParts(tenantId);
      const currentTransactions = transactions.length > 0 ? transactions : getStoredTransactions(tenantId);
      const currentVisits = technicalVisits.length > 0 ? technicalVisits : getStoredTechnicalVisits(tenantId);

      const mergedComps = [...currentComps];
      importedComps.forEach(ic => {
        const idx = mergedComps.findIndex(c => c.id === ic.id || (c.document && c.document === ic.document));
        if (idx >= 0) {
          mergedComps[idx] = { ...mergedComps[idx], ...ic };
        } else {
          mergedComps.push(ic);
        }
      });

      const mergedClients = [...currentClients];
      importedClients.forEach(ic => {
        const idx = mergedClients.findIndex(c => c.id === ic.id || (c.name.toLowerCase() === ic.name.toLowerCase() && c.phone === ic.phone));
        if (idx >= 0) {
          mergedClients[idx] = { ...mergedClients[idx], ...ic };
        } else {
          mergedClients.push(ic);
        }
      });

      const mergedReceipts = [...currentReceipts];
      importedReceipts.forEach(ir => {
        const idx = mergedReceipts.findIndex(r => r.id === ir.id || (r.receiptNumber === ir.receiptNumber && r.companyId === ir.companyId));
        if (idx >= 0) {
          mergedReceipts[idx] = { ...mergedReceipts[idx], ...ir };
        } else {
          mergedReceipts.push(ir);
        }
      });

      const mergedEmployees = [...currentEmployees];
      importedEmployees.forEach(ie => {
        const idx = mergedEmployees.findIndex(e => e.id === ie.id);
        if (idx >= 0) mergedEmployees[idx] = { ...mergedEmployees[idx], ...ie };
        else mergedEmployees.push(ie);
      });

      const mergedSpareParts = [...currentSpareParts];
      importedSpareParts.forEach(is => {
        const idx = mergedSpareParts.findIndex(s => s.id === is.id || s.name.toLowerCase() === is.name.toLowerCase());
        if (idx >= 0) mergedSpareParts[idx] = { ...mergedSpareParts[idx], ...is };
        else mergedSpareParts.push(is);
      });

      const mergedTransactions = [...currentTransactions];
      importedTransactions.forEach(it => {
        const idx = mergedTransactions.findIndex(t => t.id === it.id);
        if (idx >= 0) mergedTransactions[idx] = { ...mergedTransactions[idx], ...it };
        else mergedTransactions.push(it);
      });

      const mergedVisits = [...currentVisits];
      importedTechnicalVisits.forEach(iv => {
        const idx = mergedVisits.findIndex(v => v.id === iv.id);
        if (idx >= 0) mergedVisits[idx] = { ...mergedVisits[idx], ...iv };
        else mergedVisits.push(iv);
      });

      saveCompanies(mergedComps);
      saveClients(mergedClients, tenantId);
      saveReceipts(mergedReceipts, tenantId);
      saveEmployees(mergedEmployees, tenantId);
      saveSendingLogs(importedLogs, tenantId);
      saveSpareParts(mergedSpareParts, tenantId);
      saveTransactions(mergedTransactions, tenantId);
      saveTechnicalVisits(mergedVisits, tenantId);
      if (rawApiConfig) {
        saveAPIConfig(rawApiConfig);
      }

      setCompanies(mergedComps);
      setClients(mergedClients);
      setReceipts(mergedReceipts);
      setEmployees(mergedEmployees);
      setSpareParts(mergedSpareParts);
      setTransactions(mergedTransactions);
      setLogs(importedLogs);
      setTechnicalVisits(mergedVisits);
      if (rawApiConfig) {
        setApiConfig(rawApiConfig);
      }

      if (mergedComps.length > 0) {
        const activeExist = mergedComps.some(c => c.id === activeCompanyId);
        if (!activeExist) {
          setActiveCompanyId(mergedComps[0].id);
          setActiveCompanyIdState(mergedComps[0].id);
        }
      }

      try {
        const ops: { collectionName: string; id: string; data: any }[] = [];
        mergedComps.forEach(c => { if (c && c.id) ops.push({ collectionName: "companies", id: c.id, data: c }); });
        mergedClients.forEach(c => { if (c && c.id) ops.push({ collectionName: `tenants/${tenantId}/clients`, id: c.id, data: c }); });
        mergedReceipts.forEach(r => { if (r && r.id) ops.push({ collectionName: `tenants/${tenantId}/receipts`, id: r.id, data: r }); });
        mergedEmployees.forEach(e => { if (e && e.id) ops.push({ collectionName: `tenants/${tenantId}/employees`, id: e.id, data: e }); });
        importedLogs.forEach(l => { if (l && l.id) ops.push({ collectionName: `tenants/${tenantId}/logs`, id: l.id, data: l }); });
        mergedSpareParts.forEach(s => { if (s && s.id) ops.push({ collectionName: `tenants/${tenantId}/spare_parts`, id: s.id, data: s }); });
        mergedTransactions.forEach(t => { if (t && t.id) ops.push({ collectionName: `tenants/${tenantId}/transactions`, id: t.id, data: t }); });
        mergedVisits.forEach(v => { if (v && v.id) ops.push({ collectionName: `tenants/${tenantId}/technical_visits`, id: v.id, data: v }); });
        if (rawApiConfig) {
          ops.push({ collectionName: "apiConfig", id: "default", data: rawApiConfig });
        }

        await SettingsService.batchSet(db, ops);
        showNotification(`Dados importados com sucesso! ${importedComps.length} empresas, ${importedClients.length} clientes, ${importedReceipts.length} recibos/OS, ${importedSpareParts.length} peças.`, 'success');
      } catch (dbErr: any) {
        console.warn('Erro ao sincronizar backup com a nuvem (dados locais preservados):', dbErr);
        showNotification(`Dados importados localmente no navegador! (${importedClients.length} clientes, ${importedReceipts.length} recibos/OS)`, 'success');
      }
    } catch (err: any) {
      console.error('Erro ao importar backup:', err);
      showNotification(`Falha na importação: ${err.message || err}`, 'error');
    }
  };

  const handleUpdateAPIConfig = async (newConfig: MessageAPIConfig) => {
    try {
      await SettingsService.setApiConfig(db, newConfig);
      showNotification('Configurações da API atualizadas na nuvem!', 'success');
    } catch (e: any) {
      console.error(e);
      setApiConfig(newConfig);
      saveAPIConfig(newConfig);
    }
  };

  const handleClearLogs = async () => {
    const tenantId = activeCompanyId || 'comp-1';
    try {
      await SettingsService.clearLogs(db, tenantId);
      showNotification('Histórico de logs limpo na nuvem!', 'success');
    } catch (e: any) {
      console.error(e);
      saveSendingLogs([], tenantId);
      setLogs([]);
    }
  };

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`PWA install prompt choice: ${outcome}`);
    setDeferredPrompt(null);
  };

  const handleBatchCloseCash = async (
    updatedTxs: Transaction[],
    updatedRecs: Receipt[],
    closureId: string
  ) => {
    const tenantId = activeCompanyId || 'comp-1';
    setTransactions(updatedTxs);
    saveTransactions(updatedTxs, tenantId);

    setReceipts(updatedRecs);
    saveReceipts(updatedRecs, tenantId);

    const newlyClosedTxs = updatedTxs.filter(tx => tx.closureId === closureId);
    const newlyClosedRecs = updatedRecs.filter(r => r.closureId === closureId);

    Promise.all([
      ...newlyClosedTxs.map(tx => CashFlowService.update(db, tenantId, tx)),
      ...newlyClosedRecs.map(r => ReceiptService.set(db, tenantId, r))
    ]).catch(err => {
      console.error("Erro ao sincronizar fechamento em lote com o Firebase:", err);
    });
  };

  const exitTenant = () => {
    if (userRole !== 'super_admin') {
      console.warn('exitTenant bloqueado: apenas SUPER_ADMIN tem permissão para retornar ao Platform Core.');
      return;
    }

    // 1. Limpar suporte e ID do tenant ativo
    setIsSupportMode(false);
    setSupportTenantId(null);

    // 2. Restaurar o modo Platform Core e a tela de empresas
    setViewMode('platform_core');
    setCurrentView('saas_companies');

    // 3. Persistência
    saveSuperAdminLastPlatform({ viewMode: 'platform_core', view: 'saas_companies' });
    saveSuperAdminLastEnv({ viewMode: 'platform_core' });

    // 4. Notificar o usuário
    showNotification('Sessão no Tenant encerrada. Retornou ao NexusTech Platform.', 'success');
  };

  const handleEnterTenantSupport = (tenantId: string) => {
    const targetCompany = companies.find(c => c.id === tenantId);
    const tenantName = targetCompany?.name || targetCompany?.tradeName || tenantId;

    setSupportTenantId(tenantId);
    setIsSupportMode(true);
    setViewMode('tenant');
    handleActiveCompanyChange(tenantId);
    setCurrentView('dashboard');

    saveSuperAdminLastTenant({ viewMode: 'tenant', tenantId });
    saveSuperAdminLastEnv({ viewMode: 'tenant', tenantId });

    if (targetCompany) {
      const auditLog = {
        id: 'aud-' + Date.now(),
        timestamp: new Date().toISOString(),
        user: 'Super Administrador (Platform Core)',
        action: 'Acesso em Modo Suporte',
        details: `Sessão de suporte iniciada no Tenant: ${tenantName} (${tenantId})`
      };
      const updatedCompany = {
        ...targetCompany,
        auditLogs: [auditLog, ...(targetCompany.auditLogs || [])]
      };
      handleUpdateCompany(updatedCompany);
    }

    showNotification(`Acesso em MODO SUPORTE ativado no Tenant: ${tenantName}`, 'success');
  };

  const handleExitTenantSupport = () => {
    exitTenant();
  };

  return {
    viewMode, setViewMode,
    showEnvironmentSelector, setShowEnvironmentSelector,
    handleSwitchEnvironment,
    isSupportMode,
    supportTenantId,
    handleEnterTenantSupport,
    handleExitTenantSupport,
    exitTenant,
    currentView, setCurrentView,
    selectedTechnicalModel, setSelectedTechnicalModel,
    pendingTechnicalDiagnosis, setPendingTechnicalDiagnosis,
    isLegacyRedirect,
    redirectUrl,
    redirectCountdown,
    darkMode, setDarkMode,
    userRole, handleUserRoleChange,
    loggedEmployeeId, handleLoggedEmployeeIdChange,
    companies, setCompanies,
    clients, setClients,
    receipts, setReceipts,
    employees, setEmployees,
    spareParts, setSpareParts,
    transactions, setTransactions,
    technicalVisits, setTechnicalVisits,
    realCases, setRealCases,
    apiConfig, setApiConfig,
    logs, setLogs,
    activeCompanyId, handleActiveCompanyChange,
    scanResults,
    deferredPrompt,
    showPWAInstallBanner, setShowPWAInstallBanner,
    isIOS,
    isStandalone,
    showInstallInstructionsModal, setShowInstallInstructionsModal,
    showChangelogModal, setShowChangelogModal,
    financePassword, setFinancePassword,
    isFinanceUnlocked, handleLockFinance, handleUnlockFinance, passwordAttempt, setPasswordAttempt,
    editingReceipt, setEditingReceipt,
    notification, setNotification,
    newBudgetAlert, setNewBudgetAlert,
    alertCopied, setAlertCopied,
    newTechnicalVisitAlert, setNewTechnicalVisitAlert,
    alertVisitCopied, setAlertVisitCopied,
    isSyncing,
    cloudConnectionStatus,
    refreshLogs,
    showNotification,
    handleAddEmployee,
    handleUpdateEmployee,
    handleDeleteEmployee,
    handleLinkDeviceToEmployee,
    handleUnlinkDeviceForEmployee,
    handleAddSparePart,
    handleUpdateSparePart,
    handleDeleteSparePart,
    handleAddTransaction,
    handleUpdateTransaction,
    handleDeleteTransaction,
    handleRestoreFromCandidate,
    handleWipeAndReset,
    handleManualDeepScanRecovery,
    handleExportBackup,
    handleImportBackup,
    handleAddCompany,
    handleUpdateCompany,
    handleDeleteCompany,
    handleAddClient,
    handleUpdateClient,
    handleDeleteClient,
    handleRestoreClient,
    handlePermanentDeleteClient,
    handleAddTechnicalVisit,
    handleUpdateTechnicalVisit,
    handleDeleteTechnicalVisit,
    handleRestoreTechnicalVisit,
    handlePermanentDeleteTechnicalVisit,
    handleAddReceipt,
    handleUpdateReceipt,
    handleDeleteReceipt,
    handleRestoreReceipt,
    handlePermanentDeleteReceipt,
    handleUpdateReceiptStatus,
    handleConvertBudgetToReceipt,
    handleUpdateAPIConfig,
    handleClearLogs,
    handleInstallApp,
    handleBatchCloseCash,
    handleAddRealCase,
    handleUpdateRealCase,
    handleDeleteRealCase
  };
}
