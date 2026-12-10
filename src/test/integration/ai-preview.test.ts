import { createHash } from 'node:crypto';

import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createArticle, getArticle } from '@/server/services/articles';
import { previewSuggestion } from '@/server/services/suggestions';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'preview@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

async function setup() {
  const user = await createUser();
  const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo de teste' });
  return { user, articleId: article.article.id };
}

describe('preview de sugestão', () => {
  it('persiste o payload exato, hash e não altera a seção', async () => {
    const { user, articleId } = await setup();

    const preview = await previewSuggestion(user.id, articleId, {
      action: 'IMPROVE',
      sectionKind: 'INTRODUCTION',
    });

    const stored = await testDb.aISuggestion.findUniqueOrThrow({
      where: { id: preview.suggestionId },
    });
    const section = await testDb.section.findFirstOrThrow({
      where: { articleId, kind: 'INTRODUCTION' },
    });

    expect(stored.payload).toBe(preview.payload);
    expect(stored.payloadHash).toBe(preview.payloadHash);
    expect(preview.payloadHash).toBe(
      createHash('sha256').update(preview.payload).digest('hex'),
    );
    expect(section.content).toBe('');
    expect(preview.quota).toMatchObject({ used: 0, limit: 20, remaining: 20 });
  });

  it('bloqueia segunda sugestão ativa na mesma seção com 409', async () => {
    const { user, articleId } = await setup();

    await previewSuggestion(user.id, articleId, {
      action: 'IMPROVE',
      sectionKind: 'RESULTS',
    });

    await expect(
      previewSuggestion(user.id, articleId, {
        action: 'STRUCTURE',
        sectionKind: 'RESULTS',
      }),
    ).rejects.toMatchObject({ code: 'AI_SUGGESTION_PENDING', status: 409 });
  });

  it('expõe a sugestão ativa no detalhe do artigo', async () => {
    const { user, articleId } = await setup();
    const preview = await previewSuggestion(user.id, articleId, {
      action: 'IMPROVE',
      sectionKind: 'METHODOLOGY',
    });

    const detail = await getArticle(user.id, articleId);
    expect(detail.activeSuggestions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: preview.suggestionId, status: 'PREVIEWED' }),
      ]),
    );
  });

  it('expira preview vencido e permite criar outro', async () => {
    const { user, articleId } = await setup();
    const first = await previewSuggestion(user.id, articleId, {
      action: 'IMPROVE',
      sectionKind: 'CONCLUSION',
    });

    await testDb.aISuggestion.update({
      where: { id: first.suggestionId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const second = await previewSuggestion(user.id, articleId, {
      action: 'STRUCTURE',
      sectionKind: 'CONCLUSION',
    });

    expect(second.suggestionId).not.toBe(first.suggestionId);
    const expired = await testDb.aISuggestion.findUniqueOrThrow({
      where: { id: first.suggestionId },
    });
    expect(expired.status).toBe('EXPIRED');
  });

  it('gera payload de abstract com a faixa do tipo e sinaliza truncamento', async () => {
    const { user, articleId } = await setup();
    await testDb.section.updateMany({
      where: { articleId, kind: 'INTRODUCTION' },
      data: { content: 'a'.repeat(7_000) },
    });

    const preview = await previewSuggestion(user.id, articleId, {
      action: 'GENERATE_ABSTRACT',
    });

    expect(preview.sectionKind).toBe('ABSTRACT');
    expect(preview.truncated).toBe(true);
    expect(preview.payload).toContain('Introdução');
    expect(preview.payload).toContain('100 a 150 palavras');
  });

  it('isola por dono e rejeita sugestão para referências', async () => {
    const { user, articleId } = await setup();
    const intruder = await createUser('intruder@example.com');

    await expect(
      previewSuggestion(intruder.id, articleId, {
        action: 'IMPROVE',
        sectionKind: 'INTRODUCTION',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });

    await expect(
      previewSuggestion(user.id, articleId, {
        action: 'IMPROVE',
        sectionKind: 'REFERENCES',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });
  });
});