import 'server-only';

import {
  ArticleStatus,
  VersionSource,
  type ArticleVersion,
  type Prisma,
} from '@prisma/client';

import { SECTION_KINDS } from '@/lib/domain/sections';
import { countWords } from '@/lib/format/word-count';
import { snapshotSchema } from '@/lib/validation/snapshot';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import { buildArticleSnapshot } from './articles';

export type VersionListItem = {
  id: string;
  versionNumber: number;
  source: VersionSource;
  createdAt: Date;
};

export type RevertResult = {
  article: {
    id: string;
    title: string;
    type: string;
    status: string;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  };
  version: ArticleVersion;
};

export async function createVersion(
  transaction: Prisma.TransactionClient,
  articleId: string,
  source: VersionSource,
  options: { sourceSuggestionId?: string; revertedFromVersionId?: string } = {},
): Promise<ArticleVersion> {
  await transaction.$queryRaw`SELECT "id" FROM "Article" WHERE "id" = ${articleId} FOR UPDATE`;

  const article = await transaction.article.findUniqueOrThrow({
    where: { id: articleId },
    include: { sections: true, references: true },
  });

  const sections = article.sections.map((section) => ({
    ...section,
    wordCount: countWords(section.content),
  }));

  const last = await transaction.articleVersion.findFirst({
    where: { articleId },
    orderBy: { versionNumber: 'desc' },
    select: { versionNumber: true },
  });

  return transaction.articleVersion.create({
    data: {
      articleId,
      versionNumber: (last?.versionNumber ?? 0) + 1,
      source,
      snapshot: buildArticleSnapshot(article, sections, article.references),
      ...(options.sourceSuggestionId !== undefined
        ? { sourceSuggestionId: options.sourceSuggestionId }
        : {}),
      ...(options.revertedFromVersionId !== undefined
        ? { revertedFromVersionId: options.revertedFromVersionId }
        : {}),
    },
  });
}

async function assertArticleOwned(userId: string, articleId: string): Promise<void> {
  const article = await prisma.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true },
  });

  if (!article) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }
}

export async function listVersions(
  userId: string,
  articleId: string,
): Promise<VersionListItem[]> {
  await assertArticleOwned(userId, articleId);

  return prisma.articleVersion.findMany({
    where: { articleId },
    orderBy: { versionNumber: 'desc' },
    select: { id: true, versionNumber: true, source: true, createdAt: true },
  });
}

export async function getVersion(userId: string, articleId: string, versionId: string) {
  await assertArticleOwned(userId, articleId);

  const version = await prisma.articleVersion.findFirst({
    where: { id: versionId, articleId },
  });

  if (!version) {
    throw new AppError('NOT_FOUND', 'Versão não encontrada.', 404);
  }

  const parsed = snapshotSchema.safeParse(version.snapshot);
  if (!parsed.success) {
    throw new AppError('VALIDATION_ERROR', 'Snapshot inválido.', 422);
  }

  return { version, snapshot: parsed.data };
}

export async function revertToVersion(
  userId: string,
  articleId: string,
  versionId: string,
): Promise<RevertResult> {
  return prisma.$transaction(async (transaction) => {
    const locked = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Article"
      WHERE "id" = ${articleId} AND "userId" = ${userId}
      FOR UPDATE
    `;

    if (locked.length === 0) {
      throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
    }

    const version = await transaction.articleVersion.findFirst({
      where: { id: versionId, articleId },
    });

    if (!version) {
      throw new AppError('NOT_FOUND', 'Versão não encontrada.', 404);
    }

    const parsed = snapshotSchema.safeParse(version.snapshot);
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Snapshot inválido.', 422);
    }

    for (const kind of SECTION_KINDS) {
      const snapshotSection = parsed.data.sections.find((section) => section.kind === kind);
      const content = snapshotSection?.content ?? '';
      await transaction.section.upsert({
        where: { articleId_kind: { articleId, kind } },
        update: { content, wordCount: countWords(content) },
        create: { articleId, kind, content, wordCount: countWords(content) },
      });
    }

    await transaction.reference.deleteMany({ where: { articleId } });
    if (parsed.data.references.length > 0) {
      await transaction.reference.createMany({
        data: parsed.data.references.map((reference) => ({
          articleId,
          type: reference.type,
          author: reference.author,
          year: reference.year,
          title: reference.title,
          publisher: reference.publisher ?? null,
          url: reference.url ?? null,
        })),
      });
    }

    const article = await transaction.article.update({
      where: { id: articleId },
      data: { status: ArticleStatus.DRAFT, completedAt: null },
    });

    const newVersion = await createVersion(transaction, articleId, VersionSource.REVERT, {
      revertedFromVersionId: version.id,
    });

    const title =
      parsed.data.sections.find((section) => section.kind === 'TITLE')?.content ?? '';

    return {
      article: {
        id: article.id,
        title,
        type: article.type,
        status: article.status,
        completedAt: article.completedAt,
        createdAt: article.createdAt,
        updatedAt: article.updatedAt,
      },
      version: newVersion,
    };
  });
}