'use client';

import { SECTION_KINDS, SECTION_LABELS, type SectionKind } from '@/lib/domain/sections';

export function SectionNav({ active, onSelect }: { active: SectionKind; onSelect: (kind: SectionKind) => void }) {
  return <nav aria-label="Seções do artigo" className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0"><div className="flex min-w-max gap-1 border-b border-stone-300">{SECTION_KINDS.map((kind) => <button key={kind} type="button" aria-current={active === kind ? 'page' : undefined} onClick={() => onSelect(kind)} className={`min-h-12 border-b-2 px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-800 ${active === kind ? 'border-teal-800 font-medium text-teal-900' : 'border-transparent text-stone-600 hover:text-stone-950'}`}>{SECTION_LABELS[kind]}</button>)}</div></nav>;
}
