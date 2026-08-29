import { TenantRole, TenantUser } from '../types';

export interface PermissionItem {
  id: string;
  label: string;
  description?: string;
}

export interface PermissionGroup {
  id: string;
  name: string;
  permissions: PermissionItem[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'dashboard',
    name: 'DASHBOARD',
    permissions: [
      { id: 'dashboard.view', label: 'Visualizar Dashboard', description: 'Acesso à página inicial de indicadores' },
      { id: 'dashboard.indicators', label: 'Indicadores', description: 'Métricas de desempenho e gráficos' },
      { id: 'dashboard.reports', label: 'Relatórios Executivos', description: 'Relatórios consolidados de resultados' }
    ]
  },
  {
    id: 'os',
    name: 'ORDEM DE SERVIÇO',
    permissions: [
      { id: 'os.view', label: 'Visualizar OS', description: 'Listar e consultar ordens de serviço' },
      { id: 'os.create', label: 'Criar OS', description: 'Abrir novas ordens de serviço' },
      { id: 'os.edit', label: 'Editar OS', description: 'Alterar dados e peças da OS' },
      { id: 'os.delete', label: 'Excluir OS', description: 'Remover ordens de serviço' },
      { id: 'os.finish', label: 'Finalizar OS', description: 'Concluir atendimento e gerar recibo' },
      { id: 'os.cancel', label: 'Cancelar OS', description: 'Cancelar ordem de serviço com motivo' }
    ]
  },
  {
    id: 'clients',
    name: 'CLIENTES',
    permissions: [
      { id: 'clients.view', label: 'Visualizar Clientes', description: 'Consultar cadastro de clientes' },
      { id: 'clients.create', label: 'Criar Clientes', description: 'Cadastrar novos clientes' },
      { id: 'clients.edit', label: 'Editar Clientes', description: 'Atualizar dados cadastrais' },
      { id: 'clients.delete', label: 'Excluir Clientes', description: 'Remover clientes do sistema' }
    ]
  },
  {
    id: 'equipment',
    name: 'EQUIPAMENTOS',
    permissions: [
      { id: 'equipment.view', label: 'Visualizar Equipamentos', description: 'Consultar histórico de aparelhos' },
      { id: 'equipment.create', label: 'Criar Equipamentos', description: 'Cadastrar novos equipamentos' },
      { id: 'equipment.edit', label: 'Editar Equipamentos', description: 'Alterar características e marcas' },
      { id: 'equipment.delete', label: 'Excluir Equipamentos', description: 'Remover equipamentos' }
    ]
  },
  {
    id: 'stock',
    name: 'ESTOQUE',
    permissions: [
      { id: 'stock.view', label: 'Visualizar Estoque', description: 'Consultar catálogo e saldo de peças' },
      { id: 'stock.movement', label: 'Movimentar', description: 'Transferência de estoque' },
      { id: 'stock.in', label: 'Entrada de Peças', description: 'Lançar compras e notas de entrada' },
      { id: 'stock.out', label: 'Saída de Peças', description: 'Baixa de estoque e consumo' },
      { id: 'stock.inventory', label: 'Inventário', description: 'Ajuste de saldos e contagem de estoque' }
    ]
  },
  {
    id: 'financial',
    name: 'FINANCEIRO',
    permissions: [
      { id: 'financial.view', label: 'Visualizar Financeiro', description: 'Acesso ao resumo financeiro' },
      { id: 'financial.income', label: 'Receitas', description: 'Lançamento e recebimento de vendas' },
      { id: 'financial.expense', label: 'Despesas', description: 'Lançamento e pagamento de contas' },
      { id: 'financial.cashflow', label: 'Fluxo de Caixa', description: 'Demonstrativo de entradas e saídas' },
      { id: 'financial.reports', label: 'Relatórios Financeiros', description: 'Exportação e DRE' }
    ]
  },
  {
    id: 'schedule',
    name: 'AGENDA',
    permissions: [
      { id: 'schedule.view', label: 'Visualizar Agenda', description: 'Consultar compromissos e visitas' },
      { id: 'schedule.create', label: 'Criar Agendamento', description: 'Marcar visitas e compromissos' },
      { id: 'schedule.edit', label: 'Editar Agendamento', description: 'Remarcar horários' },
      { id: 'schedule.delete', label: 'Excluir Agendamento', description: 'Desmarcar visitas' }
    ]
  },
  {
    id: 'library',
    name: 'BIBLIOTECA TÉCNICA',
    permissions: [
      { id: 'library.consult', label: 'Consultar Documentos', description: 'Pesquisar manuais e esquemas' },
      { id: 'library.upload', label: 'Upload de Arquivos', description: 'Enviar manuais e diagramas' },
      { id: 'library.delete_doc', label: 'Excluir Documentos', description: 'Apagar arquivos da biblioteca' },
      { id: 'library.manage', label: 'Gerenciar Biblioteca', description: 'Aprovar e categorizar acervo' }
    ]
  },
  {
    id: 'ai',
    name: 'IA (INTELIGÊNCIA ARTIFICIAL)',
    permissions: [
      { id: 'ai.consult', label: 'Consultar IA', description: 'Fazer perguntas ao assistente técnico' },
      { id: 'ai.manage', label: 'Gerenciar IA', description: 'Treinar e incluir regras da empresa' },
      { id: 'ai.configure', label: 'Configurar IA', description: 'Ajustar chaves e modelo da IA' }
    ]
  },
  {
    id: 'users',
    name: 'USUÁRIOS',
    permissions: [
      { id: 'users.view', label: 'Visualizar Usuários', description: 'Listar usuários do tenant' },
      { id: 'users.create', label: 'Criar Usuários', description: 'Cadastrar novos colaboradores' },
      { id: 'users.edit', label: 'Editar Usuários', description: 'Alterar perfis e informações' },
      { id: 'users.block', label: 'Bloquear Usuários', description: 'Bloquear/desbloquear acessos' },
      { id: 'users.delete', label: 'Excluir Usuários', description: 'Remover contas do tenant' }
    ]
  },
  {
    id: 'settings',
    name: 'CONFIGURAÇÕES',
    permissions: [
      { id: 'settings.view', label: 'Visualizar Configurações', description: 'Acessar painel de configurações' },
      { id: 'settings.company', label: 'Alterar Empresa', description: 'Dados cadastrais e logo' },
      { id: 'settings.security', label: 'Alterar Segurança', description: 'Políticas de senhas e auditoria' },
      { id: 'settings.integrations', label: 'Integrações', description: 'Configurar APIs e webhooks' },
      { id: 'settings.audit', label: 'Auditoria', description: 'Logs de ações dos usuários' }
    ]
  }
];

export const ALL_PERMISSION_IDS: string[] = PERMISSION_GROUPS.flatMap(g => g.permissions.map(p => p.id));

export function getDefaultTenantRoles(tenantId: string): TenantRole[] {
  const now = new Date().toISOString();

  return [
    {
      id: `role-${tenantId}-admin`,
      tenantId,
      name: 'Administrador',
      description: 'Acesso total e irrestrito a todos os módulos, configurações e financeiro da empresa.',
      status: 'Ativo',
      permissions: [...ALL_PERMISSION_IDS],
      isSystemRole: true,
      observations: 'Cargo do sistema com permissões globais.',
      createdAt: now
    },
    {
      id: `role-${tenantId}-supervisor`,
      tenantId,
      name: 'Supervisor',
      description: 'Supervisão operacional de ordens de serviço, equipe técnica, clientes e relatórios.',
      status: 'Ativo',
      permissions: ALL_PERMISSION_IDS.filter(id => !id.startsWith('settings.security') && !id.startsWith('users.delete')),
      isSystemRole: true,
      observations: 'Pode gerenciar dia a dia operacional da empresa.',
      createdAt: now
    },
    {
      id: `role-${tenantId}-tecnico`,
      tenantId,
      name: 'Técnico',
      description: 'Focado no atendimento de campo, ordens de serviço, clientes, aparelhos e biblioteca técnica.',
      status: 'Ativo',
      permissions: [
        'dashboard.view',
        'clients.view', 'clients.create',
        'os.view', 'os.create', 'os.edit', 'os.finish',
        'equipment.view', 'equipment.create', 'equipment.edit',
        'stock.view', 'stock.out',
        'schedule.view', 'schedule.create', 'schedule.edit',
        'library.consult', 'library.upload',
        'ai.consult'
      ],
      isSystemRole: true,
      observations: 'Acesso às rotinas de manutenção, clientes e atendimento de campo.',
      createdAt: now
    },
    {
      id: `role-${tenantId}-financeiro`,
      tenantId,
      name: 'Financeiro',
      description: 'Gestão de fluxo de caixa, contas a pagar e receber, faturamento e relatórios.',
      status: 'Ativo',
      permissions: [
        'dashboard.view', 'dashboard.indicators', 'dashboard.reports',
        'os.view', 'os.finish',
        'financial.view', 'financial.income', 'financial.expense', 'financial.cashflow', 'financial.reports',
        'clients.view', 'clients.create', 'clients.edit',
        'settings.view'
      ],
      isSystemRole: true,
      observations: 'Controle contábil e financeiro do tenant.',
      createdAt: now
    },
    {
      id: `role-${tenantId}-atendente`,
      tenantId,
      name: 'Atendente',
      description: 'Atendimento ao cliente, abertura e agendamento de ordens de serviço e orçamentos.',
      status: 'Ativo',
      permissions: [
        'dashboard.view',
        'os.view', 'os.create', 'os.edit', 'os.finish',
        'clients.view', 'clients.create', 'clients.edit',
        'equipment.view', 'equipment.create', 'equipment.edit',
        'stock.view',
        'schedule.view', 'schedule.create', 'schedule.edit',
        'library.consult', 'ai.consult'
      ],
      isSystemRole: true,
      observations: 'Atendimento inicial, cadastro e recepção.',
      createdAt: now
    },
    {
      id: `role-${tenantId}-estoquista`,
      tenantId,
      name: 'Estoquista',
      description: 'Controle de saldo, entrada, saída e inventário do almoxarifado de peças.',
      status: 'Ativo',
      permissions: [
        'dashboard.view',
        'stock.view', 'stock.movement', 'stock.in', 'stock.out', 'stock.inventory',
        'equipment.view',
        'os.view'
      ],
      isSystemRole: true,
      observations: 'Gestão de almoxarifado e peças.',
      createdAt: now
    }
  ];
}

/**
 * Checks if a tenant user has authorization for a specific permissionKey.
 * Priority rules:
 * 1. User is 'Administrador' profile or role contains all permissions => TRUE
 * 2. Key is explicitly in user.removedPermissions => FALSE
 * 3. Key is explicitly in user.extraPermissions => TRUE
 * 4. Key is in user's assigned TenantRole.permissions => TRUE
 * 5. Otherwise => FALSE
 */
export function hasTenantPermission(
  user: TenantUser | null | undefined,
  permissionKey: string,
  roles: TenantRole[] = []
): boolean {
  if (!user) return false;

  const perfilStr = (user.perfil || '').toLowerCase().trim();
  const cargoStr = (user.cargo || '').toLowerCase().trim();

  // 1. Admin shortcut
  if (perfilStr.includes('admin') || cargoStr.includes('admin') || perfilStr.includes('gerente') || cargoStr.includes('gerente')) {
    return true;
  }

  // 2. Explicit removal (Exception override)
  if (user.removedPermissions?.includes(permissionKey)) {
    return false;
  }

  // 3. Explicit addition (Exception override)
  if (user.extraPermissions?.includes(permissionKey)) {
    return true;
  }

  // 4. Inherited from assigned Role
  let userRole: TenantRole | undefined;
  if (user.roleId) {
    userRole = roles.find(r => r.id === user.roleId);
  }

  const searchTerms = [cargoStr, perfilStr].filter(Boolean);

  if (!userRole && searchTerms.length > 0) {
    userRole = roles.find(r => {
      const rName = r.name.toLowerCase().trim();
      return searchTerms.some(term =>
        rName === term ||
        term.includes(rName) ||
        rName.includes(term) ||
        (term.includes('auxiliar') && rName.includes('técnic')) ||
        (term.includes('atend') && rName.includes('atend')) ||
        (term.includes('técnic') && rName.includes('técnic'))
      );
    });
  }

  if (userRole && userRole.permissions.includes(permissionKey)) {
    return true;
  }

  // 5. Default roles check
  const defaultRoles = getDefaultTenantRoles(user.tenantId || '');
  const matchedDefaultRole = defaultRoles.find(r => {
    const rName = r.name.toLowerCase().trim();
    return searchTerms.some(term =>
      rName === term ||
      term.includes(rName) ||
      rName.includes(term) ||
      (term.includes('auxiliar') && rName.includes('técnic')) ||
      (term.includes('atend') && rName.includes('atend')) ||
      (term.includes('técnic') && rName.includes('técnic'))
    );
  });

  if (matchedDefaultRole && matchedDefaultRole.permissions.includes(permissionKey)) {
    return true;
  }

  // 6. Operational default access fallback for Technicians, Auxiliaries, and Attendants
  const isFieldStaff = searchTerms.some(term => 
    term.includes('técnic') || 
    term.includes('auxiliar') || 
    term.includes('atend') || 
    term.includes('operador') || 
    term.includes('mecanic') ||
    term.includes('colaborador')
  );

  const operationalKeys = [
    'dashboard.view',
    'clients.view', 'clients.create',
    'os.view', 'os.create', 'os.edit', 'os.finish',
    'equipment.view', 'equipment.create', 'equipment.edit',
    'stock.view', 'stock.out',
    'schedule.view', 'schedule.create', 'schedule.edit',
    'library.consult', 'library.upload',
    'ai.consult'
  ];

  if (isFieldStaff && operationalKeys.includes(permissionKey)) {
    return true;
  }

  return false;
}
