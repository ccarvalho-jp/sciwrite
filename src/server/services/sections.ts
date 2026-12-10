import 'server-only';

import { ArticleStatus, type Section } from '@prisma/client';

import { MAX_SECTION_LENGTH } from '@/lib/domain/sections';
import { countWords } from '@/lib/format/word-count';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import { getArticle, type ArticleDetail, type SectionKind } from './articles';

export type SectionUpdateResult = {
  section: Section;
  completion: ArticleDetail['completion'];
};

export async function updateSection(
  userId: string,
  articleId: string,
  kind: SectionKind,
  content: string,
): Promise<SectionUpdateResult> {
  if (content.length > MAX_SECTION_LENGTH) {
    throw new AppError(
      'VALIDATION_ERROR',
      'A seção deve ter no máximo 20.000 caracteres.',
      422,
    );
  }

  const article = await prisma.article.findFirst({
    where: { id: articleId, userId },
    select: { id: true },
  });

  if (!article) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }

  const existing = await prisma.section.findUnique({
    where: { articleId_kind: { articleId, kind } },
  });

  if (!existing) {
    throw new AppError('NOT_FOUND', 'Seção não encontrada.', 404);
  }

  const section = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.section.update({
      where: { id: existing.id },
      data: { content, wordCount: countWords(content) },
    });

    await transaction.article.update({
      where: { id: articleId },
      data: { status: ArticleStatus.DRAFT, completedAt: null },
    });

    return updated;
  });

  const detail = await getArticle(userId, articleId);

  return {
    section: detail.sections.find((candidate) => candidate.kind === section.kind) ?? section,
    completion: detail.completion,
  };
}