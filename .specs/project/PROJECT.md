# PROJECT — SciWrite

Atualizado em: 2026-12-09
Status: Gate 1 concluído e aprovado em 2026-12-10 (especificação). Implementação não iniciada — bloqueada até restaurar o crédito do provider do agente.

## Visão

Um assistente de escrita científica que conduz o estudante pela estrutura de um artigo, oferece sugestões de IA com transparência total e preserva a autoria e o histórico do texto.

## Problema real

O estudante não trava por falta de ferramenta de texto, mas por falta de método: não sabe quais seções existem, quanto precisa escrever em cada uma, como usar IA sem entregar o texto a um serviço opaco e como montar referências. O produto resolve o método e a confiança, não apenas a edição.

## Público e proposta de valor

- **Público:** estudante de graduação/pós que precisa produzir o primeiro artigo completo ou resumo expandido.
- **Proposta:** editor guiado por 7 seções + IA local que sugere (nunca decide) + histórico de versões + referências ABNT + PDF final.
- **Diferencial:** transparência do payload enviado à IA e processamento local via Ollama, alinhado à pesquisa de LGPD e privacidade em IA do autor.

## Escopo do MVP

1. Cadastro/login com e-mail e senha (sem verificação/recuperação).
2. CRUD de artigos com propriedade exclusiva.
3. Editor por 7 seções com contadores e checklist de conclusão.
4. Três ações de IA: estruturar, melhorar texto e gerar resumo.
5. Fluxo de sugestão: preview exato do payload → gerar → aceitar/editar/rejeitar.
6. Cota de 20 sugestões/dia por usuário, segura sob concorrência.
7. Histórico de versões integrais, append-only, com reversão.
8. Referências ABNT (livro, artigo e site), ordenadas alfabeticamente.
9. Conclusão bloqueada por limites de palavras do tipo.
10. Exportação em PDF de artigo concluído.

## Fora do escopo (v1)

- Colaboração/compartilhamento de artigos.
- Verificação de e-mail e recuperação de senha.
- Exportação `.docx`.
- Deploy em nuvem (decidido: local + README por enquanto).
- Editor rich text/WYSIWYG, versionamento por seção, diff visual avançado.
- Múltiplos autores por referência, importação BibTeX, estilos ABNT além dos três tipos.
- Streaming de resposta da IA, fallback para provedor em nuvem, fine-tuning.
- Internacionalização e temas visuais completos.

## Princípios de produto

- **IA sugere, não decide:** nenhuma saída de IA entra no artigo sem ação explícita do usuário.
- **Transparência antes do envio:** o payload exibido é exatamente o payload enviado.
- **Propriedade e isolamento:** toda consulta é escopada por `userId`; artigo de terceiro responde 404.
- **Regra no servidor:** limites, conclusão, cota e propriedade nunca dependem da UI.
- **Dados de demonstração separados:** seeders explícitos; nenhum dado de teste fixo no código de produção.

## Stack

| Camada | Escolha |
|---|---|
| Front-end | Next.js App Router + TypeScript + Tailwind CSS |
| Autenticação | Auth.js (Credentials, e-mail + senha, sessão JWT) |
| Banco | PostgreSQL 16 via Docker Compose + Prisma |
| IA | Ollama local (`qwen3.5:4b` padrão, endpoint/modelo por env), server-side |
| PDF | `pdfkit` server-side (Node runtime) |
| Testes | Vitest + Postgres real (`sciwrite_test`) + Playwright (E2E) + mock de IA |
| CI | GitHub Actions |

## Restrições

- Sem chamadas de IA no browser e sem provedor externo no MVP.
- Sem fallback silencioso: falha/timeout do Ollama retorna erro claro e não consome cota.
- Tipo do artigo é imutável após a criação.
- O artigo concluído reabre para `DRAFT` ao ser editado; exportação exige nova conclusão.
- Referência do MVP tem um autor; múltiplos autores ficam para v2.
- ABNT simplificada: os campos disponíveis são autor, ano, título, editora/veículo (opcional) e URL (opcional).

## Métricas de sucesso

- Fluxo E2E completo passa: registrar → criar → escrever → sugerir → aceitar → concluir → PDF → reverter.
- 100% das regras RN1.1–RN1.10 cobertas por teste automatizado ou E2E.
- Nenhuma rota permite acesso a artigo de outro usuário (teste de isolamento).
- Cota nunca ultrapassa 20/dia em teste concorrente.
- PDF do artigo concluído abre e contém o texto final e as referências ordenadas.

## Documentos relacionados

- `../docs/regras-de-negocio.md` (fonte de verdade externa)
- `.specs/features/mvp/spec.md`
- `.specs/features/mvp/design.md`
- `.specs/features/mvp/tasks.md`
- `.specs/project/ROADMAP.md`
- `.specs/project/STATE.md`
