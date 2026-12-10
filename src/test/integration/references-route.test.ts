import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createArticle } from '@/server/services/articles';

import { resetDatabase, testDb } from './db';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { GET as listReferencesRoute, POST as createReferenceRoute } from '@/app/api/articles/[id]/references/route';
import { PATCH as updateReferenceRoute } from '@/app/api/articles/[id]/references/[refId]/route';

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function setupArticle() {
  const user = await testDb.user.create({
    data: { name: 'Pessoa Teste', email: 'ref-route@example.com', passwordHash: 'hash' },
  });
  session.user = { id: user.id, name: user.name, email: user.email };
  const detail = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
  return { user, articleId: detail.article.id };
}

function jsonRequest(path: string, method: string, body: unknown, origin = 'http://localhost'): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

describe('rotas de referências', () => {
  it('rejeita URL javascript e aceita URL http(s)', async () => {
    const { articleId } = await setupArticle();
    const context = { params: Promise.resolve({ id: articleId }) };

    const invalid = await createReferenceRoute(
      jsonRequest(`/api/articles/${articleId}/references`, 'POST', {
        type: 'WEBSITE',
        author: 'SILVA, João',
        year: 2024,
        title: 'Site',
        url: 'javascript:alert(1)',
      }),
      context,
    );
    expect(invalid.status).toBe(422);

    const valid = await createReferenceRoute(
      jsonRequest(`/api/articles/${articleId}/references`, 'POST', {
        type: 'WEBSITE',
        author: 'SILVA, João',
        year: 2024,
        title: 'Site',
        url: 'https://exemplo.com',
      }),
      context,
    );
    expect(valid.status).toBe(201);
    expect((await valid.json()).reference.id).toEqual(expect.any(String));
  });

  it('lista formatado e limpa URL no PATCH', async () => {
    const { articleId } = await setupArticle();
    const context = { params: Promise.resolve({ id: articleId }) };
    const created = await createReferenceRoute(
      jsonRequest(`/api/articles/${articleId}/references`, 'POST', {
        type: 'WEBSITE',
        author: 'SILVA, João',
        year: 2024,
        title: 'Site',
        url: 'https://exemplo.com',
      }),
      context,
    );
    const referenceId = (await created.json()).reference.id as string;

    const listed = await listReferencesRoute(
      new Request(`http://localhost/api/articles/${articleId}/references`),
      context,
    );
    expect(listed.status).toBe(200);
    const listedBody = await listed.json();
    expect(listedBody.formatted[0]).toBe(
      'SILVA, João. Site. 2024. Disponível em: https://exemplo.com.',
    );

    const updated = await updateReferenceRoute(
      jsonRequest(`/api/articles/${articleId}/references/${referenceId}`, 'PATCH', { url: '' }),
      { params: Promise.resolve({ id: articleId, refId: referenceId }) },
    );
    expect(updated.status).toBe(200);
    expect((await updated.json()).reference.url).toBeNull();
  });

  it('rejeita PATCH com Origin cruzada', async () => {
    const { articleId } = await setupArticle();
    const context = { params: Promise.resolve({ id: articleId }) };
    const created = await createReferenceRoute(
      jsonRequest(`/api/articles/${articleId}/references`, 'POST', {
        type: 'BOOK',
        author: 'SILVA, João',
        year: 2024,
        title: 'Livro',
      }),
      context,
    );
    const referenceId = (await created.json()).reference.id as string;

    const response = await updateReferenceRoute(
      jsonRequest(
        `/api/articles/${articleId}/references/${referenceId}`,
        'PATCH',
        { title: 'Outro' },
        'http://evil.example',
      ),
      { params: Promise.resolve({ id: articleId, refId: referenceId }) },
    );

    expect(response.status).toBe(403);
  });
});