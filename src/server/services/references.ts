import 'server-only';

import type { Reference } from '@prisma/client';

import { formatReference, sortReferences } from '@/lib/format/abnt';
import {
  referenceSchema,
  type ReferenceInput,
  type ReferencePatchInput,
} from '@/lib/validation/references';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import { assertArticleOwned, reopenCompletedArticle } from './articles';

export type ReferenceList = {
  references: Reference[];
  formatted: string[];
};

function parseReference(input: unknown): ReferenceInput {
  const parsed = referenceSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Dados inválidos.',
      422,
    );
  }
  return parsed.data;
}

function toData(input: ReferenceInput) {
  return {
    type: input.type,
    author: input.author,
    year: input.year,
    title: input.title,
    publisher: input.publisher ?? null,
    url: input.url ?? null,
  };
}

export async function listReferences(
  userId: string,
  articleId: string,
): Promise<ReferenceList> {
  await assertArticleOwned(prisma, userId, articleId);

  const references = sortReferences(
    await prisma.reference.findMany({ where: { articleId } }),
  );

  return { references, formatted: references.map(formatReference) };
}

export async function createReference(
  userId: string,
  articleId: string,
  input: unknown,
): Promise<Reference> {
  const data = toData(parseReference(input));

  return prisma.$transaction(async (transaction) => {
    await assertArticleOwned(transaction, userId, articleId);
    const reference = await transaction.reference.create({
      data: { ...data, articleId },
    });
    await reopenCompletedArticle(transaction, articleId);
    return reference;
  });
}

export async function updateReference(
  userId: string,
  articleId: string,
  referenceId: string,
  patch: ReferencePatchInput,
): Promise<Reference> {
  const existing = await prisma.reference.findFirst({
    where: { id: referenceId, articleId, article: { userId } },
  });

  if (!existing) {
    throw new AppError('NOT_FOUND', 'Referência não encontrada.', 404);
  }

  const data = toData(
    parseReference({
      type: patch.type ?? existing.type,
      author: patch.author ?? existing.author,
      year: patch.year ?? existing.year,
      title: patch.title ?? existing.title,
      publisher: (patch.publisher !== undefined ? patch.publisher : existing.publisher) ?? undefined,
      url: (patch.url !== undefined ? patch.url : existing.url) ?? undefined,
    }),
  );

  return prisma.$transaction(async (transaction) => {
    const reference = await transaction.reference.update({
      where: { id: existing.id },
      data,
    });
    await reopenCompletedArticle(transaction, articleId);
    return reference;
  });
}

export async function deleteReference(
  userId: string,
  articleId: string,
  referenceId: string,
): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    await assertArticleOwned(transaction, userId, articleId);
    const result = await transaction.reference.deleteMany({
      where: { id: referenceId, articleId },
    });

    if (result.count === 0) {
      throw new AppError('NOT_FOUND', 'Referência não encontrada.', 404);
    }

    await reopenCompletedArticle(transaction, articleId);
  });
}