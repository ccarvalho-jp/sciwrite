import { z } from 'zod';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max, message).optional(),
  );

const optionalUrl = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .max(2_000, 'A URL deve ter no máximo 2.000 caracteres.')
    .url('Informe uma URL válida.')
    .optional(),
);

const requiredFields = {
  type: z.enum(['BOOK', 'ARTICLE', 'WEBSITE'], { message: 'Tipo de referência inválido.' }),
  author: z
    .string()
    .trim()
    .min(1, 'Informe o autor.')
    .max(200, 'O autor deve ter no máximo 200 caracteres.'),
  year: z
    .number({ message: 'Informe um ano válido.' })
    .int('Informe um ano válido.')
    .min(1, 'Informe um ano válido.')
    .max(9999, 'Informe um ano válido.'),
  title: z
    .string()
    .trim()
    .min(1, 'Informe o título.')
    .max(2_000, 'O título deve ter no máximo 2.000 caracteres.'),
};

export const referenceSchema = z.object({
  ...requiredFields,
  publisher: optionalText(200, 'A editora/veículo deve ter no máximo 200 caracteres.'),
  url: optionalUrl,
});

const clearableText = (max: number, message: string) =>
  z.preprocess(
    (value) => (value === '' || value === null ? null : value),
    z.string().trim().max(max, message).nullable().optional(),
  );

const clearableUrl = z.preprocess(
  (value) => (value === '' || value === null ? null : value),
  z
    .string()
    .trim()
    .max(2_000, 'A URL deve ter no máximo 2.000 caracteres.')
    .url('Informe uma URL válida.')
    .nullable()
    .optional(),
);

export const referencePatchSchema = z
  .object({
    type: requiredFields.type.optional(),
    author: requiredFields.author.optional(),
    year: requiredFields.year.optional(),
    title: requiredFields.title.optional(),
    publisher: clearableText(200, 'A editora/veículo deve ter no máximo 200 caracteres.'),
    url: clearableUrl,
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para atualizar.',
  });

export type ReferenceInput = z.infer<typeof referenceSchema>;
export type ReferencePatchInput = z.infer<typeof referencePatchSchema>;