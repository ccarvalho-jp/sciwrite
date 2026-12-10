import 'server-only';

import {
  ArticleStatus,
  Prisma,
  VersionSource,
  type Article,
  type Reference,
  type Section,
} from '@prisma/client';

import { SECTION_KINDS, type SectionKind } from '@/lib/domain/sections';
import { formatReferences } from '@/lib/format/abnt';
import { countWords } from '@/lib/format/word-count';
import type { CreateArticleInput } from '@/lib/validation/articles';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import { computeCompletion, type CompletionResult } from './completion';

export { SECTION_KINDS, type SectionKind };

export type ArticleListItem = {
  id: string;
  title: string;
  type: Article['type'];
  status: Article['status'];
  words: number;
  updatedAt: Date;
};

export type ArticleSummary = {
  id: string;
  title: string;
  type: Article['type'];
  status: Article['status'];
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ActiveSuggestion = {
  id: string;
  sectionId: string;
  action: string;
  status: string;
  model: string;
  outputText: string | null;
  expiresAt: Date;
  createdAt: Date;
};

export type ArticleDetail = {
  article: ArticleSummary;
  sections: Section[];
  references: Reference[];
  completion: CompletionResult;
  activeSuggestions: ActiveSuggestion[];
};

type ArticleWithContent = Article & { sections: Section[]; references: Reference[] };

const sectionOrder = new Map<string, number>(SECTION_KINDS.map((kind, index) => [kind, index]));

export function sortSections<T extends { kind: string }>(sections: readonly T[]): T[] {
  return [...sections].sort(
    (left, right) => (sectionOrder.get(left.kind) ?? 99) - (sectionOrder.get(right.kind) ?? 99),
  );
}

function titleOf(sections: readonly Section[]): string {
  return sections.find((section) => section.kind === 'TITLE')?.content ?? '';
}

function normalizeSections(sections: readonly Section[]): Section[] {
  return sortSections(sections).map((section) => ({
    ...section,
    wordCount: countWords(section.content),
  }));
}

export function buildArticleSnapshot(
  article: Pick<Article, 'type' | 'status'>,
  sections: readonly Section[],
  references: readonly Reference[],
): Prisma.InputJsonValue {
  const bySection: Record<string, number> = {};
  for (const section of sections) {
    bySection[section.kind] = section.wordCount;
  }

  const words =
    sections.reduce(
      (total, section) =>
        section.kind === 'REFERENCES' ? total : total + section.wordCount,
      0,
    ) + countWords(formatReferences(references).join('\n'));

  return {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    article: { type: article.type, status: article.status },
    sections: sections.map((section) => ({
      kind: section.kind,
      content: section.content,
      wordCount: section.wordCount,
    })),
    references: references.map((reference) => ({
      type: reference.type,
      author: reference.author,
      year: reference.year,
      title: reference.title,
      publisher: reference.publisher,
      url: reference.url,
    })),
    totals: { words, references: references.length, bySection },
  };
}

function toSummary(article: ArticleWithContent): ArticleListItem {
  const completion = computeCompletion(article, article.sections, article.references);
  return {
    id: article.id,
    title: titleOf(article.sections),
    type: article.type,
    status: article.status,
    words: completion.totals.words,
    updatedAt: article.updatedAt,
  };
}

async function findOwnedArticle(
  client: Prisma.TransactionClient,
  userId: string,
  articleId: string,
): Promise<ArticleWithContent> {
  const article = await client.article.findFirst({
    where: { id: articleId, userId },
    include: { sections: true, references: true },
  });

  if (!article) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }

  return article;
}

async function detailFrom(
  client: Prisma.TransactionClient,
  userId: string,
  articleId: string,
): Promise<ArticleDetail> {
  const article = await findOwnedArticle(client, userId, articleId);
  const sections = normalizeSections(article.sections);
  const references = article.references;
  const completion = computeCompletion(article, sections, references);
  const activeSuggestions = await client.aISuggestion.findMany({
    where: {
      articleId,
      status: { in: ['PREVIEWED', 'GENERATING', 'PENDING'] },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      sectionId: true,
      action: true,
      status: true,
      model: true,
      outputText: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return {
    article: {
      id: article.id,
      title: titleOf(sections),
      type: article.type,
      status: article.status,
      completedAt: article.completedAt,
      createdAt: article.createdAt,
      updatedAt: article.updatedAt,
    },
    sections,
    references,
    completion,
    activeSuggestions,
  };
}

async function reopenArticle(client: Prisma.TransactionClient, articleId: string): Promise<void> {
  await client.article.update({
    where: { id: articleId },
    data: { status: ArticleStatus.DRAFT, completedAt: null },
  });
}

export async function listArticles(userId: string): Promise<ArticleListItem[]> {
  const articles = await prisma.article.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: { sections: true, references: true },
  });

  return articles.map(toSummary);
}

export async function createArticle(
  userId: string,
  input: CreateArticleInput,
): Promise<ArticleDetail> {
  return prisma.$transaction(async (transaction) => {
    const sections = SECTION_KINDS.map((kind) => ({
      kind,
      content: kind === 'TITLE' ? input.title : '',
      wordCount: kind === 'TITLE' ? countWords(input.title) : 0,
    }));

    const article = await transaction.article.create({
      data: {
        userId,
        type: input.type,
        sections: { create: sections },
      },
      include: { sections: true, references: true },
    });

    await transaction.articleVersion.create({
      data: {
        articleId: article.id,
        versionNumber: 1,
        source: VersionSource.INITIAL,
        snapshot: buildArticleSnapshot(article, article.sections, article.references),
      },
    });

    return detailFrom(transaction, userId, article.id);
  });
}

export async function getArticle(userId: string, articleId: string): Promise<ArticleDetail> {
  return detailFrom(prisma, userId, articleId);
}

export async function updateArticle(
  userId: string,
  articleId: string,
  patch: { title?: string | undefined; type?: unknown },
): Promise<ArticleDetail> {
  const current = await prisma.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true, type: true },
  });

  if (!current) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }

  if (patch.type !== undefined && patch.type !== current.type) {
    throw new AppError(
      'ARTICLE_TYPE_IMMUTABLE',
      'O tipo do artigo não pode ser alterado.',
      422,
    );
  }

  const title = patch.title;
  if (title === undefined) {
    return detailFrom(prisma, userId, articleId);
  }

  return prisma.$transaction(async (transaction) => {
    await transaction.section.update({
      where: { articleId_kind: { articleId, kind: 'TITLE' } },
      data: { content: title, wordCount: countWords(title) },
    });
    await reopenArticle(transaction, articleId);
    return detailFrom(transaction, userId, articleId);
  });
}

export async function deleteArticle(userId: string, articleId: string): Promise<void> {
  const result = await prisma.article.deleteMany({ where: { id: articleId, userId } });
  if (result.count === 0) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }
}

export async function getCompletion(
  userId: string,
  articleId: string,
): Promise<CompletionResult> {
  const detail = await detailFrom(prisma, userId, articleId);
  return detail.completion;
}

export async function reopenCompletedArticle(
  client: Prisma.TransactionClient,
  articleId: string,
): Promise<void> {
  await reopenArticle(client, articleId);
}

export async function assertArticleOwned(
  client: Prisma.TransactionClient,
  userId: string,
  articleId: string,
): Promise<{ id: string; status: ArticleStatus }> {
  const article = await client.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true, status: true },
  });

  if (!article) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }

  return article;
}
export type CompleteArticleResult = {
  article: ArticleSummary;
  completion: CompletionResult;
};

export async function completeArticle(
  userId: string,
  articleId: string,
): Promise<CompleteArticleResult> {
  const detail = await detailFrom(prisma, userId, articleId);

  if (!detail.completion.complete) {
    throw new AppError(
      'ARTICLE_INCOMPLETE',
      'O artigo ainda não atende aos requisitos de conclusão.',
      422,
      {
        issues: detail.completion.issues,
        totals: detail.completion.totals,
      },
    );
  }

  const updated = await prisma.article.update({
    where: { id: articleId },
    data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
  });

  return {
    article: {
      ...detail.article,
      status: updated.status,
      completedAt: updated.completedAt,
      updatedAt: updated.updatedAt,
    },
    completion: detail.completion,
  };
}
