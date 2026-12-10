# MVP — Spec (SciWrite)

Atualizado em: 2026-12-09
Feature: `mvp`
Fonte de verdade: `/home/pablojonh/Projetos/Teste-Pessoal/docs/regras-de-negocio.md` (2026-12-09) + decisões do Maestro.

## Contexto

O SciWrite é o segundo projeto do portfólio. O MVP precisa provar um fluxo completo de escrita científica assistida: autenticar, criar artigo, escrever por seções, pedir sugestões de IA com transparência, versionar, concluir e exportar PDF. O produto é individual: um artigo pertence a um único usuário.

## Problema real

O estudante não tem um método guiado para escrever o primeiro artigo e não confia em ferramentas de IA que alteram texto ou enviam dados sem transparência. O MVP resolve isso com estrutura fixa, validação de completude, sugestões que exigem confirmação e processamento local.

## Atores

- **Estudante (único ator):** cria conta, gerencia seus artigos, escreve, pede sugestões, aceita/edita/rejeita, conclui e exporta.

## Requisitos

| ID | Requisito | Prioridade | Rastreia |
|---|---|---|---|
| R01 | Cadastro e login com e-mail + senha; logout; sessão protegida; sem verificação/recuperação no MVP | Must | MVP |
| R02 | Todo artigo pertence a um único usuário; toda leitura/escrita é escopada por `userId`; acesso a artigo de terceiro responde 404 | Must | RN1.1 |
| R03 | Artigo tem tipo `COMPLETE` ou `EXPANDED`, imutável, e exatamente 7 seções fixas criadas na criação | Must | RN1.2 |
| R04 | Conteúdo editável por seção, com contagem de palavras determinística no servidor | Must | RN1.3 |
| R05 | Limites de palavras por tipo aplicados no servidor e refletidos na UI | Must | RN1.3 |
| R06 | Sugestão de IA nunca altera texto sozinha; ciclo preview → gerar → pendente → aceitar/editar/rejeitar | Must | RN1.4 |
| R07 | Três ações de IA: estruturar, melhorar texto e gerar resumo | Must | MVP |
| R08 | Antes de enviar, exibir exatamente o payload; IA apenas local; texto não usado para treino | Must | RN1.6 |
| R09 | Cota de 20 gerações bem-sucedidas por usuário/dia (America/Fortaleza), segura sob concorrência, sem fallback | Must | RN1.9 |
| R10 | Cada aceite gera snapshot integral append-only; listar/ver versões; reverter cria nova versão | Must | RN1.5 |
| R11 | Referências ABNT (livro/artigo/site), autor+ano+título obrigatórios, ordenadas por sobrenome | Must | RN1.7 |
| R12 | Conclusão bloqueada até todos os limites do tipo serem atingidos; edição de concluído reabre | Must | RN1.8 |
| R13 | PDF server-side apenas de artigo concluído; `.docx` fora do MVP | Must | RN1.10 |
| R14 | CRUD de artigos: listar, criar, ler, atualizar metadados e excluir | Must | MVP |
| R15 | Editor por seções com contadores, checklist de conclusão e navegação entre seções | Must | MVP |
| R16 | Seeder de demonstração explícito e separado; nenhum dado de teste fixo no código de produção | Must | Regras gerais |
| R17 | README com problema, stack, como rodar e print/GIF; execução local documentada | Should | Regras gerais |
| R18 | Testes automatizados: unidade, integração com Postgres real `sciwrite_test`, E2E e mock de IA | Must | Gate 1 |
| R19 | UI responsiva, acessível e com estados de loading/vazio/erro, inclusive falha de IA e cota | Should | Qualidade |
| R20 | CI com lint, typecheck, testes e build | Should | Qualidade |

## Regras detalhadas

### 1. Tipos e limites (RN1.3)

| Tipo | Resumo | Introdução | Metodologia | Resultados | Conclusão | Total mínimo |
|---|---|---|---|---|---|---|
| `COMPLETE` (artigo completo) | 150–250 palavras | ≥100 | ≥100 | ≥100 | ≥100 | ≥800 |
| `EXPANDED` (resumo expandido) | 100–150 palavras | ≥50 | ≥50 | ≥50 | ≥50 | ≥400 |

- Título: presença obrigatória; não tem mínimo de palavras; conteúdo não vazio após `trim()`.
- Referências: mínimo de 1 referência válida; não entram no mínimo por seção.
- O total mínimo conta o artigo inteiro (ver contagem abaixo).
- O tipo é escolhido na criação e não pode ser alterado no MVP.

### 2. Contagem de palavras (RN1.3)

Definição única, usada por API, UI, conclusão, snapshots e testes:

- Normalizar Unicode NFC.
- Contar tokens que contenham ao menos uma letra (`\p{L}`) ou número (`\p{N}`).
- Hífen e apóstrofo internos mantêm o token unido (`guarda-chuva` = 1; `d'Ávila` = 1).
- Pontuação isolada não conta; números contam.
- `trim()` vazio = 0.
- Total do artigo = soma de título + resumo + introdução + metodologia + resultados + conclusão + contagem da lista ABNT formatada (a seção `REFERENCES` não tem corpo próprio).
- Faixa do resumo é inclusiva: 150 e 250 são válidos em `COMPLETE`; 100 e 150 em `EXPANDED`.

### 3. Conclusão (RN1.8)

Um artigo só pode ser marcado como `COMPLETED` quando **todas** as condições forem verdadeiras:

1. Título não vazio.
2. Resumo dentro da faixa do tipo.
3. Introdução, metodologia, resultados e conclusão com o mínimo do tipo.
4. Pelo menos 1 referência válida.
5. Total de palavras ≥ mínimo do tipo.
6. Artigo pertence ao usuário autenticado.

- A validação roda no servidor no momento da conclusão e novamente na exportação (defesa em profundidade).
- Qualquer alteração de conteúdo em artigo `COMPLETED` (seção, referência, aceite de sugestão ou reversão) define status `DRAFT`.
- Artigo `DRAFT` não exporta PDF.

### 4. Propriedade e isolamento (RN1.1)

- `Article.userId` obrigatório; não existe tabela de compartilhamento.
- Serviços recebem `userId` da sessão e usam `where: { id, userId }` em toda consulta.
- Artigo de outro usuário responde `404 NOT_FOUND` (não revela existência).
- IDs de seção, versão, sugestão e referência também são validados contra o artigo do usuário.
- Exclusão de artigo remove em cascata seções, versões, sugestões e referências do próprio artigo.

### 5. Fluxo de sugestão de IA (RN1.4, RN1.6)

Estados de `AISuggestion`:

```
PREVIEWED → GENERATING → PENDING → ACCEPTED
                              ├── EDITED
                              └── REJECTED
GENERATING → FAILED
PREVIEWED → EXPIRED
```

Fluxo:

1. Usuário escolhe ação (`STRUCTURE`, `IMPROVE`, `GENERATE_ABSTRACT`) e seção de destino.
2. Servidor monta o payload determinístico e cria `AISuggestion` em `PREVIEWED` com o payload exato e expiração (10 min).
3. UI mostra modal com ação, modelo, seção e o payload completo em texto; usuário confirma ou cancela.
4. Ao confirmar, servidor verifica sessão, propriedade, estado `PREVIEWED` e expiração; reserva cota; muda para `GENERATING` e chama o adapter.
5. Sucesso: grava `outputText`, muda para `PENDING` e consome a cota. Falha/timeout: `FAILED`, libera a reserva, não consome cota e retorna erro claro.
6. UI mostra a sugestão em painel separado com selo **“Sugerido pela IA”**. O texto da seção permanece inalterado.
7. **Aceitar:** aplica `outputText` à seção, cria nova versão integral, marca `ACCEPTED`, remove o selo e reabre artigo se estava concluído.
8. **Editar e aceitar:** usuário edita o texto no painel; servidor aplica o texto editado, cria versão, marca `EDITED`.
9. **Rejeitar:** marca `REJECTED`, não altera o artigo e não cria versão.

Regras:

- Uma sugestão ativa (`PREVIEWED`, `GENERATING` ou `PENDING`) por seção; nova solicitação para a mesma seção responde `409 AI_SUGGESTION_PENDING`.
- O texto pendente nunca é persistido no corpo da seção; é exibido a partir de `AISuggestion.outputText`.
- `GENERATE_ABSTRACT` tem como destino a seção `ABSTRACT` e usa como entrada o conteúdo de introdução, metodologia, resultados e conclusão.
- `STRUCTURE` e `IMPROVE` usam como entrada o conteúdo da seção escolhida.
- Não há streaming; a UI mostra estado de geração e timeout.

### 6. Transparência (RN1.6)

- O preview mostra o payload **completo e literal** que será enviado ao Ollama, incluindo instrução de sistema e texto do usuário.
- O endpoint de geração usa o payload persistido no preview; não remonta o prompt a partir do estado atual do artigo. Assim, o que foi exibido é exatamente o que é enviado.
- Provedor único no MVP: Ollama local via `OLLAMA_BASE_URL`. Nenhuma chamada para API externa.
- A UI informa que o texto é processado localmente e não é usado para treinar modelos.
- O payload e a saída ficam associados ao usuário; não são usados para treino nem compartilhados.

### 7. Cota diária (RN1.9)

- Limite: 20 gerações **bem-sucedidas** por usuário por dia.
- Dia civil em `America/Fortaleza`; a chave é `(userId, usageDate)` com `usageDate` no formato `YYYY-MM-DD`.
- Reserva antes da chamada e confirmação só no sucesso:
  - `AiUsage` guarda `used`, `reserved` e `reservedUntil`.
  - Reserva atômica: `used < 20` e (`reserved = 0` ou `reservedUntil < now()`).
  - Sucesso: `used += 1`, `reserved = 0`.
  - Falha/timeout: `reserved = 0`, sem incrementar `used`.
  - Crash: `reservedUntil` expira (timeout da IA + margem) e a reserva é recuperada.
- Single-flight por usuário: no máximo uma geração em andamento; segunda chamada simultânea recebe `429 AI_IN_PROGRESS`.
- Cota esgotada: `429 AI_DAILY_LIMIT_REACHED` com `used`, `limit` e `resetsAt`.
- Falha do Ollama nunca vira sugestão mock silenciosa e nunca consome cota.

### 8. Versões (RN1.5)

- `ArticleVersion` é append-only: nunca é atualizada nem apagada individualmente (exceto cascata ao excluir o artigo).
- Versão 1 é o snapshot inicial criado junto com o artigo.
- Cada aceite (inclusive edição aceita) cria a próxima versão com snapshot integral.
- Reverter para a versão X cria uma nova versão com o conteúdo de X, `source = REVERT` e `revertedFromVersionId = X`.
- Reverter define o artigo como `DRAFT`.
- Snapshot inclui: schemaVersion, dados do artigo, 7 seções com conteúdo/contagem, referências, totais e timestamp.
- A UI lista versões (número, data, origem) e permite visualizar o snapshot em modo leitura.

### 9. Referências ABNT (RN1.7)

Tipos e campos:

| Tipo | Obrigatórios | Opcionais |
|---|---|---|
| `BOOK` | autor, ano, título | editora |
| `ARTICLE` | autor, ano, título | veículo (campo `publisher` com rótulo “Editora/Veículo”) |
| `WEBSITE` | autor, ano, título | URL |

- `author` no formato `SOBRENOME, Nome`; um autor por referência no MVP.
- Ordenação: sobrenome (texto antes da primeira vírgula), normalizado sem acentos e case-insensitive; empate por ano e depois título; se autor vazio, usar título (defensivo).
- Formatação ABNT simplificada:
  - Livro: `SOBRENOME, Nome. Título. Editora, ano.` (editora omitida se ausente).
  - Artigo: `SOBRENOME, Nome. Título. Veículo, ano.` (veículo omitido se ausente).
  - Site: `SOBRENOME, Nome. Título. ano. Disponível em: URL.` (URL omitida se ausente).
- A lista é renderizada ordenada e com recuo pendente na UI e no PDF.
- Pelo menos 1 referência válida é exigida para conclusão; referências inválidas não contam.

### 10. PDF (RN1.10)

- Rota server-side, runtime Node, autenticada e escopada por usuário.
- Só gera se o artigo estiver `COMPLETED` e a validação de conclusão passar novamente; caso contrário `422 ARTICLE_NOT_COMPLETE`.
- Conteúdo: título, identificação do autor (nome do usuário), seções na ordem fixa (exceto referências como corpo), lista ABNT ordenada, paginação e metadados.
- Buffer em memória; `Content-Type: application/pdf`; nome de arquivo derivado do título.
- `.docx` não é implementado no MVP.

## Fora do escopo

- Colaboração, compartilhamento, comentários.
- Verificação de e-mail, recuperação de senha, MFA, OAuth.
- `.docx`, importação de referências, múltiplos autores, periódico completo.
- Streaming de IA, fallback para nuvem, histórico de prompts com retenção configurável.
- Deploy em nuvem e link público.
- Rich text, imagens, tabelas, equações.
- Administração de usuários, painel admin, métricas de uso globais.

## Critérios de aceite

### R01 — Autenticação

- [ ] `POST /api/auth/register` cria usuário com e-mail normalizado e senha com hash; e-mail duplicado retorna `409 EMAIL_IN_USE`.
- [ ] Login com credenciais válidas cria sessão; inválidas retornam erro genérico sem revelar qual campo falhou.
- [ ] Rotas de `/app` redirecionam para `/login` sem sessão; APIs retornam `401 UNAUTHENTICATED`.
- [ ] Logout encerra a sessão e `/app` volta a redirecionar.
- [ ] Não existem fluxos de verificação de e-mail ou recuperação de senha no MVP.

### R02 — Propriedade

- [ ] Usuário B recebe `404` ao ler/editar/excluir artigo de A, inclusive por ID direto.
- [ ] `GET /api/articles` lista apenas artigos do usuário autenticado.
- [ ] Seção/versão/sugestão/referência de outro artigo do mesmo usuário não pode ser manipulada via ID de outro artigo.
- [ ] Teste de integração cobre todos os recursos com dois usuários.

### R03 — Estrutura fixa

- [ ] Criar artigo gera exatamente 7 seções: `TITLE`, `ABSTRACT`, `INTRODUCTION`, `METHODOLOGY`, `RESULTS`, `CONCLUSION`, `REFERENCES`.
- [ ] Banco impede duas seções do mesmo tipo no mesmo artigo (`UNIQUE(articleId, kind)`).
- [ ] API não permite criar nem excluir seções; somente atualizar conteúdo.
- [ ] Tipo inválido é rejeitado; tipo não pode ser alterado após criação (`422 ARTICLE_TYPE_IMMUTABLE`).

### R04/R05 — Contagem e limites

- [ ] Helper de contagem retorna os casos da tabela de testes (vazio, pontuação, hífen, apóstrofo, acentos, números).
- [ ] `149/150/250/251` no resumo de `COMPLETE` reprovam/reprovam/aprovam/reprovam conforme a faixa.
- [ ] `99/100` em introdução de `COMPLETE` reprovam/aprovam; `49/50` em `EXPANDED` idem.
- [ ] Contadores da UI usam o mesmo valor retornado pela API.
- [ ] Total do artigo inclui título e lista ABNT formatada.

### R06/R07 — Sugestões e ações

- [ ] Pedir sugestão não altera o conteúdo da seção.
- [ ] Preview mostra payload literal; geração usa o payload persistido (teste compara strings).
- [ ] `PENDING` exibe selo “Sugerido pela IA”.
- [ ] Aceitar aplica o texto e cria versão; editar aplica o texto editado e cria versão; rejeitar não altera nem versiona.
- [ ] As três ações (`STRUCTURE`, `IMPROVE`, `GENERATE_ABSTRACT`) têm prompts e testes próprios.
- [ ] Sugestão ativa duplicada na mesma seção retorna `409`.

### R08 — Transparência

- [ ] Nenhum código cliente chama `OLLAMA_BASE_URL`; teste garante que a URL só é usada no server.
- [ ] Payload preview é idêntico ao enviado ao adapter (mock captura o argumento).
- [ ] UI exibe aviso de processamento local e não treinamento.
- [ ] Falha do Ollama retorna `502 AI_UNAVAILABLE` ou `504 AI_TIMEOUT`, sem fallback.

### R09 — Cota

- [ ] 20 gerações bem-sucedidas no dia são permitidas; a 21ª retorna `429 AI_DAILY_LIMIT_REACHED`.
- [ ] Falha/timeout não incrementa `used`.
- [ ] Duas requisições concorrentes do mesmo usuário não ultrapassam a cota; a segunda recebe `429 AI_IN_PROGRESS`.
- [ ] Reserva órfã expira e é recuperada após `reservedUntil`.
- [ ] Virada de dia em `America/Fortaleza` cria nova linha e zera a cota; teste com data simulada.
- [ ] `AI_MOCK=true` não consome cota real? **Não:** o mock é o provider de teste e o fluxo de cota continua sendo exercitado; a cota é por geração bem-sucedida, inclusive no mock.

### R10 — Versões

- [ ] Criar artigo gera versão 1.
- [ ] Cada aceite gera versão N+1 com snapshot integral.
- [ ] Reverter para versão antiga restaura conteúdo/referências e cria nova versão com `source = REVERT`.
- [ ] Versões não são editáveis nem excluíveis pela API.
- [ ] Artigo reabre como `DRAFT` após reversão.

### R11 — ABNT

- [ ] Referência sem autor, ano ou título é rejeitada (`422 VALIDATION_ERROR`).
- [ ] Livro, artigo e site geram as strings ABNT esperadas nos testes.
- [ ] Lista é ordenada por sobrenome, sem acentos, com fallback para título.
- [ ] Conclusão exige ≥1 referência válida.

### R12 — Conclusão

- [ ] Artigo abaixo de qualquer limite não conclui e retorna `422 ARTICLE_INCOMPLETE` com lista de pendências.
- [ ] Artigo que atende todos os limites conclui e fica `COMPLETED`.
- [ ] Editar seção/referência de artigo concluído volta para `DRAFT`.
- [ ] Exportação de `DRAFT` retorna `422 ARTICLE_NOT_COMPLETE`.

### R13 — PDF

- [ ] PDF de artigo concluído começa com `%PDF-`, tem `Content-Type: application/pdf` e contém título e seções.
- [ ] PDF não é gerado para artigo incompleto ou de outro usuário.
- [ ] Nenhuma rota ou dependência de `.docx` existe no MVP.

### R14/R15 — CRUD e editor

- [ ] Listar, criar, ler, atualizar e excluir artigos funciona e é escopado.
- [ ] Editor mostra as 7 seções, contadores por seção e checklist de conclusão.
- [ ] Salvar seção persiste conteúdo e atualiza contador; erro de rede mostra estado de erro e não perde o texto local.
- [ ] Excluir artigo pede confirmação e remove dados relacionados.

### R16 — Dados demo

- [ ] `npm run db:seed` cria usuário/artigo demo de forma explícita e idempotente.
- [ ] Nenhum e-mail, senha ou artigo de teste está hardcoded em código de produção.
- [ ] Fixtures de teste ficam em pasta separada e não são importadas pelo app.

### R17 — README

- [ ] README explica problema, stack, como rodar do zero, variáveis e seed.
- [ ] README tem placeholder ou print/GIF da tela principal.
- [ ] Execução local reproduzível em máquina limpa com Docker.

### R18 — Testes

- [ ] `npm test` roda unidade + integração com Postgres real `sciwrite_test`.
- [ ] `npm run test:e2e` cobre o fluxo principal com IA mock.
- [ ] CI executa lint, typecheck, testes e build.
- [ ] Nenhum teste depende de Ollama real.

### R19/R20 — Qualidade

- [ ] Fluxos principais funcionam em viewport mobile (360px) e desktop.
- [ ] Modal de preview tem foco preso, fecha com Esc e é navegável por teclado.
- [ ] Status não depende só de cor; contadores têm rótulo textual.
- [ ] Estados de loading, vazio, erro de IA, cota esgotada e artigo incompleto existem e são testáveis.

## Dependências

- PostgreSQL 16 local (Docker Compose).
- Ollama local com `qwen3.5:4b` baixado (`ollama pull qwen3.5:4b`) para smoke real; testes usam mock.
- Node.js 22 LTS.
- Auth.js, Prisma, Zod, `pdfkit`, Vitest, Playwright.

## Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Ollama lento/indisponível | Sugestão falha ou demora | Timeout configurável, erro claro, mock em teste, smoke manual |
| Modelo 4b com qualidade fraca | Sugestões ruins | Prompt focado, temperatura baixa, usuário decide; troca por env |
| Corrida na cota | Ultrapassar 20/dia | Reserva atômica + single-flight + teste concorrente |
| Snapshot grande | Banco/latência | Limite de tamanho por seção; snapshot JSON comprimido se necessário |
| Contagem divergente UI/API | Conclusão inconsistente | Helper único no servidor; UI consome valor da API |
| PDF com fonte errada | Layout/ABNT ruim | Fonte TTF embutida; teste de extração de texto |
| Reversão acidental | Perda de edição recente | Confirmação forte; aviso de que edições não versionadas serão descartadas |
| Auth Credentials sem recuperação | Usuário perde acesso | Documentar limitação no README; v2 |
| Dados sensíveis em logs | Privacidade | Não logar payload/conteúdo; logs só com IDs e metadados |

## Suposições e decisões a validar

1. **Total de palavras inclui a lista ABNT formatada** (interpretação de “artigo inteiro”). Se o Maestro preferir excluir referências do total, ajustar apenas o helper e os testes.
2. **Uma referência = um autor** no MVP. Múltiplos autores exigiriam parser/estrutura extra.
3. **Tipo imutável** após criação.
4. **Single-flight de IA por usuário** (uma geração por vez) para simplificar a cota.
5. **Reverter reabre como `DRAFT`**, mesmo que o snapshot de destino esteja completo.
6. **ABNT simplificada** por limitação de campos (sem cidade, periódico, volume, páginas).

## Matriz de rastreabilidade

| Regra | Requisitos | Testes previstos |
|---|---|---|
| RN1.1 | R02, R14 | Integração de isolamento com 2 usuários |
| RN1.2 | R03 | Integração de criação/constraints |
| RN1.3 | R04, R05 | Unidade de contagem + integração de limites |
| RN1.4 | R06, R07 | Integração do ciclo de sugestão + E2E |
| RN1.5 | R10 | Integração de snapshots/revert + E2E |
| RN1.6 | R08 | Unidade do prompt + integração do preview |
| RN1.7 | R11 | Unidade de formatação/ordenação + integração |
| RN1.8 | R12, R13 | Integração de conclusão + exportação |
| RN1.9 | R09 | Integração concorrente + teste de timezone |
| RN1.10 | R13 | Integração de PDF + E2E |
| MVP | R01, R14, R15 | E2E principal |
| Regras gerais | R16, R17 | Checklist de seed/README |
| Qualidade | R18, R19, R20 | CI + Playwright + auditoria manual |
