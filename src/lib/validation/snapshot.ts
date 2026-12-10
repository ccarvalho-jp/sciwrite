import { z } from 'zod';

import { sectionKindSchema } from './articles';

export const snapshotSectionSchema = z.object({
  kind: sectionKindSchema,
  content: z.string(),
  wordCount: z.number().int().optional(),
});

export const snapshotReferenceSchema = z.object({
  type: z.enum(['BOOK', 'ARTICLE', 'WEBSITE']),
  author: z.string(),
  year: z.number().int(),
  title: z.string(),
  publisher: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
});

export const snapshotSchema = z
  .object({
    schemaVersion: z.number().int(),
    sections: z.array(snapshotSectionSchema),
    references: z.array(snapshotReferenceSchema),
  })
  .passthrough();

export type Snapshot = z.infer<typeof snapshotSchema>;