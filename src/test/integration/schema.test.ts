import {
  ArticleType,
  ReferenceType,
  SectionKind,
  SuggestionAction,
  SuggestionStatus,
  VersionSource,
} from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'user@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash-de-teste' },
  });
}

async function createArticle(userId: string) {
  return testDb.article.create({
    data: { userId, type: ArticleType.EXPANDED },
  });
}

describe('schema do banco', () => {
  it('aplica defaults do design', async () => {
    const user = await createUser();
    const article = await createArticle(user.id);
    const section = await testDb.section.create({
      data: { articleId: article.id, kind: SectionKind.INTRODUCTION },
    });
    const usage = await testDb.aiUsage.create({
      data: { userId: user.id, usageDate: new Date('2026-12-10') },
    });

    expect(article.status).toBe('DRAFT');
    expect(section.content).toBe('');
    expect(section.wordCount).toBe(0);
    expect(usage.used).toBe(0);
    expect(usage.reserved).toBe(0);
  });

  it('impede duas seções do mesmo tipo no mesmo artigo', async () => {
    const user = await createUser();
    const article = await createArticle(user.id);

    await testDb.section.create({ data: { articleId: article.id, kind: SectionKind.RESULTS } });

    await expect(
      testDb.section.create({ data: { articleId: article.id, kind: SectionKind.RESULTS } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('impede versões com o mesmo número no mesmo artigo', async () => {
    const user = await createUser();
    const article = await createArticle(user.id);
    const snapshot = { schemaVersion: 1, sections: [] };

    await testDb.articleVersion.create({
      data: {
        articleId: article.id,
        versionNumber: 1,
        source: VersionSource.INITIAL,
        snapshot,
      },
    });

    await expect(
      testDb.articleVersion.create({
        data: {
          articleId: article.id,
          versionNumber: 1,
          source: VersionSource.INITIAL,
          snapshot,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('impede dois e-mails iguais e duas cotas no mesmo dia', async () => {
    const user = await createUser('duplicado@example.com');

    await expect(createUser('duplicado@example.com')).rejects.toMatchObject({ code: 'P2002' });

    const usageDate = new Date('2026-12-10');
    await testDb.aiUsage.create({ data: { userId: user.id, usageDate } });

    await expect(
      testDb.aiUsage.create({ data: { userId: user.id, usageDate } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('remove seções, versões, referências e sugestões ao excluir o artigo', async () => {
    const user = await createUser();
    const article = await createArticle(user.id);
    const section = await testDb.section.create({
      data: { articleId: article.id, kind: SectionKind.ABSTRACT, content: 'Resumo' },
    });

    await testDb.articleVersion.create({
      data: {
        articleId: article.id,
        versionNumber: 1,
        source: VersionSource.INITIAL,
        snapshot: { schemaVersion: 1 },
      },
    });
    await testDb.reference.create({
      data: {
        articleId: article.id,
        type: ReferenceType.ARTICLE,
        author: 'Autora',
        year: 2024,
        title: 'Referência',
      },
    });
    await testDb.aISuggestion.create({
      data: {
        userId: user.id,
        articleId: article.id,
        sectionId: section.id,
        action: SuggestionAction.IMPROVE,
        status: SuggestionStatus.PREVIEWED,
        model: 'modelo-teste',
        payload: '{}',
        payloadHash: 'hash',
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await testDb.article.delete({ where: { id: article.id } });

    const [sections, versions, references, suggestions] = await Promise.all([
      testDb.section.count({ where: { articleId: article.id } }),
      testDb.articleVersion.count({ where: { articleId: article.id } }),
      testDb.reference.count({ where: { articleId: article.id } }),
      testDb.aISuggestion.count({ where: { articleId: article.id } }),
    ]);

    expect({ sections, versions, references, suggestions }).toEqual({
      sections: 0,
      versions: 0,
      references: 0,
      suggestions: 0,
    });
    expect(await testDb.user.count({ where: { id: user.id } })).toBe(1);
  });
});
