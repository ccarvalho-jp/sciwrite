import 'server-only';

import { Prisma, type AISuggestion, type SectionKind } from '@prisma/client';

import { createAiProvider } from '@/server/ai';
import type { AiProvider } from '@/server/ai/provider';
import { buildPrompt } from '@/server/ai/prompts';
import type { AiPreviewInput } from '@/lib/validation/ai';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

import {
  commitQuota,
  getQuota,
  releaseQuota,
  reserveQuota,
  reserveTtlMs,
  type QuotaState,
} from './quota';

const PREVIEW_TTL_MS = 10 * 60 * 1_000;

export type PreviewResult = {
  suggestionId: string;
  action: string;
  sectionKind: SectionKind;
  model: string;
  payload: string;
  payloadHash: string;
  expiresAt: Date;
  truncated: boolean;
  quota: QuotaState;
};

function pendingSuggestion(): AppError {
  return new AppError(
    'AI_SUGGESTION_PENDING',
    'Já existe uma sugestão ativa nesta seção.',
    409,
  );
}

export async function previewSuggestion(
  userId: string,
  articleId: string,
  input: AiPreviewInput,
  now = new Date(),
): Promise<PreviewResult> {
  const article = await prisma.article.findFirst({
    where: { id: articleId, userId },
    include: { sections: true },
  });

  if (!article) {
    throw new AppError('NOT_FOUND', 'Artigo não encontrado.', 404);
  }

  const sectionKind: SectionKind =
    input.action === 'GENERATE_ABSTRACT' ? 'ABSTRACT' : (input.sectionKind ?? 'ABSTRACT');

  if (sectionKind === 'REFERENCES') {
    throw new AppError(
      'VALIDATION_ERROR',
      'Referências não podem receber sugestão de IA.',
      422,
    );
  }

  const section = article.sections.find((candidate) => candidate.kind === sectionKind);
  if (!section) {
    throw new AppError('NOT_FOUND', 'Seção não encontrada.', 404);
  }

  const contentOf = (kind: SectionKind): string =>
    article.sections.find((candidate) => candidate.kind === kind)?.content ?? '';

  const model = createAiProvider().model;
  const built = buildPrompt({
    action: input.action,
    articleType: article.type,
    model,
    ...(input.action === 'GENERATE_ABSTRACT'
      ? {
          abstractInputs: {
            introduction: contentOf('INTRODUCTION'),
            methodology: contentOf('METHODOLOGY'),
            results: contentOf('RESULTS'),
            conclusion: contentOf('CONCLUSION'),
          },
        }
      : { sectionContent: section.content }),
  });

  const expiresAt = new Date(now.getTime() + PREVIEW_TTL_MS);

  let suggestion: { id: string; payload: string; payloadHash: string };
  try {
    suggestion = await prisma.$transaction(async (transaction) => {
      await transaction.aISuggestion.updateMany({
        where: {
          sectionId: section.id,
          status: 'PREVIEWED',
          expiresAt: { lt: now },
        },
        data: { status: 'EXPIRED', resolvedAt: now },
      });

      const active = await transaction.aISuggestion.findFirst({
        where: {
          sectionId: section.id,
          status: { in: ['PREVIEWED', 'GENERATING', 'PENDING'] },
        },
        select: { id: true },
      });

      if (active) {
        throw pendingSuggestion();
      }

      return transaction.aISuggestion.create({
        data: {
          userId,
          articleId,
          sectionId: section.id,
          action: input.action,
          status: 'PREVIEWED',
          model,
          payload: built.payload,
          payloadHash: built.payloadHash,
          expiresAt,
        },
        select: { id: true, payload: true, payloadHash: true },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw pendingSuggestion();
    }
    throw error;
  }

  return {
    suggestionId: suggestion.id,
    action: input.action,
    sectionKind,
    model,
    payload: suggestion.payload,
    payloadHash: suggestion.payloadHash,
    expiresAt,
    truncated: built.truncated,
    quota: await getQuota(userId, now),
  };
}
export async function generateSuggestion(
  userId: string,
  articleId: string,
  suggestionId: string,
  provider: AiProvider = createAiProvider(),
  now = new Date(),
): Promise<AISuggestion> {
  const suggestion = await prisma.aISuggestion.findFirst({
    where: { id: suggestionId, articleId, userId },
  });

  if (!suggestion) {
    throw new AppError('NOT_FOUND', 'Sugestão não encontrada.', 404);
  }

  if (suggestion.status !== 'PREVIEWED') {
    throw new AppError(
      'CONFLICT',
      'Esta sugestão não está disponível para geração.',
      409,
    );
  }

  if (suggestion.expiresAt <= now) {
    await prisma.aISuggestion.update({
      where: { id: suggestion.id },
      data: { status: 'EXPIRED', resolvedAt: now },
    });
    throw new AppError(
      'PREVIEW_EXPIRED',
      'O preview expirou. Gere um novo preview.',
      410,
    );
  }

  const { usageDate } = await reserveQuota(userId, reserveTtlMs(), now);

  await prisma.aISuggestion.update({
    where: { id: suggestion.id },
    data: { status: 'GENERATING' },
  });

  try {
    const outputText = await provider.generate(suggestion.payload);
    const updated = await prisma.aISuggestion.update({
      where: { id: suggestion.id },
      data: { status: 'PENDING', outputText, errorCode: null },
    });
    await commitQuota(userId, usageDate);
    return updated;
  } catch (error) {
    await prisma.aISuggestion.update({
      where: { id: suggestion.id },
      data: {
        status: 'FAILED',
        errorCode: error instanceof AppError ? error.code : 'AI_UNAVAILABLE',
        resolvedAt: now,
      },
    });
    await releaseQuota(userId, usageDate);
    throw error;
  }
}
