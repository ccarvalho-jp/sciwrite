import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AiProvider } from '@/server/ai/provider';
import { AppError } from '@/server/errors';
import { createArticle } from '@/server/services/articles';
import { getQuota, usageDateFor } from '@/server/services/quota';
import { generateSuggestion, previewSuggestion } from '@/server/services/suggestions';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'generate@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

async function setup() {
  const user = await createUser();
  const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
  const preview = await previewSuggestion(user.id, article.article.id, {
    action: 'IMPROVE',
    sectionKind: 'INTRODUCTION',
  });
  return { user, articleId: article.article.id, suggestionId: preview.suggestionId, preview };
}

function providerWith(generate: (payload: string) => Promise<string>): AiProvider {
  return { model: 'fake', generate };
}

describe('geração de sugestão', () => {
  it('usa o payload persistido, grava PENDING e consome a cota', async () => {
    const { user, articleId, suggestionId, preview } = await setup();
    let received = '';
    const provider = providerWith(async (payload) => {
      received = payload;
      return 'Texto sugerido';
    });

    const suggestion = await generateSuggestion(user.id, articleId, suggestionId, provider);

    expect(received).toBe(preview.payload);
    expect(suggestion.status).toBe('PENDING');
    expect(suggestion.outputText).toBe('Texto sugerido');

    const quota = await getQuota(user.id);
    expect(quota.used).toBe(1);
    expect(quota.inProgress).toBe(false);
    expect(quota.remaining).toBe(19);
  });

  it('falha grava FAILED, libera reserva e não incrementa used', async () => {
    const { user, articleId, suggestionId } = await setup();
    const provider = providerWith(async () => {
      throw new AppError('AI_TIMEOUT', 'timeout', 504);
    });

    await expect(
      generateSuggestion(user.id, articleId, suggestionId, provider),
    ).rejects.toMatchObject({ code: 'AI_TIMEOUT', status: 504 });

    const stored = await testDb.aISuggestion.findUniqueOrThrow({
      where: { id: suggestionId },
    });
    const quota = await getQuota(user.id);

    expect(stored.status).toBe('FAILED');
    expect(stored.errorCode).toBe('AI_TIMEOUT');
    expect(quota.used).toBe(0);
    expect(quota.inProgress).toBe(false);
  });

  it('preview expirado retorna 410 sem chamar o provider', async () => {
    const { user, articleId, suggestionId } = await setup();
    const generate = vi.fn(async () => 'não deveria chamar');
    await testDb.aISuggestion.update({
      where: { id: suggestionId },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    await expect(
      generateSuggestion(user.id, articleId, suggestionId, providerWith(generate)),
    ).rejects.toMatchObject({ code: 'PREVIEW_EXPIRED', status: 410 });
    expect(generate).not.toHaveBeenCalled();
  });

  it('cota esgotada retorna 429 antes de chamar o provider', async () => {
    const { user, articleId, suggestionId } = await setup();
    await testDb.aiUsage.create({
      data: {
        userId: user.id,
        usageDate: new Date(`${usageDateFor(new Date())}T00:00:00.000Z`),
        used: 20,
      },
    });
    const generate = vi.fn(async () => 'não deveria chamar');

    await expect(
      generateSuggestion(user.id, articleId, suggestionId, providerWith(generate)),
    ).rejects.toMatchObject({ code: 'AI_DAILY_LIMIT_REACHED', status: 429 });
    expect(generate).not.toHaveBeenCalled();
  });

  it('não permite gerar sugestão de outro usuário nem repetir PENDING', async () => {
    const { user, articleId, suggestionId } = await setup();
    const intruder = await createUser('intruder-generate@example.com');
    const provider = providerWith(async () => 'texto');

    await expect(
      generateSuggestion(intruder.id, articleId, suggestionId, provider),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });

    await generateSuggestion(user.id, articleId, suggestionId, provider);
    await expect(
      generateSuggestion(user.id, articleId, suggestionId, provider),
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });
});