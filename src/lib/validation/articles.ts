import { z } from 'zod';

export const sectionKindSchema = z.enum([
  'TITLE',
  'ABSTRACT',
  'INTRODUCTION',
  'METHODOLOGY',
  'RESULTS',
  'CONCLUSION',
  'REFERENCES',
]);

export const createArticleSchema = z.object({
  type: z.enum(['COMPLETE', 'EXPANDED'], { message: 'Tipo de artigo inválido.' }),
  title: z
    .string()
    .trim()
    .min(1, 'Informe um título.')
    .max(300, 'O título deve ter no máximo 300 caracteres.'),
});

export const updateArticleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Informe um título.')
      .max(300, 'O título deve ter no máximo 300 caracteres.')
      .optional(),
    type: z.unknown().optional(),
  })
  .strict()
  .refine((data) => data.title !== undefined || data.type !== undefined, {
    message: 'Informe ao menos um campo para atualizar.',
  });

export const sectionUpdateSchema = z.object({
  content: z.string().max(20_000, 'A seção deve ter no máximo 20.000 caracteres.'),
});

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type SectionKindInput = z.infer<typeof sectionKindSchema>;