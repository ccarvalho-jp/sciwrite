import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { completeArticle, createArticle } from '@/server/services/articles';
import { generatePdf } from '@/server/services/pdf';
import { createReference } from '@/server/services/references';
import { updateSection } from '@/server/services/sections';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `palavra${index}`).join(' ');
}

async function createUser(email = 'pdf@example.com') {
  return testDb.user.create({
    data: { name: 'Ana Pesquisadora', email, passwordHash: 'hash' },
  });
}

async function completedArticle(userId: string) {
  const created = await createArticle(userId, {
    type: 'EXPANDED',
    title: 'Meu Artigo: Ação & Cia',
  });
  const articleId = created.article.id;

  await updateSection(userId, articleId, 'ABSTRACT', words(100));
  await updateSection(userId, articleId, 'INTRODUCTION', words(144));
  await updateSection(userId, articleId, 'METHODOLOGY', words(50));
  await updateSection(userId, articleId, 'RESULTS', words(50));
  await updateSection(userId, articleId, 'CONCLUSION', words(50));
  await createReference(userId, articleId, {
    type: 'BOOK',
    author: 'SILVA, João',
    year: 2024,
    title: 'Livro de Referência',
    publisher: 'Editora',
  });
  await completeArticle(userId, articleId);

  return articleId;
}

describe('PDF', () => {
  it('gera PDF de artigo concluído com título, seções e referências', async () => {
    const user = await createUser();
    const articleId = await completedArticle(user.id);

    const { buffer, filename } = await generatePdf(user.id, articleId);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(filename).toBe('meu-artigo-acao-cia.pdf');

    const parsed = await pdfParse(buffer);
    expect(parsed.text).toContain('Meu Artigo: Ação & Cia');
    expect(parsed.text).toContain('INTRODUÇÃO');
    expect(parsed.text).toContain('REFERÊNCIAS');
    expect(parsed.text).toContain('SILVA, João. Livro de Referência. Editora, 2024.');
    expect(parsed.text).toContain('Ana Pesquisadora');
  });

  it('recusa artigo incompleto com 422', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Rascunho' });

    await expect(generatePdf(user.id, article.article.id)).rejects.toMatchObject({
      code: 'ARTICLE_NOT_COMPLETE',
      status: 422,
    });
  });

  it('recusa artigo de outro usuário com 404', async () => {
    const owner = await createUser('owner-pdf@example.com');
    const intruder = await createUser('intruder-pdf@example.com');
    const articleId = await completedArticle(owner.id);

    await expect(generatePdf(intruder.id, articleId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
  });
});