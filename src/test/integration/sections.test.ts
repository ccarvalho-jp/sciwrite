import { ArticleStatus } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { sectionKindSchema } from '@/lib/validation/articles';
import { createArticle, getArticle, getCompletion } from '@/server/services/articles';
import { updateSection } from '@/server/services/sections';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'a@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash-de-teste' },
  });
}

describe('seções', () => {
  it('atualiza conteúdo e wordCount no servidor e devolve completion', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });

    const result = await updateSection(
      user.id,
      article.article.id,
      'INTRODUCTION',
      'Olá, mundo!',
    );

    expect(result.section.content).toBe('Olá, mundo!');
    expect(result.section.wordCount).toBe(2);
    expect(result.completion.totals.words).toBe(4);
  });

  it('reabre artigo concluído e limpa completedAt', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });

    await testDb.article.update({
      where: { id: article.article.id },
      data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
    });

    await updateSection(user.id, article.article.id, 'RESULTS', 'Resultado novo');

    const detail = await getArticle(user.id, article.article.id);
    expect(detail.article.status).toBe(ArticleStatus.DRAFT);
    expect(detail.article.completedAt).toBeNull();
  });

  it('atualiza o título pela seção TITLE', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Antigo' });

    await updateSection(user.id, article.article.id, 'TITLE', 'Novo título');

    expect((await getArticle(user.id, article.article.id)).article.title).toBe('Novo título');
  });

  it('limita o conteúdo a 20.000 caracteres', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });

    const accepted = await updateSection(user.id, article.article.id, 'RESULTS', 'a'.repeat(20_000));
    expect(accepted.section.content).toHaveLength(20_000);

    await expect(
      updateSection(user.id, article.article.id, 'RESULTS', 'a'.repeat(20_001)),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });
  });

  it('não atualiza seção de artigo de outro usuário', async () => {
    const owner = await createUser('owner@example.com');
    const intruder = await createUser('intruder@example.com');
    const article = await createArticle(owner.id, { type: 'EXPANDED', title: 'Privado' });

    await expect(
      updateSection(intruder.id, article.article.id, 'INTRODUCTION', 'Invadido'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });

    expect((await getArticle(owner.id, article.article.id)).sections).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'INTRODUCTION', content: '' })]),
    );
  });

  it('rejeita kind fora dos 7 valores', () => {
    expect(sectionKindSchema.safeParse('BODY').success).toBe(false);
    expect(sectionKindSchema.safeParse('REFERENCES').success).toBe(true);
  });

  it('retorna issues e totais de conclusão para rascunho', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Meu artigo' });

    const completion = await getCompletion(user.id, article.article.id);

    expect(completion.complete).toBe(false);
    expect(completion.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['ABSTRACT_TOO_SHORT', 'NO_REFERENCES', 'TOTAL_TOO_LOW']),
    );
    expect(completion.totals).toEqual({ words: 2, references: 0 });
  });
});