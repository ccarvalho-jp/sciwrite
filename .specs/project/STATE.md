# STATE — SciWrite

Atualizado em: 2026-12-10

## Decisões técnicas

| Data | Decisão | Justificativa | Trade-off | Revisar em |
|---|---|---|---|---|
| 2026-12-09 | Next.js App Router + TypeScript + Tailwind | Stack definida pelo Maestro; App Router permite server components e route handlers no mesmo runtime Node | Sem design system completo no MVP | M5 |
| 2026-12-09 | Auth.js Credentials com sessão JWT | Simples para e-mail+senha; sem dependência de adapter/sessão no banco | Sem revogação central de sessão; sem verificação/recuperação no MVP | v2 |
| 2026-12-09 | PostgreSQL 16 via Docker Compose + Prisma | Banco relacional adequado a snapshots/transações; Prisma acelera modelagem e migrations | Lock-in no Prisma; migrações SQL específicas do Postgres | v2 se necessário |
| 2026-12-09 | Ollama local, modelo `qwen3.5:4b` por env | Privacidade/LGPD e custo zero de API; chamada server-side | Latência/qualidade dependem da máquina; sem fallback | v2 |
| 2026-12-09 | Adapter de IA com mock determinístico | Testes não dependem do Ollama; CI reproduzível | Mock pode divergir do modelo real; smoke manual necessário | M3 |
| 2026-12-09 | Preview do payload persistido em `AISuggestion` (status `PREVIEWED`) | Garante que o texto enviado é exatamente o exibido ao usuário | Mais um estado e expiração para gerenciar | M3 |
| 2026-12-09 | Cota por reserva single-flight em `AiUsage` (`used` + `reserved` + `reservedUntil`) | Segura sob concorrência sem lock distribuído; conta só sucesso; crash recupera por TTL | Uma geração de IA por usuário por vez; segunda aba recebe 429 | M3 |
| 2026-12-09 | Snapshot integral em JSON + versão append-only | Simples de reverter e auditar; independe de diff | Duplicação de dados; snapshots grandes | M3 |
| 2026-12-09 | Reverter cria nova versão e reabre o artigo como `DRAFT` | Mantém histórico append-only e exige reconfirmação da conclusão | Usuário precisa concluir novamente | M4 |
| 2026-12-09 | Tipo do artigo imutável após criação | Evita invalidar limites, conclusão e histórico | Usuário recria o artigo para trocar o tipo | v2 |
| 2026-12-09 | Edição de artigo concluído reabre para `DRAFT` | Impede artigo "concluído" abaixo dos limites (RN1.8) | Exportação fica indisponível até reconcluir | M4 |
| 2026-12-09 | PDF server-side com `pdfkit` | Node puro, sem browser, estável em runtime Node; layout linear suficiente | Paginação/layout manuais; sem HTML→PDF | M4 |
| 2026-12-09 | Contagem por tokens Unicode de letras/números; hífen/apóstrofo une o token | Determinística e testável em português | Não é a contagem de editores como Word | M4 |
| 2026-12-09 | Total de palavras inclui título e lista ABNT formatada | Interpretação literal de "artigo inteiro" | Referências podem ajudar a atingir o total | Revisão do Maestro |
| 2026-12-09 | Uma referência = um autor no MVP; ordenação por sobrenome antes da vírgula | Atende RN1.7 com os campos disponíveis | Múltiplos autores e periódico completo ficam para v2 | v2 |
| 2026-12-09 | Sem streaming de IA; timeout configurável (60s padrão) | Simplifica UI, cota e tratamento de erro | Usuário espera resposta completa | v2 |
| 2026-12-09 | Testes de integração com Postgres real `sciwrite_test` | Captura comportamento de transação/constraint que mock não captura | Exige Docker no ambiente de teste | M5 |
| 2026-12-09 | Deploy adiado; entrega local + README | Decisão do Maestro em 2026-12-09 | Sem link público no portfólio por enquanto | v2 |
| 2026-12-10 | Prisma 6.19.3 (versão fixada) + `prisma.config.ts` | API estável com `@prisma/client` clássico (sem driver adapter); seed via config, sem `package.json#prisma` | Não usa o Prisma 7; migrar depois exige adapter | v2 |
| 2026-12-10 | Auth.js v5 beta (`next-auth@5.0.0-beta.32`) + `bcryptjs` | Credentials com sessão JWT e route handler idiomático no App Router | Dependência beta; sem revogação central de sessão | v2 |
| 2026-12-10 | Guard de `/app` em `(app)/app/layout.tsx`, sem middleware | Evita middleware consultando Prisma no edge; guard roda no server component | Toda rota nova precisa repetir o guard/rota protegida | M2 |
| 2026-12-10 | Vitest aponta `DATABASE_URL`→`TEST_DATABASE_URL` e `BCRYPT_COST=4` | Integração roda no Postgres real `sciwrite_test` sem tocar o banco de dev; suíte rápida | Override existe só no processo de teste | M5 |
| 2026-12-10 | `POST /api/articles` devolve o `ArticleDetail` na raiz (`article.id`, `sections`, `completion`) | Mantém o mesmo shape do GET e evita `article.article` | Resposta tem mais campos que o mínimo `{ article }` | M3 |
| 2026-12-10 | Referência: URL só http(s), ano 1000–2100, título ≤300; cliente espelha os ranges | Alinha ao design e evita `javascript:` em link futuro | Mensagens de validação precisam ser mantidas em dois lugares | M5 |
| 2026-12-10 | Testes de rota cobrem shape/CSRF/erros além dos testes de serviço | O bug `article.article` escapou dos testes de serviço e foi pego na revisão | Mais uma camada de teste para manter | M5 |

## Bloqueios ativos

| ID | Bloqueio | Impacto | Responsável | Status |
|---|---|---|---|---|
| B01 | Aprovação do Gate 1 pelo Maestro | Impede iniciar M1 | Maestro | Fechado — aprovado em 2026-12-10 |
| B02 | Ollama real disponível na máquina para smoke test | Sem ele, validação fica só no mock | João Pedro | Aberto (não bloqueia spec) |
| B03 | Crédito do provider do agente SciWrite esgotado (`Insufficient Balance`) | Impediu iniciar M1 via agente | João Pedro | Fechado — M1 executado em 2026-12-10 |

## Lições aprendidas

- 2026-12-09 — `maestri ask` retorna apenas a última tela do terminal; para drafts longos, pedir resposta curta ou escrever em arquivo próprio. Nesta sessão, as notas úteis de Infra/Back/Front foram parciais; o design foi centralizado pelo SciWrite.
- 2026-12-09 — Regras de contagem e de conclusão precisam ser definidas no servidor e testadas com o mesmo helper para evitar divergência entre UI e API.
- 2026-12-10 — Testes de integração devem apontar `DATABASE_URL` para `sciwrite_test`; sem isso os serviços escrevem no banco de dev e os asserts de contagem falham de forma enganosa.
- 2026-12-10 — `pkill -f <literal>` pode casar com o próprio shell que o executa; usar o truque do colchete (`[n]ext-server`) em scripts de limpeza.
- 2026-12-10 — Revisão de código pegou `POST /api/articles` aninhando `article.article` e quebrando o fluxo criar→editar; testes de serviço não cobrem shape HTTP. Manter testes de rota para mutações e erros.
- 2026-12-10 — Validação de UI e servidor precisa usar os mesmos ranges (ano 1000–2100, título 300, URL http(s) ≤2000) e enviar string vazia para limpar campos opcionais.

## Deferred ideas

- `.docx` — motivo: v2 declarada.
- Deploy em nuvem — motivo: decisão de adiar; local + README.
- Verificação de e-mail/recuperação de senha — motivo: fora do MVP.
- Múltiplos autores/import BibTeX — motivo: campos e tempo.
- Streaming de IA — motivo: complexidade de cota/UI.
- Diff visual de versões — motivo: snapshot + leitura resolve o MVP.

## Preferências do operador

- Português brasileiro; respostas curtas e diretas.
- Commits pequenos, mensagem clara, desde o primeiro dia.
- Nenhum dado de teste fixo no código; seeders/fixtures separados.
- Decisões de produto/arquitetura passam pelo Maestro antes de implementar.
- Repo público `ccarvalho-jp/sciwrite`; pasta local `~/Projetos/Teste-Pessoal/SciWrite`.
- Não tocar nos projetos EstoquePro/Foco.

## Sessão atual

**Última atividade:** 2026-12-10
**Feature em progresso:** MVP — M2 (artigos/editor/referências) concluído; aguardando Gate M2 do Maestro.
**Próxima ação:** Não iniciar M3 sem aprovação. Após aprovação, começar por T12 (adapter de IA/prompts) e T13 (preview).
**Evidências do M1:** T02 `031045e`, T03 `2b87f04`, T04 `39fcef4`, T05 `43b62d1`, hardening `3675c9b`; 19 testes verdes; smoke register→login→logout.
**Evidências do M2:** T06 `d362f51`, T07 `e225405`, T08 `04d041b`, T10 `fd37089`, T09 `b87e4a1`, fix de revisão `2993712`, T11 `fc508e6`; 63 testes verdes em 11 arquivos; smoke HTTP criar→editar→3 referências ABNT com páginas SSR `/app`, `/app/articles/new` e `/app/articles/:id` em 200.
**Contexto a carregar:** `PROJECT.md`, `features/mvp/spec.md`, `features/mvp/design.md`, `features/mvp/tasks.md`.
