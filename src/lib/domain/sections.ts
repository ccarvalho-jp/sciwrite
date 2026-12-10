export const SECTION_KINDS = [
  'TITLE',
  'ABSTRACT',
  'INTRODUCTION',
  'METHODOLOGY',
  'RESULTS',
  'CONCLUSION',
  'REFERENCES',
] as const;

export type SectionKind = (typeof SECTION_KINDS)[number];

export const MAX_SECTION_LENGTH = 20_000;

export const SECTION_LABELS: Record<SectionKind, string> = {
  TITLE: 'Título',
  ABSTRACT: 'Resumo',
  INTRODUCTION: 'Introdução',
  METHODOLOGY: 'Metodologia',
  RESULTS: 'Resultados',
  CONCLUSION: 'Conclusão',
  REFERENCES: 'Referências',
};

export function isSectionKind(value: string): value is SectionKind {
  return (SECTION_KINDS as readonly string[]).includes(value);
}