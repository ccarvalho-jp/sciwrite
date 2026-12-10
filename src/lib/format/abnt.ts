export type ReferenceFormatInput = {
  type: 'BOOK' | 'ARTICLE' | 'WEBSITE';
  author: string;
  year: number;
  title: string;
  publisher?: string | null;
  url?: string | null;
};

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

function normalizeForSort(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
}

function surnameOf(author: string): string {
  const clean = author.trim();
  if (!clean) return '';
  if (clean.includes(',')) return clean.split(',')[0]?.trim() ?? '';
  const words = clean.split(/\s+/);
  return words[words.length - 1] ?? '';
}

function sortKey(reference: ReferenceFormatInput): string {
  const surname = surnameOf(reference.author);
  return normalizeForSort(surname || reference.title);
}

export function formatReference(reference: ReferenceFormatInput): string {
  const author = reference.author.trim();
  const title = reference.title.trim();
  const publisher = reference.publisher?.trim();

  switch (reference.type) {
    case 'BOOK':
    case 'ARTICLE':
      return `${author}. ${title}.${
        publisher ? ` ${publisher}, ${reference.year}.` : ` ${reference.year}.`
      }`;
    case 'WEBSITE': {
      const url = reference.url?.trim();
      return `${author}. ${title}. ${reference.year}.${url ? ` Disponível em: ${url}.` : ''}`;
    }
  }
}

export function sortReferences<T extends ReferenceFormatInput>(references: readonly T[]): T[] {
  return [...references].sort((left, right) => {
    const bySurname = collator.compare(sortKey(left), sortKey(right));
    if (bySurname !== 0) return bySurname;

    const byYear = left.year - right.year;
    if (byYear !== 0) return byYear;

    return collator.compare(left.title, right.title);
  });
}

export function formatReferences(references: readonly ReferenceFormatInput[]): string[] {
  return sortReferences(references).map(formatReference);
}