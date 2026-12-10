import { formatReference, sortReferences, type ReferenceFormatInput } from '@/lib/format/abnt';
import { SECTION_LABELS, type SectionKind } from '@/lib/domain/sections';

export type VersionSnapshot = {
  sections: { kind: SectionKind; content: string; wordCount?: number }[];
  references: ReferenceFormatInput[];
};

const sectionOrder: SectionKind[] = ['TITLE', 'ABSTRACT', 'INTRODUCTION', 'METHODOLOGY', 'RESULTS', 'CONCLUSION'];

export function SnapshotView({ snapshot }: { snapshot: VersionSnapshot }) {
  const sections = snapshot.sections.filter((section) => sectionOrder.includes(section.kind)).sort((left, right) => sectionOrder.indexOf(left.kind) - sectionOrder.indexOf(right.kind));
  const title = sections.find((section) => section.kind === 'TITLE')?.content.trim() || 'Artigo sem título';
  return <article aria-labelledby="snapshot-title" className="min-w-0">
    <p className="text-sm text-stone-600">Visualização somente leitura</p>
    <h2 id="snapshot-title" className="mt-2 break-words text-2xl font-semibold text-stone-950">{title}</h2>
    <div className="mt-6 space-y-6">{sections.filter((section) => section.kind !== 'TITLE').map((section) => <section key={section.kind} aria-labelledby={`snapshot-${section.kind}`}><h3 id={`snapshot-${section.kind}`} className="text-lg font-medium text-stone-900">{SECTION_LABELS[section.kind]}</h3><div className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-stone-800">{section.content || <span className="text-stone-500">Sem conteúdo nesta versão</span>}</div></section>)}<section aria-labelledby="snapshot-references"><h3 id="snapshot-references" className="text-lg font-medium text-stone-900">Referências</h3>{snapshot.references.length ? <ol className="mt-3 list-decimal space-y-3 pl-6 text-sm leading-6 text-stone-800">{sortReferences(snapshot.references).map((reference, index) => <li key={`${reference.type}-${reference.author}-${reference.year}-${reference.title}-${index}`} className="break-words">{formatReference(reference)}</li>)}</ol> : <p className="mt-2 text-sm text-stone-500">Sem referências nesta versão</p>}</section></div>
  </article>;
}
