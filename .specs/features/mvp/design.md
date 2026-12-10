# Design — MVP SciWrite

Atualizado em: 2026-12-09
Feature: `mvp`
Status: especificação (Gate 1)

## Contexto arquitetural

Projeto novo, sem código de aplicação. A arquitetura precisa suportar: autenticação por credenciais, CRUD escopado por usuário, editor por seções, chamadas de IA server-side com transparência, cota diária concorrente, snapshots integrais e geração de PDF. O runtime é Node.js (Next.js App Router), com PostgreSQL 16 local e Ollama local.

## Problema a resolver

Evitar que a IA altere texto sem confirmação, que o usuário envie dados sem saber exatamente o que sai da máquina e que a cota/limites sejam burlados pela UI ou por concorrência. Ao mesmo tempo, manter o MVP simples o suficiente para ser construído e demonstrado localmente.

## Opções consideradas

### Autenticação

- **A — Auth.js Credentials + JWT:** simples, sem adapter de sessão no banco; `authorize` consulta Prisma.
- **B — Auth.js Credentials + sessão no banco:** permite revogação central, mas exige adapter e mais tabelas.
- **C — Auth própria com cookie assinado:** controle total, mais superfície de erro.

**Decisão:** A. Sem verificação/recuperação no MVP; sessão JWT de 30 dias; logout invalida o cookie. Trade-off: não há revogação central de sessão.

### Camada de API

- **A — Server Actions para tudo:** menos código, mas contratos difíceis de testar via HTTP e de consumir por E2E.
- **B — Route Handlers REST + serviços de domínio:** contratos explícitos, testáveis, mesma lógica usada por server components.
- **C — tRPC:** tipagem forte, acoplamento e complexidade desnecessários para o MVP.

**Decisão:** B. `src/server/services/*` concentra regras; `src/app/api/*` valida Zod, autentica e delega; server components leem via serviços.

### PDF

- **A — `@react-pdf/renderer`:** declarativo, mas com atrito de bundling no App Router e necessidade de runtime Node.
- **B — `pdfkit`:** Node puro, estável, buffer em memória; layout manual.
- **C — Playwright/Puppeteer (HTML→PDF):** fidelidade visual, porém binário de browser, lento e pesado para deploy local.

**Decisão:** B. Documento acadêmico é linear; `pdfkit` com fonte TTF embutida resolve ABNT e paginação sem browser. Trade-off: layout manual e sem CSS.

### Cota diária

- **A — Contar depois da chamada:** simples, mas duas chamadas concorrentes podem passar de 20.
- **B — Reservar e confirmar (`used` + `reserved` + TTL):** segura sob concorrência, conta só sucesso, recupera crash por expiração.
- **C — Lock distribuído/Redis:** robusto, infra extra desnecessária.

**Decisão:** B, com **single-flight por usuário** (uma geração por vez). Trade-off: segunda aba recebe `429 AI_IN_PROGRESS`; não há paralelismo de IA por usuário.

### Versões

- **A — Diff por seção:** econômico, mas reversão e leitura ficam complexas.
- **B — Snapshot integral em JSON:** simples, auditável, reversão direta; duplica dados.

**Decisão:** B, append-only. Trade-off: snapshots maiores; sem diff visual no MVP.

### Preview de IA

- **A — Rebuild do prompt na geração:** risco de o texto mudar entre preview e envio.
- **B — Persistir o payload no preview:** garante que o enviado é exatamente o exibido.

**Decisão:** B. `AISuggestion` em `PREVIEWED` guarda o corpo técnico completo e um hash; a geração usa esse corpo.

## Arquitetura da solução

### Estrutura de pastas prevista

```
src/
  app/
    (public)/                 # landing, login, register
    (app)/                    # dashboard, editor, versões
    api/
      auth/[...nextauth]/route.ts
      auth/register/route.ts
      articles/route.ts
      articles/[id]/route.ts
      articles/[id]/sections/[kind]/route.ts
      articles/[id]/references/route.ts
      articles/[id]/references/[refId]/route.ts
      articles/[id]/ai/preview/route.ts
      articles/[id]/ai/suggestions/[sid]/generate/route.ts
      articles/[id]/ai/suggestions/[sid]/accept/route.ts
      articles/[id]/ai/suggestions/[sid]/reject/route.ts
      articles/[id]/versions/route.ts
      articles/[id]/versions/[vid]/route.ts
      articles/[id]/versions/[vid]/revert/route.ts
      articles/[id]/complete/route.ts
      articles/[id]/export/pdf/route.ts
      ai/usage/route.ts
      health/route.ts
  components/
    editor/                   # seções, contadores, checklist
    ai/                       # modal de preview, painel de sugestão
    versions/                 # lista e visualização
    references/               # formulário e lista ABNT
    ui/                       # primitivos mínimos
  lib/
    auth/                     # helpers de sessão
    validation/               # schemas Zod compartilháveis
    format/                   # ABNT, slug, datas
  server/
    db.ts                     # Prisma singleton
    auth.ts                   # configuração Auth.js
    services/
      articles.ts
      sections.ts
      suggestions.ts
      versions.ts
      references.ts
      quota.ts
      completion.ts
      pdf.ts
    ai/
      provider.ts             # interface
      ollama.ts
      mock.ts
      prompts.ts
    pdf/
      fonts/                  # TTF + licença
  test/
    unit/
    integration/
    e2e/
prisma/
  schema.prisma
  migrations/
  seed.ts
```

### Componentes novos

| Componente | Camada | Responsabilidade |
|---|---|---|
| `articles` service | server | CRUD, criação das 7 seções, versão inicial, escopo por usuário |
| `sections` service | server | Atualização de conteúdo, contagem, reabertura de concluído |
| `completion` service | server | Checklist e regra de conclusão por tipo |
| `quota` service | server | Reserva/confirmação/liberação e leitura da cota |
| `suggestions` service | server | Preview, geração, aceite/edição/rejeição e snapshot no aceite |
| `versions` service | server | Listagem, leitura e reversão append-only |
| `references` service | server | CRUD, validação e formatação ABNT |
| `ai` adapter | server | Interface `AiProvider`; Ollama real; mock determinístico |
| `pdf` | server | Renderização com `pdfkit` e buffer |
| Editor UI | client | Seções, contadores, checklist, salvar |
| AI UI | client | Modal de transparência, painel de sugestão, cota |
| Versions UI | client | Lista, leitura e confirmação de reversão |
| References UI | client | Formulário e lista ABNT |

### Fluxo de dados

```
Browser → route handler (Zod + sessão) → service → Prisma/Postgres
                                             ↘ ai adapter → Ollama
Browser ← JSON/erro padronizado ← service
PDF: route handler → completion check → pdf service (Buffer) → response
```

## Modelo de dados

### User

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| name | String | 1–120 chars |
| email | String | único, normalizado lowercase, 3–254 chars |
| passwordHash | String | bcrypt cost 12 |
| createdAt / updatedAt | DateTime | automáticos |

Índices: `UNIQUE(email)`. Não há verificação de e-mail no MVP.

### Article

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| userId | String | FK User, `onDelete: Cascade`, index |
| type | enum `COMPLETE` \| `EXPANDED` | imutável |
| status | enum `DRAFT` \| `COMPLETED` | default `DRAFT` |
| completedAt | DateTime? | preenchido ao concluir; limpo ao reabrir |
| createdAt / updatedAt | DateTime | automáticos |

Índices: `(userId, updatedAt)`, `(userId, status)`. Título não é campo do Article: é a seção `TITLE` (estrutura fixa).

### Section

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| articleId | String | FK Article, cascade |
| kind | enum `TITLE`, `ABSTRACT`, `INTRODUCTION`, `METHODOLOGY`, `RESULTS`, `CONCLUSION`, `REFERENCES` | obrigatório |
| content | Text | default `""`; máximo 20.000 chars |
| wordCount | Int | derivado no servidor; default 0 |
| createdAt / updatedAt | DateTime | automáticos |

Constraints: `UNIQUE(articleId, kind)` garante 7 seções. `REFERENCES.content` é sempre `""`; a lista vem de `Reference`.

### ArticleVersion

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| articleId | String | FK Article, cascade |
| versionNumber | Int | 1..N |
| snapshot | Json | snapshot integral (schema abaixo) |
| source | enum `INITIAL`, `SUGGESTION_ACCEPT`, `REVERT` | origem |
| sourceSuggestionId | String? | quando `SUGGESTION_ACCEPT` |
| revertedFromVersionId | String? | quando `REVERT` |
| createdAt | DateTime | automático |

Constraints: `UNIQUE(articleId, versionNumber)`; índice `(articleId, createdAt)`. Sem update/delete via API.

### AISuggestion

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| userId | String | FK User, cascade |
| articleId | String | FK Article, cascade |
| sectionId | String | FK Section, cascade |
| action | enum `STRUCTURE`, `IMPROVE`, `GENERATE_ABSTRACT` | obrigatório |
| status | enum `PREVIEWED`, `GENERATING`, `PENDING`, `ACCEPTED`, `EDITED`, `REJECTED`, `FAILED`, `EXPIRED` | default `PREVIEWED` |
| model | String | modelo usado |
| payload | Text | corpo técnico exato (JSON) |
| payloadHash | String | SHA-256 do payload |
| outputText | Text? | saída da IA |
| errorCode | String? | falha |
| expiresAt | DateTime | validade do preview (10 min) |
| appliedVersionId | String? | versão criada no aceite |
| createdAt / updatedAt / resolvedAt | DateTime | automáticos/opcionais |

Constraints: `UNIQUE` parcial em `sectionId` para status ativos (`PREVIEWED`, `GENERATING`, `PENDING`), criado em migration SQL raw. Índices: `(articleId, status)`, `(userId, createdAt)`.

### Reference

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| articleId | String | FK Article, cascade |
| type | enum `BOOK`, `ARTICLE`, `WEBSITE` | obrigatório |
| author | String | 1–200 chars; formato `SOBRENOME, Nome` |
| year | Int | 1000–2100 |
| title | String | 1–300 chars |
| publisher | String? | 0–200 chars; editora ou veículo |
| url | String? | URL http(s) válida; máx. 2.000 |
| createdAt / updatedAt | DateTime | automáticos |

Índice: `(articleId)`.

### AiUsage

| Campo | Tipo | Regras |
|---|---|---|
| id | String (cuid) | PK |
| userId | String | FK User, cascade |
| usageDate | Date (`@db.Date`) | dia em America/Fortaleza |
| used | Int | default 0; 0..20 |
| reserved | Int | default 0; 0 ou 1 |
| reservedUntil | DateTime? | TTL da reserva |
| createdAt / updatedAt | DateTime | automáticos |

Constraint: `UNIQUE(userId, usageDate)`. A data é calculada no servidor com `date-fns-tz`, nunca no cliente.

### Snapshot (JSON)

```json
{
  "schemaVersion": 1,
  "capturedAt": "2026-12-09T15:00:00.000Z",
  "article": { "type": "COMPLETE", "status": "DRAFT" },
  "sections": [
    { "kind": "TITLE", "content": "...", "wordCount": 8 }
  ],
  "references": [
    { "type": "BOOK", "author": "SILVA, João", "year": 2024, "title": "...", "publisher": "...", "url": null }
  ],
  "totals": {
    "words": 812,
    "references": 3,
    "bySection": { "TITLE": 8, "ABSTRACT": 180, "INTRODUCTION": 210 }
  }
}
```

O snapshot não guarda IDs de referência/seção; a restauração recria referências e atualiza seções por `kind`. `schemaVersion` permite evolução.

## Contratos de interface

Todas as rotas (exceto auth/register, health e Auth.js) exigem sessão. Erros usam:

```json
{ "error": { "code": "ARTICLE_INCOMPLETE", "message": "...", "details": { "issues": [] } } }
```

Códigos principais: `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `VALIDATION_ERROR` (422), `CONFLICT` (409), `ARTICLE_TYPE_IMMUTABLE` (422), `ARTICLE_INCOMPLETE` (422), `ARTICLE_NOT_COMPLETE` (422), `AI_SUGGESTION_PENDING` (409), `AI_IN_PROGRESS` (429), `AI_DAILY_LIMIT_REACHED` (429), `AI_UNAVAILABLE` (502), `AI_TIMEOUT` (504), `PREVIEW_EXPIRED` (410).

### Autenticação

| Método | Rota | Body | Resposta |
|---|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` | `201 { user: { id, name, email } }`; `409 EMAIL_IN_USE` |
| * | `/api/auth/[...nextauth]` | Auth.js | sessão/cookie |
| POST | `/api/auth/signout` | Auth.js | encerra sessão |

Regras: senha 8–72; e-mail normalizado; bcrypt 12; login inválido retorna mensagem genérica.

### Artigos e seções

| Método | Rota | Body | Resposta |
|---|---|---|---|
| GET | `/api/articles` | — | `{ articles: [{ id, title, type, status, words, updatedAt }] }` |
| POST | `/api/articles` | `{ type, title }` | `201 { article }` (7 seções + versão 1) |
| GET | `/api/articles/:id` | — | `{ article, sections, references, completion, activeSuggestions }` |
| PATCH | `/api/articles/:id` | `{ title? }` | `{ article }` (atualiza seção `TITLE`) |
| DELETE | `/api/articles/:id` | — | `204` |
| PUT | `/api/articles/:id/sections/:kind` | `{ content }` | `{ section, completion }`; reabre se concluído |
| GET | `/api/articles/:id/completion` | — | `{ complete, issues, totals }` |
| POST | `/api/articles/:id/complete` | — | `{ article, version? }` ou `422 ARTICLE_INCOMPLETE` |

`kind` aceita apenas os 7 valores; não há POST/DELETE de seção.

### Referências

| Método | Rota | Body | Resposta |
|---|---|---|---|
| GET | `/api/articles/:id/references` | — | `{ references, formatted }` (ordenado) |
| POST | `/api/articles/:id/references` | `{ type, author, year, title, publisher?, url? }` | `201 { reference }` |
| PATCH | `/api/articles/:id/references/:refId` | campos parciais | `{ reference }` |
| DELETE | `/api/articles/:id/references/:refId` | — | `204` |

Toda mutação reabre artigo concluído.

### IA

| Método | Rota | Body | Resposta |
|---|---|---|---|
| POST | `/api/articles/:id/ai/preview` | `{ action, sectionKind? }` | `201 { suggestionId, action, sectionKind, model, payload, expiresAt, quota }` |
| POST | `/api/articles/:id/ai/suggestions/:sid/generate` | — | `200 { suggestion }`; `429/502/504` |
| GET | `/api/articles/:id/ai/suggestions?status=PENDING` | — | `{ suggestions }` |
| POST | `/api/articles/:id/ai/suggestions/:sid/accept` | `{ editedText? }` | `{ suggestion, version }` |
| POST | `/api/articles/:id/ai/suggestions/:sid/reject` | — | `{ suggestion }` |
| GET | `/api/ai/usage` | — | `{ used, limit, remaining, resetsAt, inProgress }` |

`sectionKind` é obrigatório para `STRUCTURE`/`IMPROVE` e deve ser `ABSTRACT` em `GENERATE_ABSTRACT`. O preview não consome cota; a geração consome apenas no sucesso.

### Versões

| Método | Rota | Body | Resposta |
|---|---|---|---|
| GET | `/api/articles/:id/versions` | — | `{ versions: [{ id, versionNumber, source, createdAt }] }` |
| GET | `/api/articles/:id/versions/:vid` | — | `{ version, snapshot }` (leitura) |
| POST | `/api/articles/:id/versions/:vid/revert` | — | `{ article, version }` (nova versão) |

### PDF e saúde

| Método | Rota | Resposta |
|---|---|---|
| GET | `/api/articles/:id/export/pdf` | `application/pdf` ou `422 ARTICLE_NOT_COMPLETE` |
| GET | `/api/health` | `{ status: "ok", db: "up" }` |

## Fluxo de sugestão

```
[Usuário escolhe ação/seção]
        │
        ▼
POST /ai/preview
  - valida sessão/propriedade/seção
  - monta payload determinístico (prompts.ts)
  - calcula hash SHA-256
  - cria AISuggestion PREVIEWED (expira em 10 min)
        │
        ▼
[Modal: ação, modelo, payload literal, aviso de privacidade]
        │ confirmar
        ▼
POST /ai/suggestions/:sid/generate
  - valida PREVIEWED + expiresAt + ownership
  - quota.reserve(userId)  ── falha → 429 (sem chamada)
  - status GENERATING
  - aiProvider.generate(payload)  ── falha/timeout → FAILED + release
  - sucesso → outputText, PENDING, quota.commit
        │
        ▼
[Painel “Sugerido pela IA”]
   ├── Aceitar → aplica outputText + version + ACCEPTED
   ├── Editar e aceitar → aplica editedText + version + EDITED
   └── Rejeitar → REJECTED (sem alteração)
```

### Prompt builder

- `STRUCTURE`: entrada = conteúdo da seção; instrução para reorganizar em parágrafos coerentes, sem inventar fatos.
- `IMPROVE`: entrada = conteúdo da seção; instrução para melhorar clareza/coesão, preservando sentido.
- `GENERATE_ABSTRACT`: entrada = introdução + metodologia + resultados + conclusão; instrução para gerar resumo na faixa do tipo.
- O payload é o JSON completo da requisição Ollama `{ model, prompt, stream: false, options }`; o modal exibe esse JSON e o adapter envia exatamente esse corpo.
- Limites de entrada: seção até 20.000 chars; `GENERATE_ABSTRACT` usa até 6.000 chars por seção e sinaliza truncamento no preview. Saída limitada a 1.200 tokens (`num_predict`).
- `temperature: 0.3`, `top_p: 0.9`.

## Cota — algoritmo

Chave: `usageDate = formatInTimeZone(now, 'America/Fortaleza', 'yyyy-MM-dd')`.
TTL da reserva: `OLLAMA_TIMEOUT_MS + 15_000` (padrão 75s).

Reserva atômica (SQL conceitual):

```sql
INSERT INTO "AiUsage" ("id", "userId", "usageDate", "used", "reserved", "reservedUntil")
VALUES ($1, $2, $3::date, 0, 1, now() + ($4 || ' milliseconds')::interval)
ON CONFLICT ("userId", "usageDate") DO UPDATE
SET "reserved" = 1,
    "reservedUntil" = now() + ($4 || ' milliseconds')::interval,
    "updatedAt" = now()
WHERE "AiUsage"."used" < 20
  AND ("AiUsage"."reserved" = 0 OR "AiUsage"."reservedUntil" < now())
RETURNING *;
```

- Sem linha retornada: consultar `used`/`reserved` para distinguir `AI_DAILY_LIMIT_REACHED` de `AI_IN_PROGRESS`.
- Sucesso: `UPDATE ... SET used = used + 1, reserved = 0, reservedUntil = NULL`.
- Falha/timeout: `UPDATE ... SET reserved = 0, reservedUntil = NULL`.
- `used` nunca decresce; o “reset” é uma nova linha no dia seguinte.
- `GET /api/ai/usage` retorna `resetsAt` calculado como meia-noite seguinte em America/Fortaleza.

## Snapshot e reversão

### Criar versão (aceite ou reversão)

1. Abrir transação.
2. `SELECT ... FROM "Article" WHERE id = $1 FOR UPDATE` (serializa versões do artigo).
3. Ler artigo, seções e referências.
4. Calcular `nextVersion = MAX(versionNumber) + 1`.
5. Inserir `ArticleVersion` com snapshot.
6. Commit.

### Reverter

1. Transação + lock do artigo.
2. Validar que a versão pertence ao artigo.
3. Atualizar as 7 seções por `kind` com o conteúdo do snapshot (criar se faltar, defensivo).
4. Apagar referências atuais e recriar a partir do snapshot.
5. Definir `status = DRAFT`, `completedAt = null`.
6. Criar nova versão `source = REVERT`, `revertedFromVersionId = X`.
7. Commit.

A versão de destino permanece intacta. A nova versão é a ponta do histórico.

## Conclusão

`computeCompletion(article)` retorna:

```ts
{
  complete: boolean,
  issues: Array<{ code: string, section?: string, current: number, required: number }>,
  totals: { words: number, references: number }
}
```

Issues: `TITLE_EMPTY`, `ABSTRACT_TOO_SHORT`, `ABSTRACT_TOO_LONG`, `SECTION_TOO_SHORT`, `NO_REFERENCES`, `TOTAL_TOO_LOW`.

- Conclusão só ocorre via `POST /complete`, que recalcula e define `COMPLETED` + `completedAt`.
- `PUT` de seção, mutação de referência, aceite de sugestão e reversão definem `DRAFT` + limpam `completedAt`.
- A exportação recalcula; se não estiver completo, `422 ARTICLE_NOT_COMPLETE`.

## Contagem de palavras

Pseudocódigo único (`src/lib/format/word-count.ts`):

```ts
const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
export function countWords(text: string): number {
  return text.normalize('NFC').match(TOKEN)?.length ?? 0;
}
```

- Total = `TITLE + ABSTRACT + INTRODUCTION + METHODOLOGY + RESULTS + CONCLUSION + countWords(formatReferences(refs))`.
- O mesmo helper é usado em `Section.wordCount`, `computeCompletion`, snapshot e UI (via API).

## ABNT

Entrada: `{ type, author, year, title, publisher?, url? }`.

Formatação (`formatReference`):

- `BOOK`: `${author}. ${title}.` + (publisher ? ` ${publisher}, ${year}.` : ` ${year}.`)
- `ARTICLE`: `${author}. ${title}.` + (publisher ? ` ${publisher}, ${year}.` : ` ${year}.`)
- `WEBSITE`: `${author}. ${title}. ${year}.` + (url ? ` Disponível em: ${url}.` : '')

Ordenação (`sortReferences`):

1. `surname = author.includes(',') ? author.split(',')[0] : lastWord(author)`.
2. Normalizar: NFD, remover diacríticos, lowercase, trim.
3. Comparar com `Intl.Collator('pt-BR', { sensitivity: 'base' })`.
4. Empate: ano crescente; depois título.
5. Autor vazio (defensivo): usar título como chave.

A UI e o PDF usam a mesma função; a lista é renderizada com recuo pendente.

## PDF

- `pdfkit` com fonte TTF serifada embutida (Tinos Regular/Bold, licença Apache 2.0) em `src/server/pdf/fonts/`.
- A4; margens 70pt; corpo 12pt; entrelinha ~1.5; título 16pt bold centralizado; headings 12pt bold uppercase; referências com hanging indent.
- Cabeçalho: título; rodapé: página X.
- Metadados: title, author (nome do usuário), subject “SciWrite”.
- `renderPdf(article, sections, references, user): Promise<Buffer>`; `doc.on('data')` + `doc.on('end')`.
- Rota: `runtime = 'nodejs'`, `Cache-Control: no-store`, `Content-Disposition: attachment; filename="<slug>.pdf"`.
- Teste: `%PDF-` no início e texto extraído com `pdf-parse` contendo título e headings.

## Segurança e isolamento

- `server-only` em `src/server/**` e `src/lib/auth/**`; import no cliente falha em build.
- `requireUser()` lê a sessão Auth.js; `requireArticle(userId, articleId)` retorna 404 se não for dono.
- Toda mutação valida `Origin`/`Referer` same-origin (defesa CSRF adicional ao cookie SameSite=Lax).
- Zod em todos os bodies/params; limites de tamanho: seção 20.000, título 300, referência 2.000, payload 40.000.
- Senha: bcrypt cost 12; nunca logar senha, payload ou conteúdo.
- Sem `dangerouslySetInnerHTML`; React escapa; PDFKit recebe texto puro.
- Sessão JWT httpOnly/secure em produção; `AUTH_SECRET` forte; sem segredos no repositório.
- Consultas via Prisma (sem SQL concatenado); SQL raw da cota usa parâmetros.
- Exclusão de artigo em cascata; sem soft delete no MVP.

## Estratégia de erro

| Cenário | Comportamento | Retry? |
|---|---|---|
| Não autenticado | 401 `UNAUTHENTICATED`; redirect em páginas | Não |
| Artigo de terceiro | 404 `NOT_FOUND` | Não |
| Payload inválido | 422 `VALIDATION_ERROR` com detalhes | Não |
| Sugestão ativa na seção | 409 `AI_SUGGESTION_PENDING` | Após resolver |
| Preview expirado | 410 `PREVIEW_EXPIRED` | Novo preview |
| Ollama indisponível | 502 `AI_UNAVAILABLE`; cota liberada | Manual |
| Ollama timeout | 504 `AI_TIMEOUT`; cota liberada | Manual |
| Cota esgotada | 429 `AI_DAILY_LIMIT_REACHED` com `resetsAt` | Após reset |
| Geração em andamento | 429 `AI_IN_PROGRESS` | Após terminar |
| Artigo incompleto | 422 `ARTICLE_INCOMPLETE` com issues | Após completar |
| Artigo não concluído no PDF | 422 `ARTICLE_NOT_COMPLETE` | Após concluir |
| Erro inesperado | 500 `INTERNAL_ERROR`; log com requestId | Não |

## Impacto em sistemas existentes

Projeto novo; sem sistemas legados. O único acoplamento externo é o Ollama local e o PostgreSQL do Compose.

## Plano de rollback

- Código: reverter o commit problemático; migrations Prisma são versionadas.
- Banco local: `docker compose down -v` recria o volume; para preservar dados, restaurar dump antes de migration destrutiva.
- Feature de IA: desligar via `AI_MOCK=true` (teste) ou remover rota; o restante do editor continua funcionando.
- PDF: se `pdfkit` falhar, a rota retorna erro e o artigo permanece intacto.

## Dependências externas

- `postgres:16-alpine` no Compose.
- Ollama local + `qwen3.5:4b` para smoke real; mock para CI.
- Pacotes: `next`, `react`, `typescript`, `tailwindcss`, `next-auth`, `@prisma/client`, `prisma`, `zod`, `bcryptjs`, `pdfkit`, `date-fns`, `date-fns-tz`, `server-only`, `vitest`, `@playwright/test`, `pdf-parse` (dev).

## Métricas de sucesso

- `npm test`, `npm run test:e2e`, `npm run lint`, `npm run typecheck`, `npm run build` verdes.
- Teste de isolamento com 2 usuários cobre artigo, seção, referência, sugestão e versão.
- Teste concorrente de cota: 20 sucessos sequenciais + bloqueio da 21ª; duas simultâneas não ultrapassam 1 reserva.
- PDF gerado com `%PDF-` e texto extraído contendo título/seções.
- Tempo de geração mock < 1s; real depende do Ollama (timeout 60s).

## Riscos e trade-offs

- **Ollama 4b:** qualidade/latência variável; mitigado por prompt focado e modelo configurável.
- **Single-flight:** limita paralelismo por usuário; aceitável no MVP.
- **Snapshot integral:** crescimento de banco; seções limitadas a 20k chars.
- **ABNT simplificada:** campos insuficientes para citação completa de artigo; documentar no README e v2.
- **Total incluindo referências:** decisão interpretativa; ajustável no helper se o Maestro revisar.
- **Auth sem recuperação:** usuário que esquece a senha perde acesso; documentar.
- **Sem deploy:** o portfólio fica local até decisão futura.

## Checklist de design

- [x] Opções relevantes consideradas (auth, API, PDF, cota, versões, preview).
- [x] Trade-offs explícitos.
- [x] Fluxo de dados do input ao output.
- [x] Cenários de falha mapeados.
- [x] Modelo de dados com constraints.
- [x] Contratos de rota.
- [x] Plano de rollback.
- [x] Tasks podem ser derivadas diretamente.
