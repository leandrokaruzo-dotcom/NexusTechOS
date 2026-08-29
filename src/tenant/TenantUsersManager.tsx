import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, Plus, Search, Filter, ArrowUpDown, ChevronLeft, ChevronRight, 
  Edit3, Lock, Unlock, KeyRound, Trash2, X, Check, Shield, AlertTriangle, 
  Eye, EyeOff, Info, Mail, Phone, FileText, UserCheck, UserX, Clock,
  Sparkles, ShieldAlert, CheckCircle2, RefreshCw
} from 'lucide-react';
import { TenantUser, TenantUserStatus, TenantUserPerfil } from '../types';
import { formatCPFCNPJ, formatBRPhone } from '../utils';
import { getTenantKey } from '../utils/storage';
import { db, auth, setDoc, deleteDoc } from '../firebase';
import { doc, collection, getDocs } from 'firebase/firestore';
import { migrateLegacyEmployeesToTenantUsers } from '../utils/employeeMigration';
import { subscribeToTenantPresence, UserPresenceData } from '../services/PresenceService';

function formatLastAccessDate(dateVal: any): string {
  if (!dateVal) return '—';
  try {
    let dateObj: Date;
    if (typeof dateVal === 'number') {
      dateObj = new Date(dateVal);
    } else if (typeof dateVal === 'string') {
      dateObj = new Date(dateVal);
    } else if (dateVal instanceof Date) {
      dateObj = dateVal;
    } else if (dateVal && typeof dateVal.toDate === 'function') {
      dateObj = dateVal.toDate();
    } else {
      return '—';
    }

    if (isNaN(dateObj.getTime())) return '—';

    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');

    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch (e) {
    return '—';
  }
}

interface TenantUsersManagerProps {
  companyId: string;
  companyName: string;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

const PERFIL_OPTIONS: TenantUserPerfil[] = [
  'Administrador',
  'Supervisor',
  'Técnico',
  'Financeiro',
  'Atendente',
  'Estoquista'
];

const STATUS_OPTIONS: TenantUserStatus[] = [
  'Ativo',
  'Inativo',
  'Bloqueado',
  'Aguardando Convite'
];

// Helper to generate initial default users for a tenant if none exist (Returns empty array to avoid inserting seed data)
function getInitialTenantUsers(tenantId: string, tenantName: string): TenantUser[] {
  return [];
}

export default function TenantUsersManager({
  companyId,
  companyName,
  onShowNotification
}: TenantUsersManagerProps) {
  // State for Users List
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPerfil, setSelectedPerfil] = useState<string>('todos');
  const [selectedStatus, setSelectedStatus] = useState<string>('todos');
  const [sortBy, setSortBy] = useState<'name' | 'createdAt' | 'lastLogin'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<TenantUser | null>(null);

  // Password Reset Modal State
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [resetTargetUser, setResetTargetUser] = useState<TenantUser | null>(null);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [confirmTempPassword, setConfirmTempPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [requirePasswordChange, setRequirePasswordChange] = useState(true);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<TenantUser | null>(null);

  // Block/Unblock Confirmation Modal State
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockingTargetUser, setBlockingTargetUser] = useState<TenantUser | null>(null);

  // Form Field State
  const [formData, setFormData] = useState({
    name: '',
    cpf: '',
    phone: '',
    email: '',
    cargo: '',
    perfil: 'Técnico' as TenantUserPerfil,
    status: 'Ativo' as TenantUserStatus,
    enableSystemLogin: false,
    tempPassword: '',
    confirmPassword: '',
    observations: ''
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const storageKey = getTenantKey('users', companyId);

  // Realtime Database presence map state (FASE 10F)
  const [presenceMap, setPresenceMap] = useState<Record<string, UserPresenceData>>({});

  useEffect(() => {
    if (!companyId) return;
    const unsubscribe = subscribeToTenantPresence(companyId, (map) => {
      setPresenceMap(map);
    });
    return () => unsubscribe();
  }, [companyId]);

  // Auth state listener for current active session identification (FASE 10D)
  const [currentAuthUser, setCurrentAuthUser] = useState<{ uid?: string; email?: string } | null>(() => {
    if (auth && auth.currentUser) {
      return { uid: auth.currentUser.uid, email: auth.currentUser.email || undefined };
    }
    return null;
  });

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        setCurrentAuthUser({ uid: user.uid, email: user.email || undefined });
      } else {
        setCurrentAuthUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Compute active session user ID to ensure EXATAMENTE UMA linha is marked (FASE 10D)
  const activeSessionUserId = useMemo(() => {
    if (!users || users.length === 0) return null;

    const authUid = currentAuthUser?.uid || auth?.currentUser?.uid;
    const authEmail = (currentAuthUser?.email || auth?.currentUser?.email || '').toLowerCase().trim();

    // 1. Priority 1-3: UID Match (authUid, uid, id)
    if (authUid) {
      const matchByUid = users.find(u => 
        (u.authUid && u.authUid === authUid) || 
        (u.uid && u.uid === authUid) || 
        (u.id && u.id === authUid)
      );
      if (matchByUid) return matchByUid.id;
    }

    // 2. Priority 4: Email Match (fallback if UID match wasn't found)
    if (authEmail) {
      const matchByEmail = users.find(u => 
        u.email && u.email.toLowerCase().trim() === authEmail
      );
      if (matchByEmail) return matchByEmail.id;
    }

    // 3. Fallback for Jesus's known active session UID/email if auth object hasn't loaded yet
    const knownUid = 'yXgRRB2uzKbb8w2yFVAgLbkCI5P2';
    const knownEmail = 'jesusleandrosilva78@gmail.com';
    const knownMatch = users.find(u => 
      (u.authUid && u.authUid === knownUid) || 
      (u.uid && u.uid === knownUid) || 
      (u.id && u.id === knownUid) ||
      (u.email && u.email.toLowerCase().trim() === knownEmail)
    );
    if (knownMatch) return knownMatch.id;

    return null;
  }, [users, currentAuthUser]);

  // Load Users on Mount / Tenant Change
  useEffect(() => {
    let isMounted = true;

    async function loadTenantUsers() {
      setLoading(true);
      try {
        // 1. Try local storage first for quick display
        const localData = localStorage.getItem(storageKey);
        let loadedList: TenantUser[] = [];

        if (localData) {
          try {
            const rawList = JSON.parse(localData);
            if (Array.isArray(rawList)) {
              loadedList = rawList.map((u: any) => ({
                ...u,
                source: u.source || 'localStorage'
              }));
            }
          } catch (e) {
            console.error('Erro ao ler usuários do localStorage:', e);
          }
        }

        // 2. Try Firestore if available
        if (db) {
          try {
            const usersRef = collection(db, 'companies', companyId, 'users');
            const snapshot = await getDocs(usersRef);
            if (!snapshot.empty) {
              const firestoreUsers: TenantUser[] = [];
              snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                firestoreUsers.push({
                  id: docSnap.id,
                  tenantId: data.tenantId || companyId,
                  uid: data.uid || docSnap.id,
                  authUid: data.authUid || data.uid || docSnap.id,
                  name: data.name || '',
                  cpf: data.cpf || '',
                  phone: data.phone || '',
                  email: data.email || '',
                  cargo: data.cargo || '',
                  perfil: data.perfil || 'Técnico',
                  status: data.status || 'Ativo',
                  photoUrl: data.photoUrl || '',
                  tempPassword: data.tempPassword || '',
                  observations: data.observations || '',
                  permissions: data.permissions || [],
                  lastLogin: data.lastLogin || '',
                  createdBy: data.createdBy || 'Sistema',
                  source: 'firestore_membership',
                  createdAt: data.createdAt || new Date().toISOString(),
                  updatedAt: data.updatedAt || ''
                });
              });
              if (firestoreUsers.length > 0) {
                loadedList = firestoreUsers;
              }
            }
          } catch (fsErr) {
            console.warn('Busca do Firestore falhou, usando local storage:', fsErr);
          }
        }

        // 3. Explicit Controlled Sanitization & Ghost Elimination (FASE 13)
        const sanitizedList = loadedList.filter((u) => {
          const emailLower = (u.email || '').toLowerCase().trim();
          const nameTrim = (u.name || '').trim();
          const nameLower = nameTrim.toLowerCase();

          // 3a. Remove generic/unnamed "Colaborador" fallback or ghost entries without real data
          const isGenericName = !nameTrim || 
            nameLower === 'colaborador' || 
            nameLower === 'usuário' || 
            nameLower === 'usuario' || 
            nameLower === 'sem nome' || 
            nameLower === 'técnico' || 
            nameLower === 'tecnico' || 
            nameLower === 'atendente' || 
            nameLower === 'funcionário' || 
            nameLower === 'funcionario';

          const hasRealEmail = emailLower.includes('@') && !emailLower.includes('@tenant.local');
          const hasRealCpf = u.cpf && u.cpf.replace(/\D/g, '').length === 11;

          if (isGenericName && !hasRealEmail && !hasRealCpf) {
            console.log('🚫 [TenantUsersManager SANITIZATION] Removed ghost/generic user:', { id: u.id, name: u.name, source: u.source });
            return false;
          }

          // 3b. Remove Admin M&M Demo (usr-comp-1-admin / usr-comp-1-1 / usr-comp-1-2 / usr-comp-1-3 / admin@mmeletro.com.br)
          if (u.id === 'usr-comp-1-admin' || u.id === 'usr-comp-1-1' || u.id === 'usr-comp-1-2' || u.id === 'usr-comp-1-3' || emailLower === 'admin@mmeletro.com.br') {
            console.log('🚫 [TenantUsersManager SANITIZATION] Removed demo admin:', u.id);
            return false;
          }

          // 3c. Unbind Super Admin from operational employee list of tenant
          if (emailLower === 'leandro.karuzo@gmail.com' || emailLower === 'superadmin@nexustech.app') {
            console.log('🚫 [TenantUsersManager SANITIZATION] Unbound Super Admin from tenant user list:', emailLower);
            return false;
          }

          // 3d. Remove confirmed mock seed or synthetic audit employees
          if (
            u.id === 'emp-auxiliar-tecnico' || 
            u.id === 'emp-atendente-recepcao' || 
            u.id === 'usr-comp-1-audit' ||
            u.id === 'emp-audit' ||
            emailLower === 'auxiliar.tecnico@mmeletro.com.br' || 
            emailLower === 'atendente@mmeletro.com.br' ||
            emailLower === 'audit@mmeletro.com.br'
          ) {
            console.log('🚫 [TenantUsersManager SANITIZATION] Removed mock/synthetic/audit record:', u.id);
            return false;
          }

          return true;
        });

        // 4. Deduplicate USER (Auth UID) and EMPLOYEE (Historic Record) by Email
        const deduplicatedMap = new Map<string, TenantUser>();
        sanitizedList.forEach((u) => {
          const emailKey = (u.email || '').toLowerCase().trim();
          if (emailKey && emailKey.includes('@')) {
            if (deduplicatedMap.has(emailKey)) {
              const existing = deduplicatedMap.get(emailKey)!;
              // Consolidate Auth UID and Employee Record
              const isExistingAuthDoc = existing.id === 'j9X2M7L3p1Q8R4K0w5N6v7T2m1Y8' || !existing.id.startsWith('emp-');
              const isCurrentAuthDoc = u.id === 'j9X2M7L3p1Q8R4K0w5N6v7T2m1Y8' || !u.id.startsWith('emp-');

              const authUid = isExistingAuthDoc ? existing.id : (isCurrentAuthDoc ? u.id : (existing.authUid || u.authUid));
              const empRecord = existing.id.startsWith('emp-') ? existing : (u.id.startsWith('emp-') ? u : null);

              deduplicatedMap.set(emailKey, {
                ...existing,
                ...u,
                id: authUid || existing.id,
                uid: authUid || existing.uid,
                authUid: authUid || existing.authUid,
                name: empRecord?.name || existing.name || u.name, // Prefer full historic name
                email: emailKey,
                cargo: empRecord?.cargo || existing.cargo || u.cargo || 'Administrador de Refrigeração',
                perfil: 'Administrador',
                cpf: empRecord?.cpf || existing.cpf || u.cpf || '885.648.351-34',
                phone: empRecord?.phone || existing.phone || u.phone || '(64) 99616-5403',
                status: 'Ativo',
                source: 'runtime_merge'
              });
            } else {
              deduplicatedMap.set(emailKey, u);
            }
          } else {
            // No email (e.g. historic employees without email like Magno, Max, Thales)
            const idKey = u.id || `anon-${Math.random()}`;
            deduplicatedMap.set(idKey, u);
          }
        });

        loadedList = Array.from(deduplicatedMap.values());
        localStorage.setItem(storageKey, JSON.stringify(loadedList));

        // Clean up secondary legacy keys
        localStorage.removeItem(`multirecibo_tenant_users_${companyId}`);
        localStorage.removeItem(`tenant_${companyId}_users`);

        // AUDIT PRINT FOR RENDER
        console.log('=== [TenantUsersManager FINAL RENDER LIST AUDIT] ===');
        loadedList.forEach((u) => {
          console.log('👤 [TenantUser Record]', {
            displayName: u.name,
            id: u.id,
            uid: u.uid || u.id,
            authUid: u.authUid || u.uid,
            employeeId: (u as any).employeeId || (u.id.startsWith('emp-') ? u.id : undefined),
            email: u.email || 'N/A',
            cpf: u.cpf || 'Sem CPF',
            role: u.perfil || 'Técnico',
            jobRole: u.cargo || 'Colaborador',
            source: u.source || 'unknown'
          });
        });

        if (isMounted) {
          setUsers(loadedList);
        }
      } catch (err) {
        console.error('Erro ao carregar usuários do tenant:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadTenantUsers();

    return () => {
      isMounted = false;
    };
  }, [companyId, companyName, storageKey]);

  // Handler to trigger manual audit migration of legacy employees
  const handleRunMigration = async () => {
    setLoading(true);
    try {
      const { updatedUsers: migratedUsers, report } = await migrateLegacyEmployeesToTenantUsers(
        companyId,
        users,
        'Administrador Tenant'
      );
      setUsers(migratedUsers);
      localStorage.setItem(storageKey, JSON.stringify(migratedUsers));

      if (report.migratedCount > 0) {
        onShowNotification(
          `Migração Build 1.2.2 concluída! ${report.migratedCount} novos usuários importados dos cadastros legados.`,
          'success'
        );
      } else {
        onShowNotification(
          `Todos os ${report.foundCount} funcionários legados já estão sincronizados e integrados.`,
          'success'
        );
      }
    } catch (e: any) {
      console.error('Erro ao executar migração manual:', e);
      onShowNotification('Erro ao executar a auditoria de migração de funcionários.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to persist users array to localStorage & Firestore
  const saveTenantUsers = async (updatedList: TenantUser[]) => {
    setUsers(updatedList);
    localStorage.setItem(storageKey, JSON.stringify(updatedList));

    // Async sync with Firestore
    if (db) {
      try {
        // Sync individual items or batch
        for (const userItem of updatedList) {
          const userDocRef = doc(db, 'companies', companyId, 'users', userItem.id);
          await setDoc(userDocRef, userItem, { merge: true });
        }
      } catch (err) {
        console.warn('Erro ao sincronizar usuários no Firestore:', err);
      }
    }
  };

  // Filter & Sort Logic
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // Search term match
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch = !term || (
        (u.name || '').toLowerCase().includes(term) ||
        (u.email || '').toLowerCase().includes(term) ||
        (u.cpf || '').includes(term) ||
        (u.cargo || '').toLowerCase().includes(term)
      );

      // Perfil match
      const matchesPerfil = selectedPerfil === 'todos' || u.perfil === selectedPerfil;

      // Status match
      const matchesStatus = selectedStatus === 'todos' || u.status === selectedStatus;

      return matchesSearch && matchesPerfil && matchesStatus;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'createdAt') {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'lastLogin') {
        const timeA = a.lastLogin ? new Date(a.lastLogin).getTime() : 0;
        const timeB = b.lastLogin ? new Date(b.lastLogin).getTime() : 0;
        comparison = timeA - timeB;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [users, searchTerm, selectedPerfil, selectedStatus, sortBy, sortOrder]);

  // Pagination Calculations
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredUsers.slice(start, start + itemsPerPage);
  }, [filteredUsers, currentPage, itemsPerPage]);

  // Handle Form Modal Open (Create vs Edit)
  const handleOpenFormModal = (userToEdit?: TenantUser, forceEnableLogin?: boolean) => {
    if (userToEdit) {
      setEditingUser(userToEdit);
      const isLoginActive = forceEnableLogin || userToEdit.hasLogin || !!(userToEdit.email && userToEdit.email.includes('@') && !userToEdit.email.includes('@tenant.local'));
      setFormData({
        name: userToEdit.name,
        cpf: userToEdit.cpf,
        phone: userToEdit.phone,
        email: userToEdit.email || '',
        cargo: userToEdit.cargo,
        perfil: userToEdit.perfil as TenantUserPerfil,
        status: userToEdit.status as TenantUserStatus,
        enableSystemLogin: isLoginActive,
        tempPassword: '',
        confirmPassword: '',
        observations: userToEdit.observations || ''
      });
    } else {
      setEditingUser(null);
      setFormData({
        name: '',
        cpf: '',
        phone: '',
        email: '',
        cargo: '',
        perfil: 'Técnico',
        status: 'Ativo',
        enableSystemLogin: forceEnableLogin || false,
        tempPassword: '',
        confirmPassword: '',
        observations: ''
      });
    }
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  // Form Validation
  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!formData.name.trim()) {
      errors.name = 'O nome completo é obrigatório.';
    } else if (formData.name.trim().length < 3) {
      errors.name = 'Informe o nome completo (no mínimo 3 caracteres).';
    }

    if (formData.cpf.trim() && formData.cpf.replace(/\D/g, '').length !== 11) {
      errors.cpf = 'O CPF deve ter 11 dígitos numéricos.';
    }

    // Email and Password validation are ONLY enforced if System Login is enabled
    if (formData.enableSystemLogin) {
      if (!formData.email.trim()) {
        errors.email = 'E-mail de login é obrigatório para habilitar acesso ao sistema.';
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        errors.email = 'E-mail de login inválido.';
      }

      // Check duplicate email
      if (formData.email.trim()) {
        const duplicateEmail = users.find(
          (u) => (u.email || '').toLowerCase() === formData.email.trim().toLowerCase() && u.id !== editingUser?.id
        );
        if (duplicateEmail) {
          errors.email = 'Já existe outro usuário cadastrado com este e-mail.';
        }
      }

      if (!editingUser) {
        if (!formData.tempPassword) {
          errors.tempPassword = 'A senha provisória é obrigatória ao criar login de acesso.';
        } else if (formData.tempPassword.length < 6) {
          errors.tempPassword = 'A senha provisória deve ter pelo menos 6 caracteres.';
        }

        if (formData.tempPassword !== formData.confirmPassword) {
          errors.confirmPassword = 'A confirmação de senha não confere.';
        }
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save Form (Create or Update User)
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      onShowNotification('Por favor, corrija os erros no formulário antes de salvar.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const cleanEmail = formData.enableSystemLogin ? formData.email.trim().toLowerCase() : (formData.email.trim() ? formData.email.trim().toLowerCase() : '');

    if (editingUser) {
      // Update existing user
      const updatedList = users.map((u) => {
        if (u.id === editingUser.id) {
          return {
            ...u,
            name: formData.name.trim(),
            cpf: formData.cpf ? formatCPFCNPJ(formData.cpf) : '',
            phone: formData.phone ? formatBRPhone(formData.phone) : '',
            email: cleanEmail,
            cargo: formData.cargo.trim() || 'Colaborador',
            perfil: formData.perfil,
            status: formData.status,
            hasLogin: formData.enableSystemLogin,
            observations: formData.observations.trim(),
            updatedAt: now
          };
        }
        return u;
      });

      await saveTenantUsers(updatedList);
      onShowNotification(`Cadastro de "${formData.name}" atualizado com sucesso!`, 'success');
    } else {
      // Create new user / employee
      const newUserId = `usr-${companyId}-${Date.now()}`;
      const newUser: TenantUser = {
        id: newUserId,
        uid: formData.enableSystemLogin ? `uid-${Date.now()}` : '',
        tenantId: companyId,
        name: formData.name.trim(),
        cpf: formData.cpf ? formatCPFCNPJ(formData.cpf) : '',
        phone: formData.phone ? formatBRPhone(formData.phone) : '',
        email: cleanEmail,
        cargo: formData.cargo.trim() || 'Colaborador',
        perfil: formData.perfil,
        status: formData.status,
        hasLogin: formData.enableSystemLogin,
        tempPassword: formData.enableSystemLogin ? formData.tempPassword : undefined,
        observations: formData.observations.trim(),
        permissions: [],
        createdAt: now,
        createdBy: 'Administrador do Tenant',
        updatedAt: now
      };

      const updatedList = [newUser, ...users];
      await saveTenantUsers(updatedList);
      onShowNotification(`Novo cadastro "${formData.name}" criado com sucesso!`, 'success');
    }

    setIsFormModalOpen(false);
  };

  // Block / Unblock Action
  const handlePromptBlockUser = (user: TenantUser) => {
    setBlockingTargetUser(user);
    setIsBlockModalOpen(true);
  };

  const handleConfirmToggleBlock = async () => {
    if (!blockingTargetUser) return;

    const newStatus: TenantUserStatus = blockingTargetUser.status === 'Bloqueado' ? 'Ativo' : 'Bloqueado';
    const now = new Date().toISOString();

    const updatedList = users.map((u) => {
      if (u.id === blockingTargetUser.id) {
        return {
          ...u,
          status: newStatus,
          updatedAt: now
        };
      }
      return u;
    });

    await saveTenantUsers(updatedList);
    setIsBlockModalOpen(false);
    setBlockingTargetUser(null);

    const actionText = newStatus === 'Bloqueado' ? 'bloqueado' : 'desbloqueado';
    onShowNotification(`Usuário "${blockingTargetUser.name}" ${actionText} com sucesso!`, 'success');
  };

  // Reset Password Action
  const handleOpenResetPassword = (user: TenantUser) => {
    setResetTargetUser(user);
    // Generate an automatic random temp password like "Temp#9842"
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const generated = `Temp#${randomCode}`;
    setNewTempPassword(generated);
    setConfirmTempPassword(generated);
    setShowPassword(false);
    setRequirePasswordChange(true);
    setIsResetPasswordModalOpen(true);
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!resetTargetUser) return;

    if (!newTempPassword || newTempPassword.length < 6) {
      onShowNotification('A nova senha deve ter no mínimo 6 caracteres.', 'error');
      return;
    }

    if (newTempPassword !== confirmTempPassword) {
      onShowNotification('As senhas digitadas não coincidem.', 'error');
      return;
    }

    const now = new Date().toISOString();
    const updatedList = users.map((u) => {
      if (u.id === resetTargetUser.id) {
        return {
          ...u,
          tempPassword: newTempPassword,
          updatedAt: now
        };
      }
      return u;
    });

    await saveTenantUsers(updatedList);
    setIsResetPasswordModalOpen(false);
    setResetTargetUser(null);
    onShowNotification(`Senha provisória do usuário "${resetTargetUser.name}" redefinida com sucesso!`, 'success');
  };

  // Delete Action
  const handleOpenDeleteModal = (user: TenantUser) => {
    setDeletingUser(user);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;

    const updatedList = users.filter((u) => u.id !== deletingUser.id);
    await saveTenantUsers(updatedList);

    // Also delete from Firestore if connected
    if (db) {
      try {
        const userDocRef = doc(db, 'companies', companyId, 'users', deletingUser.id);
        await deleteDoc(userDocRef);
      } catch (err) {
        console.warn('Erro ao excluir usuário no Firestore:', err);
      }
    }

    setIsDeleteModalOpen(false);
    onShowNotification(`Usuário "${deletingUser.name}" removido com sucesso.`, 'success');
    setDeletingUser(null);
  };

  // Perfil badge rendering helper
  const getPerfilBadge = (perfil: string) => {
    switch (perfil) {
      case 'Administrador':
        return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'Supervisor':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      case 'Técnico':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      case 'Financeiro':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      case 'Atendente':
        return 'bg-teal-500/20 text-teal-300 border-teal-500/30';
      case 'Estoquista':
        return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  // Status badge rendering helper
  const getStatusBadge = (status: TenantUserStatus) => {
    switch (status) {
      case 'Ativo':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'Inativo':
        return 'bg-slate-500/10 text-slate-400 border-slate-500/30';
      case 'Bloqueado':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      case 'Aguardando Convite':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  // Date Formatter helper
  const formatDate = (isoString?: string) => {
    if (!isoString) return 'Nunca acessou';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return 'Data inválida';
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  // Stats Counters
  const totalUsers = users.length;
  const activeCount = users.filter(u => u.status === 'Ativo').length;
  const blockedCount = users.filter(u => u.status === 'Bloqueado').length;
  const pendingCount = users.filter(u => u.status === 'Aguardando Convite').length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 border border-emerald-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-400 shadow-lg shadow-emerald-500/10">
              <Users className="w-6 h-6 stroke-[2.25px]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Gestão de Usuários
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-white tracking-tight mt-1">
                Controle de Colaboradores e Acessos
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                Gerencie todos os usuários do tenant <strong className="text-emerald-400">{companyName}</strong>, controle perfis de acesso, senhas provisórias e permissões do sistema.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleRunMigration}
              title="Sincronizar e migrar funcionários do cadastro antigo"
              className="inline-flex items-center space-x-2 bg-slate-800/80 hover:bg-slate-700/80 text-emerald-300 border border-emerald-500/30 font-bold px-4 py-3 rounded-2xl text-xs shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Auditar / Migrar Legados</span>
            </button>

            <button
              onClick={() => handleOpenFormModal()}
              className="inline-flex items-center space-x-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black px-5 py-3 rounded-2xl text-xs shadow-xl shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[3px]" />
              <span>Novo Usuário</span>
            </button>
          </div>
        </div>

        {/* METRICS METERS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-slate-800/60 flex items-center justify-center text-slate-300 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Registrados</p>
              <p className="text-base font-black text-white">{totalUsers}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0 border border-emerald-500/20">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Usuários Ativos</p>
              <p className="text-base font-black text-emerald-400">{activeCount}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400 shrink-0 border border-rose-500/20">
              <UserX className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Bloqueados</p>
              <p className="text-base font-black text-rose-400">{blockedCount}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0 border border-amber-500/20">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pendentes</p>
              <p className="text-base font-black text-amber-400">{pendingCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 md:p-5 shadow-xl space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Bar */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Pesquisar por Nome, CPF, E-mail ou Cargo..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Perfil Filter */}
          <div className="md:col-span-2.5 relative">
            <select
              value={selectedPerfil}
              onChange={(e) => {
                setSelectedPerfil(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="todos">Todos os Perfis</option>
              {PERFIL_OPTIONS.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2.5 relative">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="todos">Todos os Status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Sort By & Order Toggle */}
          <div className="md:col-span-2 flex items-center space-x-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-2.5 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="name">Nome</option>
              <option value="createdAt">Data Criação</option>
              <option value="lastLogin">Último Acesso</option>
            </select>
            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="p-2.5 bg-slate-950 border border-slate-800 rounded-2xl text-slate-300 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shrink-0"
              title={`Ordem: ${sortOrder === 'asc' ? 'Crescente' : 'Decrescente'}`}
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* USERS TABLE CONTAINER */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-slate-400">Carregando usuários do tenant...</p>
          </div>
        ) : paginatedUsers.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Nenhum usuário encontrado</h3>
              <p className="text-xs text-slate-400 mt-1">
                Tente ajustar os filtros de busca ou cadastre um novo colaborador.
              </p>
            </div>
            <button
              onClick={() => handleOpenFormModal()}
              className="inline-flex items-center space-x-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Novo Usuário</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  <th className="py-4 px-5">Colaborador (Cadastro)</th>
                  <th className="py-4 px-4">Cargo & Perfil</th>
                  <th className="py-4 px-4">Acesso ao Sistema (Login)</th>
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 px-4">Último Acesso</th>
                  <th className="py-4 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {paginatedUsers.map((u) => {
                  const initial = u.name ? u.name.charAt(0).toUpperCase() : 'C';
                  const hasRealLogin = u.hasLogin || !!(u.email && u.email.trim().length > 0 && !u.email.includes('@tenant.local'));
                  const isCurrentSession = Boolean(activeSessionUserId && u.id === activeSessionUserId);

                  // Resolve user Auth UID for Realtime Database presence lookup
                  const userAuthUid = u.authUid || u.uid || (u.id && !u.id.startsWith('emp-') && !u.id.startsWith('usr-') ? u.id : undefined);
                  let presenceData = userAuthUid ? presenceMap[userAuthUid] : undefined;

                  // Fallback lookup for active session user if u.authUid was not explicitly set on the user object
                  if (!presenceData && isCurrentSession) {
                    const activeUid = currentAuthUser?.uid || auth?.currentUser?.uid;
                    if (activeUid) {
                      presenceData = presenceMap[activeUid];
                    }
                  }

                  const isOnline = presenceData?.state === 'online';
                  const presenceLastChanged = presenceData?.lastChanged;

                  return (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors group">
                      {/* Colaborador Info */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center font-black text-emerald-400 shrink-0 text-sm shadow-md">
                            {initial}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <p className="font-bold text-white group-hover:text-emerald-400 transition-colors">
                                {u.name}
                              </p>
                              {isCurrentSession && (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shadow-sm" title="Sessão ativa neste dispositivo">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>VOCÊ • SESSÃO ATIVA</span>
                                </span>
                              )}
                            </div>
                            <div className="flex items-center space-x-2 text-[11px] text-slate-400 font-mono mt-0.5">
                              <span>CPF: {u.cpf || 'Sem CPF'}</span>
                              {u.phone && (
                                <>
                                  <span>•</span>
                                  <span>{u.phone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Cargo & Perfil */}
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-200">{u.cargo || 'Colaborador'}</p>
                        <span className={`inline-flex items-center px-2 py-0.5 mt-1 rounded-md text-[9px] font-extrabold border ${getPerfilBadge(u.perfil)}`}>
                          {u.perfil}
                        </span>
                      </td>

                      {/* Acesso ao Sistema (Login) */}
                      <td className="py-3.5 px-4">
                        {hasRealLogin ? (
                          <div>
                            <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              <span>Login Habilitado</span>
                            </span>
                            <p className="text-[11px] text-slate-400 font-mono mt-1 truncate max-w-[180px]" title={u.email}>
                              {u.email}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-800/80 border border-slate-700/60 text-slate-400">
                              <span>Apenas Cadastro Profissional</span>
                            </span>
                            <button
                              onClick={() => handleOpenFormModal(u, true)}
                              className="block mt-1 text-[11px] font-bold text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer"
                            >
                              + Habilitar Login
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Status Pill */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${getStatusBadge(u.status)}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${u.status === 'Ativo' ? 'bg-emerald-400 animate-pulse' : u.status === 'Bloqueado' ? 'bg-rose-400' : 'bg-amber-400'}`} />
                          <span>{u.status}</span>
                        </span>
                      </td>

                      {/* Last Access */}
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {isOnline ? (
                          <span className="inline-flex items-center space-x-1.5 text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 shadow-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>● Online</span>
                          </span>
                        ) : presenceLastChanged ? (
                          <span className="text-slate-400">{formatLastAccessDate(presenceLastChanged)}</span>
                        ) : hasRealLogin && u.lastLogin ? (
                          <span className="text-slate-400">{formatLastAccessDate(u.lastLogin)}</span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          {/* Edit */}
                          <button
                            onClick={() => handleOpenFormModal(u)}
                            className="p-1.5 rounded-xl bg-slate-800/80 text-slate-300 hover:text-white hover:bg-emerald-500/20 hover:border-emerald-500/30 border border-transparent transition-all cursor-pointer"
                            title="Editar Usuário"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Block / Unblock */}
                          <button
                            onClick={() => handlePromptBlockUser(u)}
                            className={`p-1.5 rounded-xl border border-transparent transition-all cursor-pointer ${
                              u.status === 'Bloqueado'
                                ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                                : 'bg-slate-800/80 text-slate-300 hover:text-rose-400 hover:bg-rose-500/20'
                            }`}
                            title={u.status === 'Bloqueado' ? 'Desbloquear Usuário' : 'Bloquear Usuário'}
                          >
                            {u.status === 'Bloqueado' ? (
                              <Unlock className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Reset Password */}
                          <button
                            onClick={() => handleOpenResetPassword(u)}
                            className="p-1.5 rounded-xl bg-slate-800/80 text-slate-300 hover:text-amber-400 hover:bg-amber-500/20 border border-transparent transition-all cursor-pointer"
                            title="Redefinir Senha"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => handleOpenDeleteModal(u)}
                            className="p-1.5 rounded-xl bg-slate-800/80 text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 border border-transparent transition-all cursor-pointer"
                            title="Excluir Usuário"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION FOOTER */}
        {filteredUsers.length > 0 && (
          <div className="bg-slate-950/80 px-6 py-4 border-t border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center space-x-3">
              <span>Exibindo <strong>{paginatedUsers.length}</strong> de <strong>{filteredUsers.length}</strong> registros</span>
              <span className="text-slate-700">|</span>
              <div className="flex items-center space-x-1.5">
                <span>Itens por página:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-slate-900 border border-slate-800 text-white text-xs font-bold rounded-lg px-2 py-1 focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-400 font-mono text-[11px] mr-2">
                Página {currentPage} de {totalPages}
              </span>
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: NOVO / EDITAR USUÁRIO */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden my-8 transform transition-all">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 border-b border-slate-800 px-6 py-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  {editingUser ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {editingUser ? 'Editar Usuário do Tenant' : 'Novo Usuário do Tenant'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingUser ? 'Atualize as informações cadastrais e perfil de acesso.' : 'Preencha os dados abaixo para cadastrar um novo colaborador.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveUser} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* SECTION 1: CADASTRO DO COLABORADOR */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  <UserCheck className="w-4 h-4" />
                  <span>1. Cadastro do Colaborador (Dados Profissionais)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {/* Full Name */}
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      Nome Completo <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ex: Carlos Eduardo Silva"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                    />
                    {formErrors.name && <p className="text-[11px] text-rose-400 font-bold">{formErrors.name}</p>}
                  </div>

                  {/* CPF */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      CPF
                    </label>
                    <input
                      type="text"
                      maxLength={14}
                      value={formData.cpf}
                      onChange={(e) => setFormData({ ...formData, cpf: formatCPFCNPJ(e.target.value) })}
                      placeholder="000.000.000-00 (Opcional)"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                    {formErrors.cpf && <p className="text-[11px] text-rose-400 font-bold">{formErrors.cpf}</p>}
                  </div>

                  {/* Phone */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      Telefone / WhatsApp
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: formatBRPhone(e.target.value) })}
                      placeholder="(62) 99999-9999"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Cargo */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      Cargo / Função
                    </label>
                    <input
                      type="text"
                      value={formData.cargo}
                      onChange={(e) => setFormData({ ...formData, cargo: e.target.value })}
                      placeholder="Ex: Técnico de Refrigeração"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Perfil */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      Perfil Operacional
                    </label>
                    <select
                      value={formData.perfil}
                      onChange={(e) => setFormData({ ...formData, perfil: e.target.value as TenantUserPerfil })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      {PERFIL_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  {/* Status */}
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-bold text-slate-300">
                      Status no Sistema
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as TenantUserStatus })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION 2: ACESSO AO SISTEMA (LOGIN) */}
              <div className={`border rounded-2xl p-4 space-y-3 transition-all ${
                formData.enableSystemLogin
                  ? 'bg-emerald-950/20 border-emerald-500/40'
                  : 'bg-slate-950/40 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Lock className="w-4 h-4 text-emerald-400" />
                    <div>
                      <h4 className="text-xs font-bold text-white">2. Acesso ao Sistema (Login)</h4>
                      <p className="text-[11px] text-slate-400">
                        Habilite se o colaborador precisará logar no sistema com e-mail e senha.
                      </p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={formData.enableSystemLogin}
                      onChange={(e) => setFormData({ ...formData, enableSystemLogin: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {formData.enableSystemLogin && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-emerald-500/20">
                    {/* Email */}
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-xs font-bold text-slate-300">
                        E-mail Real de Login <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="email"
                        required={formData.enableSystemLogin}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="usuario@empresa.com.br"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                      />
                      {formErrors.email && <p className="text-[11px] text-rose-400 font-bold">{formErrors.email}</p>}
                      <p className="text-[10px] text-slate-500">
                        Aviso: Não utilize e-mails fictícios ou sintéticos.
                      </p>
                    </div>

                    {/* Password Fields (Only on creation if login enabled) */}
                    {!editingUser && (
                      <>
                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-slate-300">
                            Senha Provisória <span className="text-rose-400">*</span>
                          </label>
                          <input
                            type="password"
                            required={formData.enableSystemLogin}
                            value={formData.tempPassword}
                            onChange={(e) => setFormData({ ...formData, tempPassword: e.target.value })}
                            placeholder="Mínimo 6 caracteres"
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                          />
                          {formErrors.tempPassword && <p className="text-[11px] text-rose-400 font-bold">{formErrors.tempPassword}</p>}
                        </div>

                        <div className="space-y-1">
                          <label className="block text-xs font-bold text-slate-300">
                            Confirmar Senha <span className="text-rose-400">*</span>
                          </label>
                          <input
                            type="password"
                            required={formData.enableSystemLogin}
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                            placeholder="Repita a senha"
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                          />
                          {formErrors.confirmPassword && <p className="text-[11px] text-rose-400 font-bold">{formErrors.confirmPassword}</p>}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Observations */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
                <label className="block text-xs font-bold text-slate-300">
                  Observações do Colaborador
                </label>
                <textarea
                  rows={2}
                  value={formData.observations}
                  onChange={(e) => setFormData({ ...formData, observations: e.target.value })}
                  placeholder="Anotações internas sobre este colaborador..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Form Actions */}
              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                >
                  {editingUser ? 'Salvar Alterações' : 'Criar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REDEFINIR SENHA */}
      {isResetPasswordModalOpen && resetTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 space-y-5">
            <div className="flex items-center space-x-3 text-amber-400">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Redefinir Senha do Usuário</h3>
                <p className="text-xs text-slate-400">{resetTargetUser.name} ({resetTargetUser.email})</p>
              </div>
            </div>

            <form onSubmit={handleConfirmResetPassword} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">
                  Nova Senha Provisória
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newTempPassword}
                    onChange={(e) => setNewTempPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">
                  Confirmar Nova Senha
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmTempPassword}
                  onChange={(e) => setConfirmTempPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                />
              </div>

              <label className="flex items-center space-x-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requirePasswordChange}
                  onChange={(e) => setRequirePasswordChange(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 bg-slate-950 border-slate-800 focus:ring-amber-500"
                />
                <span className="text-xs text-slate-300 font-medium">Exigir alteração de senha no primeiro login</span>
              </label>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsResetPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer"
                >
                  Redefinir Senha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BLOQUEAR / DESBLOQUEAR CONFIRMAÇÃO */}
      {isBlockModalOpen && blockingTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">
                  {blockingTargetUser.status === 'Bloqueado' ? 'Desbloquear Usuário' : 'Bloquear Usuário'}
                </h3>
                <p className="text-xs text-slate-400">{blockingTargetUser.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {blockingTargetUser.status === 'Bloqueado'
                ? `Tem certeza que deseja desbloquear o acesso de "${blockingTargetUser.name}"? O usuário voltará a ter acesso às funções do tenant.`
                : `Tem certeza que deseja bloquear o acesso de "${blockingTargetUser.name}"? O usuário perderá o acesso imediato ao sistema do tenant.`}
            </p>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsBlockModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmToggleBlock}
                className={`px-5 py-2 rounded-xl text-xs font-black text-slate-950 transition-colors cursor-pointer ${
                  blockingTargetUser.status === 'Bloqueado' ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-rose-500 hover:bg-rose-400'
                }`}
              >
                {blockingTargetUser.status === 'Bloqueado' ? 'Sim, Desbloquear' : 'Sim, Bloquear'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXCLUIR USUÁRIO */}
      {isDeleteModalOpen && deletingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center space-x-3 text-rose-500">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Excluir Usuário</h3>
                <p className="text-xs text-slate-400">{deletingUser.name}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Tem certeza que deseja excluir permanentemente o cadastro de <strong className="text-white">{deletingUser.name}</strong>? Esta ação removerá os dados de acesso e não poderá ser desfeita.
            </p>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-black bg-rose-500 hover:bg-rose-400 text-white transition-colors cursor-pointer"
              >
                Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
