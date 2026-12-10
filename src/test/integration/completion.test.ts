import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { ArticleType } from '@prisma/client';

import { completeArticle, createArticle, getArticle } from '@/server/services/articles';
import { createReference } from '@/server/services/references';
import { updateSection } from '@/server/services/sections';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `palavra${index}`).join(' ');
}

async function createUser(email = 'completion@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

async function fillArticle(userId: string, articleId: string, type: ArticleType) {
  const complete = type === 'COMPLETE';
  await updateSection(userId, articleId, 'ABSTRACT', words(complete ? 150 : 100));
  await updateSection(userId, articleId, 'INTRODUCTION', words(complete ? 344 : 144));
  await updateSection(userId, articleId, 'METHODOLOGY', words(complete ? 100 : 50));
  await updateSection(userId, articleId, 'RESULTS', words(complete ? 100 : 50));
  await updateSection(userId, articleId, 'CONCLUSION', words(complete ? 100 : 50));
  await createReference(userId, articleId, {
    type: 'BOOK',
    author: 'SILVA, João',
    year: 2024,
    title: 'Livro',
  });
}

describe('conclusão de artigo', () => {
  it('bloqueia incompleto com 422 e issues detalhadas', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'COMPLETE', title: 'Meu artigo' });

    await expect(
      completeArticle(user.id, article.article.id),
    ).rejects.toMatchObject({
      code: 'ARTICLE_INCOMPLETE',
      status: 422,
    });

    try {
      await completeArticle(user.id, article.article.id);
    } catch (error) {
      const details = (error as { details?: { issues?: unknown[] } }).details;
      expect(details?.issues?.length).toBeGreaterThan(0);
    }
  });

  it('conclui COMPLETE exatamente no limite total de 800', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'COMPLETE', title: 'Meu artigo' });
    await fillArticle(user.id, article.article.id, 'COMPLETE');

    const result = await completeArticle(user.id, article.article.id);

    expect(result.completion.complete).toBe(true);
    expect(result.completion.totals.words).toBe(800);
    expect(result.article.status).toBe('COMPLETED');
    expect(result.article.completedAt).toBeInstanceOf(Date);

    const stored = await testDb.article.findUniqueOrThrow({
      where: { id: article.article.id },
    });
    expect(stored.status).toBe('COMPLETED');
  });

  it('conclui EXPANDED exatamente no limite total de 400', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });
    await fillArticle(user.id, article.article.id, 'EXPANDED');

    const result = await completeArticle(user.id, article.article.id);

    expect(result.completion.totals.words).toBe(400);
    expect(result.article.status).toBe('COMPLETED');
  });

  it('bloqueia 799 e libera com 800 palavras', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'COMPLETE', title: 'Meu artigo' });
    await updateSection(user.id, article.article.id, 'ABSTRACT', words(150));
    await updateSection(user.id, article.article.id, 'INTRODUCTION', words(343));
    await updateSection(user.id, article.article.id, 'METHODOLOGY', words(100));
    await updateSection(user.id, article.article.id, 'RESULTS', words(100));
    await updateSection(user.id, article.article.id, 'CONCLUSION', words(100));
    await createReference(user.id, article.article.id, {
      type: 'BOOK',
      author: 'SILVA, João',
      year: 2024,
      title: 'Livro',
    });

    await expect(
      completeArticle(user.id, article.article.id),
    ).rejects.toMatchObject({ code: 'ARTICLE_INCOMPLETE', status: 422 });

    await updateSection(user.id, article.article.id, 'INTRODUCTION', words(344));
    await expect(completeArticle(user.id, article.article.id)).resolves.toMatchObject({
      article: { status: 'COMPLETED' },
    });
  });

  it('edição de seção ou referência reabre artigo concluído', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });
    await fillArticle(user.id, article.article.id, 'EXPANDED');
    await completeArticle(user.id, article.article.id);

    await updateSection(user.id, article.article.id, 'RESULTS', words(51));
    let detail = await getArticle(user.id, article.article.id);
    expect(detail.article.status).toBe('DRAFT');
    expect(detail.article.completedAt).toBeNull();

    await completeArticle(user.id, article.article.id);
    await createReference(user.id, article.article.id, {
      type: 'WEBSITE',
      author: 'SOUZA, Ana',
      year: 2025,
      title: 'Site',
    });
    detail = await getArticle(user.id, article.article.id);
    expect(detail.article.status).toBe('DRAFT');
  });

  it('isola conclusão por usuário', async () => {
    const owner = await createUser('owner-completion@example.com');
    const intruder = await createUser('intruder-completion@example.com');
    const article = await createArticle(owner.id, { type: 'EXPANDED', title: 'Meu artigo' });

    await expect(
      completeArticle(intruder.id, article.article.id),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});