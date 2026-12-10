'use client';

import { useState, type FormEvent } from 'react';
import { formatReference, sortReferences } from '@/lib/format/abnt';

export type ReferenceType = 'BOOK' | 'ARTICLE' | 'WEBSITE';
export type ArticleReference = { id: string; type: ReferenceType; author: string; year: number; title: string; publisher: string | null; url: string | null };
type Draft = { type: ReferenceType; author: string; year: string; title: string; publisher: string; url: string };
type Props = { articleId: string; references: ArticleReference[]; onChanged: () => Promise<void> };

const emptyDraft = (): Draft => ({ type: 'BOOK', author: '', year: '', title: '', publisher: '', url: '' });
const fieldClass = 'mt-1 min-h-11 w-full rounded-md border border-stone-400 bg-white px-3 text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800';
const buttonClass = 'inline-flex min-h-11 items-center justify-center rounded-md px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-60';

export function ReferencesPanel({ articleId, references: initialReferences, onChanged }: Props) {
  const [references, setReferences] = useState(() => sortReferences(initialReferences));
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function beginEdit(reference: ArticleReference) {
    setEditingId(reference.id);
    setDraft({ type: reference.type, author: reference.author, year: String(reference.year), title: reference.title, publisher: reference.publisher ?? '', url: reference.url ?? '' });
    setErrors({}); setServerError(''); setStatus('');
  }
  function cancelEdit() { setEditingId(null); setDraft(emptyDraft()); setErrors({}); setServerError(''); }
  function update<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft((current) => ({ ...current, [key]: value })); setErrors((current) => ({ ...current, [key]: '' })); }

  function validate() {
    const next: Record<string, string> = {};
    if (!draft.author.trim()) next.author = 'Informe o autor.';
    else if (draft.author.trim().length > 200) next.author = 'Use até 200 caracteres.';
    if (!draft.title.trim()) next.title = 'Informe o título.';
    else if (draft.title.trim().length > 300) next.title = 'Use até 300 caracteres.';
    const year = Number(draft.year);
    if (!draft.year.trim() || !Number.isInteger(year) || year < 1000 || year > 2100) next.year = 'Informe um ano inteiro entre 1000 e 2100.';
    if (draft.publisher.trim().length > 200) next.publisher = 'Use até 200 caracteres.';
    if (draft.url.trim()) {
      if (draft.url.length > 2000) next.url = 'Use até 2000 caracteres.';
      else { try { const parsed = new URL(draft.url); if (!['http:', 'https:'].includes(parsed.protocol)) next.url = 'Informe um endereço iniciado por http:// ou https://.'; } catch { next.url = 'Informe um endereço válido.'; } }
    }
    setErrors(next); return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setServerError(''); setStatus('');
    if (!validate()) return;
    setBusy(true);
    const payload = {
      type: draft.type,
      author: draft.author.trim(),
      year: Number(draft.year),
      title: draft.title.trim(),
      publisher: draft.type === 'WEBSITE' ? '' : draft.publisher.trim(),
      url: draft.type === 'WEBSITE' ? draft.url.trim() : '',
    };
    try {
      const response = await fetch(editingId ? `/api/articles/${articleId}/references/${editingId}` : `/api/articles/${articleId}/references`, { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const result = response.status === 204 ? null : await response.json();
      if (!response.ok) { setServerError(result?.error?.message ?? 'Não foi possível salvar a referência. Tente novamente.'); return; }
      const saved = result.reference as ArticleReference;
      setReferences((current) => sortReferences(editingId ? current.map((item) => item.id === saved.id ? saved : item) : [...current, saved]));
      setStatus(editingId ? 'Referência atualizada' : 'Referência adicionada'); cancelEdit(); await onChanged();
    } catch { setServerError('Não foi possível conectar. Verifique sua conexão e tente novamente.'); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    setBusy(true); setServerError(''); setStatus('');
    try {
      const response = await fetch(`/api/articles/${articleId}/references/${id}`, { method: 'DELETE' });
      if (!response.ok) { const result = await response.json(); setServerError(result?.error?.message ?? 'Não foi possível excluir a referência.'); return; }
      setReferences((current) => current.filter((reference) => reference.id !== id)); setDeletingId(null); setStatus('Referência excluída'); await onChanged();
    } catch { setServerError('Não foi possível conectar. Verifique sua conexão e tente novamente.'); }
    finally { setBusy(false); }
  }

  const publisherLabel = draft.type === 'BOOK' ? 'Editora' : 'Veículo';
  const inputError = (key: string) => errors[key] ? `${key}-error` : undefined;
  return <div className="space-y-8">
    <form onSubmit={submit} noValidate className="space-y-4 border-b border-stone-300 pb-6">
      <div className="grid gap-4 sm:grid-cols-2"><div><label htmlFor="reference-type" className="block text-sm font-medium">Tipo</label><select id="reference-type" value={draft.type} onChange={(event) => update('type', event.target.value as ReferenceType)} className={fieldClass}><option value="BOOK">Livro</option><option value="ARTICLE">Artigo</option><option value="WEBSITE">Site</option></select></div>
        <div><label htmlFor="reference-author" className="block text-sm font-medium">Autor (SOBRENOME, Nome)</label><input id="reference-author" maxLength={200} value={draft.author} onChange={(event) => update('author', event.target.value)} aria-invalid={!!errors.author} aria-describedby={inputError('author')} className={fieldClass} />{errors.author && <p id="author-error" className="mt-1 text-sm text-red-800">{errors.author}</p>}</div>
        <div><label htmlFor="reference-year" className="block text-sm font-medium">Ano</label><input id="reference-year" type="number" min={1000} max={2100} step={1} value={draft.year} onChange={(event) => update('year', event.target.value)} aria-invalid={!!errors.year} aria-describedby={inputError('year')} className={fieldClass} />{errors.year && <p id="year-error" className="mt-1 text-sm text-red-800">{errors.year}</p>}</div>
        <div><label htmlFor="reference-title" className="block text-sm font-medium">Título</label><input id="reference-title" maxLength={300} value={draft.title} onChange={(event) => update('title', event.target.value)} aria-invalid={!!errors.title} aria-describedby={inputError('title')} className={fieldClass} />{errors.title && <p id="title-error" className="mt-1 text-sm text-red-800">{errors.title}</p>}</div>
        {draft.type !== 'WEBSITE' ? <div><label htmlFor="reference-publisher" className="block text-sm font-medium">{publisherLabel}</label><input id="reference-publisher" maxLength={200} value={draft.publisher} onChange={(event) => update('publisher', event.target.value)} aria-invalid={!!errors.publisher} aria-describedby={inputError('publisher')} className={fieldClass} />{errors.publisher && <p id="publisher-error" className="mt-1 text-sm text-red-800">{errors.publisher}</p>}</div> : <div><label htmlFor="reference-url" className="block text-sm font-medium">URL</label><input id="reference-url" type="url" maxLength={2000} value={draft.url} onChange={(event) => update('url', event.target.value)} aria-invalid={!!errors.url} aria-describedby={inputError('url')} className={fieldClass} />{errors.url && <p id="url-error" className="mt-1 text-sm text-red-800">{errors.url}</p>}</div>}</div>
      {serverError && <p role="alert" aria-live="assertive" className="text-sm text-red-800">{serverError}</p>}
      <div className="flex flex-wrap gap-3"><button type="submit" disabled={busy} className={`${buttonClass} bg-teal-800 text-white hover:bg-teal-900`}>{busy ? 'Salvando…' : editingId ? 'Salvar alterações' : 'Adicionar referência'}</button>{editingId && <button type="button" onClick={cancelEdit} className={`${buttonClass} border border-stone-400 text-stone-800 hover:bg-stone-100`}>Cancelar edição</button>}</div>
    </form>
    <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-teal-900">{status}</p>
    {references.length === 0 ? <section className="border-l-2 border-teal-800 py-2 pl-5"><h3 className="font-medium">Nenhuma referência adicionada</h3><p className="mt-1 text-sm text-stone-600">Use o formulário para incluir a primeira fonte</p></section> : <ol className="space-y-4">{references.map((reference) => <li key={reference.id} className="border-b border-stone-200 pb-4"><div className="sm:flex sm:items-start sm:justify-between sm:gap-6"><p className="min-w-0 flex-1 break-words leading-7 text-stone-800 [padding-left:2rem] [text-indent:-2rem]">{formatReference(reference)}</p><div className="mt-3 flex shrink-0 flex-wrap gap-2 sm:mt-0">{deletingId === reference.id ? <><span className="sr-only">Confirme a exclusão desta referência.</span><button type="button" disabled={busy} onClick={() => remove(reference.id)} className={`${buttonClass} bg-red-800 text-white hover:bg-red-900`}>Confirmar exclusão</button><button type="button" onClick={() => setDeletingId(null)} className={`${buttonClass} border border-stone-400 text-stone-800 hover:bg-stone-100`}>Cancelar</button></> : <><button type="button" onClick={() => beginEdit(reference)} className={`${buttonClass} border border-stone-400 text-stone-800 hover:bg-stone-100`}>Editar</button><button type="button" onClick={() => setDeletingId(reference.id)} className={`${buttonClass} text-red-800 hover:bg-red-50`}>Excluir</button></>}</div></div></li>)}</ol>}
  </div>;
}
