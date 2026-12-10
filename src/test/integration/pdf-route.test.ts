import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabase, testDb } from './db';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { GET as exportPdfRoute } from '@/app/api/articles/[id]/export/pdf/route';
import { completeArticle, createArticle } from '@/server/services/articles';
import { createReference } from '@/server/services/references';
import { updateSection } from '@/server/services/sections';

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `palavra${index}`).join(' ');
}

function context(articleId: string) {
  return { params: Promise.resolve({ id: articleId }) };
}

async function setupComplete() {
  const user = await testDb.user.create({
    data: { name: 'Ana Pesquisadora', email: 'pdf-route@example.com', passwordHash: 'hash' },
  });
  session.user = { id: user.id, name: user.name, email: user.email };
  const created = await createArticle(user.id, {
    type: 'EXPANDED',
    title: 'Meu Artigo: Ação & Cia',
  });
  const articleId = created.article.id;

  await updateSection(user.id, articleId, 'ABSTRACT', words(100));
  await updateSection(user.id, articleId, 'INTRODUCTION', words(144));
  await updateSection(user.id, articleId, 'METHODOLOGY', words(50));
  await updateSection(user.id, articleId, 'RESULTS', words(50));
  await updateSection(user.id, articleId, 'CONCLUSION', words(50));
  await createReference(user.id, articleId, {
    type: 'BOOK',
    author: 'SILVA, João',
    year: 2024,
    title: 'Livro',
  });
  await completeArticle(user.id, articleId);

  return { user, articleId };
}

describe('GET /api/articles/:id/export/pdf', () => {
  it('responde PDF com headers corretos e slug seguro', async () => {
    const { articleId } = await setupComplete();

    const response = await exportPdfRoute(
      new Request(`http://localhost/api/articles/${articleId}/export/pdf`),
      context(articleId),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="meu-artigo-acao-cia.pdf"',
    );

    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('recusa artigo incompleto com 422', async () => {
    const user = await testDb.user.create({
      data: { name: 'Ana', email: 'pdf-incomplete@example.com', passwordHash: 'hash' },
    });
    session.user = { id: user.id, name: user.name, email: user.email };
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Rascunho' });

    const response = await exportPdfRoute(
      new Request(`http://localhost/api/articles/${article.article.id}/export/pdf`),
      context(article.article.id),
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: { code: 'ARTICLE_NOT_COMPLETE' },
    });
  });
});