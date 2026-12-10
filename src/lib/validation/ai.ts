import { z } from 'zod';

import { sectionKindSchema } from './articles';

export const aiActionSchema = z.enum(['STRUCTURE', 'IMPROVE', 'GENERATE_ABSTRACT'], {
  message: 'Ação de IA inválida.',
});

export const aiPreviewSchema = z
  .object({
    action: aiActionSchema,
    sectionKind: sectionKindSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === 'GENERATE_ABSTRACT') {
      if (data.sectionKind && data.sectionKind !== 'ABSTRACT') {
        ctx.addIssue({
          code: 'custom',
          path: ['sectionKind'],
          message: 'GENERATE_ABSTRACT tem como destino a seção ABSTRACT.',
        });
      }
      return;
    }

    if (!data.sectionKind) {
      ctx.addIssue({
        code: 'custom',
        path: ['sectionKind'],
        message: 'Informe a seção de destino.',
      });
      return;
    }

    if (data.sectionKind === 'REFERENCES') {
      ctx.addIssue({
        code: 'custom',
        path: ['sectionKind'],
        message: 'Referências não podem receber sugestão de IA.',
      });
    }
  });

export const suggestionAcceptSchema = z
  .object({
    editedText: z
      .string()
      .max(20_000, 'O texto deve ter no máximo 20.000 caracteres.')
      .optional(),
  })
  .strict();

export type AiPreviewInput = z.infer<typeof aiPreviewSchema>;