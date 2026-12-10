# ROADMAP — SciWrite

Atualizado em: 2026-12-10

## Estratégia

Construir o MVP em camadas verificáveis: fundação (infra/auth/dados) → domínio de artigo/editor → IA/cota/versões → referências/conclusão → PDF → hardening/E2E. Cada milestone termina com gate automatizado e commit coeso.

## Milestones

| ID | Milestone | Escopo | Critério de saída | Status |
|---|---|---|---|---|
| M0 | Especificação | PROJECT, ROADMAP, STATE, spec, design, tasks | Gate 1 revisado pelo Maestro | Concluído — aprovado em 2026-12-10 |
| M1 | Fundação | Scaffold Next.js/TS/Tailwind, Docker Compose Postgres 16, Prisma, Auth.js, registrar/login, seed demo, CI inicial | App sobe, migration aplica, auth funciona, testes de domínio base passam | Concluído — gate em 2026-12-10 (T02–T05; CI fica no M5) |
| M2 | Artigos e editor | CRUD de artigos, 7 seções, editor, contadores, referências ABNT | Criar/editar artigo com 7 seções; referências formatadas e ordenadas | Concluído — gate em 2026-12-10 (T06–T11) |
| M3 | IA, cota e versões | Adapter Ollama/mock, preview de payload, sugestões, cota 20/dia, snapshots/revert | Fluxo de sugestão completo; cota concorrente segura; versões append-only | Concluído — gate em 2026-12-10 (T12–T19) |
| M4 | Conclusão e PDF | Regra de conclusão por tipo, checklist, exportação PDF server-side | Artigo completo/expandido conclui só com limites; PDF gerado só de concluído | Concluído — gate em 2026-12-10 (T20–T22) |
| M5 | Hardening e entrega | E2E, acessibilidade/responsividade, README completo, CI verde, tag v0.1.0 | E2E do fluxo principal passa; README reproduz do zero; CI verde | Concluído — tag v0.1.0 em 2026-12-10 (T23–T27) |

## Dependências entre milestones

```
M0 → M1 → M2 → M3 → M4 → M5
              ↘ M2.5 (referências) ↗
```

- M3 depende de M1 (auth, banco, adapter) e M2 (seções).
- M4 depende de M3 (texto final e versões) e M2 (referências).
- M5 depende de todos.

## Backlog v2 (não iniciar)

- Exportação `.docx`.
- Verificação de e-mail e recuperação de senha.
- Colaboração e compartilhamento.
- Múltiplos autores por referência e importação BibTeX.
- Diff visual entre versões e versionamento por seção.
- Streaming de IA e suporte a provedor em nuvem com opt-in explícito.
- Deploy em nuvem com link público.
- Design system completo e temas.

## Regras de execução

- Um commit por diff coeso; mensagem no imperativo e escopo claro.
- Nenhuma feature começa sem task correspondente em `features/mvp/tasks.md`.
- Gate de cada task precisa passar antes do commit.
- Dados de demonstração apenas via seeder explícito; fixtures de teste separadas.
- Decisão de produto/arquitetura nova passa pelo Maestro antes de implementar.
