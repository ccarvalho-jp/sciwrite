# SciWrite

Assistente de escrita científica com IA para estudantes que precisam produzir o primeiro artigo ou resumo expandido e não sabem por onde começar.

> **Status:** MVP completo (v0.1.0) — autenticação, artigos com 7 seções, editor com contagem no servidor, referências ABNT, sugestões de IA com preview transparente, versões reversíveis e exportação em PDF.
>
> **Demo:** https://sciwrite-eight.vercel.app · login `demo@sciwrite.local` / `demo12345` (IA em modo **mock** na nuvem — ver Limitações).

![Editor do SciWrite com checklist de conclusão e painel de sugestão de IA](docs/screenshot.png)

## Problema

Estudantes travam antes de escrever a primeira pesquisa: não sabem quais seções um artigo exige, quanto conteúdo é necessário, como pedir ajuda à IA sem perder autoria e como organizar referências. O SciWrite guia a escrita por uma estrutura científica fixa, mostra exatamente o que será enviado à IA, só aplica sugestões com confirmação explícita e mantém histórico de versões.

## Stack

- **Front-end:** Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4
- **Autenticação:** Auth.js v5 (Credentials, e-mail + senha, bcrypt)
- **Banco:** PostgreSQL 16 via Docker Compose + Prisma 6
- **IA:** Ollama local (`qwen3.5:4b`), chamada somente server-side, com mock determinístico para testes
- **PDF:** `pdfkit` com fonte Tinos embutida
- **Testes:** Vitest (unidade + integração no Postgres real) e Playwright (E2E + axe)

## Como rodar do zero

Pré-requisitos: Node.js 22+, npm e Docker com Compose.

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# edite .env e gere AUTH_SECRET com: openssl rand -base64 32

# 3. Subir o PostgreSQL 16 (cria sciwrite e sciwrite_test)
npm run db:up

# 4. Aplicar migrations
npm run db:migrate

# 5. (Opcional) Criar usuário/artigo de demonstração
#    defina SEED_DEMO_NAME, SEED_DEMO_EMAIL e SEED_DEMO_PASSWORD no .env
npm run db:seed

# 6. Iniciar o app
npm run dev
```

App em `http://localhost:3000`. Healthcheck do banco: `docker compose ps db` deve mostrar `healthy`.

Para recomeçar o banco do zero: `docker compose down -v && npm run db:up && npm run db:migrate`.

### Variáveis de ambiente

| Variável | Para que serve |
|---|---|
| `POSTGRES_*` | Banco local do Compose (usuário, senha, database, porta) |
| `DATABASE_URL` | Conexão do app/migrations no banco de desenvolvimento |
| `TEST_DATABASE_URL` | Conexão usada pelos testes de integração e E2E (`sciwrite_test`) |
| `AUTH_SECRET` | Segredo do Auth.js (obrigatório; gere com `openssl rand -base64 32`) |
| `AUTH_URL` | URL local do Auth.js |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | Endpoint e modelo do Ollama (`qwen3.5:4b`) |
| `OLLAMA_TIMEOUT_MS` | Timeout da geração (padrão 60s) |
| `AI_MOCK` | `true` usa o mock determinístico (testes/CI); `false` usa o Ollama |
| `AI_DAILY_LIMIT` | Limite diário de sugestões (20) |
| `SEED_DEMO_*` | Dados explícitos do seeder de demonstração (sem valores padrão) |

### IA local (importante)

A IA só roda em **Ollama local**. Não há fallback de nuvem e **o Ollama não é alcançável em deploy cloud** — em plataformas gerenciadas o recurso de IA ficaria indisponível; levar a IA para a nuvem é trabalho de v2 com opt-in explícito. Para testar sem IA real, use `AI_MOCK=true`. Com o Ollama ligado, valide com `npm run ai:smoke`.

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Ciclo do Next.js |
| `npm run lint` / `typecheck` | ESLint e TypeScript |
| `npm test` | Vitest: unidade + integração no Postgres real |
| `npm run test:e2e` | Playwright: fluxo principal com IA mock (builda antes) |
| `npm run test:a11y` | Playwright + axe: acessibilidade e 360px |
| `npm run ai:smoke` | Smoke opcional contra o Ollama real |
| `npm run db:up` / `db:down` | Sobe/derruba o PostgreSQL |
| `npm run db:migrate` / `db:migrate:test` | Migrations no banco de dev / de teste |
| `npm run db:seed` | Seeder demo idempotente, só com `SEED_DEMO_*` |
| `npm run db:test:reset` | Recria o banco de teste |

Os testes de integração e o E2E usam `TEST_DATABASE_URL` (`sciwrite_test`). O Vitest aponta `DATABASE_URL` para ele durante a suíte.

## Testes e CI

- **Unidade/integração (Vitest):** contagem de palavras, limites, ABNT, conclusão, cota concorrente, preview/geração, versões, PDF e contratos HTTP (401/403/404/409/410/422/429/502/504).
- **E2E (Playwright):** registra um usuário único por execução, cria artigo, preenche as 7 seções, adiciona referência, roda preview/geração/aceite com IA mock, conclui, baixa e valida o PDF (`%PDF-`) e reverte uma versão.
- **Acessibilidade:** `@axe-core/playwright` sem violações críticas/sérias nas telas principais, foco preso no modal, fechamento por Esc e viewport 360px sem overflow.
- **CI (GitHub Actions):** job de qualidade com Postgres 16 (lint, typecheck, testes, build) e job de E2E com Chromium, sem Ollama real.

## Regras de negócio (resumo)

- Artigo pertence a um único usuário; sem colaboração no MVP.
- Estrutura fixa de 7 seções: título, resumo, introdução, metodologia, resultados, conclusão e referências.
- Artigo completo: resumo 150–250 palavras, demais seções ≥100, total ≥800. Resumo expandido: 100–150, ≥50, total ≥400.
- IA sugere, não decide: preview com o payload literal, depois aceitar/editar/rejeitar. O texto pendente nunca entra na seção sozinho.
- Cada aceite gera uma versão integral do artigo; reverter também gera nova versão e reabre como rascunho.
- 20 sugestões de IA por usuário/dia (America/Fortaleza), contando apenas gerações bem-sucedidas.
- Referências em ABNT (livro, artigo e site), ordenadas por sobrenome.
- Exportação em PDF apenas para artigo concluído.

## Limitações do MVP

- Sem verificação de e-mail ou recuperação de senha.
- Um autor por referência e ABNT simplificada (sem cidade, periódico, volume ou páginas).
- Sem `.docx`, colaboração, rich text, imagens, tabelas ou equações.
- **Deploy em nuvem** ativo (https://sciwrite-eight.vercel.app), mas a **IA usa mock** lá: o Ollama local não é alcançável em cloud. IA real exige Ollama local/self-hosted.
- Rate limiting de login/registro fica como hardening futuro.

## Documentação

- `.specs/project/` — visão, roadmap e estado do projeto
- `.specs/features/mvp/` — spec, design e tasks do MVP
- `src/server/pdf/fonts/` — fonte Tinos e licença

## Licença

A definir.
