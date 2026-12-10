'use client';

import { useState } from 'react';
import { countWords } from '@/lib/format/word-count';
import { SECTION_LABELS, type SectionKind } from '@/lib/domain/sections';
import { CompletionPanel } from './completion-panel';
import { SectionNav } from './section-nav';
import { ReferencesPanel, type ArticleReference } from '@/components/references/references-panel';

type Completion = { complete: boolean; issues: { code: string; section?: string; current: number; required: number }[]; totals: { words: number; references: number } };
type Section = { kind: SectionKind; content: string };

export function ArticleEditor({ articleId, sections: initialSections, references, completion: initialCompletion }: { articleId: string; sections: Section[]; references: ArticleReference[]; completion: Completion }) {
  const [sections, setSections] = useState(initialSections);
  const [completion, setCompletion] = useState(initialCompletion);
  const [active, setActive] = useState<SectionKind>('TITLE');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const current = sections.find((section) => section.kind === active)?.content ?? '';
  const referencesTab = active === 'REFERENCES';

  async function save() {
    setSaving(true); setStatus('Salvando…');
    try {
      const response = await fetch(`/api/articles/${articleId}/sections/${active}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: current }) });
      const result = await response.json();
      if (!response.ok) { setStatus(result?.error?.message ?? 'Não foi possível salvar. Tente novamente.'); return; }
      setCompletion(result.completion); setStatus('Salvo');
    } catch { setStatus('Não foi possível salvar. Verifique sua conexão e tente novamente.'); }
    finally { setSaving(false); }
  }

  function updateContent(content: string) { setSections((currentSections) => currentSections.map((section) => section.kind === active ? { ...section, content } : section)); setStatus(''); }

  async function refreshCompletion() {
    const response = await fetch(`/api/articles/${articleId}/completion`);
    if (!response.ok) throw new Error('Não foi possível atualizar a conclusão.');
    setCompletion(await response.json());
  }

  return <>
    <SectionNav active={active} onSelect={(kind) => { setActive(kind); setStatus(''); }} />
    <div className="grid gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-labelledby="section-heading"><h2 id="section-heading" className="text-xl font-medium">{SECTION_LABELS[active]}</h2>{referencesTab ? <div className="mt-5"><ReferencesPanel articleId={articleId} references={references} onChanged={refreshCompletion} /></div> : <><label htmlFor="section-content" className="mt-5 block text-sm text-stone-600">Escreva o conteúdo desta seção</label><textarea id="section-content" value={current} onChange={(event) => updateContent(event.target.value)} rows={16} className="mt-2 block w-full resize-y rounded-md border border-stone-400 bg-white p-3 leading-7 text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800" /><p className="mt-2 text-right text-sm tabular-nums text-stone-600" aria-live="polite">{countWords(current).toLocaleString('pt-BR')} palavras</p><div className="mt-4 flex flex-wrap items-center gap-4"><button type="button" onClick={save} disabled={saving} className="inline-flex min-h-11 items-center rounded-md bg-teal-800 px-5 font-medium text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70">{saving ? 'Salvando…' : 'Salvar'}</button><p role="status" aria-live="polite" aria-atomic="true" className={status.startsWith('Não foi') ? 'text-sm text-red-800' : 'text-sm text-stone-600'}>{status}</p></div></>}</section>
      <CompletionPanel completion={completion} />
    </div>
  </>;
}
