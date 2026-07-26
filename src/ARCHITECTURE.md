# NEXUSTECH PLATFORM — ARQUITETURA DE SISTEMA & REORGANIZAÇÃO MODULAR

## 1. Visão Geral da Arquitetura

O **NexusTech OS** foi reestruturado de forma modular e isolada para operar como uma plataforma **SaaS Multi-tenant**. Toda e qualquer empresa participante (incluindo a *M&M Eletro Refrigeração*) é tratada de forma isonômica como um **Tenant** independente, sem privilégios estruturais ou hardcodes no banco de dados.

A plataforma é dividida estritamente em dois domínios principais:

1. **Platform Core (NexusTech OS)**: Exclusivo para gestão global da plataforma SaaS (Empresas, Planos, Licenças, Cobranças, Usuários Globais, Marketplace, Auditoria e Saúde da Plataforma).
2. **Tenant Operational**: Módulo operacional isolado de cada empresa (Painel, Clientes, Ordens de Serviço/Recibos, Financeiro, Estoque, Visitas Técnicas, IA Especialista e Configurações da Empresa).

---

## 2. Árvore Lógica do Projeto

```
src/
├── platform/                      # DOMÍNIO PLATFORM CORE (SaaS Core)
│   ├── index.ts                   # Barrel Export de Módulos Globais
│   ├── SaasManagementCenter.tsx   # Gestão de Planos, Licenças e Limites
│   ├── PlatformOperationsCenter.tsx# Monitoramento, Métricas e Operações
│   ├── SecurityGovernanceCenter.tsx# Governança de Segurança e Logs
│   ├── PlatformValidationSuite.tsx# Bateria de Testes E2E Multi-tenant
│   ├── ExtensionMarketplaceCenter.tsx# Marketplace de Extensões e Apps
│   ├── ReleaseManagementCenter.tsx# Release Center e Updates
│   └── ExperienceCenter.tsx       # UX e Personalização Global
│
├── tenant/                        # DOMÍNIO TENANT (Módulos Operacionais)
│   ├── index.ts                   # Barrel Export dos Módulos Operacionais
│   ├── Dashboard.tsx              # Visão Geral da Empresa
│   ├── Clients.tsx                # Gestão de Clientes do Tenant
│   ├── Receipts.tsx               # Recibos e Ordens de Serviço
│   ├── CashFlow.tsx               # Financeiro e Fluxo de Caixa
│   ├── SpareParts.tsx             # Banco de Peças e Estoque
│   ├── TechnicalVisits.tsx        # Agenda e Visitas Técnicas
│   ├── LabelGenerator.tsx         # Gerador de Etiquetas
│   ├── ApplianceExpert.tsx        # Especialista IA e Diagnósticos
│   ├── UsedSales.tsx              # Venda de Usados
│   ├── Employees.tsx              # Quadro de Funcionários do Tenant
│   ├── Companies.tsx              # Configurações da Empresa Ativa
│   ├── Reports.tsx                # Relatórios Operacionais
│   ├── TrashBin.tsx               # Lixeira com Retenção
│   └── CentralTecnicaView.tsx     # Central Técnica e Diagramas
│
├── shared/                        # COMPONENTES E RECURSOS COMPARTILHADOS
│   ├── components/                # Modais, Autocomplete, Botões, Badges
│   ├── hooks/                     # Custom Hooks (useAppState, useEmployees, etc.)
│   ├── utils/                     # Formatadores, Validadores e Helpers
│   └── services/                  # Abstrações de Serviços do Sistema
│
├── contexts/                      # GERENCIAMENTO DE ESTADO E CONTEXTOS
│   ├── AppContext.tsx             # Estado Global Integrado
│   ├── PlatformContext.tsx        # Estado e Regras do Platform Core
│   ├── TenantContext.tsx          # Estado e Isolamento de Dados do Tenant
│   ├── AuthContext.tsx            # Perfil, Permissões e Dispositivos
│   └── index.ts                   # Barrel Export de Contextos
│
├── infrastructure/                # CAMADA DE INFRAESTRUTURA E PERSISTÊNCIA
│   ├── firebase/                  # Conectores e Sincronização Firebase DB
│   └── index.ts                   # Barrel Export de Serviços e DB
│
├── types/                         # INTERFACES E TIPOS TYPESCRIPT
│   └── index.ts                   # Tipos de Tenant, Empresa, Cliente, Recibo, etc.
│
├── App.tsx                        # Ponto de Entrada da Aplicação com Providers
├── main.tsx                       # Ponto de Montagem do React
└── index.css                      # Estilos Globais e Configurações Tailwind
```

---

## 3. Matriz de Perfis e Segurança (RBAC)

| Perfil | Nível de Acesso | Escopo de Visibilidade | Permissões Especiais |
| :--- | :--- | :--- | :--- |
| **Super Administrador** | Platform Core | Acesso Global SaaS + Suporte a Tenants | Criar empresas, alterar planos, ativar Modo Suporte auditado |
| **Administrador da Empresa** | Tenant Operational | Dados exclusivos do seu `tenantId` | Gerenciar clientes, financeiro, equipe e dados da empresa |
| **Funcionário** | Tenant Operational | Clientes, OS e Atendimentos do seu Tenant | Acesso restrito a módulos operacionais |
| **Cliente** | Portal do Cliente | Recibos e histórico próprio | Acesso de leitura via portal dedicado |

---

## 4. Garantias de Isolamento de Dados (Tenant Isolation)

1. **Chaves Unívocas**: Todo registro criado (`Client`, `Receipt`, `Transaction`, `Employee`, `SparePart`, `TechnicalVisit`) recebe obrigatoriamente um `tenantId` (ou `companyId`).
2. **Filtro Automático na Consulta**: As buscas e escopos do `TenantContext` aplicam rigorosamente `.filter(item => item.tenantId === activeCompanyId)`.
3. **Modo Suporte Auditado**: Quando o Super Admin entra no ambiente de um Tenant para suporte, uma entrada na **Trilha de Auditoria** do Tenant é gravada automaticamente (`id`, `timestamp`, `user`, `action`, `details`), e o banner visual de MODO SUPORTE é ativado.

---

## 5. Conclusão da Reorganização da Arquitetura

- **Sem alteração de regras de negócio ou perdas funcionais.**
- **Módulos do Platform Core e Tenant divididos em pastas de domínio.**
- **Contextos segregados para legibilidade e desempenho.**
- **Bateria de Testes E2E (PlatformValidationSuite) cobrindo 100% dos requisitos da plataforma.**
