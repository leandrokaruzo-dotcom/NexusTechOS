import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, Plus, Search, Filter, ArrowUpDown, ChevronLeft, ChevronRight, 
  Edit3, Copy, Power, Trash2, X, Check, AlertTriangle, Users, Key, 
  CheckSquare, Square, ChevronDown, ChevronUp, Lock, Sparkles, RefreshCw,
  Info, FileText, CheckCircle2, ShieldAlert
} from 'lucide-react';
import { TenantRole, TenantUser } from '../types';
import { getTenantKey } from '../utils/storage';
import { 
  PERMISSION_GROUPS, 
  getDefaultTenantRoles, 
  ALL_PERMISSION_IDS,
  PermissionGroup 
} from '../utils/tenantPermissions';
import { db, setDoc, deleteDoc } from '../firebase';
import { doc, collection, getDocs } from 'firebase/firestore';

interface TenantRolesManagerProps {
  companyId: string;
  companyName: string;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function TenantRolesManager({
  companyId,
  companyName,
  onShowNotification
}: TenantRolesManagerProps) {
  // State for Roles & Users list
  const [roles, setRoles] = useState<TenantRole[]>([]);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search, Filter & Sort State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'Ativo' | 'Inativo'>('todos');
  const [sortBy, setSortBy] = useState<'name' | 'createdAt' | 'userCount'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Form Modal State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<TenantRole | null>(null);

  // Form Fields
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [roleStatus, setRoleStatus] = useState<'Ativo' | 'Inativo'>('Ativo');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [roleObservations, setRoleObservations] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Accordion state for permission groups in modal
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    dashboard: true,
    os: true,
    clients: true,
    equipment: true,
    stock: true,
    financial: true,
    schedule: true,
    library: true,
    ai: true,
    users: true,
    settings: true
  });

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingRole, setDeletingRole] = useState<TenantRole | null>(null);

  const rolesStorageKey = getTenantKey('roles', companyId);
  const usersStorageKey = getTenantKey('users', companyId);

  // Load Roles & Users
  useEffect(() => {
    let isMounted = true;

    async function loadRolesAndUsers() {
      setLoading(true);
      try {
        // 1. Load users to calculate user counts per role
        const localUsersData = localStorage.getItem(usersStorageKey);
        let loadedUsers: TenantUser[] = [];
        if (localUsersData) {
          try {
            loadedUsers = JSON.parse(localUsersData);
          } catch (e) {
            console.error('Erro ao ler usuários localmente:', e);
          }
        }
        if (isMounted) setUsers(loadedUsers);

        // 2. Load roles from local storage
        const localRolesData = localStorage.getItem(rolesStorageKey);
        let loadedRoles: TenantRole[] = [];

        if (localRolesData) {
          try {
            loadedRoles = JSON.parse(localRolesData);
          } catch (e) {
            console.error('Erro ao ler cargos localmente:', e);
          }
        }

        // 3. Try loading from Firestore if available
        if (db) {
          try {
            const rolesRef = collection(db, 'companies', companyId, 'roles');
            const snapshot = await getDocs(rolesRef);
            if (!snapshot.empty) {
              const fsRoles: TenantRole[] = [];
              snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                fsRoles.push({
                  id: docSnap.id,
                  tenantId: data.tenantId || companyId,
                  name: data.name || '',
                  description: data.description || '',
                  status: data.status || 'Ativo',
                  permissions: data.permissions || [],
                  isSystemRole: data.isSystemRole || false,
                  observations: data.observations || '',
                  createdAt: data.createdAt || new Date().toISOString(),
                  updatedAt: data.updatedAt || ''
                });
              });
              if (fsRoles.length > 0) {
                loadedRoles = fsRoles;
              }
            }
          } catch (fsErr) {
            console.warn('Busca de cargos no Firestore falhou, usando localStorage:', fsErr);
          }
        }

        // 4. Seed default roles if empty
        if (loadedRoles.length === 0) {
          loadedRoles = getDefaultTenantRoles(companyId);
          localStorage.setItem(rolesStorageKey, JSON.stringify(loadedRoles));

          // Async sync to Firestore
          if (db) {
            loadedRoles.forEach(async (r) => {
              try {
                const roleDocRef = doc(db, 'companies', companyId, 'roles', r.id);
                await setDoc(roleDocRef, r);
              } catch (e) {
                // Ignore seed fail
              }
            });
          }
        }

        if (isMounted) {
          setRoles(loadedRoles);
        }
      } catch (err) {
        console.error('Erro ao carregar cargos do tenant:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadRolesAndUsers();

    return () => {
      isMounted = false;
    };
  }, [companyId, rolesStorageKey, usersStorageKey]);

  // Helper to save roles array
  const saveTenantRoles = async (updatedRoles: TenantRole[]) => {
    setRoles(updatedRoles);
    localStorage.setItem(rolesStorageKey, JSON.stringify(updatedRoles));

    if (db) {
      try {
        for (const roleItem of updatedRoles) {
          const roleDocRef = doc(db, 'companies', companyId, 'roles', roleItem.id);
          await setDoc(roleDocRef, roleItem, { merge: true });
        }
      } catch (err) {
        console.warn('Erro ao salvar cargos no Firestore:', err);
      }
    }
  };

  // Compute user count map for each role
  const userCountPerRole = useMemo(() => {
    const map: Record<string, number> = {};

    users.forEach((u) => {
      if (u.roleId) {
        map[u.roleId] = (map[u.roleId] || 0) + 1;
      } else if (u.perfil) {
        // match by name if roleId isn't explicitly set
        const matchedRole = roles.find(r => (r.name || '').toLowerCase() === (u.perfil || '').toLowerCase());
        if (matchedRole) {
          map[matchedRole.id] = (map[matchedRole.id] || 0) + 1;
        }
      }
    });

    return map;
  }, [users, roles]);

  // Filter & Sort Roles
  const filteredRoles = useMemo(() => {
    return roles.filter((r) => {
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch = !term || (
        (r.name || '').toLowerCase().includes(term) ||
        (r.description || '').toLowerCase().includes(term)
      );

      const matchesStatus = statusFilter === 'todos' || r.status === statusFilter;

      return matchesSearch && matchesStatus;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (sortBy === 'createdAt') {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortBy === 'userCount') {
        const countA = userCountPerRole[a.id] || 0;
        const countB = userCountPerRole[b.id] || 0;
        comparison = countA - countB;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [roles, searchTerm, statusFilter, sortBy, sortOrder, userCountPerRole]);

  // Pagination
  const totalPages = Math.ceil(filteredRoles.length / itemsPerPage) || 1;
  const paginatedRoles = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRoles.slice(start, start + itemsPerPage);
  }, [filteredRoles, currentPage, itemsPerPage]);

  // Open Form Modal (Create or Edit)
  const handleOpenFormModal = (roleToEdit?: TenantRole) => {
    if (roleToEdit) {
      setEditingRole(roleToEdit);
      setRoleName(roleToEdit.name);
      setRoleDescription(roleToEdit.description);
      setRoleStatus(roleToEdit.status);
      setSelectedPermissions([...roleToEdit.permissions]);
      setRoleObservations(roleToEdit.observations || '');
    } else {
      setEditingRole(null);
      setRoleName('');
      setRoleDescription('');
      setRoleStatus('Ativo');
      setSelectedPermissions([]);
      setRoleObservations('');
    }
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  // Open Duplicate Modal
  const handleDuplicateRole = (roleToDuplicate: TenantRole) => {
    const newRole: TenantRole = {
      id: `role-${companyId}-${Date.now()}`,
      tenantId: companyId,
      name: `${roleToDuplicate.name} (Cópia)`,
      description: roleToDuplicate.description,
      status: 'Ativo',
      permissions: [...roleToDuplicate.permissions],
      isSystemRole: false,
      observations: `Copiado de ${roleToDuplicate.name}`,
      createdAt: new Date().toISOString()
    };

    const updatedRoles = [newRole, ...roles];
    saveTenantRoles(updatedRoles);
    onShowNotification(`Cargo "${newRole.name}" duplicado com sucesso!`, 'success');
  };

  // Toggle Role Status (Ativar / Desativar)
  const handleToggleStatus = async (role: TenantRole) => {
    const newStatus: 'Ativo' | 'Inativo' = role.status === 'Ativo' ? 'Inativo' : 'Ativo';
    const now = new Date().toISOString();

    const updatedRoles = roles.map((r) => {
      if (r.id === role.id) {
        return {
          ...r,
          status: newStatus,
          updatedAt: now
        };
      }
      return r;
    });

    await saveTenantRoles(updatedRoles);
    onShowNotification(`Cargo "${role.name}" ${newStatus === 'Ativo' ? 'ativado' : 'desativado'} com sucesso!`, 'success');
  };

  // Permission selection helpers
  const handleTogglePermission = (permId: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permId) ? prev.filter(id => id !== permId) : [...prev, permId]
    );
  };

  const handleToggleCategoryPermissions = (group: PermissionGroup) => {
    const groupPermIds = group.permissions.map(p => p.id);
    const allSelected = groupPermIds.every(id => selectedPermissions.includes(id));

    if (allSelected) {
      // Uncheck all in group
      setSelectedPermissions(prev => prev.filter(id => !groupPermIds.includes(id)));
    } else {
      // Check all in group
      setSelectedPermissions(prev => Array.from(new Set([...prev, ...groupPermIds])));
    }
  };

  const handleSelectAllPermissions = () => {
    if (selectedPermissions.length === ALL_PERMISSION_IDS.length) {
      setSelectedPermissions([]);
    } else {
      setSelectedPermissions([...ALL_PERMISSION_IDS]);
    }
  };

  const toggleAccordionGroup = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Form Validation
  const validateForm = () => {
    const errors: Record<string, string> = {};

    if (!roleName.trim()) {
      errors.name = 'O nome do cargo é obrigatório.';
    } else if (roleName.trim().length < 3) {
      errors.name = 'Informe um nome com pelo menos 3 caracteres.';
    }

    // Duplicate name check
    const duplicate = roles.find(
      r => (r.name || '').toLowerCase() === roleName.trim().toLowerCase() && r.id !== editingRole?.id
    );
    if (duplicate) {
      errors.name = 'Já existe um cargo com este nome no tenant.';
    }

    if (selectedPermissions.length === 0) {
      errors.permissions = 'Selecione pelo menos uma permissão para este cargo.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save Role
  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      onShowNotification('Corrija os erros do formulário antes de salvar.', 'error');
      return;
    }

    const now = new Date().toISOString();

    if (editingRole) {
      // Update existing role
      const updatedRoles = roles.map((r) => {
        if (r.id === editingRole.id) {
          return {
            ...r,
            name: roleName.trim(),
            description: roleDescription.trim(),
            status: roleStatus,
            permissions: selectedPermissions,
            observations: roleObservations.trim(),
            updatedAt: now
          };
        }
        return r;
      });

      await saveTenantRoles(updatedRoles);
      onShowNotification(`Cargo "${roleName}" atualizado com sucesso! Todos os usuários vinculados receberam as novas permissões.`, 'success');
    } else {
      // Create new role
      const newRole: TenantRole = {
        id: `role-${companyId}-${Date.now()}`,
        tenantId: companyId,
        name: roleName.trim(),
        description: roleDescription.trim(),
        status: roleStatus,
        permissions: selectedPermissions,
        isSystemRole: false,
        observations: roleObservations.trim(),
        createdAt: now,
        updatedAt: now
      };

      const updatedRoles = [newRole, ...roles];
      await saveTenantRoles(updatedRoles);
      onShowNotification(`Cargo "${roleName}" criado com sucesso!`, 'success');
    }

    setIsFormModalOpen(false);
  };

  // Open Delete Modal
  const handleOpenDeleteModal = (role: TenantRole) => {
    if (role.isSystemRole) {
      onShowNotification('Cargos padrão do sistema não podem ser excluídos. Você pode desativá-los.', 'error');
      return;
    }

    const count = userCountPerRole[role.id] || 0;
    if (count > 0) {
      onShowNotification(`Não é possível excluir o cargo "${role.name}" pois possui ${count} usuário(s) vinculado(s). Reatribua os usuários primeiro.`, 'error');
      return;
    }

    setDeletingRole(role);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingRole) return;

    const updatedRoles = roles.filter(r => r.id !== deletingRole.id);
    await saveTenantRoles(updatedRoles);

    if (db) {
      try {
        const roleDocRef = doc(db, 'companies', companyId, 'roles', deletingRole.id);
        await deleteDoc(roleDocRef);
      } catch (err) {
        console.warn('Erro ao excluir cargo no Firestore:', err);
      }
    }

    setIsDeleteModalOpen(false);
    onShowNotification(`Cargo "${deletingRole.name}" removido com sucesso.`, 'success');
    setDeletingRole(null);
  };

  // Date Formatter
  const formatDate = (isoString?: string) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return isoString;
    }
  };

  // Metrics
  const totalRoles = roles.length;
  const activeRolesCount = roles.filter(r => r.status === 'Ativo').length;
  const totalAssignedUsers = Object.values(userCountPerRole).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-purple-950 via-slate-900 to-slate-950 border border-purple-500/20 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center shrink-0 text-purple-400 shadow-lg shadow-purple-500/10">
              <Shield className="w-6 h-6 stroke-[2.25px]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  Modelos de Acesso
                </span>
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-white tracking-tight mt-1">
                Gestão de Cargos e Permissões
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                Crie e edite modelos de permissão para a <strong className="text-purple-300">{companyName}</strong>. Ao alterar um cargo, todos os colaboradores vinculados receberão automaticamente as novas permissões.
              </p>
            </div>
          </div>

          <button
            onClick={() => handleOpenFormModal()}
            className="inline-flex items-center space-x-2 bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white font-black px-5 py-3 rounded-2xl text-xs shadow-xl shadow-purple-500/20 transition-all cursor-pointer active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3px]" />
            <span>Novo Cargo</span>
          </button>
        </div>

        {/* METRICS METERS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0 border border-purple-500/20">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total de Cargos</p>
              <p className="text-base font-black text-white">{totalRoles}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0 border border-emerald-500/20">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cargos Ativos</p>
              <p className="text-base font-black text-emerald-400">{activeRolesCount}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0 border border-blue-500/20">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Usuários Vinculados</p>
              <p className="text-base font-black text-blue-400">{totalAssignedUsers}</p>
            </div>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3.5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400 shrink-0 border border-amber-500/20">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Módulos Mapeados</p>
              <p className="text-base font-black text-amber-400">{PERMISSION_GROUPS.length} Grupos</p>
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 md:p-5 shadow-xl space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Bar */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Pesquisar por Nome do Cargo ou Descrição..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-colors"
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

          {/* Status Filter */}
          <div className="md:col-span-3 relative">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-3 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="todos">Todos os Status</option>
              <option value="Ativo">Somente Ativos</option>
              <option value="Inativo">Somente Inativos</option>
            </select>
          </div>

          {/* Sort By & Order Toggle */}
          <div className="md:col-span-3 flex items-center space-x-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-2.5 py-2.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-purple-500 cursor-pointer"
            >
              <option value="name">Nome</option>
              <option value="userCount">Qtd Usuários</option>
              <option value="createdAt">Data Criação</option>
            </select>
            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="p-2.5 bg-slate-950 border border-slate-800 rounded-2xl text-slate-300 hover:text-purple-400 hover:border-purple-500/50 transition-colors shrink-0"
              title={`Ordem: ${sortOrder === 'asc' ? 'Crescente' : 'Decrescente'}`}
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ROLES TABLE */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-slate-400">Carregando modelos de cargo...</p>
          </div>
        ) : paginatedRoles.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
              <Shield className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Nenhum cargo encontrado</h3>
              <p className="text-xs text-slate-400 mt-1">
                Ajuste os filtros de busca ou crie um novo modelo de permissões.
              </p>
            </div>
            <button
              onClick={() => handleOpenFormModal()}
              className="inline-flex items-center space-x-2 bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Novo Cargo</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  <th className="py-4 px-5">Nome do Cargo</th>
                  <th className="py-4 px-4">Descrição</th>
                  <th className="py-4 px-4 text-center">Usuários</th>
                  <th className="py-4 px-4">Status</th>
                  <th className="py-4 px-4">Data Criação</th>
                  <th className="py-4 px-4">Última Alteração</th>
                  <th className="py-4 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {paginatedRoles.map((role) => {
                  const assignedCount = userCountPerRole[role.id] || 0;
                  const isAllPerms = role.permissions.length === ALL_PERMISSION_IDS.length;

                  return (
                    <tr key={role.id} className="hover:bg-slate-800/40 transition-colors group">
                      {/* Name & Badge */}
                      <td className="py-4 px-5">
                        <div className="flex items-center space-x-3">
                          <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 border ${
                            role.isSystemRole 
                              ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' 
                              : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                          }`}>
                            <Shield className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-white group-hover:text-purple-300 transition-colors">
                                {role.name}
                              </p>
                              {role.isSystemRole && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-slate-800 text-slate-400 border border-slate-700">
                                  Sistema
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {isAllPerms ? 'Acesso Total (Todas Permissões)' : `${role.permissions.length} de ${ALL_PERMISSION_IDS.length} permissões`}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="py-4 px-4 max-w-xs text-slate-300 font-medium truncate" title={role.description}>
                        {role.description || 'Sem descrição informada.'}
                      </td>

                      {/* User Count */}
                      <td className="py-4 px-4 text-center">
                        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-slate-950 border border-slate-800 text-slate-200">
                          <Users className="w-3.5 h-3.5 text-purple-400" />
                          <span>{assignedCount}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                          role.status === 'Ativo'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                            : 'bg-slate-500/10 text-slate-400 border-slate-500/30'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${role.status === 'Ativo' ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                          <span>{role.status}</span>
                        </span>
                      </td>

                      {/* Created At */}
                      <td className="py-4 px-4 text-slate-400 font-mono text-[11px]">
                        {formatDate(role.createdAt)}
                      </td>

                      {/* Updated At */}
                      <td className="py-4 px-4 text-slate-400 font-mono text-[11px]">
                        {formatDate(role.updatedAt || role.createdAt)}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          {/* Edit */}
                          <button
                            onClick={() => handleOpenFormModal(role)}
                            className="p-1.5 rounded-xl bg-slate-800/80 text-slate-300 hover:text-white hover:bg-purple-500/20 hover:border-purple-500/30 border border-transparent transition-all cursor-pointer"
                            title="Editar Permissões do Cargo"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Duplicate */}
                          <button
                            onClick={() => handleDuplicateRole(role)}
                            className="p-1.5 rounded-xl bg-slate-800/80 text-slate-300 hover:text-indigo-300 hover:bg-indigo-500/20 border border-transparent transition-all cursor-pointer"
                            title="Duplicar Cargo"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {/* Activate / Deactivate */}
                          <button
                            onClick={() => handleToggleStatus(role)}
                            className={`p-1.5 rounded-xl border border-transparent transition-all cursor-pointer ${
                              role.status === 'Ativo'
                                ? 'bg-slate-800/80 text-slate-300 hover:text-amber-400 hover:bg-amber-500/20'
                                : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                            }`}
                            title={role.status === 'Ativo' ? 'Desativar Cargo' : 'Ativar Cargo'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => handleOpenDeleteModal(role)}
                            disabled={role.isSystemRole || assignedCount > 0}
                            className={`p-1.5 rounded-xl border border-transparent transition-all ${
                              role.isSystemRole || assignedCount > 0
                                ? 'opacity-30 cursor-not-allowed text-slate-600'
                                : 'bg-slate-800/80 text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 cursor-pointer'
                            }`}
                            title={
                              role.isSystemRole 
                                ? 'Cargo do sistema não pode ser excluído' 
                                : assignedCount > 0 
                                ? 'Não pode excluir cargo com usuários vinculados' 
                                : 'Excluir Cargo'
                            }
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
        {filteredRoles.length > 0 && (
          <div className="bg-slate-950/80 px-6 py-4 border-t border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center space-x-3">
              <span>Exibindo <strong>{paginatedRoles.length}</strong> de <strong>{filteredRoles.length}</strong> cargos</span>
              <span className="text-slate-700">|</span>
              <div className="flex items-center space-x-1.5">
                <span>Itens por página:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-slate-900 border border-slate-800 text-white text-xs font-bold rounded-lg px-2 py-1 focus:outline-none focus:border-purple-500 cursor-pointer"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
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

      {/* MODAL: NOVO / EDITAR CARGO */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden my-6 transform transition-all">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-purple-950 via-slate-900 to-slate-950 border-b border-slate-800 px-6 py-5 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                  {editingRole ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {editingRole ? `Editar Cargo: ${editingRole.name}` : 'Criar Novo Modelo de Cargo'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingRole ? 'Altere o nome e selecione as permissões atribuídas a este cargo.' : 'Configure as permissões de acesso por grupo de funcionalidade.'}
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
            <form onSubmit={handleSaveRole} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
              {/* TOP FIELDS */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Nome do Cargo */}
                <div className="md:col-span-7 space-y-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Nome do Cargo <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="Ex: Supervisor de Campo / Analista Financeiro"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 font-medium"
                  />
                  {formErrors.name && <p className="text-[11px] text-rose-400 font-bold">{formErrors.name}</p>}
                </div>

                {/* Status */}
                <div className="md:col-span-5 space-y-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Status do Cargo <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={roleStatus}
                    onChange={(e) => setRoleStatus(e.target.value as 'Ativo' | 'Inativo')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>

                {/* Descrição */}
                <div className="md:col-span-12 space-y-1">
                  <label className="block text-xs font-bold text-slate-300">
                    Descrição das Responsabilidades
                  </label>
                  <input
                    type="text"
                    value={roleDescription}
                    onChange={(e) => setRoleDescription(e.target.value)}
                    placeholder="Resumo das atribuições e escopo deste perfil..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* PERMISSIONS MATRIX BAR */}
              <div className="border-t border-slate-800 pt-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Key className="w-4 h-4 text-purple-400" />
                      <span>Matriz de Permissões por Módulo</span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {selectedPermissions.length} de {ALL_PERMISSION_IDS.length} permissões selecionadas.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectAllPermissions}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-purple-500/20 text-purple-300 border border-slate-700 hover:border-purple-500/30 text-xs font-bold transition-all cursor-pointer shrink-0"
                  >
                    {selectedPermissions.length === ALL_PERMISSION_IDS.length ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        <span>Desmarcar Todas</span>
                      </>
                    ) : (
                      <>
                        <CheckSquare className="w-3.5 h-3.5" />
                        <span>Selecionar Todas</span>
                      </>
                    )}
                  </button>
                </div>

                {formErrors.permissions && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-rose-400 text-xs font-bold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{formErrors.permissions}</span>
                  </div>
                )}

                {/* PERMISSION GROUPS GRID / ACCORDION */}
                <div className="space-y-3">
                  {PERMISSION_GROUPS.map((group) => {
                    const isExpanded = expandedGroups[group.id] ?? true;
                    const groupPermIds = group.permissions.map(p => p.id);
                    const selectedCount = groupPermIds.filter(id => selectedPermissions.includes(id)).length;
                    const isAllGroupSelected = selectedCount === groupPermIds.length && groupPermIds.length > 0;

                    return (
                      <div 
                        key={group.id}
                        className="bg-slate-950/80 border border-slate-800/90 rounded-2xl overflow-hidden transition-all"
                      >
                        {/* Group Header */}
                        <div className="p-3.5 bg-slate-900/60 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleAccordionGroup(group.id)}
                            className="flex items-center space-x-2.5 text-left flex-1 cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-purple-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span className="text-xs font-black text-white uppercase tracking-wider">
                              {group.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400">
                              {selectedCount} / {groupPermIds.length}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleCategoryPermissions(group)}
                            className="text-[11px] font-bold text-purple-400 hover:text-purple-300 hover:underline px-2 py-1 rounded-lg hover:bg-purple-500/10 transition-colors cursor-pointer"
                          >
                            {isAllGroupSelected ? 'Desmarcar Grupo' : 'Marcar Todos do Grupo'}
                          </button>
                        </div>

                        {/* Group Checkboxes */}
                        {isExpanded && (
                          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-950/40 border-t border-slate-800/60">
                            {group.permissions.map((perm) => {
                              const isChecked = selectedPermissions.includes(perm.id);

                              return (
                                <label
                                  key={perm.id}
                                  onClick={() => handleTogglePermission(perm.id)}
                                  className={`flex items-start space-x-3 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                                    isChecked
                                      ? 'bg-purple-500/10 border-purple-500/30 text-white'
                                      : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700'
                                  }`}
                                >
                                  <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                    isChecked 
                                      ? 'bg-purple-500 border-purple-400 text-slate-950' 
                                      : 'bg-slate-950 border-slate-700'
                                  }`}>
                                    {isChecked && <Check className="w-3 h-3 stroke-[3px]" />}
                                  </div>
                                  <div>
                                    <p className={`text-xs font-bold ${isChecked ? 'text-purple-200' : 'text-slate-300'}`}>
                                      {perm.label}
                                    </p>
                                    {perm.description && (
                                      <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                                        {perm.description}
                                      </p>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OBSERVATIONS */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">
                  Observações Internas
                </label>
                <textarea
                  rows={2}
                  value={roleObservations}
                  onChange={(e) => setRoleObservations(e.target.value)}
                  placeholder="Anotações adicionais sobre o uso deste cargo..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              {/* FOOTER ACTIONS */}
              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white text-xs font-black shadow-lg shadow-purple-500/20 transition-all cursor-pointer active:scale-95"
                >
                  {editingRole ? 'Salvar Alterações' : 'Criar Cargo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMAR EXCLUSÃO DE CARGO */}
      {isDeleteModalOpen && deletingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black text-white">Excluir Cargo</h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Tem certeza que deseja excluir o cargo <strong className="text-white">{deletingRole.name}</strong>? Esta ação é irreversível.
            </p>

            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setDeletingRole(null);
                }}
                className="px-4 py-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 hover:text-white text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-lg shadow-rose-500/20 cursor-pointer"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
