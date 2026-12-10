import type { SectionKind } from '@/lib/domain/sections';

type Issue = { code: string; section?: string; current: number; required: number };
type Completion = { complete: boolean; issues: Issue[]; totals: { words: number; references: number } };
type ArticleType = 'COMPLETE' | 'EXPANDED';

const sectionOrder: SectionKind[] = ['TITLE', 'ABSTRACT', 'INTRODUCTION', 'METHODOLOGY', 'RESULTS', 'CONCLUSION'];
const sectionNames: Record<SectionKind, string> = { TITLE: 'Título', ABSTRACT: 'Resumo', INTRODUCTION: 'Introdução', METHODOLOGY: 'Metodologia', RESULTS: 'Resultados', CONCLUSION: 'Conclusão', REFERENCES: 'Referências' };

export function CompletionChecklist({ completion, articleType, sectionCounts }: { completion: Completion; articleType: ArticleType; sectionCounts: Partial<Record<SectionKind, number>> }) {
  const limits = articleType === 'COMPLETE' ? { abstractMin: 150, sectionMin: 100, totalMin: 800 } : { abstractMin: 100, sectionMin: 50, totalMin: 400 };
  const issueFor = (kind: SectionKind) => completion.issues.find((issue) => issue.section === kind);
  const rows = sectionOrder.map((kind) => {
    const issue = issueFor(kind);
    const threshold = kind === 'TITLE' ? 1 : kind === 'ABSTRACT' && issue?.code === 'ABSTRACT_TOO_LONG' ? issue.required : kind === 'ABSTRACT' ? limits.abstractMin : limits.sectionMin;
    const thresholdLabel = kind === 'ABSTRACT' && issue?.code === 'ABSTRACT_TOO_LONG' ? 'máximo' : 'mínimas';
    const current = issue?.current ?? sectionCounts[kind] ?? 0;
    const satisfied = !issue;
    return { kind, threshold, thresholdLabel, current, satisfied };
  });
  const totalIssue = completion.issues.find((issue) => issue.code === 'TOTAL_TOO_LOW');
  const referenceIssue = completion.issues.find((issue) => issue.code === 'NO_REFERENCES');

  return <aside aria-labelledby="completion-heading" className="border-t border-stone-300 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
    <h2 id="completion-heading" className="text-lg font-medium">Checklist de conclusão</h2>
    <ul className="mt-4 divide-y divide-stone-200">{rows.map(({ kind, threshold, thresholdLabel, current, satisfied }) => <li key={kind} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 py-3 text-sm"><div><p className="font-medium text-stone-900">{sectionNames[kind]}</p><p className="mt-1 text-stone-600 tabular-nums">{current} / {threshold} palavras {thresholdLabel}</p></div><span className={satisfied ? 'text-sm font-medium text-teal-900' : 'text-sm font-medium text-amber-900'}>{satisfied ? 'Atendido' : 'Pendente'}</span></li>)}</ul>
    <dl className="mt-3 space-y-3 border-t border-stone-300 pt-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt className="text-stone-700">Total de palavras</dt><dd className="tabular-nums font-medium">{completion.totals.words.toLocaleString('pt-BR')} / {(totalIssue?.required ?? limits.totalMin).toLocaleString('pt-BR')} mínimas <span className={totalIssue ? 'ml-2 text-amber-900' : 'ml-2 text-teal-900'}>{totalIssue ? 'Pendente' : 'Atendido'}</span></dd></div><div className="flex flex-wrap justify-between gap-2"><dt className="text-stone-700">Referências</dt><dd className="tabular-nums font-medium">{completion.totals.references} / 1 mínima <span className={referenceIssue ? 'ml-2 text-amber-900' : 'ml-2 text-teal-900'}>{referenceIssue ? 'Pendente' : 'Atendido'}</span></dd></div></dl>
    {completion.issues.length > 0 && <div className="mt-4 border-t border-stone-300 pt-4"><h3 className="text-sm font-medium">Pendências</h3><ul className="mt-2 space-y-2">{completion.issues.map((issue, index) => <li key={`${issue.code}-${issue.section ?? index}`} className="text-sm text-stone-700">{issue.section ? sectionNames[issue.section as SectionKind] : issue.code === 'TOTAL_TOO_LOW' ? 'Mínimo de palavras do artigo' : issue.code === 'NO_REFERENCES' ? 'Referências' : 'Requisito'}: {issue.current} / {issue.required}</li>)}</ul></div>}
  </aside>;
}
