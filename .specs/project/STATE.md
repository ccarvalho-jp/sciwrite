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
| 2026-12-10 | Payload Ollama inclui `think: false` para o `qwen3.5:4b` | Sem isso o modelo entra em modo thinking e estoura o timeout na CPU | Depende da compatibilidade do modelo com `think`; smoke real documentado | v2 |
| 2026-12-10 | Índice único parcial de sugestão ativa via migration raw | O Prisma não modela índice parcial; garante 1 ativa por seção no banco | Precisa de SQL manual e cuidado em futuras migrations | v2 |
| 2026-12-10 | CSRF compara `Origin`/`Referer` com o header `Host` | `request.url` divergia de `127.0.0.1` no `next start`; Host é correto atrás de proxy | Requer confiança no `Host`/`x-forwarded-proto` do proxy em produção | v2 |
| 2026-12-10 | E2E Playwright roda contra build (`next start`), não `next dev` | O dev server não hidratou os client components no Playwright; o script builda antes | E2E mais lento (~build), porém fiel e estável | M5 |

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
- 2026-12-10 — No Playwright, regex de URL `/app/articles/[a-z0-9]+$` casava `/app/articles/new`; usar negative lookahead para esperar o ID real.
- 2026-12-10 — `next dev` não hidratou no Chromium do Playwright; E2E contra `next start` resolveu e ainda valida o build.
- 2026-12-10 — axe pegou contraste `stone-500` sobre `stone-100` (4.38:1) e `<pre>` scrollável sem foco; corrigido com `stone-600` e `tabIndex={0}`.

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
**Feature em progresso:** MVP concluído (M1–M5) e tagueado `v0.1.0`.
**Próxima ação:** Nenhuma dentro do MVP. Trabalhos futuros ficam no backlog v2 (deploy, recuperação de senha, `.docx`, IA em nuvem).
**Evidências do M1:** T02 `031045e`, T03 `2b87f04`, T04 `39fcef4`, T05 `43b62d1`, hardening `3675c9b`; 19 testes; smoke register→login→logout.
**Evidências do M2:** T06 `d362f51`, T07 `e225405`, T08 `04d041b`, T10 `fd37089`, T09 `b87e4a1`, fix `2993712`, T11 `fc508e6`; 63 testes; smoke HTTP criar→editar→referências.
**Evidências do M3:** T12 `6ccde06`, T14 `bcc5e56`, T13 `5da14b5`, T15 `7d99d0c`, T16 `c46e7c7`, T17 `40a1946`, T18 `75d29af`, T19 `f1055cf`; smoke real do Ollama `qwen3.5:4b` em ~15s com `think:false`.
**Evidências do M4:** T20 `8163952`, T21 `184b2f6`, T22 `31966b8`; PDF `%PDF-` com texto extraído contendo título, seções e ABNT.
**Evidências do M5:** T23 `8a4daa3`, CSRF por Host `3e6f73d`, T25 `5c53f61`, T26 `48e18a9`, T24 `a6d7170`; E2E principal + 2 de a11y verdes; 108 testes Vitest em 20 arquivos; CI com jobs de qualidade e E2E.
**Contexto a carregar:** `PROJECT.md`, `features/mvp/spec.md`, `features/mvp/design.md`, `features/mvp/tasks.md`.
