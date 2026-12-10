import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabase, testDb } from './db';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { POST as createArticleRoute } from '@/app/api/articles/route';
import { PUT as updateSectionRoute } from '@/app/api/articles/[id]/sections/[kind]/route';

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser() {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email: 'route@example.com', passwordHash: 'hash' },
  });
}

function jsonRequest(
  path: string,
  method: string,
  body: unknown,
  origin = 'http://localhost',
): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

describe('rotas de artigos', () => {
  it('responde 401 sem sessão', async () => {
    const response = await createArticleRoute(
      jsonRequest('/api/articles', 'POST', { type: 'EXPANDED', title: 'Artigo' }),
    );
    expect(response.status).toBe(401);
  });

  it('cria artigo com article.id no topo e 7 seções', async () => {
    const user = await createUser();
    session.user = { id: user.id, name: user.name, email: user.email };

    const response = await createArticleRoute(
      jsonRequest('/api/articles', 'POST', { type: 'EXPANDED', title: 'Meu artigo' }),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.article.id).toEqual(expect.any(String));
    expect(body.article.article).toBeUndefined();
    expect(body.sections).toHaveLength(7);
    expect(await testDb.article.count()).toBe(1);
    expect(await testDb.articleVersion.count()).toBe(1);
  });

  it('rejeita mutação com Origin cruzada com 403', async () => {
    const user = await createUser();
    session.user = { id: user.id, name: user.name, email: user.email };

    const response = await createArticleRoute(
      jsonRequest(
        '/api/articles',
        'POST',
        { type: 'EXPANDED', title: 'Artigo' },
        'http://evil.example',
      ),
    );

    expect(response.status).toBe(403);
    expect(await testDb.article.count()).toBe(0);
  });

  it('salva seção e rejeita kind inválido', async () => {
    const user = await createUser();
    session.user = { id: user.id, name: user.name, email: user.email };
    const created = await createArticleRoute(
      jsonRequest('/api/articles', 'POST', { type: 'EXPANDED', title: 'Meu artigo' }),
    );
    const body = await created.json();
    const articleId = body.article.id as string;

    const saved = await updateSectionRoute(
      jsonRequest(`/api/articles/${articleId}/sections/ABSTRACT`, 'PUT', {
        content: 'Olá mundo',
      }),
      { params: Promise.resolve({ id: articleId, kind: 'ABSTRACT' }) },
    );

    expect(saved.status).toBe(200);
    const savedBody = await saved.json();
    expect(savedBody.section.kind).toBe('ABSTRACT');
    expect(savedBody.section.wordCount).toBe(2);
    expect(savedBody.completion.totals.words).toBe(4);

    const invalid = await updateSectionRoute(
      jsonRequest(`/api/articles/${articleId}/sections/BODY`, 'PUT', { content: 'x' }),
      { params: Promise.resolve({ id: articleId, kind: 'BODY' }) },
    );
    expect(invalid.status).toBe(422);
  });
});