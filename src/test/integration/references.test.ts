import { ArticleStatus } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createArticle, getArticle } from '@/server/services/articles';
import {
  createReference,
  deleteReference,
  listReferences,
  updateReference,
} from '@/server/services/references';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

async function createUser(email = 'a@example.com') {
  return testDb.user.create({
    data: { name: 'Pessoa Teste', email, passwordHash: 'hash-de-teste' },
  });
}

describe('referências', () => {
  it('cria os 3 tipos, lista ordenado e formata em ABNT', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    await createReference(user.id, article.article.id, {
      type: 'BOOK',
      author: 'SOUZA, Maria',
      year: 2020,
      title: 'Zeta',
      publisher: 'Editora X',
    });
    await createReference(user.id, article.article.id, {
      type: 'ARTICLE',
      author: 'ÁVILA, Ana',
      year: 2019,
      title: 'Alfa',
      publisher: 'Revista Y',
    });
    await createReference(user.id, article.article.id, {
      type: 'WEBSITE',
      author: 'silva, João',
      year: 2024,
      title: 'Beta',
      url: 'https://exemplo.com',
    });

    const list = await listReferences(user.id, article.article.id);

    expect(list.references.map((reference) => reference.author)).toEqual([
      'ÁVILA, Ana',
      'silva, João',
      'SOUZA, Maria',
    ]);
    expect(list.formatted).toEqual([
      'ÁVILA, Ana. Alfa. Revista Y, 2019.',
      'silva, João. Beta. 2024. Disponível em: https://exemplo.com.',
      'SOUZA, Maria. Zeta. Editora X, 2020.',
    ]);
  });

  it('rejeita campos obrigatórios ausentes e URL inválida', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    await expect(
      createReference(user.id, article.article.id, {
        type: 'BOOK',
        author: ' ',
        year: 2020,
        title: 'Livro',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });

    await expect(
      createReference(user.id, article.article.id, {
        type: 'WEBSITE',
        author: 'SILVA, João',
        year: 2024,
        title: 'Site',
        url: 'nao-e-url',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });
  });

  it('rejeita ano fora de 1000–2100 e título acima de 300', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    await expect(
      createReference(user.id, article.article.id, {
        type: 'BOOK',
        author: 'SILVA, João',
        year: 9999,
        title: 'Livro',
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });

    await expect(
      createReference(user.id, article.article.id, {
        type: 'BOOK',
        author: 'SILVA, João',
        year: 2024,
        title: 'a'.repeat(301),
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', status: 422 });
  });

  it('aceita URL vazia como ausente', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    const reference = await createReference(user.id, article.article.id, {
      type: 'WEBSITE',
      author: 'SILVA, João',
      year: 2024,
      title: 'Site',
      url: '',
    });

    expect(reference.url).toBeNull();
  });

  it('atualiza e exclui referência, limpando campos opcionais', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });
    const reference = await createReference(user.id, article.article.id, {
      type: 'BOOK',
      author: 'SILVA, João',
      year: 2024,
      title: 'Livro',
      publisher: 'Editora',
    });

    const updated = await updateReference(user.id, article.article.id, reference.id, {
      title: 'Livro novo',
      publisher: null,
    });

    expect(updated.title).toBe('Livro novo');
    expect(updated.publisher).toBeNull();

    await deleteReference(user.id, article.article.id, reference.id);
    expect(await testDb.reference.count({ where: { articleId: article.article.id } })).toBe(0);
  });

  it('reabre artigo concluído em qualquer mutação de referência', async () => {
    const user = await createUser();
    const article = await createArticle(user.id, { type: 'EXPANDED', title: 'Artigo' });

    await testDb.article.update({
      where: { id: article.article.id },
      data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
    });

    const reference = await createReference(user.id, article.article.id, {
      type: 'BOOK',
      author: 'SILVA, João',
      year: 2024,
      title: 'Livro',
    });

    expect((await getArticle(user.id, article.article.id)).article.status).toBe(
      ArticleStatus.DRAFT,
    );

    await testDb.article.update({
      where: { id: article.article.id },
      data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
    });

    await updateReference(user.id, article.article.id, reference.id, { title: 'Outro' });
    expect((await getArticle(user.id, article.article.id)).article.status).toBe(
      ArticleStatus.DRAFT,
    );

    await testDb.article.update({
      where: { id: article.article.id },
      data: { status: ArticleStatus.COMPLETED, completedAt: new Date() },
    });

    await deleteReference(user.id, article.article.id, reference.id);
    expect((await getArticle(user.id, article.article.id)).article.status).toBe(
      ArticleStatus.DRAFT,
    );
  });

  it('isola referências por dono do artigo com 404', async () => {
    const owner = await createUser('owner@example.com');
    const intruder = await createUser('intruder@example.com');
    const article = await createArticle(owner.id, { type: 'EXPANDED', title: 'Artigo' });
    const reference = await createReference(owner.id, article.article.id, {
      type: 'BOOK',
      author: 'SILVA, João',
      year: 2024,
      title: 'Livro',
    });

    await expect(listReferences(intruder.id, article.article.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    });
    await expect(
      createReference(intruder.id, article.article.id, {
        type: 'BOOK',
        author: 'SILVA, João',
        year: 2024,
        title: 'Livro',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
    await expect(
      updateReference(intruder.id, article.article.id, reference.id, { title: 'Invadido' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
    await expect(
      deleteReference(intruder.id, article.article.id, reference.id),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});