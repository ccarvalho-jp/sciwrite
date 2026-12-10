import { z } from 'zod';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalText = (max: number, message: string) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max, message).optional(),
  );

const httpUrl = z
  .string()
  .trim()
  .max(2_000, 'A URL deve ter no máximo 2.000 caracteres.')
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Informe uma URL http(s) válida.');

const optionalUrl = z.preprocess(emptyToUndefined, httpUrl.optional());

const requiredFields = {
  type: z.enum(['BOOK', 'ARTICLE', 'WEBSITE'], { message: 'Tipo de referência inválido.' }),
  author: z
    .string()
    .trim()
    .min(1, 'Informe o autor.')
    .max(200, 'O autor deve ter no máximo 200 caracteres.'),
  year: z
    .number({ message: 'Informe um ano entre 1000 e 2100.' })
    .int('Informe um ano entre 1000 e 2100.')
    .min(1000, 'Informe um ano entre 1000 e 2100.')
    .max(2100, 'Informe um ano entre 1000 e 2100.'),
  title: z
    .string()
    .trim()
    .min(1, 'Informe o título.')
    .max(300, 'O título deve ter no máximo 300 caracteres.'),
};

export const referenceSchema = z
  .object({
    ...requiredFields,
    publisher: optionalText(200, 'A editora/veículo deve ter no máximo 200 caracteres.'),
    url: optionalUrl,
  })
  .strict();

const clearableText = (max: number, message: string) =>
  z.preprocess(
    (value) => (value === '' || value === null ? null : value),
    z.string().trim().max(max, message).nullable().optional(),
  );

const clearableUrl = z.preprocess(
  (value) => (value === '' || value === null ? null : value),
  httpUrl.nullable().optional(),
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