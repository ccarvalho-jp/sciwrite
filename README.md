# SciWrite

Assistente de escrita científica com IA para estudantes que precisam produzir o primeiro artigo ou resumo expandido e não sabem por onde começar.

> **Status:** fundação (M1) e artigos/editor/referências (M2) implementados — Next.js, PostgreSQL/Prisma, autenticação, CRUD de artigos com 7 seções, contagem no servidor, painel de conclusão e referências ABNT. Próximos milestones em `.specs/project/ROADMAP.md`.

## Problema

Estudantes frequentemente travam antes de escrever a primeira pesquisa: não sabem quais seções um artigo científico exige, quanto conteúdo é necessário em cada uma, como pedir ajuda à IA sem perder autoria e como organizar referências. O SciWrite guia a escrita por uma estrutura científica fixa, oferece sugestões de IA que só entram no texto com confirmação explícita e mantém histórico de versões.

## Stack

- **Front-end:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Autenticação:** Auth.js (credentials, e-mail + senha)
- **Banco:** PostgreSQL 16 via Docker Compose + Prisma
- **IA:** Ollama local (modelo padrão `qwen3.5:4b`, endpoint configurável), chamada somente server-side
- **Exportação:** PDF server-side

## Como rodar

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

# 5. Popular dados de demonstração (opcional; exige SEED_DEMO_* no .env)
npm run db:seed

# 6. Iniciar o app
npm run dev
```

App em `http://localhost:3000`. Healthcheck do banco: `docker compose ps db` deve mostrar `healthy`.

### Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe o Next.js em modo desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm run lint` | Roda o ESLint |
| `npm run typecheck` | Roda o TypeScript sem emitir arquivos |
| `npm test` | Roda Vitest (unidade + integração) |
| `npm run db:up` / `db:down` | Sobe/derruba o PostgreSQL do Compose |
| `npm run db:migrate` | Aplica migrations no banco de desenvolvimento |
| `npm run db:migrate:test` | Aplica migrations em `sciwrite_test` |
| `npm run db:seed` | Cria o usuário/artigo demo somente se `SEED_DEMO_*` estiver definido |
| `npm run db:test:reset` | Recria o banco de teste do zero |

Os testes de integração usam `TEST_DATABASE_URL` (`sciwrite_test`). O banco de teste é criado pelo script em `docker/init/` na primeira subida do volume, e o Vitest aponta `DATABASE_URL` para ele durante a suíte (o custo do bcrypt também cai só nos testes).

### Autenticação

- `/register` cria a conta (nome, e-mail e senha de 8–72 caracteres). O e-mail é normalizado e duplicatas retornam 409.
- `/login` autentica com Credentials; erro de credencial é sempre genérico.
- `/app` é protegido: sem sessão, redireciona para `/login`; as APIs respondem 401.
- O login usa sessão JWT de 30 dias. `AUTH_SECRET` é obrigatório (gere com `openssl rand -base64 32`).

### Artigos, editor e referências

- `/app` lista os artigos do usuário com tipo, status, palavras e data de atualização; há estado vazio e CTA de criação.
- `/app/articles/new` cria um artigo `COMPLETE` ou `EXPANDED`, gera as 7 seções fixas e a versão 1 do snapshot.
- `/app/articles/[id]` edita cada seção, mostra contador de palavras e o painel de conclusão; salvar em artigo concluído reabre como rascunho.
- A aba **Referências** cria, edita e exclui livro/artigo/site, com validação por campo e lista ABNT ordenada.
- APIs: `/api/articles`, `/api/articles/:id`, `/sections/:kind`, `/completion` e `/references`; toda operação é escopada por usuário (404 para terceiros) e mutações validam a origem.

### Testes

```bash
npm run db:up          # uma vez
npm run db:migrate:test  # aplica as migrations em sciwrite_test
npm test               # unidade + integração em Postgres real
```

Cobertura atual: constraints do design, auth, contagem/limites/ABNT/conclusão, CRUD de artigos e referências, isolamento por usuário, reabertura de artigo concluído, rotas (401/403/404/422) e smoke HTTP do fluxo criar→editar→referenciar.

## Regras de negócio (resumo)

- Artigo pertence a um único usuário; sem colaboração no MVP.
- Estrutura fixa de 7 seções: título, resumo, introdução, metodologia, resultados, conclusão e referências.
- Artigo completo: resumo 150–250 palavras, demais seções ≥100, total ≥800.
- Resumo expandido: resumo 100–150 palavras, demais seções ≥50, total ≥400.
- IA sugere, não decide: toda sugestão é aceita, editada ou rejeitada pelo usuário.
- Cada aceite gera uma versão integral do artigo; reverter também gera nova versão.
- Antes de enviar texto à IA, o app mostra exatamente o payload; o texto não é usado para treinar modelos.
- 20 sugestões de IA por usuário/dia (America/Fortaleza), contando apenas gerações bem-sucedidas.
- Referências em ABNT (livro, artigo e site), ordenadas alfabeticamente.
- Artigo só é concluído quando todas as seções obrigatórias atingem os limites do tipo.
- Exportação em PDF apenas para artigo concluído; `.docx` fica para a v2.

## Documentação

- `.specs/project/` — visão, roadmap e estado do projeto
- `.specs/features/mvp/` — spec, design e tasks do MVP

## Licença

A definir.
