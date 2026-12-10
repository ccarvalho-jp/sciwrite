import { describe, expect, it } from 'vitest';

import type { ReferenceFormatInput } from '@/lib/format/abnt';
import { formatReference, formatReferences, sortReferences } from '@/lib/format/abnt';
import { slugify } from '@/lib/format/slug';
import { countWords } from '@/lib/format/word-count';
import type { SectionKindValue } from '@/server/services/completion';
import { computeCompletion } from '@/server/services/completion';

function words(count: number): string {
  return Array.from({ length: count }, (_, index) => `p${index}`).join(' ');
}

const REFERENCE: ReferenceFormatInput = {
  type: 'BOOK',
  author: 'SILVA, João',
  year: 2024,
  title: 'Livro',
};

function makeSections(
  overrides: Partial<Record<SectionKindValue, string>> = {},
): { kind: SectionKindValue; content: string }[] {
  const base: Record<SectionKindValue, string> = {
    TITLE: words(2),
    ABSTRACT: words(150),
    INTRODUCTION: words(100),
    METHODOLOGY: words(100),
    RESULTS: words(100),
    CONCLUSION: words(100),
    REFERENCES: '',
  };

  return (Object.keys(base) as SectionKindValue[]).map((kind) => ({
    kind,
    content: overrides[kind] ?? base[kind],
  }));
}

function expandedSections(
  overrides: Partial<Record<SectionKindValue, string>> = {},
): { kind: SectionKindValue; content: string }[] {
  return makeSections({
    ABSTRACT: words(100),
    INTRODUCTION: words(144),
    METHODOLOGY: words(50),
    RESULTS: words(50),
    CONCLUSION: words(50),
    ...overrides,
  });
}

describe('countWords', () => {
  it('conta vazio, pontuação e espaços como zero', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\t')).toBe(0);
    expect(countWords('— ... ! ?')).toBe(0);
  });

  it('conta letras, acentos e números', () => {
    expect(countWords('Olá, mundo!')).toBe(2);
    expect(countWords('123 45')).toBe(2);
    expect(countWords('e\u0301')).toBe(1);
    expect(countWords('é')).toBe(1);
  });

  it('mantém hífen e apóstrofo internos unidos', () => {
    expect(countWords('guarda-chuva')).toBe(1);
    expect(countWords("d'Ávila")).toBe(1);
    expect(countWords('d’Ávila')).toBe(1);
  });
});

describe('slugify', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('Introdução à Pesquisa: Métodos & Resultados')).toBe(
      'introducao-a-pesquisa-metodos-resultados',
    );
  });

  it('tem fallback e respeita o limite', () => {
    expect(slugify('!!!')).toBe('artigo');
    expect(slugify('a'.repeat(120)).length).toBe(80);
    expect(slugify('teste---').endsWith('-')).toBe(false);
  });
});

describe('ABNT', () => {
  it('formata livro com e sem editora', () => {
    expect(formatReference(REFERENCE)).toBe('SILVA, João. Livro. 2024.');
    expect(formatReference({ ...REFERENCE, publisher: 'Editora X' })).toBe(
      'SILVA, João. Livro. Editora X, 2024.',
    );
  });

  it('formata artigo com e sem veículo', () => {
    const article: ReferenceFormatInput = { ...REFERENCE, type: 'ARTICLE' };
    expect(formatReference(article)).toBe('SILVA, João. Livro. 2024.');
    expect(formatReference({ ...article, publisher: 'Revista Y' })).toBe(
      'SILVA, João. Livro. Revista Y, 2024.',
    );
  });

  it('formata site com e sem URL', () => {
    const site: ReferenceFormatInput = { ...REFERENCE, type: 'WEBSITE' };
    expect(formatReference(site)).toBe('SILVA, João. Livro. 2024.');
    expect(formatReference({ ...site, url: 'https://exemplo.com' })).toBe(
      'SILVA, João. Livro. 2024. Disponível em: https://exemplo.com.',
    );
  });

  it('ordena por sobrenome sem acento, com fallback de título e desempate', () => {
    const references: ReferenceFormatInput[] = [
      { type: 'BOOK', author: 'Souza, Maria', year: 2020, title: 'Zeta' },
      { type: 'BOOK', author: 'ÁVILA, Ana', year: 2020, title: 'Alfa' },
      { type: 'BOOK', author: 'silva, João', year: 2024, title: 'Delta' },
      { type: 'BOOK', author: 'silva, João', year: 2020, title: 'Gama' },
      { type: 'BOOK', author: 'silva, João', year: 2020, title: 'Beta' },
      { type: 'BOOK', author: '', year: 2020, title: 'Aurora' },
    ];

    expect(sortReferences(references).map((reference) => reference.title)).toEqual([
      'Aurora',
      'Alfa',
      'Beta',
      'Gama',
      'Delta',
      'Zeta',
    ]);
  });

  it('formata a lista já ordenada', () => {
    expect(
      formatReferences([
        { type: 'BOOK', author: 'SOUZA, Maria', year: 2020, title: 'Zeta' },
        { type: 'BOOK', author: 'ÁVILA, Ana', year: 2020, title: 'Alfa' },
      ]),
    ).toEqual(['ÁVILA, Ana. Alfa. 2020.', 'SOUZA, Maria. Zeta. 2020.']);
  });
});

describe('computeCompletion', () => {
  it('aprova COMPLETE exatamente no limite total de 800', () => {
    const completion = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ INTRODUCTION: words(344) }),
      [REFERENCE],
    );

    expect(completion.complete).toBe(true);
    expect(completion.issues).toEqual([]);
    expect(completion.totals).toEqual({ words: 800, references: 1 });
  });

  it('bloqueia COMPLETE em 799 palavras no total', () => {
    const completion = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ INTRODUCTION: words(343) }),
      [REFERENCE],
    );

    expect(completion.totals.words).toBe(799);
    expect(completion.issues).toContainEqual({
      code: 'TOTAL_TOO_LOW',
      current: 799,
      required: 800,
    });
  });

  it('cobre as bordas do resumo em COMPLETE', () => {
    const tooShort = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ ABSTRACT: words(149), INTRODUCTION: words(345) }),
      [REFERENCE],
    );
    expect(tooShort.issues).toContainEqual({
      code: 'ABSTRACT_TOO_SHORT',
      section: 'ABSTRACT',
      current: 149,
      required: 150,
    });

    const tooLong = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ ABSTRACT: words(251) }),
      [REFERENCE],
    );
    expect(tooLong.issues).toContainEqual({
      code: 'ABSTRACT_TOO_LONG',
      section: 'ABSTRACT',
      current: 251,
      required: 250,
    });

    for (const count of [150, 250]) {
      const completion = computeCompletion(
        { type: 'COMPLETE' },
        makeSections({ ABSTRACT: words(count), INTRODUCTION: words(count === 150 ? 344 : 244) }),
        [REFERENCE],
      );
      expect(completion.issues.some((issue) => issue.code.startsWith('ABSTRACT'))).toBe(false);
    }
  });

  it('cobre as bordas de seção e resumo em EXPANDED', () => {
    const valid = computeCompletion({ type: 'EXPANDED' }, expandedSections(), [REFERENCE]);
    expect(valid.complete).toBe(true);
    expect(valid.totals.words).toBe(400);

    const section49 = computeCompletion(
      { type: 'EXPANDED' },
      expandedSections({ METHODOLOGY: words(49) }),
      [REFERENCE],
    );
    expect(section49.issues).toContainEqual({
      code: 'SECTION_TOO_SHORT',
      section: 'METHODOLOGY',
      current: 49,
      required: 50,
    });

    const abstract99 = computeCompletion(
      { type: 'EXPANDED' },
      expandedSections({ ABSTRACT: words(99) }),
      [REFERENCE],
    );
    expect(abstract99.issues).toContainEqual({
      code: 'ABSTRACT_TOO_SHORT',
      section: 'ABSTRACT',
      current: 99,
      required: 100,
    });

    const abstract151 = computeCompletion(
      { type: 'EXPANDED' },
      expandedSections({ ABSTRACT: words(151) }),
      [REFERENCE],
    );
    expect(abstract151.issues).toContainEqual({
      code: 'ABSTRACT_TOO_LONG',
      section: 'ABSTRACT',
      current: 151,
      required: 150,
    });
  });

  it('exige título e ao menos uma referência', () => {
    const completion = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ TITLE: '', INTRODUCTION: words(344) }),
      [],
    );

    expect(completion.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['TITLE_EMPTY', 'NO_REFERENCES']),
    );
  });

  it('considera título não vazio após trim, mesmo sem palavras', () => {
    const completion = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ TITLE: '!!!', INTRODUCTION: words(344) }),
      [REFERENCE],
    );

    expect(completion.issues.some((issue) => issue.code === 'TITLE_EMPTY')).toBe(false);
  });

  it('ignora o corpo da seção REFERENCES no total', () => {
    const withBody = computeCompletion(
      { type: 'COMPLETE' },
      makeSections({ INTRODUCTION: words(344), REFERENCES: words(500) }),
      [REFERENCE],
    );

    expect(withBody.totals.words).toBe(800);
    expect(withBody.complete).toBe(true);
  });
});