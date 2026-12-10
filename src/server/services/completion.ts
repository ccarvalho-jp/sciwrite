import type { ReferenceFormatInput } from '@/lib/format/abnt';
import { formatReferences } from '@/lib/format/abnt';
import { countWords } from '@/lib/format/word-count';

export type ArticleTypeValue = 'COMPLETE' | 'EXPANDED';

export type SectionKindValue =
  | 'TITLE'
  | 'ABSTRACT'
  | 'INTRODUCTION'
  | 'METHODOLOGY'
  | 'RESULTS'
  | 'CONCLUSION'
  | 'REFERENCES';

export const ARTICLE_LIMITS = {
  COMPLETE: { abstractMin: 150, abstractMax: 250, sectionMin: 100, totalMin: 800 },
  EXPANDED: { abstractMin: 100, abstractMax: 150, sectionMin: 50, totalMin: 400 },
} as const;

export type CompletionIssueCode =
  | 'TITLE_EMPTY'
  | 'ABSTRACT_TOO_SHORT'
  | 'ABSTRACT_TOO_LONG'
  | 'SECTION_TOO_SHORT'
  | 'NO_REFERENCES'
  | 'TOTAL_TOO_LOW';

export type CompletionIssue = {
  code: CompletionIssueCode;
  section?: SectionKindValue;
  current: number;
  required: number;
};

export type CompletionResult = {
  complete: boolean;
  issues: CompletionIssue[];
  totals: { words: number; references: number };
};

const CORE_SECTIONS: SectionKindValue[] = [
  'INTRODUCTION',
  'METHODOLOGY',
  'RESULTS',
  'CONCLUSION',
];

export function computeCompletion(
  article: { type: ArticleTypeValue },
  sections: readonly { kind: SectionKindValue; content: string }[],
  references: readonly ReferenceFormatInput[],
): CompletionResult {
  const limits = ARTICLE_LIMITS[article.type];
  const byKind = new Map(sections.map((section) => [section.kind, section]));

  const issues: CompletionIssue[] = [];

  const titleContent = byKind.get('TITLE')?.content ?? '';
  if (titleContent.trim() === '') {
    issues.push({
      code: 'TITLE_EMPTY',
      section: 'TITLE',
      current: countWords(titleContent),
      required: 1,
    });
  }

  const abstractWords = countWords(byKind.get('ABSTRACT')?.content ?? '');
  if (abstractWords < limits.abstractMin) {
    issues.push({
      code: 'ABSTRACT_TOO_SHORT',
      section: 'ABSTRACT',
      current: abstractWords,
      required: limits.abstractMin,
    });
  } else if (abstractWords > limits.abstractMax) {
    issues.push({
      code: 'ABSTRACT_TOO_LONG',
      section: 'ABSTRACT',
      current: abstractWords,
      required: limits.abstractMax,
    });
  }

  for (const kind of CORE_SECTIONS) {
    const words = countWords(byKind.get(kind)?.content ?? '');
    if (words < limits.sectionMin) {
      issues.push({
        code: 'SECTION_TOO_SHORT',
        section: kind,
        current: words,
        required: limits.sectionMin,
      });
    }
  }

  if (references.length === 0) {
    issues.push({ code: 'NO_REFERENCES', current: 0, required: 1 });
  }

  const formattedReferencesWords = countWords(formatReferences(references).join('\n'));
  const words =
    sections.reduce(
      (total, section) =>
        section.kind === 'REFERENCES' ? total : total + countWords(section.content),
      0,
    ) + formattedReferencesWords;

  if (words < limits.totalMin) {
    issues.push({ code: 'TOTAL_TOO_LOW', current: words, required: limits.totalMin });
  }

  return {
    complete: issues.length === 0,
    issues,
    totals: { words, references: references.length },
  };
}