import { ArticleStatus, ArticleType, ReferenceType, VersionSource } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { SECTION_KINDS } from '@/server/services/articles';
import {
  createArticle,
  deleteArticle,
  getArticle,
  listArticles,
  updateArticle,
} from '@/server/services/articles';
import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email: string) {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash-de-teste' },
  });
}

describe('artigos', () => {
  it('cria 7 seções na ordem fixa e a versão 1 com snapshot', async () => {
    const user = await createUser('a@example.com');
    const detail = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });

    expect(detail.sections.map((section) => section.kind)).toEqual([...SECTION_KINDS]);
    expect(detail.sections.find((section) => section.kind === 'TITLE')?.content).toBe('Meu artigo');
    expect(detail.sections).toHaveLength(7);
    expect(detail.completion.totals.words).toBe(2);

    const version = await testDb.articleVersion.findFirstOrThrow({
      where: { articleId: detail.article.id },
    });

    expect(version.versionNumber).toBe(1);
    expect(version.source).toBe(VersionSource.INITIAL);

    const snapshot = version.snapshot as {
      schemaVersion: number;
      sections: { kind: string }[];
      totals: { words: number; references: number };
    };
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.sections).toHaveLength(7);
    expect(snapshot.totals).toMatchObject({ words: 2, references: 0 });
  });

  it('lista artigos do usuário com título, tipo, status e palavras', async () => {
    const user = await createUser('a@example.com');
    await createArticle(user.id, { type: 'COMPLETE', title: 'Primeiro artigo' });
    await createArticle(user.id, { type: 'EXPANDED', title: 'Segundo artigo' });

    const articles = await listArticles(user.id);
    expect(articles).toHaveLength(2);
    expect(articles.map((article) => article.title)).toEqual(
      expect.arrayContaining(['Primeiro artigo', 'Segundo artigo']),
    );
    expect(articles.every((article) => article.status === 'DRAFT')).toBe(true);
  });

  it('não permite alterar o tipo do artigo', async () => {
    const user = await createUser('a@example.com');
    const detail = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    await expect(
      updateArticle(user.id, detail.article.id, { type: 'COMPLETE' }),
    ).rejects.toMatchObject({ code: 'ARTICLE_TYPE_IMMUTABLE', status: 422 });

    const unchanged = await getArticle(user.id, detail.article.id);
    expect(unchanged.article.type).toBe(ArticleType.EXPANDED);
  });

  it('atualiza o título e reabre artigo concluído', async () => {
    const user = await createUser('a@example.com');
    const detail = await createArticle(user.id, { type: 'EXPANDED', title: 'Título antigo' });

    await testDb.article.update({
      where: { id: detail.article.id },
      data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
    });

    const updated = await updateArticle(user.id, detail.article.id, { title: 'Título novo' });

    expect(updated.article.title).toBe('Título novo');
    expect(updated.article.status).toBe(ArticleStatus.DRAFT);
    expect(updated.article.completedAt).toBeNull();
    expect(updated.sections.find((section) => section.kind === 'TITLE')?.wordCount).toBe(2);
  });

  it('isola todas as operações por userId com 404', async () => {
    const owner = await createUser('owner@example.com');
    const intruder = await createUser('intruder@example.com');
    const detail = await createArticle(owner.id, { type: 'EXPANDED', title: 'Privado' });
    const articleId = detail.article.id;

    await expect(getArticle(intruder.id, articleId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
    await expect(
      updateArticle(intruder.id, articleId, { title: 'Invadido' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
    await expect(deleteArticle(intruder.id, articleId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });

    expect((await getArticle(owner.id, articleId)).article.title).toBe('Privado');
  });

  it('exclui o artigo e os dados relacionados', async () => {
    const user = await createUser('a@example.com');
    const detail = await createArticle(user.id, { type: 'EXPANDED', title: 'Para excluir' });
    const articleId = detail.article.id;
    const section = detail.sections.find((candidate) => candidate.kind === 'TITLE');

    if (!section) throw new Error('seção TITLE ausente');

    await testDb.reference.create({
      data: {
        articleId,
        type: ReferenceType.BOOK,
        author: 'SILVA, João',
        year: 2024,
        title: 'Livro',
      },
    });
    await testDb.aISuggestion.create({
      data: {
        userId: user.id,
        articleId,
        sectionId: section.id,
        action: 'IMPROVE',
        model: 'modelo',
        payload: '{}',
        payloadHash: 'hash',
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await deleteArticle(user.id, articleId);

    const [articles, sections, versions, references, suggestions] = await Promise.all([
      testDb.article.count({ where: { id: articleId } }),
      testDb.section.count({ where: { articleId } }),
      testDb.articleVersion.count({ where: { articleId } }),
      testDb.reference.count({ where: { articleId } }),
      testDb.aISuggestion.count({ where: { articleId } }),
    ]);

    expect({ articles, sections, versions, references, suggestions }).toEqual({
      articles: 0,
      sections: 0,
      versions: 0,
      references: 0,
      suggestions: 0,
    });
  });
});