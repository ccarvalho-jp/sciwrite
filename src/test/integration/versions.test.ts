import { VersionSource } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createArticle, getArticle } from '@/server/services/articles';
import { createReference } from '@/server/services/references';
import { updateSection } from '@/server/services/sections';
import { createVersion, getVersion, listVersions, revertToVersion } from '@/server/services/versions';
import { prisma } from '@/server/db';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'versions@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash' },
  });
}

describe('versões', () => {
  it('lista por número e lê snapshot read-only', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
    await updateSection(user.id, article.article.id, 'INTRODUCTION', 'Conteúdo da versão 2');
    const v2 = await prisma.$transaction((transaction) =>
      createVersion(transaction, article.article.id, VersionSource.SUGGESTION_ACCEPT),
    );

    const versions = await listVersions(user.id, article.article.id);
    expect(versions.map((version) => version.versionNumber)).toEqual([2, 1]);

    const read = await getVersion(user.id, article.article.id, v2.id);
    const snapshot = read.snapshot as {
      sections: { kind: string; content: string }[];
    };
    expect(snapshot.sections.find((section) => section.kind === 'INTRODUCTION')?.content).toBe(
      'Conteúdo da versão 2',
    );
  });

  it('reverter restaura conteúdo/referências, cria versão REVERT e mantém histórico', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
    const articleId = article.article.id;

    await updateSection(user.id, articleId, 'INTRODUCTION', 'Conteúdo da versão 2');
    const v2 = await prisma.$transaction((transaction) =>
      createVersion(transaction, articleId, VersionSource.SUGGESTION_ACCEPT),
    );

    await updateSection(user.id, articleId, 'INTRODUCTION', 'Edição não versionada');
    await createReference(user.id, articleId, {
      type: 'BOOK',
      author: 'SILVA, João',
      year: 2024,
      title: 'Livro',
    });
    await testDb.article.update({
      where: { id: articleId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });

    const result = await revertToVersion(user.id, articleId, v2.id);

    expect(result.version.versionNumber).toBe(3);
    expect(result.version.source).toBe('REVERT');
    expect(result.version.revertedFromVersionId).toBe(v2.id);
    expect(result.article.status).toBe('DRAFT');

    const detail = await getArticle(user.id, articleId);
    expect(detail.article.status).toBe('DRAFT');
    expect(detail.article.completedAt).toBeNull();
    expect(
      detail.sections.find((section) => section.kind === 'INTRODUCTION')?.content,
    ).toBe('Conteúdo da versão 2');
    expect(detail.references).toHaveLength(0);

    const versions = await listVersions(user.id, articleId);
    expect(versions.map((version) => version.versionNumber)).toEqual([3, 2, 1]);

    const v1 = versions.find((version) => version.versionNumber === 1);
    if (!v1) throw new Error('versão 1 ausente');

    const original = await getVersion(user.id, articleId, v1.id);
    expect(
      (original.snapshot as { sections: { kind: string; content: string }[] }).sections.find(
        (section) => section.kind === 'INTRODUCTION',
      )?.content,
    ).not.toBe('Edição não versionada');
  });

  it('isola listagem, leitura e reversão por dono', async () => {
    const owner = await createUser('owner-versions@example.com');
    const intruder = await createUser('intruder-versions@example.com');
    const article = await createArticle(owner.id, { type: 'EXPANDED', title: 'Artigo' });
    const versionId = (
      await testDb.articleVersion.findFirstOrThrow({
        where: { articleId: article.article.id },
      })
    ).id;

    await expect(listVersions(intruder.id, article.article.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
    await expect(
      getVersion(intruder.id, article.article.id, versionId),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
    await expect(
      revertToVersion(intruder.id, article.article.id, versionId),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});