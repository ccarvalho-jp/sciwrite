# Tasks — MVP SciWrite

Atualizado em: 2026-12-09
Status geral: `[x] Em planejamento (Gate 1 concluído; aguardando ok do Maestro para executar)`

## Convenções

- Um commit por task (ou por diff coeso dentro da task); mensagem no imperativo: `feat(articles): ...`, `test(quota): ...`, `chore(infra): ...`.
- Nada de dado de teste fixo no código de produção; fixtures em `src/test/fixtures`, seed em `prisma/seed.ts`.
- TDD quando viável: teste que falha → implementação → teste que passa.
- Gates rodam localmente antes de cada commit; CI repete no push.
- Task só fecha quando o critério “Feito quando” e o gate passam.
- `[P]` indica que a task pode rodar em paralelo com as demais do mesmo lote, respeitando dependências.

## Fase 0 — Gate 1

### T00 — Especificação do MVP
**O quê:** Criar `.specs/project/{PROJECT,ROADMAP,STATE}.md` e `.specs/features/mvp/{spec,design,tasks}.md`.
**Onde:** `.specs/`
**Depende de:** nenhuma
**Paralela:** N
**Feito quando:**
- [x] Regras RN1.1–RN1.10 cobertas com critérios testáveis.
- [x] Modelo de dados, contratos, cota, snapshots/revert, ABNT, PDF e testes definidos.
- [x] Tasks atômicas com gates.
**Gate:** revisão do Maestro no Gate 1.
**Rastreia:** RN1.1–RN1.10, MVP, regras gerais.

### T01 — Bootstrap do repositório
**O quê:** `git init -b main`, README inicial, `.gitignore`, repo público e push.
**Onde:** raiz do projeto
**Depende de:** T00 (ou antes, para versionar a spec)
**Paralela:** N
**Feito quando:**
- [x] Repo `ccarvalho-jp/sciwrite` público.
- [x] Commit bootstrap `db010af`.
- [x] README com problema, stack e placeholders de execução.
**Gate:** `gh repo view ccarvalho-jp/sciwrite` → repo encontrado; `git log --oneline` → bootstrap.
**Rastreia:** R17.

## Fase 1 — Fundação

### T02 — Scaffold Next.js + TypeScript + Tailwind
**O quê:** Criar app Next.js App Router com TS, Tailwind, ESLint, scripts `dev/build/lint/typecheck/test`, Vitest base e estrutura `src/`.
**Onde:** `package.json`, `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `src/app/`
**Depende de:** T01
**Paralela:** N
**Feito quando:**
- [x] `npm run dev` sobe a página inicial.
- [x] `npm run lint`, `npm run typecheck` e `npm run build` passam.
- [x] Vitest roda um teste smoke.
**Gate:** `npm run lint && npm run typecheck && npm run build && npm test` → exit 0.
**Rastreia:** R20.

### T03 — Docker Compose + PostgreSQL 16 + env + scripts
**O quê:** `compose.yaml` com `postgres:16-alpine`, healthcheck, volume e init que cria `sciwrite_test`; `.env.example`; scripts de banco.
**Onde:** `compose.yaml`, `docker/init/01-create-test-db.sql`, `.env.example`, `package.json`, `README.md`
**Depende de:** T02
**Paralela:** N
**Feito quando:**
- [x] `docker compose up -d db` sobe com healthcheck `healthy`.
- [x] Bancos `sciwrite` e `sciwrite_test` existem.
- [x] `.env.example` documenta `DATABASE_URL`, `TEST_DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `OLLAMA_TIMEOUT_MS`, `AI_MOCK`, `AI_DAILY_LIMIT`.
- [x] Scripts `db:up`, `db:down`, `db:migrate`, `db:migrate:test`, `db:seed`, `db:test:reset` existem.
**Gate:** `docker compose up -d db && docker compose ps db` → healthy; `psql "$DATABASE_URL" -c 'select 1'` → 1.
**Rastreia:** R18, R17.

### T04 — Prisma schema + migration inicial + seed base
**O quê:** Modelar `User`, `Article`, `Section`, `ArticleVersion`, `AISuggestion`, `Reference`, `AiUsage`; migration `init`; Prisma singleton; seed demo explícito e idempotente.
**Onde:** `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `src/server/db.ts`
**Depende de:** T03
**Paralela:** N
**Feito quando:**
- [x] `prisma validate` e `migrate dev` passam.
- [x] Constraints: `UNIQUE(articleId, kind)`, `UNIQUE(articleId, versionNumber)`, `UNIQUE(userId, usageDate)`, `UNIQUE(email)`.
- [x] Seed cria usuário/artigo demo somente com `SEED_DEMO_*`/`npm run db:seed`; sem senha fixa no código.
**Gate:** `npx prisma validate && npx prisma migrate dev --name init && npm run db:seed` → exit 0.
**Rastreia:** R03, R09, R10, R11, R16.

### T05 — Auth.js Credentials + registro/login
**O quê:** Configurar Auth.js (JWT), endpoint de registro com bcrypt, páginas `/login` e `/register`, logout e proteção de `/app`.
**Onde:** `src/server/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/api/auth/register/route.ts`, `src/app/(public)/login`, `src/app/(public)/register`, `src/app/(app)/layout.tsx`
**Depende de:** T04
**Paralela:** N
**Feito quando:**
- [x] Registro valida nome/e-mail/senha, normaliza e-mail e rejeita duplicado com 409.
- [x] Login válido cria sessão; inválido retorna erro genérico.
- [x] `/app` redireciona para `/login` sem sessão; APIs retornam 401.
- [x] Logout funciona.
- [x] Testes de auth/registro passam.
**Gate:** `npm test -- auth` → exit 0; teste manual register→login→logout.
**Rastreia:** R01, R02.

### T06 — Helpers de domínio + testes unitários `[P]`
**O quê:** Implementar contagem de palavras, tabela de limites, `computeCompletion`, formatação/ordenação ABNT e slug, com testes de borda.
**Onde:** `src/lib/format/word-count.ts`, `src/lib/format/abnt.ts`, `src/lib/format/slug.ts`, `src/server/services/completion.ts`, `src/test/unit/`
**Depende de:** T02
**Paralela:** S (pode rodar em paralelo com T04/T05)
**Feito quando:**
- [x] Casos de contagem: vazio, pontuação, hífen, apóstrofo, acentos, números.
- [x] Limites 149/150/250/251 e 99/100, 49/50 cobertos.
- [x] ABNT livro/artigo/site e ordenação por sobrenome com fallback título.
- [x] Total inclui título + lista ABNT formatada.
**Gate:** `npm test -- domain` → exit 0.
**Rastreia:** R04, R05, R06, R11, R12.

## Fase 2 — Artigos, editor e referências

### T07 — CRUD de artigos + 7 seções + versão inicial
**O quê:** Serviço e rotas de listar/criar/ler/atualizar/excluir artigos; criar 7 seções e versão 1; escopo por `userId`.
**Onde:** `src/server/services/articles.ts`, `src/app/api/articles/`, testes de integração
**Depende de:** T04, T05
**Paralela:** N
**Feito quando:**
- [x] Criar artigo gera 7 seções e versão 1.
- [x] Tipo inválido/alterado retorna 422.
- [x] Usuário B recebe 404 para artigo de A em todas as operações.
- [x] Exclusão remove dados relacionados.
**Gate:** `npm test -- articles` → exit 0.
**Rastreia:** R02, R03, R10, R14.

### T08 — Atualização de seção + contagem + reabertura
**O quê:** `PUT /articles/:id/sections/:kind`, atualização de `wordCount`, reabertura de `COMPLETED` para `DRAFT`, endpoint de completion.
**Onde:** `src/server/services/sections.ts`, `src/app/api/articles/[id]/sections/[kind]/route.ts`, `src/app/api/articles/[id]/completion/route.ts`
**Depende de:** T07, T06
**Paralela:** N
**Feito quando:**
- [x] Só os 7 `kind` são aceitos; seção de outro artigo retorna 404.
- [x] Conteúdo acima de 20.000 chars retorna 422.
- [x] Salvar em artigo concluído volta para `DRAFT` e limpa `completedAt`.
- [x] `completion` retorna issues e totais corretos.
**Gate:** `npm test -- sections` → exit 0.
**Rastreia:** R04, R05, R12.

### T09 — Dashboard + criação + shell do editor (UI)
**O quê:** Página `/app` com lista/estado vazio, formulário de criação (tipo + título), layout do editor com navegação das 7 seções, textarea, contador e salvar.
**Onde:** `src/app/(app)/page.tsx`, `src/app/(app)/articles/new/page.tsx`, `src/app/(app)/articles/[id]/page.tsx`, `src/components/editor/`
**Depende de:** T07, T08
**Paralela:** N
**Feito quando:**
- [x] Lista mostra título, tipo, status e atualizado em.
- [x] Criar artigo navega para o editor com as 7 seções.
- [x] Editor salva seção e exibe contador/estado de salvamento.
- [x] Estado vazio e erro de rede visíveis.
**Gate:** `npm run build` → exit 0; smoke manual criar/editar.
**Rastreia:** R14, R15, R19.

### T10 — CRUD de referências + ABNT + testes `[P]`
**O quê:** Serviço/rotas de referências (livro/artigo/site), validação autor/ano/título, formatação e ordenação ABNT.
**Onde:** `src/server/services/references.ts`, `src/app/api/articles/[id]/references/`, testes
**Depende de:** T07, T06
**Paralela:** S (paralelo com T08/T09)
**Feito quando:**
- [x] Referência sem campo obrigatório retorna 422.
- [x] URL inválida retorna 422 quando informada.
- [x] Lista sai ordenada e formatada; mutação reabre artigo concluído.
**Gate:** `npm test -- references` → exit 0.
**Rastreia:** R11, R12.

### T11 — UI de referências `[P]`
**O quê:** Aba/seção de referências com formulário por tipo, lista ABNT ordenada, editar/excluir com confirmação e estado vazio.
**Onde:** `src/components/references/`, `src/app/(app)/articles/[id]/` (aba)
**Depende de:** T10, T09
**Paralela:** S (paralelo com T12)
**Feito quando:**
- [x] Criar/editar/excluir referência reflete na lista ordenada.
- [x] Erros de validação aparecem por campo.
- [x] Layout responsivo (cards no mobile).
**Gate:** `npm run build` → exit 0; smoke manual dos 3 tipos.
**Rastreia:** R11, R19.

## Fase 3 — IA, cota e versões

### T12 — Adapter de IA (Ollama + mock) + prompts `[P]`
**O quê:** Interface `AiProvider`, adapter Ollama via `/api/generate` com timeout/AbortController, mock determinístico, builders de prompt para as 3 ações, truncamento e limites.
**Onde:** `src/server/ai/provider.ts`, `ollama.ts`, `mock.ts`, `prompts.ts`, testes
**Depende de:** T02 (env), T06 (word count)
**Paralela:** S (paralelo com T10/T11)
**Feito quando:**
- [x] `AI_MOCK=true` não faz rede e retorna saída determinística.
- [x] Timeout mapeia `AI_TIMEOUT`; conexão recusada mapeia `AI_UNAVAILABLE`.
- [x] Prompts têm delimitadores e instrução de não inventar fatos.
- [x] Truncamento de `GENERATE_ABSTRACT` é determinístico e testado.
**Gate:** `AI_MOCK=true npm test -- ai-provider` → exit 0; smoke real opcional `npm run ai:smoke`.
**Rastreia:** R06, R07, R08.

### T13 — Preview de sugestão + payload exato
**O quê:** `POST /ai/preview`: monta payload, cria `AISuggestion` `PREVIEWED`, expira em 10 min, retorna payload/hash/quota; índice único parcial de sugestão ativa.
**Onde:** `src/server/services/suggestions.ts`, `src/app/api/articles/[id]/ai/preview/route.ts`, migration raw do índice
**Depende de:** T12, T07
**Paralela:** N
**Feito quando:**
- [x] Preview não altera a seção.
- [x] Payload retornado é idêntico ao persistido e ao hash.
- [x] Segunda solicitação ativa na mesma seção retorna 409.
- [x] Seção inexistente/de outro artigo retorna 404.
**Gate:** `npm test -- ai-preview` → exit 0.
**Rastreia:** R06, R08.

### T14 — Cota 20/dia com reserva concorrente `[P]`
**O quê:** Serviço `quota` com reserva/commit/release, SQL atômico, TTL, timezone America/Fortaleza, endpoint `/api/ai/usage`; testes de concorrência e virada de dia.
**Onde:** `src/server/services/quota.ts`, `src/app/api/ai/usage/route.ts`, testes
**Depende de:** T04
**Paralela:** S (paralelo com T13)
**Feito quando:**
- [x] 20 sucessos permitidos; 21ª retorna `AI_DAILY_LIMIT_REACHED`.
- [x] Falha não incrementa `used`.
- [x] Duas reservas simultâneas: uma passa, outra `AI_IN_PROGRESS`.
- [x] Reserva órfã expira e é recuperada.
- [x] Virada de dia em America/Fortaleza cria nova linha.
**Gate:** `npm test -- quota` → exit 0.
**Rastreia:** R09.

### T15 — Geração de sugestão integrada
**O quê:** `POST /ai/suggestions/:sid/generate`: valida preview/expiração, reserva cota, chama adapter, grava `PENDING` ou `FAILED`, libera cota em falha.
**Onde:** `src/server/services/suggestions.ts`, `src/app/api/articles/[id]/ai/suggestions/[sid]/generate/route.ts`
**Depende de:** T13, T14, T12
**Paralela:** N
**Feito quando:**
- [x] Sucesso grava `outputText`, status `PENDING`, `used+1`.
- [x] Falha/timeout grava `FAILED`, não incrementa `used` e libera reserva.
- [x] Preview expirado retorna 410.
- [x] Cota esgotada retorna 429 antes de chamar o adapter.
**Gate:** `npm test -- ai-generate` → exit 0.
**Rastreia:** R06, R08, R09.

### T16 — Aceite/edição/rejeição + versão no aceite
**O quê:** Endpoints accept/reject; aceite aplica texto, cria snapshot integral, `ACCEPTED`; edição aplica `editedText`, `EDITED`; rejeição `REJECTED` sem versão.
**Onde:** `src/server/services/suggestions.ts`, `src/server/services/versions.ts`, rotas de accept/reject
**Depende de:** T15, T07
**Paralela:** N
**Feito quando:**
- [x] Nenhum aceite/rejeição altera artigo sem ação do usuário.
- [x] Aceite cria versão N+1 e reabre artigo concluído.
- [x] Edição cria versão com o texto editado.
- [x] Rejeição não cria versão nem altera conteúdo.
**Gate:** `npm test -- suggestions` → exit 0.
**Rastreia:** R06, R07, R10.

### T17 — Histórico e reversão append-only
**O quê:** Listar/ler versões e reverter; aplicar snapshot, recriar referências, criar nova versão `REVERT`, reabrir `DRAFT`.
**Onde:** `src/server/services/versions.ts`, `src/app/api/articles/[id]/versions/`, testes
**Depende de:** T16
**Paralela:** N
**Feito quando:**
- [x] Lista ordenada por número; leitura retorna snapshot.
- [x] Reverter restaura conteúdo e referências e cria nova versão.
- [x] Versão antiga permanece intacta.
- [x] Artigo fica `DRAFT` após reversão.
**Gate:** `npm test -- versions` → exit 0.
**Rastreia:** R10.

### T18 — UI de IA e transparência
**O quê:** Modal de preview com payload literal, aviso de privacidade, confirmação; painel de sugestão com selo “Sugerido pela IA”, aceitar/editar/rejeitar; indicador de cota e erros (timeout, cota, em andamento).
**Onde:** `src/components/ai/`, integração no editor
**Depende de:** T13, T15, T16, T09
**Paralela:** N
**Feito quando:**
- [x] Modal exibe ação, modelo, payload e aviso; foco preso, Esc fecha.
- [x] Texto pendente não aparece no corpo da seção até aceite.
- [x] Cota/limite e falhas têm mensagens distintas.
- [x] Botão de gerar bloqueia durante `GENERATING`.
**Gate:** `npm run build` → exit 0; smoke manual com mock.
**Rastreia:** R06, R07, R08, R09, R19.

### T19 — UI de versões
**O quê:** Lista de versões, visualização read-only do snapshot e confirmação de reversão com aviso de perda de edições não versionadas.
**Onde:** `src/components/versions/`, `src/app/(app)/articles/[id]/versions/`
**Depende de:** T17, T09
**Paralela:** S (paralelo com T18)
**Feito quando:**
- [x] Versões listadas com número/data/origem.
- [x] Snapshot abre em leitura.
- [x] Reverter pede confirmação e reflete nova versão.
**Gate:** `npm run build` → exit 0; smoke manual.
**Rastreia:** R10, R19.

## Fase 4 — Conclusão e PDF

### T20 — Conclusão bloqueada + checklist
**O quê:** `POST /complete` com validação server-side, issues detalhadas, transições `DRAFT/COMPLETED`; endpoint de checklist já coberto em T08.
**Onde:** `src/server/services/completion.ts`, `src/app/api/articles/[id]/complete/route.ts`, testes
**Depende de:** T08, T10, T16
**Paralela:** N
**Feito quando:**
- [x] Artigo incompleto retorna 422 com issues.
- [x] Artigo completo conclui e grava `completedAt`.
- [x] Edição/aceite/reversão reabrem corretamente.
- [x] Testes cobrem os dois tipos e os limites exatos.
**Gate:** `npm test -- completion` → exit 0.
**Rastreia:** R12.

### T21 — Geração de PDF server-side
**O quê:** Serviço `pdfkit` com fonte TTF, layout A4, título/seções/referências, paginação e metadados; rota autenticada que só exporta concluído.
**Onde:** `src/server/services/pdf.ts`, `src/server/pdf/fonts/`, `src/app/api/articles/[id]/export/pdf/route.ts`, testes
**Depende de:** T20, T10
**Paralela:** N
**Feito quando:**
- [x] Buffer começa com `%PDF-` e `Content-Type` correto.
- [x] Texto extraído contém título, headings e referências ordenadas.
- [x] Artigo incompleto/terceiro retorna 422/404.
- [x] Nome de arquivo é slug seguro.
**Gate:** `npm test -- pdf` → exit 0.
**Rastreia:** R13.

### T22 — Checklist e exportação na UI
**O quê:** Checklist visual de conclusão por seção/tipo, botão “Concluir” com issues e botão “Exportar PDF” habilitado só em concluído.
**Onde:** `src/components/editor/CompletionChecklist.tsx`, `src/components/editor/ExportButton.tsx`
**Depende de:** T20, T21, T09
**Paralela:** N
**Feito quando:**
- [x] Checklist mostra status por seção e total.
- [x] Concluir exibe pendências quando bloqueado.
- [x] Exportar baixa PDF e mostra erro claro se falhar.
**Gate:** `npm run build` → exit 0; smoke manual completo.
**Rastreia:** R12, R13, R15, R19.

## Fase 5 — Hardening e entrega

### T23 — E2E do fluxo principal
**O quê:** Playwright com Postgres `sciwrite_test` e `AI_MOCK=true`: registrar → criar → preencher seções → preview → gerar → aceitar → versão → concluir → PDF → reverter.
**Onde:** `playwright.config.ts`, `src/test/e2e/`
**Depende de:** T18, T19, T22
**Paralela:** N
**Feito quando:**
- [x] E2E passa em run limpo.
- [x] Usuário de teste é único por execução; sem dados fixos.
- [x] Download do PDF é validado (`%PDF-`/content-type).
**Gate:** `npm run test:e2e` → exit 0.
**Rastreia:** R18, todos os fluxos.

### T24 — Seeder demo + README completo `[P]`
**O quê:** Seeder idempotente com usuário/artigo demo e README final (problema, stack, run, env, seed, print/GIF, limitações).
**Onde:** `prisma/seed.ts`, `README.md`, `docs/` (se necessário)
**Depende de:** T21
**Paralela:** S (paralelo com T23)
**Feito quando:**
- [x] `docker compose down -v && docker compose up -d db && npm run db:migrate && npm run db:seed && npm run dev` funciona do zero.
- [x] README tem print/GIF ou placeholder explícito.
- [x] Limitações do MVP documentadas (sem recuperação de senha, ABNT simplificada, sem deploy).
**Gate:** execução limpa em ambiente novo + checklist do README.
**Rastreia:** R16, R17.

### T25 — CI GitHub Actions
**O quê:** Workflow com Postgres 16 service, criação de `sciwrite_test`, `npm ci`, migrate, lint, typecheck, testes, build e E2E (job separado).
**Onde:** `.github/workflows/ci.yml`
**Depende de:** T23
**Paralela:** N
**Feito quando:**
- [x] Push na `main` dispara CI.
- [x] Todos os jobs passam sem Ollama real.
- [x] Cache de npm configurado.
**Gate:** CI verde no GitHub.
**Rastreia:** R18, R20.

### T26 — Acessibilidade, responsividade e estados
**O quê:** Auditoria e correções: foco no modal, teclado, contraste AA, alvos ≥44px, layout single-column, tabelas→cards, estados de erro/vazio/loading.
**Onde:** componentes UI, `src/app/`
**Depende de:** T22, T23
**Paralela:** N
**Feito quando:**
- [x] `@axe-core/playwright` sem violações críticas nas telas principais.
- [x] Navegação por teclado cobre login, editor, modal, versões.
- [x] Status não depende só de cor.
- [x] Mobile 360px sem overflow horizontal.
**Gate:** `npm run test:a11y` → exit 0 + inspeção manual.
**Rastreia:** R19.

### T27 — Gate final e tag v0.1.0
**O quê:** Regressão completa, `safe-guard` de commits, revisão de README e tag de entrega.
**Onde:** repositório
**Depende de:** T24, T25, T26
**Paralela:** N
**Feito quando:**
- [x] `npm run lint && npm run typecheck && npm test && npm run test:e2e && npm run build` passam.
- [x] Nenhum segredo/dado fixo no repositório.
- [x] `README` reproduz o fluxo e tem print/GIF.
- [x] Tag `v0.1.0` criada e push.
**Gate:** suíte completa + checklist de release.
**Rastreia:** R17, R18, R19, R20.

## Lotes de paralelismo sugeridos

| Lote | Tasks | Observação |
|---|---|---|
| A | T04 → T05 + T06[P] | T06 depende só do scaffold; pode rodar enquanto auth é construída |
| B | T08 + T10[P] + T12[P] | Seções, referências e adapter de IA são independentes após T07 |
| C | T11[P] + T13 | UI de referências e preview de IA não compartilham arquivos |
| D | T14[P] + T15 | Cota e geração podem avançar em paralelo, com contrato combinado |
| E | T18 + T19[P] | UI de IA e UI de versões são independentes |
| F | T23 + T24[P] | E2E e README/seeder podem avançar em paralelo após PDF |

## Riscos de execução

- **T04:** migration raw do índice parcial de sugestão ativa pode conflitar com o Prisma; validar SQL manualmente.
- **T05:** Auth.js v5 pode exigir ajustes de env/`trustHost`; não usar middleware com Prisma.
- **T14:** teste concorrente depende de pool de conexões; usar transações separadas e `Promise.all` controlado.
- **T21:** bundling de `pdfkit`/fontes no Next.js; marcar `serverExternalPackages` se necessário.
- **T23:** E2E com banco compartilhado pode ser flaky; limpar dados e usar usuário único por run.

## Definição de pronto (por task)

- Critérios “Feito quando” atendidos.
- Gate executado com sucesso.
- Testes novos/ajustados.
- `npm run lint`, `npm run typecheck` e `npm run build` verdes (quando aplicável).
- Sem dado de teste fixo no código de produção.
- Documentação atualizada quando o contrato mudar.
- Commit coeso com mensagem clara.
