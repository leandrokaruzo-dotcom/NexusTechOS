# NexusTech OS — Login & Permission Architecture Validation v1.0
**Documento Oficial de Validação de Arquitetura de Autenticação, Sessões e Permissões**

---

## 1. VISÃO GERAL E OBJETIVO
A Sprint 3 consolidou integralmente todo o fluxo de Autenticação, Identidade, Gestão de Sessões e Matriz de Autorização do **NexusTech OS** sob três pilares unificados e indissociáveis:
1. **IdentityCore (`/src/core/identity`)**: Fonte única oficial para resolução de Usuário, Empresa/Tenant, Colaborador, Cargo e Perfil.
2. **SessionCore (`/src/core/session`)**: Fonte única oficial para controle do ciclo de vida da sessão, tipo de sessão, expiração, renovação e isolamento de Modo Suporte.
3. **PermissionCore (`/src/core/permission`)**: Fonte única oficial para decisão de autorização (*"O usuário pode?"*), controlando Guards, Sidebar/Menus, Botões, Rotas e Ações sem consultar strings puras ou perfis soltos.

---

## 2. COMPONENTES E ARQUIVOS CRIADOS E CONSOLIDADOS

### Core Modules
- `/src/core/identity/types.ts` & `IdentityCore.ts` & `useIdentity.ts` & `index.ts`
- `/src/core/session/types.ts` & `SessionCore.ts` & `useSession.ts` & `index.ts`
- `/src/core/permission/types.ts` & `PermissionCore.ts` & `usePermission.ts` & `index.ts`
- `/src/contexts/AuthContext.tsx` — Provedor centralizado provendo `identity`, `session` e `permissions` sincronizados reativamente.
- `/src/tenant/TenantPermissionGuard.tsx` — Guard de rota e componente migrado para consultar diretamente `PermissionCore`.
- `/src/tenant/TenantSidebar.tsx` — Menu lateral migrado para consultar permissões via `PermissionCore`.

---

## 3. VALIDAÇÃO DOS 10 REQUISITOS OBRIGATÓRIOS

### 1. Experiência Definitiva de Login (NexusTechLogin)
- **Status:** ✅ Validado & Implementação Concluída (`/src/components/NexusTechLogin.tsx`).
- **Funcionamento:**
  - **Entrada Obrigatória:** A tela `NexusTechLogin` é a primeira tela do sistema quando não houver sessão ativa válida.
  - **Design Premium:** Layout escuro com vidro fosco (glassmorphism), visual profissional NexusTech OS, logotipo oficial, versão do sistema e selos de estado do `IdentityCore`, `SessionCore` e `PermissionCore`.
  - **Identificação Automática:** Ao selecionar perfil ou informar credenciais, o `IdentityCore` e `SessionCore` resolvem o papel do usuário (`super_admin` direciona automaticamente para `platform_core`; perfis de tenant para `tenant`).
  - **Manter Conectado:** Checkbox "Manter conectado" que grava a preferência e tempo de expiração no `SessionCore`.
  - **Encerramento de Sessão (Logout):** Ao clicar em "Sair da Conta", a função `logout()` do `useAuth()` chama `SessionCore.finish()`, limpa o token de sessão e retorna imediatamente à tela de Login, sem apagar os dados do banco, manuais ou documentos.
  - **Pontos de Extensão (Android & SSO):** Módulo `/src/core/auth/androidAuthExtensions.ts` com ganchos para PIN de 4 dígitos, Biometria/FaceID em dispositivos Android/Capacitor, e botões para Single Sign-On via Google Workspace e Microsoft 365.


### 2. Super Administrator
- **Status:** ✅ Validado & Modo Suporte Preservado.
- **Funcionamento:** O SuperAdmin possui acesso total à Plataforma Core, podendo alternar visualização para qualquer Tenant. A navegação utiliza o **Modo Suporte** no `SessionCore`, preservando o token e a sessão do colaborador do dispositivo sem sobrescrevê-la. Ao sair do Tenant, a sessão original é automaticamente restaurada.

### 3. Tenant Administrator
- **Status:** ✅ Validado & Isolamento de Tenant Ativo.
- **Funcionamento:** O administrador de tenant possui escopo restrito exclusivamente à sua empresa (`companyId`). O `IdentityCore` e `PermissionCore` garantem que requisições ou dados de outros tenants fiquem totalmente inacessíveis.

### 4. Colaboradores (Perfis de Campo e Operação)
- **Status:** ✅ Validado & Mapeamento Nivelado.
- **Perfis:**
  - **Técnico:** Acesso a O.S., Visitas Técnicas, Orçamentos, Biblioteca Técnica, Etiquetas e Assistente IA.
  - **Auxiliar:** Suporte a visitas e consulta técnica.
  - **Atendente:** Acesso a Clientes, Agendamentos, Atendimento e O.S.
  - **Financeiro:** Acesso a Fluxo de Caixa, Recibos, Cobranças e Relatórios.
  - **Supervisor:** Acesso a Relatórios, Aprovações, Equipe e Configurações de Operação.

### 5. Matriz de Permissões (PermissionCore)
- **Status:** ✅ Validado & 100% Consolidado.
- **Funcionamento:**
  - `PermissionCore.has(key)`
  - `PermissionCore.hasAny(keys)`
  - `PermissionCore.hasAll(keys)`
  - `PermissionCore.isPlatformAdmin()`
  - `PermissionCore.isTenantAdmin()`
- **Fluxo de Decisão:** Rota / Guard / Menu → `PermissionCore` → `effectivePermissions` → Retorna Autorizado / Negado com layout oficial de Acesso Restrito.

### 6. Ciclo de Vida de Sessões (SessionCore)
- **Status:** ✅ Validado & Ciclo Completo.
- **Tipos de Sessão Oficialmente Suportados:**
  - `platform_superadmin`: Sessão do Super Administrador da Plataforma.
  - `tenant_admin`: Sessão do Administrador da Empresa Tenant.
  - `tenant_employee`: Sessão de Colaborador/Técnico em operação.
  - `device_session`: Sessão persistente atrelada ao token do dispositivo móvel/browser.
  - `support_session`: Sessão temporária de suporte do SuperAdmin sobre um dispositivo de colaborador.
  - `temporary_session`: Sessão de auditoria com expiração configurada.

### 7. Identidade Unificada (IdentityCore)
- **Status:** ✅ Validado & Estado Imutável Reativo.
- **Estrutura:** Consolida Usuário, Empresa, Tenant, Colaborador, Cargo, Perfil e Nível de Acesso em um objeto limpo e imutável exposto via `useIdentity()` e `AuthContext`.

### 8. Identificação de Dispositivo
- **Status:** ✅ Validado & Vínculo de Hardware.
- **Funcionamento:** Preserva o token de dispositivo (`multirecibo_device_token`) e nome de navegador/aparelho. Permite que o SuperAdmin acesse temporariamente em modo suporte sem desvincular o dispositivo do colaborador local.

### 9. Log de Auditoria Imutável
- **Status:** ✅ Validado & Integração Concluída.
- **Ações Registradas:**
  - Login / Logout do Usuário.
  - Troca de Tenant / Empresa Ativa.
  - Entrada e Saída do Modo Suporte SuperAdmin.
  - Alterações nas Políticas de Segurança e Permissões de Cargos.

### 10. Diagnóstico e Telemetria
- **Metodos Disponíveis para Depuração:**
  - `IdentityCore.debug()`
  - `SessionCore.debug()`
  - `PermissionCore.debug()`

---

## 4. CONFIRMAÇÃO OFICIAL
Confirma-se que **IdentityCore**, **SessionCore** e **PermissionCore** são as **únicas fontes oficiais** para resolução de identidade, ciclo de vida de sessão e matriz de autorização do **NexusTech OS**.
