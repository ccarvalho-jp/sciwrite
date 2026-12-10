import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { AiProvider } from '@/server/ai/provider';
import { createArticle, getArticle } from '@/server/services/articles';
import {
  acceptSuggestion,
  generateSuggestion,
  previewSuggestion,
  rejectSuggestion,
} from '@/server/services/suggestions';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'suggestions@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

const provider: AiProvider = {
  model: 'fake',
  generate: async () => 'Texto sugerido pela IA',
};

async function setup() {
  const user = await createUser();
  const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
  const preview = await previewSuggestion(user.id, article.article.id, {
    action: 'IMPROVE',
    sectionKind: 'INTRODUCTION',
  });
  const generated = await generateSuggestion(
    user.id,
    article.article.id,
    preview.suggestionId,
    provider,
  );
  return { user, articleId: article.article.id, suggestionId: generated.id };
}

describe('aceite e rejeição de sugestão', () => {
  it('aceitar aplica texto, cria versão N+1 e reabre artigo concluído', async () => {
    const { user, articleId, suggestionId } = await setup();
    await testDb.article.update({
      where: { id: articleId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });

    const result = await acceptSuggestion(user.id, articleId, suggestionId);

    expect(result.suggestion.status).toBe('ACCEPTED');
    expect(result.suggestion.appliedVersionId).toBe(result.version.id);
    expect(result.version.versionNumber).toBe(2);
    expect(result.version.source).toBe('SUGGESTION_ACCEPT');

    const detail = await getArticle(user.id, articleId);
    expect(detail.article.status).toBe('DRAFT');
    expect(detail.article.completedAt).toBeNull();
    expect(
      detail.sections.find((section) => section.kind === 'INTRODUCTION')?.content,
    ).toBe('Texto sugerido pela IA');

    const snapshot = result.version.snapshot as {
      sections: { kind: string; content: string }[];
    };
    expect(snapshot.sections.find((section) => section.kind === 'INTRODUCTION')?.content).toBe(
      'Texto sugerido pela IA',
    );
  });

  it('editar e aceitar aplica o texto editado e marca EDITED', async () => {
    const { user, articleId, suggestionId } = await setup();

    const result = await acceptSuggestion(
      user.id,
      articleId,
      suggestionId,
      'Texto editado pelo usuário',
    );

    expect(result.suggestion.status).toBe('EDITED');
    const detail = await getArticle(user.id, articleId);
    expect(
      detail.sections.find((section) => section.kind === 'INTRODUCTION')?.content,
    ).toBe('Texto editado pelo usuário');
    expect(await testDb.articleVersion.count({ where: { articleId } })).toBe(2);
  });

  it('rejeitar não altera conteúdo nem cria versão', async () => {
    const { user, articleId, suggestionId } = await setup();

    const rejected = await rejectSuggestion(user.id, articleId, suggestionId);

    expect(rejected.status).toBe('REJECTED');
    const detail = await getArticle(user.id, articleId);
    expect(
      detail.sections.find((section) => section.kind === 'INTRODUCTION')?.content,
    ).toBe('');
    expect(await testDb.articleVersion.count({ where: { articleId } })).toBe(1);
  });

  it('permite cancelar um preview ainda não gerado', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
    const preview = await previewSuggestion(user.id, article.article.id, {
      action: 'STRUCTURE',
      sectionKind: 'METHODOLOGY',
    });

    const rejected = await rejectSuggestion(user.id, article.article.id, preview.suggestionId);
    expect(rejected.status).toBe('REJECTED');
  });

  it('só aceita sugestão PENDING e isola por usuário', async () => {
    const { user, articleId, suggestionId } = await setup();
    const intruder = await createUser('intruder-suggestions@example.com');

    await expect(
      acceptSuggestion(intruder.id, articleId, suggestionId),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });

    await acceptSuggestion(user.id, articleId, suggestionId);
    await expect(
      acceptSuggestion(user.id, articleId, suggestionId),
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });
});