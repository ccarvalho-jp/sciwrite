# SciWrite

Assistente de escrita científica com IA para estudantes que precisam produzir o primeiro artigo ou resumo expandido e não sabem por onde começar.

> **Status:** especificação concluída (Gate 1). A implementação ainda não foi iniciada.

## Problema

Estudantes frequentemente travam antes de escrever a primeira pesquisa: não sabem quais seções um artigo científico exige, quanto conteúdo é necessário em cada uma, como pedir ajuda à IA sem perder autoria e como organizar referências. O SciWrite guia a escrita por uma estrutura científica fixa, oferece sugestões de IA que só entram no texto com confirmação explícita e mantém histórico de versões.

## Stack

- **Front-end:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Autenticação:** Auth.js (credentials, e-mail + senha)
- **Banco:** PostgreSQL 16 via Docker Compose + Prisma
- **IA:** Ollama local (modelo padrão `qwen3.5:4b`, endpoint configurável), chamada somente server-side
- **Exportação:** PDF server-side

## Como rodar

> Placeholders — os comandos definitivos serão fechados na implementação.

```bash
# 1. Subir o PostgreSQL local
docker compose up -d db

# 2. Instalar dependências
npm install

# 3. Configurar variáveis de ambiente
cp .env.example .env

# 4. Aplicar migrations e popular dados de demonstração (opcional)
npm run db:migrate
npm run db:seed

# 5. Iniciar o app
npm run dev
```

App em `http://localhost:3000`.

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
