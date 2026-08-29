# Scripts Legados e Ferramentas Administrativas Manuais

> **ATENÇÃO E AVISO DE SEGURANÇA**
> - **NÃO FAZEM PARTE DA APLICAÇÃO**: Estes scripts são exclusivamente ferramentas utilitárias manuais de linha de comando. Nenhum destes scripts é importado ou executado pelo runtime da aplicação NexusTech OS, nem pelo servidor Express (`server.ts`), nem pela interface React (`src/`).
> - **ACESSO A PROJETOS ANTIGOS/LEGADOS**: Vários destes scripts contêm configurações codificadas que apontam para projetos do Firebase antigos ou auxiliares (como `custom-karst-bwjkk` ou `deft-braid-4wjrd`).
> - **NÃO EXECUTAR EM PRODUÇÃO**: Estes scripts não devem ser executados em ambiente de produção sob nenhuma hipótese sem prévia auditoria das credenciais e destinos.
> - **EXIGE BACKUP PRÉVIO**: Qualquer execução manual em ambiente de homologação ou teste deve ser precedida por um backup completo dos dados.

---

## Finalidade de Cada Script

1. **`check-all-collections.ts`**
   - **Finalidade:** Consulta e lista todas as coleções do Firestore de um projeto especificado para verificação visual de esquemas e volumes de dados.

2. **`check-db-data.ts`**
   - **Finalidade:** Verifica documentos e integridade de coleções específicas de usuários e empresas no Firestore.

3. **`check-v3-v4-schema.ts`**
   - **Finalidade:** Compara estruturas e esquemas entre coleções legadas (v3) e modelos mais recentes (v4).

4. **`fast-check-db.ts`**
   - **Finalidade:** Script de verificação rápida de conectividade e contagem de documentos em um banco de dados Firestore.

5. **`restore-data-from-legacy.ts` ⚠️ [ALTO RISCO OPERACIONAL]**
   - **Finalidade:** Script de migração/restauração que lê dados de um projeto Firebase legado e escreve em lotes (*batch writes*) em outro projeto.
   - **Risco:** Executar este script manualmente sem validação do projeto destino pode sobrescrever ou poluir coleções em bancos ativos.

6. **`scan-writable-dbs.ts` ⚠️ [ALTO RISCO OPERACIONAL]**
   - **Finalidade:** Teste de gravação em múltiplos bancos de dados/instâncias para verificar permissões de escrita em regras Firestore.
   - **Risco:** Realiza operações de escrita de teste em instâncias configuradas.

7. **`test-dbs.ts`**
   - **Finalidade:** Testa conectividade e operações de leitura/escrita simples em instâncias de banco de dados para diagnosticar acesso.

---

## Isenção do Build de Produção

Todos os scripts contidos neste diretório `/scripts/legacy/` estão fora do diretório de código-fonte (`/src/`) e não são importados no ponto de entrada da aplicação. Eles não afetam o tempo de compilação, o pacote de distribuição (`dist/`), nem o servidor do aplicativo.
